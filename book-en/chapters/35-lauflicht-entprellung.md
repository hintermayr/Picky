\part{Workshops: Projects from Beginning to End}

# 35 Workshop: LED Chaser with Debouncing

\epigraph{“The first real project is the one where, for the first time, several things have to be right at once.”}{--- Mammut}

The sixth part is the workshop. Here everything learned flows together into real
projects. We begin with a classic that unites GPIO, timers, and clean debouncing: an
*LED chaser* whose direction a button switches. Small enough to take in whole --- large
enough to show how concurrent tasks play together without blocking.

## The goal

Eight LEDs on Port B. One of them lights and moves along in time --- a running light. A
button on RA0 reverses the direction of travel on each *clean* press. The two tasks ---
letting the light travel and watching the button --- must not block each other. So:
timer instead of `delay`, edge detection with debouncing instead of naive polling.

## Understanding debouncing

Let us recall Chapter 19: a mechanical button *bounces*. On pressing, the contact
closes and opens several times within a few milliseconds before it settles. Whoever
reacts raw to the edge counts one press as many.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, yscale=0.8]
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (9,0) node[right]{time};
  \node[anchor=east, pickyGray] at (-0.1,1) {level};
  % bouncing signal
  \draw[pickyAccent, line width=1pt]
    (0,1) -- (2,1) -- (2,0) -- (2.3,0) -- (2.3,1) -- (2.5,1) -- (2.5,0)
    -- (2.8,0) -- (2.8,1) -- (3.0,1) -- (3.0,0) -- (7,0) -- (7,1) -- (9,1);
  \draw[pickyGray, dashed] (2,-0.3) -- (2,1.3);
  \draw[pickyGray, dashed] (3.0,-0.3) -- (3.0,1.3);
  \node[pickyAccentD, font=\scriptsize, anchor=south] at (2.5,1.3) {bounce};
  \node[pickyGray, font=\scriptsize, anchor=north] at (5,-0.1) {stably pressed};
\end{tikzpicture}
\caption{A bouncing button: on pressing, the level jitters before it settles. The
debouncing waits until quiet has set in.}
\end{figure}

The simplest robust debouncing: react to an edge, and then *ignore* for a short
lockout time (say 20 ms) every further one --- long enough that the bounce is over.
This can be solved without blocking, with a timestamp.

## The complete program

```c
#include "hal.h"

#define LED_PORT  B           /* eight LEDs on Port B */
#define TASTE     A, 0        /* button on RA0, against ground */
#define ENTPRELL_MS 20

int main(void)
{
    /* --- Setup --- */
    TRISB = 0x00;             /* Port B entirely output */
    HAL_PIN_INPUT(TASTE);
    HAL_PIN_PULLUP(TASTE);
    hal_timer0_init_ms(120);  /* chaser rate: advance every 120 ms */

    uint8_t pos = 0;          /* which LED lights (0..7) */
    int8_t  richtung = 1;     /* +1 = upward, -1 = downward */
    uint8_t taste_vorher = 1; /* button was released */
    uint16_t sperre = 0;      /* debounce lockout, in timer ticks */

    HAL_WREG(LED_PORT) = (1u << pos);

    /* --- Main loop --- */
    for (;;) {
        /* Task 1: advance the chaser */
        if (hal_timer0_expired()) {
            pos = (uint8_t)((pos + richtung) & 7u);   /* 0..7, wraps around */
            HAL_WREG(LED_PORT) = (1u << pos);         /* only this LED on */
            if (sperre > 0) sperre--;                 /* count lockout down */
        }

        /* Task 2: evaluate button, debounced */
        uint8_t taste_jetzt = HAL_PIN_READ(TASTE);
        if (taste_vorher == 1 && taste_jetzt == 0 && sperre == 0) {
            richtung = (int8_t)-richtung;   /* reverse direction */
            sperre = ENTPRELL_MS / 120 + 1; /* lock briefly (coarse) */
        }
        taste_vorher = taste_jetzt;
    }
}
```

## The description, line by line

In the setup part, `TRISB = 0x00` makes all eight legs of Port B outputs at once
(Chapter 19) --- for the LEDs. The button becomes an input with pull-up. Timer 0 is set
to 120 ms: the tempo at which the light advances.

The state variables carry the program's memory: `pos` says which LED lights;
`richtung` is +1 or −1; `taste_vorher` remembers the last button state for the edge
detection (Chapter 19); `sperre` is the debounce counter.

In the main loop two independent tasks stand side by side, neither blocking the other
(Chapter 21). **Task 1** runs only when the timer has expired: it advances `pos` by
`richtung`. The `& 7u` is the clou --- it keeps `pos` in the range 0…7 and lets it wrap
cleanly (from 7 back to 0, from 0 to 7), because 8 is a power of two (Chapter 12).
Then with `(1u << pos)` exactly the new LED lights. **Task 2** reads the button on
*every* pass and checks for the falling edge --- but only if the debounce lockout has
elapsed (`sperre == 0`). On a true press it reverses the direction and sets the
lockout anew.

\begin{hinweis}[Why the lockout counts in timer ticks]
We deliberately couple the debounce lockout to the timer rate, not to a
\texttt{hal\_delay\_ms}. Thus the loop stays reactive at all times: instead of
\emph{waiting}, we count the lockout down on every timer tick. That is the same idea
as in Chapter 21 --- time passes on the side, the loop spins freely. For a finer
debouncing you would take a separate fast timer; here the coarse coupling to the
chaser rate suffices.
\end{hinweis}

\begin{werkstatt}[Extension: speed via a second button]
Build the program out and then solve it:
\begin{enumerate}
  \item A second button on RA1 should make the chaser faster/slower.
  \item How do you change the timer at runtime --- and how do you debounce the second
        button without doubling the code?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
The key is to pull the button evaluation into a \emph{function} (Chapter 14) instead
of copying it:

\begin{verbatim}
uint8_t flanke(uint8_t jetzt, uint8_t *vorher, uint16_t *sperre)
{
    uint8_t treffer = (*vorher == 1 && jetzt == 0 && *sperre == 0);
    if (treffer) *sperre = ENTPRELL_TICKS;
    *vorher = jetzt;
    return treffer;
}
\end{verbatim}

This function encapsulates edge detection \emph{and} debouncing and takes its state by
pointer (Chapter 15), so that each button keeps its own. In the main loop you call it
twice --- once per button. For the speed you keep a variable \texttt{tempo\_ms} and, on
a press of the second button, call \texttt{hal\_timer0\_init\_ms(tempo\_ms)} again with
the changed value. Thus the program grows by one feature without code repeating
itself --- exactly the order that functions establish (Chapter 14). That is the moment
when fiddling about turns into \emph{construction}.
\end{loesung}

The LED chaser unites GPIO, timer, and debouncing into a first real system. Next we
give the device a voice and an ear to the PC: we build a serial console with a small
command interpreter --- the tool with which you later steer and observe every project.
