# 13 Control Flow: decisions and the eternal heartbeat

\epigraph{“A program without a loop is a match: once, briefly, over.”}{--- Mammut}

Numbers and bits are the building blocks, but a program only comes alive when it
*decides* and *repeats*. In this chapter it is about control flow --- the branches
and loops with which static expressions become a course. And it is about a
peculiarity of the embedded world that at first seems strange to every PC
programmer: the loop that never ends.

## Branching with if

The simplest decision is the `if`. It checks a condition and executes a block only
when it is true:

```c
if (taste_gedrueckt()) {
    led_an();
} else {
    led_aus();
}
```

In C "true" is simply *not equal to zero*, "false" is *zero*. That leads to a typical
shorthand when querying bits: `if (PORTB & (1 << 0))` is true exactly when bit 0 is
set --- for then the result of the AND combination is not equal to zero. One needs no
`== 1`; the bit itself *is* already the truth.

\begin{hinweis}[The assignment that is no check]
The classic beginner's mistake: \texttt{if (x = 5)} instead of \texttt{if (x == 5)}.
A single \texttt{=} \emph{assigns} (and is afterward always true, because 5 is not
equal to zero), two \texttt{==} \emph{compare}. C does not always warn. An old
protective habit is to write the constant at the front: \texttt{if (5 == x)} --- then
the compiler grumbles at the typo \texttt{if (5 = x)}, because one cannot assign
anything to a number.
\end{hinweis}

## Repeating with while and for

For repeating, C knows `while` (check, then repeat) and `for` (with a counter). Both
do at the core the same; `for` merely gathers start value, condition, and advancement
in one line:

```c
for (uint8_t i = 0; i < 8; i++) {
    LATB ^= (1 << i);      /* tip each bit of port B one after another */
}
```

Read the head of the `for` loop as three parts: `i = 0` once at the beginning,
`i < 8` checked before every pass, `i++` after every pass. Such counting loops one
needs everywhere --- to run through the bits of a port, through the elements of an
array, through a fixed number of repetitions.

## The loop that never ends

Now comes the peculiarity. A PC program sets off, does its task, and *ends* --- it
returns to the operating system. A microcontroller program may not do that. There is
no operating system to which it could return; when `main()` ends, the chip simply
stands still. That is why almost every firmware program has at its core an *endless
loop* that runs until power-off:

```c
int main(void)
{
    init();                 /* once: set up the hardware */
    for (;;) {              /* forever: */
        aufgabe();          /*   the actual work         */
    }
    return 0;               /* never reached             */
}
```

This `for (;;)` --- a `for` loop without start, without condition, without
advancement --- means simply "repeat eternally." It is called the *main loop* (or
*superloop*). It is the heartbeat of the firmware: at the top one sets up everything
once, then the loop pumps tirelessly, round after round, as long as power is present.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  font=\sffamily, node distance=7mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
              fill=codeBg, minimum height=9mm, minimum width=34mm, align=center},
  arr/.style={-{Stealth[length=2.6mm]}, line width=0.9pt, draw=pickyGray}]
  \node[box, fill=pickyAccent!14] (init) {\textbf{init()}\\{\scriptsize once}};
  \node[box, below=of init] (work) {aufgabe()};
  \node[box, below=of work] (more) {\dots\ more work};
  \draw[arr] (init) -- (work);
  \draw[arr] (work) -- (more);
  \draw[arr] (more.east) -- ++(16mm,0) |- node[right, pos=0.25, font=\scriptsize\itshape, text=pickyGray]{forever} (work.east);
\end{tikzpicture}
\caption{The main loop: set up once, then repeat eternally.}
\end{figure}

\begin{hinweis}[Nothing may block the loop --- for too long]
Everything that happens in the main loop determines how responsive the device is. A
long \texttt{hal\_delay\_ms(1000)} in the middle of the loop means: for one second the
device reacts to nothing. Good firmware keeps the rounds short and leaves the waiting
to the timers and interrupts --- Chapters 21 and 22 deal with those. For now the
picture suffices: the loop should \emph{turn}, not \emph{stand}.
\end{hinweis}

## Many ways with switch

When a variable has many possible values and for each something different should
happen, a chain of `if/else if` quickly becomes unsurveyable. For that there is
`switch`:

```c
switch (zustand) {
    case LEERLAUF:   led_aus();        break;
    case MESSEN:     starte_adc();     break;
    case SENDEN:     sende_daten();    break;
    default:         fehler();         break;
}
```

`switch` suits itself excellently to *state machines* --- programs that act
differently depending on the current state and change between states. Almost every
non-trivial firmware is at the core a state machine, and we will encounter them again
and again in the workshops of the sixth part.

\begin{hinweis}[The forgotten break]
Without \texttt{break} at the end of a \texttt{case}, the execution "falls" into the
next \texttt{case} (\emph{fall-through}). Sometimes that is wanted, mostly a mistake.
Do not forget the \texttt{break} --- it is one of the most frequent causes of puzzling
behavior in state machines.
\end{hinweis}

\begin{werkstatt}[An LED chaser in your head]
Design --- only on paper --- the main loop for an LED chaser: eight LEDs on port B, of
which exactly one always glows, and the light wanders one position onward once per
half second.

\begin{enumerate}
  \item Which variable remembers which LED currently glows?
  \item How do you set port B so that only this one LED is on? (Tip: \texttt{1 << pos})
  \item How does the position wander onward --- and what happens after the eighth LED?
        (Consider the overflow from Chapter 11.)
  \item Where in the loop stands the \texttt{hal\_delay\_ms(500)}?
\end{enumerate}

This program we build for real in the sixth part --- together with button debouncing.
Here it is only about playing through the flow in your head: set up, then turn
eternally. Whoever can do that has understood the basic form of every firmware.
\end{werkstatt}

We can now decide and repeat. But the larger a program becomes, the more we need order
--- ways to break work down into named, reusable parts. The next chapter devotes
itself to functions: how one bundles code, names it, and leads it with a cool head
through the scarce resources of a PIC.
