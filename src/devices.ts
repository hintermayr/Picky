import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { Family } from './config';

export interface PortDef {
  /** Port letter, e.g. "A". */
  name: string;
  /** Number of usable bits (0..n-1). */
  bits: number;
}

export interface FuseOption {
  label: string;
  /** Token used by SDCC in __CONFIG(...), e.g. "_HS_OSC" (without leading _ is also ok). */
  sdcc?: string;
  /** Value used by XC in "#pragma config <setting> = <value>", e.g. "HS". */
  xc?: string;
}

export interface FuseSetting {
  /** Configuration setting id, e.g. "FOSC". */
  setting: string;
  label: string;
  options: FuseOption[];
  /** Default option label. */
  default: string;
}

export interface Device {
  id: string;
  name: string;
  family: Family;
  /** SDCC processor token (without "pic"/"p" prefix), e.g. "16f877a". */
  sdccProc?: string;
  /** XC8 -mcpu value, e.g. "16F877A". */
  xc8Mcpu?: string;
  /** Device Family Pack name for XC8 (v3+ needs -mdfp), e.g. "PIC16Fxxx_DFP". */
  xc8DfpName?: string;
  /** XC16 -mcpu value, e.g. "24FJ128GA010". */
  xc16Mcpu?: string;
  /** XC32 -mprocessor value, e.g. "32MX795F512L". */
  xc32Mcpu?: string;
  /** Device Family Pack name for XC32, e.g. "PIC32MX_DFP". Empty = auto. */
  xc32DfpName?: string;
  /** gpsim processor name, e.g. "p16f877a". null/absent = not simulatable. */
  gpsim?: string;
  flashWords?: number;
  ramBytes?: number;
  pins?: number;
  ports: PortDef[];
  peripherals: string[];
  fuses: FuseSetting[];
}

let cache: Device[] | undefined;

/** Load bundled devices plus any workspace-provided ones (.picky/devices/*.json). */
export function loadDevices(ctx: vscode.ExtensionContext): Device[] {
  if (cache) {
    return cache;
  }
  const devices: Device[] = [];
  const bundled = path.join(ctx.extensionPath, 'devices', 'devices.json');
  try {
    const data = JSON.parse(fs.readFileSync(bundled, 'utf8')) as Device[];
    devices.push(...data);
  } catch (e) {
    console.error('picky: failed to read bundled devices.json', e);
  }

  // Devices imported from installed Microchip packs (optional, large catalog).
  // Hand-crafted entries above win on id collision, so they are added first and
  // generated ones are only taken when they introduce a new id.
  const generated = path.join(ctx.extensionPath, 'devices', 'devices.generated.json');
  try {
    const data = JSON.parse(fs.readFileSync(generated, 'utf8')) as Device[];
    const have = new Set(devices.map((d) => d.id.toLowerCase()));
    for (const d of data) {
      if (!have.has(d.id.toLowerCase())) {
        devices.push(d);
      }
    }
  } catch {
    /* no generated catalog — fine */
  }

  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    const dir = path.join(folder.uri.fsPath, '.picky', 'devices');
    try {
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.json')) {
          continue;
        }
        try {
          const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
          if (Array.isArray(d)) {
            devices.push(...d);
          } else {
            devices.push(d);
          }
        } catch (e) {
          console.error(`picky: bad device file ${f}`, e);
        }
      }
    } catch {
      /* no user devices dir — fine */
    }
  }

  cache = devices;
  return devices;
}

export function clearDeviceCache(): void {
  cache = undefined;
}

export function findDevice(ctx: vscode.ExtensionContext, id: string): Device | undefined {
  const needle = id.toLowerCase();
  return loadDevices(ctx).find((d) => d.id.toLowerCase() === needle);
}
