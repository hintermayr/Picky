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

export interface PeripheralConfig {
  uart?: { enabled: boolean; baud: number };
  adc?: { enabled: boolean; refVdd: boolean };
  timer0?: { enabled: boolean; periodMs: number };
  timer1?: { enabled: boolean; periodMs: number };
  pwm?: { enabled: boolean; freqHz: number; dutyPct: number };
  spi?: { enabled: boolean; master: boolean };
  i2c?: { enabled: boolean; freqHz: number };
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
