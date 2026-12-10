# 89i Lookup Tables: Trading Computation Time for Memory

\epigraph{“Why compute what you already know? The table remembers so the processor need not think.”}{--- Mammut}

Small microcontrollers have no floating-point unit and often no fast multiplier ---
computing a sine, a square root, or a logarithmic characteristic curve at runtime costs many clocks
or is not feasible at all. The classic answer is ancient and elegant: the
*lookup table*. You compute the values *ahead of time* and place them in the flash; at runtime you
only *read* them back. This chapter shows the principle, its variants, and its limits.

## The principle: compute once, read often

A lookup table (LUT) is an array of constant, precomputed values in the
program memory. Instead of computing $\sin(x)$ at runtime, you place the sine values for all the
angles of interest into a table and index into it with the angle as the *index*:

```c
/* Sine as a table: 256 steps over 0..2pi, values scaled to -127..127 */
static const int8_t sinus_tab[256] = {
    0, 3, 6, 9, 12, 15, 18, 21, /* ... precomputed ... */
};

/* int8_t sine of an 8-bit angle: one array access, no computation */
int8_t sin8(uint8_t winkel) {
    return sinus_tab[winkel];     /* O(1), constant time, no FPU needed */
}
```

The access is *one* read instruction --- regardless of how expensive the original computation was.
That is the heart of it: you *trade computation time for memory*. For a PIC with plenty of flash and
little computing power this is almost always a good trade.

\begin{hinweis}[Tables belong in the flash, not in the RAM]
A lookup table is \emph{constant} --- it never changes. That is why you declare it
\texttt{const} (and on PICs possibly with the appropriate memory attribute), so that it lives in the \emph{flash}
and does not occupy precious RAM (Chapter 18, 72). A 256-byte sine table in RAM would be a
catastrophe on a chip with 256\,bytes of RAM; in the flash alongside the program it causes no trouble. Here the
\texttt{const} is no mere matter of style; it decides which scarce memory gets
consumed.
\end{hinweis}

## Interpolation: reading between the sample points

A table has finitely many entries. If you need a value *between* two sample points,
you *interpolate* linearly --- exactly as with the sensor characteristic curve (Chapter 83): read the lower and upper
neighbour and mix proportionally between them. That way a *small* table plus a little
computation gets you *fine* resolution, instead of having to keep a huge table for every possible value
on hand. That is the usual compromise: a small table plus linear interpolation.

## Limits and the CORDIC alternative

Tables are not always the answer. If you need very *many* functions or very *fine*
resolution, the table grows large and eats the flash. For trigonometric functions there is then
a famous alternative, the *CORDIC* algorithm: it computes sine, cosine, and more using only
*shift operations and additions* --- entirely without a multiplier and without a large table (it needs
only a tiny table of angle constants). Where flash is scarce and a multiplier expensive,
CORDIC is the classic choice; some PICs (and many dsPICs) even have it in hardware. The
rule of thumb: few/coarse values → table; many/fine trigonometric values with scarce flash →
CORDIC.

\begin{aufgabe}[Table or computation?]
For three tasks you are to decide whether a lookup table makes sense: (a) converting a
10-bit ADC raw value into a temperature via a strongly curved
NTC characteristic curve; (b) multiplying two arbitrary 16-bit numbers; (c) outputting a
sine for tone generation with a fixed frequency resolution.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Yes, a table (with interpolation).} The NTC characteristic curve is strongly nonlinear and at
runtime can only be computed with costly functions (logarithm/exponential) --- on a small
PIC expensive to impossible. A table with, say, 32 sample points over the ADC range plus linear
interpolation hits the curve well and costs only a few read instructions (Chapter 83). A clear case
for “compute once ahead of time, read often”. \textbf{(b) No table.} A table for
“arbitrary 16-bit times 16-bit” would have $65536 \times 65536$ entries --- utterly impossible to
store. Multiplication is moreover a \emph{basic operation} that the chip (or a small
routine) can do anyway. Here you compute; a table would be absurdly large. \textbf{(c) Yes, a
table.} A sine for tone generation needs only a fixed number of sample points per period
(say 256), fits comfortably in the flash, and delivers a value in constant time at every sample
tick --- ideal, because the tone output must be \emph{fast} and \emph{even} and would tolerate no
runtime computation. \textbf{The lesson:} A table pays off when the computation is
\emph{expensive}, the value range \emph{small enough}, and the required resolution \emph{bounded}.
It does not pay off when the input space is huge (b) or the operation is cheap anyway. First estimate the
input space and the costs, then decide --- exactly as with the choice of memory
(Chapter 85).
\end{loesung}

Tables do not only deliver numbers --- a table can also steer the *behaviour* of a program:
which state follows on which event. This especially powerful variant, the
table-driven state machine, is the subject of the next chapter.
