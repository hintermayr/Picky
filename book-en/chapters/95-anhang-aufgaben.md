# Appendix F --- Exercises and Solutions

\epigraph{“One does not learn a craft by reading about it, but by getting one's hands dirty.”}{--- Mammut}

Every chapter of this book closed with a workshop or an exercise. Beyond those, this appendix
gathers a large collection of exercises, ordered by topic, each with
a worked solution. Work on them yourself first --- the solution gives itself away only
once you have dared your own attempt. The solutions are deliberately detailed: they
explain not only *what*, but *why*, for in the why lies understanding.

\begin{hinweis}[How to work with this appendix]
Cover the solution and try honestly. If you get stuck, read
only the first sentence of the solution as a nudge and try again. Only when it will not go
at all, read the whole solution --- and then write it out \emph{from memory}
yourself once more. Knowledge that went through your own fingers stays.
\end{hinweis}

## F.1 The language C for the machine

\begin{aufgabe}[F.1.1 --- Choosing the right width]
A counter is to hold values from 0 to 1000 and climb by one every millisecond. A
colleague declares it as \texttt{int}. What is wasteful about that on an 8-bit PIC,
what would be too \emph{tight}, and which type is right? What happens on overflow?
\end{aufgabe}

\begin{loesung}
\texttt{int} is on many 8-bit PICs 16 bits wide --- that is enough for 1000, but it is
\emph{signed} and thus needless: a counter is never negative. \texttt{uint8\_t} (0\dots255)
would be too \emph{tight} --- at 1000 it would overflow. Right is \texttt{uint16\_t}: unsigned,
16 bits, range 0\dots65535, covers 1000 comfortably. On overflow of an \texttt{unsigned}
C reckons \emph{modulo}: after 65535 comes 0 again --- defined and predictable (unlike
signed overflow, which is \emph{undefined behaviour}, Chapter 11). The lesson: choose the
narrowest \emph{sufficient} width, unsigned where no minus occurs, and consider the
overflow consciously.
\end{loesung}

\begin{aufgabe}[F.1.2 --- Building a bit mask]
Write an expression that, in a \texttt{uint8\_t} variable \texttt{flags}, sets
bits 1 and 4, clears bit 7 and toggles bit 0 --- all in a readable sequence,
without touching the remaining bits.
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
flags |=  (1u << 1) | (1u << 4);   /* set bits 1 and 4      */
flags &= ~(1u << 7);               /* clear bit 7           */
flags ^=  (1u << 0);               /* toggle bit 0          */
\end{verbatim}
Three tools, three tasks: \texttt{|=} with a mask \emph{sets}, \texttt{\&=} with
the \emph{negated} mask \emph{clears}, \texttt{\textasciicircum=} \emph{flips}. The
\texttt{u} suffix (\texttt{1u}) makes the constant \texttt{unsigned} --- cleaner for
shift operations. The key is the \texttt{\~} on clearing: \texttt{\~(1u<<7)} is
\texttt{11111111b} with a zero at position 7, and an AND with it leaves everything standing except
bit 7. So each operation touches \emph{only} its bits --- exactly the discipline that
register work demands (Chapter 12).
\end{loesung}

\begin{aufgabe}[F.1.3 --- Pointer or value?]
Why does \texttt{void tausche(int a, int b)} not change the caller's values, and how
does one write a function that \emph{really} swaps two variables?
\end{aufgabe}

\begin{loesung}
C passes \emph{by value} (Chapter 14a): \texttt{tausche} gets \emph{copies} of
\texttt{a} and \texttt{b} and swaps only those --- the originals stay untouched. One
needs the \emph{addresses}:
\begin{verbatim}
void tausche(int *a, int *b) {
    int t = *a;  *a = *b;  *b = t;
}
/* Call: tausche(&x, &y); */
\end{verbatim}
Through the pointers \texttt{a} and \texttt{b} the function reaches the \emph{originals}.
\texttt{*a} reads/writes the cell that \texttt{a} points to. That is the standard pattern
to hand a result “to the outside” when the return value does not suffice --- and the
reason why so many HAL functions take pointers (Chapter 15a).
\end{loesung}

## F.2 Peripherals and time

\begin{aufgabe}[F.2.1 --- Computing a baud rate]
A PIC runs at \texttt{F\_CPU} = 8\,MHz. The UART uses (in simple mode) the divider
\texttt{BRG = F\_CPU / (16 × baud) − 1}. Which \texttt{BRG} value do you need for
9600\,baud, and how large is the actual error against the desired baud rate?
\end{aufgabe}

\begin{loesung}
\texttt{BRG = 8000000 / (16 × 9600) − 1 = 8000000 / 153600 − 1 = 52{.}08... − 1}. Since
\texttt{BRG} must be an integer, one rounds to \textbf{51} (or 52). With \texttt{BRG=51}
the real baud rate works out to \texttt{8000000 / (16 × (51+1)) = 8000000 / 832 =
9615{.}4\,baud}. The error: $(9615{.}4 - 9600)/9600 \approx +0{.}16\,\%$ --- far below the
critical 2-\% limit (Chapter 56), so unproblematic. The lesson: integer
rounding always produces a small error; one computes it and checks whether it stays in the
safe range. Odd crystals (3{.}6864\,MHz) hit common baud rates with
\emph{zero} error --- which is why they are popular for serial communication.
\end{loesung}

\begin{aufgabe}[F.2.2 --- Choosing a timer tick]
A timer is to produce a tick every 10\,ms. The timer counts with \texttt{F\_CPU/4} =
2\,MHz input clock and has a prescaler (1, 2, 4, \dots, 256) as well as a 16-bit counter.
Which combination of prescaler and reload value hits 10\,ms, and why does one need the
prescaler at all?
\end{aufgabe}

\begin{loesung}
In 10\,ms the timer at 2\,MHz without prescaler counts $2\,000\,000 \times 0{.}01 = 20\,000$
steps. That just about fits into 16 bits (max 65535) --- here even prescaler
1 suffices, and one loads the counter so that it overflows after 20\,000 steps (say from
$65536-20000 = 45536$ upward). If one needed a \emph{slower} tick (e.g. 1\,s =
2\,000\,000 steps), that would \emph{not} fit into 16 bits --- then the \textbf{prescaler}
divides the input clock beforehand: with prescaler 64 it would be only $2\,000\,000/64 \times 1 =
31\,250$ steps, which fit. That is exactly \emph{what} the prescaler is for: it stretches the
time range of a too-short counter, at the cost of fine resolution. The choice is always a
trade-off between reach (large prescaler) and precision (small prescaler).
\end{loesung}

\begin{aufgabe}[F.2.3 --- Debouncing without \texttt{delay}]
A pushbutton bounces: on pressing, the signal flickers for a few milliseconds. A naive solution
is \texttt{if (taste) \{ hal\_delay\_ms(20); if (taste) ... \}}. Why is the \texttt{delay}
in the main loop bad, and how does one debounce time-based without blocking?
\end{aufgabe}

\begin{loesung}
The \texttt{hal\_delay\_ms(20)} \emph{blocks} the whole loop for 20\,ms --- during this
time nothing else reacts anymore (no other button, no timer, no UART). In a
device with several tasks that is untenable. Better: time-based with a timer tick
(Chapter 35). One remembers the last stable state and when it last changed:
\begin{verbatim}
if (taste_roh != letzter_roh) { letzter_roh = taste_roh; zeit = jetzt(); }
else if (jetzt() - zeit > 20 /*ms*/ && taste_stabil != taste_roh) {
    taste_stabil = taste_roh;      /* adopt only after 20ms of quiet */
}
\end{verbatim}
The trick: every change restarts a clock; only when the signal has been \emph{quiet for 20\,ms}
does it count as real. Meanwhile the loop keeps turning freely and can attend to other things.
This is how one decouples \emph{measuring time} from \emph{waiting} --- the basic principle of
non-blocking firmware.
\end{loesung}

## F.3 Interfaces and buses

\begin{aufgabe}[F.3.1 --- Determining the SPI mode]
A datasheet shows: the clock rests \emph{high}, and the data are latched on the
\emph{falling} (first active) edge. Which SPI mode (0--3) is that, and
which CPOL/CPHA values belong to it?
\end{aufgabe}

\begin{loesung}
Clock rests high $\Rightarrow$ \textbf{CPOL = 1}. Latching on the \emph{first} active
edge $\Rightarrow$ \textbf{CPHA = 0}. That is \textbf{mode 2} (the modes count as
$2\cdot\text{CPOL} + \text{CPHA}$, so $2\cdot1+0 = 2$). What matters is the way of thinking: from the
two datasheet statements “rest level” and “active edge” one reads CPOL and CPHA directly,
and from them follows the mode. If one sets master and slave to different modes, one
samples while the other switches --- one then reads shifted or wrong bits
(Chapter 57).
\end{loesung}

\begin{aufgabe}[F.3.2 --- Why a NACK on the last I²C byte?]
When reading several bytes from an I²C device, the master acknowledges each byte with ACK ---
except the last, which it acknowledges with NACK. What would happen if one also acknowledged the last
with ACK?
\end{aufgabe}

\begin{loesung}
The \emph{master's} ACK/NACK on reading is its message to the \emph{slave}: “ACK =
send the next byte”, “NACK = enough, I am done”. If the master also acknowledges the
last byte with ACK, the slave understands: “more” --- and prepares the \emph{next} byte,
possibly holding the data line. The master's following STOP may then miscarry
or the bus hangs. The NACK is thus \emph{not an error signal}, but the polite
“end” of a read sequence (Chapter 58). That is why \texttt{hal\_i2c\_read} takes an
ACK argument: one passes 1 for all bytes except the last, 0 for the last.
\end{loesung}

\begin{aufgabe}[F.3.3 --- CAN priority in a collision]
Two nodes transmit at the same time. Node X has the identifier \texttt{0x120}, node Y the
identifier \texttt{0x103}. Who wins the arbitration, from which bit is it decided,
and why does the winner notice nothing of the collision?
\end{aufgabe}

\begin{loesung}
In binary: \texttt{0x120 = 001 0010 0000}, \texttt{0x103 = 001 0000 0011} (11 bits). From the left
(MSB first) they are equal, up to the bit where X has a \texttt{1} and Y a \texttt{0} ---
that is the bit with value \texttt{0x20} (Y has 0 there, X has 1). There Y writes a
\emph{dominant} 0, X a \emph{recessive} 1; the 0 wins (Chapter 60), X sees on the
bus a 0 instead of its 1 and recognizes: “lost”, and falls silent. \textbf{Y wins},
because its identifier is \emph{smaller} (\texttt{0x103 < 0x120}). The winner Y notices
nothing, because \emph{every} one of its bits finds itself on the bus exactly as it
wrote it --- to it the transmission looks entirely normal. That is the beauty of
CAN arbitration: lossless, without repetition, and the smallest number (highest priority)
always wins.
\end{loesung}

\begin{aufgabe}[F.3.4 --- 1-Wire: the reset schedule]
Why does \emph{every} 1-Wire transaction begin with a reset pulse, and what does the master learn
from the presence pulse that follows it? What does it mean when \emph{no} presence pulse comes?
\end{aufgabe}

\begin{loesung}
The reset pulse (master pulls $\sim$480\,µs low) puts all devices on the bus into a
defined initial state --- no matter what happened before. The \emph{presence pulse} (a device
then pulls low briefly itself) is the answer “I am here and ready”. If the master sees
this low, it knows: at least one device hangs on the wire and has understood the reset ---
only then does it send commands. \emph{No} presence pulse (the line stays high) means: no
device connected, cable break, or wrong wiring/pull-up. The reset is thus
at once \emph{synchronization} and \emph{presence check} --- which is why it stands compulsorily
at the start of every transaction (Chapter 59). A 1-Wire driver that checks the presence pulse
recognizes at once whether anyone answers at all.
\end{loesung}

## F.4 Under the hood: assembler and compiler

\begin{aufgabe}[F.4.1 --- Predicting a listing]
What does a good compiler produce for \texttt{x = x * 4;} on a PIC (integer
\texttt{x})? For \texttt{y = y / 3;}? Why does it treat the two so differently?
\end{aufgabe}

\begin{loesung}
\texttt{x * 4} becomes \textbf{two left-shift instructions} (\texttt{x << 2}) --- multiplication
by a power of two is strength reduction (Chapter 65), extremely cheap. \texttt{y / 3}
on the other hand is \emph{not} a power of two: the compiler cannot shift and produces either
a true division subroutine call (expensive, many cycles) or --- for a fixed divisor ---
a tricky “multiply-and-shift” code with a magic constant, which
performs the same division without a true division instruction. The difference: powers of two are
in binary “for free” (only shifting), other divisors are not. The lesson for hot loops:
if you may choose the divisor/factor, choose a power of two --- then the chip reckons
almost for nothing.
\end{loesung}

\begin{aufgabe}[F.4.2 --- The vanishing \texttt{volatile}]
A program waits with \texttt{while (!(PIR1 \& 0x20));} for a UART flag. With
optimization it runs into an endless loop, although the flag has long been set. What is
the cause and the fix?
\end{aufgabe}

\begin{loesung}
Without \texttt{volatile} the optimizer assumes that \texttt{PIR1} \emph{does not change
by itself} --- so it reads it \emph{once} into a register, tests, and then spins
forever with that one old value (Chapter 65). The flag flips in the real hardware, but
the compiler never looks again. The fix: the register must be \texttt{volatile}
--- in the manufacturer headers it normally is, but if one accesses it oneself over a
pointer, one must announce it: \texttt{volatile uint8\_t *pir1 = ...;} Then the
compiler reads freshly from the register on \emph{every} loop pass, and the loop ends
as soon as the flag comes. That is the most classic of all firmware errors: a wait loop
on a hardware flag without \texttt{volatile}.
\end{loesung}

## F.5 Programming with Picky

\begin{aufgabe}[F.5.1 --- Planning a processor switch]
A finished project, written only against the HAL, is to move from a \texttt{PIC16F877A}
to a \texttt{PIC24}. Which steps does Picky take off your hands, and which \emph{three}
things must \emph{you} check after the switch, even though \texttt{main.c} stays unchanged?
\end{aufgabe}

\begin{loesung}
Picky takes off your hands (Chapter 49): switching the compiler (XC16), setting the flash tool
to \texttt{ipecmd}, choosing the family switch \texttt{-DPICKY\_FAMILY\_PIC24}, clearing the
build folder (old 8-bit objects out) and converting an open configurator. \emph{You} check
three things that are \emph{not} portable: \textbf{(1) Clock} --- the PIC24 has different
oscillator/PLL options; reconsider \texttt{F\_CPU} and fuses. \textbf{(2) Legs} --- an
ADC channel or UART pin lies physically elsewhere on the new package; reassign it over the
configurator. \textbf{(3) Resources/registers} --- every place in the code that touched a
register \emph{directly} (not over the HAL) is family-bound and must be adapted. The
\emph{logic} in \texttt{main.c} stays; the \emph{hardware binding} is to be checked.
\end{loesung}

\begin{aufgabe}[F.5.2 --- Configurator instead of registers]
On a PIC32C you want to set up a UART on particular legs, without a single
register line. Which steps do you go through in the hardware configurator, what is created in the process, and
how does the HAL find your choice?
\end{aufgabe}

\begin{loesung}
In the configurator (Chapter 48): enable UART, choose a SERCOM, give the TX and RX leg in the
form \texttt{PAxx/function}, set clock source/baud rate, press \emph{Generate}.
In the process \texttt{picky\_board.h} is created with \texttt{\#define} lines like
\texttt{PICKY\_UART\_SERCOM 3} and the leg macros. The HAL finds this file \emph{by
itself}: in \texttt{hal.h} there is a \texttt{\#if \_\_has\_include("picky\_board.h")} that
pulls it in when present; Picky also places the folder with the generated files into the
search path. So your \texttt{\#define}s override the HAL default values, and
\texttt{hal\_uart\_init} on the next build addresses the drawn SERCOM at the
drawn legs --- entirely without a register address in your code. The bridge from the
drawing to the code is the generated header file.
\end{loesung}

\begin{aufgabe}[F.5.3 --- Cornering a bug in the simulator]
An LED on \texttt{RB0} does not blink. Describe how you, with Picky's simulator \&
debugger, systematically find out whether the fault lies in the pin direction, in the set bit or
in the delay --- \emph{without} hardware.
\end{aufgabe}

\begin{loesung}
Procedure (Chapter 50a): start \emph{Simulate \& Debug} --- the build runs, gpsim halts at
the beginning. \textbf{(1) Pin direction:} breakpoint after initialization; look at
\texttt{TRISB} --- is bit 0 really \texttt{0} (output)? If it is \texttt{1}, the pin stayed an input.
\textbf{(2) Set bit:} breakpoint into the loop; look at
\texttt{LATB}/\texttt{PORTB} after the “LED on” instruction --- does bit 0 actually
flip? If a \emph{different} bit flips, the bit number is wrong; if none flips at all,
the write access hits the wrong register. \textbf{(3) Delay:} if everything runs correctly,
but too fast, one checks the time base --- in the simulator one can follow the timer/clock
and see whether \texttt{hal\_delay\_ms} consumes the expected time. So one narrows
the fault down in three deliberate glances, instead of guessing --- exactly for that the
simulator is the laboratory before the hardware.
\end{loesung}

## F.6 Safety and quality

\begin{aufgabe}[F.6.1 --- Hardening a defensive function]
Harden \texttt{uint8\_t mittelwert(uint8\_t *werte, uint8\_t n)} against misuse:
what do you check at the start, how do you prevent overflow when summing, and why does
\texttt{const} make the code safer?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
uint8_t mittelwert(const uint8_t *werte, uint8_t n) {
    if (werte == NULL || n == 0U) { return 0U; }   /* check preconditions */
    uint16_t summe = 0U;                            /* wide enough for 255*255 */
    for (uint8_t i = 0U; i < n; i++) { summe += werte[i]; }
    return (uint8_t)(summe / n);
}
\end{verbatim}
Three hardenings: \textbf{(1)} The preconditions --- \texttt{NULL} pointer and \texttt{n==0}
(division by zero!) --- are caught at the start (Chapter 43). \textbf{(2)} The sum
is \texttt{uint16\_t}, not \texttt{uint8\_t}: 255 values of 255 each give up to 65025, which
would overflow in 8 bits (Chapter 11). \textbf{(3)} \texttt{const uint8\_t *werte} tells compiler
and reader that the function only \emph{reads} the input, and makes every accidental
write access fly up as an error (Chapter 15a). Defensive firmware means: distrust every input,
check every intermediate value for overflow, pin down intentions in the type.
\end{loesung}

\begin{aufgabe}[F.6.2 --- MISRA: checking one line]
Object to \texttt{if (x = berechne()) tue\_etwas();} in the spirit of MISRA and
rewrite it safely. Which classic error probably lies behind it?
\end{aufgabe}

\begin{loesung}
Two objections: \textbf{(1)} \texttt{x = berechne()} is an \emph{assignment} in a
condition --- almost always a typo for the \emph{comparison} \texttt{x == berechne()}
(or, if the assignment is intended, extremely unclear). \textbf{(2)} The \texttt{if} has
\emph{no braces}. Safe:
\begin{verbatim}
x = berechne();
if (x != 0)
{
    tue_etwas();
}
\end{verbatim}
The assignment is pulled out of the condition (clearly visible), the test is made explicit
(\texttt{!= 0} instead of implicit “true/false” conversion), and the braces prevent the
notorious dangling-else mishap (Chapter 66). The classic error behind it is the
confusion of \texttt{=} and \texttt{==} --- one of the oldest C pitfalls, which MISRA
eradicates precisely through the ban on assignments in conditions. (Some compilers warn
too; MISRA turns it into a rule.)
\end{loesung}

## F.7 Firmware at large: architecture

\begin{aufgabe}[F.7.1 --- Rescuing a blocking task]
In a cooperative scheduler (Chapter 67) one task halts the whole device:
\texttt{void piepsen()\{ ton\_an(); hal\_delay\_ms(200); ton\_aus(); \}}. Rewrite it
non-blocking, so that the tone sounds for 200\,ms, but the loop keeps running meanwhile.
What is the general blueprint of every such transformation?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
void piepsen(void) {
    static enum { AUS, KLINGT } z = AUS;
    static uint16_t start;
    switch (z) {
    case AUS:    /* started from outside by an event */ break;
    case KLINGT: if ((uint16_t)(millis() - start) >= 200) { ton_aus(); z = AUS; } break;
    }
}
void piepsen_starten(void) { ton_an(); start = millis(); z = KLINGT; }
\end{verbatim}
The general blueprint is always the same (Chapter 67): \textbf{(1)} decompose the flow into states,
\textbf{(2)} replace each \texttt{delay} by “remember the start time” plus “on each call
check whether the deadline is up”, \textbf{(3)} save the state in \texttt{static} variables
across the calls. So “wait” becomes “look in and return at once”. This
transformation is the core competence of cooperative firmware --- it turns every blocking
sequence into a polite co-tenant of the loop.
\end{loesung}

\begin{aufgabe}[F.7.2 --- Is DMA worth it?]
An SPI display gets a full frame of 1024 bytes 60 times per second. Without DMA the
CPU pushes each byte individually (assume 20 cycles per byte including waiting for SPI). At 48\,MHz:
what share of the computing time does the pushing devour --- and does that justify DMA (Chapter 68)?
\end{aufgabe}

\begin{loesung}
Per second: $60 \times 1024 = 61\,440$ bytes, at 20 cycles $= 1\,228\,800$ cycles. At 48\,MHz
that is $1\,228\,800 / 48\,000\,000 \approx 2{.}6\,\%$ --- in itself not much, but it
\emph{blocks} the CPU in bursts: during the 1024 bytes it can do nothing else, and that
60 times per second. With DMA the CPU sets up the transfer once and is then free; only one
interrupt per full frame arises. \textbf{Justification:} it is not the 2{.}6\,\%
average that make DMA worthwhile, but the \emph{responsiveness}: without DMA a
time-critical task (a control loop, a button) may get stuck behind the image transfer. DMA
is clearly worthwhile here, because it keeps the CPU free for what is urgent --- the average value hides
the bursts.
\end{loesung}

\begin{aufgabe}[F.7.3 --- The bootloader's jump]
Why may a bootloader set the “firmware valid” marker only \emph{after} a successful
CRC check, and not already on receiving the last byte? What would otherwise go wrong on a
power failure (Chapter 70)?
\end{aufgabe}

\begin{loesung}
If the bootloader set the marker already on receiving the last byte, “valid” would mean
only “I received something” --- not “it is complete and unfalsified”. If the
power failed \emph{during} the flash writing (which, after all, takes byte by byte and happens only after
reception, or in parallel), a \emph{half} firmware would stand in the flash, but the marker
would say “valid” --- and on restart the bootloader would jump into the broken image, which
crashes. If one instead sets the marker only after the CRC over the \emph{written}
flash is correct, “valid” really means “complete and correct in the flash”. Any abort
before that leaves the marker unset, the bootloader stays in update mode, and one repeats.
The order “write $\to$ check $\to$ only at the very last declare valid” is the
whole secret of fail-safety (Chapter 70).
\end{loesung}

\begin{aufgabe}[F.7.4 --- Naming the right filter]
A sensor delivers mostly clean values, but now and then a completely wrong single value, and
additionally a slight continuous noise. Which \emph{combination} of filters (Chapter 73)
treats both problems, and in which order does one apply them?
\end{aufgabe}

\begin{loesung}
Both problems demand \emph{different} filters: the isolated outlier a
\textbf{median filter} (it throws out extreme values), the continuous noise a
\textbf{mean or IIR filter} (it smooths). The \emph{order} matters:
\textbf{median first, then smoothing}. For if the smoothing ran first, it would spread the
outlier over several outputs before the median could catch it --- the error would already be
“smeared”. The median \emph{up front} removes the outlier \emph{entirely}, before it does
damage; the following smoothing then sees only the clean, slightly noisy signal
and averages the noise away. “First remove outliers, then smooth” is the
standard pipeline of robust sensor processing.
\end{loesung}

## F.8 Actuators, display, time, user interface

\begin{aufgabe}[F.8.1 --- Assigning the PID terms]
Assign each symptom the missing or overdone PID term (Chapter 76): (a) the
controlled variable stays just short of the setpoint; (b) it oscillates wildly up and down; (c) it
overshoots the target strongly before it settles.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Stays just short of the setpoint:} the \textbf{I term} is missing. Pure P needs a
residual error to produce any control output at all --- the integral removes this residual.
\textbf{(b) Oscillates wildly:} too much \textbf{P} (or too little D). A too strong
P term overcorrects constantly and swings around the target; some \textbf{D} damps it.
\textbf{(c) Overshoots:} too little \textbf{D}. The D term brakes the control output when the
actual value approaches the setpoint quickly, and so prevents the overshoot. Memory aid: P is the force, I
the patience (fetches the residual), D the caution (brakes before the target). Each symptom reveals which
of the three is missing or overdone --- and the systematic tuning (first P, then D against
oscillation, then I against residual error) follows exactly this assignment.
\end{loesung}

\begin{aufgabe}[F.8.2 --- Multiplexing mathematics]
A 6-digit seven-segment display is multiplexed (Chapter 75); each digit is shown for 1\,ms.
How high is the refresh rate per digit, and how bright does each digit glow
compared to a continuously powered one --- and why?
\end{aufgabe}

\begin{loesung}
One pass through 6 digits lasts $6 \times 1\,\text{ms} = 6\,\text{ms}$, so each digit is
refreshed $1/0{.}006 \approx 167$ times per second --- far above the flicker limit, the picture
stands. On brightness: each digit glows only \emph{one sixth} of the time (duty cycle
1:6), and so is on average roughly \textbf{six times dimmer} than a continuously powered one --- because
the mean brightness of an LED is proportional to the on-time. If one wants the
same perceived brightness, one must raise the \emph{current} accordingly during the on-phase
(the LED tolerates more for a short time), or one accepts the lower brightness.
That is the basic compromise of multiplexing: few legs against lower brightness.
\end{loesung}

\begin{aufgabe}[F.8.3 --- The Year-2038 problem]
Why does a 32-bit seconds counter since 1970 overflow in the year 2038, and which two ways out are
there for a device meant to run for 30 years (Chapter 77)?
\end{aufgabe}

\begin{loesung}
A \texttt{uint32\_t} holds $2^{32} - 1 \approx 4{.}29$ billion. In seconds that is about
136 years --- counted from 1970 the supply is exhausted around 2106; the \emph{signed}
32-bit counter (\texttt{int32\_t}), as used by classic Unix systems, overflows already at
$2^{31}$ seconds, so at the start of 2038 --- after which time goes negative and jumps into the
past. Two ways out: \textbf{(1)} use a \textbf{64-bit counter} (\texttt{uint64\_t})
--- it lasts for billions of years, but costs more memory and computing time on the
8-bit PIC. \textbf{(2)} Choose a \textbf{later epoch} (say 2000 instead of 1970) and/or
take \texttt{uint32\_t} instead of \texttt{int32\_t} --- that pushes the overflow far beyond the
device lifetime. For a 30-year device the 64-bit counter is the cleanest choice; where
memory is tight, an unsigned counter from a modern epoch suffices. The lesson: check the
time range against the device lifetime \emph{before} the design --- overflows that seem
decades away do arrive with long-lived firmware.
\end{loesung}

\begin{aufgabe}[F.8.4 --- Reading rotary-encoder direction]
A rotary encoder delivers the quadrature signals A and B (Chapter 78). You evaluate on each
\emph{rising edge of A}. How do you determine the direction of rotation from this, and why does
the level of A alone not suffice?
\end{aufgabe}

\begin{loesung}
On each rising edge of A one reads the \emph{level of B}: if B is then \texttt{low},
the encoder turns in one direction; if B is \texttt{high}, in the other. The reason: in
quadrature A and B lead each other by 90° --- \emph{which} leads depends on the
direction of rotation. At the moment of the A edge B is therefore in one direction already
switched, in the other not yet --- its level betrays the direction. \textbf{A alone
does not suffice}, because A produces the same edges in \emph{both} directions of rotation; only the
\emph{relation} to B (who leads whom) carries the direction information. A single
signal can only report “it is moving”, never “whither” --- for that it needs the two offset
tracks of quadrature. (In practice one additionally debounces or uses a state table,
so that the bouncing at the detents does not count as false steps.)
\end{loesung}

\begin{aufgabe}[F.8.5 --- RTOS or not?]
A device has three tasks: an LED animation (uncritical), a UART console (uncritical)
and a safety cutoff that must react to a signal \emph{guaranteed within 1\,ms}, no matter what
else runs. Does it need an RTOS (Chapter 79) --- and if yes/no, how do you implement
the hard deadline?
\end{aufgabe}

\begin{loesung}
One does \emph{not necessarily} need a whole RTOS, but one needs \textbf{preemption} for the
one hard task. Two clean solutions: \textbf{(1) Without RTOS:} put the safety cutoff into
a \emph{high-priority interrupt} (Chapter 22) --- it interrupts everything else and reacts
in microseconds, independently of what the cooperative loop is just doing. LED and console
run cooperatively in the main loop (Chapter 67). That is the leaner, usually better
choice, when there is only \emph{one} hard task. \textbf{(2) With RTOS:} the cutoff as a
task with the \emph{highest priority}, which the RTOS pulls ahead of the others at any time. Worthwhile when there are
\emph{several} competing hard tasks. Here, though, it is only one --- so the
high-priority interrupt is the appropriate answer, without the RAM and complexity price of an RTOS
(Chapter 79). The lesson: “hard deadline” means “preemption needed”, but preemption is
available cheaply as an interrupt too --- a whole RTOS is justified only by the \emph{multitude}
of competing hard deadlines.
\end{loesung}

## F.9 The analog reality and the product

\begin{aufgabe}[F.9.1 --- Resolution against noise]
A 12-bit ADC measures against a 3{.}3-V reference. How large is a single digit (LSB) in
millivolts? The signal is noisy by $\pm 3$\,mV. How many of the 12 bits are under these
circumstances actually \emph{meaningful}, and what does it gain to average several measurements
(Chapter 80)?
\end{aufgabe}

\begin{loesung}
One LSB is $3{.}3\,\text{V} / 2^{12} = 3300\,\text{mV} / 4096 \approx \mathbf{0{.}806\,mV}$.
The noise of $\pm 3$\,mV is thus almost \emph{four digits} wide --- the lowest roughly
2\,bits only “jitter” with the noise and carry no real information. \emph{Meaningful}
are thus about 10 of the 12 bits; to pretend the full 12 would be self-deception (Chapter 80).
\textbf{Averaging helps:} the mean of $N$ independent measurements lowers the noise by
$\sqrt{N}$ --- 16 measurements averaged halve it twice (factor 4), one wins back roughly 2\,bits
of effective resolution (“oversampling”). The price is time: measuring 16-fold takes
16 times as long, and the method helps only against \emph{random} noise, not against a
systematic offset. The lesson: the nominal bit count is an upper bound; the real noise
determines how many of them one may believe --- and averaging buys resolution with time.
\end{loesung}

\begin{aufgabe}[F.9.2 --- Tracking down a ground loop]
A device measures a temperature sensor cleanly --- until the strong motor on the same board
starts up, then the reading jumps. Which effect lies behind it, and how does one defuse it
through \emph{wiring layout} rather than through software (Chapters 81, 82)?
\end{aufgabe}

\begin{loesung}
The motor current flows over the common ground line and produces at its resistance a
\emph{voltage drop} --- the “ground point” of the sensor is then no longer the same zero as
that of the ADC. This fluctuating offset adds to the measurement signal: a classic
\textbf{ground loop} or common impedance (Chapter 82). Software can scarcely cure this, because
the error arises \emph{before} the ADC. The remedy lies in the layout: \textbf{star ground}
--- sensor ground and motor ground meet at \emph{one} point (at the power supply), so that the
motor current does not flow through the sensor ground; \textbf{separate power and signal ground};
short, thick power lines; the decoupling capacitor close to the motor driver. Only when the
wiring is right does an additional averaging against residual noise help. The lesson: analog
errors are fought where they arise --- in the copper ---, not afterward in the code (Chapter 81).
\end{loesung}

\begin{aufgabe}[F.9.3 --- Computing a two-point calibration]
A sensor is to be calibrated linearly. At 0\,°C the ADC delivers the raw value 512, at
100\,°C the raw value 3600. Set up the conversion raw value\,→\,temperature, and give the
temperature for the raw value 2000 (Chapter 83).
\end{aufgabe}

\begin{loesung}
Two points fix a straight line $T = m \cdot (\text{raw} - r_0) + T_0$. Slope:
$m = (100 - 0)\,°C / (3600 - 512) = 100 / 3088 \approx 0{.}03239\,°\text{C/digit}$. With the
zero point $r_0 = 512$, $T_0 = 0$\,°C this becomes $T = 0{.}03239 \cdot (\text{raw} - 512)$. For
roh $= 2000$: $T = 0{.}03239 \cdot (2000 - 512) = 0{.}03239 \cdot 1488 \approx \mathbf{48{.}2\,°C}$.
\textbf{Implementation on the PIC:} on a chip without an FPU one reckons this in fixed-point (Chapter 53)
or stores $m$ as a fraction (numerator/denominator: $100/3088$) and computes
$T = (\text{raw} - 512) \cdot 100 / 3088$ as an integer --- first multiply, then divide, with a
wide intermediate type against overflow. The two measurement points and the straight-line equation are the whole
core of the two-point calibration; the $r_0$ and $m$ determined on the line one puts into the NVM
(Chapters 83, 87).
\end{loesung}

\begin{aufgabe}[F.9.4 --- Why both sensors?]
Explain in your own words why a complementary filter of gyroscope \emph{and}
accelerometer delivers a better attitude than either sensor alone, and what the
blend constant (around 0{.}98) controls (Chapter 84).
\end{aufgabe}

\begin{loesung}
Each sensor is strong where the other is weak: the \textbf{gyroscope} is in the short term
calm and precise, but \emph{drifts} slowly away, because its small measurement error is integrated
up. The \textbf{accelerometer} is correct in the long term (it “feels” gravity),
but in the short term noisy and disturbed by every movement. The complementary filter takes from the
gyro the \emph{fast} changes (high-pass) and from the accel the \emph{slow} correction
(low-pass): $\text{winkel} = 0{.}98 \cdot (\text{winkel} + \text{gyro}\cdot dt) + 0{.}02 \cdot
\text{accel}$. So the result stays calm \emph{and} drift-free --- the strengths of both without their
weaknesses. The \textbf{blend constant} controls \emph{how fast} the accel correction catches up to the
gyro drift: a higher accel share (0{.}95) corrects faster, but lets more noise and
movement disturbance through; a higher gyro share (0{.}99) is calmer, but drifts longer. One sets it
according to the application --- that is the whole art of this simple, robust filter (Chapter 84).
\end{loesung}

\begin{aufgabe}[F.9.5 --- Memory for the hour counter]
An operating-hours counter is to be saved every minute and survive the device for ten years.
A colleague wants to use the internal EEPROM for it. Reckon out whether that goes well, and name
the two better solutions (Chapter 85).
\end{aufgabe}

\begin{loesung}
Ten years are $10 \times 365 \times 24 \times 60 \approx 5{.}26$ million minutes --- so
a good 5 million writes \emph{to the same cell}, if one stubbornly writes to one address.
EEPROM, however, holds only about 100\,000 to 1\,000\,000 cycles per cell (Chapter 85) --- the cell
would be \emph{worn out} after about one to ten years, depending on the type often much too early. So it does
\textbf{not} go well. Two better solutions: \textbf{(1) FRAM} --- it tolerates practically
unlimited write cycles ($\sim 10^{12}$) and solves the problem directly and carefree.
\textbf{(2) Wear leveling in the EEPROM/flash} --- write the value in turn over many addresses, find the
newest by sequence number; spread over e.g. 100 cells, the load per cell drops
to one hundredth and stays in the safe range. Additionally: only write when the value has
\emph{changed}. The lesson: reckon write frequency $\times$ lifetime against the cycle count of the
memory \emph{before} one chooses the part --- exactly the three questions from Chapter 85.
\end{loesung}

\begin{aufgabe}[F.9.6 --- The prototype lies]
Your single prototype shows a perfect measurement. Why is that still \emph{no} proof that
the series will work, and which one measure on the production line turns scattering hardware
into a uniform product (Chapter 87)?
\end{aufgabe}

\begin{loesung}
The one prototype is a \emph{sample of size one}: it shows that the concept
works in principle, but nothing about the \textbf{part-to-part scatter} --- each chip has a somewhat
different oscillator, ADC offset, reference voltage, and the environment (temperature) comes on top. The
prototype was perhaps hit well by chance or hand-trimmed; the series shows the
full scatter (Chapter 87). The decisive measure on the line is the \textbf{calibration of each
individual device} against a known reference, whereby the individual correction values are
written into the NVM (into a \emph{separate} area, kept apart from the program, so that a
firmware update does not destroy them). The firmware reads them at startup and reckons out the
device-individual deviation --- so from 1000 scattering specimens becomes one that measures
everywhere the same and correct. The lesson: what was exact in the laboratory is manageable across the
whole series only through line calibration; “runs on the prototype” is the beginning, not the end.
\end{loesung}

## F.10 Tools, practice and protocols

\begin{aufgabe}[F.10.1 --- The right USB class]
A device is to exchange configuration commands and measurements as text with a PC over USB ---
without the user having to install a driver. Which USB device class do you choose, and
why is it the most convenient here (Chapter 89)?
\end{aufgabe}

\begin{loesung}
\textbf{CDC} (\emph{Communications Device Class}). The device reports itself as a virtual serial
port; on the PC an ordinary COM port appears, for which the operating system \emph{already} brings
a driver --- the user need install nothing. The firmware then writes and reads almost
as with the UART (Chapter 23), only over USB. That is exactly the required profile: text exchange,
no driver compulsion, simple API. Other classes fit worse: HID (keyboard/mouse) would be clumsy for
exchanging commands, MSC (mass storage) is for files, not for a command stream.
The full USB stack one does \emph{not} write oneself for this, but uses the finished
CDC stack and only fills in the descriptors --- the actual engineering achievement is the \emph{choice}
of the class, not its implementation (Chapter 89).
\end{loesung}

\begin{aufgabe}[F.10.2 --- Untangling endianness]
Device A (little-endian) sends the \texttt{uint16\_t} value 1000 (\texttt{0x03E8}) with a raw
\texttt{memcpy} over the line; device B reads the two bytes as big-endian. Which value does
B read, and what is the \emph{permanently} correct solution --- not the quick patch (Chapter 89m)?
\end{aufgabe}

\begin{loesung}
A lays \texttt{0x03E8} little-endian as bytes \texttt{0xE8}, \texttt{0x03} (least significant byte
first). B reads big-endian: \texttt{(0xE8 << 8) | 0x03 = 0xE803 = 59395}. Instead of 1000 arrives
\textbf{59395}. \textbf{The wrong patch} would be to swap the bytes on B --- that repairs only
this one field and breaks on the next. \textbf{Permanently correct:} the \emph{protocol} fixes a
fixed byte order (e.g. big-endian), and \emph{both} sides serialize
\emph{explicitly} with functions like \texttt{put\_u16\_be}/\texttt{get\_u16\_be}, instead of copying
structures raw. Then the code is independent of endianness, alignment and \texttt{int} width of the
chips involved --- and works between arbitrary devices. A raw \texttt{memcpy} over the
wire is the actual error, even if it happens to work between two identical devices
(Chapter 89m).
\end{loesung}

\begin{aufgabe}[F.10.3 --- Why the inactive bank?]
Explain why a safe remote update does \emph{not} write the new firmware directly over the running
one, but into a second (inactive) bank --- and why a CRC alone does not suffice to
rule out tampering (Chapter 89o).
\end{aufgabe}

\begin{loesung}
\textbf{Second bank:} if one wrote the new firmware directly over the single running one, then on
an abort (power gone, connection tears) a \emph{half} firmware would remain --- the device would be dead
and unreachable (\emph{bricked}). The A/B method writes the new firmware into the \emph{inactive}
bank, \emph{while} the old one keeps running, checks it fully and switches over
atomically \emph{only at the very last}. Any abort before that leaves the old bank active; the device lives
and the update is repeated. \textbf{CRC does not suffice against tampering:} a CRC detects only
\emph{random} transmission errors. An attacker who smuggles in their own firmware simply
computes the matching CRC along with it --- the device would accept the forgery as “valid”.
Against \emph{intent} only a cryptographic \textbf{signature} helps: the manufacturer signs with a
secret key, the device checks with the public one. A safe update needs \emph{both} --- CRC against chance,
signature against intent --- and the A/B method against the abort (Chapters 89o, 70, 71).
\end{loesung}

\begin{aufgabe}[F.10.4 --- Not letting the interpreter crash]
Your serial command interpreter reads lines into a buffer of fixed size. Name the
\emph{one} code place that prevents an over-long input line from bringing the device to a
crash, and explain what would happen without it (Chapter 89h).
\end{aufgabe}

\begin{loesung}
The decisive place is the \textbf{bounds check when appending each character}:
\texttt{else if (len < sizeof(zeile) - 1) \{ zeile[len++] = c; \}}. It writes a new character
\emph{only then}, when there is still room in the buffer (the reserved last byte stays for the
terminating \texttt{'\textbackslash 0'}). Excess characters of a too-long line are
\emph{discarded}. \textbf{Without this check} a too-long input would write past the array end
--- a buffer overflow that overwrites neighboring variables, corrupts the stack or brings the
device to a crash. Since an interpreter processes \emph{exclusively} inputs from outside
(and these can be arbitrarily long, empty or malicious), this bounds check is not optional,
but the ground rule of defensive firmware: never write into a buffer unchecked (Chapters 43,
72, 89h).
\end{loesung}

\begin{aufgabe}[F.10.5 --- Table, calculation or CORDIC?]
A chip without a floating-point unit is to deliver continuous sine values for a tone synthesis and
additionally, rarely, compute an angle from two legs (arctangent). Which technique for each
task, and why (Chapter 89i)?
\end{aufgabe}

\begin{loesung}
\textbf{Sine for the tone synthesis → lookup table.} The tone output needs at every
sample tick \emph{at once} and in \emph{constant} time a value; a sine table (say 256
support points per period) in the flash delivers that with a single read instruction, without any
run-time computation --- ideal for the fast, uniform tick (Chapter 89i). \textbf{Arctangent
for the angle → CORDIC} (or, if need be, a small table with interpolation). The arctangent from
two legs is laborious and occurs only \emph{rarely}; CORDIC computes it with only
shifting and adding --- without a multiplier, without floating-point and without a large table ---, which fits exactly on the
FPU-less chip. A full table over all leg combinations would, by contrast, be huge.
\textbf{The lesson:} frequent and time-critical with a small, fixed value range → table; rare and
with a large input space under tight flash → CORDIC. First estimate frequency, time demand and value range,
then choose the technique (Chapters 89i, 53).
\end{loesung}

\begin{aufgabe}[F.10.6 --- Dosing randomness correctly]
Two identical radio nodes are to each roll a random waiting time after a collision, so as not
to transmit at the same time again. After power-on, however, they collide \emph{again and again}, although
both use an LFSR pseudo-random generator. What is the error, and how does one fix it
(Chapter 89j)?
\end{aufgabe}

\begin{loesung}
The error lies in the \textbf{seed value}: both nodes start their LFSR with
the \emph{same fixed} value. A pseudo-random generator is deterministic --- with the same
seed value it produces the same sequence. So both nodes roll \emph{identical} “random”
waiting times and keep colliding. \textbf{Fix:} seed each node with something \emph{different}
--- its unique serial number/ID, the state of a free-running timer at the moment of the
first activity, or some ADC noise (Chapters 89j, 80). Then the LFSRs produce different
sequences, the waiting times differ, and the collision resolves itself. \textbf{Important:} here
a PRNG fully suffices --- it is only about \emph{difference}, not about unpredictability against
an attacker; true randomness would be wasted. The most common randomness error of all is not
a bad generator, but a \emph{missing or identical seed value} (Chapter 89j).
\end{loesung}

## F.11 Datasheet, tools and memory

\begin{aufgabe}[F.11.1 --- The dangerous confusion in the datasheet]
A colleague reads in the datasheet under the \emph{Absolute Maximum Ratings} a supply voltage
of 6{.}5\,V and concludes: “Then we can comfortably run the device at 6\,V.” Why is that a
dangerous error, and where does the right value stand (Chapter 89l)?
\end{aufgabe}

\begin{loesung}
The \textbf{Absolute Maximum Ratings} are \emph{not} the permitted operating values, but the
\emph{opposite}: the values at whose exceeding the chip takes \emph{damage} --- the cliff,
not the path. 6{.}5\,V is thus the limit from which destruction begins, not a recommended
operating point. To run the device permanently at 6\,V would mean driving it constantly \emph{just below the
destruction limit} --- every voltage spike, every tolerance, every temperature drift can then
push over the cliff, and the lifetime suffers anyway. The \emph{right} value stands in the
\textbf{Recommended Operating Conditions}, a separate section of the Electrical Characteristics:
there it would say something like “2{.}0--5{.}5\,V”. Exactly in this recommended range one must stay, with
reserve to the Absolute Maximum Ratings. \textbf{The lesson:} two similar-sounding tables with
completely opposite meaning --- “maximum, before it breaks” against “recommended in operation”.
Whoever confuses them builds devices that run in the laboratory and die in the field (Chapter 89l).
\end{loesung}

\begin{aufgabe}[F.11.2 --- The bug that hides itself]
A bug occurs in free running, but disappears \emph{as soon as} you attach the hardware debugger
and go in single step. What is the probable kind of bug, why does the debugger
hide it, and how do you search for it anyway (Chapter 89la)?
\end{aufgabe}

\begin{loesung}
A bug that \emph{disappears} in single step is almost always a \textbf{timing or
concurrency problem} --- a race condition, a too-tight
protocol timing, an interrupt that comes at the wrong moment. The debugger \textbf{hides} it, because
single-stepping \emph{completely changes the timing relationships}: between two steps
seconds pass instead of microseconds, interrupts and peripherals run quite differently relative to it, and the
tight temporal overlap that triggers the bug never occurs in the slow-motion run.
(Additionally, the debug mode borrows resources of the chip, Chapter 89la --- that too can shift the
behavior minimally.) \textbf{Search anyway:} not in single step, but with
means that do \emph{not halt} the run --- set an output pin at the suspicious place
and observe the real timing on the \emph{oscilloscope/logic analyzer} (Chapter 89b); or log events
into a ring buffer and read them out \emph{after} the bug (a “trace”). So one sees
the interplay in real time, without destroying it through halting. \textbf{The lesson:}
“disappears with debugger” is itself already the diagnosis --- it screams \emph{timing}. Tools
that halt the run are then the wrong ones; one needs ones that \emph{watch without
disturbing}.
\end{loesung}

\begin{aufgabe}[F.11.3 --- The crash the map file does not show]
The map file reports 70\,\% RAM usage --- plenty of room. Nevertheless the device crashes occasionally,
and always when a certain, rarely called function with a local buffer
\texttt{char zeile[256]} runs. What happens, why did that not stand in the map file, and how does one fix
it (Chapters 89lb, 72)?
\end{aufgabe}

\begin{loesung}
\textbf{What happens:} a \textbf{stack overflow}. The local buffer \texttt{char zeile[256]} lies
\emph{on the stack} and exists only as long as the function runs. When it is called --- and that
perhaps out of an already deep nesting ---, the stack grows abruptly by 256
bytes. If the remaining RAM does not suffice for that, the stack grows into the area of the fixed
variables and \emph{overwrites} them: crash. That it happens only \emph{occasionally} fits ---
only at a certain call depth does it tear. \textbf{Why the map file did not show it:} the map file
quantifies only the \emph{fixed} (global and \texttt{static}) data --- here the 70\,\%. The
\emph{stack} grows and shrinks at \emph{run time} and does \emph{not} stand in the map file. The “30\,\%
room” is in truth the entire space for the stack \emph{plus} all local buffers --- and 256
bytes are a large chunk of that. \textbf{Fix:} get the big buffer off the stack ---
either \texttt{static char zeile[256]} (then it lies \emph{fixed} in the RAM, appears in the map file,
becomes \emph{visible} there and no longer grows spontaneously), or shrink/avoid it. Rule of thumb
(Chapter 89lb): what is big belongs in the visible fixed RAM, not in the invisible stack.
\textbf{The lesson:} “map file shows room” means only “fixed data fit” --- the stack is the
invisible second tenant of the same RAM, and big local buffers are its most common
overflow cause.
\end{loesung}

\begin{aufgabe}[F.11.4 --- Why Modbus frames merge]
A Modbus slave processes received frames in a function that sometimes blocks several
milliseconds (it writes into the EEPROM meanwhile). Afterward errors pile up: frames are
no longer recognized or wrongly assembled. What is the connection with the
3{.}5-character rule, and how does one fix it (Chapter 89n)?
\end{aufgabe}

\begin{loesung}
Modbus RTU has \emph{no} start/end character --- the frame boundaries are marked solely by a
\textbf{silence of at least 3{.}5 character times} (Chapter 89n). The receiver must thus
\emph{continuously} gather the incoming bytes and restart its timer on each byte;
when the timer runs out, the frame counts as complete. \textbf{The error:} if the processing
(EEPROM writing) blocks for several milliseconds, the slave \emph{misses} incoming bytes in this time
or measures the pauses wrongly --- the 3{.}5-character recognition tears. Two frames, between which the
pause was actually long enough, appear to it as \emph{one} (merged), or bytes of the
next frame are lost. The blocking processing thus destroys the \emph{timing} on
which the frame delimitation lives. \textbf{Fix:} \emph{decouple} reception from processing. The
bytes come by interrupt into a ring buffer (Chapters 22, 52), and the 3{.}5-character recognition
keeps running independently (timer-supported) --- untouched by what the main part is just doing. The
slow EEPROM processing happens \emph{after} the complete reception and may not block the
further reception (write non-blocking or gather the next frame meanwhile in the
buffer). \textbf{The lesson:} protocols whose frames hang on the \emph{timing} (like Modbus
RTU) tolerate no blocking code in the reception path --- reception and processing must
run separately (Chapters 89n, 67).
\end{loesung}

\begin{aufgabe}[F.11.5 --- The forgotten \texttt{const}]
A 2\,KB text-snippet table lies in the code as \texttt{char meldungen[2048] = \{\ldots\}}.
On a chip with 2\,KB RAM the linker suddenly reports that the RAM does not suffice. What is the error,
and why does a single keyword fix it completely (Chapters 89lb, 89i, 18)?
\end{aufgabe}

\begin{loesung}
Without \texttt{const} the compiler treats \texttt{meldungen} as a \emph{mutable} variable ---
and mutable data must go into the \textbf{RAM}. A 2\,KB table thus occupies the \emph{entire}
RAM of a 2-KB chip, and for everything else (stack, remaining variables) nothing remains --- the linker
rightly reports overflow. Yet the table never \emph{changes}; it is in truth a
constant. \textbf{The fix is a single word:} \texttt{const char meldungen[2048] =
\{\ldots\}}. With \texttt{const} (plus, where applicable, the family-specific flash attribute) the
compiler places the table into the \textbf{flash} beside the program --- where on a PIC there is usually plenty of
room --- and \emph{not} into the scarce RAM. The RAM is abruptly free again. \textbf{Why that
fully suffices:} the error was never “too little memory”, but “the right data in the wrong
memory”. A lookup table, a fixed text, a characteristic curve --- all constants belong in the
flash, not in the RAM (Chapters 89i, 18). The \texttt{const} is here not a style detail, but
decides the kind of memory. \textbf{The lesson:} when the RAM overflows, the first question
is not “how do I save?”, but “is something constant lying here by accident in the RAM?” --- the
map file (Chapter 89lb) shows the chunk, and often a \texttt{const} suffices to move it into the flash.
\end{loesung}

## F.12 Language, portability and clock

\begin{aufgabe}[F.12.1 --- Hardening an entered number]
The lean \texttt{str\_to\_u16} from Chapter 89ha sums digits with
\texttt{wert = wert*10 + ziffer}, without an overflow check. A user types at the console
“70000”. What happens, and how do you check \emph{before} the multiplication whether the next step
overflows?
\end{aufgabe}

\begin{loesung}
\textbf{What happens:} 70000 does not fit into \texttt{uint16\_t} (max 65535). The loop reckons
stubbornly on: on the last digit \texttt{wert} wraps \emph{modulo} $2^{16}$ and silently
delivers 70000 $-$ 65536 $=$ \textbf{4464} --- a completely wrong, but “valid”-looking
value. Since the input comes from outside, that is a real risk (Chapters 11, 89ha).
\textbf{Check before the multiplication:} before one computes \texttt{wert = wert*10 + z}, one tests
whether the result still fits into \texttt{uint16\_t}:
\begin{verbatim}
if (wert > (65535u - z) / 10u) { /* Overflow! -> abort/clamp */ }
else { wert = wert*10u + z; }
\end{verbatim}
The term \texttt{(65535 - z)/10} is the largest value that \texttt{wert} may still have, so that
\texttt{wert*10 + z} just does not overflow. So one checks the overflow \emph{before} it happens ---
not afterward, for afterward the information is already lost. \textbf{The lesson:} every conversion
of inputs needs a bounds check; the lean textbook version is field-ready only with this hardening
(Chapter 43).
\end{loesung}

\begin{aufgabe}[F.12.2 --- The vanished half]
This code is to form the mean of two 8-bit values: \texttt{uint8\_t m = (a + b) / 2;} with
\texttt{a = 200}, \texttt{b = 100}. It delivers the right result. Now someone changes it to
\texttt{uint8\_t m = (a + b) >{}> 1;} --- also right. But to store \texttt{uint8\_t s = a + b;} beforehand
and then compute \texttt{s/2} goes wrong. Why (Chapter 11, Appendix L)?
\end{aufgabe}

\begin{loesung}
The key is \textbf{integer promotion}: in \texttt{(a + b)} the \texttt{uint8\_t} are
first promoted to \texttt{int}, the addition happens in \texttt{int} (at least 16 bits), and
$200 + 100 = 300$ is \emph{correct} there. If one then divides by 2 ($= 150$) and assigns the result to
\texttt{uint8\_t m}, 150 fits --- all good. \textbf{The error} with the intermediate storage:
\texttt{uint8\_t s = a + b;} reckons also in \texttt{int} (300), but the assignment to the
\emph{narrow} \texttt{s} \textbf{truncates} 300 to 8 bits: $300 - 256 = 44$. Now \texttt{s} already holds
the wrong value, and \texttt{s/2} delivers 22 instead of 150. \textbf{The lesson:} not the
calculation was wrong, but the \emph{intermediate result in the too-narrow type}. Promotion saves the
expression only as long as one does not force the result prematurely into a narrow type. Remedy: choose the
sum type wide enough (\texttt{uint16\_t s = a + b;}). Exactly this silent truncation is one
of the most common C pitfalls (Appendix L, Chapter 11).
\end{loesung}

\begin{aufgabe}[F.12.3 --- What about this code is portable?]
Given an excerpt: \texttt{HAL\_PIN\_TOGGLE(B, 0);} in a loop, beside it
\texttt{LATBbits.LATB0 = \textasciitilde LATBbits.LATB0;} as an “alternative”. Which of the two lines
runs unchanged from the PIC16 to the PIC32, which does not, and what follows from that for the style of the
whole project (Chapters 34, 90)?
\end{aufgabe}

\begin{loesung}
\textbf{Portable is \texttt{HAL\_PIN\_TOGGLE(B, 0)}.} The macro belongs to the HAL; beneath it, it resolves
according to the chosen family into the respectively right registers (Chapters 34, 90). The same
source text builds and runs with it on PIC16, PIC18, PIC24/dsPIC and PIC32 --- without change.
\textbf{Not portable is \texttt{LATBbits.LATB0 = \textasciitilde LATBbits.LATB0}.} This line
accesses \emph{directly} a family-specific register (\texttt{LATB}) in a particular
notation. Another chip may have named the port differently, addressed it differently or the
bitfield structure is called differently --- the code breaks on a family switch. \textbf{What follows from that:}
a project that is to stay portable goes \emph{consistently} over the HAL and touches registers
\emph{never directly} (Chapter 34). Every direct register access is an “anchoring” to a
family --- sometimes unavoidable for a special function, but then conscious, documented and
encapsulated in one place, not scattered through the whole code. So the processor switch (Chapter 49)
stays a matter of minutes instead of weeks. \textbf{The lesson:} portability is no accident, but a
style discipline --- everything over the abstraction layer, direct registers only consciously and encapsulated.
\end{loesung}

\begin{aufgabe}[F.12.4 --- All times are four times too long]
A freshly programmed device runs, but everything is \emph{four times} too slow: a
\texttt{hal\_delay\_ms(250)} feels like it lasts a second, the UART outputs garbage. \texttt{F\_CPU} in the code
and the timer calculations are demonstrably correct. Where does the fault almost certainly lie (Chapters 20, 69,
Appendix B)?
\end{aufgabe}

\begin{loesung}
The fault lies almost certainly in the \textbf{oscillator config bit}: the chip runs with a
\emph{different clock} than \texttt{F\_CPU} in the code assumes --- and here evidently with a quarter
of it. Typical causes: the PLL that \texttt{F\_CPU} presupposes is \emph{not}
switched on in the fuses; or an oscillator option with an additional prescaler is chosen; or the
internal oscillator runs at a different stage. Since \emph{every} time in the program is derived from
\texttt{F\_CPU}, with a quarter clock \emph{all} delays are four times too
long and the real baud rate a quarter of the set one (hence the UART garbage, Chapter 56).
\textbf{That \texttt{F\_CPU} and the calculations “are correct” is precisely the trap:} the code reckons
correctly with the \emph{assumed} clock --- only the \emph{real} clock is a different one, and that the
\emph{fuses} fix, not the code (Appendix B). \textbf{Fix:} check the oscillator/PLL config bits
against the datasheet and set them so that the real clock corresponds to the \texttt{F\_CPU} value;
as a control, output the clock on a pin and measure it (Chapters 20, 46, 89b). \textbf{The lesson:}
“all times off by the same factor” screams \emph{clock} --- and the clock lives in the fuses,
beneath the program.
\end{loesung}

## F.13 Arithmetic, bits and dimensioning

\begin{aufgabe}[F.13.1 --- Dimensioning a filtered PWM]
A PWM signal at 1\,kHz is to be smoothed over an RC low-pass filter into as calm a DC voltage
as possible (Chapter 25, Appendix H). You have a 10-k$\Omega$ resistor. Which
capacitor size is sensible, and which compromise do you make in the process?
\end{aufgabe}

\begin{loesung}
The PWM period is $T = 1/1000\,\mathrm{Hz} = 1\,\mathrm{ms}$. For a calm voltage the
time constant $\tau = RC$ must be \emph{clearly larger} than this period, so that the capacitor
“averages away” the switching edges and only little residual ripple remains --- a rule of thumb is
$\tau \approx 10 \cdot T$ or more, so here $\tau \approx 10\,\mathrm{ms}$. With
$R = 10\,\mathrm{k}\Omega$ follows $C = \tau / R = 0{.}01\,\mathrm{s} / 10^4\,\Omega = 1\,\mu\mathrm{F}$.
The cutoff frequency would then lie at $f_\mathrm{c} = 1/(2\pi RC) \approx 16\,\mathrm{Hz}$ --- far below
the 1-kHz PWM, which is thereby strongly attenuated (good). \textbf{The compromise:} a \emph{larger}
$C$ (or $\tau$) smooths better, but makes the signal \emph{more sluggish} --- if one changes the
duty cycle, the output voltage follows only after several $\tau$ (here $\sim$50\,ms at
$5\tau$). A \emph{smaller} $C$ reacts faster, but lets more ripple through. One chooses
$\tau$ as large as necessary for the demanded calm and as small as possible for the demanded
reaction speed (Chapters 25, 81). \textbf{The lesson:} “smoothing” and
“speed” are opponents; the time constant is the one adjusting screw between them.
\end{loesung}

\begin{aufgabe}[F.13.2 --- Why the ring buffer likes a power-of-two size]
A ring buffer (Chapter 52) carries its write index around in a circle with \texttt{index = (index + 1) \% N}.
Why is it clever to choose \texttt{N} as a power of two, and how does one then replace the \texttt{\%}
by a faster bit operation (Appendix G)?
\end{aufgabe}

\begin{loesung}
The modulo operation \texttt{\%} is on small PICs \emph{expensive} --- it means a division,
and many 8-bit cores do not have that in hardware (Chapter 65). But if \texttt{N} is a
\textbf{power of two} (8, 16, 32, 64, \ldots), \texttt{index \% N} can be replaced by a cheap
\textbf{AND with a mask}: \texttt{index = (index + 1) \& (N - 1)}. That works, because
\texttt{N - 1} with a power of two has exactly the lower bits as ones (say $N=16 \Rightarrow
N-1 = 15 = \texttt{0b1111}$); the AND cuts the index back to this range and lets it
cleanly overflow from $N-1$ to 0 --- the same result as the modulo, but in \emph{one} cycle
instead of a division (Appendix G). \textbf{The lesson:} the choice of buffer size is no accident --- a
power of two turns the expensive circular arithmetic into a single, fast AND operation. That is why
ring buffers in good firmware almost always have a size like 16, 32 or 64.
\end{loesung}

\begin{aufgabe}[F.13.3 --- Counting set bits]
You want to know how many bits are set in a \texttt{uint16\_t} (say to count set flags).
Explain why the loop \texttt{for (m = wert; m; m \&= (m-1)) anzahl++;} runs exactly as
often as there are bits set --- and what \texttt{m \& (m-1)} does in each pass (Appendix G).
\end{aufgabe}

\begin{loesung}
The core is the expression \texttt{m \& (m - 1)}: subtracting 1 from \texttt{m} flips the
\emph{lowest set bit} to 0 and all the zeros below it to 1. The \emph{AND} with the
original \texttt{m} thus clears exactly this lowest 1-bit and leaves all higher ones
untouched. Each loop pass thus removes \emph{one} set bit and counts once.
\texttt{m} becomes poorer by one 1-bit with each step, until it is zero --- then the loop ends
(the condition \texttt{m} is then false). Consequently it runs \textbf{exactly as often as there were
bits set}, not, say, 16 times. \textbf{The advantage:} with only a few set bits that is much
faster than a stubborn checking of all 16 positions --- a byte with only two set bits
costs only two passes. \textbf{The lesson:} \texttt{m \& (m-1)} “clears the lowest 1-bit” is
one of the most powerful bit tricks of all; from it follow the bit counting \emph{and} the power-of-two
test (one bit set $\Rightarrow$ afterward zero, Appendix G). A comment beside it is compulsory, for
of itself the trick does not read.
\end{loesung}

## F.14 Fixed-point, watchdog and measurement range

\begin{aufgabe}[F.14.1 --- From floating-point to fixed-point]
A chip without an FPU is to convert an ADC raw value (0\dots1023) into a temperature:
\texttt{float t = roh * 0.0488f - 20.0f;} (slope 0{.}0488\,°C/digit, zero point at $-20$\,°C).
Convert this into pure integer arithmetic, so that the result is in \emph{tenths of a degree}
(Chapter 53).
\end{aufgabe}

\begin{loesung}
\texttt{float} is on an FPU-less chip expensive (software emulation, much code, many cycles,
Chapter 53). One reckons in \emph{tenths of a degree} as \texttt{int16\_t} and avoids floating-point entirely.
The factor $0{.}0488\,°\mathrm{C} = 0{.}488$ tenths of a degree per digit --- as a fraction $488/1000$. So:
\begin{verbatim}
int16_t t_zehntel = (int16_t)((int32_t)roh * 488 / 1000) - 200;
\end{verbatim}
First \emph{multiply} (\texttt{roh * 488}, with an \texttt{int32\_t} intermediate type against overflow ---
$1023 \cdot 488 \approx 499\,000$ does not fit into 16 bits!), \emph{then} divide by 1000; so the
precision is preserved. The result is in tenths of a degree: $-200$ stands for $-20{.}0$\,°C, $235$ for
$+23{.}5$\,°C. For output one separates the whole part (\texttt{t\_zehntel/10}) and the fractional part
(\texttt{t\_zehntel\%10}) and puts a point between them (Chapter 89ha). \textbf{Two lessons:}
\textbf{(1)} first multiply, then divide --- the reverse loses, in integer division, immediately
all fractional places. \textbf{(2)} Choose the intermediate type wide enough (\texttt{int32\_t}), otherwise
the product overflows (Chapters 11, 53). So the little chip reckons without a single
floating-point operation --- faster, smaller and predictable.
\end{loesung}

\begin{aufgabe}[F.14.2 --- Feeding the watchdog correctly]
A watchdog (Chapter 28) is to rescue the device when the program hangs. A colleague calls
\texttt{CLRWDT()} to be safe in a timer interrupt that fires every 10\,ms. Why does that
undermine the protection, and where does the feeding instead belong?
\end{aufgabe}

\begin{loesung}
The watchdog checks whether the \emph{main program} still runs healthily --- it is reset
(“fed”), as long as the normal flow regularly passes the feeding place. If the
feeding sits in a \textbf{timer interrupt}, it runs \emph{independently} of the main program:
even if the main loop has hopelessly hung up (endless loop, jammed at a
flag), the timer interrupt fires stubbornly on and feeds the watchdog --- which then \emph{never}
triggers. The protection is thereby \emph{ineffective}, the device stays hung, without the watchdog
intervening. \textbf{Where the feeding belongs:} at \emph{exactly one} place in the \textbf{main flow} ---
typically once per pass of the main loop, \emph{after} the important tasks have been done.
So the feeding attests: “the main loop has once come around cleanly”. If it hangs,
the feeding stays out, the watchdog runs out and resets the chip --- exactly as wanted
(Chapters 28, 43). \textbf{The lesson:} the watchdog may only be fed by the one whose
health it is to monitor. To feed it from an independent interrupt is as if the night watchman
signed the attendance list for the sleeping colleague.
\end{loesung}

\begin{aufgabe}[F.14.3 --- Adapting a measurement range to the ADC]
An ADC measures 0\dots3{.}3\,V, but you want to measure a battery voltage of 0\dots12\,V. Which
circuit do you need, how do you dimension it, and what must the firmware afterward do
(Chapter 81, Appendix H)?
\end{aufgabe}

\begin{loesung}
\textbf{Circuit: a voltage divider} of two resistors, which divides the 12\,V down to at most 3{.}3\,V,
before they go to the ADC pin (Chapter 81). The divider ratio must be at least
$3{.}3/12 \approx 0{.}275$; with some reserve one chooses e.g. a ratio of $1/4$ (divides
12\,V to 3\,V). By $U_\mathrm{aus} = U_\mathrm{ein} \cdot R_2/(R_1+R_2) = 1/4$ fits about
$R_1 = 30\,\mathrm{k}\Omega$ (top) and $R_2 = 10\,\mathrm{k}\Omega$ (bottom): $10/(30+10) = 1/4$. At
full battery (12\,V) then 3\,V lie at the ADC --- safely under 3{.}3\,V. (Do not choose the resistors too
small, otherwise unnecessary current flows; not too large, otherwise the source becomes too high-impedance for the
ADC, Chapters 80, 81.) \textbf{What the firmware does:} it measures the \emph{divided} voltage and must
\emph{reckon out} the divider: the real battery voltage is four times the one measured at the pin.
So $U_\mathrm{batt} = U_\mathrm{gemessen} \cdot 4$, or directly from the raw value
$U_\mathrm{batt} = \mathrm{raw} \cdot (U_\mathrm{ref}/2^n) \cdot 4$. Best in fixed-point (F.14.1).
\textbf{The lesson:} if a measurement signal lies above the ADC range, a voltage divider brings it in
--- and the firmware undoes the division by a multiplication. Hardware and
firmware work hand in hand here; the divider factor must agree in both.
\end{loesung}

## F.15 Interrupts and timing behavior

\begin{aufgabe}[F.15.1 --- Why the ISR must be short]
In a device an interrupt service routine (ISR) runs that fires on each UART byte. Someone
builds into it a \texttt{hal\_delay\_ms(5)} and a computation that together take 6\,ms. At
a high data rate received bytes are suddenly lost. Explain the connection and the
rule that is violated here (Chapter 22).
\end{aufgabe}

\begin{loesung}
An ISR interrupts the main program and runs \emph{preferentially} --- and while it runs,
further interrupts (of the same or lower rank) are often blocked or at least delayed. If
the ISR lasts 6\,ms, in this time the \emph{next} UART byte can arrive, but not be processed;
if then a byte-after-next arrives before the previous one was fetched, one is lost (an
\emph{overrun}). At 9600\,baud a byte comes about every 1\,ms --- in 6\,ms ISR run time thus
several bytes have piled up and are lost. \textbf{The violated rule:} \emph{an ISR must be as short
as possible} (Chapter 22). Never block-wait (\texttt{delay}) and no long
computations in the ISR --- it should do only the most necessary: fetch the byte and put it into a ring
buffer (Chapter 52), set the flag, done. The actual processing (computation, reaction)
belongs in the \emph{main program}, which empties the ring buffer at its leisure. \textbf{The lesson:} the ISR is
a lightning visit, not a stay. Everything that takes time, one moves behind the ISR --- otherwise
the ISR smothers precisely the events it is meant to serve.
\end{loesung}

\begin{aufgabe}[F.15.2 --- Choosing the debounce time from the measurement]
You measure on the oscilloscope (Chapter 89b) that a pushbutton bounces up to 4\,ms long on pressing, up to
7\,ms on releasing. Which debounce time do you choose, why not tighter and why not much
more generous (Chapter 35)?
\end{aufgabe}

\begin{loesung}
The debounce time must be \emph{longer} than the longest measured bounce --- here 7\,ms (the
releasing). Chosen too tight (say 5\,ms), the 7-ms bounce on releasing would still slip through as several
events --- exactly the error one wants to eliminate. With some reserve one thus chooses
about \textbf{10\,ms} (some take 15--20\,ms). \textbf{Why not tighter:} then the
debouncing does not reliably filter away the real bounce; a single press sporadically produces
multiple events. \textbf{Why not much more generous} (say 100\,ms): then the operation becomes
\emph{sluggish} --- fast, deliberate double-presses or brief tapping are lost, and the user
perceives the device as ponderous; at 100\,ms debounce time at most about 10 button presses
per second are recognizable. \textbf{The lesson:} the debounce time lies in the window between “longer than
the real bounce” (lower limit, from the measurement) and “shorter than the fastest intended
operation” (upper limit, from ergonomics). One \emph{measures} the bounce of the concrete button
(Chapters 35, 89b) and chooses with some reserve above it --- guessing leads to a device that either
bounces or feels sluggish. Exactly such justifications (“7\,ms measured on March 12”) belong as a
comment on the constant (Chapter 88).
\end{loesung}

\begin{aufgabe}[F.15.3 --- The half-read counter]
An ISR counts the milliseconds up in a \texttt{volatile uint16\_t ticks}. The main program
reads \texttt{uint16\_t jetzt = ticks;} and reckons with it. Occasionally \texttt{jetzt} jumps by
hundreds of values off, although \texttt{ticks} is declared as \texttt{volatile}. What happens on
an 8-bit chip, and how does one fix it (Chapter 22)?
\end{aufgabe}

\begin{loesung}
On an 8-bit chip a 16-bit variable is read in \emph{two} accesses (first one byte,
then the other). Between these two read instructions the ISR can fire and change \texttt{ticks}
--- the main program then reads the \emph{lower} byte from the old value and the \emph{upper}
from the new (or vice versa). If \texttt{ticks} is just flipping from \texttt{0x00FF} to
\texttt{0x0100}, one may read \texttt{0x01FF} or \texttt{0x0000} --- a jump by hundreds.
That is a \textbf{non-atomic access} (Chapter 22). \textbf{\texttt{volatile} does not help here:}
it only forces that it is read \emph{freshly} from memory, not that the two bytes
are read \emph{together} (uninterrupted). \textbf{Fix:} make the read \emph{atomic},
by disabling the interrupts for the short duration:
\begin{verbatim}
hal_interrupt_global_disable();
uint16_t jetzt = ticks;        /* both bytes without interruption */
hal_interrupt_global_enable();
\end{verbatim}
(Alternatively a snapshot pattern: read twice, until two equal values come.) \textbf{The
lesson:} \texttt{volatile} and atomicity are \emph{two different} things --- the one provides
freshness, the other indivisibility. Every multi-byte value that an ISR changes needs, on reading
in the main program, \emph{both} (Chapter 22, Appendix L).
\end{loesung}

\begin{aufgabe}[F.15.4 --- Which task gets the higher rank?]
A device has two interrupt sources: a UART reception (loses bytes if it is served too
late) and a 1-second tick for a clock (uncritical whether it comes a few microseconds later).
Which gets the higher priority, and why is the answer not “the more important one”
(Chapter 22)?
\end{aufgabe}

\begin{loesung}
The higher rank gets the \textbf{UART reception} --- not because a clock would be “less important”,
but because it has the \emph{harder timing requirement}. A UART byte must be fetched \emph{before}
the next arrives (at 9600\,baud about every 1\,ms), otherwise it is irretrievably lost
(an overrun). The seconds tick, by contrast, is \emph{tolerant}: if its ISR comes a few microseconds
or even a millisecond later, because the UART is just being served, nobody notices --- the
clock still runs right, as long as the tick is right on average. \textbf{Why not “the more important one”:}
priority one orders by \emph{urgency} (deadline), not by \emph{importance}. The clock may for
the application be very important --- but it \emph{tolerates delay}, and precisely that counts for the
priority. If one gave the tolerant-but-important clock precedence, its (possibly longer)
ISR could block the deadline-bound UART and cost bytes. \textbf{The lesson:} interrupt priority
goes by the \emph{tightness of the timing requirement}, not by the felt rank of the task --- the
urgent before the important, when the important can wait (Chapters 22, 79). And every ISR stays short
(F.15.1), so that even the low-priority one need not wait unnecessarily long.
\end{loesung}

With these exercises you have once more measured the whole spectrum of the book with your own
hands --- from the bit mask over interfaces, tools and product to
protocols, diagnosis, safe updates and the pitfalls of the language itself. Whoever has solved them all
no longer merely reads about firmware; he writes it. And exactly that was, from the first LED in
the night on, the goal.

The following appendices are meant for looking up --- not for reading through, but for laying
beside you while you work: an arithmetic compendium on number systems and bit operations, a
collection of everyday formulas, an assembler quick reference, a cheat sheet of the buses and a
catalog of the most common firmware errors with their symptoms.
