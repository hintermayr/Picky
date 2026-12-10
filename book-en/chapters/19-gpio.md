\part{Mastering the Peripherals}

# 19 GPIO: the Hands and Ears of the Chip

\epigraph{“Everything begins with a leg you can switch up and down.”}{--- Mammut}

The fourth part begins, and with it we leave the pure language and turn to the
peripherals --- the switching works that make the PIC, from a computer, into a
*controller*. We begin with the simplest and most important: the *GPIO*, the
digital inputs and outputs. Every LED, every button, every relay hangs on a GPIO
leg. Whoever masters GPIO has the hands and ears of the chip in hand.

## The three registers of a leg

Recall Chapter 3: every digital leg has three faces, and they bear uniform names on
the PICs.

| Register | Role | The question it answers |
|----------|------|-------------------------|
| `TRISx`  | Direction | Is the leg input or output? |
| `LATx`   | Output latch | What level does an output put out? |
| `PORTx`  | Actual state | What level is really present? |

The `x` stands for the port letter (A, B, C …). And the golden rule from Chapter 3:
in the direction register a **1** means *input* (the I), a **0** means *output* (the
O). The Picky HAL hides these registers behind telling macros, but underneath
exactly this happens.

## GPIO with the HAL

This is what the daily handling looks like. Each macro takes the port letter and the
bit number separately:

```c
#include "hal.h"

#define LED   B, 0      /* LED on RB0 */
#define TASTE B, 1      /* button on RB1 against ground */

int main(void)
{
    HAL_PIN_OUTPUT(LED);     /* RB0 becomes output */
    HAL_PIN_INPUT(TASTE);    /* RB1 becomes input */
    HAL_PIN_PULLUP(TASTE);   /* internal pull-up on (where supported) */

    for (;;) {
        if (HAL_PIN_READ(TASTE) == 0) {   /* button pressed (against ground) */
            HAL_PIN_WRITE(LED, 1);        /* LED on */
        } else {
            HAL_PIN_WRITE(LED, 0);        /* LED off */
        }
    }
}
```

Let us describe it line by line. `#define LED B, 0` is a trick: it bundles port
letter and bit into one name, which the macros split back into their two arguments
--- so the hardware assignment stands in *one* place. `HAL_PIN_OUTPUT(LED)` clears
the TRIS bit internally (output), `HAL_PIN_INPUT(TASTE)` sets it (input).
`HAL_PIN_PULLUP` switches in an internal pull-up resistor --- more on that shortly.
In the loop, `HAL_PIN_READ(TASTE)` reads the actual state of `PORTB`, bit 1: a
pressed button against ground yields 0. `HAL_PIN_WRITE(LED, 1)` writes through
`LATB`.

\begin{hinweis}[Write LAT, read PORT]
You \emph{write} outputs through \texttt{LATx} and \emph{read} inputs through
\texttt{PORTx}. Why not both through PORT? Because reading PORT back on an output
yields the \emph{actual} level at the leg --- which under load (say a weak LED) can
briefly deviate from the intended one. That leads to the notorious
\emph{read-modify-write} problem: \texttt{PORTB |= ...} reads the real level, not
the intended one, and can corrupt a neighboring bit. The HAL macros therefore write
through LAT. Remember: \textbf{write LAT, read PORT.}
\end{hinweis}

## The pull-up: why an input needs a resistor

An input with nothing hanging on it is *floating* --- it catches interference and
delivers random values. A button against ground does not help there by itself: if
it is open, the input hangs in the air. The solution is a *pull-up resistor*, which
gently pulls the input to high when the button is open; press it, and the button
pulls it against ground to low. Many PICs have such resistors built in,
switchable per register --- exactly what `HAL_PIN_PULLUP` does.

\begin{hinweis}[Not every pin can do everything]
Some legs can do no internal pull-up, some are switched after reset as
\emph{analog} inputs and must first be made digital (a register of their own, often
\texttt{ANSEL} or \texttt{AD1PCFG}) before \texttt{PORT} delivers sensible digital
values. That is a classic beginner's trap: a leg "reads nothing" because it still
stands in analog mode. The HAL and the configurator take care of it; the chip's
datasheet says which leg can do what.
\end{hinweis}

\begin{werkstatt}[Exercise: A button toggles the LED]
So far the LED lights only \emph{while} the button is pressed. Write instead a
\emph{toggle}: each press reverses the LED state --- press once on, press again off.
Consider:

\begin{enumerate}
  \item Why does \texttt{if (button pressed) toggle LED} in the fast main loop
        \emph{not} suffice?
  \item How does one recognize the \emph{moment} of the press (the falling edge)
        instead of the pressed state?
  \item Write the main loop.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. The problem.} The main loop spins thousands of times per second. If you
checked only "is the button pressed?", the LED, as long as the finger lies on the
button, would be toggled hundreds of times per second --- it would flicker, and on
release the state would stay at random. You want not the \emph{state}, but the
\emph{event} of the press.

\textbf{2. Edge detection.} You remember the previous state and react only when it
\emph{changes} from "released" (1) to "pressed" (0) --- the falling edge:

\textbf{3. The loop:}

\begin{verbatim}
uint8_t vorher = 1;                 /* button was last released */
for (;;) {
    uint8_t jetzt = HAL_PIN_READ(TASTE);
    if (vorher == 1 && jetzt == 0)  /* falling edge: just pressed */
        HAL_PIN_TOGGLE(LED);        /* toggle LED */
    vorher = jetzt;                 /* remember state for next round */
    hal_delay_ms(20);               /* rough debouncing (see below) */
}
\end{verbatim}

\textbf{Why the \texttt{hal\_delay\_ms(20)}?} Mechanical buttons \emph{bounce}: on
pressing, the contact closes and opens several times in microseconds before it
settles. Without a countermeasure the edge logic recognizes several presses instead
of one. The short pause bridges the bouncing roughly. A clean, non-blocking
debouncing we build in the workshop of Chapter 35 --- here the principle suffices:
\emph{edge instead of state, and mind the bouncing.}
\end{loesung}

GPIO is the foundation on which all else rests. But as soon as we want to do more
than just react to buttons --- as soon as we want to act at fixed intervals, to
generate or measure frequencies --- we need a feel for *time*. And time arises in
the microcontroller out of the clock. The next chapter is devoted to it.
