# 89b Watching the Signal: Oscilloscope and Logic Analyzer

\epigraph{“The debugger shows what the software thinks. The oscilloscope shows what really happens.”}{--- Mammut}

Firmware steers the physical world, and sooner or later the physical world departs from what the
code assumes. Then no `printf` helps any more --- then you must watch the signal itself. Two
tools do that: the *oscilloscope* shows the voltage over time, the *logic analyzer* shows
many digital lines at once. This chapter tells you when to use which, and how to find
firmware bugs with them that are invisible in the code.

## Oscilloscope: the shape of the voltage

An oscilloscope draws the *analog* voltage at a point over time --- it shows the
*shape* of a signal: edges, overshoot, noise, levels. For firmware developers it is the
tool to see things that lie between the bits:

- Is the supply voltage clean at power-up, or does it collapse?
- Do a signal's edges have the expected steepness, or are they “rounded off” (too much
  capacitance, too weak a driver)?
- Does a button really bounce, and for how long?
- Does a PWM signal hit the expected duty cycle?

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(6,0) node[right]{$t$};
  \draw[pickyGray,->] (0,-0.2)--(0,1.6) node[above]{$U$};
  % ideal digital edge (dashed)
  \draw[pickyGray, dashed] (1,0)--(1,1.2)--(3,1.2);
  \node[pickyGray, font=\scriptsize] at (2,1.45) {ideal};
  % real: slow rise + overshoot
  \draw[pickyAccentD, thick] (1,0) .. controls (1.5,0.2) and (1.6,1.5) .. (2.0,1.35)
        .. controls (2.3,1.25) and (2.6,1.2) .. (3,1.2);
  \node[pickyAccentD, font=\scriptsize] at (2.1,0.3) {real: rise + overshoot};
\end{tikzpicture}
\caption{The oscilloscope shows what no debugger sees: the ideal edge (dashed) against the real one with finite rise time and overshoot.}
\end{figure}

\begin{hinweis}[The trigger is half the battle]
The most important ability of an oscilloscope is the \emph{trigger}: it tells the instrument \emph{when}
to hold a picture still --- say “on the rising edge at channel 1” or “when the level
falls below 3\,V”. Without a clean trigger the picture “runs” and you see mush. With the right
trigger you catch exactly that rare event --- the one voltage dip, the one
faulty pulse. Learn the trigger of your instrument before you learn everything else.
\end{hinweis}

## Logic analyzer: many bits at once, with meaning

Where the oscilloscope shows the *shape* of one or two lines, the *logic analyzer* shows the
*logic level* (0/1) of many lines at the same time --- and, here is the trick, it can *decode
protocols*. Hang it on SDA and SCL, and it shows not just the edges but straightaway the
decoded I²C bytes with address, ACK, and data. For bus faults (Chapters 56--61) that is
invaluable: you see *at once* whether the wrong slave answers, whether an ACK is missing, whether the SPI mode
does not fit.

\begin{werkstatt}[Which tool for which question?]
\textbf{Is it about the \emph{shape} or the \emph{level}?} Voltage dip, noise, edge steepness,
analog sensor values → \textbf{oscilloscope}. \\
\textbf{Is it about the \emph{content} of a digital bus?} Which bytes run over I²C/SPI/UART,
is the timing right, does the correct participant answer → \textbf{logic analyzer} with
protocol decoder.\\
Rule of thumb: analog things and single edges → scope. Digital buses and protocols → logic analyzer. For
firmware work a cheap USB logic analyzer is often the most-used tool of all.
\end{werkstatt}

\begin{aufgabe}[Match the fault to the tool]
Which tool do you reach for with which symptom, and why? (a) An I²C sensor delivers sporadic
rubbish; you suspect a second participant is interfering. (b) The PIC sometimes does not start
cleanly; you suspect a dip in the supply voltage when a motor switches on.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Logic analyzer} with I²C decoder. The question is a \emph{content} and \emph{timing} question
on a digital bus: which addresses, which ACKs, who sends when? The analyzer shows the
decoded bytes and makes it instantly visible whether a second participant with the same address
answers, whether an ACK is missing, or whether two masters collide. An oscilloscope would show here
only edge salad that you would have to decode laboriously by hand. \textbf{(b) Oscilloscope.} That is an
\emph{analog shape} question: does the voltage dip, and how deep/how long? Only the scope shows the
course of the supply voltage over time --- with a trigger “when $U$ falls below 3\,V”
you catch the rare dip at motor start-up and measure its depth and duration. From that follows
the remedy (larger buffer capacitor, separate supply, adjust the brownout limit ---
Chapter 82). The lesson: \emph{level/content digital} → logic analyzer; \emph{shape/voltage analog} →
oscilloscope. The right tool halves the search time.
\end{loesung}

Tools show the fault. That you do not drag a once-found bug back in, and that every change
stays traceable, is secured by another tool --- version control, of which the next chapter speaks.
