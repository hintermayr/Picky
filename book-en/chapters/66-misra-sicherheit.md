\part{Safety and Standards}

# 66 Safety-critical firmware and MISRA C

\epigraph{“When a bug can hurt someone, elegance is secondary and provability is everything.”}{--- Mammut}

So far it was about firmware *working*. Now it is about more: that it *must not
fail*. In an airbag control unit, an infusion pump, a brake controller, a software
bug is not an annoyance but a danger to life. For such systems their own rules
apply --- above all the coding guideline *MISRA C*. This chapter shows how to write
C when the program must be provably safe, and why precisely the sharp edges of C
(Chapter 4) are then tamed.

## What “safety-critical” means

A system is called *safety-critical* when its failure can lead to injury, death or
great damage. For such systems there are standards that govern the entire
development process:

- **IEC 61508** --- the general “mother standard” of functional safety, with the
  *Safety Integrity Levels* SIL\,1 through SIL\,4.
- **ISO 26262** --- the automotive flavor, with the *ASIL* grades A through D.
- **IEC 62304** --- for medical device software.
- **DO-178C** --- for aviation.

These standards have one thing in common: they demand not only that the software
*is correct*, but that one can *demonstrate* that it is correct --- through
requirements, traceability, tests, analyses and restricted, checkable coding styles.
Exactly here is where MISRA comes in.

\begin{hinweis}[Provability beats cleverness]
The cultural shift is profound. In normal code a refined, terse formulation counts as
a sign of skill. In safety-critical code it counts as a \emph{risk} --- for what is
clever is hard to check. Here the \emph{boring}, obvious, checkable solution wins. One
writes not for the admirer but for the reviewer and for the successor ten years from
now. That is no paternalism, but humility before the consequences of a bug.
\end{hinweis}

## MISRA C: a safe subset of C

*MISRA C* (from the Motor Industry Software Reliability Association) is a collection
of rules that defines a *safe subset* of C. The idea: C is powerful, but full of
traps and ambiguous spots (*undefined* and *implementation-defined behaviour*).
MISRA forbids the dangerous and ambiguous parts and leaves only that whose behavior
is clear and checkable. The rules are classified as *mandatory*, *required*
(deviation only with justification) and *advisory*.

Some of the most formative rules, in spirit:

- **No dynamic memory.** `malloc`/`free` are forbidden --- unpredictable time demand
  and fragmentation are intolerable in safety code. All memory is allocated
  *statically* (that suits the firmware world anyway, Chapter 18).
- **No recursion.** Because the stack depth is not guaranteed bounded (Chapter 14a).
- **Every block in braces.** Even a one-line `if` gets `{ }` --- against the
  notorious bug where a subsequently inserted line seemingly belongs to the `if` but
  does not.
- **No implicit type conversions** that can lose information; widths and signs are
  made explicit.
- **One exit per function** (one `return` at the end) --- disputed, but demanded in
  strict profiles, because it keeps the control flow surveyable.
- **No `goto`** (with tightly bounded exceptions, cf.\ Chapter 13a).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \draw[pickyAccent, line width=1pt] (0,0) circle (2.1);
  \node[pickyAccentD, align=center] at (0,1.4) {\textbf{all of C}};
  \draw[pickyAccentD, line width=1pt, fill=pickyAccent!14] (0,-0.4) circle (1.2);
  \node[pickyAccentD, align=center, font=\footnotesize] at (0,-0.3) {\textbf{MISRA C}\\{\scriptsize the safe part}};
  \node[pickyGray, font=\scriptsize] at (0,-1.6) {forbidden edges};
  \node[pickyGray, font=\scriptsize, align=left] at (4.3,1.3) {\texttt{malloc}, recursion,\\\texttt{goto}, impl. casts};
\end{tikzpicture}
\caption{MISRA C is not a new C, but a deliberately shrunken, checkable subset --- the dangerous edges are left outside.}
\end{figure}

## An example: the same logic, once raw, once MISRA-compliant

Let us look at a harmless function and its safe version:

```c
/* RAW -- compiles, but full of MISRA violations */
int pruefe(int *d) {
    if (d == 0)            return -1;   // 0 instead of NULL; implicit int/pointer
    if (*d > 100) return 1; else return 0;  // two returns, if without braces
}
```

```c
/* MISRA-compliant -- boring, but checkable */
int16_t pruefe(const int16_t *d)
{
    int16_t ergebnis;

    if (d == NULL)
    {
        ergebnis = -1;
    }
    else if (*d > 100)
    {
        ergebnis = 1;
    }
    else
    {
        ergebnis = 0;
    }

    return ergebnis;      /* exactly one exit */
}
```

The second version is longer and “more boring” --- and exactly that is intended.
Fixed widths (`int16_t`) make the behavior the same across all compilers; `NULL`
instead of `0` makes the pointer intent clear; the braces prevent the insertion
misfortune; the single exit makes the control flow trivially checkable; `const`
documents that `d` is only read (Chapter 15a). Nothing of it is clever --- all of it
is *safe*.

## Tools: the human alone does not suffice

MISRA compliance is not checked by hand --- that would be error-prone and tedious.
Instead *static analysis tools* run over the code and report every deviation. The
`cppcheck` used in this book (Chapter 44, via Picky's *Check code*) knows a portion
of the MISRA rules; commercial checkers cover them completely and produce the proofs
that an audit demands. Added to this are the techniques from Part VII: defensive
programming (Chapter 43), extensive testing (Chapter 44) and a disciplined style
(Chapter 45). Safety is not a tool but a *process* --- rules, checking, proof,
repetition.

\begin{hinweis}[Deviations are allowed --- but only justified]
MISRA is no prison. Sometimes one \emph{must} violate a rule --- a hardware register
demands a cast that a rule disapproves of. Then one writes a \emph{documented
deviation}: one records \emph{which} rule one violates and why, who approved it and
why it is safe. The difference from sloppy code is not that no rule is ever broken
--- but that every break is \emph{deliberate, justified and demonstrable}. This
bookkeeping is the heart of functional safety.
\end{hinweis}

\begin{aufgabe}[Tracking down MISRA violations]
Check this line for MISRA problems and rewrite it safely:
\texttt{for (i = 0; i < n; i++) if (buf[i] == c) return i;} (assume \texttt{i},
\texttt{n} are \texttt{int}, \texttt{buf} is \texttt{char*}). Name at least three
objections and justify why each counts in safety-critical code.
\end{aufgabe}

\begin{loesung}
At least three violations: \textbf{(1)} The \texttt{if} (and the loop body) has
\emph{no braces} --- if someone later adds a line, it unintentionally no longer
belongs to the \texttt{if}. \textbf{(2)} \emph{Multiple exits}: the \texttt{return i}
in the middle of the loop beside the implicit function end. \textbf{(3)} \emph{Sign
and width}: \texttt{int} for an index and \texttt{char} for data are underspecified
--- \texttt{char} can be signed or unsigned (implementation-defined), and the
comparison \texttt{buf[i] == c} can come out differently depending on the compiler.
Safe:
\begin{verbatim}
int16_t finde(const uint8_t *buf, uint16_t n, uint8_t c)
{
    int16_t gefunden = -1;
    uint16_t i;
    for (i = 0U; i < n; i++)
    {
        if (buf[i] == c)
        {
            gefunden = (int16_t)i;
            break;          /* leave the loop, but one exit */
        }
    }
    return gefunden;
}
\end{verbatim}
Every objection counts because it cuts off a \emph{real} class of bugs: the missing
braces have already caused fatal bugs (the famous “goto fail” bug), the multiple
exits make it harder to prove that every resource is released, and the unclear types
make the behavior compiler-dependent --- inadmissible when one must \emph{prove} that
it is the same and correct everywhere. Safety is the sum of such small, boring
disciplines.
\end{loesung}

With functional safety we have applied the most demanding yardstick to firmware. From
the blinking LED in the prologue to the provably safe control unit, the whole arc of
this book now spans. What remains is the practice --- and for that the appendix
gathers a great collection of exercises together with worked solutions, part by part.
