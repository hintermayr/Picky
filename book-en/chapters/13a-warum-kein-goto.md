# 13a Why (Almost) No `goto`

\epigraph{“A leap into the uncertain is no path, but a fall.”}{--- Mammut}

Hardly any keyword has kindled so much quarrel as `goto`. It jumps immediately to an
arbitrary label in the code --- without a loop, without a function, without a
conditional frame. C inherited it, many teachers demonize it, and yet it turns up
occasionally in high-quality system code. This short chapter clarifies *why* one
avoids it, *when* the one legitimate exception holds --- and what one writes instead.

## The fall from grace: spaghetti code

In the year 1968 Edsger Dijkstra wrote a famous letter with the title *"Go To
Statement Considered Harmful."* His argument was not taste but traceability: a
program full of jumps becomes a tangle whose course no one can hold in their head
any longer. It is called *spaghetti code* --- the program line winds like noodles on
the plate.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  zs/.style={draw=pickyGray, rounded corners=2pt, fill=codeBg, minimum width=20mm,
             minimum height=7mm, align=center},
  arr/.style={-{Stealth[length=1.6mm]}, pickyGray, line width=0.6pt},
  bad/.style={-{Stealth[length=1.6mm]}, pickyAccentD, line width=0.7pt}]
  % left: structured
  \node[zs] (a1) {A};
  \node[zs, below=of a1] (a2) {B};
  \node[zs, below=of a2] (a3) {C};
  \node[zs, below=of a3] (a4) {D};
  \draw[arr] (a1)--(a2); \draw[arr] (a2)--(a3); \draw[arr] (a3)--(a4);
  \node[pickyAccent, font=\scriptsize, below=2mm of a4] {structured};
  % right: goto tangle
  \node[zs, right=34mm of a1] (b1) {A};
  \node[zs, below=of b1] (b2) {B};
  \node[zs, below=of b2] (b3) {C};
  \node[zs, below=of b3] (b4) {D};
  \draw[bad] (b1) to[bend left=55] (b3);
  \draw[bad] (b3) to[bend left=55] (b2);
  \draw[bad] (b2) to[bend right=70] (b4);
  \draw[bad] (b4) to[bend left=75] (b1);
  \node[pickyAccentD, font=\scriptsize, below=2mm of b4] {\texttt{goto} tangle};
\end{tikzpicture}
\caption{On the left the eye follows the course; on the right it loses itself --- the same code, two readabilities.}
\end{figure}

C gives us the *structured* tools to replace `goto` almost always: `if`, `while`,
`for`, `switch`, `break`, `continue`, `return`. With them every control flow has a
clear form --- a block beginning, a block end, no jump crosswise through it. Whoever
masters these tools (Chapter 13) never needs `goto` for the *normal* course.

## What makes `goto` especially dangerous in firmware

In the embedded world a second reason is added. Firmware lives long and is tended by
many (Chapter 45). A jump that still looks surveyable today becomes a trap at the
next rebuild: one inserts between label and jump a variable that is now sometimes
uninitialized; or one jumps over a release and leaves behind a half-built hardware.
`goto` circumvents the protecting borders of the blocks --- and it is exactly these
borders that preserve us from such mistakes.

\begin{hinweis}[\texttt{goto} does not jump over everything --- but over enough]
In C, \texttt{goto} may jump only \emph{within} a function, never into another or out
of it. That tames the worst abuse. But it jumps merrily over variable declarations,
over \texttt{if} branches, and out of loops --- far enough to sow confusion. The
border protects against the extreme, not against the everyday.
\end{hinweis}

## The one legitimate exception: tidy return

And yet --- honest stays honest --- there is a case in which experienced C developers
deliberately deploy `goto`: the *central cleanup* at the error exit. If a function has
occupied several resources one after another and must on an error release *all the
already occupied ones* again, `goto` leads to clearer code than deeply nested `if`:

```c
int sensor_lesen(ergebnis_t *out) {
    if (bus_anfordern() != OK)   return -1;        /* nothing to clean up */

    if (sensor_wecken() != OK)   goto fehler_bus;  /* free the bus again */
    if (messung_starten() != OK) goto fehler_wach; /* sensor to sleep + bus */

    if (messung_lesen(out) != OK) goto fehler_wach;

    sensor_schlafen();
    bus_freigeben();
    return 0;

fehler_wach:
    sensor_schlafen();
fehler_bus:
    bus_freigeben();
    return -1;
}
```

Here `goto` always jumps *forward* and *downward*, to a cleanup block that works off
the releases in reverse order. This pattern --- known from the Linux kernel and from
solid firmware --- is readable because the jumps all point *in one direction* and serve
*one* purpose. It is the exception that confirms the rule.

\begin{hinweis}[The rule behind the exception]
How does one recognize the \emph{good} \texttt{goto}? By three properties: it jumps
only \textbf{forward} (never back --- backward jumps are disguised loops and belong
written as such), it jumps only to \textbf{cleanup labels} at the function's end, and
it serves the \textbf{error exit}, not the normal course. If one of these properties
is missing, it is the bad \texttt{goto} --- and then there is almost always a
structured form that is clearer.
\end{hinweis}

## The structured alternative

Where one shies from `goto`, it often helps to pull the code into a *function of its
own*: then out of "jump to the end and clean up" becomes a plain `return`, and the
caller cleans up. Or one turns the logic around and checks the preconditions first
(*early exit*), so that the actual path stays straight. In almost all cases of the
*normal* course, one of these forms is clearer than any jump.

\begin{aufgabe}[Dissolving a \texttt{goto}]
Given a nested loop that runs over a 2D array and on the first hit jumps out of
\emph{both} loops with \texttt{goto raus;}. Write it without \texttt{goto} --- once with
a flag, once by moving it out into a function with \texttt{return}. Which version is
more readable, and why is the exit from several loops at all the most frequent honest
wish for \texttt{goto}?
\end{aufgabe}

\begin{loesung}
With a flag it becomes cumbersome: one needs a variable \texttt{gefunden}, checks it
in \emph{both} loop conditions, and breaks twice --- much noise for a simple intent.
The \textbf{function version} is clearly superior: one encapsulates the double loop in
\texttt{int suchen(...)}, and the \texttt{return} on the hit leaves all loops at once,
quite naturally. Exactly that is the core: C has no \texttt{break} over several levels,
and this lack is the most frequent honest reason to reach for \texttt{goto}. The better
answer is almost always: \emph{make a function out of it.} Then a clean \texttt{return}
replaces the jump, and the code gains at the same time a name for what it does.
\end{loesung}

`goto` is thus no devil's work but a tool for exactly one niche --- and a warning
signal everywhere else. With this eye for clean control flow we turn to the next
cornerstone: what exactly happens, really, when one function calls another? The
function call, step by step down onto the stack.
