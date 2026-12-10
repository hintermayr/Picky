# 58 I²C in Detail: Two Wires for Many

\epigraph{“Thrift in wires is bought with wealth in rules.”}{--- Mammut}

SPI buys speed with lines; I²C turns the bargain around. With only *two* wires
--- one data, one clock line --- a master addresses any number of participants,
each via a unique *address*. This stinginess with lines demands a refined
protocol: start and stop conditions, addressing, acknowledgments. Chapter 27 used
I²C; here we take the protocol apart condition by condition.

## Two lines, open and pulled up

I²C (*Inter-Integrated Circuit*) needs exactly two signals:

- **SDA** --- *Serial Data*: the data line.
- **SCL** --- *Serial Clock*: the clock, mostly from the master.

Both are *open-drain*: a participant can actively pull the line to *low*, but no
one drives it actively to *high*. The high level is produced by a *pull-up
resistor* that pulls the line gently upward when no one holds it. That has a deep
sense: if two participants pull at the same time, *low* always wins --- there is
no short circuit, only a defined result. This property carries the whole
arbitration (more on that below).

\begin{hinweis}[The forgotten pull-ups]
The most frequent I²C error of all: the pull-up resistors are missing. Without
them the line can never become \emph{high} --- it stays hung at low, and nothing
works at all. Typical values are 4{.}7\,k$\Omega$ (at 100\,kHz) down to
1\,k$\Omega$ (at fast 400\,kHz/1\,MHz) against the supply voltage. \emph{One
pull-up each on SDA and SCL}, not per participant, but once for the whole bus.
Whoever thinks an I²C bus "dead" should check the pull-ups first of all.
\end{hinweis}

## The protocol: start, address, ACK, data, stop

An I²C transfer is a fixed sequence of conditions and bytes. The special thing:
*start* and *stop* are not bits, but *level changes of SDA while SCL is high* ---
the only moment at which SDA may otherwise never change.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  \def\hi{1.1} \def\lo{0.1}
  % SDA
  \node[pickyGray] at (-0.7,2.0) {SDA};
  \draw[pickyAccent, line width=1pt]
    (0,\hi+2)--(0.4,\hi+2)--(0.4,\lo+2)      % START: SDA faellt bei SCL high
    --(1.4,\lo+2)--(1.4,\hi+2)--(2.4,\hi+2)   % Datenbits (beispielhaft)
    --(2.4,\lo+2)--(3.4,\lo+2)                 % ACK (low vom Slave)
    --(3.4,\hi+2)--(3.9,\hi+2)                 % Stopp-Vorbereitung
    --(3.9,\lo+2)--(4.3,\lo+2)--(4.3,\hi+2)--(4.8,\hi+2); % STOP: SDA steigt bei SCL high
  % SCL
  \node[pickyGray] at (-0.7,0.5) {SCL};
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(0.6,\hi)--(0.6,\lo)--(1.0,\lo)--(1.0,\hi)--(1.6,\hi)--(1.6,\lo)--(2.0,\lo)
    --(2.0,\hi)--(2.6,\hi)--(2.6,\lo)--(3.0,\lo)--(3.0,\hi)--(3.6,\hi)--(3.6,\lo)--(4.1,\lo)--(4.1,\hi)--(4.8,\hi);
  % Marken
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (0.4,3.6)--(0.4,3.25); \node[pickyGray] at (0.4,3.8){START};
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (2.9,3.6)--(2.9,2.3);  \node[pickyGray] at (2.9,3.8){ACK};
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (4.3,3.6)--(4.3,3.25); \node[pickyGray] at (4.3,3.8){STOP};
\end{tikzpicture}
\caption{I²C signal play: START (SDA falls while SCL is high), data bits (SDA changes only while SCL is low), ACK (slave pulls SDA low), STOP (SDA rises while SCL is high).}
\end{figure}

The complete course of a transfer reads like this:

1. **START** --- the master pulls SDA to low while SCL is high. The bus is now
   occupied.
2. **Address + R/W** --- seven address bits, then one bit for *read* (1) or
   *write* (0). Thus 7 bits address up to 112 devices (some addresses are
   reserved).
3. **ACK** --- the *addressed* slave pulls SDA to low on the ninth clock cycle
   and confirms: "I am here." If SDA stays high (*NACK*), no one responds --- the
   address was wrong or the device is missing.
4. **Data bytes** --- eight bits each, every one acknowledged by the receiver
   with ACK/NACK.
5. **STOP** --- the master lets SDA rise to high while SCL is high. The bus is
   free.

\begin{hinweis}[The address is shifted --- an eternal source of error]
Datasheets give I²C addresses sometimes as a 7-bit value (say \texttt{0x48}),
sometimes already as an 8-bit "write address" (\texttt{0x90}) --- and thereby
confuse generations of developers. Picky's HAL expects in
\texttt{hal\_i2c\_start(addr\_rw)} the \emph{finished} 8-bit form: the 7-bit
address shifted one to the left, the lowest bit is R/W. From \texttt{0x48} thus
becomes \texttt{(0x48 << 1) | 0} = \texttt{0x90} to write, \texttt{0x91} to read.
If you miscalculate here by this one bit, the device answers with NACK --- and
you search in the completely wrong spot.
\end{hinweis}

## Clock stretching: the slave asks for time

I²C has an elegant mechanism when a slave does not keep pace: it may *hold SCL
itself at low* after the master has let go of the clock. Because SCL is
open-drain (only low wins), the master then *waits* automatically until the slave
releases SCL again. This is called *clock stretching* --- the slave "stretches"
the clock to gain time, say while a measurement runs or an EEPROM writes.

\begin{hinweis}[Clock stretching breaks bit-banging]
Whoever rebuilds I²C by hand (bit-banging, Chapter 59) must, after releasing SCL,
\emph{check} whether SCL really became high --- and otherwise wait. If you forget
that, the master clocks over a still-working slave and reads garbage. Hardware
I²C modules handle the waiting themselves; the soft reconstruction must do it
deliberately. It is the reason why clean bit-bang I²C is surprisingly tricky.
\end{hinweis}

## Several masters: arbitration without collision

I²C even permits *several masters* on one bus --- and resolves collisions
elegantly via the same open-drain property. If two masters begin to send at the
same time, each writes its bits and *reads the line along at the same time*. If
master A writes a 1 (lets go of SDA, pull-up pulls high) but master B a 0 (pulls
low), then *low wins* --- and master A *sees* a 0 on the line even though it
wanted a 1. By this it recognizes: "I have lost" --- and withdraws immediately,
without a byte being lost. The winner notices nothing of all this and sends on
undisturbed. This *lossless arbitration* is one of the most beautiful ideas of
bus technology.

\begin{aufgabe}[Read a register value from an I²C sensor]
A temperature sensor has the 7-bit address \texttt{0x48}. You read its
temperature register (register pointer \texttt{0x00}) in two phases: first
\emph{write} to the sensor which register you want, then \emph{read} from it.
Sketch the sequence of START, addresses, ACK and STOP with the HAL. Why do you
need \emph{two} START conditions (the second a "repeated start") and not a STOP
in between?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
hal_i2c_start((0x48<<1)|0);   /* START + write address 0x90 */
hal_i2c_write(0x00);          /* register pointer: "I want register 0" */
hal_i2c_start((0x48<<1)|1);   /* REPEATED START + read address 0x91 */
uint8_t hi = hal_i2c_read(1); /* read first byte, with ACK (one more follows) */
uint8_t lo = hal_i2c_read(0); /* read second byte, with NACK (last byte) */
hal_i2c_stop();               /* STOP */
\end{verbatim}
The "repeated start" (a second START \emph{without} a prior STOP) is decisive: a
STOP would free the bus, and in a system with several masters another could push
in between --- then you would read the register of a foreign access. The repeated
start \emph{keeps the bus occupied the whole time} and binds "say which register"
and "read it" into an inseparable transaction. Notice also the ACK/NACK on
reading: the master acknowledges every byte that is \emph{not} yet the last with
ACK; the \emph{last} with NACK --- thus it tells the slave "enough, stop sending."
\end{loesung}

With I²C we have the counterpart to SPI: few lines, much protocol. Both buses use
dedicated hardware in the chip. The next bus manages with even less --- a single
wire --- and shows us for that an art we have so far avoided: building the
protocol on foot, bit by bit and microsecond by microsecond.
