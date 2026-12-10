# 69 The clock tree: oscillators, PLL and dividers

\epigraph{“Everything in the chip dances to a clock. If the clock is not right, the whole works stumbles.”}{--- Mammut}

Every instruction, every transfer, every delay of this book hung on a silent
precondition: the *clock*. It is the chip's heartbeat --- the frequency at which the
CPU works through instructions and the peripherals count. Chapter 20 touched on it;
here we open the whole *clock tree*: where the clock comes from, how a PLL multiplies
it, and how dividers distribute it to the individual works. For a wrongly set clock
tree is the most common riddle at commissioning --- and, with understanding, solved
in minutes.

## Where the clock comes from: the sources

At the beginning stands a *clock source* that generates a base frequency. PICs
usually offer several:

- **Internal oscillator** --- an oscillator built into the chip, often 8\,MHz or
  adjustable. Convenient (no external component), but inaccurate (a few percent
  tolerance, temperature-dependent).
- **External crystal** --- a quartz crystal on two pins, very accurate (a few ppm).
  Needed when exact time matters (precise baud rates, clocks, Chapter 56).
- **External clock signal** --- a ready-made clock from outside, say from another chip.

\begin{hinweis}[The fuse that makes the chip “dead”]
Which source applies is determined by a \emph{config bit} (fuse, Chapter 28). If it
stands at “external crystal” but none is connected, \emph{the chip does not start}
--- it waits forever for a clock that never comes. Conversely, with the internal
oscillator it suddenly runs at a different frequency, and all times are wrong. The
wrongly set clock fuse is \emph{the} classic of “freshly flashed and dead”. That is
why one checks it first in the configurator (Chapter 48).
\end{hinweis}

## The PLL: making much out of little

A crystal often oscillates at only a few megahertz --- but the CPU is to run at 40, 80
or even 200\,MHz. The *PLL* (*Phase-Locked Loop*) builds the bridge, a control loop
that *multiplies* an input frequency. Simplified: it takes the crystal clock,
multiplies it by an adjustable factor and delivers a stable, high system clock. Thus
an accurate 8-MHz crystal becomes an accurate 80-MHz system clock.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=9mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=9mm, align=center},
  src/.style={draw=pickyAccentD, line width=1pt, rounded corners=2pt, fill=pickyAccent!14,
            minimum width=20mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[src] (q) {crystal\\{\scriptsize 8 MHz}};
  \node[b, right=of q] (pll) {PLL\\{\scriptsize $\times 10$}};
  \node[b, right=of pll] (sys) {system clock\\{\scriptsize 80 MHz}};
  \node[b, below=10mm of sys] (cpu) {CPU};
  \node[b, left=10mm of cpu] (per) {peripherals\\{\scriptsize /2, /4 ...}};
  \draw[arr] (q)--(pll); \draw[arr] (pll)--(sys);
  \draw[arr] (sys)--(cpu);
  \draw[arr] (sys.south) to[out=-120,in=0] (per.east);
\end{tikzpicture}
\caption{The clock tree: source $\to$ PLL (multiplies) $\to$ system clock, from there via dividers to CPU and peripherals.}
\end{figure}

## Dividers: to each its own pace

Not everything in the chip wants to run at the full system clock. A slow sensor bus, a
timer for seconds, a power-saving branch --- they need less. For that, behind the
system clock sit *dividers* (*prescaler* / *postscaler*) that break the frequency down
for individual works: the CPU perhaps at full frequency, the peripheral bus at half, a
timer at a fraction. Thus a *tree* arises: a root (the source), a trunk (PLL and
system clock) and branches (the divided clocks to the modules).

On the Cortex-M PIC32C (Chapter 50) this tree is especially pronounced: the *GCLK*
distributes several generators to the peripherals, and each module gets its clock
assigned deliberately --- which is why there “enabling the clock” is a step of its
own, easily forgotten.

\begin{hinweis}[Why \texttt{F\_CPU} must be right]
The whole HAL computes with \texttt{F\_CPU} --- the frequency at which the CPU really
runs. \texttt{hal\_delay\_ms} counts cycles, \texttt{hal\_uart\_init} divides
\texttt{F\_CPU} for the baud rate. If the \texttt{F\_CPU} value assumed in code does
not match the \emph{real} clock tree, \emph{everything} is shifted: delays last the
wrong length, the UART sends at the wrong baud rate (and outputs gibberish). That is
why the first question at “the times are not right” is always: does the chip really
run at the frequency my \texttt{F\_CPU} claims? A glance at source, PLL factor and
dividers gives the answer.
\end{hinweis}

## Clock and current: faster is not always better

The clock tree is also a current lever (Chapter 55): the dynamic power rises roughly
*linearly* with the frequency. A chip running at 8\,MHz instead of 80\,MHz consumes
about a tenth --- but also computes ten times slower. Many PICs allow switching the
clock *at runtime*: fast when computing, slow when waiting. The clock tree is thereby
not only foundation but tool: whoever masters it tunes pace and consumption exactly to
the task.

\begin{aufgabe}[Laying out a clock tree]
You have a 12-MHz crystal and need: a 48-MHz system clock for the CPU, a 24-MHz
peripheral bus and a timer that ticks exactly every 1\,ms. Which PLL factor and which
dividers do you choose, and how do you set the timer to 1\,ms? What do you check first
if the UART output afterwards appears twice as fast as expected?
\end{aufgabe}

\begin{loesung}
\textbf{PLL:} $12\,\text{MHz} \times 4 = 48\,\text{MHz}$ system clock --- factor
\textbf{4}. \textbf{Peripheral bus:} $48/2 = 24\,\text{MHz}$ --- divider \textbf{2}.
\textbf{Timer 1\,ms:} the timer counts (say) with the peripheral clock 24\,MHz; in
1\,ms that is 24,000 steps. With a prescaler of e.g.\ 8 it is 3000 steps --- one loads
the timer so that it overflows after 3000 (or 24,000 without prescaler). \textbf{Debugging:}
if the UART appears twice as fast, the \emph{actual} clock runs twice as high as
assumed in code --- almost always \texttt{F\_CPU} does not match the clock tree:
probably the PLL factor or a divider is set differently than \texttt{F\_CPU} assumes
(e.g.\ \texttt{F\_CPU} set to 24\,MHz, but the bus runs at 48). One checks the chain
source$\to$PLL$\to$divider against the \texttt{F\_CPU} value. The lesson: “factor of
two” errors in time and baud rate always smell of a slipped divider in the clock tree.
\end{loesung}

With the clock tree we have laid the foundation on which everything oscillates. But a
foundation can crumble: a crystal that does not start oscillating at power-on, or one
that fails in the middle of operation, brings the whole machine to a standstill ---
soundlessly and at the worst moment. How a chip arms itself against a hesitant or
dying clock, the next chapter shows.
