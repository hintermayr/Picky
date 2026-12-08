import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

async function copyDir(src: string, dst: string): Promise<void> {
  await fs.promises.mkdir(dst, { recursive: true });
  for (const entry of await fs.promises.readdir(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      await copyDir(s, d);
    } else {
      await fs.promises.copyFile(s, d);
    }
  }
}

async function writeIfAbsent(file: string, content: string): Promise<void> {
  if (!fs.existsSync(file)) {
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file, content, 'utf8');
  }
}

const MAIN_C = `#include "hal.h"
#include "mcc_config.h"   /* vom Picky-Konfigurator erzeugt (generated/) */

/*
 * Beispiel: eine LED an RB0 blinken lassen.
 * Pins/Peripherie am besten über den Picky-Konfigurator einstellen
 * (Befehl: "Picky: Hardware-Konfigurator öffnen") und SYSTEM_Initialize() nutzen.
 */
void main(void)
{
    /* Falls du den Konfigurator nutzt: */
    /* SYSTEM_Initialize(); */

    HAL_PIN_OUTPUT(B, 0);

    for (;;) {
        HAL_PIN_TOGGLE(B, 0);
        hal_delay_ms(500);
    }
}
`;

const LAUNCH_JSON = `{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "picky-gpsim",
      "request": "launch",
      "name": "PIC 8-Bit: gpsim-Simulator",
      "program": "\${workspaceFolder}/build/\${workspaceFolderBasename}.cod",
      "stopOnEntry": true,
      "preLaunchTask": "picky: build"
    }
  ]
}
`;

const TASKS_JSON = `{
  "version": "2.0.0",
  "tasks": [
    { "type": "picky", "task": "build", "label": "picky: build", "group": { "kind": "build", "isDefault": true } },
    { "type": "picky", "task": "flash", "label": "picky: flash" },
    { "type": "picky", "task": "clean", "label": "picky: clean" }
  ]
}
`;

export async function initProject(ctx: vscode.ExtensionContext, folder: vscode.WorkspaceFolder): Promise<void> {
  const root = folder.uri.fsPath;
  // HAL in den Workspace kopieren, damit der Compiler sie findet und mitbaut.
  await copyDir(path.join(ctx.extensionPath, 'hal'), path.join(root, 'lib', 'picky-hal'));
  await writeIfAbsent(path.join(root, 'main.c'), MAIN_C);
  await writeIfAbsent(path.join(root, '.vscode', 'launch.json'), LAUNCH_JSON);
  await writeIfAbsent(path.join(root, '.vscode', 'tasks.json'), TASKS_JSON);
  await writeIfAbsent(
    path.join(root, '.gitignore'),
    'build/\n'
  );
  const doc = await vscode.workspace.openTextDocument(path.join(root, 'main.c'));
  await vscode.window.showTextDocument(doc);
  vscode.window.showInformationMessage(
    'Picky: Projekt angelegt. Jetzt "Picky: Compiler & Ziel-MCU auswählen" und dann den Konfigurator öffnen.'
  );
}
