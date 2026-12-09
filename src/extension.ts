import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { activeWorkspaceFolder, getConfig, Compiler, resolveBin, outputDirAbs } from './config';
import { loadDevices, clearDeviceCache, Device } from './devices';
import { checkToolchain, formatToolchain } from './toolchain';
import {
  PickyTaskProvider,
  TASK_TYPE,
  createFlashTask,
  createCleanTask,
  collectIncludes,
  buildCommandLine,
} from './tasks';
import { ConfiguratorPanel, seedDeviceConfig } from './configurator/panel';
import { initProject, scaffoldProject } from './init';
import { generateCppProperties, generateExtensionsJson, cppcheckCommand } from './check';
import { createStatusBar } from './statusbar';
import { runCaptured, publishDiagnostics } from './runner';
import { importFromPacks, defaultPacksRoot } from './packimport';
import { analyzeLog, renderAnalysis, hasMissingToolFinding } from './diagnose';
import { offerInstallMissing, ensureTool, missingTools } from './install';

let output: vscode.OutputChannel;
let diagnostics: vscode.DiagnosticCollection;

/** Leerer Baum: die Picky-Seitenleiste zeigt dadurch ihre Welcome-Buttons. */
class PickyActionsProvider implements vscode.TreeDataProvider<never> {
  getTreeItem(e: never): vscode.TreeItem {
    return e;
  }
  getChildren(): never[] {
    return [];
  }
}

function requireFolder(): vscode.WorkspaceFolder | undefined {
  const f = activeWorkspaceFolder();
  if (!f) {
    vscode.window.showErrorMessage('Picky: Kein Workspace-Ordner geöffnet.');
  }
  return f;
}

async function runTask(task: vscode.Task): Promise<void> {
  await vscode.tasks.executeTask(task);
}

function compilerSupports(compiler: Compiler, d: Device): boolean {
  if (compiler === 'sdcc') {
    return (d.family === 'pic14' || d.family === 'pic16') && !!d.sdccProc;
  }
  if (compiler === 'xc8') {
    return !!d.xc8Mcpu;
  }
  if (compiler === 'xc16') {
    return !!d.xc16Mcpu;
  }
  return !!d.xc32Mcpu;
}

async function selectDevice(ctx: vscode.ExtensionContext): Promise<void> {
  const folder = requireFolder();
  if (!folder) {
    return;
  }
  const compiler = await vscode.window.showQuickPick(
    [
      { label: 'sdcc', description: 'SDCC (frei) — PIC10/12/16/18' },
      { label: 'xc8', description: 'Microchip XC8 — PIC10/12/16/18' },
      { label: 'xc16', description: 'Microchip XC16 — PIC24/dsPIC' },
      { label: 'xc32', description: 'Microchip XC32 — PIC32 (MIPS) & PIC32C (ARM Cortex-M)' },
    ],
    { placeHolder: 'Compiler wählen' }
  );
  if (!compiler) {
    return;
  }
  const comp = compiler.label as Compiler;
  const devices = loadDevices(ctx).filter((d) => compilerSupports(comp, d));
  const pick = await vscode.window.showQuickPick(
    devices.map((d) => ({ label: d.id, description: `${d.name} · ${d.family}`, device: d })),
    { placeHolder: 'Ziel-MCU wählen' }
  );
  if (!pick) {
    return;
  }
  const cfg = vscode.workspace.getConfiguration('picky', folder.uri);
  const target = vscode.ConfigurationTarget.WorkspaceFolder;
  const prevDevice = cfg.get<string>('device') ?? '';
  const prevCompiler = cfg.get<string>('compiler') ?? '';
  const deviceChanged = prevDevice !== '' && prevDevice !== pick.device.id;
  await cfg.update('compiler', comp, target);
  await cfg.update('device', pick.device.id, target);
  if (comp === 'sdcc') {
    await cfg.update('sdccArch', pick.device.family === 'pic16' ? 'pic16' : 'pic14', target);
  }
  if (
    pick.device.family === 'pic24' ||
    pick.device.family === 'dspic' ||
    pick.device.family === 'pic32' ||
    pick.device.family === 'pic32c'
  ) {
    await cfg.update('flashTool', 'ipecmd', target);
  }
  // Give the chosen MCU its baseline hardware configuration right away.
  let seedNote = '';
  try {
    const clockHz = getConfig(folder.uri).clockHz;
    const r = await seedDeviceConfig(folder, pick.device, comp, clockHz);
    seedNote = r === 'seeded' ? ' Hardware-Konfiguration vorbelegt.' : ' Bestehende Konfiguration behalten.';
  } catch (e) {
    seedNote = ` (Konfig-Vorbelegung übersprungen: ${(e as Error).message})`;
  }
  // main.c und die HAL-Bibliothek für diesen Controller anlegen (falls noch nicht da).
  let scaffoldNote = '';
  try {
    const made = await scaffoldProject(ctx, folder);
    const parts: string[] = [];
    if (made.main) {
      parts.push('main.c');
    }
    if (made.hal) {
      parts.push('HAL (lib/picky-hal)');
    }
    if (parts.length) {
      scaffoldNote = ` Angelegt: ${parts.join(' + ')}.`;
    }
  } catch (e) {
    scaffoldNote = ` (Projektdateien übersprungen: ${(e as Error).message})`;
  }
  // Prozessorwechsel: alte Build-Artefakte entfernen, damit nichts von der
  // vorherigen Familie zurückbleibt. Die portable HAL baut über -DPICKY_FAMILY_*
  // automatisch für das neue Ziel neu.
  let migrateNote = '';
  if (deviceChanged) {
    try {
      const buildDir = outputDirAbs(folder, getConfig(folder.uri));
      if (fs.existsSync(buildDir)) {
        fs.rmSync(buildDir, { recursive: true, force: true });
      }
      const from = prevCompiler ? `${prevDevice} (${prevCompiler})` : prevDevice;
      migrateNote = ` Prozessor gewechselt von ${from}: Build-Ordner geleert, neu bauen.`;
    } catch (e) {
      migrateNote = ` (Build-Ordner konnte nicht geleert werden: ${(e as Error).message})`;
    }
  }
  // Einen bereits offenen Konfigurator auf das neue Gerät umstellen.
  ConfiguratorPanel.refreshIfOpen();
  vscode.window.showInformationMessage(
    `Picky: ${pick.device.name} mit ${comp} gewählt.${seedNote}${scaffoldNote}${migrateNote}`
  );
}

async function showToolchain(): Promise<void> {
  const folder = requireFolder();
  const cfg = getConfig(folder?.uri);
  output.clear();
  output.appendLine(`Picky Toolchain-Status (Compiler: ${cfg.compiler}, Gerät: ${cfg.device})`);
  output.appendLine('='.repeat(60));
  output.appendLine(formatToolchain(checkToolchain(cfg)));
  output.show(true);
  if (missingTools(cfg).length > 0) {
    await offerInstallMissing(cfg, output);
  } else {
    output.appendLine('');
    output.appendLine('Alle benötigten Werkzeuge sind vorhanden. ✓');
  }
}

/**
 * Baut das Projekt und startet den eingebauten gpsim-Simulator samt
 * Quelltext-Debugger (Haltepunkte, Einzelschritt, Register). Für 8-Bit-PICs
 * läuft alles im Simulator ohne Hardware; für 16-/32-Bit verweist der Befehl
 * auf den GDB-Weg, da gpsim diese Kerne nicht simuliert.
 */
async function startSimulation(ctx: vscode.ExtensionContext): Promise<void> {
  const folder = requireFolder();
  if (!folder) {
    return;
  }
  const cfg = getConfig(folder.uri);
  const device = loadDevices(ctx).find((d) => d.id === cfg.device);
  // gpsim kann nur 8-Bit-PICs: ohne gpsim-Prozessornamen kein Simulatorlauf.
  if (!device?.gpsim) {
    const famHint =
      device && (device.family === 'pic24' || device.family === 'dspic')
        ? 'Für PIC24/dsPIC debuggt man über XC16 + GDB.'
        : device && (device.family === 'pic32' || device.family === 'pic32c')
          ? 'Für PIC32 (MIPS/ARM) debuggt man über XC32 + GDB.'
          : 'Der eingebaute Simulator (gpsim) deckt 8-Bit-PICs (PIC10/12/16/18) ab.';
    vscode.window.showInformationMessage(
      `Picky: ${cfg.device} wird vom gpsim-Simulator nicht unterstützt. ${famHint}`
    );
    return;
  }
  // Erst bauen — der Debugger braucht die frische .cod/.hex.
  try {
    const { commandLine, cfg: bcfg, device: bdev } = await buildCommandLine(ctx, folder);
    output.show(true);
    const code = await runAndDiagnose(folder, commandLine, 'Build (für Simulation)', bcfg, bdev);
    if (code !== 0) {
      vscode.window.showErrorMessage('Picky: Build fehlgeschlagen — Simulation nicht gestartet.');
      return;
    }
  } catch (e) {
    vscode.window.showErrorMessage(`Picky: ${(e as Error).message}`);
    return;
  }
  // gpsim-Debug-Session starten. Der DebugConfigurationProvider füllt
  // gpsimPath, device und program aus den picky.*-Einstellungen nach.
  const started = await vscode.debug.startDebugging(folder, {
    type: 'picky-gpsim',
    request: 'launch',
    name: 'Picky: Simulieren & Debuggen',
    stopOnEntry: true,
  });
  if (!started) {
    vscode.window.showErrorMessage(
      'Picky: Simulator ließ sich nicht starten. Ist gpsim installiert? (Toolchain-Status prüfen.)'
    );
  }
}

/** Run a build/check command line captured, then analyse and explain the log. */
async function runAndDiagnose(
  folder: vscode.WorkspaceFolder,
  commandLine: string,
  label: string,
  cfg: ReturnType<typeof getConfig>,
  device?: import('./devices').Device
): Promise<number> {
  const res = await runCaptured(commandLine, folder.uri.fsPath, output, label);
  const found = publishDiagnostics(diagnostics, res.text, folder.uri.fsPath);
  const findings = analyzeLog(res.text, cfg, device);
  if (findings.length > 0) {
    output.appendLine(renderAnalysis(findings));
  }
  if (res.code === 0) {
    output.appendLine(`✓ ${label} erfolgreich.`);
  } else {
    output.appendLine(`✖ ${label} fehlgeschlagen (Code ${res.code}). ${found} Diagnose(n) im Editor.`);
    if (hasMissingToolFinding(findings)) {
      await offerInstallMissing(cfg, output);
    }
  }
  return res.code;
}

/** Fills launch-config defaults from picky.* settings. */
class PickyDebugConfigProvider implements vscode.DebugConfigurationProvider {
  constructor(private readonly ctx: vscode.ExtensionContext) {}
  resolveDebugConfiguration(
    folder: vscode.WorkspaceFolder | undefined,
    config: vscode.DebugConfiguration
  ): vscode.DebugConfiguration {
    const cfg = getConfig(folder?.uri);
    if (!config.gpsimPath) {
      config.gpsimPath = cfg.gpsimPath;
    }
    if (!config.gpvcPath) {
      config.gpvcPath = resolveBin(cfg.gputilsBinDir, 'gpvc');
    }
    if (config.clockHz === undefined) {
      config.clockHz = cfg.clockHz;
    }
    if (!config.device) {
      const dev = loadDevices(this.ctx).find((d) => d.id === cfg.device);
      config.device = dev?.gpsim ?? cfg.device;
    }
    return config;
  }
}

export function activate(ctx: vscode.ExtensionContext): void {
  output = vscode.window.createOutputChannel('Picky');
  diagnostics = vscode.languages.createDiagnosticCollection('picky');
  ctx.subscriptions.push(output, diagnostics);
  createStatusBar(ctx);

  ctx.subscriptions.push(
    vscode.window.registerTreeDataProvider('pickyActions', new PickyActionsProvider())
  );

  ctx.subscriptions.push(
    vscode.tasks.registerTaskProvider(TASK_TYPE, new PickyTaskProvider(ctx)),
    vscode.debug.registerDebugConfigurationProvider('picky-gpsim', new PickyDebugConfigProvider(ctx))
  );

  ctx.subscriptions.push(
    vscode.commands.registerCommand('picky.initProject', async () => {
      const f = requireFolder();
      if (f) {
        await initProject(ctx, f);
      }
    }),
    vscode.commands.registerCommand('picky.selectDevice', () => selectDevice(ctx)),
    vscode.commands.registerCommand('picky.configure', () => {
      const f = requireFolder();
      if (f) {
        ConfiguratorPanel.show(ctx, f);
      }
    }),
    vscode.commands.registerCommand('picky.showToolchain', showToolchain),
    vscode.commands.registerCommand('picky.configureIntelliSense', async () => {
      const f = requireFolder();
      if (!f) {
        return;
      }
      const cfg = getConfig(f.uri);
      const dev = loadDevices(ctx).find((d) => d.id === cfg.device);
      if (!dev) {
        vscode.window.showErrorMessage(`Picky: Gerät "${cfg.device}" unbekannt.`);
        return;
      }
      await generateCppProperties(f, cfg, dev);
      await generateExtensionsJson(f);
      const pick = await vscode.window.showInformationMessage(
        'Picky: IntelliSense eingerichtet (.vscode/c_cpp_properties.json). ' +
          'Dafür wird Microsofts C/C++-Erweiterung benötigt — sie liefert Code-Vervollständigung ' +
          'und Fehler-Unterstreichung. VS Code schlägt sie unten rechts zur Installation vor.',
        'C/C++-Erweiterung installieren'
      );
      if (pick) {
        await vscode.commands.executeCommand('workbench.extensions.installExtension', 'ms-vscode.cpptools');
      }
    }),
    vscode.commands.registerCommand('picky.check', async () => {
      const f = requireFolder();
      if (!f) {
        return;
      }
      const cfg = getConfig(f.uri);
      output.show(true);
      if (!(await ensureTool(cfg, output, 'cppcheck', 'das Code-Prüfen'))) {
        return;
      }
      const dev = loadDevices(ctx).find((d) => d.id === cfg.device);
      const cmd = cppcheckCommand(cfg, f, collectIncludes(f));
      await runAndDiagnose(f, cmd, 'Code-Prüfung (cppcheck)', cfg, dev);
    }),
    vscode.commands.registerCommand('picky.build', async () => {
      const f = requireFolder();
      if (!f) {
        return;
      }
      try {
        const { commandLine, cfg, device } = await buildCommandLine(ctx, f);
        output.show(true);
        await runAndDiagnose(f, commandLine, 'Build', cfg, device);
      } catch (e) {
        vscode.window.showErrorMessage(`Picky: ${(e as Error).message}`);
      }
    }),
    vscode.commands.registerCommand('picky.simulate', () => startSimulation(ctx)),
    vscode.commands.registerCommand('picky.flash', async () => {
      const f = requireFolder();
      if (f) {
        try {
          await runTask(await createFlashTask(ctx, f));
        } catch (e) {
          vscode.window.showErrorMessage(`Picky: ${(e as Error).message}`);
        }
      }
    }),
    vscode.commands.registerCommand('picky.importPacks', async () => {
      const f = requireFolder();
      if (!f) {
        return;
      }
      const root = defaultPacksRoot();
      output.show(true);
      output.appendLine(`Picky: Importiere Geräte aus installierten Packs (${root}) ...`);
      const r = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: 'Picky: Geräte-Import aus Packs' },
        async () => importFromPacks(root)
      );
      if (r.devices.length === 0) {
        output.appendLine(
          'Keine Geräte gefunden. Sind über den MPLAB-X Pack-Manager Device Family Packs installiert ' +
            `(erwartet unter ${root})?`
        );
        vscode.window.showWarningMessage('Picky: Keine Packs gefunden — nichts importiert.');
        return;
      }
      const dir = path.join(f.uri.fsPath, '.picky', 'devices');
      await fs.promises.mkdir(dir, { recursive: true });
      const out = path.join(dir, 'imported.json');
      await fs.promises.writeFile(out, JSON.stringify(r.devices, null, 2), 'utf8');
      clearDeviceCache();
      const byFam = r.devices.reduce<Record<string, number>>((m, d) => {
        m[d.family] = (m[d.family] ?? 0) + 1;
        return m;
      }, {});
      output.appendLine(
        `Importiert: ${r.devices.length} Geräte aus ${r.packs} Packs — ` +
          Object.entries(byFam)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ') +
          `\n-> ${out}`
      );
      vscode.window.showInformationMessage(
        `Picky: ${r.devices.length} Geräte importiert (u. a. ${byFam['pic32c'] ?? 0} ARM-Cortex-PIC32). ` +
          'Jetzt über "Compiler & Ziel-MCU wählen" verfügbar.'
      );
    }),
    vscode.commands.registerCommand('picky.clean', async () => {
      const f = requireFolder();
      if (f) {
        await runTask(createCleanTask(f));
      }
    })
  );

  // Re-scan user device files when workspace folders change.
  ctx.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(() => clearDeviceCache())
  );
}

export function deactivate(): void {
  /* nothing to clean up */
}
