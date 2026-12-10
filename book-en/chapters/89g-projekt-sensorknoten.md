# 89g Project 3: A Radio Sensor Node for Years

\epigraph{“Every microampere you waste in sleep you pay for with weeks of battery life.”}{--- Mammut}

The third project drives frugality to the extreme. A small sensor node measures
temperature and humidity, transmits the value every ten minutes by BLE (Chapter 89a), and is to
run *two years* from a single coin cell. Here it is not computing power that decides,
but the *energy budget* --- and that is ninety-nine percent a question of what the
device does in sleep.

## Step 1: The energy budget as the first requirement

With a battery device the arithmetic is the real specification. A small coin cell
delivers roughly 220\,mAh. Two years are about 17\,500 hours. The *average* current may
therefore be at most about $220\,\text{mAh} / 17\,500\,\text{h} \approx 12{.}6\,\mu\text{A}$. That
is tiny --- and it forces us to track every microampere.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(7,0) node[right]{$t$};
  \draw[pickyGray,->] (0,0)--(0,1.8) node[above]{$I$};
  % long sleep baseline with short tall spikes
  \draw[pickyAccentD, thick] (0,0.1)--(2.6,0.1);
  \draw[pickyAccentD, thick] (2.6,0.1)--(2.6,1.4)--(2.9,1.4)--(2.9,0.1);
  \draw[pickyAccentD, thick] (2.9,0.1)--(5.5,0.1);
  \draw[pickyAccentD, thick] (5.5,0.1)--(5.5,1.4)--(5.8,1.4)--(5.8,0.1);
  \draw[pickyAccentD, thick] (5.8,0.1)--(7,0.1);
  \node[pickyGray, font=\scriptsize] at (1.3,0.35) {sleep: $\sim$1\,\textmu A};
  \node[pickyAccentD, font=\scriptsize, align=center] at (2.75,1.65) {awake +\\transmit};
\end{tikzpicture}
\caption{The current curve of a sensor node: long, flat sleep phases, interrupted by short, high spikes when measuring and transmitting. The average decides the lifetime.}
\end{figure}

The average current is the *area* under this curve: long sleep phases at one
microampere, rarely interrupted by short, powerful spikes when measuring and transmitting. There are two levers
--- make the spikes *shorter* and lay the baseline *lower*.

## Step 2: Keep the spikes short

Transmitting is by far the hungriest operation. So the node transmits as *rarely* and as *briefly*
as possible: it measures, switches the radio module on only for a fraction of a second, sends the
tiny measurement, switches it off again. Everything that lengthens the awake time --- unnecessary computing,
waiting with the clock running, a slow sensor that “warms up” at full consumption ---, costs
battery directly. The art is to compress every awake phase down to the bare essentials.

## Step 3: Lay the baseline low

Between the spikes, every microampere of the *baseline* counts. Here everything from Chapter 55 takes effect:
the deepest sleep mode (RAM held, clock off, only the wake clock running); all peripherals switched off;
every pin defined, so that no floating input draws cross current; no LED that lights up “just briefly”.
The node is woken by an extremely frugal timer/RTC alarm.

\begin{hinweis}[The baseline dominates the budget]
It is tempting to optimize only the radio spikes --- but with ten minutes of sleep per measurement, the
\emph{baseline} is what is decisive: if the node consumes 10\,\textmu A instead of 1\,\textmu A in sleep,
the battery is empty \emph{ten times} faster, no matter how short the radio spikes are. Therefore
it holds: first press the baseline down to the chip's physical minimum (measure it
with the ammeter, do not believe it!), then shorten the spikes. A single forgotten pull-up or a
sensor that does not go into standby ruins the whole two-year calculation.
\end{hinweis}

## Step 4: Measure instead of believe

Energy budgets you calculate in advance, but you *believe* them only after the measurement. With an accurate
current meter (for the microamperes of the baseline *and* the milliampere spikes it needs
dynamic range) you measure both parts and work out the average. Only this measurement tells you whether the
two years hold --- or where the leak sits.

\begin{aufgabe}[Setting up the two-year calculation]
The node sleeps at 1{.}5\,\textmu A. Every 10 minutes it is awake for 0{.}5\,s and draws on
average 8\,mA (measuring + transmitting). The cell has 220\,mAh. Is that enough for two years? Work out the
average current and name the dominant part.
\end{aufgabe}

\begin{loesung}
\textbf{Awake part:} in each hour the node is awake $6 \times 0{.}5\,\text{s} = 3\,\text{s}$
(6 measurements per hour). As a fraction of an hour (3600\,s): $3/3600 \approx 0{.}083\,\%$. The
mean contribution of the awake phases: $8\,\text{mA} \times 0{.}083\,\% \approx 6{.}7\,\mu\text{A}$.
\textbf{Sleep part:} about $1{.}5\,\mu\text{A}$ almost the whole time. \textbf{Average:}
$6{.}7 + 1{.}5 \approx \mathbf{8{.}2}\,\mu\text{A}$. \textbf{Lifetime:} $220\,\text{mAh} / 8{.}2\,\mu\text{A}
= 220\,000\,\mu\text{Ah} / 8{.}2\,\mu\text{A} \approx 26\,800\,\text{h} \approx \mathbf{3{.}1\,years}$.
\textbf{That is enough} for two years, even with reserve (which you need: the cell ages, the
self-discharge comes on top, cold lowers the capacity). \textbf{Dominant part:} here the
\emph{awake phases} (6{.}7 of 8{.}2\,\textmu A) --- because the sleep is already exemplarily deep. If the
sleep by contrast drew 15\,\textmu A (sloppily optimized), the average would rise to over 21\,\textmu A
and the lifetime would fall below 1{.}2 years --- the two-year requirement would be broken. The lesson:
first calculate which part dominates, \emph{then} optimize there; and always reckon with reserve,
because the real battery yields less than the datasheet promises (Chapter 55).
\end{loesung}

Three projects, three focal points: memory, real time, energy. Common to them is the path ---
requirements first, building blocks after, timing and safe states consciously, and at the end
measuring instead of believing. No more craft than that is needed; merely \emph{applying} it is everything.
In the projects the same small techniques kept appearing --- reading in a command,
computing a value without floating point, outputting an analog value. The last part
collects these recurring handgrips before the appendices take over for reference.
