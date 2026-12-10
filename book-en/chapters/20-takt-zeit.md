# 20 Clock and Time: the Heartbeat of the Machine

\epigraph{“Time, for the processor, is nothing but the counting of clock ticks.”}{--- Mammut}

In the last chapter we switched legs. Now we learn *when* to switch --- and for that
we must understand how a microcontroller experiences time at all. The answer is
sobering simple and at the same time the key to all that follows: it does not
experience it at all. It only counts clock ticks. Everything that looks like time
--- waiting half a second, generating a frequency, hitting a baud rate --- is in
truth counting clock ticks.

## The oscillator sets the clock

Inside every PIC an *oscillator* swings and produces an even pulse --- millions of
times per second. This frequency is called the system clock, and we call it
`F_CPU` throughout the whole book. It can come from various sources:

- an **internal** RC oscillator (convenient, no component needed, but imprecise),
- an external **crystal** (precise, important for UART and timing),
- an external **clock** from another device.

Which source applies you set in the *config bits* (Chapter 9) --- that setting
which takes hold *before* the first instruction. A wrongly chosen oscillator is the
most frequent cause of a flawless program seemingly staying dead or running far too
fast/slow.

\begin{hinweis}[F\_CPU must be right --- everywhere]
The value \texttt{F\_CPU} is not a suggestion, but a \emph{promise}: "The chip
really runs at this frequency." Picky passes it to the code at build time as
\texttt{-DF\_CPU=...} (Chapter 6). If the promise does not agree with the config
bits --- the code says 4\,MHz, but the chip runs at 8 --- then \emph{all} times are
twice as long or short: delays, baud rates, timers. The first question with every
timing problem is therefore: does \texttt{F\_CPU} agree with reality?
\end{hinweis}

## From clock tick to instruction

Not every clock tick is an instruction. On the classic 8-bit PICs, an instruction
cycle needs *four* oscillator ticks; the instruction rate is thus `F_CPU / 4`. At a
4 MHz oscillator the chip therefore executes one million simple instructions per
second --- and one instruction takes one microsecond. This calculation is the basis
of every clock-accurate delay.

On the 16- and 32-bit families the ratio is often different (closer to one
instruction per clock tick), and there are additional dividers for the peripherals
(the *peripheral bus*, PBCLK). The Picky HAL assumes by default for the PIC32 family
that the peripheral clock equals `F_CPU`, and can be adjusted via `PICKY_PBCLK` ---
a simplification one should know.

## Waiting with the HAL

The simplest form of using time is to wait. The HAL offers two functions for it:

```c
hal_delay_ms(500);   /* wait 500 milliseconds */
hal_delay_us(10);    /* wait 10 microseconds  */
```

How does such a `hal_delay_ms` work? At its core it counts clock ticks: it spins an
empty loop as often as, at the known `F_CPU`, it needs to let the desired time
elapse. On the PIC32 the HAL uses for this the *core timer*, a counter that runs at
half the system clock. In every case it holds: the accuracy stands and falls with
`F_CPU`.

\begin{hinweis}[Busy-waiting: simple, but expensive]
\texttt{hal\_delay\_ms} is \emph{blocking} (\emph{busy-waiting}): the CPU does
nothing other than count until the time is up. For a blinking light that is fine.
For a device that is also supposed to react to buttons, UART, and sensors on the
side, it is poison --- every second of waiting is a second of deafness. The
solution is \emph{timers}, which count in the background while the main loop keeps
spinning. Exactly there the next chapter leads.
\end{hinweis}

\begin{werkstatt}[Exercise: An LED at a precise frequency]
An LED is to blink at exactly 2 Hz (twice per second on/off, so 4 state changes per
second). Answer:

\begin{enumerate}
  \item How long does one state (on or off) last, and what
        \texttt{hal\_delay\_ms} value does that give?
  \item Let the chip run on the internal oscillator, whose real frequency is off by
        5\,\%. How far does the blink frequency deviate --- and what follows from
        that for applications that need it precise (such as UART)?
  \item Write the main loop.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Duration.} 2 Hz means: one full period (on + off) lasts
$1/2\,\text{Hz} = 0{.}5\,\text{s} = 500\,\text{ms}$. Of that half on, half off ---
so 250 ms each:

\begin{verbatim}
for (;;) {
    HAL_PIN_TOGGLE(LED);
    hal_delay_ms(250);     /* 4 toggles/s = 2 Hz blink frequency */
}
\end{verbatim}

Each \texttt{TOGGLE} reverses the state; toggling four times per second gives two
full on-off cycles, so 2 Hz.

\textbf{2. The 5-\% error.} If the oscillator runs 5\,\% too fast, the counted time
elapses correspondingly shorter: the 250 ms pause really lasts only about 238 ms,
the blink frequency rises to about 2.1 Hz. For a blinking light completely
irrelevant --- the eye does not notice it. \emph{For UART, however, it is fatal:}
there, sender and receiver must share the bit duration to within a few percent,
else the transmission falls apart into garbage. That is why reliable serial
communication demands a \emph{crystal} instead of the internal RC oscillator. This
distinction --- "rough time does it internally, precise time needs a crystal" --- is
one of the most important rules of thumb in practice.
\end{loesung}

We can now wait --- but waiting cripples. The next step is to let time run *on the
side*, while the main loop does its work. For that there are counting works of
their own in the hardware: the timers. They are the subject of the next chapter and
the key to firmware that does several things seemingly at once.
