# 89la Debugging on Real Hardware: ICD and PICkit

\epigraph{“The simulator is an honest model. The hardware is the truth. Between the two lies the most interesting gap.”}{--- Mammut}

The simulator (Chapter 50a) is the laboratory before the hardware: fast, patient, stoppable at any
time. But it remains a *model* --- it knows only what was programmed into it. The real chip
on the real board hangs on real sensors, real noise, real timing. At some point you must
debug where it really happens. This chapter shows with what --- and where the boundary
between simulator and hardware runs.

## The in-circuit debugger: a window into the running chip

An *in-circuit debugger* (ICD) is a small device between the PC and the target chip --- at Microchip the
*PICkit* and *MPLAB-ICD* lines. It uses a few legs of the PIC (the programming/debug lines)
to control the firmware *inside the installed chip*, as if you sat right inside it:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=10mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=22mm, minimum height=9mm, fill=codeBg]
  \node[bx] (pc) {PC\\(MPLAB/Picky)};
  \node[bx, right=12mm of pc] (icd) {PICkit /\\ICD};
  \node[bx, right=12mm of icd] (ziel) {target PIC\\on board};
  \draw[<->, pickyGray] (pc) -- node[above, font=\scriptsize]{USB} (icd);
  \draw[<->, pickyAccentD] (icd) -- node[above, font=\scriptsize]{ICSP} (ziel);
\end{tikzpicture}
\caption{The in-circuit debugger sits between the PC and the target chip and controls, over a few ICSP lines, the firmware in the installed PIC.}
\end{figure}

With it you can do the same as in the simulator --- set breakpoints, step through, look at registers
and variables ---, but on the *real* device, with all the real inputs. The same lines
(ICSP, *In-Circuit Serial Programming*) also serve for *flashing*; debugger and programmer
are often the same device.

\begin{hinweis}[Debugging costs resources of the target chip]
Unlike the simulator, the hardware debugger “borrows” some resources of the target chip: a
few legs (the debug lines must then not be otherwise occupied), some program memory,
and often a hardware breakpoint unit with a limited count. That is why a chip \emph{in
debug mode} behaves minimally differently than in free running --- the notorious bugs that appear “only without the debugger”
or “only with the debugger”. Whoever knows this looks in the right place: if a
bug vanishes as soon as the debugger is attached, often a timing or an occupied-pin problem is at play.
\end{hinweis}

## When simulator, when hardware?

Both tools have their place --- and you waste time if you take the wrong one:

- **Simulator** (Chapter 50a): for *pure logic* --- does the function compute correctly? Is the
  state machine right? Does the debouncing work? Everything that depends only on the code you check here faster
  and more comfortably, without hardware, with arbitrarily many breakpoints and stoppable time.
- **Hardware debugger:** for everything that needs the *real world* --- real sensor values, real
  timing on fast buses, disturbances, analog behaviour, the interplay with real
  chips. What the simulator does not know, only the hardware shows.

\begin{werkstatt}[The right order of tools]
A proven debugging ladder, from the cheapest to the most expensive tool: \textbf{(1)} clarify logic in the
\emph{simulator} (fast, free). \textbf{(2)} If it stays unclear, look into the real device at the \emph{hardware
debugger} with breakpoints. \textbf{(3)} If it is about \emph{signals} rather than
code --- smeared edges, voltage dips, bus timing ---, reach for the \emph{oscilloscope/logic
analyzer} (Chapter 89b). Each step clarifies what the previous one left open. Whoever begins right away with the
most expensive tool pays more time, not less.
\end{werkstatt}

\begin{aufgabe}[Simulator, debugger, or scope?]
Choose the suitable tool and justify: (a) A conversion function delivers wrong values for
certain inputs. (b) A sensor on the I²C bus delivers garbage only on the real device, never
reproducibly, occasionally. (c) The chip restarts sporadically, and you suspect a
voltage dip.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Simulator.} A conversion function depends only on the code and its inputs --- pure
logic. In the simulator (Chapter 50a) you feed in the critical inputs, set a breakpoint and
see step by step where the result deviates --- fast, free, without hardware. Debugger
or scope would be unnecessary effort here. \textbf{(b) Hardware debugger} (and possibly a logic analyzer).
That it occurs \emph{only on the real device} and \emph{not reproducibly} rules out the simulator
--- it does not know the real sensor, the real bus timing, and the real noise. At the
hardware debugger you observe the real values; if it turns out to be about the bus \emph{timing} or
missing ACKs, the logic analyzer rounds it out with the decoded I²C traffic (Chapter 89b, 58).
\textbf{(c) Oscilloscope.} A sporadic restart from a suspected voltage dip is an
\emph{analog} problem: only the scope shows the voltage trace over time and, with a
trigger “when $U$ falls below the threshold”, catches the rare dip (Chapter 89b, 82). A
debugger would be on the wrong track here, because the problem arises \emph{before} the software ---
and the debugger might even mask the dip (see the note above). \textbf{The lesson:}
Pure logic → simulator; real behaviour/values → hardware debugger; signals/voltages → scope.
The nature of the bug chooses the tool, not habit.
\end{loesung}

The debugger shows *what* the firmware does at runtime. What the build actually *produced* ---
how much flash and RAM are occupied, how much stack is still free ---, stands in a document that
many never open: the map file. That is the subject of the next chapter.
