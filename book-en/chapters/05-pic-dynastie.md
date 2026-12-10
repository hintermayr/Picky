# 5 The PIC Dynasty at a Glance

\epigraph{“You recognize a family not by its size, but by its likeness.”}{--- Mammut}

A name like *PIC* sounds like a single product, yet behind it stands a whole
dynasty, grown over more than three decades. Whoever does not know it loses
themselves in the datasheet jungle; whoever understands its order finds their
bearings on any new chip within minutes. This chapter draws the map. It is the last
of the historical part --- after it we reach for the tools.

## Where the name comes from

The abbreviation *PIC* originally stood for *Peripheral Interface Controller*, a
component that the firm General Instrument devised at the end of the 1970s to
relieve a large processor of tiresome input/output tasks. From this modest role ---
the little helper at the edge of the great system --- grew over the years an
independent star. Microchip Technology, which emerged in 1989 from the
semiconductor division, made the PIC one of the best-selling microcontrollers in
the world. Billions of units sit today in cars, household appliances, toys, medical
technology --- everywhere something must be *controlled* quietly and reliably.

The success had a reason already familiar to us: constancy. Microchip did not build
a completely new architecture every few years but extended the existing one
cautiously. Whoever mastered a PIC from 1995 recognized the one from 2015 again.
This loyalty to its own past is a gift for us: what you learn in this book does not
grow stale overnight.

## The four great houses

Let us imagine the dynasty as four houses, ordered by *word width* --- that number
from Chapter 3 which states how many bits the CPU processes in one stroke. The word
width is the most honest ordering concept, for it determines at once the compiler,
the performance class, and the feeling of programming.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  font=\sffamily,
  house/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
                fill=codeBg, align=center, text width=27mm,
                minimum height=22mm, inner sep=4pt},
  big/.style={house, fill=pickyAccent!14},
  lbl/.style={font=\sffamily\footnotesize\itshape, text=pickyGray}]
  \node[house] (a) {\textbf{PIC10/12/16}\\[2pt]{\footnotesize 8 bit}\\{\scriptsize SDCC · XC8}};
  \node[house, right=6mm of a] (b) {\textbf{PIC18}\\[2pt]{\footnotesize 8 bit}\\{\scriptsize SDCC · XC8}};
  \node[house, right=6mm of b] (c) {\textbf{PIC24 / dsPIC}\\[2pt]{\footnotesize 16 bit}\\{\scriptsize XC16}};
  \node[big, right=6mm of c] (d) {\textbf{PIC32}\\[2pt]{\footnotesize 32 bit}\\{\scriptsize XC32}};
  \draw[-{Stealth[length=2.6mm]}, draw=pickyGray, line width=0.8pt]
    ([yshift=-3mm]a.south west) -- ([yshift=-3mm]d.south east)
    node[midway, below, lbl] {more width, more memory, more speed $\longrightarrow$};
\end{tikzpicture}
\caption{The four houses of the PIC dynasty, ordered by word width.}
\end{figure}

### The house of the small ones: PIC10, PIC12, PIC16

Here it all begins. These 8-bit chips are the direct descendants of the first PICs:
a lean, elegant architecture with a single accumulator (the *W* register), a small
instruction set, and a particular memory model that we take apart in Chapter 30. A
PIC10 can get by with six legs and costs a few cents; the PIC16F877A from our
prologue is the comfortable patriarch of this house --- 40 legs, several ports,
UART, ADC. Whoever wants to grasp embedded programming from the ground up learns it
here, where the machine is so small that one can still survey every byte with the
eye.

Two dialects of the 8-bit instruction set play a role for us: the classic
*Mid-Range* (PIC16) and the more modern *Enhanced Mid-Range*. Both are served by
the free compiler SDCC as well as by Microchip's XC8.

### The house of comfort: PIC18

The PIC18 is, roughly said, the grown-up 8-bit PIC. Still eight bits wide, but with
more memory, more peripherals, an extended instruction set, and conveniences that
make life easier --- such as a real hardware stack and better pointer abilities that
C compilers gratefully use. Where the PIC16 is intended for the smallest control
task, the PIC18 aims at more demanding 8-bit projects with lots of input/output. It
too is served by SDCC and XC8.

### The house of the computers: PIC24 and dsPIC

With the leap to 16 bits a new world begins. The PIC24 family computes with numbers
twice as wide, has considerably more memory, and a more modern, C-oriented
architecture. Its famous sister, the *dsPIC*, additionally carries a *Digital
Signal Controller* inside it --- compute units that do multiplication and
accumulation in one clock, as one needs them for audio processing, motor control,
and digital filters. The "ds" stands for *digital signal*. Here we leave the free
SDCC: 16-bit PICs are translated by Microchip's XC16 compiler (GCC-based), which we
have set up for this project's dsPIC example.

### The house of the heavyweights: PIC32

On the far right, at the end of the map, stands the PIC32 --- and it falls out of
line, for inside it no PIC heart beats any longer but a *MIPS* core, a 32-bit
architecture from an entirely different line of computing history. That means: large
word width, much memory, high clocks, and --- remember Chapter 3 --- the *von
Neumann* build instead of Harvard, with all the conveniences that follow from it.
PIC32 is the family for networking, USB, graphics, and compute load. It is
translated with XC32, likewise GCC-based; for it too we have built a verified
example in this project.

\begin{hinweis}[A PIC that is no PIC]
The PIC32 carries the family name for marketing reasons but is at the core a MIPS
CPU. For us that means: the \emph{idea} (registers, GPIO, timers, peripherals)
stays the same, but many details --- instruction set, memory model, some register
names --- follow the MIPS world. Exactly for this reason the Picky HAL separates the
32-bit family cleanly (\texttt{PICKY\_32BIT}), while it groups 8- and 16-bit more
closely together.
\end{hinweis}

## How to read a concrete chip

Microchip's part numbers look at first glance like gibberish --- `PIC16F877A`,
`dsPIC33FJ128MC802`, `PIC32MX795F512L`. Yet they follow a logic, and whoever
deciphers it reads half the story from the name already. Let us take apart the
dsPIC of our example:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\ttfamily\small, node distance=0pt]
  \node (n) {dsPIC33FJ128MC802};
  \node[below=9mm of n.west, anchor=west, font=\sffamily\scriptsize, text=pickyGray, align=left]
    {\textbf{dsPIC33} family (16-bit DSC)\quad
     \textbf{FJ} variant identifier\\
     \textbf{128} 128\,KB flash\quad
     \textbf{MC} motor-control peripherals\quad
     \textbf{802} package/pin variant};
  \draw[draw=pickyGray, line width=0.5pt] (n.south) ++(0,-1mm) -- ++(0,-3mm);
\end{tikzpicture}
\caption{A part number is a profile: family, memory, peripherals, package.}
\end{figure}

The exact rules differ between the families, but the pattern is stable: at the front
the family, then a flash hint (often as a number in kilobytes), then letters for
special peripherals, lastly a package and pin variant. The `F` almost always stands
for *flash* program memory. With a little practice the name of a PIC tells you in
which league it plays before you have even opened the datasheet.

\begin{werkstatt}[Three chips, one profile]
Decipher the three example chips of this book and enter what the name reveals. Check
your guess afterward against the datasheet --- that is the best exercise there is:

\begin{center}
\begin{tabular}{@{}lll@{}}
\toprule
\textbf{Part number} & \textbf{Family / width} & \textbf{Hint in the name} \\
\midrule
PIC16F877A          & 8-bit Mid-Range  & \texttt{F} = flash \\
dsPIC33FJ128MC802   & 16-bit DSC       & \texttt{128} KB, \texttt{MC} = motor \\
PIC32MX795F512L     & 32-bit (MIPS)    & \texttt{512} KB, \texttt{L} = 100-pin \\
\bottomrule
\end{tabular}
\end{center}

These three accompany us through the whole book: the PIC16 as the teacher of the
fundamentals, the dsPIC as the bridge to the 16-bit world, the PIC32 as the glimpse
of the upper class. On them we will see every idea three times --- and in doing so
grasp what stays the same and what changes.
\end{werkstatt}

## One family, one thinking

It is tempting to see the four houses as four different worlds that one must learn
singly. This book holds the opposite conviction: there is *one* PIC thinking, and
the families are its dialects. In all four it holds:

- One speaks with the hardware through **registers**.
- A digital leg has a **direction**, an **output value**, and an **actual state**
  (TRIS / LAT / PORT).
- Time is measured with **timers**, which are fed by a **clock**.
- The same **peripheral ideas** --- UART, SPI, I²C, ADC, PWM --- recur everywhere,
  only with other register names and widths.

Exactly for this reason this book is built the way it is. We learn the ideas once
thoroughly (Parts III and IV), write them in portable C with the help of the HAL,
and then see in Part V how the same thinking takes concrete shape in each family.
Whoever grasps the dynasty as a unity need not start over four times --- they learn
once and translate the rest.

With that the first part ends. We have gotten to know the language, the machine, and
the family --- the *origin*. Now it is time to set up the workbench. In the next
chapter the tools make their entrance: the compiler, the assembler, the linker, and
the programmer --- the chain that turns your text into a blinking LED. Let us lay the
datasheets aside and take matters into our own hands.
