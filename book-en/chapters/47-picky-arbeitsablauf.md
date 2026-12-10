\part{Programming with Picky}

# 47 The Workflow with Picky

\epigraph{“A tool is good when it gets out of your way --- and is at hand in the right moment.”}{--- Mammut}

In Chapter 7 we set up Picky; throughout the whole book we have used its HAL. Now that you
know the machine from the inside, a part of its own for the tool itself is worthwhile. For
Picky is more than a start button: it is a seamless workflow from the empty folder to the
blinking LED --- and, as we will see, even across the change of the processor.

This eighth part tells how one works with Picky *daily*: the cycle of building, flashing,
and checking (this chapter), the graphical hardware configurator as with Microchip's MCC
(Chapter 48), the portable HAL and the processor change (Chapter 49), and finally the ARM
world of the PIC32C (Chapter 50). Whoever only wants to make the LED blink got by with
Part II; whoever wants to *master* Picky is in the right place here.

## The cycle: Choose, Build, Flash, Check

Every firmware development with Picky revolves around a small, always-identical cycle. One
chooses the target once, and from then on one repeats four motions until the program does
what it should:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=14mm,
  pstep/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
               fill=codeBg, minimum width=26mm, minimum height=9mm, align=center},
  pstart/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
               fill=pickyAccent!14, minimum width=30mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[pstart] (sel) {Choose compiler \& MCU};
  \node[pstep, below=of sel] (edit) {write \texttt{main.c}};
  \node[pstep, below=of edit] (build) {\textbf{Build}\\{\scriptsize produce .hex}};
  \node[pstep, below=of build] (check) {\textbf{Check Code}\\{\scriptsize cppcheck}};
  \node[pstep, right=22mm of build] (flash) {\textbf{Flash}\\{\scriptsize onto the chip}};
  \node[pstep, right=22mm of check] (debug) {\textbf{Debug}\\{\scriptsize gpsim/GDB}};
  \draw[arr] (sel) -- (edit);
  \draw[arr] (edit) -- (build);
  \draw[arr] (build) -- (check);
  \draw[arr] (build) -- (flash);
  \draw[arr] (flash) -- (debug);
  \draw[arr] (check.west) to[out=180,in=180] (edit.west);
\end{tikzpicture}
\caption{The Picky cycle: choose once, then build/check/flash/debug in rhythm.}
\end{figure}

What is special is not *that* these steps exist --- every development knows them. What is
special is that Picky bundles them in *one* place and links them to the target decision
made once. You choose `PIC16F877A` with SDCC --- and from then on every build, every
flash, and every check knows which chip with which compiler it is working for. No `-mcpu`
by hand, no forgotten linker script.

## Step zero: the project

Everything begins with *Create New Project*. Picky asks for a name and generates the
familiar structure from Chapter 7: `main.c`, the HAL copy under `lib/picky-hal/`, the
project files under `.vscode/`, and the readable configuration under `.picky/`.

Since the most recent versions, still more happens when *choosing the MCU*: if the project
has no `main.c` yet or no HAL, Picky creates both right away for the chosen controller. So
one can, even in an empty folder, simply press "Choose compiler & MCU" and immediately
have a compilable skeleton --- the creation of a project and the choice of the target
merge into one motion.

\begin{hinweis}[Everything visible, nothing hidden]
Picky stores the entire project configuration as readable files in the project ---
compiler, target MCU, clock frequency, config bits. Nothing lies in a hidden database.
This has two consequences: your firmware is \emph{reproducible} (a colleague with the same
folder builds the same \texttt{.hex}), and it is \emph{versionable} (the configuration
belongs in your Git repository like the source text itself).
\end{hinweis}

## Building: from `main.c` to `.hex`

The *build* invokes the chain described in Chapter 6 --- compiler, assembler, linker ---
with exactly the switches that fit the chosen target. In doing so Picky sets up a VS Code
*task* in the background; you see the result in the terminal and, on errors, as clickable
markers directly in the source text.

What Picky takes off your hands is the knowledge of each chain's peculiarities:

- For **SDCC**, the right processor switch and the PIC port.
- For **XC8**, the device pack (DFP) and the config-bit syntax.
- For **XC16**, the device linker script (`.gld`), which is otherwise easily forgotten ---
  Picky looks for it and passes it with `-T` (see the pitfall in Chapter 7).
- For **XC32**, the DFP, which must be named with `-mdfp=` --- with the PIC32C even in
  nested form down to the exact subvariant (Chapter 50).

All intermediate products land in a build folder; the finished `.hex` is what then travels
onto the chip. Remember this folder: with the processor change it becomes important
(Chapter 49).

## Flashing: onto the real chip

*Flash* transfers the `.hex` onto the hardware. Picky supports two ways for this:

- **`ipecmd`** --- the command-line tool from MPLAB X. It addresses the modern Microchip
  hardware: the programmers **PICkit 4** and **PICkit 5**, the debuggers **ICD 3**,
  **ICD 4**, and **ICD 5**, plus **ICE 4**, **SNAP**, and the on-board variants (PKOB).
  For 16-/32-bit parts `ipecmd` is the standard way, and Picky sets it up automatically for
  PIC24/dsPIC/PIC32/PIC32C.
- **`pk2cmd`** --- the classic tool for the aged PICkit 2, useful for the old 8-bit PICs.

Which *programmer* exactly is connected you tell Picky through the setting
`picky.programmer`; the list ranges from the PICkit 4/5 through ICD 3/4/5 to the on-board
debuggers. So the right tool code lands in the `ipecmd` call without your having to look it
up.

\begin{hinweis}[First the simulator, then the wire]
For many exercises in this book you need \emph{no} hardware. The simulator \texttt{gpsim}
(Chapter 10) runs the \texttt{.hex} on the computer; you can observe LEDs, registers, and
stimuli. Flash only when the simulator confirms the behavior --- that saves time and spares
the chip.
\end{hinweis}

## Checking: find errors before they drive

*Check Code* runs `cppcheck` over the source text --- a static analysis that finds errors
the compiler lets pass: uninitialized variables, dead assignments, suspicious comparisons.
Especially in firmware, where an error first shows up on the running device, this step is
worth gold. Part VII devoted a whole chapter to it (Chapter 44); here it suffices: Picky
makes it a button press, and the finds appear as markers in the editor.

## Debugging: watch what happens

If the behavior remains puzzling, only watching helps. Picky sets up the debug
configuration for this --- in the simulator `gpsim` for the 8-bit world, over GDB for the
larger families. Set breakpoints, let the program run step by step, observe registers and
variables. Chapter 10 shows the technique in detail; the point here is that debugging too
is part of the same cycle and not a break-out into a foreign tool.

\begin{werkstatt}[Run through the cycle once in full]
Take the blink project from the Prologue and deliberately walk through every step of the
cycle:

\begin{enumerate}
  \item \emph{Choose compiler \& MCU} --- say \texttt{PIC16F877A} with SDCC.
  \item \emph{Build} --- does a \texttt{.hex} appear in the build folder?
  \item \emph{Check Code} --- does \texttt{cppcheck} report anything? (With a clean blink:
        nothing.)
  \item \emph{Debug} in the simulator --- do you see the bit at \texttt{PORTB} flip?
\end{enumerate}

Only when the simulator shows the blinking is the fifth step worthwhile: \emph{Flash} onto
real hardware, if available.
\end{werkstatt}

The cycle is in hand. But so far we have set up the hardware by hand in `main.c` --- clock
source, peripherals, legs. In the next chapter we hand this diligent work over to the
*hardware configurator*, which does it graphically and generates code from it --- just as
one knows it from Microchip's MCC.
