# 22a Priorities and Nesting: Who May Interrupt Whom

\epigraph{“Not every event is equally important. A program that pretends so treats the fire alarm like the mail carrier.”}{--- Mammut}

The previous chapter treated interrupts as if only one ever came at a time. In
reality they jostle: while the ISR of a sluggish event is still running --- say, a
button press --- a time-critical one arrives, such as the overcurrent alarm of a
power stage. May the alarm wait until the button ISR is finished? Often not. For
such cases most PICs know *priorities* and *nesting*.

## Two levels: high and low

On the PIC18 each interrupt can be assigned to one of two levels: *high* or *low*
priority. A high-priority source may interrupt a running low-priority ISR --- not
the other way around. Thus the urgent gets its turn at once, the unimportant waits.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[->, pickyGray, thick] (0,0) -- (10.5,0) node[right]{$t$};
  % main
  \draw[pickyGray, very thick] (0,0.2) -- (1.5,0.2);
  \node[below, font=\scriptsize] at (0.75,0.2) {Main};
  % low prio ISR starts
  \draw[pickyGray, thin] (1.5,0) -- (1.5,0.6);
  \draw[pickyAccentD, very thick] (1.5,0.6) -- (3.0,0.6);
  \node[above, font=\scriptsize] at (2.2,0.6) {ISR low};
  % high prio preempts
  \draw[pickyGray, thin] (3.0,0) -- (3.0,1.1);
  \draw[red!70!black, very thick] (3.0,1.1) -- (4.6,1.1);
  \node[above, font=\scriptsize, red!70!black] at (3.8,1.1) {ISR high (urgent!)};
  \draw[pickyGray, thin] (4.6,0) -- (4.6,1.1);
  % resume low
  \draw[pickyAccentD, very thick] (4.6,0.6) -- (6.0,0.6);
  \node[above, font=\scriptsize] at (5.3,0.6) {low continues};
  \draw[pickyGray, thin] (6.0,0) -- (6.0,0.6);
  % back to main
  \draw[pickyGray, very thick] (6.0,0.2) -- (9.5,0.2);
  \node[below, font=\scriptsize] at (7.7,0.2) {Main};
\end{tikzpicture}
\caption{Nesting: the low-priority ISR is interrupted by the high-priority one and only afterward carried to its end. The main loop gets its turn back last.}
\end{figure}

```c
/* PIC18: switch on two-level priority and assign */
RCONbits.IPEN = 1;            /* activate priority system             */
INTCONbits.GIEH = 1;          /* high level globally enabled          */
INTCONbits.GIEL = 1;          /* low level globally enabled           */

IPR1bits.TMR2IP = 0;          /* Timer2 -> LOW priority (sluggish)       */
INTCON2bits.INT0IP = 1;       /* external alarm INT0 -> HIGH priority */
```

On the dsPIC/PIC24 it goes finer: there each source has a priority number (IPL)
from 0 to 7, and an interrupt only starts up when its number is *higher* than that
of the level the CPU is currently processing. The principle stays the same --- only
the gradation is richer.

\begin{hinweis}[Nesting is powerful and dangerous]
As soon as one ISR can be interrupted by another, shared data counts as doubly
critical: the critical section from Chapter 52a must now also hold \emph{between two
ISRs}, not only between ISR and main loop. Second trap: the stack (Chapter 14a) now
carries, in the worst case, \emph{several} ISR contexts on top of each other --- the
high-priority one lies on the low-priority one. Whoever measures the stack tightly
risks an overflow at exactly the least favorable moment. The rule stays: use
priorities \emph{sparingly} --- most firmware gets by with a single level. High
priority is deserved only by what really cannot wait a millisecond.
\end{hinweis}

\begin{aufgabe}[Two alarms, one CPU]
A motor controller has two interrupt sources: a 1-ms timer that computes the PWM
control (takes up to 300\,$\mu$s), and an overcurrent comparator that must switch
off the power stage within a few microseconds. \textbf{(a)} Which source gets high,
which low priority --- and what happens without priorities when the overcurrent
occurs in the middle of the control computation? \textbf{(b)} What new danger
arises from the nesting, and how does one meet it?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} The overcurrent comparator gets \emph{high} priority, the control
computation \emph{low}. Reasoning: the overcurrent brooks no delay --- if it waits
out the up-to-300\,$\mu$s of the control ISR, the power stage is possibly already
destroyed. Without a priority system (only one level) an interrupt \emph{cannot}
interrupt a running one: the overcurrent interrupt would stay pending until the
control ISR is finished --- the decisive microseconds elapse unused. With high
priority, by contrast, the comparator interrupts the control computation at once,
switches off, and afterward returns to the control. \textbf{(b)} New danger: if
both ISRs share data (such as a status flag or the current setpoint), the
high-priority one can strike in the middle of a multi-step access of the
low-priority one --- the same torn state as in Chapter 52a, now however
\emph{between two ISRs}. Remedy: briefly lock the shared access in the low-priority
ISR too against the high level (or design it so that each ISR writes only \emph{one}
word-wide variable). Additionally measure the stack more generously, because now
two ISR contexts can lie on top of each other. \textbf{The lesson:} priorities
solve a real problem --- but every nesting you introduce enlarges at the same time
the surface for data races and stack overflows. Therefore: only where needed.
\end{loesung}

Priorities bring order into the jostling of events. With that the tool of time
mastery is complete --- and we can turn to the concrete communication peripherals
that build on exactly these mechanisms. The beginning is made by the most classic
and most instructive of all: the serial interface, the UART --- with it the chip
gives forth, for the first time, readable words.
