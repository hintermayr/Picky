\part{From Component to Product}

# 86 Reading the Schematic and the Board

\epigraph{“The schematic is the map. Whoever cannot read it gets lost already in the front garden.”}{--- Mammut}

Firmware does not live in a vacuum. It controls a real chip on a real board, wired with real
components. Sooner or later a *schematic* lands in front of every firmware developer --- and
whoever can read it finds bugs that remain invisible in the code. This chapter does not make you
an electronics engineer, but it makes you an assured reader.

## What a schematic shows --- and what it does not

A schematic shows the *logical* connections: which pin is connected to which, over which
components. It says *nothing* about the spatial arrangement --- that is the business of the
*layout* (the board). Two points with the same *net name* (such as `VCC`, `SDA`, `nRESET`) are
connected, even without a drawn line between them. That is the first reading skill: following net
names.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % MCU box
  \draw[rounded corners] (0,0) rectangle (3,2.4);
  \node[align=center] at (1.5,1.2) {PIC\\MCU};
  % VCC + decoupling
  \draw (1.5,2.4) -- (1.5,3) node[above]{VCC};
  \draw (2.6,2.4) -- (2.6,2.8);
  \draw (2.5,2.8) -- (2.7,2.8); \draw (2.5,2.9) -- (2.7,2.9);
  \node[right] at (2.75,2.85) {100\,nF};
  \draw (2.6,2.9) -- (2.6,3.1) node[above]{VCC};
  % Reset pullup
  \draw (0,1.8) -- (-1,1.8) node[left]{nMCLR};
  \draw (-0.5,1.8) -- (-0.5,2.6);
  \draw (-0.6,2.6) rectangle (-0.4,3.0); \node[right] at (-0.35,2.8){10\,k};
  \draw (-0.5,3.0) -- (-0.5,3.3) node[above]{VCC};
  % LED
  \draw (3,0.6) -- (4,0.6) node[right]{RB0};
  \draw (3.5,0.6) -- (3.5,0.2);
  \draw (3.4,0.2) -- (3.6,0.2) -- (3.5,0.0) -- cycle;
  \draw (3.4,0.0) -- (3.6,0.0);
  \draw (3.5,0.0) -- (3.5,-0.4) node[below]{GND};
\end{tikzpicture}
\caption{A minimal schematic: MCU with a bypass capacitor at VCC, a pull-up at the reset pin, an LED with a series resistor at a GPIO.}
\end{figure}

## The ever-recurring patterns

Almost every microcontroller schematic contains the same basic patterns. Whoever recognizes them
reads the rest almost on their own:

- **Bypass capacitor** (100\,nF) directly at every supply pin, as close as possible. It buffers
  the short current spikes on switching. If it is missing, the chip becomes unstable at fast load
  changes --- a bug no firmware can fix.
- **Pull-up at the reset pin** (`nMCLR`, often 10\,k to VCC), so that the chip does not
  accidentally fall into reset. The leading `n` (or an overbar) means: *active on low*.
- **Pull-ups on the I²C lines** (SDA/SCL), because the bus is *open-drain* (Ch.~58).
- **A series resistor before every LED** that limits the current.
- **A crystal with two load capacitors** at the oscillator pin pair (if no internal clock is
  used).

\begin{hinweis}[A firmware bug that is none]
Astonishingly many “firmware bugs” are in truth hardware: a missing bypass capacitor, a
forgotten pull-up, a pin that is wired differently in the schematic than assumed in the code.
Before you search the code for hours, \emph{read the schematic} and measure. What is really
present on the line, the oscilloscope knows better than any assumption.
\end{hinweis}

## From the firmware to the board and back

The schematic is the contract between hardware and firmware. If it says that the LED hangs on
`RB0` and is switched *to GND*, the firmware must set `RB0` to *high* to switch it on. If it
hangs to VCC (low-side), it is the other way around. Exactly such details are clarified *only* by
the schematic --- the code alone does not betray the polarity.

\begin{aufgabe}[Polarity from the schematic]
An LED is wired with its anode to VCC and its cathode through a series resistor to the pin `RC2`.
Which level must the firmware output on `RC2` to make the LED light --- and why?
\end{aufgabe}

\begin{loesung}
\textbf{Low.} The LED lights when current flows from the anode (VCC) to the cathode. The current
must therefore be \emph{taken up} by the pin (the pin sinks to GND, \emph{low-side} switched).
That happens when `RC2` is at \emph{low}: then the voltage difference VCC\,→\,pin exists, current
flows through the LED and resistor into the pin. If the firmware sets `RC2` to \emph{high} (near
VCC), the difference is near zero --- no current, the LED stays dark. That is exactly the reverse
of the “LED to GND” wiring from the diagram above. Note: the polarity sits in the hardware, and
only the schematic betrays it. Whoever guesses it builds a firmware that works “inverted” --- and
searches for the bug in the wrong place.
\end{loesung}

Whoever can read the schematic has built the bridge between code and copper. Next it is about how
a working prototype becomes a product ready for production.
