import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import type { Device } from './devices';
import type { Family, Compiler } from './config';

/**
 * Import Microchip devices from the installed device database. Two sources are
 * read, so that "all Microchip controllers" stays maintainable instead of being
 * hand-typed:
 *
 *   1. MPLAB X packs ("/opt/microchip/mplabx/<ver>/packs"): the complete device
 *      database in two formats — the classic EDC ".PIC" files (PIC10/12/16/18,
 *      PIC24, dsPIC30/33, PIC32 MIPS) and ".atdf" files (newer parts, incl. the
 *      ARM Cortex-M PIC32C/CX/CZ/CM families).
 *   2. The pack-manager cache "~/.mchp_packs/Microchip" (same ".atdf" layout).
 *
 * Scope is the whole PIC line plus the ARM Cortex-M PIC32C families. Non-PIC
 * Microchip parts (AVR ATmega/ATtiny, the Atmel-origin SAM ARM parts, MEC, HCS,
 * …) are deliberately excluded by a strict device-name prefix filter: a device
 * is imported only if its name begins with "PIC" or "dsPIC".
 *
 * Honest scope: imported entries carry reliable metadata (family, compiler
 * target, program/RAM size, a coarse peripheral list). They do NOT carry a full
 * pin map or per-device configuration bits — those stay with the hand-crafted,
 * build-verified devices in devices.json, which win on id collision. Imported
 * devices are catalog/build targets.
 */

export interface ImportResult {
  devices: Device[];
  skipped: number;
  packs: number;
  files: number;
}

/** A device is in scope only if its name starts with one of these. */
const NAME_IN_SCOPE = /^(PIC|DSPIC)/;

function tag(xml: string, re: RegExp): string | undefined {
  const m = re.exec(xml);
  return m ? m[1] : undefined;
}

function hex(n: string | undefined): number | undefined {
  if (!n) return undefined;
  const v = /^0x/i.test(n) ? parseInt(n, 16) : parseInt(n, 10);
  return Number.isFinite(v) ? v : undefined;
}

/** -mcpu / -mprocessor token: the part number without the "PIC"/"dsPIC" prefix. */
function mcpuToken(name: string): string {
  return name.replace(/^(dsPIC|PIC)/i, '');
}

/** Coarse peripheral list, derived from SFR/instance names appearing in the XML. */
function peripheralsFromText(xml: string): string[] {
  const t = xml.toLowerCase();
  const out = new Set<string>();
  // 8/16/32-bit SFR name markers, union across families.
  if (/adcon|adres|ad1con|adc\dbuf|"adc/.test(t)) out.add('adc');
  if (/txreg|rcreg|txsta|spbrg|u\dmode|u\dsta|"uart|usart/.test(t)) out.add('uart');
  if (/sspbuf|sspcon|spi\dcon|spi\dstat|"spi/.test(t)) out.add('spi');
  if (/sspadd|i2c\dcon|i2c\dstat|"twi|"i2c/.test(t)) out.add('i2c');
  if (/ccpr|ccp\dcon|"pwm|oc\dcon|tcc\d|mccp|sccp/.test(t)) out.add('pwm');
  if (/tmr\d|t\dcon|tc\d|timer\d/.test(t)) out.add('timer1');
  return [...out];
}

// --------------------------------------------------------------------------
// EDC ".PIC" format (classic PIC + PIC32 + arm32bit PIC32C)
// --------------------------------------------------------------------------

/** edc:arch -> Picky family + default compiler. Undefined = out of scope. */
function classifyEdcArch(arch: string): { family: Family; compiler: Compiler } | undefined {
  switch (arch.toLowerCase()) {
    case '16c5x': // baseline PIC10/12/16C5x
    case '16xxxx': // midrange PIC12/16
    case '16exxx': // enhanced midrange PIC12F1/16F1
      return { family: 'pic14', compiler: 'xc8' };
    case '18xxxx': // PIC18
      return { family: 'pic16', compiler: 'xc8' };
    case '24xxxx': // PIC24F/H/E
      return { family: 'pic24', compiler: 'xc16' };
    case '30xxxx': // dsPIC30
    case '33xxxx': // dsPIC33F/E/C
    case '33axxx': // dsPIC33A (XC-DSC in practice; catalogued under dsPIC)
      return { family: 'dspic', compiler: 'xc16' };
    case '32xxxx': // PIC32 MIPS
      return { family: 'pic32', compiler: 'xc32' };
    case 'arm32bit': // PIC32C/CX/CZ/CM/CK ARM Cortex-M
      return { family: 'pic32c', compiler: 'xc32' };
    default:
      return undefined; // avr8, SEE, HCS, ...
  }
}

/** Sum of (endaddr - beginaddr) over every tag matching `which`. */
function sumRegions(xml: string, which: RegExp): number {
  let total = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(which.source, 'gi');
  while ((m = re.exec(xml))) {
    const begin = hex(tag(m[0], /edc:beginaddr="([^"]+)"/i));
    const end = hex(tag(m[0], /edc:endaddr="([^"]+)"/i));
    if (begin !== undefined && end !== undefined && end > begin) total += end - begin;
  }
  return total;
}

function parseEdc(xml: string, dfpName: string): Device | undefined {
  const name = tag(xml, /<edc:PIC\b[^>]*\bedc:name="([^"]+)"/i);
  const arch = tag(xml, /<edc:PIC\b[^>]*\bedc:arch="([^"]+)"/i) ?? '';
  if (!name || !NAME_IN_SCOPE.test(name.toUpperCase())) return undefined;
  const cls = classifyEdcArch(arch);
  if (!cls) return undefined;

  const proc = mcpuToken(name);
  const dev: Device = {
    id: name.toLowerCase(),
    name,
    family: cls.family,
    ports: [],
    peripherals: peripheralsFromText(xml),
    fuses: [],
  };
  assignCompilerFields(dev, cls, proc, dfpName);

  const prog = sumRegions(xml, /<edc:CodeSector\b[^>]*\/?>/);
  const ram = sumRegions(xml, /<edc:GPRDataSector\b[^>]*\/?>/);
  if (prog > 0) dev.flashWords = prog; // words for 8/16-bit, bytes for 32-bit
  if (ram > 0) dev.ramBytes = ram;
  return dev;
}

// --------------------------------------------------------------------------
// ".atdf" format (newer parts, incl. ARM Cortex-M PIC32C)
// --------------------------------------------------------------------------

function segments(xml: string): { name: string; size: number; type: string }[] {
  const out: { name: string; size: number; type: string }[] = [];
  const re = /<memory-segment\b[^>]*?name="([^"]+)"[^>]*?size="([^"]+)"[^>]*?(?:type="([^"]*)")?[^>]*\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    out.push({ name: m[1], size: hex(m[2]) ?? 0, type: (m[3] ?? '').toLowerCase() });
  }
  return out;
}

const FLASH_NAMES = /^(flash|iflash|code|program|program_mem|boot)/i;
const RAM_NAMES = /(ram|data_mem|data|hsram|dram)/i;

function pickMemory(segs: { name: string; size: number; type: string }[]): {
  flash?: number;
  ram?: number;
} {
  let flash = 0;
  let ram = 0;
  for (const s of segs) {
    const isFlash = s.type === 'flash' || FLASH_NAMES.test(s.name);
    const isRam = (s.type === 'ram' || RAM_NAMES.test(s.name)) && !isFlash;
    if (isFlash && s.size > flash && s.size < 0x4000000) flash = s.size;
    if (isRam && s.size > ram && s.size < 0x1000000) ram = s.size;
  }
  return { flash: flash || undefined, ram: ram || undefined };
}

function classifyAtdf(archRaw: string, familyRaw: string, name: string): { family: Family; compiler: Compiler } | undefined {
  const arch = archRaw.toUpperCase();
  const fam = (familyRaw || name).toUpperCase();
  if (arch.includes('CORTEX') || /^PIC32(CM|CX|CZ|CK)/.test(fam) || /^PIC32(CM|CX|CZ|CK)/.test(name.toUpperCase())) {
    return { family: 'pic32c', compiler: 'xc32' };
  }
  if (arch.includes('MIPS') || /^PIC32/.test(name.toUpperCase())) {
    return { family: 'pic32', compiler: 'xc32' };
  }
  if (/^DSPIC/.test(name.toUpperCase())) {
    return { family: 'dspic', compiler: 'xc16' };
  }
  if (/^PIC24/.test(name.toUpperCase())) {
    return { family: 'pic24', compiler: 'xc16' };
  }
  if (/^PIC18/.test(name.toUpperCase())) {
    return { family: 'pic16', compiler: 'xc8' };
  }
  if (/^PIC1[0-6]/.test(name.toUpperCase())) {
    return { family: 'pic14', compiler: 'xc8' };
  }
  return undefined;
}

function parseAtdf(xml: string, dfpName: string): Device | undefined {
  const name = tag(xml, /<device\b[^>]*\bname="([^"]+)"/i);
  if (!name || !NAME_IN_SCOPE.test(name.toUpperCase())) return undefined;
  const arch = tag(xml, /<device\b[^>]*architecture="([^"]+)"/i) ?? '';
  const family = tag(xml, /<device\b[^>]*family="([^"]+)"/i) ?? '';
  const cls = classifyAtdf(arch, family, name);
  if (!cls) return undefined;

  const proc = mcpuToken(name);
  const mem = pickMemory(segments(xml));
  const dev: Device = {
    id: name.toLowerCase(),
    name,
    family: cls.family,
    ports: [],
    peripherals: peripheralsFromText(xml),
    fuses: [],
  };
  assignCompilerFields(dev, cls, proc, dfpName);
  if (mem.ram) dev.ramBytes = mem.ram;
  if (mem.flash) dev.flashWords = mem.flash;
  return dev;
}

// --------------------------------------------------------------------------
// Shared
// --------------------------------------------------------------------------

function assignCompilerFields(
  dev: Device,
  cls: { family: Family; compiler: Compiler },
  proc: string,
  dfpName: string
): void {
  switch (cls.compiler) {
    case 'xc32':
      dev.xc32Mcpu = proc;
      if (dfpName) dev.xc32DfpName = dfpName;
      break;
    case 'xc16':
      dev.xc16Mcpu = proc;
      break;
    case 'xc8':
    case 'sdcc':
      dev.xc8Mcpu = proc;
      dev.sdccProc = proc.toLowerCase();
      if (dfpName) dev.xc8DfpName = dfpName;
      // gpsim handles the 12/14-bit midrange cores well; offer it there only.
      if (cls.family === 'pic14') dev.gpsim = 'p' + proc.toLowerCase();
      break;
  }
}

/** A device file worth reading: name begins with PIC/dsPIC and ends .PIC/.atdf. */
function inScopeFile(basename: string): boolean {
  const lower = basename.toLowerCase();
  if (!/^(pic|dspic)/.test(lower)) return false;
  return lower.endsWith('.pic') || lower.endsWith('.atdf');
}

/** The pack directory name (…/Microchip/<PACK>/…) for a device file path. */
function dfpNameFor(file: string): string {
  const parts = file.split(path.sep);
  const i = parts.lastIndexOf('Microchip');
  return i >= 0 && i + 1 < parts.length ? parts[i + 1] : '';
}

function walk(dir: string, acc: string[]): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      walk(p, acc);
    } else if (e.isFile() && inScopeFile(e.name)) {
      acc.push(p);
    }
  }
}

/** Latest "/opt/microchip/mplabx/vX.Y/packs/Microchip", if MPLAB X is installed. */
function mplabxPacksRoot(): string | undefined {
  const base = path.join(path.sep, 'opt', 'microchip', 'mplabx');
  let versions: fs.Dirent[];
  try {
    versions = fs.readdirSync(base, { withFileTypes: true });
  } catch {
    return undefined;
  }
  const vers = versions
    .filter((e) => e.isDirectory() && /^v[0-9.]+$/i.test(e.name))
    .map((e) => e.name)
    .sort((a, b) => cmpVersion(a.replace(/^v/i, ''), b.replace(/^v/i, '')));
  for (let i = vers.length - 1; i >= 0; i--) {
    const root = path.join(base, vers[i], 'packs', 'Microchip');
    if (fs.existsSync(root)) return root;
  }
  return undefined;
}

function cmpVersion(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}

/** Default roots to scan, most complete first. */
export function defaultPacksRoots(): string[] {
  const roots: string[] = [];
  const mplabx = mplabxPacksRoot();
  if (mplabx) roots.push(mplabx);
  roots.push(path.join(os.homedir(), '.mchp_packs', 'Microchip'));
  return roots.filter((r) => fs.existsSync(r));
}

/** Back-compat: the first default root (pack-manager cache if no MPLAB X). */
export function defaultPacksRoot(): string {
  return defaultPacksRoots()[0] ?? path.join(os.homedir(), '.mchp_packs', 'Microchip');
}

/** Scan one or more pack roots and return imported devices (PIC-branded only). */
export function importFromPacks(roots: string | string[] = defaultPacksRoots()): ImportResult {
  const result: ImportResult = { devices: [], skipped: 0, packs: 0, files: 0 };
  const rootList = (Array.isArray(roots) ? roots : [roots]).filter(Boolean);
  const seen = new Set<string>();
  const packDirs = new Set<string>();

  for (const root of rootList) {
    const files: string[] = [];
    walk(root, files);
    for (const f of files) {
      result.files++;
      const dfp = dfpNameFor(f);
      if (dfp) packDirs.add(dfp);
      try {
        const xml = fs.readFileSync(f, 'utf8');
        const dev = f.toLowerCase().endsWith('.atdf') ? parseAtdf(xml, dfp) : parseEdc(xml, dfp);
        if (!dev) {
          result.skipped++;
          continue;
        }
        if (seen.has(dev.id)) continue; // first root wins (most complete)
        seen.add(dev.id);
        result.devices.push(dev);
      } catch {
        result.skipped++;
      }
    }
  }
  result.packs = packDirs.size;
  result.devices.sort((a, b) => a.id.localeCompare(b.id));
  return result;
}

// CLI: `node out/packimport.js [root ...] [--out <file>]` — regenerates the
// bundled devices.generated.json from the machine's installed device database.
if (require.main === module) {
  const argv = process.argv.slice(2);
  let outFile = path.join(__dirname, '..', 'devices', 'devices.generated.json');
  const roots: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') outFile = argv[++i];
    else roots.push(argv[i]);
  }
  const r = importFromPacks(roots.length ? roots : defaultPacksRoots());
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(r.devices, null, 2), 'utf8');
  const byFam = r.devices.reduce<Record<string, number>>((m, d) => {
    m[d.family] = (m[d.family] ?? 0) + 1;
    return m;
  }, {});
  // eslint-disable-next-line no-console
  console.log(
    `Importiert: ${r.devices.length} Geräte aus ${r.packs} Packs ` +
      `(${r.files} Dateien gelesen, übersprungen ${r.skipped}).`,
    byFam,
    `\n-> ${outFile}`
  );
}
