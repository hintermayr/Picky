# Bauplan & Fortschritt — „Embedded C Programmierung mit PIC Microcontrollern — von Mammut"

Ziel: ein zusammenhängendes Kompendium von ~800 Seiten, lesbar **wie ein
spannender Roman** — von den Wurzeln der Sprache C bis zur modernen Firmware auf
PIC10/12/16/18, PIC24/dsPIC und PIC32. Mit Beispielen, Werkstätten (Workshops),
Diagrammen (PlantUML + TikZ) und ausführlicher Beschreibung aller Familien samt
Codebeschreibung.

**Erzählfigur:** *Mammut* — ein erfahrener Ingenieur, der den Leser als Mentor
durch die Geschichte und das Handwerk führt. Jedes Kapitel öffnet mit einem
Epigraph; Theorie wird an einer durchgehenden Erzählung entlang entwickelt.

Seitenbudget grob: 300 Wörter ≈ 1 Normseite; gesetzt mit Code/Diagrammen eher
mehr. Richtwert ~800 Seiten ⇒ ~180.000–220.000 Wörter Fließtext + Code + Abb.

Legende: ✅ fertig · ✍️ in Arbeit · ⬜ geplant

**Stand:** Rohfassung vollständig — Vorwort, Kapitel 1–46 und Anhänge A–E
geschrieben und gebaut (`make`), 222 Seiten. Nächster Schritt: `make diagrams`
(PlantUML→PNG, braucht Java) für die noch als Platzhalter gesetzten Diagramme.

## Vorspann
- ✅ `00-vorwort.md` — Vorwort, die Figur Mammut, wie dieses Buch zu lesen ist

## Teil I — Herkunft: Geschichte & Grundlagen
- ✅ `01-prolog.md` — Prolog: Eine LED in der Nacht
- ✅ `02-geschichte-c.md` — Die Geburt von C: BCPL, B, Unix, K&R, ANSI, C99–C23
- ✅ `03-was-ist-mcu.md` — Von Bits und Bausteinen: was ein Microcontroller ist
- ✅ `04-warum-c.md` — Warum C auf kleinen Maschinen regiert
- ✅ `05-pic-dynastie.md` — Die PIC-Dynastie im Überblick

## Teil II — Das Handwerkszeug
- ✅ `06-werkzeugkette.md` — Compiler/Assembler/Linker/Programmer (SDCC/XC8/XC16/XC32)
- ✅ `07-picky-einrichten.md` — Die Picky-IDE einrichten
- ✅ `08-erstes-programm.md` — Blink in allen Familien
- ✅ `09-c-zu-hex.md` — Wie aus C eine .hex wird (Speicherbild, Reset-Vektor)
- ✅ `10-simulieren-debuggen.md` — gpsim & gdb

## Teil III — Die Sprache C für die Maschine
- ✅ `11-typen.md` · `12-ausdruecke-bits.md` · `13-kontrollfluss.md`
- ✅ `14-funktionen.md` · `15-zeiger-arrays.md` · `16-structs-register.md`
- ✅ `17-volatile-preprozessor.md` · `18-speicher-harvard.md`

## Teil IV — Peripherie beherrschen (mit HAL-Code)
- ✅ `19-gpio.md` · `20-takt-zeit.md` · `21-timer.md` · `22-interrupts.md`
- ✅ `23-uart.md` · `24-adc.md` · `25-pwm.md` · `26-spi.md` · `27-i2c.md`
- ✅ `28-watchdog-reset-power.md` · `29-nvm-eeprom-flash.md`

## Teil V — Die Familien im Detail (Codebeschreibung)
- ✅ `30-pic10-12-16.md` · `31-pic18.md` · `32-pic24-dspic.md` · `33-pic32.md`
- ✅ `34-hal-architektur.md` — Portabel schreiben: die Picky-HAL

## Teil VI — Werkstätten (Projekte)
- ✅ `35-lauflicht-entprellung.md` · `36-serielle-konsole.md` · `37-temperatur.md`
- ✅ `38-motor-servo.md` · `39-display.md` · `40-scheduling.md`
- ✅ `41-datenlogger.md` · `42-capstone.md`

## Teil VII — Handwerk & Qualität
- ✅ `43-defensive-firmware.md` · `44-analyse-tests.md` · `45-stil-wartung.md`
- ✅ `46-fehlersuche-geschichten.md` — reale Fälle (SDCC-ICE, Linker, Fuses)

## Anhänge
- ✅ `90-anhang-hal-referenz.md` (Anhang A) · `91-anhang-configbits.md` (B) · `92-anhang-glossar.md` (C)
- ✅ `93-anhang-zeittafel.md` (D) · `94-anhang-weiterfuehrendes.md` (E)

## Build
`make` (PDF, Platzhalter für nicht gerenderte Diagramme) · `make diagrams`
(PlantUML → PNG, braucht Java) · `make count` (Wort-/Seitenschätzung).
Siehe `README.md`.
