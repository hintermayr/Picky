# 53a When it must be `float` after all: the floating-point traps

\epigraph{“The floating-point number pretends to be a real number. It is not --- it is a finite lie with a surprisingly good excuse.”}{--- Mammut}

The previous chapter advised fixed-point, *because* `float` is expensive on
small PICs. But sometimes you choose it deliberately: a dsPIC or PIC32 brings an
FPU along, the range of a physical quantity bursts every sensible fixed-point
format, or readability counts more than the clock cycles. Then you must know
that a floating-point number does *not* behave like the mathematical number it
feigns to be. Three traps catch almost everyone once.

## Trap 1: `==` lies

```c
float a = 0.1f + 0.2f;
if (a == 0.3f) { /* is NEVER reached */ }
```

Neither $0{.}1$ nor $0{.}2$ nor $0{.}3$ can be stored *exactly* in binary
floating-point representation --- no more than $1/3$ can be written as a finite
decimal fraction. The small rounding errors add up, and the exact comparison
fails. Floating-point numbers are therefore never compared with `==`, but for
*nearness*:

```c
#include <math.h>
if (fabsf(a - 0.3f) < 1e-6f) { /* close enough */ }
```

## Trap 2: The large number eats the small

Floating-point has a *fixed number* of significant digits (with 32-bit `float`
roughly seven). The larger the value, the coarser the grid of representable
neighbors:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[->, pickyGray, thick] (0,0) -- (10.2,0);
  \foreach \x in {0,0.3,0.6,0.9,1.3,1.8,2.5,3.6,5.2,7.6} {
    \draw[pickyAccentD, thick] (\x,-0.12) -- (\x,0.12);
  }
  \node[below, font=\scriptsize] at (0.3,-0.2) {close to $0$};
  \node[below, font=\scriptsize] at (7.6,-0.2) {far out: large gaps};
  \node[above, align=center, font=\scriptsize] at (5,0.4) {Representable \texttt{float} values lie close together near zero,\\ far apart at large magnitudes.};
\end{tikzpicture}
\caption{Floating-point numbers are not evenly distributed. If you add a small value to a large one, the small one can fall into nothing --- the large value has no matching neighbor at that spot at all.}
\end{figure}

If you repeatedly add a small amount onto a growing `float` --- the classic case
is a time counter raised by `0.001f` at a millisecond rate --- then at some point
the summand becomes *smaller than the grid* of the large sum and disappears
without a trace. The clock stops, even though the loop keeps running. The lesson:
**always keep time and counting quantities as integers** (count ticks, Chapter
20/21) and convert to a physical unit only at *output* time.

## Trap 3: NaN and infinity poison silently

An invalid operation --- `0.0f/0.0f`, the root of a negative number, an
overflow --- yields no crash and no error message, but a special value: `NaN`
("not a number") or `±Inf`. These values *are contagious*: every computation
with them again yields `NaN`. And `NaN` is comparable with *nothing* --- even
`nan == nan` is `false`. A single invalid measured value can thus unnoticed
cripple a whole control loop:

```c
#include <math.h>
if (isnan(messwert) || isinf(messwert)) {
    messwert = letzter_gueltiger;   /* catch it before it spreads */
}
```

\begin{hinweis}[The hidden trap: \texttt{printf("\%f")}]
Even if internally you compute cleanly with \texttt{float}, the \emph{output}
strikes: \texttt{printf("\%f", x)} pulls, on many compilers (XC8, SDCC), an
extensive floating-point formatting routine into the flash --- quickly a few
kilobytes that are bitterly missed on a PIC16. Often \texttt{\%f} is not even
active by default and must first be switched on via a compiler flag. The frugal
alternative: break the value into digits yourself with fixed-point tricks
(Chapter 89ha) --- then the \texttt{float} library stays out entirely.
\end{hinweis}

\begin{aufgabe}[The clock that stopped]
A device keeps its operating time in seconds as \texttt{float sekunden} and
raises it in a 10 ms ISR by \texttt{0.01f}. In the lab (minutes) everything is
fine. After a few days of continuous operation in the field, the device reports
an operating time that is clearly too low and barely grows anymore.
\textbf{(a)} What happens, and from roughly what order of magnitude?
\textbf{(b)} How do you compute it correctly?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} A 32-bit \texttt{float} has roughly seven significant decimal
digits. As long as \texttt{sekunden} is small, \texttt{+0.01} can be added
cleanly. But once the value grows into the order of about $10^5$ seconds (around
a day), the representation grid becomes coarser than $0{.}01$: the summand falls
below the resolution and is simply discarded on addition. The clock "sticks" ---
every further tick fizzles out, the value grows ever more slowly and finally
nearly stops. The bug shows itself only after days, never in a short lab test ---
that is exactly what makes it so insidious. \textbf{(b)} Keep the time as an
\emph{integer}: raise a \texttt{volatile uint32\_t} counter in the ISR by one (it
counts 10 ms ticks) and convert to seconds only when needed (\texttt{ticks /
100} for the whole part, \texttt{ticks \% 100} for the fractional part). A
\texttt{uint32\_t} counts over 497 days in 10 ms steps, a \texttt{uint64\_t}
practically without limit --- and every tick counts \emph{exactly}, because
integer addition knows no grid and no rounding error. \textbf{The lesson:}
\texttt{float} is good for \emph{computations} over a limited value range, but a
poor choice for a monotonically \emph{growing accumulator}. Counting is
integer work.
\end{loesung}

Whether fixed-point or floating-point --- we have decided *how* the chip deals
with numbers. Time to step back and see *how* our C becomes, in the first place,
the bytes the chip executes. The next chapter opens the toolchain: compiler,
linker, and build control in detail.
