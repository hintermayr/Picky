import { Compiler } from '../config';
import { Device } from '../devices';

export interface PinConfig {
  port: string;
  bit: number;
  /** "in" | "out" | "analog" */
  dir: 'in' | 'out' | 'analog';
  /** initial output level */
  initial?: 0 | 1;
  /** pull-up enabled (where supported) */
  pullup?: boolean;
  label?: string;
}

/** A PIC32C (ARM) pin assignment: PORT group (0=A,1=B,…), pin number, and the
 * peripheral mux function (0=A … 7=H). Produced from the "PA04/D" notation in
 * the webview and turned into PICKY_* defines for picky_board.h by codegen. */
export interface ArmPin {
  group: number;
  pin: number;
  func: number;
}

export interface PeripheralConfig {
  uart?: { enabled: boolean; baud: number; sercom?: number; tx?: ArmPin; rx?: ArmPin };
  adc?: { enabled: boolean; refVdd: boolean };
  timer0?: { enabled: boolean; periodMs: number };
  timer1?: { enabled: boolean; periodMs: number };
  pwm?: { enabled: boolean; freqHz: number; dutyPct: number; tc?: number; wo?: ArmPin };
  spi?: { enabled: boolean; master: boolean; sercom?: number; sck?: ArmPin; mosi?: ArmPin; miso?: ArmPin };
  i2c?: { enabled: boolean; freqHz: number; sercom?: number; sda?: ArmPin; scl?: ArmPin };
}

/** The full configuration produced by the webview and consumed by codegen. */
export interface GenConfig {
  device: string;
  compiler: Compiler;
  clockHz: number;
  /** fuse setting id -> chosen option label */
  fuses: Record<string, string>;
  pins: PinConfig[];
  peripherals: PeripheralConfig;
}

/**
 * The hardware configuration a freshly selected device should start from: each
 * fuse at its device default, no pins claimed yet, no peripherals enabled. This
 * is what "when an MCU is chosen, its hardware config is already set" means —
 * the project gets a sane, device-specific baseline without opening the
 * configurator. Unused pins and disabled peripherals are the implicit defaults,
 * so an empty pins/peripherals block is equivalent to the configurator's reset
 * state and keeps the file small.
 */
export function defaultGenConfig(device: Device, compiler: Compiler, clockHz: number): GenConfig {
  const fuses: Record<string, string> = {};
  for (const f of device.fuses ?? []) {
    fuses[f.setting] = f.default;
  }
  return { device: device.id, compiler, clockHz, fuses, pins: [], peripherals: {} };
}
