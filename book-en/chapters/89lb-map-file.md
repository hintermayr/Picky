# 89lb Reading the Map File: Making Memory Visible

\epigraph{“A program that ,just barely fits` just barely does not fit. The map file tells you how tight it really is.”}{--- Mammut}

After every build there lies, next to the firmware, a document that most never open: the *map file*
(the memory map), which the linker produces (Chapter 54). It says exactly *what went where* in the
chip and *how much* flash and RAM are occupied. On small microcontrollers, where every byte
counts, it is the most important document after the error “no longer fits”. This chapter shows
what is in it and how you use it.

## What the map file reveals

The linker places the code and the data into the *sections* of the chip (Chapter 18, 54): program code
and constants into the flash, changeable data into the RAM. The map file lists each section with
start address and size --- and right at the end a *summary* of how much of each memory is
consumed:

```
Program Memory (Flash):   6144 / 8192 bytes  (75,0 %)
Data Memory (RAM):         412 /  512 bytes  (80,5 %)
```

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % RAM bar
  \node[anchor=east] at (0,1.0) {RAM};
  \draw (0.2,0.8) rectangle (6.2,1.2);
  \fill[pickyAccent] (0.2,0.8) rectangle (5.03,1.2);   % 80%
  \node[anchor=west, font=\scriptsize] at (6.4,1.0) {occupied};
  % between globals and stack
  \draw[pickyGray,|-|] (0.2,0.55) -- node[below, font=\scriptsize]{global variables} (3.5,0.55);
  \draw[pickyGray,|-|] (3.5,0.55) -- node[below, font=\scriptsize]{stack grows $\leftarrow$} (5.03,0.55);
  \draw[pickyGray,|-|] (5.03,0.55) -- node[below, font=\scriptsize]{free} (6.2,0.55);
\end{tikzpicture}
\caption{The RAM of a small PIC: fixed global variables at the bottom, the stack grows to meet them, and between them the free space shrinks. The map file shows the boundaries.}
\end{figure}

The flash number is easy to read: does the code fit inside? The RAM number is trickier --- for it
shows only the *fixed* (global and static) variables. The *stack* comes *on top of that* and does not stand
fixed in the map file.

## The stack trap

Two users share the RAM: the *fixed* data (global and `static` variables, precisely quantified by the map file
) and the *stack* (return addresses, function arguments, local variables), which at
runtime *grows and shrinks*. If the map file shows 80\,\% RAM occupancy by fixed data, only 20\,\%
remains for the stack --- and if it grows beyond that with a deep nesting of functions or a large
local buffer, it overwrites the fixed variables. That is the
*stack overflow* (Chapter 72): a crash that is *not* in the map file, because it arises only at
runtime.

\begin{hinweis}[Large buffers do not belong on the stack]
The most common stack trap is a large local buffer: \texttt{void f(void) \{ char buf[256];
\ldots \}} places 256 bytes \emph{on the stack} --- on a chip with 512 bytes of RAM half the world, and
only while \texttt{f} runs. If \texttt{f} calls something else, it may not be enough. The remedy:
make large buffers \texttt{static} (then they stand fixed in the RAM and show up in the map file, where you
\emph{see} them) or avoid them entirely. Rule of thumb: what is large belongs in the \emph{visible} fixed
RAM, not in the \emph{invisible} stack. The map file can only warn about what it sees --- so
make sure it sees the large things.
\end{hinweis}

## Using the map file in everyday work

Two habits pay off. First: after every build, a glance at the occupancy numbers ---
if the RAM consumption suddenly jumps, you have unnoticed allocated something large. Second: when
“it no longer fits”, the map file shows *which* section overflowed and which symbols eat the
most space --- so you search in a targeted way instead of guessing (a huge constant table? a
forgotten large array?). The map file turns a diffuse “too large” into a concrete list.

\begin{aufgabe}[It no longer fits --- what to do?]
After a small change the linker reports that the RAM is no longer enough. The map file shows: the
fixed data now occupy 95\,\% of the RAM, before it was 70\,\%. How do you find the cause, and
which \emph{two} fundamental ways are there to lower the consumption?
\end{aufgabe}

\begin{loesung}
\textbf{Finding the cause:} The jump from 70 to 95\,\% shows that the change placed something large into the fixed
RAM. In the map file you look for the \emph{list of symbols} of the RAM section and sort it
mentally by size --- almost always one new, large item stands out: a large array, a
buffer, a table accidentally \emph{not} declared \texttt{const} (which thereby lands in the RAM
rather than the flash). The map file names the culprit concretely, instead of you having to guess.
\textbf{Two ways to lower the consumption:} \textbf{(1) Move what is constant into the flash.}
A lookup table or a text that never changes belongs with \texttt{const} in the flash,
not in the RAM (Chapter 89i, 18) --- that is often the largest and cheapest saving when a table
accidentally lay in the RAM. \textbf{(2) Shrink the amount of data itself:} narrower types
(\texttt{uint8\_t} instead of \texttt{int} where it is enough, Chapter 11), smaller buffers, or data that
is not needed at the same time sharing the same memory (for instance via a
\texttt{union}). \textbf{The lesson:} The map file turns “RAM full” into a concrete diagnosis ---
\emph{which} symbol, \emph{how large}. Only with that do you optimize the largest chunk in a targeted way, instead of
saving a little bit everywhere. And often the solution is not saving, but a forgotten
\texttt{const} that moves the data into the abundantly available flash.
\end{loesung}

Datasheet, debugger, and map file give the picture of the *one* device in your own setup. As soon as two
devices talk with each other, a new question comes in that no map file answers: how do you pack
data so that the other side understands it correctly? That is the subject of the next chapter.
