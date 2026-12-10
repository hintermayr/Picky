# 71 Designing protocols: frames, checksums, CRC

\epigraph{“A wire lies occasionally. A good protocol catches it in the act.”}{--- Mammut}

Whenever two devices talk --- over UART, radio, a bus --- the same questions arise:
*Where does a message begin, where does it end? Has it arrived completely? Was
something falsified along the way?* A raw byte stream answers none of them. A
*protocol* fixes the answers. This chapter shows how to design one's own, robust
message format --- with framing, lengths and a checksum that reliably catches
transmission errors.

## The problem: a stream is not a packet

A UART delivers *bytes*, one after another, without boundaries. If one receives `0x03
0x41 0x42 0x43`, how does one know whether that is one message, three, or whether the
beginning is missing? A protocol *frames* the stream: it marks beginning and end so
that the receiver recognizes a complete message as such --- even when it jumps in in
the middle of the stream or a byte was lost.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize,
  f/.style={draw=pickyGray, minimum height=9mm, align=center, fill=codeBg},
  hi/.style={f, fill=pickyAccent!18}]
  \node[hi, minimum width=14mm] (sof) at (0,0) {start\\\scriptsize \texttt{0x7E}};
  \node[f, minimum width=14mm] (len) [right=0pt of sof] {length\\\scriptsize \texttt{n}};
  \node[f, minimum width=28mm] (pl) [right=0pt of len] {payload\\\scriptsize \texttt{n} bytes};
  \node[hi, minimum width=16mm] (crc) [right=0pt of pl] {CRC\\\scriptsize check};
  \node[hi, minimum width=14mm] (eof) [right=0pt of crc] {end\\\scriptsize \texttt{0x7E}};
\end{tikzpicture}
\caption{A typical frame: start marker, length field, payload, checksum, end marker --- every question of the receiver has its field.}
\end{figure}

## Framing: where does it begin?

The simplest framing is a *start marker* --- a fixed byte (say `0x7E`) that introduces
a message. The receiver discards everything until it sees the start marker, and then
begins to collect. But what if the payload *itself* contains a `0x7E`? Two ways out:

- **Length field.** Directly after the start marker stands *how many* payload bytes
  follow. The receiver reads exactly that many and need not search the content for the
  end character.
- **Byte stuffing.** If the start marker appears in the data, it is encoded by a
  substitute sequence (an *escape* byte plus an evasion value) that the receiver
  converts back. Thus the real marker stays unambiguous.

\begin{hinweis}[Length \emph{and} checksum --- both are needed]
A length field alone does not suffice: if the length byte itself gets falsified, the
receiver reads too many or too few bytes and falls out of sync. That is why the
checksum covers \emph{the length too}. And a checksum alone does not suffice either
--- without framing the receiver does not know \emph{over what} it should check. Only
framing \emph{and} checksum together make a protocol robust: the one finds the
boundaries, the other checks the content.
\end{hinweis}

## Checksums: was something falsified?

A *checksum* is a short value that the sender computes from the data and sends along.
The receiver runs the same function over the received data and compares. If they do
not match, the transmission was faulty --- the message is discarded (and, if the
protocol provides for it, requested anew). They come in rising quality:

- **Sum / XOR** --- simply add up all bytes or xor them together. Cheap, but weak:
  swapped bytes or two errors cancelling each other out remain undetected.
- **CRC** (*Cyclic Redundancy Check*) --- a checksum based on polynomial division.
  Considerably stronger: it detects all one- and two-bit errors, all error bursts up
  to the length of the polynomial, and the vast majority of others. The standard for
  serious protocols.

## CRC, made understandable

The CRC seems like magic but is at heart simple: one treats the data as one *large
number* and takes the *remainder* of a division by a fixed *polynomial* (a fixed
number). This remainder is the CRC. Because even a single flipped bit changes the
remainder completely, every falsification reveals itself almost certainly. In software
one computes the CRC not with real division but with shifting and XOR, byte by byte:

```c
/* CRC-16 (CCITT), byte by byte -- one of the most widespread variants */
uint16_t crc16(const uint8_t *daten, uint16_t n) {
    uint16_t crc = 0xFFFF;
    for (uint16_t i = 0; i < n; i++) {
        crc ^= (uint16_t)daten[i] << 8;
        for (uint8_t b = 0; b < 8; b++) {
            if (crc & 0x8000) { crc = (uint16_t)((crc << 1) ^ 0x1021); }
            else              { crc = (uint16_t)(crc << 1); }
        }
    }
    return crc;
}
```

Every byte is “mixed in” and then shifted eight times; with the top bit set, an XOR
with the polynomial `0x1021` follows. At the end stands the 16-bit remainder. On small
PICs, where the bitwise loop is too slow, one uses a *table* (256 precomputed values)
that replaces the eight shift steps with one table access --- faster, but 512 bytes of
flash more expensive.

\begin{hinweis}[A checksum finds errors but does not correct them]
A CRC only says: “something is wrong here” --- it does \emph{not} say \emph{what} and
\emph{can repair nothing}. The reaction to a wrong CRC must be governed by the
protocol: discard the message and request it anew (with TCP-like, secured connections)
or simply skip it (with uncritical streams). Whoever wants not only to detect errors
but to \emph{correct} them needs more elaborate codes (forward error correction) ---
but for most microcontroller protocols “detect and repeat” suffices.
\end{hinweis}

\begin{aufgabe}[Designing a mini protocol]
Design a frame format for commands to a device over UART: one command byte plus up to
16 data bytes. Fix the fields, choose the check, and describe the receiver as a state
machine. What does the receiver do if a byte is lost in the middle of a message?
\end{aufgabe}

\begin{loesung}
A solid format: \texttt{[0x7E][length][command][data...][CRC-hi][CRC-lo]}, where
\texttt{length} counts the number of command+data and the CRC-16 runs over
length+command+data. The receiver is a state machine (Chapter 51):
\texttt{SUCHE\_START} (discards everything up to \texttt{0x7E}) $\to$ \texttt{LÄNGE}
(reads the length byte) $\to$ \texttt{DATEN} (collects that many bytes) $\to$
\texttt{CRC} (reads two bytes) $\to$ checks. If the CRC matches, the command is
executed; otherwise discarded. \textbf{If a byte is lost}, the receiver reads one byte
too few in the state \texttt{DATEN} and waits forever --- \emph{unless} one builds in
two protection mechanisms: a \emph{timeout} (if no further byte comes in, say, 100\,ms,
back to \texttt{SUCHE\_START}) and the fact that the next genuine message again begins
with \texttt{0x7E} --- as soon as the machine resynchronizes, it runs on. Exactly for
this is the state \texttt{SUCHE\_START}: it makes the protocol
\emph{self-synchronizing}, so that a single error costs only \emph{one} message, not
the whole further traffic. The timeout is the inconspicuous but indispensable part ---
without it the receiver hangs forever at the first lost byte.
\end{loesung}

Robust protocols guard the data on the wire. But the same checksum guards it also *at
rest* --- in non-volatile memory, across every power loss. How one lays down settings
so that a failure in the middle of writing does not destroy them, the next chapter
shows.
