# 65 How an optimizing compiler works

\epigraph{“A good compiler does what you mean --- not what you write. Mostly that is a blessing, sometimes a trap.”}{--- Mammut}

In the last chapter the compiler seemed astonishingly clever: it chose special
instructions and turned loops around. This cleverness is no accident but a craft of
its own --- *optimization*. A modern compiler reshapes your code before it
translates it: it computes constants in advance, throws away the dead, holds values
in registers. This chapter shows the most important of these sleights of hand ---
and why one must know they exist, for occasionally they collide with the hardware
world of firmware.

## Optimization levels: from raw to sharp

Every compiler knows *levels*, usually via the switch `-O`:

- **`-O0`** --- no optimization. The code arises straightforwardly, line by line,
  good for *debugging* (every C line has its assembler section), but big and slow.
- **`-O1`, `-O2`** --- increasing optimization for speed.
- **`-Os`** --- optimization for *size*. In firmware often the best choice, because
  flash is scarce and smaller code frequently also loads faster.

\begin{hinweis}[\texttt{-Os} is usually the right firmware level]
On the PC one optimizes for speed; on the microcontroller usually for \emph{size}.
The reason is the scarce flash (Chapter 3): a program that does not fit is
infinitely slow. \texttt{-Os} produces compact code that is almost always quick
enough too. Picky therefore sets sensible default levels for its builds; whoever
builds by hand reaches first for \texttt{-Os} on the small parts.
\end{hinweis}

## Constant folding: computing in advance

The simplest optimization: what is fixed *at translation time* the compiler computes
right away. Out of

```c
uint16_t ms = 10;
uint32_t ticks = ms * 1000 * 60;   /* minutes to milliseconds? */
```

it makes not two multiplications at runtime, but inserts `600000` directly --- it
*folds* the constants into one. That is why the `F_CPU / 4 / baud` in the HAL costs
nothing: if `F_CPU` and `baud` are constants, the result already stands in the
finished code. This is also the reason you may calmly spell out conversions readably
--- the compiler computes them away (cf.\ the `Q8()` macro in Chapter 53).

## Removing dead branches and dead assignments

The compiler recognizes code that *never does anything* and strikes it (*dead code
elimination*). An assignment to a variable that is never read afterwards vanishes. An
`if (0) { ... }` is removed completely, an `if (1)` becomes the bare body. That
sounds harmless and is mostly a blessing --- until it hits firmware:

```c
uint8_t x = PORTA;   /* read register ... */
x = PORTA;           /* ... and seemingly "waste" the first read */
```

Without further notice the compiler thinks: “The first `x = PORTA` is never used,
away with it” --- and *reads the register only once*. With an ordinary RAM value
that would be correct. With a *hardware register* whose mere reading has a side
effect (clearing a flag, say), it is a bug. Exactly here `volatile` comes into play.

\begin{hinweis}[\texttt{volatile}: the bolt against optimization]
\texttt{volatile} tells the compiler: “This cell can change from outside, and every
access has meaning --- optimize \emph{nothing} of it away.” That is why all hardware
registers are \texttt{volatile}, and why a variable shared by an ISR and the main
loop must be \texttt{volatile} (Chapters 17 and 52). The optimization is powerful and
mostly a gain --- but it assumes that memory changes only through your code. In the
hardware world that is not true, and \texttt{volatile} is the exception you announce
to the compiler. Without it, register accesses “vanish” and the program behaves
inexplicably --- one of the most classic firmware bugs of all.
\end{hinweis}

## Holding values in registers

Memory accesses cost time. That is why the compiler tries to hold much-used values
in processor registers instead of fetching them from RAM again and again (*register
allocation*). A loop variable used a hundred times ideally lives in a register, not
in memory. On the register-poor Mid-Range PIC (a single W!) the leeway is small; on
the PIC32 with its many registers, large. Here too it holds: a `volatile` variable
*may* not be held in a register --- it must come fresh from memory every time,
because it could have changed from outside.

## Inlining and strength reduction

Two more sleights of hand one often meets in the listing:

- **Inlining:** a small function is not *called* but *copied into* the call site ---
  that saves the call overhead (stack, return) and opens up further optimizations
  across the boundary. That is why tiny helper functions pay off in C: the compiler
  often makes them free by embedding them. (The HAL uses `static inline` for this,
  Chapter 34.)
- **Strength reduction:** an expensive operation is replaced by a cheaper one that
  does the same thing. The multiplication `x * 8` becomes the shift `x << 3`, a
  division by a power of two likewise (Chapter 12). The compiler knows these tricks
  and applies them --- which is why you may calmly write `x * 8` readably instead of
  shifting yourself.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  o/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
            minimum width=40mm, minimum height=8mm, align=left}]
  \node[o] (a) {\texttt{x * 8}\hfill $\to$\hfill \texttt{x << 3} \;\; {\scriptsize(cheaper)}};
  \node[o, below=of a] (b) {\texttt{10*60*1000}\hfill $\to$\hfill \texttt{600000} \;\; {\scriptsize(in advance)}};
  \node[o, below=of b] (c) {\texttt{if(0)\{...\}}\hfill $\to$\hfill \emph{removed}};
  \node[o, below=of c] (d) {\texttt{kleine\_fkt()}\hfill $\to$\hfill \emph{embedded}};
  \node[pickyGray, right=3mm of a, font=\scriptsize] {strength reduction};
  \node[pickyGray, right=3mm of b, font=\scriptsize] {constant folding};
  \node[pickyGray, right=3mm of c, font=\scriptsize] {dead code};
  \node[pickyGray, right=3mm of d, font=\scriptsize] {inlining};
\end{tikzpicture}
\caption{Four typical transformations of an optimizing compiler --- each makes the finished code smaller or faster without changing its meaning.}
\end{figure}

## When optimization and firmware collide

Almost always optimization is a pure gain. Yet in firmware there are three places
where you *must* know it:

1. **Registers and shared variables** --- need `volatile`, otherwise the compiler
   optimizes accesses away (see above).
2. **Timing loops** --- an empty counting loop as a delay is recognized by the
   optimizer as “does nothing” and *deleted*. That is why the HAL uses calibrated
   delays or `volatile` counters, never a bare empty loop.
3. **Order of accesses** --- the compiler may reorder accesses as long as the result
   “looks the same”. With hardware, where the *order* counts (first fill the data
   register, then set the start bit), one forces the ordering via `volatile` and, on
   larger cores, memory barriers.

\begin{aufgabe}[The vanished delay]
A colleague writes their own delay: \texttt{for (uint16\_t i = 0; i < 50000; i++);}
--- an empty loop meant to “burn time”. With \texttt{-O0} the LED blinks visibly;
with \texttt{-Os} it blinks far too fast or not visibly at all. Explain what the
optimizer has done, and name \emph{two} clean ways to build a delay that also
survives \texttt{-Os}.
\end{aufgabe}

\begin{loesung}
The optimizer recognized that the loop \emph{does nothing} --- \texttt{i} is counted
up but never used, and the body is empty. By the rules of C it may classify the whole
observable effect as “none” and \emph{strike} the loop; \texttt{-O0} did not do
that, \texttt{-Os} did. That is why the delay vanished. Two clean ways: \textbf{(1)}
make the counting variable \texttt{volatile} ---
\texttt{for (volatile uint16\_t i = 0; i < 50000; i++);} --- then the compiler
\emph{must} execute every pass, because a \texttt{volatile} access counts as
observable. \textbf{(2)} Better still: use the \emph{calibrated} HAL delay
\texttt{hal\_delay\_ms}, which either uses a hardware timer (optimization-proof by
nature) or internally encapsulates exactly this \texttt{volatile} trick cleanly. The
lesson: a delay is not “doing nothing” but an \emph{observable passing of time} ---
and that you must announce to the compiler, otherwise it keeps its word “what does
nothing goes away” and takes your pause from you. Never rely on a bare empty loop
for timing.
\end{loesung}

With that the part under the hood closes. We have seen the naked machine (assembler),
the way there (translation) and the cleverness of the translator (optimization). One
last great topic remains before we come to the exercises --- one that decides over
life in medical technology, vehicles and industry: how to write firmware that must
be *safe*, and what the standard MISRA C demands of it.
