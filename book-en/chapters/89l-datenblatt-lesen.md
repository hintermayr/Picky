\part{From Practice}

# 89l Reading the Datasheet

\epigraph{“The datasheet is boring, long, and decisive. Whoever skips it pays with days of debugging.”}{--- Mammut}

Every serious piece of firmware work begins with a document that no one likes to read: the
*datasheet*. For a microcontroller it often has several hundred pages, for a sensor a
few dozen. It is no bedtime reading, but a *reference work* --- and whoever knows
*how* to use it finds in minutes what others guess at for days in the code. This chapter is a
guide to targeted reading.

## The anatomy of a datasheet

Datasheets almost always follow the same structure. Whoever knows the parts jumps straight to the
right one:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=3.5mm]
  \tikzstyle{d}=[draw, rounded corners, align=center, minimum width=42mm, minimum height=7mm, fill=codeBg]
  \node[d] (feat) {\textbf{Features} --- a quick overview};
  \node[d, below=of feat] (pin) {\textbf{Pinout \& pin table} --- which leg can do what};
  \node[d, below=of pin] (func) {\textbf{Functional description} --- how the peripheral thinks};
  \node[d, below=of func] (reg) {\textbf{Register pages} --- every bit, every address};
  \node[d, below=of reg] (elec) {\textbf{Electrical Characteristics} --- limits \& timing};
  \draw[pickyGray,->] (feat)--(pin); \draw[pickyGray,->] (pin)--(func);
  \draw[pickyGray,->] (func)--(reg); \draw[pickyGray,->] (reg)--(elec);
\end{tikzpicture}
\caption{The typical structure of a datasheet. For the firmware what counts above all are the register and the Electrical-Characteristics sections.}
\end{figure}

- **Features / overview:** the first page, a sales brochure --- good for the first impression,
  not for details.
- **Pinout and pin table:** which physical leg can carry which functions (a pin usually
  has several). Here it becomes clear whether the desired UART pin even lies at the desired place
  (Chapter 86).
- **Functional description:** the *prose* on each peripheral --- how the timer counts, how the ADC
  triggers. You read this *once* in full when you use a peripheral anew.
- **Register pages:** the exact meaning of *every bit* in *every register*, with address. That is
  the heart for the driver code --- here you look things up *while writing* each register line.
- **Electrical Characteristics:** the *limits* --- maximum voltages, currents, temperatures --- and
  the *timing diagrams*. Here it is decided whether the hardware can even endure the undertaking.

## Two sections that decide success

Two parts are most often skipped and take the most bitter revenge.

**The register pages** you read not front to back, but *point by point*: if you want to set up the ADC,
you look for its control register, read bit by bit what it does, and set in the code
*exactly* those bits. Every “reserved” bit you leave as the datasheet prescribes (usually 0).
If you guess here instead of looking up, you get the most inexplicable bugs.

**The timing diagrams** in the Electrical Characteristics say *how fast* something may be: how
long a reset pulse must at least last, how many nanoseconds a signal must be
stable before the clock edge (*setup time*), how long afterwards (*hold time*). For self-timed protocols
(1-Wire, bit-banging) they are the law (Chapter 59).

\begin{hinweis}[Absolute Maximum Ratings are not operating values]
Right at the front of the Electrical Characteristics stand the \emph{Absolute Maximum Ratings}. A
widespread, costly misconception is that these are the permitted operating values. They are the \emph{opposite}:
the values at which, if exceeded, the chip takes \emph{damage} --- the cliff, not the path. The
\emph{safe operating range} (\emph{Recommended Operating Conditions}) lies well below them. Whoever
operates a device near the Absolute Maximum Ratings lives dangerously. Firmware that controls outputs or
currents must stay in the \emph{recommended} range, not at the maximum.
\end{hinweis}

\begin{aufgabe}[Finding the right place]
To which section of the datasheet do you turn in each case? (a) You want to know whether pin RC6 can carry the
UART transmitter. (b) Your I²C sensor does not answer; you want to check whether you have set the
configuration register correctly. (c) You wonder whether a GPIO pin may drive an LED with
15\,mA directly.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Pinout / pin table.} There it stands, per leg, which alternative functions it can carry
--- that is, whether the UART-TX function can be placed on RC6 or whether it lies on another pin.
That is a pure “which leg can do what” question (Chapter 86). \textbf{(b) Register pages} (of the
sensor or the I²C peripheral). If the sensor does not answer, you check bit by bit whether the
configuration register carries the right values --- and whether you address the right \emph{address} and the
right \emph{register}. The functional description alongside explains what the bits
mean (Chapter 58). \textbf{(c) Electrical Characteristics.} Whether a pin may drive 15\,mA
is an electrical limit: there stand the maximum output current \emph{per pin} \emph{and} the
sum limit across all pins (the latter is often overlooked!). If the LED lies above it, it needs a
transistor (Chapter 76). \textbf{The lesson:} Every question has its section --- pin capability →
pinout, bit meaning → register, physical limit → Electrical Characteristics. The datasheet
answers almost every firmware question \emph{at once}, if you know where to look. Guessing is always the
slower way.
\end{loesung}

The datasheet says what the chip can do. What it really *does* in your own setup it does not reveal ---
that is shown only by the tool at the running device. How you watch the firmware at work and where
the simulator ends and the real hardware begins is clarified by the next chapter.
