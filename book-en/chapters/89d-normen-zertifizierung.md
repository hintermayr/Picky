# 89d Standards and Certification: What a Product May Do

\epigraph{“A device that works only in the lab is an experiment. One that may go to market is a product.”}{--- Mammut}

Firmware that runs in the lab is not yet a product. Before a device may be sold, it must
prove that it is *safe*, *disturbs no one*, and itself stays *immune to disturbance*. This chapter gives
the overview of which standards concern an embedded device and --- more important for us --- how the
*firmware* contributes to this conformity. It does not make you a certification expert, but a
developer who knows the hurdles before stumbling over them.

## The CE mark: three pillars

In Europe almost every electronic device carries the **CE** mark --- the manufacturer's declaration
that it meets the applicable EU directives. For a typical microcontroller device, three
pillars stand behind it:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm]
  \tikzstyle{s}=[draw, rounded corners, align=center, minimum width=30mm, minimum height=12mm, fill=codeBg]
  \node[s] (emv) {\textbf{EMC}\\does not disturb \&\\is immune};
  \node[s, right=of emv] (sich) {\textbf{Safety}\\no danger\\to people};
  \node[s, right=of sich] (funk) {\textbf{Radio}\\(if a transmitter)\\frequencies \& power};
\end{tikzpicture}
\caption{The three pillars of CE conformity for a typical embedded device --- the third falls away if nothing transmits.}
\end{figure}

- **EMC** (electromagnetic compatibility, Chapter 82): the device must not *disturb* others
  (emission) and must itself be *immune* to disturbances (immunity). Here firmware contributes
  directly.
- **Electrical safety:** no dangerous voltages, no fire/touch hazard --- above
  all a question of the hardware, but firmware must allow no dangerous states.
- **Radio** (only if the device transmits, Chapter 89a): compliance with the allowed frequencies and
  transmit powers --- mostly covered by a pre-certified module.

## How firmware contributes to conformity

A widespread error is to think approval is a pure hardware matter. In fact firmware noticeably influences
the test result:

- **Emission:** steep clock edges, fast simultaneous switching of many outputs, and
  high clock frequencies *radiate*. Firmware that clocks only as fast as necessary (Chapters 55, 69),
  makes edges gentler, and spreads out load changes eases the EMC test.
- **Immunity:** a disturbance pulse can flip a bit in RAM, corrupt a bus access, derail the
  program counter. Defensive firmware (Chapters 43, 66) catches that: watchdog
  (Chapter 28), plausibility checks, CRC over critical data (Chapter 71), defined
  fallback states. A device that catches *itself* after a disturbance passes the
  immunity test where a naive one would hang.

\begin{hinweis}[Conformity is planned in, you do not test it in afterwards]
The most expensive mistake is to consider EMC and safety only on the finished device. If a device fails
the test, a redesign of board \emph{and} firmware is often unavoidable ---
months lost. Therefore: watchdog, fallback states, moderate clocks, and spread-out load changes from
the start. Conformity is a \emph{design} property, not a retrofit --- the same
principle as with safety and documentation throughout the whole book.
\end{hinweis}

## Functional safety: when failure becomes dangerous

If a device controls something whose failure can *endanger people* (medicine, vehicle, machine),
a further layer comes in: **functional safety** (standards such as IEC 61508, ISO 26262 for the
car). It demands not only that the device works correctly in the normal case, but that even in the
*fault case* it goes into a *safe state* --- and that you *demonstrate* this through process, analysis, and
proofs. That shapes the firmware deeply: defined safe states, self-tests (POST,
Chapter 87), redundant checks, and seamless documentation (Chapter 88), of *why* you
may believe the device is safe. MISRA (Chapter 66) here is often not optional, but mandatory.

\begin{aufgabe}[Firmware's contribution to approval]
A device fails the EMC immunity test: when a disturbance field is radiated in, it occasionally
“hangs” and no longer responds. The hardware is already cleanly built. Name
three firmware measures that let the device pass the test, and explain why they
work.
\end{aufgabe}

\begin{loesung}
\textbf{(1) Activate the watchdog} (Chapter 28). If a disturbance pulse derails the program counter,
so that the program hangs in an endless loop or in nowhere, the watchdog that is no longer
“fed” in time triggers a \emph{reset} --- the device restarts and catches
itself instead of staying dead. That is exactly what the immunity test wants to see: recovery without
intervention. \textbf{(2) Periodically re-set critical registers/states and check them by CRC}
(Chapter 71). A flipped bit in a configuration register (say the pin direction) can
paralyze a device; if the firmware rewrites the important registers regularly and checks critical
RAM data against a CRC, it detects and heals such corruptions before they lead to hanging.
\textbf{(3) Plausibility and timeout checks} (Chapter 43). Every wait loop on a
hardware event gets a \emph{timeout} instead of waiting forever; every input value is checked against
sensible limits. Thus the firmware never stays stuck indefinitely in a disturbed state,
but aborts and returns to a defined one. \textbf{Why they work:} the test
simulates real disturbances; it does not want \emph{nothing} to happen (that is hardly achievable),
but the device to \emph{recover itself} and never linger in a dangerous or dead state.
All three measures provide exactly that --- detect, reset, keep running. The lesson:
EMC robustness is half hardware and half defensive firmware.
\end{loesung}

With that, the path from the single bit to the approved, mass-produced, and documented
product has been fully walked. What began in the main text is deepened by the appendices: references,
tables, and the great collection of exercises with which you take what you have learned into your own hands.
