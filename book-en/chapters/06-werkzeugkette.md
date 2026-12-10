\part{The Craftsman's Tools}

# 6 The Toolchain: from text to machine

\epigraph{“A craftsman is only as good as their understanding of their tools.”}{--- Mammut}

In the prologue we summed up the journey of a program in one sentence: text becomes
machine. Now, at the start of the second part, we take the time to walk this
journey station by station. For the chain of tools that turns `main.c` into a
blinking LED is no impenetrable automatism but a sequence of clearly outlined steps
--- and whoever understands them does not debug in the dark when something jams.

## The four transformations

Between your source text and the running chip lie four transformations. Each has
its own specialist, each its own intermediate product.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  node distance=6mm and 10mm, font=\sffamily,
  stage/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
               fill=pickyAccent!12, minimum height=11mm, minimum width=22mm,
               align=center, font=\sffamily\small\bfseries},
  art/.style={draw=pickyGray, line width=0.6pt, rounded corners=2pt,
              fill=codeBg, minimum height=9mm, minimum width=18mm,
              align=center, font=\ttfamily\footnotesize},
  arr/.style={-{Stealth[length=2.6mm]}, line width=0.9pt, draw=pickyGray}]
  \node[art] (c)    {main.c};
  \node[stage, right=of c]    (pp)  {Preprocessor};
  \node[stage, right=of pp]   (cc)  {Compiler};
  \node[stage, right=of cc]   (as)  {Assembler};
  \node[stage, right=of as]   (ld)  {Linker};
  \node[art, right=of ld]    (hex) {.hex};
  \draw[arr] (c)  -- (pp);
  \draw[arr] (pp) -- node[above,font=\scriptsize\itshape,text=pickyGray]{.i} (cc);
  \draw[arr] (cc) -- node[above,font=\scriptsize\itshape,text=pickyGray]{.s} (as);
  \draw[arr] (as) -- node[above,font=\scriptsize\itshape,text=pickyGray]{.o} (ld);
  \draw[arr] (ld) -- (hex);
\end{tikzpicture}
\caption{The toolchain: four transformations, three intermediate products.}
\end{figure}

**The preprocessor** is the stagehand who tidies up before the actual performance.
It works on all lines that begin with `#`: it inserts foreign files with `#include`,
replaces names with values via `#define`, and selects with `#if`/`#endif` which
parts of the code even get translated. Exactly here it is decided whether
`PICKY_8BIT` or `PICKY_32BIT` holds --- the HAL switches between the families with
such points. Out comes pure C text without a single `#` left, often with the ending
`.i`.

**The compiler** is the translator in the narrower sense and the most demanding part
of the chain. It reads the prepared C text, understands its grammar, checks the
types, and produces --- for exactly your type of processor --- assembler code: a
form of the machine instructions still readable for humans. Here the quality of the
result is decided: a good compiler finds that `LATB |= 1` deserves a single bit-set
instruction, where a naive one would need three.

**The assembler** translates the assembler code into real machine instructions ---
numbers that the processor understands directly. From `BSF LATB, 0` becomes a
concrete bit pattern. The result is called an *object file* (`.o` or `.obj`):
machine code, but not yet finished, for at this point the final addresses are still
missing.

**The linker**, finally, joins all the object files into a whole. It fixes at which
address in flash each function and each constant lands, resolves cross-references
(which function calls which?), and binds in the necessary library parts. The result
is a complete memory image, usually in *Intel HEX* format (`.hex`) --- that plain
text file from the prologue which says exactly which byte belongs to which address.

\begin{hinweis}[Why the separation?]
One could do all of that in one step --- and for small projects it \emph{feels} that
way too, because a single invocation runs through the whole chain. But the
separation has a purpose: change only one of ten \texttt{.c} files, and only
\emph{that} one has to be retranslated; the linker reassembles the rest from the
existing \texttt{.o} files. On large projects that saves much time --- the principle
behind \texttt{make} and every build system.
\end{hinweis}

## The fifth step: burning

The `.hex` file lies on your hard disk --- but the chip knows nothing of it yet. A
last, physical step is needed: *burning* or *flashing*. A device called a
*programmer* --- at Microchip, say, a PICkit or an ICD; in the free world a
pk2cmd-compatible tool --- pushes the bytes of the `.hex` file over a few wires into
the flash memory of the chip. After that, and only after that, one can press *Reset*,
and the program runs.

Picky knows this step as its own command (*Flash to device*) and in the background
calls the fitting tool --- pk2cmd for older PICs, Microchip's IPE (`ipecmd`) for the
newer families. Which one depends on the chip, and the extension chooses it for you.

## Two worlds of compilers: free and from Microchip

For the PIC world there is not *one* compiler but two camps, and both we have set up
in this project. It is worth knowing their roles.

There is, on the one hand, the **free world**: the *Small Device C Compiler* (SDCC),
an open-source community work that translates the 8-bit PICs (PIC14/PIC16), flanked
by the *gputils* (assembler and linker) and the simulator *gpsim*. This chain runs
on every system, costs nothing, and can be inspected down to its innermost parts ---
ideal for learning. With it we built the first blink example of this book and
watched it run in the simulator.

There is, on the other hand, **Microchip's own world**: the *XC* compilers. `XC8`
for the 8-bit families, `XC16` for PIC24/dsPIC, `XC32` for PIC32. They are the
official way, maintained by the manufacturer, cover *all* families, and know every
chip quirk. XC16 and XC32 rest on GCC and bring along its tools (`xc16-gcc`,
`xc16-bin2hex` and relatives). For the 16- and 32-bit world there is no way around
them; with XC16 we translated the dsPIC, with XC32 the PIC32 of our project.

| Family        | Free chain         | Microchip chain |
|---------------|--------------------|-----------------|
| PIC10/12/16   | SDCC + gputils     | XC8 |
| PIC18         | SDCC + gputils     | XC8 |
| PIC24 / dsPIC | ---                | XC16 |
| PIC32         | ---                | XC32 |

\begin{hinweis}[Picky speaks both]
The Picky extension abstracts this variety away. You choose in the configurator a
\emph{compiler} and a \emph{target MCU}; Picky thereupon assembles the right chain
--- the fitting invocations, flags, and linker scripts. So you write the same C and
let the extension decide which translator takes it in hand. What is needed in the
hidden in flags and linker scripts (such as the \texttt{-T} linker script with XC16
or the device-family pack with XC32) we found out laboriously when setting up the
examples --- you get it for free.
\end{hinweis}

## A look at the naked invocations

So that the chain does not stay a secret, here are the raw commands written out once
--- the way Picky assembles them in the background. First the free 8-bit chain for a
PIC16:

```bash
# 1) Compile + assemble in one invocation
sdcc -mpic14 -p16f877a -c main.c -o main.o
# 2) Link to a .hex
gplink -o blink.hex main.o
```

And the same idea for the dsPIC with XC16 --- one recognizes the GCC origin by the
flags:

```bash
# Compile + link to the .elf, then convert to .hex
xc16-gcc -mcpu=33FJ128MC802 -T p33FJ128MC802.gld main.c -o blink.elf
xc16-bin2hex blink.elf -omf=elf
```

Do not regard these lines as something you must learn by heart --- that is what
Picky is for. Regard them as a look behind the scenes. Every flag has a meaning:
`-mpic14` chooses the architecture, `-p16f877a` the exact chip, `-mcpu=` with XC16
the same, `-T` names the linker script with the memory plan of the chip. When later
an error message turns up, you will be glad to recognize these parts again.

\begin{werkstatt}[Making the chain visible]
If you have already built a Picky project, open the output window (\emph{Picky})
after a \emph{build}. There stand the actual invocations, line by line. Look in it
for:

\begin{enumerate}
  \item the invocation of the \textbf{compiler} --- which one is it, which \texttt{-m} flags?
  \item the invocation of the \textbf{linker} --- which files does it join together?
  \item the name of the produced \textbf{.hex} file.
\end{enumerate}

Whoever finds these three lines again in the log has seen the abstract chain from
this chapter with their own eyes --- and will in future be able to assign an error
message to the right station.
\end{werkstatt}

With that we know the workbench. We know which tools there are, what each does, and
in what order they take hold. In the next chapter we set up this workbench in
practice --- we install the toolchains, configure the Picky extension, and get the
first own build ready to go.
