import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getConfig, PickyConfig } from './config';
import { Device } from './devices';

/** Try to locate the toolchain's device-header directory for IntelliSense/linting. */
export function toolchainIncludeDirs(cfg: PickyConfig, device: Device): string[] {
  const dirs: string[] = [];
  if (cfg.compiler === 'sdcc' && cfg.sdccPath.includes('/')) {
    const base = path.resolve(path.dirname(cfg.sdccPath), '..', 'share', 'sdcc');
    const port = device.family === 'pic16' ? 'pic16' : 'pic14';
    for (const d of [
      path.join(base, 'non-free', 'include', port),
      path.join(base, 'non-free', 'include'),
      path.join(base, 'include'),
    ]) {
      if (fs.existsSync(d)) {
        dirs.push(d);
      }
    }
  }
  if (cfg.compiler === 'xc32') {
    // Compiler-generic headers (<xc.h>, cp0defs.h) sit under the install root.
    if (cfg.xc32BinDir) {
      const root = path.dirname(cfg.xc32BinDir);
      for (const d of [
        path.join(root, 'pic32mx', 'include'),
        path.join(root, 'pic32m', 'include'),
      ]) {
        if (fs.existsSync(d)) {
          dirs.push(d);
        }
      }
    }
    // Device header (p32mxXXXX.h) lives in the DFP.
    if (cfg.xc32Dfp) {
      for (const d of [
        path.join(cfg.xc32Dfp, 'include'),
        path.join(cfg.xc32Dfp, 'include', 'proc'),
      ]) {
        if (fs.existsSync(d)) {
          dirs.push(d);
        }
      }
    }
  }
  return dirs;
}

function familyMacro(device: Device): string {
  const map: Record<string, string> = {
    pic14: 'PIC14',
    pic16: 'PIC18',
    pic24: 'PIC24',
    dspic: 'DSPIC',
    pic32: 'PIC32',
    pic32c: 'PIC32C',
  };
  return `PICKY_FAMILY_${map[device.family] ?? 'PIC14'}`;
}

/** Write .vscode/c_cpp_properties.json so the C/C++ extension (IntelliSense + its
 * linter) resolves <xc.h>/<pic14regs.h> and the HAL, with the right defines. */
export async function generateCppProperties(
  folder: vscode.WorkspaceFolder,
  cfg: PickyConfig,
  device: Device
): Promise<void> {
  const includePath = [
    '${workspaceFolder}/**',
    '${workspaceFolder}/lib/picky-hal/include',
    '${workspaceFolder}/generated',
    ...toolchainIncludeDirs(cfg, device),
  ];
  const defines = [`F_CPU=${cfg.clockHz}UL`, familyMacro(device)];
  if (cfg.compiler === 'sdcc') {
    defines.push('__SDCC');
  }
  const content = {
    version: 4,
    configurations: [
      {
        name: 'Picky',
        includePath,
        defines,
        intelliSenseMode: 'linux-gcc-x64',
        cStandard: 'c99',
        compilerArgs: [],
      },
    ],
  };
  const dir = path.join(folder.uri.fsPath, '.vscode');
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(
    path.join(dir, 'c_cpp_properties.json'),
    JSON.stringify(content, null, 2),
    'utf8'
  );
}

/** Recommend the extensions Picky's IntelliSense relies on, project-scoped, so
 * VS Code's prompt is an intentional, explainable recommendation — not a surprise. */
export async function generateExtensionsJson(folder: vscode.WorkspaceFolder): Promise<void> {
  const dir = path.join(folder.uri.fsPath, '.vscode');
  const file = path.join(dir, 'extensions.json');
  const want = ['ms-vscode.cpptools'];
  let recommendations: string[] = [];
  try {
    const existing = JSON.parse(await fs.promises.readFile(file, 'utf8'));
    if (Array.isArray(existing.recommendations)) {
      recommendations = existing.recommendations;
    }
  } catch {
    /* no file yet */
  }
  for (const id of want) {
    if (!recommendations.includes(id)) {
      recommendations.push(id);
    }
  }
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(file, JSON.stringify({ recommendations }, null, 2), 'utf8');
}

/** Build a cppcheck task over the project sources + HAL. */
export function cppcheckCommand(
  cfg: PickyConfig,
  folder: vscode.WorkspaceFolder,
  includes: string[]
): string {
  const incs = includes.map((i) => `-I'${i}'`).join(' ');
  const defs = `-DF_CPU=${cfg.clockHz}UL`;
  return (
    `${cfg.cppcheckPath} --enable=warning,style,performance,portability --inconclusive ` +
    `--template=gcc --std=c99 --language=c ${defs} ${incs} ` +
    `--suppress=missingIncludeSystem -q '${folder.uri.fsPath}'`
  );
}
