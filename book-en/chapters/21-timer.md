# 21 Timers: Time That Passes on the Side

\epigraph{“The beginner waits on time. The expert makes it work for him.”}{--- Mammut}

In the last chapter we waited with `hal_delay_ms` --- and saw that waiting cripples
the machine. In this chapter we free ourselves from it. A *timer* is a counting
work in the hardware that counts up on its own with the clock, while the CPU does
something else entirely. With it, firmware can handle several things seemingly at
once --- the first great step from a toy to serious control.

## What a timer does

A timer is at bottom just a register that the hardware increments by one on every
clock tick (or every nth tick) --- entirely without the CPU's doing. When it runs
beyond its width, it starts again at zero and sets a *flag* (or triggers an
interrupt, more on that in the next chapter). This overflowing at fixed intervals is
the heartbeat by which firmware orients itself.

Picture an hourglass that turns itself over: it runs through, reports "done", and
begins again --- while you do something else and only occasionally look over to see
whether it has already run through. Exactly thus one uses a timer.

## Timers with the HAL

The HAL offers two timers with a deliberately simple interface:

```c
void    hal_timer0_init_ms(uint16_t ms);  /* set timer to an interval */
uint8_t hal_timer0_expired(void);         /* 1 when the interval is up     */
```

`hal_timer0_init_ms(100)` sets the timer so that it reports "done" every 100
milliseconds. `hal_timer0_expired()` returns 1 when 100 ms have passed since the
last time --- and resets itself in doing so for the next interval. The clever part:
between the queries the main loop keeps running freely. Thus an LED blinks without
the program ever coming to a halt:

```c
#include "hal.h"
#define LED B, 0

int main(void)
{
    HAL_PIN_OUTPUT(LED);
    hal_timer0_init_ms(250);          /* one tick every 250 ms */

    for (;;) {
        if (hal_timer0_expired()) {   /* is the interval up? */
            HAL_PIN_TOGGLE(LED);      /* yes -> toggle LED  */
        }
        /* ... here time remains for EVERYTHING else: buttons, UART, sensors ... */
    }
}
```

Let us describe the difference from the blink program of the prologue. There stood
a `hal_delay_ms(500)` in the middle of the loop --- half a second of deafness per
round. Here `hal_timer0_expired()` only *asks* whether the time is up and returns
immediately if not. The loop spins on unbraked and can, in the same round, still
check ten other things. The LED blinks nevertheless exactly at the 250 ms beat, for
the timer counts in the background, independent of what the CPU is doing otherwise.

\begin{hinweis}[Poll instead of block]
This pattern --- querying \texttt{...\_expired()} regularly in the main loop --- is
called \emph{polling}. It is the simplest way to concurrent behavior: several
timers, each for a task, queried in one loop. One LED blinks with timer 0, a sensor
is read with timer 1 every 500\,ms --- and both happen seemingly at once, although
the CPU executes only one instruction at a time. Only when the polling becomes too
coarse or too late does one reach for \emph{interrupts} (next chapter).
\end{hinweis}

## How milliseconds become a counter value

Behind `hal_timer0_init_ms` lies a small calculation worth knowing. The timer counts
at a known rate --- derived from `F_CPU`, divided by a selectable *prescaler*. To
reach an interval of `ms` milliseconds, it must count

$$ \text{Ticks} = \frac{F_{CPU} \;/\; \text{Teiler} \;/\; 4}{1000} \times \text{ms} $$

times (the factor 4 applies to the 8-bit PICs from Chapter 20). Because an 8-bit or
16-bit timer register only counts so far, the HAL chooses the prescaler so that even
long intervals fit in. This arithmetic is exactly the spot where, on the pic14, the
notorious SDCC codegen bug lurked (Chapter 46) --- which is why the HAL there
deliberately computes with narrow integers.

\begin{werkstatt}[Exercise: Two beats at once]
A status LED is to blink at 1 Hz (toggle every 500\,ms), and \emph{at the same
time} a sensor value is to be read every 2 seconds --- without one blocking the
other. Design the main loop.

\begin{enumerate}
  \item Which timers do you set up, and how?
  \item What does the loop look like that serves both?
  \item Why would the solution with two \texttt{hal\_delay\_ms} be impossible?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Two timers.} Timer 0 for the blinking (250 ms? no: 1 Hz = toggle every
500 ms), timer 1 for the sensor (2000 ms):

\begin{verbatim}
hal_timer0_init_ms(500);    /* LED beat: toggle every 500 ms -> 1 Hz */
hal_timer1_init_ms(2000);   /* sensor beat: every 2 s */
\end{verbatim}

\textbf{2. The loop} queries both independently:

\begin{verbatim}
for (;;) {
    if (hal_timer0_expired())
        HAL_PIN_TOGGLE(LED);         /* blink task */
    if (hal_timer1_expired()) {
        uint16_t w = hal_adc_read(0); /* sensor task */
        verarbeite(w);
    }
}
\end{verbatim}

Each \texttt{if} query returns immediately when its interval is still running. Thus
both tasks get their turn in each round, and neither waits on the other --- the LED
blinks cleanly at the one-second beat, while the sensor follows its own 2-second
beat.

\textbf{3. Why \texttt{delay} fails.} With two \texttt{hal\_delay\_ms} you would
have to execute them \emph{one after another} --- during the 2-second pause for the
sensor interval the blinking would stand still, and vice versa. Blocking waiting
knows only \emph{one} time axis; as soon as two differently fast beats are to run
side by side, no way leads past timers (or interrupts). That is the moment when
firmware grows up.
\end{loesung}

Timers let time run on the side --- but we still have to query them actively.
Sometimes even that is too slow or too cumbersome: when an event must be handled
*immediately* and *guaranteed*, no matter what the main loop is doing just then. For
such cases there is a more powerful tool, which interrupts normal execution --- the
interrupt. The next chapter belongs to it.
