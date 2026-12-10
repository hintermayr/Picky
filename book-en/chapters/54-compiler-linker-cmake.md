# 54 The Toolchain in Detail: Compiler, Linker, CMake

\epigraph{“Who knows only the button is at the mercy of the tool. Who knows the chain masters it.”}{--- Mammut}

In Chapter 6 we got to know the toolchain in overview, and in Chapter 9 we
watched how C becomes a `.hex`. Picky squeezes this chain onto a single button
--- comfortable, but also a little opaque. In this chapter we open the chain link
by link: what does the compiler do in its phases? What exactly does the linker
join together? And how does one organize larger projects with a build system
like *CMake*? Whoever understands this no longer reads error messages as an
oracle, but as a signpost.

## From source text to machine: the four phases

What one casually calls "the compiler" is in truth a relay of four runners who
pass the source text from hand to hand. Each does exactly one thing and hands the
result to the next.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  ph/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
             fill=codeBg, minimum width=26mm, minimum height=10mm, align=center},
  art/.style={pickyGray, font=\sffamily\scriptsize, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[ph] (pp)  {Preprocessor};
  \node[ph, right=14mm of pp]  (cc)  {Compiler};
  \node[ph, right=14mm of cc]  (as)  {Assembler};
  \node[ph, right=14mm of as]  (ld)  {Linker};
  \draw[arr] (pp) -- node[above,art]{\texttt{.i}} (cc);
  \draw[arr] (cc) -- node[above,art]{\texttt{.s}} (as);
  \draw[arr] (as) -- node[above,art]{\texttt{.o}} (ld);
  \node[art, left=2mm of pp]  {\texttt{.c}};
  \node[art, right=2mm of ld] {\texttt{.hex}};
  \node[below=1mm of pp, art] {insert\\text};
  \node[below=1mm of cc, art] {C $\to$\\assembler};
  \node[below=1mm of as, art] {assembler $\to$\\object code};
  \node[below=1mm of ld, art] {join\\parts};
\end{tikzpicture}
\caption{The four phases: preprocessor, compiler, assembler, linker --- each with its intermediate product.}
\end{figure}

**1. The preprocessor** is a pure text editor (Chapter 17). It inserts
`#include` files, replaces `#define` macros, and strikes the branches of
`#if`/`#endif` that do not hold --- exactly here Picky's `-DPICKY_FAMILY_*` takes
effect. Out comes a single, bloated translation unit (`.i`) in which no `#`
remains.

**2. The actual compiler** translates this C unit into assembler (`.s`) for the
target architecture. Here the art happens: variables are assigned to registers
and memory locations, loops resolved into jumps, expressions optimized. The
result is human-readable assembler --- the instructions that Chapter 9 shows.

**3. The assembler** turns the assembler text into real *object code* (`.o`): the
binary opcodes of the machine, but still with "blanks" for addresses that only
the linker knows.

**4. The linker** joins all `.o` files plus libraries together, fills the blanks
with real addresses, and writes the result into the `.hex` format that the
programmer burns onto the chip.

\begin{hinweis}[See each phase individually]
You can halt each phase and look at the intermediate product --- invaluable when
debugging. With XC8, say (analogously also with SDCC/GCC):
\begin{verbatim}
xc8-cc -E  main.c     # preprocessor only  -> shows .i (inserted text)
xc8-cc -S  main.c     # up to compiler     -> shows .s (assembler)
xc8-cc -c  main.c     # up to assembler    -> produces .o (object code)
\end{verbatim}
Whoever has once seen what \texttt{-E} makes of their macros understands a whole
type of bug immediately afterward.
\end{hinweis}

## Translation units and the separation principle

An important term: the *translation unit*. Each `.c` file is translated for
itself alone --- the compiler, when processing `uart.c`, sees nothing of
`main.c`. What it must know about foreign functions it learns solely from the
*declarations* in the header files (`.h`). From this follows the golden rule of
C project structure:

- The **header file** (`uart.h`) says *what* there is: function declarations,
  types, macros --- the promise to the outside world.
- The **source file** (`uart.c`) says *how* it is done: the definitions --- not
  visible to anyone else.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  c/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=8mm, align=center},
  o/.style={draw=pickyGray, line width=0.8pt, rounded corners=2pt, fill=white,
            minimum width=16mm, minimum height=8mm, align=center},
  bin/.style={draw=pickyAccentD, line width=1pt, rounded corners=2pt, fill=pickyAccent!14,
            minimum width=20mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[c] (m) {\texttt{main.c}};
  \node[c, below=of m] (u) {\texttt{uart.c}};
  \node[c, below=of u] (a) {\texttt{hal\_*.c}};
  \node[o, right=14mm of m] (mo) {\texttt{main.o}};
  \node[o, right=14mm of u] (uo) {\texttt{uart.o}};
  \node[o, right=14mm of a] (ao) {\texttt{hal.o}};
  \node[bin, right=16mm of uo] (hex) {\texttt{firmware}\\\texttt{.hex}};
  \draw[arr] (m) -- node[above,pickyGray,font=\scriptsize]{cc} (mo);
  \draw[arr] (u) -- (uo);
  \draw[arr] (a) -- (ao);
  \draw[arr] (mo) -- (hex);
  \draw[arr] (uo) -- node[above,pickyGray,font=\scriptsize]{ld} (hex);
  \draw[arr] (ao) -- (hex);
\end{tikzpicture}
\caption{Translate separately, link together: each \texttt{.c} becomes a \texttt{.o} on its own, the linker joins everything.}
\end{figure}

This separation principle has a tangible advantage: if you change only
`uart.c`, only `uart.c` must be re-translated; the remaining `.o` stay valid.
Exactly this saving is automated by a build system --- more on that shortly.

## What the linker really does

The linker is the most underestimated part of the chain. It fulfills three
tasks:

1. **Resolve symbols.** If `main.o` calls the function `hal_uart_init`, there
   stands only a placeholder. The linker searches for the definition in `hal.o`,
   enters the real address, and thus links call and target. If the definition is
   missing, the notorious error *undefined reference* comes --- the promise from
   the `.h` was never redeemed.
2. **Place sections.** Each `.o` brings *sections* along: `.text` (code), `.data`
   (pre-initialized variables), `.bss` (variables starting at zero), `.rodata`
   (constants). The linker determines at which *physical address* in flash or RAM
   each section comes to rest.
3. **Follow the memory map.** *Where* what may go stands in the *linker script*
   --- a file that describes the chip's memory: here the flash, there the RAM,
   there the reset vector.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  % Flash
  \node[draw=pickyAccentD, minimum width=34mm, minimum height=7mm, fill=pickyAccent!18, align=center] (rv) at (0,3.5) {reset vector \scriptsize(0x0000)};
  \node[draw=pickyAccent, minimum width=34mm, minimum height=16mm, fill=codeBg, align=center] (txt) at (0,1.9) {\texttt{.text}\\\scriptsize program code};
  \node[draw=pickyAccent, minimum width=34mm, minimum height=8mm, fill=codeBg, align=center] (ro) at (0,0.3) {\texttt{.rodata}\\\scriptsize constants};
  \node[pickyGray, font=\scriptsize, below=1mm of ro] {FLASH (non-volatile)};
  % RAM
  \node[draw=pickyGray, minimum width=34mm, minimum height=9mm, fill=white, align=center] (data) at (5,2.8) {\texttt{.data}\\\scriptsize pre-init var.};
  \node[draw=pickyGray, minimum width=34mm, minimum height=9mm, fill=white, align=center] (bss) at (5,1.7) {\texttt{.bss}\\\scriptsize zero variables};
  \node[draw=pickyGray, minimum width=34mm, minimum height=9mm, fill=white, align=center] (stk) at (5,0.5) {stack \scriptsize(grows downward)};
  \node[pickyGray, font=\scriptsize, below=1mm of stk] {RAM (volatile)};
\end{tikzpicture}
\caption{The memory map: code and constants in flash, variables and stack in RAM --- the linker assigns everything its place.}
\end{figure}

\begin{hinweis}[The two classic linker stumbling blocks]
Two errors meet every PIC developer. \textbf{XC16} does not always apply the
device linker script (\texttt{.gld}) by itself --- if it is missing,
\texttt{\_TRISB} and relatives stay unresolved; Picky passes it with \texttt{-T}
(Chapter 7). \textbf{XC32} demands a Device Family Pack via \texttt{-mdfp=},
otherwise the linker does not know the chip. Both times the cause is the same:
the linker does not know \emph{what the chip looks like} as long as the script is
missing.
\end{hinweis}

## The call by hand --- and why one automates it

If you build a small project by hand, the call looks about like this (here
schematically with a GCC-like compiler):

```sh
# 1) each source separately to object code
cc -c -Os -Wall -I include  src/main.c     -o build/main.o
cc -c -Os -Wall -I include  src/uart.c     -o build/uart.o
cc -c -Os -Wall -I include  src/hal_core.c -o build/hal_core.o

# 2) link everything together, apply the memory map
cc -T device.ld  build/main.o build/uart.o build/hal_core.o  -o build/firmware.elf

# 3) convert into the burn format
objcopy -O ihex build/firmware.elf build/firmware.hex
```

That is doable with three files and hell with thirty: you forget a file,
needlessly re-translate everything, get tangled in the flags. Exactly for this
there are *build systems* --- programs that know *what* must be rebuilt and
generate the calls themselves. Picky takes on this role via VS Code *tasks*: it
sets the flags for the chosen target and calls the chain. For larger or
cross-platform projects one reaches for a full-grown build system --- the most
widespread today is *CMake*.

## CMake: a build system for larger projects

CMake describes *not* the calls themselves, but the project on a higher level:
which sources there are, which dependencies, which flags. From that CMake then
*generates* the concrete build files (say, for `make` or `ninja`). You describe
the *what* once, CMake takes care of the *how*.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt, fill=codeBg,
              minimum width=30mm, minimum height=9mm, align=center},
  gen/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt, fill=pickyAccent!14,
              minimum width=30mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[box] (cml) {\texttt{CMakeLists.txt}\\\scriptsize description};
  \node[gen, right=16mm of cml] (ninja) {\texttt{ninja}/\texttt{make}\\\scriptsize generated rules};
  \node[box, right=16mm of ninja] (out) {\texttt{.hex}\\\scriptsize firmware};
  \draw[arr] (cml) -- node[above,pickyGray,font=\scriptsize]{cmake} (ninja);
  \draw[arr] (ninja) -- node[above,pickyGray,font=\scriptsize]{build} (out);
\end{tikzpicture}
\caption{CMake generates the concrete build rules from a description --- you maintain the project, not the calls.}
\end{figure}

A small `CMakeLists.txt` for an embedded-C project looks at its core like this:

```cmake
cmake_minimum_required(VERSION 3.20)

# We are not building for the PC -> cross-compile. The toolchain file
# names the target compiler (e.g. xc16-gcc) and the target system.
project(meine_firmware C ASM)

# All sources of the project
add_executable(firmware
    src/main.c
    src/uart.c
    src/hal_core.c
)

# Where are the header files?
target_include_directories(firmware PRIVATE include lib/picky-hal/include)

# Common flags: optimize, warn, choose family
target_compile_options(firmware PRIVATE -Os -Wall -Wextra -DPICKY_FAMILY_PIC24)

# Hand the memory map to the linker
target_link_options(firmware PRIVATE -T ${CMAKE_SOURCE_DIR}/device.gld)

# After linking, make a .hex from the .elf
add_custom_command(TARGET firmware POST_BUILD
    COMMAND ${CMAKE_OBJCOPY} -O ihex $<TARGET_FILE:firmware> firmware.hex
    COMMENT "Generate firmware.hex")
```

Read it from the top: first the project name and the languages, then the
sources, then search paths and flags (you recognize the familiar
`-DPICKY_FAMILY_*` from Chapter 34 again!), finally the linker script and the
step to the `.hex`. The build is then always the same, no matter on which
operating system:

```sh
cmake -S . -B build -G Ninja \
      -DCMAKE_TOOLCHAIN_FILE=cmake/pic24-toolchain.cmake
cmake --build build
```

\begin{hinweis}[Cross-compile: the toolchain file]
The crux of embedded CMake is the \emph{toolchain file}. Normally CMake builds
for the machine it runs on --- but we build for a PIC. The toolchain file
switches that: it sets \texttt{CMAKE\_SYSTEM\_NAME} to \texttt{Generic}, names
the target compiler (\texttt{CMAKE\_C\_COMPILER}), and tells CMake \emph{not} to
try to produce a runnable PC program (otherwise the compiler test fails, because
a PIC binary does not start on the PC). That is the one hurdle at which almost
everyone gets stuck the first time --- and which the Picky tasks take off your
hands.
\end{hinweis}

\begin{hinweis}[Picky or CMake --- when which?]
Picky drives the chain via VS Code tasks and is ideal for learning and for
manageable projects: zero configuration, the right flags, ready to go at once.
CMake pays off when a project becomes \emph{large} (many modules, tests, several
target chips from one source), when it must build \emph{identically on several
machines}, or when it is to go into a \emph{CI pipeline}. The two do not exclude
each other: the \texttt{CMakeLists.txt} shown here calls the same compilers with
the same flags that Picky also sets --- only described by a portable build
system.
\end{hinweis}

\begin{aufgabe}[Trace the chain by hand]
Take a two-file project (\texttt{main.c} calls a function from
\texttt{hilf.c}). Build it \emph{without} Picky, phase by phase: (1) both files
with \texttt{-c} to \texttt{.o}, (2) link together, (3) look at it. Then
deliberately remove \texttt{hilf.o} from the link call. Which error message
comes, from which phase, and what does it literally say about the missing symbol?
\end{aufgabe}

\begin{loesung}
Without \texttt{hilf.o} the \emph{linker} (not the compiler!) reports something
like \texttt{undefined reference to `hilf\_funktion'}. That is instructive: the
compiler was satisfied, because the \emph{declaration} in the \texttt{.h} gave
the promise; only the linker finds out that the \emph{definition} appears nowhere
in the link call. By exactly this you recognize the phase of an error: "unknown
type/identifier" comes from the compiler (a single translation unit was
incomplete), "undefined reference" and "multiple definition" come from the linker
(the joining failed). Whoever recognizes the phase from the wording searches at
the right spot --- and saves half the work.
\end{loesung}

We have surveyed the toolchain from the single text substitution to the portable
build system. An error is no longer an oracle to us now, but betrays its phase.
From building we turn in the next chapter again to the running machine --- and to
a question that decides over every battery-powered device: the frugal handling of
power.
