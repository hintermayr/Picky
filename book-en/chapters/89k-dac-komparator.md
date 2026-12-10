# 89k Analog Output: DAC and Comparator

\epigraph{“The ADC brings the world into the chip. The DAC and the comparator bring the chip back into the world.”}{--- Mammut}

The book has shown at length how the microcontroller *reads in* analog values (ADC,
Chapter 24, 80). The reverse path occurs more rarely and is therefore less well known: *outputting* an
analog value (DAC) and *comparing* two analog voltages (comparator). Both are
small, often overlooked peripherals that solve many a problem elegantly. This chapter introduces them
and sets them apart from the familiar tools.

## The DAC: a true analog voltage

A *digital-to-analog converter* (DAC) does the opposite of the ADC: from a digital value it produces
a *true, step-adjustable DC voltage* at the pin. Where PWM (Chapter 25) only *switches* and
only a low-pass filter makes an average out of it, the DAC delivers the voltage *directly* ---
quiet, without a switching frequency, instantly.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % PWM: square wave + averaged line
  \node[pickyGray, font=\scriptsize] at (1.3,1.9) {PWM + filter};
  \draw[pickyGray, thick] (0,0)--(0,1)--(0.4,1)--(0.4,0)--(0.8,0)--(0.8,1)--(1.2,1)--(1.2,0)--(1.6,0)--(1.6,1)--(2.0,1)--(2.0,0)--(2.4,0);
  \draw[pickyAccentD, thick, dashed] (0,0.55)--(2.4,0.55);
  % DAC: stepped line rising
  \node[pickyGray, font=\scriptsize] at (5.0,1.9) {DAC};
  \draw[pickyAccentD, thick] (3.6,0.1)--(4.0,0.1)--(4.0,0.4)--(4.4,0.4)--(4.4,0.75)--(4.8,0.75)--(4.8,1.1)--(5.2,1.1)--(5.2,1.4)--(5.6,1.4)--(5.6,1.0)--(6.0,1.0);
\end{tikzpicture}
\caption{PWM switches and needs a filter to yield a voltage on average (dashed); the DAC sets the voltage directly in steps.}
\end{figure}

What is it used for? For slowly changing *reference* or *control voltages*: setting the
threshold of a comparator, biasing an amplifier, giving a setpoint as a voltage to
an analog circuit, generating simple waveforms or tones. The DAC of the small PICs usually has
a modest resolution (5 to 10 bits) --- for reference voltages that is enough, for
high-grade audio it is not.

\begin{hinweis}[DAC or filtered PWM?]
Often both are available. \textbf{DAC:} a quiet voltage without a switching frequency, stable instantly, but
limited resolution and output current, and not every chip has one. \textbf{Filtered PWM:}
available on almost every chip, fine resolution via the duty cycle, but it needs an
RC filter, has a settling time and a residual ripple (Chapter 25). Rule of thumb: if you need
\emph{a quiet reference voltage instantly} and have a DAC → DAC. If you need \emph{fine
resolution} or have no DAC → filtered PWM. For a rapidly changing, clean
signal waveform an external DAC chip (over SPI/I\textsuperscript{2}S) is the better choice.
\end{hinweis}

## The comparator: faster than any ADC comparison

An *analog comparator* compares two voltages and delivers *one* digital bit: is input A
greater than input B? That sounds like an ADC with a subsequent \texttt{if} --- but the comparator
does it in *hardware*, in nanoseconds, *without* the CPU and *without* the conversion time of an ADC. It
can even put its result directly on a pin or trigger an interrupt.

That makes it unbeatable for *fast threshold reactions*: an overcurrent shutdown that must
act within microseconds; a zero-crossing detector for the mains voltage; a watchman that raises the
alarm as soon as a voltage crosses a limit --- all while the CPU sleeps or does
something else.

\begin{aufgabe}[ADC, comparator, or DAC?]
Choose for three tasks the suitable analog peripheral and justify: (a) a
protection circuit must shut off the motor \emph{within a few microseconds} if the current
(as a voltage across a sense resistor) exceeds a limit; (b) the firmware is to display the
battery voltage regularly as a number in volts; (c) the firmware is to produce an adjustable
reference voltage against which an external analog circuit compares.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Comparator.} The requirement “within a few microseconds” rules out the ADC: an
ADC conversion plus software comparison takes too long and ties up the CPU. The comparator compares
the current voltage in hardware against a threshold and can trigger the shutdown \emph{without} the CPU
(directly on a pin or via an interrupt) --- exactly the required lightning reaction. The threshold
can, by the way, be made adjustable with a \emph{DAC}. \textbf{(b) ADC.} Here you need a
\emph{numeric value} (volts to display), not just a yes/no, and it is not urgent --- the ADC
digitizes the battery voltage, the firmware converts it into volts (Chapter 24, 80). Comparator
(only one bit) and DAC (outputs, does not read) do not fit. \textbf{(c) DAC.} An
\emph{analog voltage} is to be \emph{output} that an external circuit uses as a reference --- that is
the core task of the DAC. An ADC only reads in; filtered PWM would do as an alternative if no DAC
is present or finer resolution is needed. \textbf{The lesson:} The three analog peripherals cover
three directions --- \emph{reading in as a number} (ADC), \emph{comparing fast as a bit}
(comparator), \emph{outputting as a voltage} (DAC). The question “do I need a value, a
decision, or an output --- and how urgent?” leads straight to the right one.
\end{loesung}

With that the toolbox is filled: from the command interpreter through tables and randomness to
analog output. More than individual techniques, what counts is the attitude that binds them --- choosing
the simplest solution that fulfills the task, distrusting every input, and measuring instead of
believing. A final part applies this attitude to four things that are missing from no
firmware practice: reading the datasheet, packing data onto the wire, speaking a real fieldbus protocol
, and updating devices safely from afar.
