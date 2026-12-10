# 46 Stories from Debugging

\epigraph{“A bug is no disgrace. A bug is a question the chip asks you --- and to which it already knows the answer.”}{--- Mammut}

We are at the end of the journey. You can measure, control, display, record, check, and
clean up. There remains the one skill no chapter alone teaches, and which yet decides
between success and despair: *debugging*. It is half method and half attitude. This final
chapter tells four small stories --- each a real, classic PIC error --- and distills from
them a method that holds for any bug.

## The method: from symptom to cause

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (s) {1. Observe\\{\scriptsize what exactly?}};
  \node[box, right=8mm of s] (h) {2. Suspect\\{\scriptsize a hypothesis}};
  \node[box, right=8mm of h] (t) {3. Check\\{\scriptsize an experiment}};
  \node[box, below=8mm of h] (f) {4. Narrow down\\{\scriptsize halve it}};
  \draw[arr] (s) -- (h);
  \draw[arr] (h) -- (t);
  \draw[arr] (t.south) -- ++(0,-3mm) -| (f.east);
  \draw[arr] (f.west) -| (s.south);
\end{tikzpicture}
\caption{Debugging is a loop: observe, form a hypothesis, check it with an experiment,
halve the problem --- and from the top again, until the cause is fixed.}
\end{figure}

The heart of the method is to *halve*: split the problem into two halves and find out in
which one the error sits. In this way even a huge program shrinks in a few steps down to
the one faulty line. And the iron rule to go with it: **always change only one thing and
observe.** Whoever changes three things at once and it works does not know which it was.

## Story 1: The LED that did not blink

*Symptom:* the first blink program ran, but the LED stayed dark --- or shone rigidly.
*Hypothesis after thinking it over:* maybe the clock is wrong. *Check:* in the simulator
the delay was a thousandfold too long. *Cause:* `F_CPU` was set to 4 MHz, but the chip ran
with the internal 31 kHz oscillator --- because the *configuration bits* chose the wrong
oscillator (Chapter 28).

```c
/* The delay macros compute with F_CPU. If the real clock does not match */
/* F_CPU, EVERY time in the program is wrong -- often by a factor of 100. */
#pragma config FOSC = INTOSC    /* internal oscillator -- but which divider? */
```

The lesson: with *every* timing problem one checks the clock first. The oscillator and its
configuration bits are the silent cause behind countless "it runs too slow / too fast /
not at all" riddles. A program can be perfect --- if the chip runs at the wrong clock,
everything is off.

## Story 2: The variable that did not change

*Symptom:* a counter variable that was increased in an interrupt routine seemed to stay
zero forever in the main loop. *Hypothesis:* the interrupt is not firing. *Check:* in the
simulator it was firing very well indeed --- and the variable *rose*. But the main loop
did not see it. *Cause:* the variable was not `volatile` (Chapter 17). The compiler had
loaded its value into a register and never read it from memory again.

```c
/* Wrong: the compiler may assume that zaehler does not change */
uint8_t zaehler = 0;
/* Right: volatile forces a real memory read on every access */
volatile uint8_t zaehler = 0;
```

The lesson: every variable shared between ISR and main program needs `volatile`. This
error is especially treacherous because it often disappears *without* optimization and
returns *with* optimization --- which is why "but it ran for me" is a dangerous sentence in
the embedded world.

## Story 3: The value that suddenly jumped

*Symptom:* a temperature display showed correct values --- until at about 65 °C it jumped
to absurd numbers. *Hypothesis:* an overflow. *Check:* the calculation `adc * 5000`
exceeded the `uint16_t` range for large `adc`. *Cause:* the missing 32-bit cast
(Chapter 11).

```c
uint16_t mv = adc * 5000 / 1023;              /* adc*5000 overflows! */
uint16_t mv = (uint16_t)((uint32_t)adc * 5000 / 1023);  /* rescued */
```

The lesson: when a value "tips over" above a certain size, a number overflow is almost
always in play. The jump happens exactly where the intermediate result breaks the type
limit --- a fingerprint by which one recognizes the overflow at once.

## Story 4: The input that was haunted

*Symptom:* a button sometimes triggered on its own, without anyone pressing it.
*Hypothesis:* interference on the line. *Check:* the leg was configured as an input, but
nothing pulled it to a fixed level. *Cause:* an *open input* (Chapter 19) --- a leg pulled
neither to high nor to low catches every disturbance like an antenna and "reads" chance.

```c
HAL_PIN_INPUT(B, 0);        /* input -- but floating! */
HAL_PIN_PULLUP(B, 0);       /* internal pull-up: defined rest level */
```

The lesson: an input always needs a defined rest level --- an internal or external pull
resistor. A floating input is not an "off" but a die roll. This error often disguises
itself as a "sporadic disturbance" and costs hours, because it cannot be reproduced
reliably --- until one finds the one missing line.

\begin{hinweis}[The chip never lies]
All four stories share one moral: the chip did exactly what it had been told --- only not
what one \emph{meant}. Hardware is mercilessly logical. That is why every debugging ends
with a question to oneself, not to the chip: "What did I actually tell it?" Whoever asks
this way --- and looks with simulator, meter, and the halving method, instead of guessing
--- finds every bug. It is only a question of time and patience.
\end{hinweis}

\begin{werkstatt}[Exercise: plan a debugging]
A device sends over UART nothing but garbled character gibberish instead of readable text.
The code is compiled and flashed correctly. Plan the debugging: which hypotheses do you
form, in what order do you check them, and with what experiment?
\end{werkstatt}

\begin{loesung}
\textbf{Garbled gibberish with correct code almost always points to a wrong baud rate}
--- and that hangs on the clock. An orderly plan, from the most probable to the least
probable cause:

\begin{enumerate}
  \item \textbf{Hypothesis baud rate/clock (most probable).} Readable text that turns into
        garbled but \emph{regular} characters is the classic sign of a baud-rate mismatch.
        \emph{Experiment:} try various baud rates in the terminal --- if it becomes
        readable at one, it was the rate. Then check whether \texttt{F\_CPU} matches the
        real clock (Story 1!), because the UART computes its divider from \texttt{F\_CPU}
        (Chapter 23).
  \item \textbf{Hypothesis frame format.} Do the data bits, parity, stop bits match on both
        sides? \emph{Experiment:} check the terminal for 8N1, look at the UART init in the
        code.
  \item \textbf{Hypothesis wiring/level.} TX/RX swapped, or level inverted? \emph{Experiment:}
        send a single, known character (say \texttt{'U'} = 0x55, a clean bit pattern
        01010101) and measure the bit times at the pin with the meter.
\end{enumerate}

\textbf{The core of the method.} One begins with the \emph{most probable} cause, checks
with \emph{one} experiment, and changes \emph{one} thing at a time. "Garbled but regular"
points to the baud rate; "nothing at all" points rather to wiring. The symptom itself
already narrows things down --- one need only look at it closely enough. And almost always
the trail leads, as in Story 1, in the end to the clock. That is why the oscillator stands
at the very top of every list of suspects.
\end{loesung}

With that the circle closes. You began with the story of a language (Chapter 2) and end
with the art of coaxing a silent chip to give up its secrets. Between these points lies
everything that makes a firmware developer: the understanding of the machine, the mastery
of the language, the care of the craft, and the patience of the seeker. Mammut has, as
well as he could, accompanied you this far. The rest of the way --- and it is long and
beautiful --- you now go yourself. The chips are waiting.
