import * as path from 'path';
import * as fs from 'fs';
import { PickyConfig, resolveBin } from './config';
import { Device } from './devices';

export interface BuildStep {
  command: string;
  args: string[];
}

export interface BuildPlan {
  steps: BuildStep[];
  /** problemMatcher name contributed in package.json. */
  problemMatcher: string;
  /** Absolute path of the primary programmable artifact (.hex). */
  hexPath: string;
  /** Absolute path of the debug artifact (.cod) if the toolchain emits one. */
  codPath?: string;
}

export interface BuildContext {
  cfg: PickyConfig;
  device: Device;
  /** Absolute source file paths. */
  sources: string[];
  /** Absolute output directory. */
  buildDir: string;
  /** Project base name (no extension). */
  project: string;
  /** Absolute include directories. */
  includes: string[];
}

function incFlags(includes: string[]): string[] {
  return includes.map((i) => `-I${i}`);
}

/** Preprocessor define selecting the HAL register backend for this device. */
function familyDefine(device: Device): string {
  const map: Record<string, string> = {
    pic14: 'PIC14',
    pic16: 'PIC18',
    pic24: 'PIC24',
    dspic: 'DSPIC',
    pic32: 'PIC32',
    pic32c: 'PIC32C',
  };
  return `-DPICKY_FAMILY_${map[device.family] ?? 'PIC14'}`;
}

/** Build a toolchain-specific plan. Throws if the device/compiler combo is unsupported. */
export function makeBuildPlan(ctx: BuildContext): BuildPlan {
  switch (ctx.cfg.compiler) {
    case 'sdcc':
      return sdccPlan(ctx);
    case 'xc8':
      return xc8Plan(ctx);
    case 'xc16':
      return xc16Plan(ctx);
    case 'xc32':
      return xc32Plan(ctx);
    default:
      throw new Error(`Unbekannter Compiler: ${ctx.cfg.compiler}`);
  }
}

function sdccPlan(ctx: BuildContext): BuildPlan {
  const { cfg, device } = ctx;
  if (device.family !== 'pic14' && device.family !== 'pic16') {
    throw new Error(
      `SDCC unterstützt ${device.name} (${device.family}) nicht. Für PIC24/dsPIC bitte XC16 wählen.`
    );
  }
  if (!device.sdccProc) {
    throw new Error(`Für ${device.name} ist kein SDCC-Prozessor (sdccProc) definiert.`);
  }
  const arch = device.family === 'pic16' ? 'pic16' : 'pic14';
  const hexPath = path.join(ctx.buildDir, `${ctx.project}.hex`);
  const codPath = path.join(ctx.buildDir, `${ctx.project}.cod`);
  const target = [`-m${arch}`, `-p${device.sdccProc}`, '--use-non-free'];
  const compileCommon = [
    ...target,
    `-DF_CPU=${cfg.clockHz}UL`,
    familyDefine(device),
    ...incFlags(ctx.includes),
    ...cfg.extraCFlags,
  ];
  // SDCC-PIC übersetzt nur EINE Quelldatei pro Aufruf → je Datei ein -c, dann linken.
  const steps: BuildStep[] = [];
  const objects: string[] = [];
  for (const src of ctx.sources) {
    const obj = path.join(ctx.buildDir, path.basename(src).replace(/\.c$/i, '') + '.o');
    steps.push({ command: cfg.sdccPath, args: ['-c', ...compileCommon, src, '-o', obj] });
    objects.push(obj);
  }
  steps.push({ command: cfg.sdccPath, args: [...target, ...objects, '-o', hexPath] });
  return { steps, problemMatcher: 'sdcc', hexPath, codPath };
}

function xc8Plan(ctx: BuildContext): BuildPlan {
  const { cfg, device } = ctx;
  if (!device.xc8Mcpu) {
    throw new Error(`Für ${device.name} ist kein XC8-Target (xc8Mcpu) definiert. XC8 deckt PIC10/12/16/18 ab.`);
  }
  const hexPath = path.join(ctx.buildDir, `${ctx.project}.hex`);
  const args = [
    `-mcpu=${device.xc8Mcpu}`,
    `-DF_CPU=${cfg.clockHz}UL`,
    familyDefine(device),
    '-O2',
    ...incFlags(ctx.includes),
    ...cfg.extraCFlags,
    '-o',
    hexPath,
    ...ctx.sources,
  ];
  return {
    steps: [{ command: cfg.xc8Path, args }],
    problemMatcher: 'xc',
    hexPath,
  };
}

/**
 * Locate the device linker script (p<MCPU>.gld) under the XC16 support tree.
 * In a standard installation xc16-gcc selects it automatically; in some
 * installations (e.g. an archive extracted without root) the default lookup
 * fails and SFR symbols (_TRISB, _LATB, …) stay unresolved. Passing the script
 * explicitly with -T makes the link deterministic. Best-effort: returns
 * undefined if the tree cannot be located, leaving the automatic path in place.
 */
function findXc16Gld(cfg: PickyConfig, mcpu: string): string | undefined {
  const roots: string[] = [];
  if (cfg.xc16BinDir) {
    roots.push(path.dirname(cfg.xc16BinDir));
  }
  // If xc16Path is an absolute path to the gcc binary, derive the root from it.
  if (path.isAbsolute(cfg.xc16Path)) {
    roots.push(path.dirname(path.dirname(cfg.xc16Path)));
  }
  const file = `p${mcpu}.gld`;
  for (const root of roots) {
    const supportDir = path.join(root, 'support');
    let families: string[];
    try {
      families = fs.readdirSync(supportDir);
    } catch {
      continue;
    }
    for (const fam of families) {
      const candidate = path.join(supportDir, fam, 'gld', file);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

function xc16Plan(ctx: BuildContext): BuildPlan {
  const { cfg, device } = ctx;
  if (device.family !== 'pic24' && device.family !== 'dspic') {
    throw new Error(`XC16 ist für PIC24/dsPIC. ${device.name} ist ${device.family}; bitte SDCC oder XC8 wählen.`);
  }
  if (!device.xc16Mcpu) {
    throw new Error(`Für ${device.name} ist kein XC16-Target (xc16Mcpu) definiert.`);
  }
  const elfPath = path.join(ctx.buildDir, `${ctx.project}.elf`);
  // xc16-bin2hex writes <elf-basename>.hex next to the ELF.
  const hexPath = path.join(ctx.buildDir, `${ctx.project}.hex`);
  const gcc = resolveBin(cfg.xc16BinDir, cfg.xc16Path);
  const bin2hex = resolveBin(cfg.xc16BinDir, 'xc16-bin2hex');
  const gld = findXc16Gld(cfg, device.xc16Mcpu);
  const compileArgs = [
    `-mcpu=${device.xc16Mcpu}`,
    `-DF_CPU=${cfg.clockHz}UL`,
    familyDefine(device),
    '-O1',
    '-g',
    ...incFlags(ctx.includes),
    ...cfg.extraCFlags,
    ...(gld ? ['-T', gld] : []),
    '-o',
    elfPath,
    ...ctx.sources,
  ];
  return {
    steps: [
      { command: gcc, args: compileArgs },
      { command: bin2hex, args: [elfPath, '-omf=elf'] },
    ],
    problemMatcher: 'xc',
    hexPath,
  };
}

/**
 * Locate a PIC32 Device Family Pack (required by XC32 v5+ for -mprocessor).
 * Honours an explicit configured path; otherwise picks the highest installed
 * version of the device's pack (default PIC32MX_DFP) under ~/.mchp_packs.
 */
function findXc32Dfp(cfg: PickyConfig, device: Device): string | undefined {
  if (cfg.xc32Dfp) {
    return cfg.xc32Dfp;
  }
  const packName = device.xc32DfpName || 'PIC32MX_DFP';
  const home = process.env.HOME || process.env.USERPROFILE || '';
  const base = path.join(home, '.mchp_packs', 'Microchip', packName);
  let versions: string[];
  try {
    versions = fs.readdirSync(base).filter((v) => fs.existsSync(path.join(base, v, 'xc32')));
  } catch {
    return undefined;
  }
  if (versions.length === 0) {
    return undefined;
  }
  // Highest version wins (numeric-aware sort).
  versions.sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
  return path.join(base, versions[versions.length - 1]);
}

function xc32Plan(ctx: BuildContext): BuildPlan {
  const { cfg, device } = ctx;
  if (device.family !== 'pic32' && device.family !== 'pic32c') {
    throw new Error(`XC32 ist für PIC32/PIC32C. ${device.name} ist ${device.family}; bitte SDCC/XC8/XC16 wählen.`);
  }
  if (!device.xc32Mcpu) {
    throw new Error(`Für ${device.name} ist kein XC32-Target (xc32Mcpu) definiert.`);
  }
  const elfPath = path.join(ctx.buildDir, `${ctx.project}.elf`);
  const hexPath = path.join(ctx.buildDir, `${ctx.project}.hex`);
  const gcc = resolveBin(cfg.xc32BinDir, cfg.xc32Path);
  const bin2hex = resolveBin(cfg.xc32BinDir, 'xc32-bin2hex');
  const dfp = findXc32Dfp(cfg, device);
  if (!dfp) {
    throw new Error(
      'Kein PIC32 Device Family Pack (DFP) gefunden. XC32 v5+ benötigt -mdfp. ' +
        'Pfad in der Einstellung "picky.xc32Dfp" setzen oder Pack über den MPLAB Pack-Manager installieren.'
    );
  }
  const compileArgs = [
    `-mprocessor=${device.xc32Mcpu}`,
    `-mdfp=${dfp}`,
    `-DF_CPU=${cfg.clockHz}UL`,
    familyDefine(device),
    '-O1',
    '-g',
    ...incFlags(ctx.includes),
    ...cfg.extraCFlags,
    '-o',
    elfPath,
    ...ctx.sources,
  ];
  return {
    steps: [
      { command: gcc, args: compileArgs },
      // xc32-bin2hex writes <elf-basename>.hex next to the ELF.
      { command: bin2hex, args: [elfPath] },
    ],
    problemMatcher: 'xc',
    hexPath,
  };
}

/** Flash command for the configured programmer. */
export function makeFlashStep(cfg: PickyConfig, device: Device, hexPath: string): BuildStep {
  if (cfg.flashTool === 'pk2cmd') {
    // pk2cmd -P<device> -F<hex> -M (program) -R (reset/release)
    const pkDevice = device.id.replace(/^pic/i, 'PIC').toUpperCase();
    return {
      command: cfg.flashToolPath,
      args: [`-P${pkDevice}`, `-F${hexPath}`, '-M', '-R'],
    };
  }
  // ipecmd (MPLAB IPE CLI): -P<device> -TP<programmer> -F<hex> -M (program) -OL (release from reset)
  const ipeDevice = device.id.replace(/^pic/i, '').toUpperCase();
  return {
    command: cfg.flashToolPath,
    args: [`-P${ipeDevice}`, `-TP${cfg.programmer}`, `-F${hexPath}`, '-M', '-OL'],
  };
}
