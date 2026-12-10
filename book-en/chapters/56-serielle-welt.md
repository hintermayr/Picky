\part{Interfaces and Buses in Detail}

# 56 The Serial World: UART, RS-232, RS-485

\epigraph{“Two wires and an agreement about time --- no more is needed to talk.”}{--- Mammut}

Chapter 23 used the UART to send characters. Now we watch it down to the single
edge. Serial transmission is the oldest and most tenacious form of communication
in the embedded world --- and whoever *really* understands it no longer debugs
transmission errors by guessing, but by looking. This chapter opens the frame,
the timing, and the electrical variants RS-232 and RS-485.

## Asynchronous: no one sends the clock along

The special thing about the UART (*Universal Asynchronous
Receiver/Transmitter*) is in the word *asynchronous*: there is *no* clock line.
Sender and receiver each have their own clock, and they must synchronize solely
via an *agreement* --- the *baud rate*, the number of symbols per second. Both
set the same baud rate; the receiver samples the line at exactly this rate. If
the clocks disagree even by a few percent, the sampling slips and characters
flip.

So that the receiver even *knows when* a character begins, the UART frames every
byte: a *start bit* leads in, one or more *stop bits* close it off.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  % Achsen
  \def\hi{1.2} \def\lo{0.2}
  \draw[pickyGray,->] (-0.3,0) -- (11.2,0) node[right]{time};
  % Byte 0x53='S'; Pegelfolge: idle(hi) start(lo) d0..d7(LSB zuerst) stop(hi)
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(1,\hi)                 % idle
    --(1,\lo)--(2,\lo)               % start (0)
    --(2,\hi)--(3,\hi)               % b0=1
    --(3,\hi)--(4,\hi)               % b1=1
    --(4,\lo)--(5,\lo)               % b2=0
    --(5,\lo)--(6,\lo)               % b3=0
    --(6,\hi)--(7,\hi)               % b4=1
    --(7,\lo)--(8,\lo)               % b5=0
    --(8,\hi)--(9,\hi)               % b6=1
    --(9,\lo)--(10,\lo)              % b7=0
    --(10,\hi)--(11,\hi);            % stop (1)
  % Marken
  \foreach \x/\t in {0.5/Idle,1.5/Start,2.5/b0,3.5/b1,4.5/b2,5.5/b3,6.5/b4,7.5/b5,8.5/b6,9.5/b7,10.5/Stop}
    \node[pickyGray] at (\x,-0.35) {\t};
  \draw[decorate, decoration={brace, amplitude=3pt}, pickyAccent] (2,1.55) -- (10,1.55)
    node[midway, above, pickyAccent]{8 data bits, LSB first};
\end{tikzpicture}
\caption{A UART frame for the byte \texttt{0x53} (`S'): start bit (low), eight data bits LSB first, stop bit (high). In between, the receiver samples in the middle of each bit.}
\end{figure}

Read the frame from the left: the line rests at *high*. The start bit pulls it to
*low* --- the falling edge wakes the receiver and starts its clock. Then follow
eight data bits, **the least significant first** (LSB first), and finally the
stop bit (*high*), which brings the line back to rest. The receiver samples each
bit in *its middle* --- there the signal is most stable.

\begin{hinweis}[Why the baud rate must be so precise]
Over a frame of ten bits, the receiver's sampling may shift by at most half a
bit relative to the sender, otherwise it misses on the last bit. Half a bit in
ten is 5\,\% --- in practice one demands under 2\,\% clock deviation over the
whole frame. Exactly for this the HAL computes the baud rate so carefully
(Chapter 23), and this is why \emph{odd} clock frequencies are more favorable for
exact baud rates than round ones: a 3{.}6864 MHz crystal, say, divides evenly to
115200\,baud.
\end{hinweis}

## Frame formats: 8N1 and relatives

The most widespread format is called *8N1*: 8 data bits, *N*o parity (no parity
bit), 1 stop bit. The variants differ in three levers:

- **Data bits:** usually 8, rarely 7 (for pure ASCII text).
- **Parity:** optionally one check bit --- *even* or *odd* --- that completes the
  number of ones in the byte to even or odd respectively. It detects every
  one-bit error but corrects nothing.
- **Stop bits:** 1 or 2. Two give the receiver a little more time to collect
  itself.

Sender and receiver must agree on all three points. A frequent error: one side
sends 8N1, the other expects 8E1 (even parity) --- then the receiver interprets
the parity bit as a data bit, and everything is shifted.

## The levels: TTL, RS-232, and its pitfall

What the UART generates in the chip are *logical* levels: 0\,V for low, the
supply voltage (3{.}3 or 5\,V) for high --- this is called *TTL level* or *UART
TTL*. Directly between two microcontrollers this suffices.

*RS-232*, by contrast --- the old PC interface --- inverts the logic and spreads
the voltage: a logical 1 is there *negative* (−3 to −15\,V), a 0 *positive*. That
makes the signal more robust over longer cables, but demands a *level converter*
(a classic part is the MAX232), which translates between the chip's TTL levels
and the RS-232 voltages.

\begin{hinweis}[The classic: TTL hung directly onto RS-232]
A frequent beginner's damage: putting the TTL TX pin of the PIC directly onto a
real RS-232 line. The −12\,V of the other side hit a pin that tolerates only
0\dots3{.}3\,V --- and destroy it. Between the chip UART and a real RS-232 socket
belongs \emph{always} a level converter. Between two microcontrollers (both TTL)
belongs \emph{none} --- then you simply connect TX$\to$RX, RX$\gets$TX, and
ground to ground.
\end{hinweis}

## RS-485: one speaks, many listen --- over long distances

Where it gets far (hundreds of meters) or many participants hang on *one* bus,
*RS-485* comes into play. Its trick is *differential* transmission: instead of
one signal against ground, RS-485 transmits the *difference* of two lines (A and
B). Interference hits both wires equally and cancels out in the difference ---
that makes RS-485 extraordinarily robust against electrical noise, as prevails in
factories.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm,
  knoten/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
                 minimum width=16mm, minimum height=8mm, align=center}]
  \draw[pickyAccentD, line width=1pt] (0,0.35) -- (9,0.35) node[right]{A};
  \draw[pickyAccentD, line width=1pt] (0,-0.05) -- (9,-0.05) node[right]{B};
  \foreach \x/\n in {1/M, 3.2/S1, 5.4/S2, 7.6/S3} {
    \node[knoten] (\n) at (\x,1.3) {\n};
    \draw[pickyGray] (\x,0.9) -- (\x,0.35);
    \draw[pickyGray] (\x+0.25,0.9) -- (\x+0.25,-0.05);
  }
  \node[pickyGray] at (1,2.0) {\scriptsize Master};
  \draw[decorate,decoration={brace,amplitude=3pt},pickyGray] (3.2,2.0)--(7.85,2.0)
    node[midway,above,pickyGray]{\scriptsize nodes (half-duplex)};
\end{tikzpicture}
\caption{RS-485 as a bus: one differential wire pair (A/B), many nodes. Only ever one may transmit --- the firmware enables the send driver and shuts it off again.}
\end{figure}

RS-485 is mostly *half-duplex*: the same wire pair carries the forward and return
direction, so at any time only *one* may transmit. Exactly here the firmware
comes into play: before sending, it enables the line driver via a GPIO pin (often
*DE*, *driver enable*), sends, waits until the last bit has left the line, and
switches the driver off again so that another can speak. This *switching at the
right time* is the whole art of an RS-485 driver --- if you switch off too early,
you cut off the last byte.

\begin{hinweis}[The lost last byte]
The most frequent RS-485 error: the firmware writes the last byte into the UART
send register and switches off the driver \emph{immediately}. But the byte is
then still in the shift register and is \emph{not} on the line! You must wait for
the flag that reports \emph{"all sent, shift register empty"} (often \texttt{TRMT}
or similar), not just \emph{"send register free."} Only after that may the driver
switch off. This fine distinction costs many a sleepless night.
\end{hinweis}

\begin{aufgabe}[Decode a frame by hand]
On a logic analyzer you see at 9600\,baud (8N1) the following level sequence
after the idle: low, then (one bit each) high, lo, lo, lo, hi, hi, hi, lo, then
high. Which byte was transmitted? Proceed like the receiver: recognize the start
bit, collect eight data bits LSB first, check the stop bit. How long does this
one frame take in microseconds?
\end{aufgabe}

\begin{loesung}
The first low is the \emph{start bit} (does not count toward the datum). The
eight data bits are then: 1,0,0,0,1,1,1,0 --- but \emph{LSB first}, so bit\,0 = 1,
bit\,1 = 0, \dots, bit\,7 = 0. Written as a number from MSB to LSB:
0\,1\,1\,1\,0\,0\,0\,1 = \texttt{0x71} = 113 = ASCII `q'. The closing high is the
stop bit --- correct. On the duration: at 9600\,baud one bit is $1/9600 \approx
104\,\text{µs}$ long; an 8N1 frame has 10 bits (start + 8 + stop), so $\approx
1{.}04\,\text{ms}$. This backward computation --- from level to byte --- is
exactly the craft with which one finds transmission errors: you then \emph{see}
whether the baud rate, bit order, or frame format do not match.
\end{loesung}

The serial world clears up when you have the frame and the timing before your
eyes. But where two partners may share a common clock, it goes faster and simpler
--- that is the realm of SPI, to which we next devote ourselves down to the clock
edge.
