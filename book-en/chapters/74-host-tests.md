# 74 Testing Firmware on the PC

\epigraph{“Test the logic where testing is easy --- not where the bug grows expensive.”}{--- Mammut}

Testing firmware has a reputation for being laborious: you flash, watch LEDs, and guess. Yet a
large part of any firmware is not hardware-dependent at all --- a debouncing algorithm, a state
machine, a CRC computation, a ring buffer, a filter. This *logic* can be tested on the PC,
quickly and automatically, long before a chip ever enters the picture. This chapter shows how
to build firmware so that its core becomes testable on the development machine --- perhaps the
single most effective quality measure there is.

## The idea: separate logic from hardware

The key is a clean separation (one that has accompanied us through the whole book): the
*algorithm* knows nothing of registers; it takes values in and gives values out. Only a thin
layer around it speaks to the hardware. This is exactly the separation the Picky HAL
demonstrates (Chapter 34) --- and it is at the same time the precondition for testing.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  core/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt, fill=pickyAccent!14,
               minimum width=30mm, minimum height=10mm, align=center},
  hw/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt, fill=codeBg,
             minimum width=26mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt}]
  \node[core] (c) {\textbf{Logic}\\{\scriptsize state machine, CRC, filter}};
  \node[hw, above right=4mm and 14mm of c] (real) {real HAL\\{\scriptsize on the PIC}};
  \node[hw, below right=4mm and 14mm of c] (mock) {test HAL\\{\scriptsize on the PC}};
  \draw[arr] (c) -- (real);
  \draw[arr] (c) -- (mock);
  \node[pickyGray, font=\scriptsize, right=1mm of real] {Production};
  \node[pickyGray, font=\scriptsize, right=1mm of mock] {Test};
\end{tikzpicture}
\caption{The same logic runs against the real HAL (on the chip) or against a test HAL (on the PC) --- this is what makes the core testable.}
\end{figure}

## A first test, with no hardware at all

Take the CRC function from Chapter 71. It is pure logic --- bytes in, check value out. A test
for it is an ordinary C program that you compile and run on the PC:

```c
/* test_crc.c -- compile and run on the PC with gcc */
#include <assert.h>
#include <stdio.h>
#include "crc.h"            /* the same crc16() as in the firmware */

int main(void) {
    /* Known check value for "123456789" with CRC-16/CCITT-FALSE: 0x29B1 */
    const uint8_t daten[] = "123456789";
    uint16_t c = crc16(daten, 9);
    assert(c == 0x29B1);              /* aborts if wrong */

    /* Empty input: the start value remains */
    assert(crc16(daten, 0) == 0xFFFF);

    printf("All CRC tests passed.\n");
    return 0;
}
```

`assert` checks a condition and aborts with a message if it is false. If you compile
`test_crc.c` together with `crc.c` on the PC (`gcc crc.c test_crc.c -o test && ./test`), the
*exact same* CRC function runs as on the chip --- only checked in seconds, automatically, over
and over. If you find a bug, you fix it here, not on the device out in the field.

\begin{hinweis}[One source, two worlds]
The decisive point: it is the \emph{same} \texttt{crc.c} that runs on the PIC --- not a copy,
not an imitation. That is why the PC test proves something about the \emph{real} firmware. It
works because the function is \emph{portable}: only \texttt{uint} types, no register, no
hardware. The more of your firmware is written this way --- portable logic, separated from the
hardware ---, the larger the share you can secure on the PC before you ever flash.
\end{hinweis}

## Faking the hardware: mocking the HAL

What about logic that *does* use the HAL --- a state machine that polls `HAL_PIN_READ`? Here
*mocking* (the act of faking) helps: for the test, you replace the HAL with a *test version*
that speaks to no real hardware but delivers values that the test dictates, and records what
the logic has written.

```c
/* test_hal.c -- a dummy of the HAL for the PC test */
static uint8_t pin_eingang;      /* the test sets this */
static uint8_t pin_ausgang;      /* the test checks this */

uint8_t hal_pin_read_mock(void)  { return pin_eingang; }
void    hal_pin_write_mock(uint8_t v) { pin_ausgang = v; }

/* in the test: */
pin_eingang = 1;                 /* fake "button pressed" */
entprell_schritt();              /* let the real logic run */
/* ... call several times, fake the passage of time ... */
assert(pin_ausgang == 1);        /* did the logic react correctly? */
```

This is how you test even hardware-near logic on the PC: you *play* inputs to the logic and
*read off* its outputs, without a single real pin. State machines in particular (Chapter 51)
can be tested exhaustively this way --- you send them every possible sequence of events and
check that they always land in the right state.

## Testing as a habit

The gain grows with the habit. A small set of tests that runs on every change (by hand or
automatically in a CI pipeline, Chapter 54) catches bugs at the very moment you build them in
--- not weeks later out in the field. A *regression* in particular (an old, long-fixed bug
returns because a new change tears it open again) becomes impossible this way: the test that
once found it finds it again.

\begin{aufgabe}[Testing a ring buffer]
Design the test cases for the ring buffer from Chapter 52 --- what must a good test cover so
that you can truly trust the buffer? Name at least four cases and justify why it is precisely
the \emph{edge cases} that matter most.
\end{aufgabe}

\begin{loesung}
At least four cases: \textbf{(1) Empty buffer:} \texttt{rb\_hat\_daten} must report false;
reading must not be called. \textbf{(2) One element in, one out:} what is read equals what was
written. \textbf{(3) Full buffer:} after \texttt{RB\_SIZE-1} elements, \texttt{rb\_schreiben}
must return 0 (full) and \emph{not} accept the element --- check that nothing is overwritten.
\textbf{(4) The wrap:} write and read enough that \texttt{head}/\texttt{tail} jump past the end
of the array, and check that the order is correct --- \emph{this} is where most ring-buffer
bugs sit. Further: alternately write and read over many rounds; check the fill level. The
\textbf{edge cases} (empty, full, wrap) matter most, because the “normal” case (a little in,
a little out) almost always works --- bugs hide at the \emph{boundaries}: the cell that always
stays empty (Chapter 52), the overflow of the index, the transition full/empty. A test that
checks only the normal case gives false confidence; one that torments the edges finds the real
bugs. That is why good testing always aims at the boundaries first.
\end{loesung}

With host tests we secure the core of the firmware before hardware enters the picture. But
firmware does not live from logic alone --- it *shows* something, to a human. How one drives
displays, from the simple digit readout to the graphic LCD, is what the next chapter takes up.
