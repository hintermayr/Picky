# 32 The Calculators: PIC24 and dsPIC

\epigraph{“At 16 bits, computing begins to be a joy.”}{--- Mammut}

With the leap to 16 bits we enter a new world. The PIC24 family computes with
numbers twice as wide, has considerably more memory, and a more modern,
C-oriented architecture. Its famous sister, the *dsPIC*, carries on top of that a
digital signal processor within. Both are compiled with Microchip's XC16 --- that
compiler with which, in this project, we built the dsPIC example.

## Computing more broadly, programming more comfortably

The most striking difference is the word width: 16 bits. An addition of two 16-bit
numbers is now *one* instruction, where the 8-bit PIC needed two. Computations that
on the small parts were laborious and slow run fluidly here. On top of that comes
more memory --- kilobytes of RAM instead of hundreds of bytes --- and an architecture
with several working registers instead of the one W. For the C programmer this feels
noticeably freer: fewer battles with scarcity, more room for clear code.

Important for the understanding from Chapter 18: the 16-bit PICs too are at their
core Harvard (separate buses), but they have a mechanism (*Program Space
Visibility*) that maps a section of the flash into the data space --- through which
normal pointers to constants work largely as expected. The Harvard trap already
hurts markedly less here than on the PIC16.

## The "ds": a signal processor on board

What is special about the dsPIC hides in the "ds" --- *digital signal*. It carries
computing units within that accomplish a *multiplication together with accumulation*
in a single clock cycle (*Multiply-Accumulate*, MAC). That sounds specialized, but
it is the core of countless tasks: digital filters, audio processing, motor control
--- everywhere there you compute sums of products, and precisely those the dsPIC does
lightning-fast.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=20mm, minimum height=9mm, align=center},
  mac/.style={box, fill=pickyAccent!18, minimum width=24mm},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (a) {value A};
  \node[box, below=4mm of a] (b) {value B};
  \node[box, right=12mm of a, yshift=-7mm] (mul) {$\times$};
  \node[mac, right=10mm of mul] (acc) {accumulator\\{\scriptsize $+=$}};
  \draw[arr] (a) -| (mul);
  \draw[arr] (b) -| (mul);
  \draw[arr] (mul) -- (acc);
  \draw[arr] (acc.north) to[bend left=40] node[above,font=\scriptsize\itshape,text=pickyGray]{1 clock} (acc.east);
\end{tikzpicture}
\caption{Multiply-Accumulate in the dsPIC: multiply and sum in one clock cycle ---
the heart of every signal processing.}
\end{figure}

\begin{hinweis}[When the dsPIC pays off]
For pure control tasks --- switching legs, UART, simple logic --- a dsPIC is waste; a
PIC16/18 does the job. The dsPIC pays off as soon as there is \emph{computing} to do,
and that in real time: an audio filter, a field-oriented motor control, a fast
control loop. Then its MAC unit is not luxury but the precondition that the
computation fits into the available time at all.
\end{hinweis}

## Code on the dsPIC --- and the XC16 catch

For the HAL and the application code little changes: `TRISB`, `LATB`, `PORTB` are
named the same, only they are 16 bits wide, and the individual bits are addressed by
the manufacturer headers as `_TRISB0` (with a leading underscore). The Picky HAL
groups PIC24 and dsPIC together in the group `PICKY_16BIT` and writes the registers
accordingly.

In building there lurks a catch that we dug out laboriously in this project:

\begin{hinweis}[XC16 needs the linker script explicitly]
In the XC16 installation used here, the device linker script (the \texttt{.gld} file
with the chip's memory layout) is \emph{not} applied automatically. If it is missing,
at link time all SFR symbols (\texttt{\_TRISB}, \texttt{\_LATB} \dots) remain
unresolved --- the program compiles, but cannot be linked together. The solution: pass
along the right \texttt{.gld} with \texttt{-T}. Picky now finds it itself. Moreover,
\texttt{xc16-bin2hex <elf> -omf=elf} writes the \texttt{.hex} beside it, and the FGS
config pragmas collide on the dsPIC33FJ128MC802 with the linker script --- you leave
them out. Such details are the reason an IDE like Picky exists: you get them right
once, then never set eyes on them again.
\end{hinweis}

This project's dsPIC example (`examples/blink-dspic`, a dsPIC33FJ128MC802) builds
through exactly this way --- the disassembly shows `bclr.b` for the TRIS bit and
`btg.b` for toggling the LAT bit, the 16-bit relatives of the `BCF`/`BTG`
instructions from the last chapter. The same blink thinking, only 16 bits wide.

With PIC24 and dsPIC we have explored the middle class --- broader, faster, with a
signal processor for the computing load. There remains the upper class, which belongs
to a quite different line of computing history and feels noticeably more "normal": the
PIC32 with its MIPS core --- and, new in Picky, the ARM Cortex relatives. To them
belongs the next chapter.
