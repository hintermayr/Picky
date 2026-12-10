\part{The C Language for the Machine}

# 11 Types: how much room a number needs

\epigraph{“On the PC nobody asks how big a number is. On the PIC one asks nothing else.”}{--- Mammut}

With this chapter the third part begins, and with it we turn to the C language
itself --- not as abstract grammar from a textbook, but as a tool for exactly the
small, strict machine we have gotten to know. And where does one begin when speaking
about a machine with 256 bytes of RAM? At the question of how much room a single
number consumes.

## The honesty of fixed width

On a large computer an `int` is simply "a number," and one does not think further
about it. On the microcontroller that is a luxury one cannot afford. Here every byte
counts, and so one must know exactly: how wide is this number? Does it take up one
byte or four? Is its value range enough, or does it overflow?

C offers the classic types `char`, `short`, `int`, `long` --- but their size is not
fixed, rather it depends on the machine. On a PIC16 an `int` is 16 bits wide, on a
PIC32 32 bits. This blurriness is a nuisance for portable firmware. That is why in
the embedded world one almost always uses the *fixed-width* types from `<stdint.h>`:

```c
#include <stdint.h>

uint8_t  byte;     /* 0 … 255                   — exactly 1 byte */
int8_t   sbyte;    /* -128 … 127                — exactly 1 byte */
uint16_t word;     /* 0 … 65,535                — exactly 2 bytes */
int16_t  sword;    /* -32,768 … 32,767          — exactly 2 bytes */
uint32_t big;      /* 0 … roughly 4.3 billion   — exactly 4 bytes */
```

Read the names literally: `u` for *unsigned* (without sign, only non-negative
values), the number for the bit width, `_t` for *type*. A `uint8_t` is an unsigned
number with eight bits --- no more, no less, the same on every machine. It is exactly
this reliability one needs when a register has eight bits and one wants to mirror it
with a variable.

\begin{hinweis}[The rule of thumb of the embedded world]
Use \texttt{uint8\_t} / \texttt{uint16\_t} / \texttt{uint32\_t} instead of
\texttt{int} whenever the width counts --- and on the microcontroller it counts
almost always. Take the \emph{smallest} type that safely holds the value range: a
counter up to 200 is a \texttt{uint8\_t}, not an \texttt{int}. That saves RAM and,
on the 8-bit PICs, compute time too --- for an 8-bit addition is there one
instruction, a 16-bit addition already several.
\end{hinweis}

## Signedness: the most expensive typo

The distinction between *signed* (with sign) and *unsigned* (without) is on small
machines a constant source of error. A `uint8_t` counts from 0 to 255; subtract one
from 0, and one lands not at -1 but --- through overflow --- at 255. That is no
mistake of the language but defined behavior; but whoever does not consider it builds
loops that never end:

```c
/* TRAP: never counts below 0 — the loop runs forever */
for (uint8_t i = 10; i >= 0; i--) {
    /* ... at i == 0, i-- makes it 255, never < 0 */
}
```

An unsigned variable is *always* ≥ 0 --- the condition `i >= 0` is always true. Such
traps lurk everywhere one counts backward or forms differences. The remedy is
awareness: consider for every variable whether it must be able to become negative.
If yes, take an `int` type; if no, a `uint` type --- but then do not count below
zero.

## The overflow is no accident but physics

On a machine with fixed word width the overflow is unavoidable --- it is the way
finite memory deals with infinite numbers. A `uint8_t` at 255, raised by one, jumps
to 0. That is called *wrap-around*, and one can picture it like the odometer of an
old car that after 999,999 begins again at zero.

This behavior is not only a danger but often a tool. Timers and counters in the
hardware do exactly the same, and well-written firmware uses the overflow
deliberately --- for instance to compute the difference of two time stamps, even if
the counter has overflowed in between:

```c
uint16_t start = now();
/* ... some time passes, the counter possibly overflows ... */
uint16_t elapsed = now() - start;   /* correct, despite overflow */
```

Because both values are unsigned and equally wide, the subtraction delivers the right
difference even when `now()` has in the meantime run past the width. That is one of
the elegant truths of embedded programming --- and it works only because C deals
honestly with the fixed width.

\begin{hinweis}[Never mix widths without thinking]
When you compute a \texttt{uint8\_t} with a \texttt{uint16\_t}, C pulls the narrower
up to the wider form (\emph{integer promotion}). Mostly that is good, sometimes
surprising --- for instance when an intermediate result becomes wider than thought
and an overflow does \emph{not} occur that one had planned for. When in doubt, force
the desired width with a \texttt{(uint8\_t)} cast and check the result.
\end{hinweis}

## Floating-point: the luxury one rarely needs

What about decimal numbers --- `float` and `double`? They exist in C, and the XC
compilers support them on the small PICs too. But they have their price: an 8-bit
PIC has no floating-point compute unit, so the compiler must translate every
multiplication of two `float`s into a whole sequence of integer operations. That
costs flash (for the compute routines) and much time.

The art of embedded programming often consists in *avoiding* floating-point. Instead
of computing temperatures in `float` degrees, one stores tenths of a degree as
`int16_t` (so 23.4 °C as the number 234). Instead of carrying percentages as `0.75`,
one takes the value 75 and divides by 100 at the end. This *fixed-point* technique
--- integers with an imagined decimal point --- often delivers exactly the precision
one needs, at a fraction of the cost.

\begin{werkstatt}[Choosing the right width]
Consider for each of these quantities which type fits most frugally --- and why.
Write the value range and byte count beside it:

\begin{enumerate}
  \item A pin state (0 or 1).
  \item A counter for button presses, at most a few hundred.
  \item A time stamp in milliseconds that runs over hours.
  \item A temperature in tenths of a degree, from -40.0 to +125.0 °C.
  \item The sum of one thousand measured values of 0…1023 each (ADC).
\end{enumerate}

The last point is a trap: 1000 × 1023 is over a million --- that does not fit into
\texttt{uint16\_t} (max.\ 65,535) but demands \texttt{uint32\_t}. Whoever chooses the
width too tight here gets a silent overflow and a wrong result, without any error
message. Exactly such considerations separate robust firmware from the kind that
runs "mostly."
\end{werkstatt}

With that we have laid the foundation of every computation: the knowledge of how
much room a number needs and how it behaves at the edges. In the next chapter we take
these numbers apart --- down to the individual bits, for on the microcontroller the
bit is not the smallest triviality but the actual currency.
