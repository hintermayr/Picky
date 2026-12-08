import * as cp from 'child_process';
import * as path from 'path';

export interface CodMap {
  /** "basename.c:line" -> program address */
  lineToAddr: Map<string, number>;
  /** program address -> { file, line } */
  addrToLine: Array<{ addr: number; file: string; line: number }>;
}

/**
 * Baut die C-Zeile<->Adresse-Zuordnung aus einer .cod-Datei, indem die Ausgabe von
 * gpvc (gputils cod viewer) geparst wird. In der Zeilennummern-Tabelle trägt jede
 * Zeile eine absolute Adresse; die unmittelbar folgende `.line N; "datei"`-Direktive
 * markiert den Beginn der C-Quellzeile N an genau dieser Adresse.
 */
export function parseCodMap(gpvcPath: string, codFile: string): CodMap {
  const map: CodMap = { lineToAddr: new Map(), addrToLine: [] };
  let out: string;
  try {
    out = cp.execFileSync(gpvcPath, [codFile], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  } catch {
    return map;
  }
  const rowRe = /^\s*\d+\s+\d+\s+([0-9a-fA-F]{6})\s/;
  const lineRe = /\.line\s+(\d+);\s*"([^"]+)"/;
  let inTab = false;
  let lastAddr: number | null = null;
  for (const l of out.split('\n')) {
    if (/LstLn\s+SrcLn/.test(l)) {
      inTab = true;
      continue;
    }
    if (!inTab) {
      continue;
    }
    const r = rowRe.exec(l);
    if (r) {
      lastAddr = parseInt(r[1], 16);
      continue;
    }
    const m = lineRe.exec(l);
    if (m && lastAddr !== null) {
      const file = path.basename(m[2]);
      const line = parseInt(m[1], 10);
      const key = `${file}:${line}`;
      if (!map.lineToAddr.has(key)) {
        map.lineToAddr.set(key, lastAddr);
      }
      map.addrToLine.push({ addr: lastAddr, file, line });
    }
  }
  map.addrToLine.sort((a, b) => a.addr - b.addr);
  return map;
}

/** Nearest source location at or below the given program address. */
export function locationForAddr(map: CodMap, addr: number): { file: string; line: number } | undefined {
  let best: { file: string; line: number } | undefined;
  for (const e of map.addrToLine) {
    if (e.addr <= addr) {
      best = { file: e.file, line: e.line };
    } else {
      break;
    }
  }
  return best;
}
