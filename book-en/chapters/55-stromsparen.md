# 55 Power Saving: Sleeping, Waking, Housekeeping

\epigraph{“The most frugal instruction is the one the machine never executes in the first place.”}{--- Mammut}

A device on mains power may be wasteful; a device on a battery never may.
Between "lasts three days" and "lasts three years" often lies only the firmware
--- more precisely: how cleverly it puts the processor to sleep when there is
nothing to do. Chapter 28 touched on reset and watchdog; this chapter is devoted
entirely to power: the sleep states, the waking, and the small decisions that
together decide the lifetime.

## Where the power goes

A running microcontroller consumes power from three sources: the *active* core
(every clock cycle costs), the *switched-on peripherals* (an ADC, a UART, a
timer draw even when idle), and the *leakage currents* of the silicon (tiny, but
always there). Power saving means throttling each of these sources as far as the
task allows.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \draw[->, pickyGray] (0,0) -- (8.6,0) node[right]{\scriptsize time};
  \draw[->, pickyGray] (0,0) -- (0,2.4) node[above]{\scriptsize current};
  % aktiv-Spitzen und Schlaftäler
  \draw[pickyAccentD, line width=1pt]
    (0,0.2) -- (0.5,0.2) -- (0.5,2.0) -- (1.2,2.0) -- (1.2,0.2) --
    (3.6,0.2) -- (3.6,2.0) -- (4.3,2.0) -- (4.3,0.2) --
    (6.7,0.2) -- (6.7,2.0) -- (7.4,2.0) -- (7.4,0.2) -- (8.4,0.2);
  \node[pickyAccentD, font=\scriptsize] at (0.85,2.3) {active};
  \node[pickyGray, font=\scriptsize] at (2.4,0.5) {sleep};
  \draw[decorate, decoration={brace, amplitude=3pt}, pickyGray] (1.3,0.0) -- (3.5,0.0);
\end{tikzpicture}
\caption{The ideal: short active peaks, long sleep valleys. The average --- and thus the battery --- is set by the valley, not the peak.}
\end{figure}

The lesson of this picture: it is not the height of the active peak that decides
the battery, but how much time the device spends in the valley. A processor that
works 1\,\% of the time and sleeps 99\,\% keeps the average consumption close to
the sleep current.

## The sleep states

Almost every PIC knows several rest states, roughly in two families:

- **Idle** --- the core halts, the peripherals keep running. A timer or UART can
  keep counting and wake the core again. Moderate saving, fast wake-up.
- **Sleep / deep sleep** --- even the clock mostly stands still. Only a few
  sources (an external pin, the watchdog, sometimes a separately clocked timer)
  can wake it. Greatest saving, but the waking costs some time until the
  oscillator runs stable again.

The HAL encapsulates the transition behind a plain idea: "sleep until something
happens." In the main loop it looks like this:

```c
for (;;) {
    ereignis_t e = ereignis_holen();
    if (e == E_KEINS) {
        mcu_schlafen();        /* halt the core -> waits for interrupt */
    } else {
        tuer_schritt(e);       /* do the work */
    }
}
```

The core lies down to sleep *as soon as nothing is pending*, and an interrupt
wakes it when there is again something to do. That is the heart of every
power-saving firmware: not "busy wait" in a waiting loop that burns clock cycles,
but *sleeping* until the event.

\begin{hinweis}[The difference makes a factor of 100]
An empty loop \texttt{while(!taste)\{\}} and an \texttt{mcu\_schlafen()}
apparently do the same --- wait for the button. In power they are worlds apart:
the empty loop keeps the core fully clocked (milliamperes), the sleep lowers it
to microamperes. A factor of a hundred or more. On a coin cell that is the
difference between weeks and years. \emph{Never wait actively when you can
sleep.}
\end{hinweis}

## Waking: who may wake?

The delicate part is the waking. When the core lies down to sleep, it must be
settled *beforehand* which source brings it back --- otherwise the device sleeps
forever. Usual alarm clocks are:

- a **level change on a pin** (interrupt-on-change) --- the button, the sensor,
  the "wake-up" wire;
- a **periodic timer** fed from a clock branch that also runs during sleep (say,
  a 32 kHz watch crystal);
- the **watchdog**, which wakes after a fixed time anyway (Chapter 28) ---
  practical for "wake up briefly every eight seconds, measure, sleep on."

\begin{hinweis}[The trap of the half-shut-down peripheral]
Before sleeping, a glance at the switched-on modules pays off. A forgotten, still
running ADC or an active UART baud-rate generation can draw more during sleep
than the whole sleeping core --- and undoes the saving. Switch off what is not
needed during sleep, and watch out for \emph{open inputs}: a pin without a
pull-up that "floats" between high and low drives the input stage into a state
that draws continuous current. Every unused pin belongs defined --- output or
pull-up.
\end{hinweis}

## Throttle the clock instead of shutting it off

Not always may the core sleep entirely --- sometimes it must compute, only
slowly. Then it helps to *throttle the clock*: a PIC running at 1\,MHz instead of
16\,MHz consumes roughly a sixteenth of the dynamic power. For a task that waits
on a slow sensor anyway, a slow clock is often the better choice than a fast one
with many sleep pauses. The art is to choose the clock to fit the load --- and
that can even change at runtime: fast when computing, slow when waiting.

\begin{aufgabe}[The energy budget of a sensor node]
A radio sensor is to last a year on a coin cell (assume 220\,mAh). It sleeps most
of the time and wakes once per minute to measure and transmit for 50\,ms. Assume:
sleep current 3\,µA, active current 12\,mA. Is the battery enough? Compute the
average current and estimate the lifetime. What dominates --- and which lever
would you turn first?
\end{aufgabe}

\begin{loesung}
Per minute: 50\,ms active, 59{.}95\,s sleep. Average active share:
$12\,\text{mA} \cdot (0{.}05 / 60) \approx 10\,\text{µA}$. Plus the sleep current
3\,µA. That makes roughly \textbf{13\,µA} on average. Lifetime:
$220\,\text{mAh} / 0{.}013\,\text{mA} \approx 17\,000$ hours $\approx 1{.}9$ years
--- so it is enough, with reserve. The consumption here is dominated by the
\emph{active} share (10 of 13\,µA), not by the sleep. The most effective lever is
therefore not an even deeper sleep, but a \emph{shorter wake time}: if the node
transmits in 20\,ms instead of 50\,ms, the active share drops to 4\,µA and the
lifetime rises markedly. The lesson: first compute, then optimize --- otherwise
you file at the wrong thing.
\end{loesung}

With that the ninth part, on the building blocks of serious firmware, closes. We
have treated order (machines), decoupling (buffers), frugal computing
(fixed-point), building (the chain), and frugal power. In the next part we turn
to what connects the outside world with the chip --- the interfaces and buses ---
and see them this time not merely used, but explained down to the signal edge.
