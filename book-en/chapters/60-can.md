# 60 CAN: The Robust Fieldbus

\epigraph{“Where it shakes, dusts, and sparks, what counts is not speed but reliability.”}{--- Mammut}

The *CAN bus* was invented in the 1980s at Bosch for the automobile and is today
the backbone of every vehicle, of many machines, and of industrial automation.
Its strength is not speed, but *robustness*: it works over long lines, in an
electrically contaminated environment, with many equal-ranked participants ---
and it resolves collisions without data loss. Many PICs (say PIC18 with ECAN,
PIC24/dsPIC, and PIC32) bring a CAN module along. This chapter explains why CAN
is so tough.

## Differential, message-oriented, without addresses

CAN transmits, like RS-485, *differentially* over two lines (CANH and CANL) ---
that makes it insensitive to interference (Chapter 56). But two things
distinguish CAN fundamentally from everything so far:

- **No participant addresses.** CAN does not address *devices*, but *messages*.
  Every message carries an *identifier* that names its *content* ("engine
  speed", "brake pressure"), not its destination. Every node listens along and
  *filters* out for itself what concerns it. Thus one can add participants
  without changing others.
- **Dominant and recessive bits.** A 0 is *dominant*, a 1 *recessive*: if any
  node pulls a 0, it prevails against all 1s --- exactly like low with open-drain
  (Chapter 58). On this rests the ingenious collision resolution.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm,
  knoten/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
                 minimum width=16mm, minimum height=8mm, align=center},
  term/.style={draw=pickyGray, fill=white, minimum width=5mm, minimum height=5mm}]
  \draw[pickyAccentD, line width=1pt] (0,0.35) -- (9,0.35) node[right]{CANH};
  \draw[pickyAccentD, line width=1pt] (0,-0.05) -- (9,-0.05) node[right]{CANL};
  \node[term] at (-0.3,0.15) {$120\,\Omega$};
  \node[term] at (9.3,0.15) {$120\,\Omega$};
  \foreach \x/\n in {1.5/ECU1, 4/ECU2, 6.5/ECU3} {
    \node[knoten] (\n) at (\x,1.3) {\n};
    \draw[pickyGray] (\x,0.9)--(\x,0.35);
    \draw[pickyGray] (\x+0.25,0.9)--(\x+0.25,-0.05);
  }
  \node[pickyGray] at (4,2.1) {\scriptsize equal-ranked nodes, termination resistors at both ends};
\end{tikzpicture}
\caption{A CAN bus: two differential lines, terminated at both ends with 120\,$\Omega$, many equal-ranked control units (ECUs).}
\end{figure}

## The frame: identifier, control, data, checksum

A CAN message (a *data frame*) is strictly structured. Simplified:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize,
  f/.style={draw=pickyGray, minimum height=9mm, align=center, fill=codeBg},
  idf/.style={f, fill=pickyAccent!18}]
  \node[f, minimum width=8mm]  (sof) at (0,0) {SOF};
  \node[idf, minimum width=22mm] (id) at (0,0) [right=0pt of sof] {identifier\\{\scriptsize 11 or 29 bit}};
  \node[f, minimum width=14mm] (ctl) at (0,0) [right=0pt of id] {control\\{\scriptsize DLC}};
  \node[f, minimum width=26mm] (data) at (0,0) [right=0pt of ctl] {data\\{\scriptsize 0\dots8 byte}};
  \node[f, minimum width=14mm] (crc) at (0,0) [right=0pt of data] {CRC\\{\scriptsize check}};
  \node[f, minimum width=10mm] (ack) at (0,0) [right=0pt of crc] {ACK};
  \node[f, minimum width=8mm]  (eof) at (0,0) [right=0pt of ack] {EOF};
\end{tikzpicture}
\caption{Structure of a CAN data frame: start, identifier (priority!), control field with length code, up to 8 data bytes, CRC checksum, acknowledgment, end.}
\end{figure}

Remarkable is the *CRC checksum*: CAN checks every message in hardware for
transmission errors and repeats it automatically if needed --- error detection
sits in the protocol, not in your firmware. And the data load is small
(classically up to 8 bytes): CAN is made for many *short, frequent* status
messages, not for file transfer.

## Arbitration: priority without collision

Here lies the crowning glory. If two nodes begin to send *at the same time*, the
*identifier* decides --- and losslessly. Every sender writes its identifier bit
by bit and reads the bus along at the same time. If node A writes a recessive bit
(1) but node B a dominant one (0), *the 0 wins* --- and A sees a 0 on the bus even
though it wanted a 1. A recognizes: "A higher-priority node is sending" --- and
withdraws immediately, *in the middle of the identifier*, without B noticing
anything.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.7]
  \def\r{1} \def\d{0}  % rezessiv=1(high), dominant=0(low)
  % Knoten A will 1 0 1 1..., Knoten B will 1 0 0 ...
  \node[pickyGray] at (-1.1,0.5) {Node A};
  \draw[pickyAccent, line width=1pt] (0,\r)--(1,\r)--(1,\d)--(2,\d)--(2,\r)--(3,\r);
  \node[pickyAccentD] at (3.4,0.5) {loses at bit 3};
  \node[pickyGray] at (-1.1,-1.5) {Bus} ;
  \draw[pickyAccentD, line width=1pt] (0,\r-2)--(1,\r-2)--(1,\d-2)--(2,\d-2)--(2,\d-2)--(3,\d-2)--(4,\d-2);
  \node[pickyGray] at (0.5,2.0) {bit 1}; \node[pickyGray] at (1.5,2.0) {bit 2}; \node[pickyGray] at (2.5,2.0) {bit 3};
  \draw[-{Stealth[length=1.4mm]}, pickyAccentD] (2.5,1.6)--(2.5,-0.9);
  \node[pickyAccentD, font=\scriptsize] at (4.6,-1.5) {dominant 0 wins};
\end{tikzpicture}
\caption{Arbitration: at bit 3, A wants recessive (1), B dominant (0). The dominant 0 prevails; A sees it, recognizes the loss, and stays silent --- B sends on undisturbed.}
\end{figure}

The consequence: the *lowest identifier always wins* and thus has the highest
priority. Important messages (an identifier near zero) automatically push to the
front --- without a central arbiter, without lost bits, without loss of time.
That is why one can rely on CAN in the car: the brake message *always* gets
through before the comfort message.

\begin{hinweis}[Termination resistors: 120\,$\Omega$ at both ends]
A CAN bus \emph{must} be terminated at its \emph{two} ends with 120\,$\Omega$
each --- not in the middle, not just once. These resistors prevent reflections on
the line that would otherwise smear the bits. A frequent commissioning error:
only one resistor or none at all. Then CAN apparently runs with short lines, but
fails sporadically and at higher speed --- a classic "ghost bug."
\end{hinweis}

\begin{aufgabe}[Assign priorities]
You design the messages of a small vehicle: emergency stop, engine speed (every
10\,ms), cabin temperature (every 1\,s), door status (on change). Assign 11-bit
identifiers so that in the collision case the \emph{right} message always gets
through. Which gets the lowest identifier, which the highest --- and why is the
\emph{send frequency} less important here than the \emph{urgency}?
\end{aufgabe}

\begin{loesung}
Lowest identifier (highest priority) to \textbf{emergency stop} --- this message
must, in doubt, displace \emph{everything}, even though it comes only rarely. Then
\textbf{engine speed} (time-critical, frequent), then \textbf{door status}, last
(highest identifier, lowest priority) \textbf{cabin temperature} --- that may
calmly wait. For example: emergency stop \texttt{0x001}, speed \texttt{0x0A0},
door \texttt{0x200}, temperature \texttt{0x400}. The thinking error one must
avoid: to assign priority by \emph{frequency}. Frequent does not mean urgent ---
the temperature comes often but is unimportant; the emergency stop comes almost
never, but when it does, it must get through \emph{at once}. CAN rewards exactly
this separation: urgency becomes a number, and the smallest number wins. That is
why the assignment of identifiers is one of the most important design decisions
of a CAN system --- it determines who stays silent in an emergency and who
speaks.
\end{loesung}

CAN shows how a protocol makes reliability its highest virtue. Quite differently
ticks the last bus of this part: it carries no control commands, but a continuous
stream --- digital sound. Let us look at I²S, the interface of the audio world.
