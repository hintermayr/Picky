import * as vscode from 'vscode';
import * as path from 'path';

export type Compiler = 'sdcc' | 'xc8' | 'xc16' | 'xc32';
/** Device families. 'pic32' = 32-bit MIPS; 'pic32c' = 32-bit ARM Cortex-M
 * (PIC32CM/PIC32CX/PIC32CZ). Both are built with XC32. */
export type Family = 'pic14' | 'pic16' | 'pic24' | 'dspic' | 'pic32' | 'pic32c';

/** Flattened view of the user's picky.* settings for the active workspace folder. */
export interface PickyConfig {
  compiler: Compiler;
  device: string;
  sdccArch: 'pic14' | 'pic16';
  clockHz: number;
  sdccPath: string;
  gputilsBinDir: string;
  xc8Path: string;
  xc16Path: string;
  xc16BinDir: string;
  xc32Path: string;
  xc32BinDir: string;
  /** Path to the PIC32 Device Family Pack (DFP). Empty = auto-detect. */
  xc32Dfp: string;
  /** Microchip packs root (…/packs/Microchip) for XC8/XC32 device support.
   * Empty = auto-detect the installed MPLAB X packs and ~/.mchp_packs. */
  packsDir: string;
  gpsimPath: string;
  flashTool: 'pk2cmd' | 'ipecmd';
  flashToolPath: string;
  programmer: string;
  outputDir: string;
  extraCFlags: string[];
  cppcheckPath: string;
}

export function getConfig(scope?: vscode.Uri): PickyConfig {
  const c = vscode.workspace.getConfiguration('picky', scope);
  return {
    compiler: c.get<Compiler>('compiler', 'sdcc'),
    device: c.get<string>('device', 'pic16f877a').toLowerCase(),
    sdccArch: c.get<'pic14' | 'pic16'>('sdccArch', 'pic14'),
    clockHz: c.get<number>('clockHz', 4000000),
    sdccPath: c.get<string>('sdccPath', 'sdcc'),
    gputilsBinDir: c.get<string>('gputilsBinDir', ''),
    xc8Path: c.get<string>('xc8Path', 'xc8-cc'),
    xc16Path: c.get<string>('xc16Path', 'xc16-gcc'),
    xc16BinDir: c.get<string>('xc16BinDir', ''),
    xc32Path: c.get<string>('xc32Path', 'xc32-gcc'),
    xc32BinDir: c.get<string>('xc32BinDir', ''),
    xc32Dfp: c.get<string>('xc32Dfp', ''),
    packsDir: c.get<string>('packsDir', ''),
    gpsimPath: c.get<string>('gpsimPath', 'gpsim'),
    flashTool: c.get<'pk2cmd' | 'ipecmd'>('flashTool', 'pk2cmd'),
    flashToolPath: c.get<string>('flashToolPath', 'pk2cmd'),
    programmer: c.get<string>('programmer', 'PK4'),
    outputDir: c.get<string>('outputDir', 'build'),
    extraCFlags: c.get<string[]>('extraCFlags', []),
    cppcheckPath: c.get<string>('cppcheckPath', 'cppcheck'),
  };
}

/** The workspace folder we operate on (first one, or the one owning the active editor). */
export function activeWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  const active = vscode.window.activeTextEditor?.document.uri;
  if (active) {
    const wf = vscode.workspace.getWorkspaceFolder(active);
    if (wf) {
      return wf;
    }
  }
  return vscode.workspace.workspaceFolders?.[0];
}

export function outputDirAbs(folder: vscode.WorkspaceFolder, cfg: PickyConfig): string {
  return path.isAbsolute(cfg.outputDir)
    ? cfg.outputDir
    : path.join(folder.uri.fsPath, cfg.outputDir);
}

/** Resolve an executable that may live in a configured bin directory. */
export function resolveBin(binDir: string, name: string): string {
  return binDir ? path.join(binDir, name) : name;
}
