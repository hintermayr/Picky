# 14a Function Calls: what happens on the stack

\epigraph{“Every call is a promise: I will come back, and exactly here.”}{--- Mammut}

In the previous chapter we wrote and used functions. Now we look under the hood:
*what exactly* does the machine do when `a()` calls the function `b()`? How does it
find its way back? Where do the parameters lie, where the local variables? The answer
is called the *stack* --- and whoever understands it grasps recursion, stack overflow,
and the peculiarities of small PICs at one stroke.

## The call as a promise

A function call is more than a jump. A `goto` (Chapter 13a) jumps and stays; a call
jumps *with a return ticket*. For that the machine must, at the call, arrange three
things:

1. **Pass arguments** --- the values with which the called function computes.
2. **Remember the return address** --- *where* to return after the end.
3. **Make room for locals** --- space for the variables of the called function.

After the `return`, everything is undone: the return value is passed, the local space
released, and the remembered address leads back to the call site. The tool for this
orderly to and fro is the *stack*.

## The stack: last in, first out

The stack is a memory region that works like a stack of plates: one lays on top
(*push*) and takes off the top (*pop*) --- last laid down, first taken out. Every
function call lays a *stack frame* on top: a small package with return address,
arguments, and local variables. When the function returns, its frame is cleared away
again.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  fr/.style={draw=pickyAccent, line width=0.8pt, minimum width=42mm, align=center},
  hd/.style={fill=pickyAccent!16}, bd/.style={fill=codeBg}]
  \node[fr, hd, minimum height=6mm] (m)  at (0,4.2) {Frame \texttt{main()}};
  \node[fr, bd, minimum height=7mm] (ma) at (0,3.5) {\scriptsize local vars of \texttt{main}};
  \node[fr, hd, minimum height=6mm] (a)  at (0,2.7) {Frame \texttt{a()}};
  \node[fr, bd, minimum height=7mm] (aa) at (0,2.0) {\scriptsize return addr + local vars};
  \node[fr, hd, minimum height=6mm] (b)  at (0,1.2) {Frame \texttt{b()} \;(top)};
  \node[fr, bd, minimum height=7mm] (ba) at (0,0.5) {\scriptsize return addr + local vars};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (3.0,0.5) -- node[right, pickyAccentD, font=\scriptsize]{stack pointer (SP)} (2.4,0.5);
  \draw[-{Stealth[length=2mm]}, pickyGray] (-2.8,0.2) -- node[left,pickyGray,font=\scriptsize]{grows}(-2.8,1.4);
\end{tikzpicture}
\caption{Three frames stacked: \texttt{main} called \texttt{a}, \texttt{a} called \texttt{b}. The stack pointer points at the topmost package.}
\end{figure}

This *last-in-first-out* order is exactly what nested calls need: `b` returns before
`a`, `a` before `main` --- the reverse order of calling. The stack maps the call chain
as physical towers.

## Value or reference --- what is really passed

C passes arguments always *as a value* (*call by value*): the called function gets a
*copy*. If it changes its parameter, the original at the caller stays untouched:

```c
void verdopple(int x) { x = x * 2; }   /* changes only the copy */

int a = 5;
verdopple(a);                          /* a is afterward still 5 */
```

If one wants to change the original, one passes a *pointer* to it --- the address
instead of the value (Chapters 15 and 15a):

```c
void verdopple_ptr(int *x) { *x = *x * 2; }

int a = 5;
verdopple_ptr(&a);                     /* a is afterward 10 */
```

Here a value is admittedly again copied --- but this value *is* the address of `a`.
Over it the function accesses the original. "Call by reference" does not strictly
exist in C; it is always "call by value," only sometimes with an address as the value.

\begin{hinweis}[Do not copy large \texttt{struct}s]
Because arguments are copied, the passing of a large \texttt{struct} costs real
copying --- byte by byte onto the stack. On a PIC with little RAM that is expensive and
fills the scarce stack. That is why one passes larger structures almost always \emph{by
pointer} (\texttt{const struct sensor *s}, when one only reads them). That copies only
the narrow address, not the whole data block --- a reflex of good firmware.
\end{hinweis}

## The stack on small PICs: a tightness

Now it gets PIC-specific, and it is important. The large PICs (PIC24, PIC32) have a
stack in RAM, as drawn above --- roomy, with space for deep call chains and recursion.
The *small* PICs (the Mid-Range PIC10/12/16, Chapter 30) have instead a *hardware
stack* with only a few places --- often eight --- only for the return addresses. That
has consequences:

- **Limited call depth.** If `a` calls `b` calls `c` ... over more levels than the
  hardware stack has places, it overflows --- and the return lands in the nowhere. A
  treacherous, sporadic crash.
- **Recursion is delicate.** A function that calls itself (even indirectly) eats a
  stack place with every level. On small PICs one therefore mostly avoids recursion
  entirely or limits its depth strictly.
- **Local variables often do not lie on the stack**, but get fixed places --- the
  compiler analyzes which functions are never active at the same time and lets them
  share memory (*static overlay*). That saves RAM but forbids true recursion all the
  more.

\begin{hinweis}[Why SDCC grumbles at recursion]
If one translates recursive C code for a Mid-Range PIC, SDCC perhaps warns or produces
faulty code --- not out of malice, but because the overlay model assumes a function is
never active twice at the same time. Recursion breaks this assumption. The lesson: on
the small ones, one thinks the call tree \emph{flat} --- loops instead of recursion,
limited depth, deliberate call chains.
\end{hinweis}

\begin{aufgabe}[Playing through the call depth in your head]
A function \texttt{tiefe(n)} calls itself with \texttt{n-1} until \texttt{n} is zero.
Draw the stack frames for \texttt{tiefe(3)} from top to bottom --- how many frames lie
\emph{at the same time} on the stack before the first returns? Why is the same
function harmless on a PIC32 and acutely dangerous on a PIC16? And how do you write the
same computation without recursion?
\end{aufgabe}

\begin{loesung}
With \texttt{tiefe(3)} there lie \emph{four} frames at the same time (for $n=3,2,1,0$)
before the lowest (\texttt{n==0}) returns and the towers are cleared away one after
another. On the PIC32 that is nothing --- its RAM stack carries thousands of frames. On
the PIC16 with eight hardware places, even a depth of a few dozen is deadly, and with
other code \emph{above} it much earlier. The recursion-free form is a plain
\textbf{loop}: \texttt{for (; n > 0; n--) \{ ... \}} --- one frame, no matter how large
\texttt{n}. Exactly this conversion of recursion into iteration is on small machines a
duty, not an option: it trades a growing stack for a fixed variable.
\end{loesung}

We have seen that behind every call a stack works and that addresses are the bridge
over which functions reach foreign data. These addresses --- the pointers --- are so
central and so misunderstood that the next chapter is devoted to them quite
practically.
