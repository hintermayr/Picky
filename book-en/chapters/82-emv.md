# 82 EMC and Signal Integrity: When It Only Almost Works

\epigraph{“The most treacherous device is the one that mostly works. The bug that comes only sometimes often lives in the ground.”}{--- Mammut}

Some bugs are not in the code and not in the schematic --- they live in the *physical reality* of
the board: in ground loops, in coupled-in noise, in lines that behave like antennas. The device
runs flawlessly on the lab bench and goes haywire in the field the moment a motor starts or a
phone transmits. This topic --- *electromagnetic compatibility* (EMC) and *signal integrity* ---
is not a firmware topic in the narrow sense, and yet it costs firmware developers more nights
than any pointer bug. That is why you must at least *know* it.

## The problem: the chip does not live in a vacuum

In theory, current flows through defined lines and ground is 0\,V everywhere. In reality every
line has resistance and acts as an antenna, every fast edge radiates interference, and “ground”
is not a single point but a network in which currents create small voltage differences. A
digital chip with sharp edges is at once *aggressor* (it radiates) and *victim* (it gets
disturbed).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=8mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=9mm, align=center}]
  \node[b] (mcu) {MCU};
  \node[b, right=22mm of mcu] (mot) {Motor};
  \draw[pickyGray, line width=0.8pt] (mcu.east) -- (mot.west);
  \draw[decorate, decoration={coil, segment length=2mm, amplitude=1.3mm}, pickyAccentD]
    (0.3,-1) -- (3.0,-1);
  \node[pickyAccentD, font=\scriptsize] at (1.65,-1.5) {interference couples through the shared ground};
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (mot.south) to[out=-90,in=0] (3.0,-1);
\end{tikzpicture}
\caption{The motor disturbs the MCU through the \emph{shared} ground line --- a classic coupling path that no schematic shows.}
\end{figure}

## Decoupling: the capacitor at the chip

The first and most important measure: the *decoupling capacitor* (also *bypass capacitor*).
Right at the supply pins of every chip sits a small capacitor (typically 100\,nF) that serves as
a local energy store. When the chip draws a lot of current in an instant (an edge switches), the
nearby capacitor supplies it --- instead of the current having to be fetched through the long
supply line, laden with resistance and inductance, which would create a voltage sag there.

\begin{hinweis}[The 100-nF capacitor you must never forget]
One 100-nF capacitor \emph{directly} at the supply pins of every chip --- as close as possible
--- is the most effective and cheapest EMC measure there is. If it is missing, the supply sags
briefly at every load spike, and the chip does inexplicable things: sporadic resets, swallowed
bits, crashes under load. Many “firmware” bugs that no one finds are in truth missing or
too-distant bypass capacitors. When a device behaves mysteriously, \emph{especially under load},
the power supply is the first suspect --- even before the code.
\end{hinweis}

## Grounding: the secret chief culprit

“Ground” is the most underestimated part of any circuit. If the large current of a motor flows
through the same ground line on which a sensitive sensor also hangs, it creates small voltage
fluctuations there --- and the sensor measures them along as interference (*ground loop*, *ground
bounce*). The remedies are matters of craft:

- **Star ground** --- all grounds converge at *one* point instead of in a chain, so the motor
  current does not flow through the sensor ground.
- **Separate ground planes** for loud (power) and quiet (analog) regions, joined at one point.
- **Short, wide ground lines** with little resistance and inductance.

\begin{hinweis}[Analog and digital: think them apart]
A recurring pattern: the analog ADC part (Chapter 80) and the loud digital/power part should
have their own clean ground that meet only at \emph{one} point (near the supply). Otherwise the
sensitive ADC “hears” every digital edge and every motor current along in its ground --- and the
finest signal chain from Chapter 81 is of no use. The separation of analog and digital ground is
one of the most important layout decisions; the firmware cannot repair a bad ground plan.
\end{hinweis}

## What the firmware can contribute

EMC is predominantly a hardware and layout topic --- but the firmware is not powerless:

- **Slower edges.** Some PICs allow throttling the *slew rate* (edge steepness) of the outputs.
  Slower edges radiate less. Where no high speed is needed, this helps.
- **Do not switch everything at once.** If the firmware switches many outputs *on the same beat*,
  the interference adds up. A slight staggering spreads it out.
- **Software de-noising.** A CRC (Chapter 71) on data lines, multiple measurement at the ADC
  (Chapter 80), plausibility checks (Chapter 43) catch the *consequences* of interference, even
  if they do not remove the cause.

\begin{aufgabe}[Cornering a “ghost bug”]
A device runs perfectly on the bench. In use --- mounted on a machine, next to a contactor --- it
occasionally crashes, always when the contactor switches. Code and schematic look flawless. Name
the three most likely physical causes and one countermeasure each --- and why do you look for the
bug in the firmware last here?
\end{aufgabe}

\begin{loesung}
The pattern “crash exactly when a contactor switches” screams of an \emph{interference
coupling}, not of a software bug. Three likely causes: \textbf{(1) Supply sag} --- the contactor
draws a current surge on switching that briefly collapses the MCU's supply and resets it. The
remedy: stronger bypassing, a separate supply, a larger buffer capacitor. \textbf{(2) Coupled-in
voltage spike} --- the contactor coil creates on switching off a high induced voltage that
couples into the MCU over lines or ground. The remedy: a \emph{freewheeling diode} (or an RC
element) across the coil that smothers the spike --- the classic, often forgotten measure.
\textbf{(3) Ground loop} --- the switching current flows through a shared ground and disturbs.
The remedy: a clean star ground, separate grounds. \textbf{Why the firmware last?} Because the
symptom is \emph{coupled in time to a physical event} (the contactor), not to a program state ---
software does not crash “because something switches nearby” except by the detour of a physical
disturbance. Whoever searches the code for days here is looking in the wrong place; the
freewheeling diode across the coil solves such cases more often than any code change. The lesson:
a bug that correlates with an \emph{electrical event in the surroundings} is, until proven
otherwise, an EMC problem.
\end{loesung}

With EMC and grounding we have touched the physical reality in which firmware runs. This reality
delivers its data through sensors --- and those are rarely as simple as their datasheet promises.
How to truly understand a sensor, from its characteristic curve to its calibration, is shown in
the next chapter.
