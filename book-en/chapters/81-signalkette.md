# 81 The Analog Signal Chain: Amplify, Filter, Protect

\epigraph{“A good sensor and a good ADC are worth nothing if there is botchwork in between.”}{--- Mammut}

Between the sensor and the ADC (Chapter 80) there is rarely a bare wire. Almost always the raw
sensor signal needs *conditioning*: it is too weak and must be amplified, carries interference
and must be filtered, or it endangers the sensitive input and must be protected. This *analog
signal chain* has its say in whether the firmware gets clean data. Firmware developers need not
design it themselves --- but they must understand it, or they will hunt in the software for bugs
that sit in the hardware.

## Amplifying: making small signals large

Many sensors deliver tiny voltages --- a thermocouple a few millivolts, a load cell even less.
An ADC with a 3.3\,V range would use only the very lowest count steps of that; the resolution
would lie fallow. An *amplifier* (usually an operational amplifier) lifts the signal to the full
ADC range --- so a few millivolts become a signal that uses the ADC's 4096 steps.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=7mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt}]
  \node[b] (s) {Sensor\\{\scriptsize mV}};
  \node[b, right=of s] (v) {Amplifier\\{\scriptsize $\times$ G}};
  \node[b, right=of v] (f) {Filter\\{\scriptsize low-pass}};
  \node[b, right=of f] (p) {Protection\\{\scriptsize diodes}};
  \node[b, right=of p] (adc) {ADC};
  \draw[arr] (s)--(v); \draw[arr] (v)--(f); \draw[arr] (f)--(p); \draw[arr] (p)--(adc);
\end{tikzpicture}
\caption{A typical signal chain: amplify (level), filter (interference away), protect (secure the input), then convert.}
\end{figure}

\begin{hinweis}[Amplifying also means: amplifying the noise too]
An amplifier makes the signal larger --- but also every interference that was caught \emph{before}
it. That is why you amplify as early as possible, close to the sensor, before long lines gather
interference. And you choose the gain so that the largest expected signal just fills the ADC
range --- not more, else it \emph{overdrives} (gets clipped at the top), and not much less, else
resolution goes unused. The right gain is a tightrope walk between “too small” (resolution
given away) and “too large” (overdriving).
\end{hinweis}

## Filtering: removing interference before conversion

An *analog low-pass* --- in the simplest case a resistor and a capacitor (an *RC element*) ---
before the ADC removes high-frequency interference before it is converted. This is not the same
as the *digital* filter from Chapter 73, but its complement: the analog filter sits *before* the
ADC and fights what the digital one afterward can no longer repair.

\begin{hinweis}[The anti-aliasing filter: indispensable]
There is one filter you must \emph{not} leave out: the \emph{anti-aliasing filter}. An ADC
samples at a fixed beat. If the signal contains frequencies \emph{higher} than half the sampling
rate, they appear after conversion as \emph{false, low} frequencies --- they “fold” into the
usable band (\emph{aliasing}), and no digital filter can separate them out again, because they
now sit inseparably in the signal. An analog low-pass \emph{before} the ADC that removes these
too-high frequencies before sampling is therefore mandatory in any serious signal acquisition.
Aliasing is the most insidious analog error: the signal looks plausible but is nonsense.
\end{hinweis}

## Protecting: keeping the input alive

A microcontroller input is sensitive: it tolerates only voltages between ground and supply
(often 0 to 3.3\,V), and even a brief overvoltage --- a static discharge, a voltage spike from a
motor, a wrongly connected cable --- can destroy it. That is why you protect inputs that are
connected to the outside world:

- **Clamp diodes** divert voltages that go above the supply or below ground, before they reach
  the pin.
- **A series resistor** limits the current in the fault case.
- **A TVS device** (a protection diode) catches short high-voltage spikes.

\begin{hinweis}[Every wire to the outside is an antenna --- and a gateway]
Every line that leaves the device catches interference and can carry overvoltage in. Internal
signals between two chips on the same board rarely need protection; anything that goes through a
connector, a long cable, or to the outside needs it almost always. The rule: protect every
input that a \emph{human hand or a long cable} can reach. A destroyed input from a static
discharge is one of the most vexing field defects --- and almost always avoidable with a few
cents of protection circuitry.
\end{hinweis}

\begin{aufgabe}[Designing a signal chain for a thermocouple]
A thermocouple delivers about 40\,µV per degree, so at up to 1000\,°C at most 40\,mV. You want
to measure that with a 12-bit ADC (3.3\,V range) to about 1\,°C accuracy. (a) What gain do you
need to use the ADC range? (b) Why is a low-pass filter especially important here? (c) Which
interference does one typically fight with thermocouples, and with what sampling/filter
strategy?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} 40\,mV is to be lifted to 3.3\,V: gain $G = 3{.}3\,\text{V} / 0{.}04\,\text{V}
\approx 82$. Then the full ADC range corresponds to 1000\,°C, and one count step is $1000 / 4096
\approx 0{.}24\,\text{°C}$ --- fine enough for 1\,°C. \textbf{(b)} After amplification the signal
is still small and the gain is high ($\times 82$) --- every caught interference is amplified
82-fold along with it. A low-pass removes this interference before it reaches the ADC; without
it the slow temperature signal drowns in the noise. \textbf{(c)} The typical interference is the
\textbf{mains hum} (50\,Hz or 60\,Hz) from the surroundings, which long thermocouple lines
catch. Strategy: a low-pass that strongly damps 50/60\,Hz, plus --- very effective --- averaging
over \emph{exactly one mains period} (20\,ms at 50\,Hz): then the positive and negative
half-waves of the hum cancel out exactly. This combination of analog low-pass and
period-synchronous averaging is the classic recipe for clean thermocouple measurement --- and
shows how the analog and digital signal chains (Chapters 73, 80) play together.
\end{loesung}

The signal chain brings clean analog values into the chip. But even the best chain fails if the
board does not carry it --- if interference comes in over ground loops and coupling. The next
chapter devotes itself to this often underestimated topic, electromagnetic compatibility.
