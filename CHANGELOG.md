# Änderungen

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
