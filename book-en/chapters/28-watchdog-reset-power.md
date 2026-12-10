# 28 Watchdog, Reset, and Power Saving

\epigraph{“A good device recovers from its own faults before anyone notices them.”}{--- Mammut}

We have now mastered the communication peripherals. Three topics remain from the
borderland between hardware and firmware that separate a toy from a device to be
taken seriously: how a chip frees itself from a crash (the *watchdog*), how and
why it restarts (*reset*), and how it manages its power (*power saving*). They are
unspectacular --- and precisely for that reason often the difference between a
device that runs for years and one that occasionally hangs.

## The watchdog: the guard you must feed

Firmware can hang --- an endless loop in the wrong place, a hardware block that
does not answer, a rare fault that strikes only every few weeks. On a device with
no operator there is then nobody to press the reset button. The *watchdog timer*
(WDT) is the answer: an independent counter that runs steadily upward and *resets*
the chip whenever it overflows.

The trick: the firmware must *reset* the watchdog regularly ("feed" it) as long as
it is healthy. If it hangs, the feeding stops, the watchdog overflows, and the
chip restarts --- and runs again.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (9,0) node[right]{time};
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (0,2.6) node[above]{WDT counter};
  \draw[pickyGray, dashed] (0,2.2) -- (9,2.2) node[right, pickyAccentD]{overflow = reset};
  % Sawtooth: feeding resets it
  \draw[pickyAccent, line width=1pt]
    (0,0) -- (1.6,1.8) -- (1.6,0) -- (3.2,1.8) -- (3.2,0) -- (4.8,1.8) -- (4.8,0)
    -- (6.6,2.2);
  \foreach \x in {1.6,3.2,4.8} \node[pickyAccentD, font=\scriptsize] at (\x,-0.3) {feed};
  \node[pickyAccentD, font=\scriptsize, anchor=west] at (6.0,2.35) {hung $\to$ reset};
\end{tikzpicture}
\caption{The watchdog: every "feed" resets the counter. If it stops (the device
hangs), the counter overflows and forces a restart.}
\end{figure}

The reset is a single machine instruction that the compilers offer as an
*intrinsic* --- `CLRWDT()` in SDCC, `ClrWdt()` in the XC compilers (the Picky HAL
does not currently wrap the watchdog, so you call the intrinsic directly):

```c
for (;;) {
    aufgabe();     /* the actual work */
    CLRWDT();      /* "I am still alive" — reset the watchdog counter (SDCC) */
}
```

\begin{hinweis}[Do not feed blindly]
The watchdog helps only if you feed it \emph{in the right place}. If you reset it
from within a timer ISR, it keeps going even when the main loop has long since
hung --- the guard is then blind. Feed the watchdog where you \emph{prove} that
the actual work is making progress: in the healthy main loop, not off to the side.
And choose the overflow time generously enough that the longest normal work step
does not exceed it --- otherwise the device restarts for no reason in the middle of
operation.
\end{hinweis}

## Reset: where a restart comes from

A PIC restarts for several reasons, and it is worth knowing them --- for at startup
you can *ask* why you started, and react accordingly:

- **Power-on reset (POR)** --- the supply was just switched on.
- **Brown-out reset (BOR)** --- the voltage briefly dropped below a threshold and
  rose again; the chip restarts cleanly as a precaution.
- **Watchdog reset (WDT)** --- the guard we just discussed has struck.
- **External reset (MCLR)** --- someone pulled the reset leg.

At startup, *reset flags* stand in a status register that reveal which case
applied. A robust device evaluates them: if it was a watchdog reset, you might log
it ("something is hanging here"); if it was a brown-out, the supply is perhaps too
weak.

\begin{hinweis}[The brown-out is treacherous]
A briefly collapsing supply --- say when a motor starts up --- can bring a
microcontroller into an undefined state without shutting it off entirely:
registers half written, program at a garbled place. The \emph{brown-out reset}
detects the voltage dip and forces a clean restart instead of letting the chip run
on half-dead. In devices with motors, relays, or radio, BOR is almost always a
good idea --- switched on via the config bits (Chapter 9).
\end{hinweis}

## Power saving: the processor's sleep

Many embedded devices run on battery and are meant to last months. Then every
microampere counts. The most important lever is *sleep mode*: the processor halts,
the clock stands still, power consumption falls to a tiny fraction --- until an
event (an interrupt, the watchdog) wakes it.

The typical pattern of a frugal device: wake up, do the work quickly, go back to
sleep. Instead of polling incessantly in the main loop and burning power doing so,
the chip sleeps most of the time and is woken only when there is truly something to
do.

\begin{werkstatt}[Exercise: A frugal measurement node]
Design --- as a sequence in words, not as finished code --- the main loop of a
battery-powered sensor that measures once every 10 seconds and sends the value, but
draws as little power as possible in between. Which tools from this and the last
few chapters do you bring to bear?
\end{werkstatt}

\begin{loesung}
\textbf{Sequence:}
\begin{enumerate}
  \item \textbf{Wake up} through a wake event --- ideally a watchdog or timer
        interrupt that fires every 10 seconds.
  \item \textbf{Measure}: switch on the ADC, read the channel (Chapter 24), switch
        the ADC off again.
  \item \textbf{Send}: ship the value out over UART (Chapter 23) or radio.
  \item \textbf{Feed the watchdog} to attest that all ran smoothly.
  \item \textbf{Go to sleep} --- the chip halts until the next wake event comes.
\end{enumerate}

\textbf{Rationale.} The key is that the processor \emph{sleeps} through the 10
seconds instead of counting them off while awake. In a \texttt{hal\_delay\_ms(10000)}
the core would run on at full tilt and consume a hundred or a thousand times as
much. You switch peripherals on only for the brief moment of the measurement --- an
ADC that runs continuously costs power needlessly. The watchdog protects in
addition: if the node hangs while measuring or sending, the reset brings it back,
rather than leaving it standing mute and drained in the field. Thus a frugal
measurement node joins almost all the topics of this part --- timer, ADC, UART,
watchdog, and sleep --- into a coherent whole.
\end{loesung}

A device that heals itself and manages its power is almost complete. One last thing
is missing: the ability to *remember* something permanently --- a calibration, a
counter value, a setting --- that survives even a power failure. How a PIC writes
data into its non-volatile memory is shown by the last chapter of this part.
