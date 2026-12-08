import { PickyConfig } from './config';
import { Device } from './devices';

/**
 * Build-/Check-Log-Analyse.
 *
 * Compiler, Assembler und Linker reden in Fehlermeldungen, die für Einsteiger
 * oft kryptisch sind — und bei den PIC-Toolchains stecken die eigentlichen
 * Ursachen häufig ganz woanders als dort, wo die Meldung entsteht (fehlendes
 * Linkerskript, fehlendes DFP, ein bekannter SDCC-Compilerfehler ...). Dieser
 * Analysator erkennt die wiederkehrenden Muster und erklärt Ursache und Abhilfe
 * im Klartext, statt den Nutzer mit der Rohmeldung allein zu lassen.
 */

export type Severity = 'error' | 'warning' | 'hint';

export interface Finding {
  severity: Severity;
  title: string;
  /** Was ist wirklich passiert? */
  explanation: string;
  /** Was tun? */
  fix: string;
  /** Die auslösende Zeile(n) aus dem Log, zur Orientierung. */
  evidence?: string;
}

interface Rule {
  /** Trifft die Regel auf das (ganze) Log zu? Gibt ggf. die Beleg-Zeile zurück. */
  match: (log: string, ctx: Ctx) => string | undefined;
  make: (evidence: string | undefined, ctx: Ctx) => Finding;
}

interface Ctx {
  cfg: PickyConfig;
  device?: Device;
}

function firstLineMatching(log: string, re: RegExp): string | undefined {
  for (const line of log.split('\n')) {
    if (re.test(line)) {
      return line.trim();
    }
  }
  return undefined;
}

const RULES: Rule[] = [
  // --- Werkzeug fehlt -----------------------------------------------------
  {
    match: (log) =>
      firstLineMatching(log, /command not found|Kommando nicht gefunden|not found|exit code: 127|: 127\b/i),
    make: (ev) => ({
      severity: 'error',
      title: 'Ein Werkzeug der Toolchain fehlt',
      explanation:
        'Ein aufgerufenes Programm (Compiler, Assembler, Linker, cppcheck oder Programmer) ' +
        'wurde nicht gefunden — die Shell meldet "command not found" bzw. Exit-Code 127.',
      fix:
        'Prüfe "Toolchain-Status". Fehlende Werkzeuge über die angebotene Installation einrichten ' +
        'oder den Pfad in den Picky-Einstellungen (z. B. picky.sdccPath, picky.xc16BinDir) korrekt setzen.',
      evidence: ev,
    }),
  },
  // --- XC16: Device-Linkerskript (.gld) fehlt -----------------------------
  {
    match: (log, ctx) => {
      if (ctx.cfg.compiler !== 'xc16') return undefined;
      return firstLineMatching(
        log,
        /undefined (reference|symbol).*_(TRIS|LAT|PORT|AD1PCFG|U\dMODE)|cannot find.*\.gld/i
      );
    },
    make: (ev) => ({
      severity: 'error',
      title: 'XC16: Device-Linkerskript (.gld) nicht angewendet',
      explanation:
        'Beim Linken bleiben SFR-Symbole wie _TRISB, _LATB oder _AD1PCFGL unaufgelöst. ' +
        'In dieser XC16-Installation wird das Geräte-Linkerskript (p<MCU>.gld) nicht automatisch ' +
        'angezogen — ohne es kennt der Linker die Register-Adressen nicht.',
      fix:
        'Das passende .gld explizit mitgeben: -T <xc16>/support/<Familie>/gld/p<MCU>.gld. ' +
        'Picky sucht es normalerweise selbst (findXc16Gld) — schlägt das fehl, picky.xc16BinDir ' +
        'prüfen, damit der support-Ordner gefunden wird.',
      evidence: ev,
    }),
  },
  // --- XC16: FGS-Pragma kollidiert mit GLD --------------------------------
  {
    match: (log) => firstLineMatching(log, /__FGS\b.*(beyond|overflow|MEMORY region)/i),
    make: (ev) => ({
      severity: 'error',
      title: 'XC16: FGS-Config-Pragma kollidiert mit dem Linkerskript',
      explanation:
        'Die FGS-Pragmas (GSS/GWRP) beanspruchen einen Config-Speicherbereich, den das Device-GLD ' +
        'bereits anders belegt — der Linker meldet, __FGS liege außerhalb der Speicherregion.',
      fix:
        'Die FGS-Einstellungen entsprechen hier ohnehin den Vorgaben — die betreffenden ' +
        '#pragma config (GSS/GWRP) weglassen.',
      evidence: ev,
    }),
  },
  // --- XC32: Device Family Pack fehlt -------------------------------------
  {
    match: (log, ctx) => {
      if (ctx.cfg.compiler !== 'xc32') return undefined;
      return firstLineMatching(log, /No DFP location|-mdfp|Device Family Pack|cannot open.*\.ld/i);
    },
    make: (ev) => ({
      severity: 'error',
      title: 'XC32: Device Family Pack (DFP) fehlt',
      explanation:
        'Ab XC32 v5 bringt der Compiler keine Geräte-Header und Linkerskripte mehr mit. ' +
        'Ohne -mdfp=<Pfad> findet er weder p32mxXXXX.h noch das .ld des Chips.',
      fix:
        'Das passende DFP installieren (MPLAB-X Packs bzw. ~/.mchp_packs) und picky.xc32Dfp setzen — ' +
        'Picky sucht sonst automatisch das neueste passende Pack.',
      evidence: ev,
    }),
  },
  // --- SDCC: bekannter Code-Generator-Fehler (ICE) ------------------------
  {
    match: (log) => firstLineMatching(log, /SDCCsymt\.c:1065|internal error.*SDCC|code generation error/i),
    make: (ev) => ({
      severity: 'error',
      title: 'SDCC: interner Code-Generator-Fehler (bekannt)',
      explanation:
        'Der pic14-Code-Generator von SDCC stolpert über eine 32-Bit-Division (long), die unmittelbar ' +
        'vor SFR-Bitzugriffen steht — ein bekannter interner Fehler (SDCCsymt.c:1065).',
      fix:
        'Die betroffene Rechnung auf reine 16-Bit-Arithmetik umstellen (keine long-Division). ' +
        'In der HAL ist z. B. hal_pwm bereits entsprechend umgeschrieben.',
      evidence: ev,
    }),
  },
  // --- Speicher voll ------------------------------------------------------
  {
    match: (log) =>
      firstLineMatching(log, /will not fit in region|region .* overflowed|exceeds|insufficient (ROM|RAM|memory)|section .* overlaps/i),
    make: (ev) => ({
      severity: 'error',
      title: 'Programm passt nicht in den Speicher',
      explanation:
        'Der Linker meldet einen Überlauf: Code (Flash) oder Variablen (RAM) übersteigen die Kapazität ' +
        'des gewählten Chips. Gerade die kleinen PICs haben sehr wenig RAM.',
      fix:
        'Code/Daten verkleinern (weniger globale Puffer, const ins Flash, kleinere Typen) oder einen ' +
        'größeren Chip wählen. Die Zahlen des Ziels zeigt der Konfigurator (Flash/RAM).',
      evidence: ev,
    }),
  },
  // --- Fehlender Header / implizite Deklaration ---------------------------
  {
    match: (log) =>
      firstLineMatching(log, /No such file or directory|fatal error:.*\.h|implicit declaration of function/i),
    make: (ev) => ({
      severity: 'error',
      title: 'Header nicht gefunden oder Funktion unbekannt',
      explanation:
        'Eine #include-Datei wurde nicht gefunden, oder eine Funktion wird ohne vorherige Deklaration ' +
        'benutzt. Oft fehlt ein Include-Pfad (HAL, Geräte-Header) oder ein #include "hal.h".',
      fix:
        'IntelliSense/Include-Pfade einrichten ("IntelliSense einrichten") und sicherstellen, dass ' +
        '#include "hal.h" am Dateianfang steht. Bei Geräte-Headern den Toolchain-Pfad prüfen.',
      evidence: ev,
    }),
  },
  // --- Config/Fuses -------------------------------------------------------
  {
    match: (log) => firstLineMatching(log, /unknown configuration setting|invalid.*config|__CONFIG/i),
    make: (ev) => ({
      severity: 'error',
      title: 'Ungültige Konfigurationsbits (Fuses)',
      explanation:
        'Ein #pragma config nennt einen Namen oder Wert, den der Compiler für diesen Chip nicht kennt. ' +
        'Die Config-Bit-Namen unterscheiden sich zwischen Familien und Chips.',
      fix:
        'Config-Bits über den Hardware-Konfigurator für genau dieses Gerät erzeugen lassen, statt sie ' +
        'von einem anderen Chip zu übernehmen.',
      evidence: ev,
    }),
  },
];

/** Fallback: rohe Compiler-Fehlerzeilen im gcc-Format einsammeln. */
function genericErrors(log: string): Finding[] {
  const out: Finding[] = [];
  const re = /^(.*?):(\d+):(?:(\d+):)?\s*(error|Fehler|warning):\s*(.*)$/i;
  for (const line of log.split('\n')) {
    const m = re.exec(line.trim());
    if (m) {
      const sev: Severity = /error|Fehler/i.test(m[4]) ? 'error' : 'warning';
      out.push({
        severity: sev,
        title: `${sev === 'error' ? 'Fehler' : 'Warnung'}: ${m[5]}`.slice(0, 120),
        explanation: `${m[1]}, Zeile ${m[2]}: ${m[5]}`,
        fix: 'Die genannte Quellzeile prüfen.',
        evidence: line.trim(),
      });
      if (out.length >= 20) break;
    }
  }
  return out;
}

/** Analysiert ein Build-/Check-Log und liefert erklärte Befunde, wichtigste zuerst. */
export function analyzeLog(log: string, cfg: PickyConfig, device?: Device): Finding[] {
  const ctx: Ctx = { cfg, device };
  const findings: Finding[] = [];
  const seen = new Set<string>();
  for (const rule of RULES) {
    const ev = rule.match(log, ctx);
    if (ev !== undefined) {
      const f = rule.make(ev, ctx);
      if (!seen.has(f.title)) {
        seen.add(f.title);
        findings.push(f);
      }
    }
  }
  // Rohfehler nur ergänzen, wenn keine spezifische Regel griff (sonst Rauschen).
  if (findings.every((f) => f.severity !== 'error')) {
    for (const g of genericErrors(log)) {
      if (!seen.has(g.title)) {
        seen.add(g.title);
        findings.push(g);
      }
    }
  }
  return findings;
}

const ICON: Record<Severity, string> = { error: '✖', warning: '⚠', hint: 'ℹ' };

/** Formatiert die Befunde als gut lesbaren Block für das Ausgabefenster. */
export function renderAnalysis(findings: Finding[]): string {
  if (findings.length === 0) {
    return '';
  }
  const lines: string[] = [];
  lines.push('');
  lines.push('──────────────────────────────────────────────────────────');
  lines.push(' DIAGNOSE — was ist passiert und was hilft');
  lines.push('──────────────────────────────────────────────────────────');
  findings.forEach((f, i) => {
    lines.push('');
    lines.push(`${ICON[f.severity]} ${i + 1}. ${f.title}`);
    lines.push(`   Ursache:  ${f.explanation}`);
    lines.push(`   Abhilfe:  ${f.fix}`);
    if (f.evidence) {
      lines.push(`   Meldung:  ${f.evidence}`);
    }
  });
  lines.push('');
  return lines.join('\n');
}

/** True, wenn ein Werkzeug-fehlt-Befund dabei ist (dann Install anbieten). */
export function hasMissingToolFinding(findings: Finding[]): boolean {
  return findings.some((f) => f.title.includes('Werkzeug der Toolchain fehlt'));
}
