# 22 Interrupts: When the Machine Listens Up

\epigraph{“An interrupt is the knock at the door you cannot fail to hear.”}{--- Mammut}

Timers let time run on the side, but the main loop still has to query them.
Sometimes that is not good enough: an event must be handled *immediately*, no matter
what the processor is doing just then. For such cases there is the most powerful and
at the same time the most delicate tool of embedded programming --- the *interrupt*.
It interrupts the normal course, handles an urgent matter, and returns as if nothing
had happened.

## The principle of the interruption

Picture yourself reading a book (the main loop), and the doorbell rings (an event in
the hardware). You note the line, get up, open the door, deal with the matter, and
sit back down at exactly the noted line. No one has to keep looking at the door ---
the bell announces itself.

Exactly that is what an interrupt does. When an event triggers it --- a timer
overflows, a byte arrives over UART, a leg changes level --- then the CPU interrupts
its current work, notes where it was, jumps to a special function (the *interrupt
service routine*, ISR for short), executes it, and afterward returns exactly to the
interrupted spot.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily, node distance=6mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=8mm, align=center},
  isr/.style={box, fill=pickyAccent!14},
  arr/.style={-{Stealth[length=2.4mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (m1) {Main loop \dots};
  \node[isr, right=24mm of m1] (isr) {ISR};
  \node[box, below=10mm of m1] (m2) {\dots\ main loop};
  \draw[arr] (m1.east) -- node[above,font=\scriptsize\itshape,text=pickyGray]{Event!} (isr.west);
  \draw[arr] (isr.south) |- node[right,pos=0.25,font=\scriptsize\itshape,text=pickyGray]{return} (m2.east);
  \draw[arr] (m1) -- (m2);
\end{tikzpicture}
\caption{The interrupt: event interrupts the main loop, ISR runs, then it continues.}
\end{figure}

## Enabling interrupts

Interrupts are switched off after reset --- you have to enable them deliberately.
The HAL offers for this the global switch:

```c
hal_interrupt_global_enable();    /* allow interrupts */
hal_interrupt_global_disable();   /* block interrupts  */
```

In addition you must enable the *individual* source (such as the timer overflow) ---
that happens in its peripheral registers. And you write the ISR itself, a function
that the compiler binds to the right vector address (Chapter 9). The exact spelling
differs between the families; the Picky HAL and the configurator take the
family-specific ceremony largely off your hands.

## The golden rule: ISRs are short

An ISR stops the whole rest of the world. As long as it runs, the main loop rests,
and other interrupts must wait. Therefore an iron rule holds: *an ISR is as short as
at all possible.* It handles the very most necessary --- set a flag, put a byte in a
buffer --- and leaves the actual work to the main loop.

```c
volatile uint8_t tick = 0;      /* set by the ISR, read by main */

/* ISR (in essence) — called on timer overflow: */
void timer_isr(void)
{
    tick = 1;                   /* only set a flag, nothing else */
}

int main(void)
{
    /* ... set up timer + interrupt, enable globally ... */
    for (;;) {
        if (tick) {             /* the ISR has ticked */
            tick = 0;
            HAL_PIN_TOGGLE(LED);/* the actual work: in the main loop */
        }
    }
}
```

Note the `volatile` in front of `tick` --- here it is *vital*. `tick` is changed by
the ISR, which the compiler does not see in the normal program flow. Without
`volatile` it would be allowed to assume that `tick` never changes in the loop, and
would never enter the `if (tick)` --- exactly the trap from Chapter 17. Every
variable that mediates between ISR and main program *must* be `volatile`.

\begin{hinweis}[Shared data: the race trap]
If ISR and main loop access the same \emph{multi-byte} variable (such as a 16-bit
counter on an 8-bit PIC), the ISR can burst right into the middle, while the main
program has read only the one half --- and delivers a patched-together nonsense.
This is called a \emph{race condition}. Remedy: protect the access briefly by
blocking interrupts for the few lines
(\texttt{hal\_interrupt\_global\_disable()} \dots\ \texttt{...\_enable()}) --- form a
\emph{critical section}. Sparingly, but in the right places.
\end{hinweis}

\begin{werkstatt}[Exercise: Button interrupt instead of polling]
In Chapter 19 we \emph{polled} a button in the main loop. Now a button press is to
be reported at once by interrupt. Consider:

\begin{enumerate}
  \item Which variable mediates between ISR and main loop --- and which qualifier is
        mandatory?
  \item What belongs in the ISR, what in the main loop?
  \item Why is it \emph{no} good idea to toggle the LED directly in the ISR and even
        debounce there?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. The bridge.} A flag, mandatorily \texttt{volatile}:

\begin{verbatim}
volatile uint8_t taste_ereignis = 0;
\end{verbatim}

\textbf{2. Division.} The ISR does only the minimum --- note that a press happened:

\begin{verbatim}
void pin_isr(void)       /* on level change at the button */
{
    taste_ereignis = 1;  /* set flag, clear the source's interrupt flag */
}
\end{verbatim}

The main loop handles the actual work:

\begin{verbatim}
for (;;) {
    if (taste_ereignis) {
        taste_ereignis = 0;
        HAL_PIN_TOGGLE(LED);   /* reaction in the main program */
    }
}
\end{verbatim}

\textbf{3. Why not everything in the ISR?} First the golden rule: an ISR must be
short --- if you toggle the LED there and \emph{wait} for debouncing, you block all
other interrupts along with it. Second, the button bounces, and debouncing means
\emph{letting time pass} --- that belongs never in an ISR, but, solved with a timer,
in the main loop (Chapter 35). The ISR reports only the raw event; the
interpretation (was that a real press?) happens at leisure outside. This division of
labor --- \emph{ISR reports, main loop decides} --- is the heart of clean,
interrupt-driven firmware.
\end{loesung}

With interrupts we have the last general tool of time mastery in hand --- almost. So
far we acted as if only one event ever came at a time. But what when an *urgent*
event arrives while the ISR of an *unimportant* one is still running? Who may
interrupt whom? To this question --- the priorities and the nesting --- the next
chapter is devoted, before we pass over to the concrete peripherals.
