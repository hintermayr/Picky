import * as cp from 'child_process';
import { PickyConfig, resolveBin } from './config';

export interface ToolStatus {
  name: string;
  path: string;
  found: boolean;
  version?: string;
}

function probe(bin: string, args: string[]): { found: boolean; version?: string } {
  try {
    const out = cp.execFileSync(bin, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 5000,
    });
    const line = (out || '').split('\n').find((l) => l.trim().length > 0);
    return { found: true, version: line?.trim() };
  } catch (e) {
    const err = e as { stdout?: string; status?: number };
    // Some tools print version then exit non-zero; still count as found.
    if (typeof err.stdout === 'string' && err.stdout.trim().length > 0) {
      return { found: true, version: err.stdout.split('\n')[0].trim() };
    }
    return { found: false };
  }
}

export function checkToolchain(cfg: PickyConfig): ToolStatus[] {
  const list: ToolStatus[] = [];
  const add = (name: string, path: string, args: string[]) => {
    const r = probe(path, args);
    list.push({ name, path, found: r.found, version: r.version });
  };

  switch (cfg.compiler) {
    case 'sdcc':
      add('SDCC', cfg.sdccPath, ['--version']);
      add('gpasm', resolveBin(cfg.gputilsBinDir, 'gpasm'), ['--version']);
      add('gplink', resolveBin(cfg.gputilsBinDir, 'gplink'), ['--version']);
      break;
    case 'xc8':
      add('XC8 (xc8-cc)', cfg.xc8Path, ['--version']);
      break;
    case 'xc16':
      add('XC16 (xc16-gcc)', resolveBin(cfg.xc16BinDir, cfg.xc16Path), ['--version']);
      add('xc16-bin2hex', resolveBin(cfg.xc16BinDir, 'xc16-bin2hex'), ['--version']);
      add('xc16-gdb', resolveBin(cfg.xc16BinDir, 'xc16-gdb'), ['--version']);
      break;
    case 'xc32':
      add('XC32 (xc32-gcc)', resolveBin(cfg.xc32BinDir, cfg.xc32Path), ['--version']);
      add('xc32-bin2hex', resolveBin(cfg.xc32BinDir, 'xc32-bin2hex'), ['--version']);
      add('xc32-gdb', resolveBin(cfg.xc32BinDir, 'xc32-gdb'), ['--version']);
      break;
  }
  add('gpsim (Debugger 8-Bit)', cfg.gpsimPath, ['--version']);
  add('cppcheck (Code-Checker)', cfg.cppcheckPath, ['--version']);
  add(`Programmer (${cfg.flashTool})`, cfg.flashToolPath, cfg.flashTool === 'pk2cmd' ? ['-?V'] : ['/?']);
  return list;
}

export function formatToolchain(list: ToolStatus[]): string {
  return list
    .map((t) => {
      const mark = t.found ? '✓' : '✗';
      const ver = t.version ? `  — ${t.version}` : '';
      const miss = t.found ? '' : '  (nicht gefunden)';
      return `${mark} ${t.name} [${t.path}]${ver}${miss}`;
    })
    .join('\n');
}
