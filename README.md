# Picky — PIC / dsPIC C & Debugger für VSCode

Eine VSCode-Erweiterung für die C-Entwicklung auf 8-, 16- und 32-Bit-Mikrocontrollern
von Microchip: **PIC10/12/16/18**, **PIC24**, **dsPIC30/33** sowie **PIC32** (MIPS).
Picky integriert freie und offizielle Toolchains, einen grafischen Hardware-Konfigurator
(im Stil des MPLAB Code Configurator) und eine portable HAL-Bibliothek.

> **Ehrlicher Hinweis zum Umfang.** Picky bringt **keinen eigenen Compiler** und
> **keine eigene Debug-Firmware** mit — das wären eigenständige Großprojekte bzw.
> proprietäre Microchip-Technik. Picky *integriert* die etablierten Werkzeuge
> (SDCC, XC8, XC16, gputils, gpsim, pk2cmd/MPLAB IPE). Der Hardware-Konfigurator und
> die HAL decken die **gängigen** Chips und Peripherien ab und sind per JSON bzw. C
> erweiterbar — sie sind bewusst *kein* registergenauer MCC-Klon für jeden je
> gebauten PIC.

## Funktionen

| Baustein | Status |
|---|---|
| **Build** (kompilieren + linken) | SDCC (PIC10/12/16/18), XC8 (PIC10/12/16/18), XC16 (PIC24/dsPIC), XC32 (PIC32). SDCC: automatisch getrennt kompilieren + linken. XC16: Device-`.gld` wird automatisch gesucht. XC32: DFP wird automatisch gesucht |
| **Flash** auf Hardware | pk2cmd (PICkit 2, 8-Bit) oder ipecmd/MPLAB IPE (alle Familien, PICkit 3/4, SNAP, ICD) |
| **Debugger** | Source-Level im **gpsim**-Simulator für 8-Bit: Zeilen-Breakpoints (über cod-Line-Map), Step, Register-Ansicht. Für PIC24/dsPIC via `xc16-gdb`, für PIC32 via `xc32-gdb` (siehe unten) |
| **Code-Checker** | `cppcheck`-Integration (Problems-Panel) + automatische `c_cpp_properties.json` für IntelliSense/Linting mit den echten Geräte-Headern |
| **Hardware-Konfigurator** | Webview für Takt, Config-Bits/Fuses, Pin-Manager und Peripherie → generiert `mcc_config.{h,c}` |
| **HAL-Bibliothek** | GPIO, Delay, UART, ADC, Timer, PWM, SPI, I²C, Interrupts — portabel über PIC14/PIC18/PIC24/dsPIC/**PIC32**; modular (nur zum Chip passende Module werden gebaut) |
| **Komfort-UX** | Statusleiste mit Chip/Compiler-Anzeige und Buttons für Build/Flash/Debug/Check/Konfig |
| **Editor** | Fehler/Warnungen im Problems-Panel (Problem-Matcher), Snippets |

### Verifiziert (End-to-End, 2026-12-07)

- **8-Bit:** `examples/blink` (PIC16F877A) mit SDCC+gputils durchgebaut
  **und im gpsim-Simulator ausgeführt**: Register-Dump `TRISB=0xFE` (RB0 Ausgang),
  `PORTB=0x01` (RB0 getoggelt). Debug-Adapter gegen gpsim 0.32: Zeilen-Breakpoint
  `main.c:14` → `0x15a`, Halt dort, PC-Rückübersetzung auf `main.c:14`.
- **16-Bit:** `examples/blink-dspic` (dsPIC33FJ128MC802) mit
  **XC16 v2.10** durchgebaut (`.elf`+`.hex`). Disassembly bestätigt `bclr.b 0x2c8,#0`
  (TRISB0 = Ausgang) und `btg.b 0x2cc,#0` (LATB0 toggeln).
- **32-Bit:** `examples/blink-pic32` (PIC32MX795F512L) mit
  **XC32 v5.00** + PIC32MX_DFP durchgebaut. Disassembly bestätigt Zugriff auf TRISD
  (`0xBF8860C0`, RD0 = Ausgang) und LATD (`0xBF8860E0`, Toggle) sowie Core-Timer-Delay.
- **HAL-Portabilität:** alle Peripherie-Module (GPIO/Delay/UART/ADC/Timer/PWM/SPI/I²C)
  kompilieren für PIC16F877A (SDCC), dsPIC33FJ128MC802 (XC16) und PIC32MX795F512L (XC32).

## Schnellstart

1. **Erweiterung starten:** Repo in VSCode öffnen, `F5` (startet den Extension
   Development Host). Alternativ paketieren: `npm run package` → `.vsix` installieren.
2. **Projekt anlegen:** Befehlspalette → `Picky: Neues PIC/dsPIC-Projekt anlegen`.
   Legt `main.c`, `.vscode/*` und die HAL unter `lib/picky-hal/` an.
3. **MCU wählen:** `Picky: Compiler & Ziel-MCU auswählen`.
4. **Konfigurieren:** `Picky: Hardware-Konfigurator öffnen` → Pins/Peripherie/Fuses
   einstellen → **Code generieren** (schreibt `generated/mcc_config.{h,c}`).
   In `main.c` `SYSTEM_Initialize()` aufrufen.
5. **Bauen:** `Picky: Build` (oder Task `picky: build`).
6. **Debuggen (8-Bit):** `F5` mit der Konfiguration *PIC 8-Bit: gpsim-Simulator*.
7. **Flashen:** `Picky: Flash auf Gerät`.

## Toolchain installieren

Picky ruft externe Programme auf. Pfade/Namen sind in den Einstellungen (`picky.*`)
anpassbar. Status prüfen: `Picky: Toolchain-Status anzeigen`.

### 8-Bit frei (SDCC + gputils + gpsim)
```bash
# Debian/Ubuntu
sudo apt install sdcc gputils gpsim
```
> **Achtung Ubuntu/Debian:** Das Paket `sdcc` ist dort **ohne PIC-Ports** gebaut
> (pic14/pic16 fehlen, „non-free"). Für PIC brauchst du das offizielle SDCC-Release
> von sdcc.sourceforge.net (enthält `pic14`/`pic16` + Geräte-Header). `gputils` und
> `gpsim` aus apt sind dagegen vollständig. Lässt sich auch **ohne Root** nutzen:
> SDCC-Tarball nach `~/opt` entpacken, gputils/gpsim-`.deb` per `apt-get download` +
> `dpkg-deb -x` entpacken und beim Build `GPUTILS_HEADER_PATH`/`GPUTILS_LKR_PATH`
> bzw. für gpsim `LD_LIBRARY_PATH` setzen (siehe `examples/blink/build.sh`).

### Microchip-Compiler (optional, für XC8/XC16/XC32 und MPLAB IPE)
- **XC8** (PIC10/12/16/18) und **XC16** (PIC24/dsPIC): von
  microchip.com/mplab/compilers herunterladen und installieren. Danach ggf.
  `picky.xc8Path`, `picky.xc16BinDir` auf das `bin/`-Verzeichnis setzen.
- **XC32** (PIC32): ebenfalls von microchip.com/mplab/compilers. `picky.xc32BinDir`
  auf das `bin/`-Verzeichnis setzen. **Wichtig:** XC32 ab v5 liefert die
  Geräte-Header/Linkerskripte **nicht** mehr mit — sie kommen aus einem **Device
  Family Pack (DFP)** (z. B. `PIC32MX_DFP`), das über den MPLAB Pack-Manager bzw.
  microchip.com/packs installiert wird (landet unter `~/.mchp_packs`). Picky sucht
  das passende DFP automatisch; mit `picky.xc32Dfp` lässt sich der Pfad fest vorgeben.
- **MPLAB IPE / ipecmd** für PICkit 3/4, SNAP, ICD: Teil von MPLAB X.
  `picky.flashTool` auf `ipecmd`, `picky.flashToolPath` auf die `ipecmd`-Binary,
  `picky.programmer` z. B. `PK4`.

### pk2cmd (PICkit 2)
Freie CLI für den PICkit 2, nur 8-Bit. `picky.flashTool = pk2cmd`.

## Debugging

- **8-Bit (PIC10/12/16/18):** vollwertig über den mitgelieferten Debug-Adapter, der
  **gpsim** steuert (Breakpoints, Step, Register, Ausdrücke). Debuggt wird die beim
  Build erzeugte `.cod`-Datei (mit Quellzeilen-Info). Die CLI-Syntax von gpsim
  variiert leicht zwischen Versionen; die Kommandos sind in
  `src/debug/gpsim.ts` zentralisiert und leicht anpassbar.
- **16-Bit (PIC24/dsPIC):** es gibt keinen brauchbaren freien Simulator. Debugging
  läuft über **`xc16-gdb`** mit dem MPLAB-Simulator oder echter Hardware
  (PICkit/ICD). Dafür die C/C++-Erweiterung (`cppdbg`) mit `miDebuggerPath` auf
  `xc16-gdb` nutzen — siehe XC16-Doku.
- **32-Bit (PIC32):** analog über **`xc32-gdb`** mit dem MPLAB-Simulator oder
  Hardware (PICkit/ICD). `cppdbg` mit `miDebuggerPath` auf `xc32-gdb`.

## Erweitern

- **Weitere Chips:** JSON-Datei nach dem Schema in
  `devices/devices.json` unter `.picky/devices/` im
  Workspace ablegen. Felder: `sdccProc`, `xc8Mcpu`, `xc16Mcpu`, `xc32Mcpu`,
  `xc32DfpName`, `gpsim`, `ports`, `peripherals`, `fuses`.
- **HAL anpassen:** Quellen unter `lib/picky-hal/` (nach `Projekt anlegen`) bzw.
  `hal/` im Repo. Die Familie wählt der Build über `-DPICKY_FAMILY_*`.

## Grenzen / Verifikationsstand (ehrlich)

- Die HAL-Treiber für **GPIO, Delay und UART** sind robust und weitgehend portabel.
  **ADC/Timer/PWM/SPI/I²C** sind sorgfältige, register-abgesicherte Startpunkte für
  verbreitete Chips — sie **konnten nicht auf echter Hardware getestet werden** und
  sollten gegen das Datenblatt des Zielchips geprüft werden.
- Die generierten **Config-Bits** nutzen die Makro-/Pragma-Namen der jeweiligen
  Toolchain. Für selten genutzte Chips können Tokens abweichen — der Generator
  markiert solche Stellen mit Kommentaren. (Beispiel: auf dsPIC33FJ128MC802
  kollidieren die FGS-Bits GSS/GWRP mit dem Linkerskript und werden weggelassen.)
- Die **PIC32-HAL** nimmt den Peripheriebus-Takt `PBCLK = F_CPU` an (Teiler
  `FPBDIV = 1`). Bei abweichendem Teiler `PICKY_PBCLK` vor `<hal.h>` definieren.
  UART/ADC/Timer/PWM/SPI/I²C sind für PIC32MX register-korrekte Startpunkte und
  wurden auf echter Hardware nicht getestet.
- Die Build-/Flash-Tasks nutzen `mkdir -p`/`rm -rf` und sind auf **Linux/macOS**
  ausgelegt. Unter Windows bitte die Task-Kommandos anpassen.

## Lizenz

MIT — siehe LICENSE.
