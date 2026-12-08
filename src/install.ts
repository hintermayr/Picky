import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as os from 'os';
import { PickyConfig } from './config';
import { checkToolchain, ToolStatus } from './toolchain';

/**
 * Toolchain installation with a confirmation step.
 *
 * Honesty over convenience: several PIC tools cannot simply be `apt install`ed.
 *   - The distro `sdcc` package is built WITHOUT the PIC ports (pic14/pic16),
 *     so installing it would look like success but never build a PIC. We point
 *     at the upstream release instead.
 *   - The XC8/XC16/XC32 compilers ship as Microchip's own (interactive, licensed)
 *     installers — we open the download page rather than pretend to install them.
 * What we DO offer to install automatically are the tools that genuinely live in
 * the system package manager: gputils, gpsim and cppcheck.
 */

type Pkgman = 'apt' | 'dnf' | 'pacman' | 'zypper' | 'brew' | 'unknown';

function detectPkgman(): Pkgman {
  if (process.platform === 'darwin') {
    return which('brew') ? 'brew' : 'unknown';
  }
  for (const [bin, name] of [
    ['apt-get', 'apt'],
    ['dnf', 'dnf'],
    ['pacman', 'pacman'],
    ['zypper', 'zypper'],
  ] as [string, Pkgman][]) {
    if (which(bin)) {
      return name;
    }
  }
  return 'unknown';
}

function which(bin: string): boolean {
  try {
    cp.execFileSync(process.platform === 'win32' ? 'where' : 'which', [bin], {
      stdio: 'ignore',
      timeout: 4000,
    });
    return true;
  } catch {
    return false;
  }
}

/** System packages that really provide a tool, per package manager. */
const PKG: Record<string, Partial<Record<Pkgman, string>>> = {
  gputils: { apt: 'gputils', dnf: 'gputils', pacman: 'gputils', brew: 'gputils' },
  gpsim: { apt: 'gpsim', dnf: 'gpsim' },
  cppcheck: {
    apt: 'cppcheck',
    dnf: 'cppcheck',
    pacman: 'cppcheck',
    zypper: 'cppcheck',
    brew: 'cppcheck',
  },
};

/** Download pages for tools we cannot install from a package manager. */
const DOWNLOAD: Record<string, { label: string; url: string; note: string }> = {
  sdcc: {
    label: 'SDCC (mit PIC-Ports)',
    url: 'https://sourceforge.net/projects/sdcc/files/',
    note:
      'Das Distributions-Paket "sdcc" ist OHNE PIC-Ports (pic14/pic16) gebaut. ' +
      'Nutze das offizielle SourceForge-Release und trage dessen bin/sdcc unter ' +
      'picky.sdccPath ein.',
  },
  xc8: {
    label: 'Microchip XC8',
    url: 'https://www.microchip.com/en-us/tools-resources/develop/mplab-xc-compilers',
    note: 'XC8 ist Microchips eigener Installer (8-Bit). Nach der Installation den bin-Pfad in den Picky-Einstellungen setzen.',
  },
  xc16: {
    label: 'Microchip XC16',
    url: 'https://www.microchip.com/en-us/tools-resources/develop/mplab-xc-compilers',
    note: 'XC16 ist Microchips eigener Installer (PIC24/dsPIC). bin-Pfad danach unter picky.xc16BinDir setzen.',
  },
  xc32: {
    label: 'Microchip XC32',
    url: 'https://www.microchip.com/en-us/tools-resources/develop/mplab-xc-compilers',
    note: 'XC32 ist Microchips eigener Installer (PIC32 / PIC32C-ARM). bin-Pfad danach unter picky.xc32BinDir setzen.',
  },
  pk2cmd: {
    label: 'pk2cmd (PICkit 2)',
    url: 'https://www.microchip.com/en-us/development-tool/pg164120',
    note: 'pk2cmd ist das Kommandozeilen-Werkzeug für den PICkit 2 Programmer.',
  },
};

/** Map a ToolStatus.name back to a canonical key we know how to handle. */
function toolKey(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('sdcc')) return 'sdcc';
  if (n.includes('gpasm') || n.includes('gplink') || n.includes('gputils')) return 'gputils';
  if (n.includes('gpsim')) return 'gpsim';
  if (n.includes('cppcheck')) return 'cppcheck';
  if (n.includes('xc8')) return 'xc8';
  if (n.includes('xc16')) return 'xc16';
  if (n.includes('xc32')) return 'xc32';
  if (n.includes('pk2cmd')) return 'pk2cmd';
  if (n.includes('ipecmd')) return 'ipecmd';
  return n;
}

function installCmd(pm: Pkgman, pkgs: string[]): string | undefined {
  if (pkgs.length === 0) {
    return undefined;
  }
  const list = pkgs.join(' ');
  switch (pm) {
    case 'apt':
      return `sudo apt-get update && sudo apt-get install -y ${list}`;
    case 'dnf':
      return `sudo dnf install -y ${list}`;
    case 'pacman':
      return `sudo pacman -S --needed ${list}`;
    case 'zypper':
      return `sudo zypper install -y ${list}`;
    case 'brew':
      return `brew install ${list}`;
    default:
      return undefined;
  }
}

/** Return the names of currently missing tools for the active compiler. */
export function missingTools(cfg: PickyConfig): ToolStatus[] {
  return checkToolchain(cfg).filter((t) => !t.found);
}

/**
 * Offer to install the missing tools. Returns true if an install terminal was
 * launched (the user still has to let it finish). `only` restricts the offer to
 * a single canonical key (e.g. 'cppcheck') — used when one action needs one tool.
 */
export async function offerInstallMissing(
  cfg: PickyConfig,
  output: vscode.OutputChannel,
  only?: string
): Promise<boolean> {
  let missing = missingTools(cfg);
  if (only) {
    missing = missing.filter((t) => toolKey(t.name) === only);
  }
  if (missing.length === 0) {
    vscode.window.showInformationMessage('Picky: Alle benötigten Werkzeuge sind vorhanden.');
    return false;
  }

  const keys = [...new Set(missing.map((t) => toolKey(t.name)))];
  const pm = detectPkgman();

  // Split into "installable from package manager" vs "needs download".
  const pmPkgs: string[] = [];
  const downloads: string[] = [];
  for (const k of keys) {
    const pkg = PKG[k]?.[pm];
    if (pkg) {
      pmPkgs.push(pkg);
    } else if (DOWNLOAD[k]) {
      downloads.push(k);
    }
  }
  const cmd = installCmd(pm, [...new Set(pmPkgs)]);

  const lines: string[] = [];
  lines.push(`Fehlende Werkzeuge: ${keys.join(', ')}.`);
  if (cmd) {
    lines.push('', `Automatisch installierbar (${pm}):`, `  ${cmd}`);
  }
  if (downloads.length) {
    lines.push('', 'Manuell zu beziehen (Download / lizenziert):');
    for (const k of downloads) {
      lines.push(`  • ${DOWNLOAD[k].label}: ${DOWNLOAD[k].url}`);
    }
  }
  output.appendLine('');
  output.appendLine(lines.join('\n'));
  output.show(true);

  // Build the confirmation dialog.
  const actions: string[] = [];
  if (cmd) {
    actions.push('Installieren');
  }
  for (const k of downloads) {
    actions.push(`${DOWNLOAD[k].label} öffnen`);
  }
  if (actions.length === 0) {
    vscode.window.showWarningMessage(
      `Picky: Kein Paketmanager erkannt. Bitte installiere manuell: ${keys.join(', ')}.`
    );
    return false;
  }

  const detail = cmd
    ? `Picky kann die frei verfügbaren Werkzeuge jetzt installieren.\n\nBefehl (läuft in einem Terminal, dort ggf. sudo-Passwort eingeben):\n${cmd}`
    : 'Diese Werkzeuge müssen von Hand bezogen werden.';
  const choice = await vscode.window.showInformationMessage(
    `Picky: Fehlende Werkzeuge (${keys.join(', ')}) installieren?`,
    { modal: true, detail },
    ...actions
  );
  if (!choice) {
    return false;
  }

  if (choice === 'Installieren' && cmd) {
    const term = vscode.window.createTerminal({ name: 'Picky: Toolchain installieren' });
    term.show(true);
    term.sendText(cmd);
    vscode.window.showInformationMessage(
      'Picky: Installation im Terminal gestartet. Danach "Toolchain-Status" erneut prüfen.'
    );
    return true;
  }

  for (const k of downloads) {
    if (choice === `${DOWNLOAD[k].label} öffnen`) {
      output.appendLine('');
      output.appendLine(`${DOWNLOAD[k].label}: ${DOWNLOAD[k].note}`);
      await vscode.env.openExternal(vscode.Uri.parse(DOWNLOAD[k].url));
      return false;
    }
  }
  return false;
}

/**
 * Ensure a single tool is present before an action; if missing, offer to install
 * it and return false (so the caller aborts the action cleanly instead of
 * failing with a cryptic "command not found").
 */
export async function ensureTool(
  cfg: PickyConfig,
  output: vscode.OutputChannel,
  key: string,
  actionLabel: string
): Promise<boolean> {
  const missing = missingTools(cfg).some((t) => toolKey(t.name) === key);
  if (!missing) {
    return true;
  }
  output.appendLine(`Picky: "${key}" wird für ${actionLabel} benötigt, ist aber nicht installiert.`);
  await offerInstallMissing(cfg, output, key);
  return false;
}

export function platformSummary(): string {
  return `${os.type()} ${os.release()} (${process.platform}), Paketmanager: ${detectPkgman()}`;
}
