import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';

export interface RunResult {
  code: number;
  text: string;
}

/**
 * Run a shell command line, streaming its combined output to the Picky output
 * channel AND capturing it, so the log can afterwards be analysed and explained.
 * (VS Code tasks run in a terminal and do not hand their text back — that is why
 * build/check go through here instead when we want to diagnose failures.)
 */
export function runCaptured(
  commandLine: string,
  cwd: string,
  output: vscode.OutputChannel,
  label: string
): Promise<RunResult> {
  return new Promise((resolve) => {
    output.appendLine('');
    output.appendLine(`$ ${label}`);
    output.appendLine(`  ${commandLine}`);
    output.appendLine('');
    const child = cp.spawn(commandLine, { cwd, shell: '/bin/bash' });
    let text = '';
    const onData = (buf: Buffer) => {
      const s = buf.toString();
      text += s;
      output.append(s);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (e) => {
      const msg = `\n[Picky] Konnte Befehl nicht starten: ${e.message}\n`;
      text += msg;
      output.append(msg);
      resolve({ code: 127, text });
    });
    child.on('close', (code) => {
      output.appendLine('');
      output.appendLine(`→ beendet mit Code ${code ?? 0}`);
      resolve({ code: code ?? 0, text });
    });
  });
}

/**
 * Parse gcc-/cppcheck-style "file:line:col: error: message" lines from a log and
 * publish them as diagnostics, so the editor shows the familiar squiggles even
 * though we ran the build ourselves rather than through a problem matcher.
 */
export function publishDiagnostics(
  collection: vscode.DiagnosticCollection,
  log: string,
  rootDir: string
): number {
  collection.clear();
  const byFile = new Map<string, vscode.Diagnostic[]>();
  const re = /^(.+?):(\d+):(?:(\d+):)?\s*(error|warning|Fehler|Warnung|style|performance|portability):\s*(.*)$/i;
  for (const raw of log.split('\n')) {
    const m = re.exec(raw.trim());
    if (!m) {
      continue;
    }
    const file = m[1];
    const line = Math.max(0, parseInt(m[2], 10) - 1);
    const col = Math.max(0, (m[3] ? parseInt(m[3], 10) : 1) - 1);
    const kind = m[4].toLowerCase();
    const message = m[5];
    const sev =
      /error|fehler/.test(kind)
        ? vscode.DiagnosticSeverity.Error
        : /warning|warnung/.test(kind)
          ? vscode.DiagnosticSeverity.Warning
          : vscode.DiagnosticSeverity.Information;
    const abs = path.isAbsolute(file) ? file : path.join(rootDir, file);
    const range = new vscode.Range(line, col, line, col + 1);
    const diag = new vscode.Diagnostic(range, message, sev);
    diag.source = 'picky';
    const arr = byFile.get(abs) ?? [];
    arr.push(diag);
    byFile.set(abs, arr);
  }
  let total = 0;
  for (const [file, diags] of byFile) {
    collection.set(vscode.Uri.file(file), diags);
    total += diags.length;
  }
  return total;
}
