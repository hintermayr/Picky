# 89m Data Over the Wire: Byte Order and Packing

\epigraph{“Two devices that interpret the same bits differently agree that they disagree.”}{--- Mammut}

As soon as two devices exchange data --- over UART, SPI, CAN, radio ---, they must agree on the
*packing*: in which order do the bytes of a number lie? How does a
structure lie in memory? These questions seem pedantic, until a 16-bit value arrives as 256 times
itself. This chapter clarifies *endianness*, *alignment*, and clean *serialization* ---
and why you do not simply send structures raw over the wire.

## Endianness: which byte first?

A number that is larger than one byte consists of several bytes --- and there are two
conventions for the order in which they lie:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \node at (-1.6,0.9) {Value \texttt{0x1234}:};
  % big endian
  \node[pickyGray] at (-1.6,0.3) {Big-Endian};
  \draw (0,0) rectangle (1.2,0.6); \node at (0.6,0.3) {\texttt{0x12}};
  \draw (1.2,0) rectangle (2.4,0.6); \node at (1.8,0.3) {\texttt{0x34}};
  \node[pickyGray, font=\scriptsize] at (0.6,-0.3) {Addr.\ n}; \node[pickyGray, font=\scriptsize] at (1.8,-0.3) {n+1};
  % little endian
  \node[pickyGray] at (4.4-1.6,0.3) {Little-Endian};
  \draw (4,0) rectangle (5.2,0.6); \node at (4.6,0.3) {\texttt{0x34}};
  \draw (5.2,0) rectangle (6.4,0.6); \node at (5.8,0.3) {\texttt{0x12}};
  \node[pickyGray, font=\scriptsize] at (4.6,-0.3) {Addr.\ n}; \node[pickyGray, font=\scriptsize] at (5.8,-0.3) {n+1};
\end{tikzpicture}
\caption{The same number \texttt{0x1234}, two byte orders: big-endian puts the most significant byte first, little-endian the least significant.}
\end{figure}

- **Big-endian:** the *most significant* byte first (at the lowest address) --- the “natural”
  reading direction, widespread in network protocols (hence *network byte order*).
- **Little-endian:** the *least significant* byte first --- widespread in many processors.

If a little-endian device sends its \texttt{0x1234} raw to a big-endian device, the latter reads
\texttt{0x3412} --- a completely different value. That is why every protocol fixes a byte order
*firmly*, and both sides hold to it.

## The solution: serialize explicitly, never copy raw

The tempting error is to simply send a structure byte by byte over the wire
(\texttt{memcpy} from the \texttt{struct} into the send buffer). That almost always goes wrong, for *two*
reasons: the byte order (above) *and* the *alignment* --- the compiler often inserts invisible *padding bytes*
between the fields of a structure, so that each field lies favourably in memory. Two
different compilers (or chips) pack the same structure differently.

The clean solution is to write each field *by hand and explicitly* in a fixed order into the
buffer:

```c
/* write uint16_t explicitly as big-endian into the buffer */
void put_u16_be(uint8_t *buf, uint16_t wert) {
    buf[0] = (uint8_t)(wert >> 8);    /* most significant byte first */
    buf[1] = (uint8_t)(wert & 0xFF);  /* then the least significant  */
}

/* and read it out again */
uint16_t get_u16_be(const uint8_t *buf) {
    return (uint16_t)((uint16_t)buf[0] << 8) | buf[1];
}
```

This code is *independent* of the endianness and of the alignment of the chip on which it runs ---
it defines the order *itself*, byte for byte. Exactly that makes it portable: the same
protocol works between arbitrary devices (Chapter 34, 71).

\begin{hinweis}[Never a \texttt{struct} raw over the wire]
It is tempting and looks clean: \texttt{send(\&meine\_struct, sizeof(meine\_struct))}. Do not do it
. It breaks as soon as the other side has a different alignment, a different endianness, a different
\texttt{int} width, or a different compiler --- and you notice that only in the field, in
the hardest of all bugs, the sporadic one. \emph{Always} serialize field by field in an explicitly
fixed order and width (\texttt{uint16\_t} etc., never \texttt{int}). The extra effort of
a few lines saves days of debugging. The same discipline applies to storing in NVM, if
the data is to be read by another device or another firmware version (Chapter 83).
\end{hinweis}

\begin{aufgabe}[The halved measured value]
A device A (little-endian) sends a \texttt{uint16\_t} temperature value by copying the variable
raw: \texttt{memcpy(buf, \&temp, 2)}. Device B expects the value big-endian and reads it with
\texttt{wert = (buf[0] << 8) | buf[1]}. A sends 300 (\texttt{0x012C}). Which value does B read, and
how do you fix the problem correctly?
\end{aufgabe}

\begin{loesung}
\textbf{What B reads:} A is little-endian, so it places \texttt{0x012C} as bytes \texttt{0x2C},
\texttt{0x01} into the buffer (least significant byte first). B reads big-endian:
\texttt{(0x2C << 8) | 0x01 = 0x2C01 = 11265}. Instead of 300, \textbf{11265} arrives --- utter
nonsense, because the two sides interpret the byte order differently. \textbf{Correct fix:} Not
to “turn the bytes back” on B (that only patches this one case and breaks at the next
field). Instead the \emph{protocol} defines a fixed order --- say big-endian ---
and \emph{both} sides hold to it: A \emph{serializes explicitly} with
\texttt{put\_u16\_be} (most significant byte first: \texttt{0x01}, \texttt{0x2C}), B reads with
\texttt{get\_u16\_be} --- and obtains \texttt{(0x01 << 8) | 0x2C = 0x012C = 300}. The error lay not
in B, but in A's raw \texttt{memcpy}, which left the order to the chance of the CPU.
\textbf{The lesson:} Raw copying of a multi-byte number over the wire is an error, even if it
happens to work in the lab between two identical devices --- it breaks as soon as the other side ticks
differently. Explicit serialization with a fixed order and width is the only robust
solution.
\end{loesung}

Byte order and packing are the grammar of communication. On it builds a real,
widespread protocol that bundles all these threads: Modbus, the subject of the next
chapter.
