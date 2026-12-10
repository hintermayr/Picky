# Appendix B: Configuration Bits and Flags

The *configuration bits* (Engl. *configuration words*, also *fuses*) are switches that
are set once during programming and fix the fundamental behaviour of the chip:
which oscillator runs, whether the watchdog is active, whether the program memory is
protected. They stand *outside* the normal program flow and are declared in the
source text. This appendix shows the form per family --- the exact names and
permitted values always stand in the datasheet of the concrete chip.

\begin{hinweis}[The most common source of error in the first program]
Wrongly set configuration bits are the number one reason why a freshly
flashed device “does nothing” (Chapter 46, Story 1). Almost always it is the
oscillator: if the chip runs with a different clock than intended, not a single time
in the program is right. The second trap is the watchdog --- if it is accidentally on and is not
reset, the device restarts constantly. These two you check first.
\end{hinweis}

## PIC10/12/16 and PIC18 --- XC8

XC8 sets the bits with `#pragma config`, one line per setting:

```c
// PIC16F877A -- the exact names are given by the datasheet
#pragma config FOSC  = HS      // oscillator: external crystal, high frequency
#pragma config WDTE  = OFF     // watchdog off
#pragma config PWRTE = ON      // power-up delay on (stable start)
#pragma config LVP   = OFF     // low-voltage programming off
#pragma config CP    = OFF     // code protection off
```

## PIC10/12/16 and PIC18 --- SDCC

SDCC uses the same bits, only in the notation with `__CONFIG` or the macro
`__code` attribute; the tokens begin with an underscore:

```c
// SDCC notation (pic14)
#include <pic16regs.h>
__code uint16_t __at(_CONFIG) configword =
    _HS_OSC & _WDT_OFF & _PWRTE_ON & _LVP_OFF & _CP_OFF;
```

## PIC24 and dsPIC --- XC16

XC16 likewise uses `#pragma config`, with the register names of the 16-bit world
(`FOSCSEL`, `FOSC`, `FWDT`, `FGS`):

```c
// PIC24FJ64GA002 -- excerpt
#pragma config FNOSC   = FRCPLL   // internal oscillator with PLL
#pragma config FWDTEN  = OFF      // watchdog off
#pragma config POSCMOD = NONE     // no external primary oscillator
#pragma config JTAGEN  = OFF      // JTAG off (frees pins)
```

## PIC32 (MIPS) and PIC32C (ARM) --- XC32

XC32 (MIPS) knows `#pragma config` with the `DEVCFG` fields; important here are the
clock dividers, because PIC32 often produces a high system clock from a crystal with a PLL:

```c
// PIC32MX795F512L -- excerpt
#pragma config FNOSC    = PRIPLL  // primary oscillator with PLL
#pragma config POSCMOD  = HS      // crystal, high frequency
#pragma config FPLLMUL  = MUL_20  // PLL multiplier
#pragma config FPLLODIV = DIV_1   // PLL output divider
#pragma config FWDTEN   = OFF     // watchdog off
```

The ARM Cortex-M parts (PIC32C) configure clock and peripherals predominantly *at
runtime* over registers (as usual with ARM) instead of over fixed fuse words --- a
structural difference that Chapter 33 illuminates.

\begin{hinweis}[Picky takes this off your hands]
For the hand-maintained devices Picky preloads a sensible
base configuration at the MCU choice (the \texttt{generated/mcc\_config} files); you thus do not have to type the
bits out of nothing. Still it is worth knowing their meaning ---
for when a device stays silent, the glance at the oscillator and watchdog bit is often the
shortest path to the solution.
\end{hinweis}

## The five bits that most often cause trouble

The exact number of config bits runs into the dozens, yet a handful are responsible for almost all
“does-nothing” cases. These you had best know by heart (Chapter 46, Appendix K):

- **Oscillator selection** (`FOSC`, `FNOSC`, `POSCMOD` …) --- *the* number-one source of error. It
  fixes *where* the clock comes from: internal oscillator, external crystal, with or without PLL. If
  something other stands here than the board provides (crystal chosen, but none fitted --- or
  vice versa), the chip gets no clock at all or the wrong one, and *no* time in the program
  is right. Even more so, `F_CPU` in the code must match this choice.
- **Watchdog enable** (`WDTE`, `FWDTEN`) --- if it is accidentally *on* and is not regularly
  reset, it resets the chip constantly: the device seems to restart endlessly
  (Chapter 28).
- **Low-voltage programming / debug pins** (`LVP`, `JTAGEN`, `ICSP`) --- if set wrongly, they block
  or swap legs that you actually want to use as GPIO, or the flashing fails.
- **Brown-out reset** (`BOREN`) --- sensible for safety, but with a threshold chosen too high
  or a weak supply it holds the chip in permanent reset.
- **Code protection** (`CP`) --- once switched on, the flash can no longer be read out (and
  during debugging often no longer reached); if set accidentally, it hampers all further work.

\begin{werkstatt}[Checking config bits in 30 seconds]
When a freshly flashed device does nothing, the fastest glance goes in this order:
\textbf{(1)} oscillator bit --- does the chosen clock source match the board, and is \texttt{F\_CPU} right?
\textbf{(2)} watchdog bit --- is it on and not fed (looks like a permanent reset)?
\textbf{(3)} reset/brown-out --- does something hold the chip in reset? These three explain the great majority
of cases (Appendix K). Only afterwards is the glance into the program code worthwhile --- the fuses you check
\emph{first}, because they take effect \emph{before} the first program line.
\end{werkstatt}

\begin{hinweis}[Fuses are not a program --- they take effect at once and permanently]
Unlike code, config bits are not “executed”; they stand fixed as soon as the chip is
programmed, and shape its behaviour from the first clock (Chapter 28). That is why no code, however
good, can “repair” a wrongly set oscillator or an active watchdog --- the
fuses lie \emph{beneath} the program. You change them only by programming anew. Whoever
internalizes this looks for clock and reset problems in the right place: in the fuses, not in the code.
\end{hinweis}
