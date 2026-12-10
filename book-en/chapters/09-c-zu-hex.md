# 9 How C Becomes a .hex

\epigraph{“To whoever can read the image, the machine keeps no secrets.”}{--- Mammut}

The LED blinks --- but we want more than function, we want understanding. In this
chapter we open the `.hex` file that stands at the end of the toolchain and look at
what really lands in the flash of the chip. It is one of those moments in which the
abstraction becomes transparent and one watches the silicon think.

## The .hex file is text

The first surprise for many: a `.hex` file is no mysterious binary file but plain,
readable text in the *Intel HEX* format. If one opens it in an editor, one sees
lines like these:

```text
:100000000A288A011F28831686018312850100308D
:0A0010008D000730831686018312FE
:00000001FF
```

Each line is a *record* and follows a fixed blueprint. Let us take the first one
apart:

- `:` --- every line begins with it.
- `10` --- the number of data bytes of this line, hexadecimal: 0x10 = 16 bytes.
- `0000` --- the target address to which these bytes belong.
- `00` --- the record type: 00 means "data."
- then the actual data bytes --- here the machine instructions.
- `8D` at the end --- a checksum over the whole line.

The last line `:00000001FF` is the *end-of-file* record: zero data bytes, type 01,
end. So the programmer knows that the image is complete.

\begin{hinweis}[Address plus content --- it is no more than that]
The whole purpose of the HEX format can be said in one sentence: it assigns an
address to each byte. "Write this byte to that flash address." A programmer does
nothing other than execute this assignment line by line. The checksum sees to it
that nothing slips on the way.
\end{hinweis}

## The memory image of a PIC

Where exactly the bytes go is determined by the *memory plan* of the chip --- and the
linker knows it from the linker script. A small PIC does not simply have "memory"
but several clearly separated regions, each with a fixed address and a fixed task.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=0pt]
  \def\w{42mm}
  \node[draw=pickyAccent, fill=pickyAccent!14, line width=0.7pt,
        minimum width=\w, minimum height=8mm, align=center] (v)
        {\textbf{Reset vector} \; (addr.\ 0x0000)};
  \node[draw=pickyAccent, fill=codeBg, line width=0.7pt,
        minimum width=\w, minimum height=8mm, align=center, below=0pt of v] (iv)
        {Interrupt vector \; (0x0004)};
  \node[draw=pickyAccent, fill=codeBg, line width=0.7pt,
        minimum width=\w, minimum height=20mm, align=center, below=0pt of iv] (prog)
        {Program code\\{\scriptsize (your functions)}};
  \node[draw=pickyAccent, fill=codeBg, line width=0.7pt,
        minimum width=\w, minimum height=9mm, align=center, below=0pt of prog] (cfg)
        {Config bits \& constants};
  \node[right=4mm of v, font=\scriptsize\itshape, text=pickyGray]
        {$\leftarrow$ here the CPU starts after reset};
\end{tikzpicture}
\caption{Rough flash memory image of an 8-bit PIC. At the very top the journey begins.}
\end{figure}

**The reset vector** lies at address 0x0000. After every reset --- at power-up, after
the watchdog, after a press of the reset button --- the CPU begins here, at the very
first instruction. That is why there usually stands a jump into your startup code.
The reset vector is the beginning of all things; without it the chip would not know
where it should start reading.

**The interrupt vector** (with the 8-bit PICs at 0x0004) is the address to which the
CPU jumps when an event interrupts it --- a whole chapter deals with that. **The
program code** follows beneath: your functions, laid neatly one after another by the
linker. And the **config bits**, finally, are a special memory location at which
fundamental switches stand: clock source, watchdog, protection mechanisms. On them
depends whether the chip even runs the way you expect.

\begin{hinweis}[Config bits: the switches before the first instruction]
The config bits are burned together with the program, but they are no "code" in the
usual sense --- they set up the machine \emph{before} the first instruction runs. A
wrongly set config bit (such as a wrong clock source) makes even a flawless program
appear dead. Picky manages these bits in the configurator; Appendix B lists the most
important ones.
\end{hinweis}

## From the C expression to the instruction

Let us trace a single piece of C down into the `.hex`. Take the heart line of our
blink program, the inverting of the output:

```c
LATB ^= (1 << 0);   /* tip bit 0 of LATB */
```

The compiler recognizes: here a single bit in a register is inverted. For this
frequent task the PIC has a tailor-made instruction, and a good compiler uses it:

```text
BTG  LATB, 0        ; bit-toggle: tip bit 0 of LATB  (one instruction, one clock)
```

This one assembler instruction is turned by the assembler into a bit pattern --- a
number --- and exactly this number appears as a few hex digits in a data line of the
`.hex`. One line of C, one assembler instruction, a few hex digits, one clock of
silicon. As closely as Chapter 4 promised, in C the intent lies next to the
execution.

\begin{werkstatt}[Reading the image yourself]
Build your blink project and open the produced \texttt{.hex} in a text editor. Look
for:

\begin{enumerate}
  \item The \textbf{first data line} --- which target address stands there? (Often
        0x0000: the reset vector.)
  \item The \textbf{end-of-file} record \texttt{:00000001FF} at the close.
  \item Count the data lines. A tiny blink program takes up only a few ---
        do you see how frugal it is?
\end{enumerate}

Whoever likes additionally produces a \emph{listing} or \emph{disassembly} (the
toolchains offer that) and sees side by side: C line, assembler instruction, hex
code. Exactly this juxtaposition we used to verify the 16- and 32-bit examples of
this project.
\end{werkstatt}

With that the secret of the `.hex` is lifted. It is no magic but an orderly list of
addresses and bytes, produced by a linker that knows the memory plan of the chip. We
have now walked through the whole chain --- from the C text over compiler, assembler,
and linker to the image and to the reset vector at which the CPU awakes. One last
tool of the second part is still missing: the ability to watch a running program at
work and to halt it when it stumbles. In the next chapter the simulator and debugger
make their entrance.
