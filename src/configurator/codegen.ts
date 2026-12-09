import { Device, FuseSetting } from '../devices';
import { Compiler } from '../config';
import { GenConfig, PinConfig, ArmPin } from './model';

const HEADER = `/*
 * mcc_config — von Picky generiert. Nicht direkt von Hand editieren:
 * Änderungen gehen beim nächsten Generieren über den Konfigurator verloren.
 * Erzeugt für: %DEVICE% (%COMPILER%), F_CPU = %CLK% Hz
 */
`;

function fuseLine(compiler: Compiler, family: string, setting: FuseSetting, chosenLabel: string): string | undefined {
  const opt = setting.options.find((o) => o.label === chosenLabel) ?? setting.options[0];
  if (!opt) {
    return undefined;
  }
  if (compiler === 'xc8' || compiler === 'xc16' || compiler === 'xc32') {
    if (!opt.xc) {
      return `// ${setting.setting}: kein XC-Wert hinterlegt — bitte im Datenblatt ergänzen`;
    }
    return `#pragma config ${setting.setting} = ${opt.xc}`;
  }
  // SDCC: pic14 nutzt __CONFIG(tokens). Für pic16 (PIC18) ggf. anpassen.
  if (!opt.sdcc) {
    return `/* ${setting.setting}: kein SDCC-Token hinterlegt */`;
  }
  return opt.sdcc; // combined by caller into one __CONFIG(...)
}

function emitConfigBits(device: Device, cfg: GenConfig): string {
  const lines: string[] = ['/* ---- Konfigurationsbits / Fuses ---- */'];
  if (cfg.compiler === 'xc8' || cfg.compiler === 'xc16' || cfg.compiler === 'xc32') {
    for (const f of device.fuses) {
      const chosen = cfg.fuses[f.setting] ?? f.default;
      const l = fuseLine(cfg.compiler, device.family, f, chosen);
      if (l) {
        lines.push(l);
      }
    }
  } else {
    // SDCC
    const tokens: string[] = [];
    for (const f of device.fuses) {
      const chosen = cfg.fuses[f.setting] ?? f.default;
      const t = fuseLine('sdcc', device.family, f, chosen);
      if (t && !t.startsWith('/*') && !t.startsWith('//')) {
        tokens.push(t);
      } else if (t) {
        lines.push(t);
      }
    }
    if (tokens.length) {
      if (device.family === 'pic16') {
        lines.push('/* PIC18/SDCC: Konfiguration ggf. per #pragma config setzen. Tokens:');
        lines.push(`   ${tokens.join(' & ')} */`);
      } else {
        // SDCC-pic14: Config-Wort als __code-Variable an Adresse _CONFIG.
        lines.push(`static __code unsigned int __at(_CONFIG) __picky_config = ${tokens.join(' & ')};`);
      }
    }
  }
  return lines.join('\n');
}

function includeLine(device: Device, compiler: Compiler): string {
  if (compiler === 'sdcc') {
    return device.family === 'pic16'
      ? `#include <pic18fregs.h>`
      : `#include <pic14regs.h>`;
  }
  return `#include <xc.h>`;
}

function pinInit(pins: PinConfig[]): string {
  if (!pins.length) {
    return '    /* keine Pins konfiguriert */';
  }
  const out: string[] = [];
  for (const p of pins) {
    const name = `${p.port}${p.bit}`;
    if (p.dir === 'out') {
      if (p.initial !== undefined) {
        out.push(`    HAL_PIN_WRITE(${p.port}, ${p.bit}, ${p.initial});`);
      }
      out.push(`    HAL_PIN_OUTPUT(${p.port}, ${p.bit});   /* ${p.label || name} */`);
    } else if (p.dir === 'analog') {
      out.push(`    HAL_PIN_ANALOG(${p.port}, ${p.bit});   /* ${p.label || name} */`);
    } else {
      out.push(`    HAL_PIN_INPUT(${p.port}, ${p.bit});    /* ${p.label || name} */`);
      if (p.pullup) {
        out.push(`    HAL_PIN_PULLUP(${p.port}, ${p.bit});`);
      }
    }
  }
  return out.join('\n');
}

function peripheralInit(cfg: GenConfig): string {
  const p = cfg.peripherals;
  const out: string[] = [];
  if (p.uart?.enabled) {
    out.push(`    hal_uart_init(${p.uart.baud}UL);`);
  }
  if (p.adc?.enabled) {
    out.push(`    hal_adc_init();`);
  }
  if (p.timer0?.enabled) {
    out.push(`    hal_timer0_init_ms(${p.timer0.periodMs});`);
  }
  if (p.timer1?.enabled) {
    out.push(`    hal_timer1_init_ms(${p.timer1.periodMs});`);
  }
  if (p.pwm?.enabled) {
    out.push(`    hal_pwm_init(${p.pwm.freqHz}UL);`);
    out.push(`    hal_pwm_duty_pct(${p.pwm.dutyPct});`);
  }
  if (p.spi?.enabled) {
    out.push(`    hal_spi_init(${p.spi.master ? 'HAL_SPI_MASTER' : 'HAL_SPI_SLAVE'});`);
  }
  if (p.i2c?.enabled) {
    out.push(`    hal_i2c_init(${p.i2c.freqHz}UL);`);
  }
  return out.length ? out.join('\n') : '    /* keine Peripherie aktiviert */';
}

/**
 * For PIC32C (ARM) devices, turn the configurator's peripheral instance/pin
 * choices into a picky_board.h full of PICKY_* defines. hal.h auto-includes this
 * file (via __has_include), so the SERCOM/TC HAL drivers pick up the chosen
 * instance and pins. Returns undefined when nothing ARM-specific was set.
 */
export function emitBoardHeader(device: Device, cfg: GenConfig): string | undefined {
  if (device.family !== 'pic32c') {
    return undefined;
  }
  const d: string[] = [];
  const pin = (prefix: string, p?: ArmPin) => {
    if (!p) {
      return;
    }
    d.push(`#define ${prefix}_GROUP ${p.group}`);
    d.push(`#define ${prefix}_PIN   ${p.pin}`);
    d.push(`#define ${prefix}_FUNC  ${p.func}`);
  };
  const per = cfg.peripherals;
  if (per.uart?.enabled) {
    if (per.uart.sercom !== undefined) {
      d.push(`#define PICKY_UART_SERCOM ${per.uart.sercom}`);
    }
    pin('PICKY_UART_TX', per.uart.tx);
    pin('PICKY_UART_RX', per.uart.rx);
  }
  if (per.spi?.enabled) {
    if (per.spi.sercom !== undefined) {
      d.push(`#define PICKY_SPI_SERCOM ${per.spi.sercom}`);
    }
    pin('PICKY_SPI_SCK', per.spi.sck);
    pin('PICKY_SPI_MOSI', per.spi.mosi);
    pin('PICKY_SPI_MISO', per.spi.miso);
  }
  if (per.i2c?.enabled) {
    if (per.i2c.sercom !== undefined) {
      d.push(`#define PICKY_I2C_SERCOM ${per.i2c.sercom}`);
    }
    pin('PICKY_I2C_SDA', per.i2c.sda);
    pin('PICKY_I2C_SCL', per.i2c.scl);
  }
  if (per.pwm?.enabled) {
    if (per.pwm.tc !== undefined) {
      d.push(`#define PICKY_PWM_TC ${per.pwm.tc}`);
    }
    pin('PICKY_PWM_WO', per.pwm.wo);
  }
  if (d.length === 0) {
    return undefined;
  }
  return `/*
 * picky_board.h — von Picky generiert (PIC32C Peripherie-Pins/Instanzen).
 * hal.h zieht diese Datei automatisch ein (__has_include), damit die SERCOM-/TC-
 * Treiber die hier gewählte Instanz und Pins nutzen. Nicht von Hand editieren.
 * Gerät: ${device.name}
 */
#ifndef PICKY_BOARD_H
#define PICKY_BOARD_H

${d.join('\n')}

#endif /* PICKY_BOARD_H */
`;
}

export function generate(device: Device, cfg: GenConfig): { header: string; source: string } {
  const banner = HEADER.replace('%DEVICE%', device.name)
    .replace('%COMPILER%', cfg.compiler)
    .replace('%CLK%', String(cfg.clockHz));

  const header = `${banner}#ifndef PICKY_MCC_CONFIG_H
#define PICKY_MCC_CONFIG_H

#ifndef F_CPU
#define F_CPU ${cfg.clockHz}UL
#endif

#include "hal.h"

/* Initialisiert Takt, GPIO und alle im Konfigurator aktivierten Peripherien. */
void SYSTEM_Initialize(void);

#endif /* PICKY_MCC_CONFIG_H */
`;

  const source = `${banner}${includeLine(device, cfg.compiler)}
#include "mcc_config.h"

${emitConfigBits(device, cfg)}

void SYSTEM_Initialize(void)
{
    /* ---- GPIO ---- */
${pinInit(cfg.pins)}

    /* ---- Peripherie ---- */
${peripheralInit(cfg)}

    hal_interrupt_global_enable();
}
`;
  return { header, source };
}
