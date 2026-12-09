# Änderungen

## 0.4.7

**8-/16-Bit-HAL gehärtet: bisherige Stubs durch echten Code ersetzt.**

- **PIC18 Timer0** (`hal_timer0`): echter 16-Bit-Modus, Prescaler 1:256, Poll
  über INTCON.TMR0IF — vorher Stub.
- **PIC24/dsPIC I²C-Master** (`hal_i2c`, 16-Bit): echtes I2C1 (SEN/PEN/RCEN/
  ACKEN, BRG inkl. grober Rise-Time) — vorher Stub.
- **PIC24/dsPIC PWM** (`hal_pwm`, 16-Bit): echter Output-Compare OC1 mit Timer2
  als Zeitbasis — vorher Stub.
- **PIC18 I²C/SPI-Fix**: das MSSP-Steuerregister heißt auf klassischen PIC18
  `SSPCON1` (nicht `SSPCON` wie auf PIC16); per Alias behoben, damit PIC18
  I²C/SPI überhaupt baut.
- Verifiziert: PIC18F4550 (XC8) und PIC24FJ64GA002 (XC16) kompilieren die
  betroffenen Module sauber.

Hinweis: ADC auf einigen PIC24 (z. B. FJ64GA002: `AD1CHS`/`AD1PCFGL` statt
`AD1CHS0`/`AD1PCFG`) ist weiterhin chip-abhängig und für den konkreten Chip zu
prüfen.

## 0.4.6

**Konfigurator wie MCC: grafische Pin-/Peripherie-Zuordnung mit Code-Gen.**

- **XC32 im Konfigurator** — das Compiler-Dropdown kannte bisher nur
  SDCC/XC8/XC16; jetzt auch XC32, damit PIC32/PIC32C überhaupt konfigurierbar
  sind. Config-Bits laufen für XC32 korrekt über `#pragma config`.
- **PIC32C-Peripherie grafisch zuweisen** — je aktivierter SERCOM-/TC-Peripherie
  lassen sich Instanz (SERCOM/TC-Nummer) und Pins (Notation `PAxx/F` =
  Port+Nummer/Mux-Funktion) im Konfigurator einstellen (UART TxD/RxD, SPI
  SCK/MOSI/MISO, I²C SDA/SCL, PWM WO[1]).
- **Erzeugt `picky_board.h`** mit den passenden `PICKY_*`-Defines. `hal.h` zieht
  diese Datei automatisch ein (`__has_include`), sodass die SERCOM-/TC-Treiber
  die gewählte Instanz und Pins übernehmen — ohne Handarbeit.
- **`generated/` ist jetzt im Include-Pfad** des Builds, damit `mcc_config.h`
  und `picky_board.h` auch gefunden werden.
- Verifiziert: Konfigurator-Ausgabe (SERCOM3 + eigene Pins) wird gebaut und der
  UART nutzt nachweislich SERCOM3 (Disassembly) — PIC32CM1216JH01032 bis `.hex`.

## 0.4.5

**PIC32C (ARM Cortex-M) ist peripherieseitig komplett: ADC, Timer, PWM echt.**

- `hal_adc` auf PIC32C: echter ADC0 (12 Bit, single-ended gegen Masse), Takt
  APB+GCLK0, Prescaler /16, Referenz INTVCC1. `channel` = AINx (MUXPOS); der
  Analog-Pin ist per Pin-Mux (Funktion B) zu legen.
- `hal_timer1` auf PIC32C: periodischer Poll-Timer über TC0 (16-Bit-MFRQ,
  Prescaler 1:1024, Poll über MC0-Flag).
- `hal_pwm` auf PIC32C: PWM über einen TC im MPWM-Modus (CC0=Periode,
  CC1=Tastverhältnis, Ausgang WO[1]). Instanz/Pin über `PICKY_PWM_TC` und
  `PICKY_PWM_WO_{GROUP,PIN,FUNC}`.
- Verifiziert: PIC32CM1216JH01032 kompiliert die komplette HAL (GPIO, Delay,
  IRQ, UART, SPI, I²C, ADC, Timer, PWM) sauber (-Wall -Wextra) bis `.hex`.

Damit sind auf PIC32C alle HAL-Peripherien echt umgesetzt.

## 0.4.4

**SERCOM SPI- und I²C-Master für PIC32C (ARM Cortex-M) — register-genau.**

- `hal_spi` auf PIC32C: echter SERCOM-SPI-Master, Modus 0, MSB zuerst, 8 Bit.
  Takt (MCLK+GCLK), Pin-Mux (SCK/MOSI/MISO), CTRLA/CTRLB/BAUD mit
  SYNCBUSY-Handshakes. Einstellbar über `PICKY_SPI_SERCOM`, `PICKY_SPI_DOPO/DIPO`,
  `PICKY_SPI_{SCK,MOSI,MISO}_{GROUP,PIN,FUNC}`, `PICKY_SPI_HZ`.
- `hal_i2c` auf PIC32C: echter SERCOM-I²C-Master (ACK pro Byte selbst gesteuert,
  Buszustand nach Enable auf IDLE gezwungen, START/READ/WRITE/STOP passend zum
  HAL-Modell). Einstellbar über `PICKY_I2C_SERCOM`,
  `PICKY_I2C_{SDA,SCL}_{GROUP,PIN,FUNC}`.
- Gemeinsamer Pin-Mux-Helfer `pic32c_pinmux` nach `hal_core` ausgelagert (wird
  immer mitgebaut), von UART/SPI/I²C genutzt.
- Verifiziert: PIC32CM1216JH01032 kompiliert HAL mit UART+SPI+I²C sauber (-Wall
  -Wextra) bis `.hex` (XC32 v5.00).

Damit sind auf PIC32C GPIO, Delay, Interrupts, UART, SPI und I²C echt; ADC/Timer/
PWM bleiben vorerst kompilierende Stubs.

## 0.4.3

**Echter SERCOM-USART-Treiber für PIC32C (ARM Cortex-M).**

- `hal_uart` ist auf PIC32C nicht mehr nur ein Stub, sondern ein
  register-genauer SERCOM-USART-Treiber: APB-Takt (MCLK) + GCLK-Peripheriekanal
  freigeben, Pin-Mux setzen, CTRLA/CTRLB/BAUD (16x arithmetisch) konfigurieren,
  mit SYNCBUSY-Handshakes. Init/Write/Read/Available voll umgesetzt.
- Board-spezifische Teile über Makros einstellbar (vor `<hal.h>` definieren):
  `PICKY_UART_SERCOM` (Instanz 0..n), `PICKY_UART_TXPO`/`PICKY_UART_RXPO`
  (Pad-Auswahl) und `PICKY_UART_{TX,RX}_{GROUP,PIN,FUNC}` (Pin-Mux). Defaults:
  SERCOM0, PA04 (TxD) / PA05 (RxD), Funktion D.
- Taktannahme: SERCOM-Core an GCLK-Generator 0 mit F_CPU (wie SysTick). Bei
  abweichendem GCLK0 F_CPU passend setzen.
- Verifiziert: PIC32CM1216JH01032 kompiliert HAL+UART-Echo sauber (-Wall
  -Wextra) bis `.hex` (XC32 v5.00).

ADC/Timer/PWM/SPI/I2C bleiben auf PIC32C vorerst kompilierende Stubs.

## 0.4.2

**PIC32C (ARM Cortex-M) baut jetzt wirklich — und mehr Programmer.**

- **HAL für PIC32C/ARM.** Bisher wurde `PICKY_FAMILY_PIC32C` in der HAL
  fälschlich als 8-Bit eingestuft, sodass ein frisch angelegtes PIC32CM-Projekt
  nicht kompilierte. Neu: `PICKY_ARM`-Zweig. **GPIO** (SAM-artiges
  PORT-Gruppenmodell: `PORT_REGS->GROUP[]` mit DIRSET/OUTSET/OUTTGL) und
  **Delay** (SysTick) sind echt umgesetzt — Blink läuft. **Interrupts** über
  CMSIS `__enable_irq`/`__disable_irq`. UART/ADC/Timer/PWM/SPI/I2C sind auf ARM
  bewusst kompilierende Stubs (SERCOM/TC/TCC/ADC sind register-genaue
  Hardware-Arbeit) — ehrlich als TODO markiert, damit das Projekt baut.
  End-to-End verifiziert: PIC32CM1216JH01032 kompiliert HAL+Blink bis `.hex`.
- **Programmer PicKit 4/5 und ICD 3/4/5.** `picky.programmer` ist jetzt ein
  Dropdown mit PK5/PK4/PK3, ICD5/ICD4/ICD3, ICE4, Snap, PKOB(4), Real ICE
  (ipecmd `-TP`-Codes). Eigenes Kürzel bleibt eintragbar.
- **ipecmd ist Standard.** `picky.flashTool`-Default von `pk2cmd` auf `ipecmd`
  umgestellt — PicKit 4/5 und ICD laufen ausschließlich über die MPLAB-IPE-CLI;
  `pk2cmd` bleibt als Legacy-Option (nur PICkit 2) erhalten.

## 0.4.1

**Geräteauswahl greift jetzt durch bis in den Konfigurator und das Projekt.**

- **Konfigurator übernimmt das Projekt-Gerät.** Der Hardware-Konfigurator
  wählt im „Gerät"-Dropdown jetzt den Controller vor, der zuvor über „Compiler
  & Ziel-MCU wählen" gesetzt wurde (`picky.device`). Eine gespeicherte
  `.picky/mcc.json` zählt nur noch, wenn sie zum selben Gerät gehört — so klebt
  der Konfigurator nicht mehr am alten Default (PIC16F877A).
- **Automatische Aktualisierung.** Wird das Gerät im Quick-Pick gewechselt oder
  das Panel wieder sichtbar, stellt sich ein offener Konfigurator von selbst auf
  das neue Gerät um (`onDidChangeConfiguration` / `onDidChangeViewState`).
- **main.c + HAL beim Geräteauswählen.** „Compiler & Ziel-MCU wählen" legt für
  den gewählten Controller gleich `main.c` und die HAL-Bibliothek
  (`lib/picky-hal`) an, falls noch nicht vorhanden — vorhandene Dateien bleiben
  unangetastet. Die Familie (PIC10/12/16, PIC18, PIC24, dsPIC, PIC32, PIC32C)
  ergibt sich automatisch aus dem Gerät (`-DPICKY_FAMILY_*`).

Alle PIC32-Cortex-M-Controller (PIC32CM/CK/CX/CZ/WM, inkl. der 70 PIC32CM-Typen)
sind bereits seit 0.4.0 Teil der Datenbank und erscheinen unter dem Compiler
XC32.

## 0.4.0

**Die ganze Microchip-PIC-Linie ist jetzt programmierbar.** Der Geräte-Importer
liest nicht mehr nur die `.atdf`-Packs, sondern auch die klassische
EDC-`.PIC`-Gerätedatenbank der installierten MPLAB X. Damit stehen über 2400
Controller als baubare Ziele bereit:

- **pic14** — PIC10/12/16 (Baseline, Midrange, Enhanced Midrange), ~590 Typen
- **pic16** — PIC18, ~517 Typen
- **pic24** — PIC24F/H/E, ~293 Typen
- **dspic** — dsPIC30/33 (inkl. dsPIC33A), ~537 Typen
- **pic32** — PIC32 (MIPS), ~327 Typen
- **pic32c** — PIC32C/CX/CZ/CM/CK (ARM Cortex-M), ~202 Typen

Nicht-PIC-Teile (AVR, Atmel-SAM, MEC, HCS) werden bewusst ausgeschlossen.

### Build-Verbesserungen
- **XC8 `-mdfp`**: XC8 v3+ hält die Geräteunterstützung in Packs. Der Build gibt
  jetzt automatisch `-mdfp=<DFP>/xc8` mit, sonst bricht XC8 mit „no device-support
  files specified“ ab.
- **XC32-DFP-Suche** erkennt zusätzlich die in MPLAB X gebündelten Packs und das
  verschachtelte Pack-Layout der neueren ARM-Familien (`<ver>/<Sub-Variante>/xc32`).
- Neue Einstellung **`picky.packsDir`** zum Überschreiben der Packs-Wurzel.

Verifiziert (End-to-End-Build bis `.hex`): PIC16F877A, PIC18F4550,
PIC24FJ64GB106, dsPIC33EP512MU810, PIC32MX795F512L, PIC32CK0512GC00064.

## 0.3.0
- ARM-Cortex-M-Familie PIC32C, 186 Geräte aus Packs, Aktivitätsleisten-Symbol,
  Konfig-Vorbelegung bei MCU-Wahl, Build-Log-Diagnose, Toolchain-Installation
  mit Rückfrage, IntelliSense-Einrichtung.
