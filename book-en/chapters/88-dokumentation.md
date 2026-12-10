# 88 Documentation People Actually Read

\epigraph{“Code says \emph{what} happens. Only the documentation says \emph{why}.”}{--- Mammut}

Firmware lives long --- often longer than the memory of its creation. The device runs ten years
in the field, and at some point someone is to change a trifle. Whether that takes an hour or a
week is decided not by the code but by the documentation. This chapter says what you document,
what you do not, and how to keep it close to the code.

## The three levels: Why, What, How

Documentation has three levels, and only two of them belong in prose:

- **The *why*** --- why this solution, this limit, this detour? That stands *nowhere* in the code
  and is the most valuable thing you can leave behind. “Why 7\,ms debounce time and not 10?” ---
  because supplier X's buttons bounce at most 6\,ms, measured on 12 March.
- **The *what*** --- what does this module do, what interface does it offer, what assumptions does
  it make? Belongs at the start of every file and every public function.
- **The *how*** --- the individual steps. That the code itself says best. *Here* prose is
  superfluous and even harmful.

\begin{hinweis}[Comment the why, not the what]
The comment \texttt{i++; /* increment i by one */} is worthless --- it repeats what everyone
reads. Valuable is \texttt{/* +1, because the sensor counts from channel 1, not from 0 */}. Rule
of thumb: if the comment only translates the code, delete it and make the code clearer (better
names, smaller functions). If it names a reason, a source, or a danger that the code does not
show, it is gold. An outdated comment is worse than none --- it lies. So: few, but true.
\end{hinweis}

## What a firmware project documents at a minimum

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=4mm]
  \tikzstyle{doc}=[draw, rounded corners, align=center, minimum width=30mm, minimum height=8mm, fill=codeBg]
  \node[doc] (readme) {README --- build \& flash};
  \node[doc, below=of readme] (pinmap) {Pin assignment (from schematic)};
  \node[doc, below=of pinmap] (regs) {Configuration \& config bits};
  \node[doc, below=of regs] (proto) {Protocols \& data formats};
  \node[doc, below=of proto] (changelog) {Changelog --- what changed when};
  \draw[pickyGray,->] (readme)--(pinmap); \draw[pickyGray,->](pinmap)--(regs);
  \draw[pickyGray,->] (regs)--(proto); \draw[pickyGray,->](proto)--(changelog);
\end{tikzpicture}
\caption{The documentary minimum of a firmware project --- five things that save the next developer days.}
\end{figure}

Five things go a long way, and none of them is laborious:

1. **README:** How does one build and flash the project? Which toolchain, which version, which
   command? An outsider must be able to get the device running *without asking*.
2. **Pin assignment:** Which pin does what --- the bridge to the schematic (Ch.~86). Picky
   generates it as `picky_board.h` right along.
3. **Configuration and config bits:** Clock source, watchdog, brownout --- the switches that are
   set at the very beginning and shape everything else.
4. **Protocols and data formats:** How do device and outside world speak (UART frames, register
   maps, NVM layout)? Without that every interface is a riddle.
5. **Changelog:** What changed in which version and *why*? That is the project's memory over the
   years.

## Keeping documentation close to the code

Documentation that lies in a forgotten folder goes stale. Documentation *in the repository*, next
to the code, ages with it --- and is changed along in the same commit. So: README and docs as text
files (Markdown) in the version-control system, diagrams as source text (the same TikZ/Graphviz
that this book uses, for instance), so that they too remain versionable. *This book itself* came
about this way --- from text files, versioned, built from source.

\begin{aufgabe}[Good and bad comment]
Assess the two comments. Which is useful, which superfluous or dangerous --- and how would you do
it better?
\begin{verbatim}
/* (a) */  delay_ms(50);   /* wait 50 milliseconds */
/* (b) */  delay_ms(50);   /* relay needs >=40ms to
                              pull in (datasheet p.12) */
\end{verbatim}
\end{aufgabe}

\begin{loesung}
\textbf{(a) is superfluous.} The comment repeats word for word what the code already says
(\texttt{delay\_ms(50)} waits 50\,ms) --- it contributes nothing and must be maintained along at
every change of the value, else it lies. Better: delete it outright. \textbf{(b) is gold.} It
names the \emph{why} that is invisible in the code: the 50 is there because the relay, per the
datasheet, needs at least 40\,ms to pull in (with a little margin). That saves the next developer
from lowering the value “to speed things up” to 10\,ms and then wondering about relays that
sporadically do not switch. \textbf{Even better} you do it by making the \emph{reason} visible in
the code too: a named constant like \texttt{RELAIS\_ANZUG\_MS} instead of the bare 50, with the
datasheet comment at \emph{its} definition. Then the justification stands in exactly one place,
and every call speaks for itself. The lesson of the whole book in one comment: \emph{what} the
code says, \emph{why} only you can.
\end{loesung}

With that the circle closes. From the roots of the C language through every register, every
interface, every family to the finished, documented product, we have taken the whole way. What
remains is the practice --- and for that the exercises wait in the appendix.
