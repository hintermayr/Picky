# 59 1-Wire: One Wire for Everything

\epigraph{“When only one wire remains to you, time itself becomes the language.”}{--- Mammut}

I²C managed with two wires; *1-Wire* manages with *one* --- and transmits even
its supply over it. The most famous representative is the temperature sensor
DS18B20, which you hang on a single pin. That is only possible because 1-Wire
encodes the information not in levels, but in *durations*. This chapter builds
the protocol on foot --- and thereby introduces at the same time the art of
*bit-banging*: reconstructing a protocol with GPIO and precise time alone.

## The idea: levels are cheap, time is the message

With 1-Wire the one line (open-drain with pull-up, as with I²C) rests at *high*.
Every communication begins with someone pulling it briefly to *low*. What a bit
means depends solely on *how long* the low lasts --- measured in microseconds.
The one wire thus carries clock, data, and direction in one, encoded over time.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  \def\hi{1} \def\lo{0}
  % "1"-Slot: kurzer low-Puls
  \node[pickyGray] at (-0.9,0.5) {“1”};
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(0,\lo)--(0.3,\lo)--(0.3,\hi)--(2,\hi);
  \draw[decorate,decoration={brace,amplitude=2pt},pickyGray] (0,-0.2)--(0.3,-0.2) node[midway,below,pickyGray]{\scriptsize short ($\sim$6\,µs)};
  % "0"-Slot: langer low-Puls
  \node[pickyGray] at (3.1,0.5) {“0”};
  \draw[pickyAccentD, line width=1pt]
    (4,\hi)--(4,\lo)--(5.5,\lo)--(5.5,\hi)--(6,\hi);
  \draw[decorate,decoration={brace,amplitude=2pt},pickyGray] (4,-0.2)--(5.5,-0.2) node[midway,below,pickyGray]{\scriptsize long ($\sim$60\,µs)};
  \draw[-{Stealth[length=1.4mm]},pickyAccent] (0.6,1.5)--(0.6,1.05) node[above,pickyAccent,yshift=4mm]{\scriptsize master samples here};
  \draw[-{Stealth[length=1.4mm]},pickyAccent] (4.6,1.5)--(4.6,0.05);
\end{tikzpicture}
\caption{A time slot of $\sim$60\,µs: a short low pulse means "1", a long one "0". The master reads in a fixed window after the start of the slot.}
\end{figure}

## The reset: who is there?

Every transaction begins with a *reset pulse*: the master pulls the line for a
comparatively long time (about 480\,µs) to low and then lets go. If a device is
on the bus, it answers with a *presence pulse* --- it pulls the line itself
briefly to low. If the master sees this low, it knows: "Someone is there." If the
line stays high, the bus is empty.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  \def\hi{1} \def\lo{0}
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(0,\lo)--(2.4,\lo)       % Master-Reset ~480us (gestaucht)
    --(2.4,\hi)--(3.1,\hi)            % Master laesst los, kurze Erholung
    --(3.1,\lo)--(4.3,\lo)            % Slave zieht: Praesenzpuls
    --(4.3,\hi)--(5.3,\hi);
  \node[pickyGray] at (1.2,-0.4) {master pulls (reset)};
  \node[pickyAccent] at (3.7,-0.4) {slave: presence};
  \draw[-{Stealth[length=1.4mm]},pickyAccent] (3.7,1.5)--(3.7,0.05);
\end{tikzpicture}
\caption{Reset and presence: the master pulls long to low; a present device answers with its own low pulse --- the handshake of 1-Wire.}
\end{figure}

## Bit-banging: the protocol on foot

1-Wire hardware barely exists --- one almost always rebuilds the protocol *in
software*, as *bit-banging*. The recipe is disarmingly simple and at the same
time demanding, because it comes down to microseconds. To *write* a bit means:
pull the line low, wait a precisely measured time, let go. To *read* a bit means:
briefly pull low (open the slot), let go, sample the line after a fixed moment.

```c
/* basic building blocks -- times in microseconds, device-specific */
void ow_write_bit(uint8_t bit) {
    HAL_PIN_OUTPUT(OW, OWPIN);
    HAL_PIN_WRITE(OW, OWPIN, 0);     /* line low: slot begins */
    if (bit) { hal_delay_us(6);  HAL_PIN_INPUT(OW, OWPIN); hal_delay_us(64); }
    else     { hal_delay_us(60); HAL_PIN_INPUT(OW, OWPIN); hal_delay_us(10); }
}

uint8_t ow_read_bit(void) {
    uint8_t b;
    HAL_PIN_OUTPUT(OW, OWPIN);
    HAL_PIN_WRITE(OW, OWPIN, 0);     /* open the slot */
    hal_delay_us(6);
    HAL_PIN_INPUT(OW, OWPIN);        /* let go, slave may now pull/release */
    hal_delay_us(9);
    b = HAL_PIN_READ(OW, OWPIN);     /* sample within the window */
    hal_delay_us(55);
    return b;
}
```

One sees: the whole "driver" is a sequence of *set a level* and *wait precisely*.
The direction of the line switches constantly between output (pull) and input
(sample/release) --- exactly what an open-drain wire demands. From these two
building blocks one then assembles `ow_write_byte` and `ow_read_byte` (eight
bits, LSB first) and upon those the device commands.

\begin{hinweis}[Bit-banging and the tyranny of time]
Bit-banging lives and dies with timing accuracy. The windows of 1-Wire are
narrow --- a few microseconds of play. An \emph{interrupt} that strikes in the
middle of the slot and abducts the CPU for 30\,µs destroys the bit. That is why,
during time-critical 1-Wire sequences, one often briefly blocks interrupts
(Chapter 22) and relies on a calibrated \texttt{hal\_delay\_us}. The same caution
applies to every bit-bang protocol: soft protocols are time protocols, and time
tolerates no troublemaker.
\end{hinweis}

## The ROM address: many on one wire

Every 1-Wire device carries a worldwide unique 64-bit *ROM identifier*. Over it a
master can address several devices on the same wire individually (*Match ROM*)
or, with only one device, skip the addressing (*Skip ROM*). There is even a
clever *search algorithm* with which the master finds out all identifiers on the
bus, although all answer on the same wire --- it uses for that the open-drain
logic quite similar to I²C arbitration.

\begin{aufgabe}[Plan a temperature measurement with the DS18B20]
The DS18B20 measures temperature on this command: reset/presence, \texttt{Skip
ROM} (\texttt{0xCC}), \texttt{Convert T} (\texttt{0x44}) --- then it \emph{waits}
until the conversion is finished. After that: reset again, \texttt{Skip ROM},
\texttt{Read Scratchpad} (\texttt{0xBE}), read two bytes. Sketch the byte
sequence --- and explain why one must wait \emph{between} "Convert T" and the
readout and how one recognizes that the conversion is finished.
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
ow_reset();  ow_write_byte(0xCC);  ow_write_byte(0x44);   /* start conversion */
/* ... wait until finished ... */
ow_reset();  ow_write_byte(0xCC);  ow_write_byte(0xBE);
uint8_t lo = ow_read_byte();
uint8_t hi = ow_read_byte();
int16_t roh = ((int16_t)hi << 8) | lo;   /* temperature in 1/16 degree */
\end{verbatim}
The conversion takes noticeably long --- with the DS18B20 up to 750\,ms at full
resolution. If you read too early, you get the \emph{old} value. Two ways to
recognize the end: either you simply wait out the maximum conversion time
(simple, but slow), or you use the more elegant 1-Wire trick: after "Convert T"
the sensor holds the line at \emph{low} as long as it is computing, and lets it
go \emph{high} as soon as it is finished (\emph{read-time-slot polling}). The
master thus reads a bit repeatedly; if it becomes 1, the measurement is finished.
That saves time if the conversion ends earlier --- and shows once more how 1-Wire
regulates \emph{everything} over the one wire and time.
\end{loesung}

With 1-Wire we have learned to build a protocol ourselves from GPIO and
microseconds. From the most frugal bus we now turn to the most robust --- one
that was invented for the car and the factory and still works where electrical
chaos reigns: the CAN bus.
