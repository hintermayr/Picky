import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getConfig, outputDirAbs, PickyConfig } from './config';
import { findDevice, Device } from './devices';
import { makeBuildPlan, makeFlashStep, BuildContext, BuildStep } from './compilers';

export const TASK_TYPE = 'picky';

function shQuote(s: string): string {
  return /[^A-Za-z0-9_./=:-]/.test(s) ? `'${s.replace(/'/g, `'\\''`)}'` : s;
}

function stepToCmd(step: BuildStep): string {
  return [step.command, ...step.args].map(shQuote).join(' ');
}

/** Collect project C sources (excluding build output, deps and the HAL — the HAL is
 * added separately, module by module, based on the device's peripherals). */
export async function collectSources(folder: vscode.WorkspaceFolder, cfg: PickyConfig): Promise<string[]> {
  const pattern = new vscode.RelativePattern(folder, '**/*.c');
  const excl = `{**/node_modules/**,${cfg.outputDir}/**,**/.picky/**,**/lib/picky-hal/**}`;
  const uris = await vscode.workspace.findFiles(pattern, excl);
  return uris.map((u) => u.fsPath).sort();
}

const PERIPHERAL_MODULE: Record<string, string> = {
  uart: 'hal_uart',
  adc: 'hal_adc',
  timer0: 'hal_timer',
  timer1: 'hal_timer',
  pwm: 'hal_pwm',
  ccp: 'hal_pwm',
  spi: 'hal_spi',
  i2c: 'hal_i2c',
};

/** Pick the HAL sources needed for this device: core always, plus one module per
 * supported peripheral — so a chip without e.g. MSSP never tries to compile hal_i2c. */
export function collectHalSources(folder: vscode.WorkspaceFolder, device: Device): string[] {
  const srcDir = path.join(folder.uri.fsPath, 'lib', 'picky-hal', 'src');
  if (!fs.existsSync(srcDir)) {
    return [];
  }
  const names = new Set<string>(['hal_core']);
  for (const p of device.peripherals) {
    const mod = PERIPHERAL_MODULE[p];
    if (mod) {
      names.add(mod);
    }
  }
  return [...names]
    .map((n) => path.join(srcDir, `${n}.c`))
    .filter((f) => fs.existsSync(f));
}

export function collectIncludes(folder: vscode.WorkspaceFolder): string[] {
  const root = folder.uri.fsPath;
  const candidates = [
    root,
    path.join(root, 'include'),
    path.join(root, 'generated'), // vom Konfigurator erzeugte mcc_config.h / picky_board.h
    path.join(root, 'lib', 'picky-hal', 'include'),
  ];
  return candidates.filter((c) => fs.existsSync(c));
}

async function buildContext(
  ctx: vscode.ExtensionContext,
  folder: vscode.WorkspaceFolder
): Promise<{ cfg: PickyConfig; device: Device; bctx: BuildContext }> {
  const cfg = getConfig(folder.uri);
  const device = findDevice(ctx, cfg.device);
  if (!device) {
    throw new Error(`Unbekanntes Gerät "${cfg.device}". Mit "Picky: Compiler & Ziel-MCU auswählen" setzen.`);
  }
  const projectSources = await collectSources(folder, cfg);
  if (projectSources.length === 0) {
    throw new Error('Keine .c-Quelldateien im Workspace gefunden.');
  }
  const sources = [...projectSources, ...collectHalSources(folder, device)];
  const buildDir = outputDirAbs(folder, cfg);
  const bctx: BuildContext = {
    cfg,
    device,
    sources,
    buildDir,
    project: path.basename(folder.uri.fsPath).replace(/[^A-Za-z0-9_]/g, '_'),
    includes: collectIncludes(folder),
  };
  return { cfg, device, bctx };
}

function makeTask(
  folder: vscode.WorkspaceFolder,
  name: string,
  taskId: string,
  commandLine: string,
  problemMatchers: string[]
): vscode.Task {
  const task = new vscode.Task(
    { type: TASK_TYPE, task: taskId },
    folder,
    name,
    TASK_TYPE,
    new vscode.ShellExecution(commandLine, { cwd: folder.uri.fsPath }),
    problemMatchers
  );
  task.presentationOptions = { reveal: vscode.TaskRevealKind.Always, clear: true };
  return task;
}

export async function createBuildTask(
  ctx: vscode.ExtensionContext,
  folder: vscode.WorkspaceFolder
): Promise<vscode.Task> {
  const { bctx } = await buildContext(ctx, folder);
  const plan = makeBuildPlan(bctx);
  const cmds = [`mkdir -p ${shQuote(bctx.buildDir)}`, ...plan.steps.map(stepToCmd)];
  return makeTask(folder, 'Picky Build', 'build', cmds.join(' && '), [`$${plan.problemMatcher}`]);
}

/** The raw build command line (for capturing + diagnosing the log ourselves). */
export async function buildCommandLine(
  ctx: vscode.ExtensionContext,
  folder: vscode.WorkspaceFolder
): Promise<{ commandLine: string; cfg: PickyConfig; device: Device }> {
  const { cfg, device, bctx } = await buildContext(ctx, folder);
  const plan = makeBuildPlan(bctx);
  const cmds = [`mkdir -p ${shQuote(bctx.buildDir)}`, ...plan.steps.map(stepToCmd)];
  return { commandLine: cmds.join(' && '), cfg, device };
}

export async function createFlashTask(
  ctx: vscode.ExtensionContext,
  folder: vscode.WorkspaceFolder
): Promise<vscode.Task> {
  const { cfg, device, bctx } = await buildContext(ctx, folder);
  const plan = makeBuildPlan(bctx);
  const flash = makeFlashStep(cfg, device, plan.hexPath);
  const cmds = [
    `mkdir -p ${shQuote(bctx.buildDir)}`,
    ...plan.steps.map(stepToCmd),
    stepToCmd(flash),
  ];
  return makeTask(folder, 'Picky Flash', 'flash', cmds.join(' && '), [`$${plan.problemMatcher}`]);
}

export function createCleanTask(folder: vscode.WorkspaceFolder): vscode.Task {
  const cfg = getConfig(folder.uri);
  const buildDir = outputDirAbs(folder, cfg);
  return makeTask(folder, 'Picky Clean', 'clean', `rm -rf ${shQuote(buildDir)}`, []);
}

/** Task provider so tasks appear in "Run Task" and can be referenced from launch configs. */
export class PickyTaskProvider implements vscode.TaskProvider {
  constructor(private readonly ctx: vscode.ExtensionContext) {}

  async provideTasks(): Promise<vscode.Task[]> {
    const tasks: vscode.Task[] = [];
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
      try {
        tasks.push(await createBuildTask(this.ctx, folder));
        tasks.push(await createFlashTask(this.ctx, folder));
      } catch {
        /* folder not configured for picky yet — skip */
      }
      tasks.push(createCleanTask(folder));
    }
    return tasks;
  }

  async resolveTask(task: vscode.Task): Promise<vscode.Task | undefined> {
    const folder = task.scope && typeof task.scope === 'object' ? (task.scope as vscode.WorkspaceFolder) : undefined;
    if (!folder) {
      return undefined;
    }
    const id = (task.definition as { task?: string }).task;
    try {
      if (id === 'build') {
        return await createBuildTask(this.ctx, folder);
      }
      if (id === 'flash') {
        return await createFlashTask(this.ctx, folder);
      }
      if (id === 'clean') {
        return createCleanTask(folder);
      }
    } catch (e) {
      vscode.window.showErrorMessage(`Picky: ${(e as Error).message}`);
    }
    return undefined;
  }
}
