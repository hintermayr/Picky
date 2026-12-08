import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import type { Device } from './devices';
import type { Family, Compiler } from './config';

/**
 * Import Microchip devices from installed Device Family Packs (.atdf files under
 * ~/.mchp_packs). This is how "all Microchip controllers" is kept maintainable:
 * instead of hand-typing thousands of parts, Picky reads the packs the user has
 * installed and turns each device into a selectable, buildable target — including
 * the ARM Cortex-M PIC32C families.
 *
 * Honest scope: imported entries carry reliable metadata (family, compiler target,
 * flash/RAM, peripheral instances). They do NOT carry a full pin map or the
 * per-device configuration bits — those stay with the hand-crafted, build-verified
 * devices in devices.json. Imported devices are catalog/build targets; open the
 * configurator's limits accordingly.
 */

export interface ImportResult {
  devices: Device[];
  skipped: number;
  packs: number;
}

const PIC_PACK_RE = /(PIC32|dsPIC)/i;

function tag(xml: string, re: RegExp): string | undefined {
  const m = re.exec(xml);
  return m ? m[1] : undefined;
}

function hex(n: string | undefined): number | undefined {
  if (!n) return undefined;
  const v = /^0x/i.test(n) ? parseInt(n, 16) : parseInt(n, 10);
  return Number.isFinite(v) ? v : undefined;
}

/** Collect all memory segments as {name, size, type}. */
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
    // ignore the whole-space mirror segments (kseg*) that are huge or overlap
    if (isFlash && s.size > flash && s.size < 0x4000000) flash = s.size;
    if (isRam && s.size > ram && s.size < 0x1000000) ram = s.size;
  }
  return { flash: flash || undefined, ram: ram || undefined };
}

/** Peripheral instance names -> Picky HAL peripheral tokens. */
function peripherals(xml: string): string[] {
  const names = new Set<string>();
  const re = /<instance\s+name="([^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    names.add(m[1].toUpperCase());
  }
  const out = new Set<string>();
  for (const n of names) {
    if (/^ADC\d*$/.test(n) || n.startsWith('ADC')) out.add('adc');
    if (/^(U\d*ART|UART\d*|USART\d*)/.test(n)) out.add('uart');
    if (/^(SPI\d+|SERCOM\d+)/.test(n)) out.add('spi');
    if (/^(I2C\d+|TWI\d*)/.test(n)) out.add('i2c');
    if (/^(TMR\d+|TC\d+|TIMER\d+|CT\b)/.test(n)) out.add('timer1');
    if (/^(OCMP\d+|OC\d+|TCC\d+|CCP\d+|MCCP\d+|SCCP\d+)/.test(n)) out.add('pwm');
    if (/^SERCOM\d+/.test(n)) {
      out.add('uart');
      out.add('i2c');
    }
  }
  return [...out];
}

function classify(archRaw: string, familyRaw: string): { family: Family; compiler: Compiler } | undefined {
  const arch = archRaw.toUpperCase();
  const fam = familyRaw.toUpperCase();
  if (arch.includes('CORTEX') || fam.startsWith('PIC32CM') || fam.startsWith('PIC32CX') || fam.startsWith('PIC32CZ')) {
    return { family: 'pic32c', compiler: 'xc32' };
  }
  if (arch.includes('MIPS') || fam.startsWith('PIC32')) {
    return { family: 'pic32', compiler: 'xc32' };
  }
  if (fam.startsWith('DSPIC')) {
    return { family: 'dspic', compiler: 'xc16' };
  }
  return undefined;
}

/** -mprocessor / -mcpu token: the part number without the leading "PIC"/"ds". */
function mcpuToken(name: string): string {
  return name.replace(/^PIC/i, '').replace(/^ds/i, '');
}

function parseAtdf(xml: string, dfpName: string): Device | undefined {
  const name = tag(xml, /<device\b[^>]*\bname="([^"]+)"/i);
  const arch = tag(xml, /<device\b[^>]*architecture="([^"]+)"/i) ?? '';
  const family = tag(xml, /<device\b[^>]*family="([^"]+)"/i) ?? '';
  if (!name) return undefined;
  const cls = classify(arch, family);
  if (!cls) return undefined;

  const mem = pickMemory(segments(xml));
  const dev: Device = {
    id: name.toLowerCase(),
    name,
    family: cls.family,
    ports: [],
    peripherals: peripherals(xml),
    fuses: [],
  };
  if (cls.compiler === 'xc32') {
    dev.xc32Mcpu = mcpuToken(name);
    dev.xc32DfpName = dfpName;
  } else if (cls.compiler === 'xc16') {
    dev.xc16Mcpu = mcpuToken(name);
  }
  if (mem.ram) dev.ramBytes = mem.ram;
  if (mem.flash) dev.flashWords = mem.flash; // 32-bit: bytes (informational)
  return dev;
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
    } else if (e.isFile() && e.name.toLowerCase().endsWith('.atdf')) {
      acc.push(p);
    }
  }
}

export function defaultPacksRoot(): string {
  return path.join(os.homedir(), '.mchp_packs', 'Microchip');
}

/** Scan the packs root and return imported devices (PIC-branded only). */
export function importFromPacks(packsRoot = defaultPacksRoot()): ImportResult {
  const result: ImportResult = { devices: [], skipped: 0, packs: 0 };
  let packDirs: string[] = [];
  try {
    packDirs = fs
      .readdirSync(packsRoot, { withFileTypes: true })
      .filter((e) => e.isDirectory() && PIC_PACK_RE.test(e.name))
      .map((e) => e.name);
  } catch {
    return result;
  }
  const seen = new Set<string>();
  for (const pack of packDirs) {
    result.packs++;
    const files: string[] = [];
    walk(path.join(packsRoot, pack), files);
    for (const f of files) {
      try {
        const xml = fs.readFileSync(f, 'utf8');
        const dev = parseAtdf(xml, pack);
        if (!dev) {
          result.skipped++;
          continue;
        }
        if (seen.has(dev.id)) {
          continue;
        }
        seen.add(dev.id);
        result.devices.push(dev);
      } catch {
        result.skipped++;
      }
    }
  }
  result.devices.sort((a, b) => a.id.localeCompare(b.id));
  return result;
}

// CLI: `node out/packimport.js [packsRoot] [outFile]` — used to (re)generate the
// bundled devices.generated.json from the machine's installed packs.
if (require.main === module) {
  const packsRoot = process.argv[2] || defaultPacksRoot();
  const outFile = process.argv[3] || path.join(__dirname, '..', 'devices', 'devices.generated.json');
  const r = importFromPacks(packsRoot);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(r.devices, null, 2), 'utf8');
  const byFam = r.devices.reduce<Record<string, number>>((m, d) => {
    m[d.family] = (m[d.family] ?? 0) + 1;
    return m;
  }, {});
  // eslint-disable-next-line no-console
  console.log(
    `Importiert: ${r.devices.length} Geräte aus ${r.packs} Packs (übersprungen ${r.skipped}).`,
    byFam,
    `\n-> ${outFile}`
  );
}
