# 50a Simulating and Debugging with Picky

\epigraph{“An error you see is already half fixed. A debugger makes the invisible visible.”}{--- Mammut}

Every workshop so far ended with "build and let it run." But what does one do when it does
*not* run --- when the LED stays silent, the value is wrong, the program hangs at an
inexplicable spot? Then no guessing helps, but *looking*. Picky brings along for this a
built-in *simulator* and *debugger*: one lets the program run on the computer, halts it,
goes step by step forward, and examines every register and every variable. This chapter
leads step by step through this most powerful tool of the workbench.

## Simulator and debugger --- the difference

Two terms that often blur together:

- A **simulator** *runs your program without real hardware*. Picky uses *gpsim* for this,
  which recreates an 8-bit PIC in the computer --- with registers, memory, time, and even
  simulated inputs/outputs. You need no chip, no cable, no programmer.
- A **debugger** *controls* this execution: halt, go step by step, set breakpoints, look
  into variables and registers. Picky connects the debugger of VS Code with gpsim, so that
  you work in the familiar debug window --- with your C source text, not with assembler.

\begin{hinweis}[First simulate, then flash]
The order is method, not convenience. In the simulator every run is seconds-fast, every
state visible, and nothing breaks. On real hardware every attempt costs a flash operation,
and the error hides behind opaque behavior. Whoever first clarifies in the simulator
\emph{that} the logic is right, and then flashes to check the \emph{wiring}, saves hours.
The simulator is the lab, the hardware the stage.
\end{hinweis}

## Step by step: a debug session

Let us go through a complete session, just as one conducts it daily.

**Step 1 --- Get the project ready.** Open an 8-bit project (say for the `PIC16F877A`).
Make sure, via *Choose compiler & target MCU*, that a chip supported by gpsim is chosen ---
only 8-bit PICs (PIC10/12/16/18) can be simulated.

**Step 2 --- Start the simulation.** In the Picky sidebar, press *Simulate \& Debug*. Picky
now does two things in one go: it *builds* the project fresh (the debugger needs the
just-generated file with the debug symbols) and then *starts* gpsim under the control of
the VS Code debugger. If the build fails, Picky aborts and shows the error --- a stale state
is never simulated.

**Step 3 --- Halt at the start.** By default the debugger halts *on entry* --- the first
line of your program is marked, the machine stands still. Nothing has happened, everything
is ready. At the top you see the control bar: Continue, Step Over, Step Into, Step Out,
Restart, Stop.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  btn/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=24mm, minimum height=8mm, align=center}]
  \node[btn] (c)  {\textbf{Continue}\\{\scriptsize to breakpoint}};
  \node[btn, right=of c]  (o)  {\textbf{Step Over}\\{\scriptsize line, without entering}};
  \node[btn, right=of o]  (i)  {\textbf{Step Into}\\{\scriptsize into the function}};
  \node[btn, right=of i]  (u)  {\textbf{Step Out}\\{\scriptsize function done}};
\end{tikzpicture}
\caption{The four basic commands of every debugger --- with them one moves through the halted program.}
\end{figure}

**Step 4 --- Set a breakpoint.** Click to the left of a line number --- a red dot appears, a
*breakpoint*. Press *Continue*: the program runs right up to this line and halts there. In
this way one skips the uninteresting part and lands directly at the suspect spot.

**Step 5 --- Go step by step.** With *Step Over* you execute the current line and halt at
the next --- a function call is handled as *one* step in the process. With *Step Into* you
descend *into* a called function to watch it. In this way one follows the flow right to
where it goes wrong.

**Step 6 --- Look at variables and registers.** On the left the debugger shows the
*variables* in the current scope with their values. Hover in the code over a variable name,
and its value appears as a little bubble. Especially valuable in firmware: you also see the
*hardware registers* --- `PORTB`, `TRISB`, the SFRs --- and thus what the chip is just now
doing "at its legs."

\begin{hinweis}[The glance that spares a thousand \texttt{printf}]
Beginners scatter \texttt{hal\_uart\_puts("here!")} through the code to see where the
program runs. That works, but is tiresome and alters the timing. The debugger shows you
\emph{the same} state without changing a line: halt, look, go on. Especially with a wrong
\emph{value} this is unbeatable --- you see not only \emph{that} it is wrong, but \emph{from
which line} it becomes so.
\end{hinweis}

## Observe registers and legs

What is special about a PIC simulator compared to an ordinary program debugger: it knows
the *hardware*. gpsim simulates the registers, and many peripherals besides. You can

- observe the value of an *output register* (`LATB`/`PORTB`) and so check whether your code
  flips the right bit --- without an LED,
- apply *stimuli* to inputs, that is, simulate that a button is pressed, and see how the
  program reacts,
- let the *clocks and timers* run along and trace time in the simulator forward and
  backward.

In this way one finds errors that would be almost invisible on the real hardware --- say a
program that sets the right bit but in the wrong port, or a timer that never expires
because a prescaler is set wrong.

## The larger families: the GDB way

gpsim simulates only 8-bit PICs. What if your target is a PIC24, dsPIC, or PIC32? Then the
way leads over *GDB*, the GNU debugger, which comes with XC16/XC32 --- either against a
simulator of these tools or against real hardware over a debugger-programmer (PICkit 4/5,
ICD 4/5, Chapter 47). The *principle* is the same: halt, step, look at variables and
registers. Only the machinery beneath differs. If one presses *Simulate \& Debug* on a
16-/32-bit target, Picky points kindly to this way, instead of starting an unsuitable
simulator.

\begin{werkstatt}[Hunt a built-in error]
Build yourself an error deliberately, to practice the tool. Take the blink and make a
deliberate typo: set the output to \texttt{TRISB} instead of \texttt{LATB}, or flip the
wrong bit. Then:

\begin{enumerate}
  \item Press \emph{Simulate \& Debug} --- does it halt at the start?
  \item Set a breakpoint in the loop, \emph{Continue}.
  \item After each pass look at \texttt{PORTB} and \texttt{LATB} in the variable/register
        window --- does what should change, change?
  \item Find the moment where the state does \emph{not} match what you expect. \emph{That}
        is the error line.
\end{enumerate}

Whoever has learned to corner a self-built error this way also finds the real one --- not by
luck, but by looking.
\end{werkstatt}

With the simulator and the debugger the Picky workbench is complete: choose, build, check,
flash --- and, when it snags, look inside. With that the eighth part closes. In the next we
deepen techniques that go beyond the single peripheral --- the building blocks from which
serious firmware arises.
