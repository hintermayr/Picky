# 44 Checking, Measuring, Testing

\epigraph{“Trust is good. A green test run is better.”}{--- Mammut}

Code that compiles is not code that is right. Between "the compiler does not complain" and
"the device does what it should" lies a whole craft: static analysis, simulation, tests,
measurement. In this chapter we get to know the tools with which one finds errors
*before* they become expensive --- most of them already built into Picky.

## Three levels of checking

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  lvl/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=76mm, minimum height=9mm, align=left},
  tag/.style={font=\sffamily\bfseries\footnotesize, pickyAccentD}]
  \node[lvl] (a) {\textbf{1. Static} \quad reads the code without running it (cppcheck)};
  \node[lvl, below=0pt of a] (b) {\textbf{2. Simulated} \quad runs it in the simulator (gpsim)};
  \node[lvl, below=0pt of b] (c) {\textbf{3. Tested} \quad checks logic with small programs (host)};
\end{tikzpicture}
\caption{Three levels, from cheap and shallow (top) to expensive and deep (bottom). Each
catches errors the other overlooks.}
\end{figure}

## Level 1: Static analysis

A *static analyzer* reads the source text like a very pedantic colleague and warns about
suspicious spots --- without ever running the program. Picky brings along the free
analyzer *cppcheck*; the command **"Picky: Check Code"** invokes it.

```c
void beispiel(void) {
    uint8_t puffer[4];
    for (uint8_t i = 0; i <= 4; i++)     /* <= instead of < : error! */
        puffer[i] = 0;                    /* puffer[4] does not exist */

    int x;
    if (x > 0) { /* ... */ }              /* x never initialized */
}
```

### The description in detail

This snippet compiles without objection --- and contains two classic errors that cppcheck
finds at once. The loop runs one time too many with `i <= 4` and writes into `puffer[4]`,
which does not exist (the array has the indices 0…3): a *buffer overflow* (Chapter 15).
And `x` is queried before any value was ever assigned to it: an *uninitialized variable*
whose contents are pure chance. Both errors are insidious, because the program seems to
run "most of the time." The analyzer makes them visible, in seconds, without hardware.

\begin{hinweis}[The compiler warnings are the first analysis]
Even before cppcheck stands the compiler itself. With \texttt{-Wall} (all warnings),
SDCC or XC already makes many errors visible. The golden rule: \textbf{warnings are
errors.} A project with a hundred ignored warnings has in truth a hundred unread hints of
errors. Whoever keeps their warnings at zero from the start gets to see every new one at
once --- instead of losing it in the noise.
\end{hinweis}

## Level 2: Simulation

The simulator *gpsim* (Chapter 10) runs the program instruction by instruction, without a
real chip. One can halt, look at registers, measure time --- and so check whether the code
not only *compiles*, but does the *right thing*. For the 8-bit families it is Picky's most
important checking tool.

```
# gpsim session (loosely):
load main.cod          # load program together with debug info
break main             # breakpoint at the start
run                    # run up to there
step                   # single steps
print PORTB            # look at a register -- is the bit set?
```

### The description in detail

The simulation closes a gap that static analysis leaves open: it checks the *behavior
over time*. Does the LED really blink? Is the delay right? Is the correct port bit set?
`break` halts at a spot, `step` goes step by step, `print` shows a register. In this way
one observes the program as it thinks --- and sees errors no analyzer can find, because
they arise only in the running. In exactly this way the blink examples of this book were
checked, before they stood here.

## Level 3: Test the logic on the PC

Pure *computational logic* --- a conversion, a ring buffer, a state machine --- does not
depend on the hardware at all. Such code can be compiled on the PC and checked with a tiny
test program, a thousand times faster than on the chip.

```c
/* temp.c contains miss_umrechnung() -- pure mathematics, no registers */
#include <assert.h>
#include "temp.h"

int main(void) {
    assert(adc_zu_zehntelgrad(0)    == 0);      /* 0 mV   -> 0.0 °C */
    assert(adc_zu_zehntelgrad(1023) == 500);    /* max    -> 50.0 °C */
    assert(adc_zu_zehntelgrad(511)  == 249);    /* middle -> ~24.9 °C */
    return 0;   /* if we get here, all asserts have held */
}
```

### The description in detail

The trick is to separate the *logic* cleanly from the *hardware* (Chapter 34): if
`adc_zu_zehntelgrad` works only with numbers and touches no registers, it can be compiled
and run on the PC with `gcc temp.c test.c`. Each `assert` checks a known input against its
expected result: if the assertion does not hold, the program aborts with a message and
names the line. If it runs through to `return 0`, all cases are green. In this way one
tests the tricky conversions from Chapters 24, 37, and 41 in milliseconds --- and finds a
calculation error long before touching a board.

\begin{hinweis}[Testability is a design goal]
That one can test \texttt{adc\_zu\_zehntelgrad} on the PC at all is no accident --- it is
the reward for the function being \emph{pure}: it takes a number, returns a number,
touches no hardware. The more logic one frees from the registers in this way, the greater
the portion of the device one can test quickly and safely. "Write it so that you can test
it" is therefore no tiresome duty, but a design principle that forces better code.
\end{hinweis}

\begin{werkstatt}[Exercise: test a ring buffer]
Write a PC test program for the ring buffer from Chapter 41 that checks: (a) a fresh ring
delivers sensibly, (b) after 3 values the most recent one is correct, (c) after overflow
(more than \texttt{RINGGROESSE} values) the oldest is overwritten.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#include <assert.h>
#include "ring.h"

int main(void) {
    ring_t r = {0};

    /* (a) fresh: count 0 */
    assert(r.anzahl == 0);

    /* (b) three values -> most recent is the last */
    ring_push(&r, 10);
    ring_push(&r, 20);
    ring_push(&r, 30);
    assert(r.anzahl == 3);
    assert(ring_get(&r, 0) == 30);   /* most recent */
    assert(ring_get(&r, 2) == 10);   /* oldest      */

    /* (c) overflow: RINGGROESSE+1 values, oldest falls out */
    for (int i = 0; i < RINGGROESSE + 1; i++)
        ring_push(&r, (uint16_t)(100 + i));
    assert(r.anzahl == RINGGROESSE);           /* stays capped */
    assert(ring_get(&r, 0) == 100 + RINGGROESSE); /* the very last */
    return 0;
}
\end{verbatim}

\textbf{Description.} The three blocks check exactly the three delicate situations in the
life of a ring. (a) makes sure the fresh ring does not claim to have values. (b) checks
the order: \texttt{ring\_get(0)} must deliver the \emph{most recent}, \texttt{ring\_get(2)}
the \emph{oldest} of the three --- catches errors in the backward index. (c) is the
decisive case: after \texttt{RINGGROESSE+1} insertions, \texttt{anzahl} must not grow
beyond the size, and the oldest value must be overwritten. Exactly here lie the modulo
errors that one overlooks at a bare glance --- and that this test uncovers in
milliseconds. A ring that passes these three asserts is with great certainty correct; one
that has only been "read through" perhaps is.
\end{loesung}

Checking, simulating, testing --- three nets that together catch most errors before they
reach a device. But code is not only written and checked, it is *read* --- often years
later, by someone else or by one's own forgetful self. How to write code that still speaks
even then is the art of the next chapter.
