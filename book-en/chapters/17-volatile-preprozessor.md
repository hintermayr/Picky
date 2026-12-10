# 17 volatile and the Preprocessor

\epigraph{“The compiler is clever. Sometimes too clever for its own good.”}{--- Mammut}

Two things have turned up again and again in the last chapters, but have never been
explained. One is `volatile`, a small keyword with a large effect, without which
register accesses become insidiously unreliable. The other is the preprocessor,
which sets the switches through `#define` and `#if` before the compiler translates
the first line. Both belong to the foundation of every piece of firmware.

## When the compiler gets too clever

A modern compiler *optimizes*: it reshapes your code so that it runs faster and
needs less space --- as long as the observable behavior does not change. Most of
the time this is a blessing. With hardware registers it can become a curse. Look at
this loop, which waits on a status bit:

```c
while ((ADCON0 & (1 << GO)) != 0) {
    /* wait until the conversion is done (GO bit is cleared by the hardware) */
}
```

The compiler thinks: "`ADCON0` is nowhere changed in the loop --- so I read it once
and spare myself the repetition." It reads the value a single time, and if the GO
bit was still set then, the loop spins *forever*. The hardware long since cleared
the bit --- but the compiler no longer looks. From its point of view this is
correct; it knows nothing of the hardware that changes the register behind its
back.

\begin{hinweis}[volatile: "really look every time"]
The keyword \texttt{volatile} tells the compiler: "This memory cell can change from
the outside at any time --- read it anew on \emph{every} access and optimize
nothing away." All hardware registers are declared \texttt{volatile} in the
manufacturer headers, which is why the waiting above works in practice. But: any
\emph{own} variable that an interrupt changes (Chapter 22) \emph{you} must make
\texttt{volatile} yourself --- otherwise exactly the same trap lurks.
\end{hinweis}

That is one of the most frequent and most confusing bugs of embedded programming: a
program runs flawlessly without optimization and fails as soon as you switch
optimization on --- because somewhere a `volatile` is missing. Whoever knows the
pattern once recognizes it again.

```c
volatile uint8_t taste_gedrueckt = 0;   /* set by an interrupt */
```

## The preprocessor: text work before the compiler

Before the compiler understands even a single line of C, the *preprocessor* runs
over the text and processes all lines that begin with `#`. It does not compute, it
understands no types --- it only shoves text. But this plain mechanism is powerful.

**`#define` --- names for values.** Instead of scattering magic numbers through the
code, you give them a name:

```c
#define LED_BIT   0
#define F_CPU     4000000UL
```

Everywhere that `LED_BIT` stands, the preprocessor inserts `0` --- before the
compiler. The gain is readability and maintainability: if the LED leg changes, you
change one line.

**Macros --- names for small pieces of text.** A `#define` can also have
parameters:

```c
#define SET_BIT(reg, n)   ((reg) |= (1 << (n)))
SET_BIT(LATB, 0);          /* becomes: ((LATB) |= (1 << (0))); */
```

This is exactly how the `HAL_PIN_*` macros are built. Note the many parentheses ---
they are no ornament, but self-defense: because the preprocessor inserts text
blindly, the parentheses protect against nasty surprises when someone writes
`SET_BIT(reg, a+1)`.

**`#if` / `#ifdef` --- setting the switches.** The preprocessor can fade whole
blocks of code in or out, depending on what is defined:

```c
#if defined(PICKY_FAMILY_PIC32)
    /* 32-bit path: TRISx/LATx as 32-bit registers */
#elif defined(PICKY_FAMILY_DSPIC)
    /* 16-bit path */
#else
    /* 8-bit path */
#endif
```

This is the backbone of the portable HAL. At build time, Picky dictates through
`-DPICKY_FAMILY_...` which family applies (Chapter 6), and the preprocessor selects
exactly the matching branch --- the rest disappears before the compiler sees it.
Thus *one* source file carries within it the code for three worlds, without any two
of them ever being translated at once.

\begin{hinweis}[The preprocessor does not compute --- it replaces]
The most frequent macro trap: \texttt{\#define HALF 1/2} is not 0.5, but the
\emph{text} "1/2", which is doggedly inserted --- with all the precedence surprises.
And \texttt{\#define QUAD(x) x*x} turns \texttt{QUAD(1+1)} into the text piece
\texttt{1+1*1+1} = 3, not 4. Therefore: always parenthesize macro arguments and the
whole thing, or --- often better --- take a real \texttt{static inline} function,
which the compiler understands instead of merely replacing.
\end{hinweis}

\begin{werkstatt}[Reproducing the optimization trap]
An instructive experiment, if you have a toolchain to hand:

\begin{enumerate}
  \item Write a global variable \texttt{uint8\_t flag = 0;} (without
        \texttt{volatile}) and a loop \texttt{while (flag == 0) \{ \}}.
  \item Build without optimization (\texttt{-O0}) and with it (\texttt{-O1} or
        higher). Look at the disassembly of the loop --- is \texttt{flag} read only
        once at \texttt{-O1}?
  \item Put \texttt{volatile} in front of it and compare again.
\end{enumerate}

This experiment --- the same program, once optimized dead, once alive with
\texttt{volatile} --- has already opened the eyes of many a developer. Better you
experience it in the lab than at night in the field.
\end{werkstatt}

With `volatile` and the preprocessor we have the last of the language means
together that distinguish firmware from ordinary C. One last chapter of the third
part remains --- one that deepens a peculiarity we have already met several times
and that shapes the thinking about memory on the small PICs: the separation of
program and data, the Harvard architecture.
