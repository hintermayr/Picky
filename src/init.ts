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

/**
 * Legt die Projektdateien an, die für JEDEN Controller gebraucht werden: die
 * portable HAL-Bibliothek (lib/picky-hal) und ein Start-main.c samt VS-Code-
 * Tasks/Launch. Alles wird nur geschrieben, wenn es noch nicht existiert — ein
 * vorhandenes main.c oder eine angepasste HAL bleiben also unangetastet.
 *
 * Die HAL ist familienübergreifend; welche Familie (PIC10/12/16, PIC18, PIC24,
 * dsPIC, PIC32, PIC32C) gilt, wählt der Build automatisch über -DPICKY_FAMILY_*
 * aus dem Gerät. Darum genügt es, die HAL einmal zu kopieren.
 *
 * @returns was neu angelegt wurde (für eine aussagekräftige Meldung).
 */
export async function scaffoldProject(
  ctx: vscode.ExtensionContext,
  folder: vscode.WorkspaceFolder
): Promise<{ hal: boolean; main: boolean }> {
  const root = folder.uri.fsPath;
  const halDir = path.join(root, 'lib', 'picky-hal');
  const createdHal = !fs.existsSync(halDir);
  if (createdHal) {
    // HAL in den Workspace kopieren, damit der Compiler sie findet und mitbaut.
    await copyDir(path.join(ctx.extensionPath, 'hal'), halDir);
  }
  const mainFile = path.join(root, 'main.c');
  const createdMain = !fs.existsSync(mainFile);
  await writeIfAbsent(mainFile, MAIN_C);
  await writeIfAbsent(path.join(root, '.vscode', 'launch.json'), LAUNCH_JSON);
  await writeIfAbsent(path.join(root, '.vscode', 'tasks.json'), TASKS_JSON);
  await writeIfAbsent(path.join(root, '.gitignore'), 'build/\n');
  return { hal: createdHal, main: createdMain };
}

export async function initProject(ctx: vscode.ExtensionContext, folder: vscode.WorkspaceFolder): Promise<void> {
  const root = folder.uri.fsPath;
  await scaffoldProject(ctx, folder);
  const doc = await vscode.workspace.openTextDocument(path.join(root, 'main.c'));
  await vscode.window.showTextDocument(doc);
  vscode.window.showInformationMessage(
    'Picky: Projekt angelegt. Jetzt "Picky: Compiler & Ziel-MCU auswählen" und dann den Konfigurator öffnen.'
  );
}
