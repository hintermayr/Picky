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

/** Candidate Microchip "packs/Microchip" roots, most complete first. */
function packsBases(cfg: PickyConfig): string[] {
  const bases: string[] = [];
  if (cfg.packsDir) {
    bases.push(cfg.packsDir);
  }
  // An installed MPLAB X bundles the full device database under packs/Microchip.
  const mplabx = path.join(path.sep, 'opt', 'microchip', 'mplabx');
  try {
    const vers = fs
      .readdirSync(mplabx)
      .filter((v) => /^v[0-9.]+$/i.test(v))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    for (let i = vers.length - 1; i >= 0; i--) {
      bases.push(path.join(mplabx, vers[i], 'packs', 'Microchip'));
    }
  } catch {
    /* MPLAB X not installed */
  }
  const home = process.env.HOME || process.env.USERPROFILE || '';
  if (home) {
    bases.push(path.join(home, '.mchp_packs', 'Microchip'));
  }
  return bases.filter((b) => {
    try {
      return fs.existsSync(b);
    } catch {
      return false;
    }
  });
}

/**
 * Resolve the highest-versioned DFP directory for `packName` that actually
 * carries the requested compiler's device support (subdir "xc8" or "xc32").
 * Returns the version directory (e.g. …/PIC16Fxxx_DFP/1.8.167); the caller
 * appends the subdir. Best-effort: undefined if nothing is found.
 */
function findDfpDir(cfg: PickyConfig, packName: string, subdir: string): string | undefined {
  for (const base of packsBases(cfg)) {
    const packDir = path.join(base, packName);
    let versions: string[];
    try {
      versions = fs.readdirSync(packDir).filter((v) => fs.existsSync(path.join(packDir, v, subdir)));
    } catch {
      continue;
    }
    if (versions.length === 0) {
      continue;
    }
    versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    return path.join(packDir, versions[versions.length - 1]);
  }
  return undefined;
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
  // XC8 v3+ keeps device support in packs: without -mdfp it aborts with
  // "no device-support files specified". Resolve it from the device's DFP.
  const mdfp: string[] = [];
  if (device.xc8DfpName) {
    const dfpDir = findDfpDir(cfg, device.xc8DfpName, 'xc8');
    if (dfpDir) {
      mdfp.push(`-mdfp=${path.join(dfpDir, 'xc8')}`);
    }
  }
  const args = [
    `-mcpu=${device.xc8Mcpu}`,
    ...mdfp,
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
 * version of the device's pack (default PIC32MX_DFP) from the MPLAB X packs or
 * ~/.mchp_packs.
 */
function findXc32Dfp(cfg: PickyConfig, device: Device): string | undefined {
  if (cfg.xc32Dfp) {
    return cfg.xc32Dfp;
  }
  const packName = device.xc32DfpName || 'PIC32MX_DFP';
  // Names the device's xc32 support directory may carry (seen both with and
  // without the "PIC" prefix across packs).
  const names = [device.name, device.xc32Mcpu]
    .filter((s): s is string => !!s)
    .map((s) => s.toLowerCase());

  for (const base of packsBases(cfg)) {
    const packDir = path.join(base, packName);
    let versions: string[];
    try {
      versions = fs.readdirSync(packDir);
    } catch {
      continue;
    }
    versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    for (let i = versions.length - 1; i >= 0; i--) {
      const verDir = path.join(packDir, versions[i]);
      // Flat layout (PIC32 MIPS, PIC32CX-SG…): xc32 directly under the version.
      if (fs.existsSync(path.join(verDir, 'xc32'))) {
        return verDir;
      }
      // Nested layout (PIC32CK, PIC32CM-JH…): <ver>/<sub-variant>/xc32, where the
      // sub-variant that carries this part has xc32/<deviceName>/.
      let fallback: string | undefined;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(verDir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const e of entries) {
        if (!e.isDirectory()) {
          continue;
        }
        const xc32 = path.join(verDir, e.name, 'xc32');
        if (!fs.existsSync(xc32)) {
          continue;
        }
        fallback = fallback ?? path.join(verDir, e.name);
        let devDirs: string[];
        try {
          devDirs = fs.readdirSync(xc32);
        } catch {
          devDirs = [];
        }
        if (devDirs.some((d) => names.includes(d.toLowerCase()))) {
          return path.join(verDir, e.name);
        }
      }
      if (fallback) {
        return fallback;
      }
    }
  }
  return undefined;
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
