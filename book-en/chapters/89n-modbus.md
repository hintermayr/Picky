# 89n A Real Protocol: Modbus RTU

\epigraph{“Modbus is old, plain, and everywhere. Exactly that makes it the perfect teaching piece.”}{--- Mammut}

So far we have seen the building blocks individually: UART (Chapter 23), CRC (Chapter 71),
state machines (Chapter 51), serialization (previous chapter). *Modbus RTU* joins them into a
complete, industrially ubiquitous protocol. It is deliberately simple, in use since the
1970s, and runs on millions of devices --- and exactly for that reason it is the ideal
teaching piece for a *real* protocol from the first byte to the last.

## The structure: master asks, slave answers

Modbus RTU is a *master-slave* protocol over a serial line (often RS-485, a robust
differential UART bus for large distances). A master asks, an addressed slave answers
--- never the other way round. Every message (a *frame*) has the same plain structure:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \tikzstyle{fld}=[draw, align=center, minimum height=9mm, fill=codeBg]
  \node[fld, minimum width=16mm] (addr) at (0,0) {Address\\1 byte};
  \node[fld, minimum width=18mm, anchor=west] (fn) at (addr.east) {Function\\1 byte};
  \node[fld, minimum width=30mm, anchor=west] (data) at (fn.east) {Data\\0..252 bytes};
  \node[fld, minimum width=16mm, anchor=west] (crc) at (data.east) {CRC\\2 bytes};
  \draw[pickyGray, <->] (addr.north west)++(0,0.3) -- node[above]{one Modbus frame} (crc.north east|-addr.north west)++(0,0.3);
\end{tikzpicture}
\caption{Every Modbus RTU frame: slave address, function code, payload, closing CRC checksum. A protocol can hardly be plainer.}
\end{figure}

- **Address** (1 byte): which slave is meant (1--247; 0 is broadcast to all).
- **Function code** (1 byte): what is to be done --- for instance \texttt{0x03} “read holding register”,
  \texttt{0x06} “write one register”.
- **Data** (variable): depending on the function code --- register address, count, values. Multi-byte values
  lie *big-endian* (previous chapter).
- **CRC** (2 bytes): the checksum over all preceding bytes (Chapter 71), so that the receiver
  detects transmission errors.

## The timing makes the frame: the 3.5-character pause

Modbus RTU has an elegant peculiarity: there is *no* start or end character in the data stream.
Instead a *silence* marks the frame boundaries --- a pause of at least *3.5
character times* without data separates one frame from the next. If you receive, after such a pause,
bytes and then another pause, you know: between them lay *one* frame.

\begin{hinweis}[Modbus forces clean timing]
This 3.5-character rule makes Modbus the model example for timing-aware firmware. You need
a timer (Chapter 21) that is restarted at every received byte; if it runs out (3.5
character times elapsed, no new data), the frame counts as complete and is processed. A
second, shorter threshold (1.5 characters) detects gaps \emph{within} a frame as errors.
Thus Modbus interlocks UART reception, timer, and state machine into a whole --- whoever
implements it has understood all three (Chapter 51). With too slow processing or
blocking code this timing tears, and frames merge --- a common beginner's error.
\end{hinweis}

## Why Modbus is a good model

Modbus shows what a usable protocol consists of without overwhelming: an *addressing*
(who is meant), a *command* (what is to be done), *payload* in a fixed order, a
*checksum* against errors, and a clear *frame delimitation*. The same five ingredients are found in
almost every serial protocol --- whoever designs their own takes Modbus as a template and
rarely goes wrong.

\begin{aufgabe}[Checking a Modbus frame]
A master is to read holding register 2 from the slave with address 17 (function code \texttt{0x03},
count 1). Sketch the byte sequence of the frame (without computing the concrete CRC), and
explain how the slave recognizes that the message is addressed to it at all and is unaltered.
\end{aufgabe}

\begin{loesung}
\textbf{Byte sequence:} \texttt{0x11} (17 = address of the slave), \texttt{0x03} (function
“read holding register”), \texttt{0x00 0x02} (start register 2, big-endian as a 16-bit number),
\texttt{0x00 0x01} (count 1, likewise 16-bit big-endian), then \texttt{CRC\_lo CRC\_hi} (the two
CRC bytes). So eight bytes: \texttt{11 03 00 02 00 01 <CRC> <CRC>}. \textbf{How the slave recognizes
that it is for it:} By the \emph{first byte}, the address: only the slave with address \texttt{0x11}
feels addressed; all others on the bus read the address, see that they are not meant,
and \emph{discard} the rest of the frame (until the next 3.5-character pause). \textbf{How it
recognizes that it is unaltered:} By the \emph{CRC}. The slave itself recomputes the CRC over the received bytes
(address through the end of the data) and compares it with the two sent CRC bytes.
If they match, the transmission was error-free; if they do not match, a byte was altered by a disturbance
, and the slave \emph{does not answer} (the master notices the absence via timeout and
repeats). \textbf{The lesson:} The two ends of the frame carry the protective functions --- at the front the
\emph{addressing} (does it concern me?), at the back the \emph{CRC} (did it arrive intact?). Exactly
this robustness has made Modbus industrially fit for decades (Chapter 71, 89d).
\end{loesung}

Modbus keeps devices talking in operation. One last practical question remains: how do you bring \emph{new}
firmware onto a device that has long stood at the customer's --- safely and without destroying it? That is the
subject of the closing chapter.
