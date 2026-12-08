import * as vscode from 'vscode';
import { getConfig, activeWorkspaceFolder } from './config';

/** Status-bar controls: chip/compiler indicator plus one-click build/flash/debug/check. */
export function createStatusBar(ctx: vscode.ExtensionContext): void {
  const items: vscode.StatusBarItem[] = [];
  const mk = (text: string, tooltip: string, command: string, priority: number) => {
    const it = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, priority);
    it.text = text;
    it.tooltip = tooltip;
    it.command = command;
    items.push(it);
    ctx.subscriptions.push(it);
    return it;
  };

  const device = mk('$(circuit-board) PIC', 'Picky: Compiler & Ziel-MCU auswählen', 'picky.selectDevice', 100);
  mk('$(tools) Build', 'Picky: Build', 'picky.build', 99);
  mk('$(zap) Flash', 'Picky: Flash auf Gerät', 'picky.flash', 98);
  mk('$(debug-alt) Debug', 'Debuggen starten (gpsim)', 'workbench.action.debug.start', 97);
  mk('$(checklist) Check', 'Picky: Code prüfen (cppcheck)', 'picky.check', 96);
  mk('$(settings-gear) Konfig', 'Picky: Hardware-Konfigurator öffnen', 'picky.configure', 95);

  const refresh = () => {
    const folder = activeWorkspaceFolder();
    const cfg = getConfig(folder?.uri);
    device.text = `$(circuit-board) ${cfg.device} · ${cfg.compiler}`;
    items.forEach((i) => i.show());
  };

  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('picky')) {
        refresh();
      }
    }),
    vscode.window.onDidChangeActiveTextEditor(() => refresh())
  );
  refresh();
}
