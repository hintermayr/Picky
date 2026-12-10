# 52a Sharing data safely between the ISR and the main program

\epigraph{“Two hands on the same value, and neither knows of the other --- that is how the bug is born that shows up only on Mondays at three o'clock.”}{--- Mammut}

An interrupt service routine (Chapter 22) fires off *at any moment* --- in the
middle of an arbitrary line of the main program, between two machine
instructions. When the ISR and the main program share a variable, that is
convenient and dangerous at once. The ring buffer of the previous chapter coped
with this because its indices are narrow enough for an indivisible access. This
chapter shows why that is the exception --- and with which two tools you make
the general case safe: the keyword `volatile` and the *critical section*.

## Problem 1: The compiler believes the variable does not change

If an ISR sets a flag that the main program waits on in a loop, the compiler
must not assume the value stays constant. But that is exactly what it does if
the variable is not marked `volatile` --- it reads it once into a register and
spins forever:

```c
volatile uint8_t taste_gedrueckt = 0;   /* volatile: re-read from RAM on EVERY access */

void __interrupt() isr(void) {
    if (INTCONbits.INTF) {
        taste_gedrueckt = 1;             /* set in the ISR */
        INTCONbits.INTF = 0;
    }
}

void main(void) {
    /* ... setup ... */
    while (!taste_gedrueckt) { /* wait */ }   /* without volatile: infinite loop! */
    taste_gedrueckt = 0;
    /* ... react ... */
}
```

Without `volatile`, in the worst case the compiler optimizes the loop into "read
once, jump forever." Every variable that an ISR writes and the main program
reads (or vice versa) belongs under `volatile` (Chapter 17).

## Problem 2: The torn access

`volatile` sees to it that reading *happens* --- but not that the value is read
*in one piece*. An 8-bit PIC moves a 16-bit variable in two steps: first the
lower, then the upper byte. If the interrupt strikes *between* these two steps
and changes the variable, the value in the main program is assembled from two
different instants --- a value that never existed. This is called a *torn*
access (tearing).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=0mm]
  % Hauptprogramm liest 0x01FF (511), ISR schreibt dazwischen 0x0200 (512)
  \node[draw, fill=codeBg, minimum width=26mm, minimum height=7mm] (a) {reads low byte: \texttt{0xFF}};
  \node[draw, fill=pickyAccentD!20, minimum width=40mm, minimum height=7mm, below=4mm of a] (b) {ISR strikes: value $511 \rightarrow 512$};
  \node[draw, fill=codeBg, minimum width=26mm, minimum height=7mm, below=4mm of b] (c) {reads high byte: \texttt{0x02}};
  \node[right=10mm of b, align=left, font=\scriptsize] (r) {Result: \texttt{0x02FF} $= 767$\\[1mm]neither $511$ nor $512$ ---\\a phantom value};
  \draw[->, pickyGray] (a) -- (b);
  \draw[->, pickyGray] (b) -- (c);
  \draw[->, pickyAccentD, thick] (c.east) -- (r.west);
\end{tikzpicture}
\caption{A torn 16-bit access: the main program reads the low and high byte at two instants; the ISR changes the value in between. The result belongs to neither instant.}
\end{figure}

## Solution: The critical section

The clean answer is to make the multi-step access *indivisible* by briefly
blocking interrupts for its duration. That is the *critical section*:

```c
volatile uint16_t ms_ticks = 0;     /* counted up by the timer ISR */

uint16_t ticks_lesen(void) {
    uint16_t schnappschuss;
    uint8_t  gie_alt = INTCONbits.GIE;  /* remember the old state         */
    INTCONbits.GIE = 0;                 /* block interrupts               */
    schnappschuss = ms_ticks;           /* now undisturbed, in one piece  */
    INTCONbits.GIE = gie_alt;           /* restore the previous state     */
    return schnappschuss;
}
```

What matters is not to set `GIE` blindly to 1, but to save the *old* state and
restore it --- otherwise such a function, called from an already
interrupt-free context, would switch interrupts back on undesirably.

\begin{hinweis}[Three rules for shared variables]
\textbf{(1)} Every variable shared between the ISR and the main program is
\texttt{volatile}. \textbf{(2)} If it fits in a machine word (on the 8-bit PIC:
one byte), a \emph{single} read or write access is already indivisible --- no
critical section needed. \textbf{(3)} If it is wider than a word, \emph{or} if
several related variables are read/written together (say \texttt{x},
\texttt{y}, \texttt{z} of a measurement point), the whole access must go into a
critical section. Keep the section as \emph{short} as possible --- only copy,
do not compute --- because during it \emph{all} interrupts are halted.
\end{hinweis}

\begin{aufgabe}[Avoid the phantom value]
A timer ISR counts \texttt{volatile uint16\_t ms\_ticks} up at a millisecond
rate. The main program wants to compute the time elapsed since a start instant:
\texttt{dauer = ms\_ticks - start;}. \textbf{(a)} Why is this one line risky on
an 8-bit PIC, even though \texttt{ms\_ticks} is \texttt{volatile}? \textbf{(b)}
Rewrite it so that no torn value can arise. \textbf{(c)} Why would it be wrong
to put the entire computation into the critical section instead?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} \texttt{ms\_ticks} is 16 bits wide; the PIC reads it in two byte
steps. If the timer ISR strikes exactly between these steps (and at a 1 ms rate
it is guaranteed to do so sooner or later), the expression yields a torn value
--- \texttt{volatile} does force the read from RAM, but does not make it
indivisible. \textbf{(b)} Wrap the access in a critical section and hand out
only the \emph{snapshot}:
\begin{quote}\ttfamily
uint16\_t jetzt;\\
uint8\_t gie\_alt = INTCONbits.GIE;\\
INTCONbits.GIE = 0;\\
jetzt = ms\_ticks;\\
INTCONbits.GIE = gie\_alt;\\
uint16\_t dauer = jetzt - start;
\end{quote}
The subtraction now works with a value consistent in itself. (By the way, the
overflow arithmetic of unsigned subtraction yields the duration correctly even
when the counter has overflowed in the meantime.) \textbf{(c)} Because the
critical section blocks \emph{all} interrupts and thus stops the time base
itself: if the subtraction lay inside it, you would lose no ticks (the blocking
swallows no counting steps, the ISR catches them up afterward), but you would
needlessly lengthen the interrupt-free time. The rule is: in the critical
section only \emph{copy} the value, then compute \emph{outside}. The shorter the
blocking, the lower the interrupt latency --- and in time-critical firmware that
is often more valuable than any computation optimization.
\end{loesung}

With `volatile` and the critical section, shared data is safe --- the data flow
between the two "hands" of the firmware is sound. Now we return to computing: how
do you teach a chip without a floating-point unit to deal with fractional digits?
That is the subject of the next chapter.
