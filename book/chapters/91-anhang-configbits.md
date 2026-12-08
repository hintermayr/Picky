# Anhang B: Konfigurationsbits und Flags

Die *Konfigurationsbits* (engl. *configuration words*, auch *Fuses*) sind Schalter, die
beim Programmieren einmal gesetzt werden und das grundlegende Verhalten des Chips
festlegen: welcher Oszillator läuft, ob der Watchdog aktiv ist, ob der Programmspeicher
geschützt wird. Sie stehen *außerhalb* des normalen Programmflusses und werden im
Quelltext deklariert. Dieser Anhang zeigt die Form je Familie --- die genauen Namen und
erlaubten Werte stehen immer im Datenblatt des konkreten Chips.

\begin{hinweis}[Die häufigste Fehlerquelle beim ersten Programm]
Falsch gesetzte Konfigurationsbits sind die Ursache Nummer eins, warum ein frisch
geflashtes Gerät „nichts tut“ (Kapitel 46, Geschichte 1). Fast immer ist es der
Oszillator: Läuft der Chip mit einem anderen Takt als gedacht, stimmt keine einzige Zeit
im Programm. Die zweite Falle ist der Watchdog --- ist er versehentlich an und wird nicht
zurückgestellt, startet das Gerät ständig neu. Diese beiden prüft man zuerst.
\end{hinweis}

## PIC10/12/16 und PIC18 --- XC8

XC8 setzt die Bits mit `#pragma config`, eine Zeile je Einstellung:

```c
// PIC16F877A -- die genauen Namen liefert das Datenblatt
#pragma config FOSC  = HS      // Oszillator: externer Quarz, hohe Frequenz
#pragma config WDTE  = OFF     // Watchdog aus
#pragma config PWRTE = ON      // Einschalt-Verzögerung an (stabiler Start)
#pragma config LVP   = OFF     // Low-Voltage-Programming aus
#pragma config CP    = OFF     // Codeschutz aus
```

## PIC10/12/16 und PIC18 --- SDCC

SDCC verwendet dieselben Bits, nur in der Schreibweise mit `__CONFIG` bzw. dem Makro
`__code`-Attribut; die Tokens beginnen mit einem Unterstrich:

```c
// SDCC-Schreibweise (pic14)
#include <pic16regs.h>
__code uint16_t __at(_CONFIG) configword =
    _HS_OSC & _WDT_OFF & _PWRTE_ON & _LVP_OFF & _CP_OFF;
```

## PIC24 und dsPIC --- XC16

XC16 nutzt ebenfalls `#pragma config`, mit den Registernamen der 16-Bit-Welt
(`FOSCSEL`, `FOSC`, `FWDT`, `FGS`):

```c
// PIC24FJ64GA002 -- Auszug
#pragma config FNOSC   = FRCPLL   // interner Oszillator mit PLL
#pragma config FWDTEN  = OFF      // Watchdog aus
#pragma config POSCMOD = NONE     // kein externer Primär-Oszillator
#pragma config JTAGEN  = OFF      // JTAG aus (gibt Pins frei)
```

## PIC32 (MIPS) und PIC32C (ARM) --- XC32

XC32 (MIPS) kennt `#pragma config` mit den `DEVCFG`-Feldern; wichtig sind hier die
Takt-Teiler, weil PIC32 oft mit PLL aus einem Quarz einen hohen Systemtakt erzeugt:

```c
// PIC32MX795F512L -- Auszug
#pragma config FNOSC    = PRIPLL  // Primär-Oszillator mit PLL
#pragma config POSCMOD  = HS      // Quarz, hohe Frequenz
#pragma config FPLLMUL  = MUL_20  // PLL-Multiplikator
#pragma config FPLLODIV = DIV_1   // PLL-Ausgangsteiler
#pragma config FWDTEN   = OFF     // Watchdog aus
```

Die ARM-Cortex-M-Teile (PIC32C) konfigurieren Takt und Peripherie überwiegend *zur
Laufzeit* über Register (wie bei ARM üblich) statt über feste Fuse-Worte --- ein
struktureller Unterschied, den Kapitel 33 beleuchtet.

\begin{hinweis}[Picky nimmt Ihnen das ab]
Für die hand-gepflegten Geräte belegt Picky bei der MCU-Wahl eine sinnvolle
Grundkonfiguration gleich vor (die \texttt{generated/mcc\_config}-Dateien); man muss die
Bits also nicht aus dem Nichts tippen. Dennoch lohnt es, ihre Bedeutung zu kennen ---
denn wenn ein Gerät schweigt, ist der Blick auf Oszillator- und Watchdog-Bit oft der
kürzeste Weg zur Lösung.
\end{hinweis}
