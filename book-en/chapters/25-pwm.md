# 25 PWM: Acting Analog with Digital Means

\epigraph{“Blinking fast enough looks like glowing.”}{--- Mammut}

In the last chapter the chip read the analog world. Now it learns to *act*
analogically --- to let a motor turn half as fast, to dim an LED, to set a servo.
The astonishing thing: at its legs it can only put out full on or full off, nothing
in between. The trick that makes from this a stepless "in-between" is called
*pulse-width modulation* (PWM) --- and it is as simple as it is ingenious.

## The principle: fast on and off

If you switch a leg on and off very fast, then for the load it is no longer the
instantaneous value that counts, but the *average*. If the leg is on half the time,
half the voltage arrives on average --- the LED glows half bright, the motor turns
half as fast. The share of the on-time in the whole period is called the *duty
cycle*, given in percent.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, yscale=0.7]
  \foreach \y/\lab/\on in {0/{25\,\%}/0.5, 3/{50\,\%}/1.0, 6/{75\,\%}/1.5} {
    \draw[pickyGray, -{Stealth[length=1.8mm]}] (-0.2,\y) -- (8.4,\y);
    \node[anchor=east, pickyAccentD] at (-0.3,\y+0.5) {\lab};
    \foreach \p in {0,2,4,6} {
      \draw[pickyAccent, line width=1pt]
        (\p,\y) -- (\p,\y+1) -- (\p+\on,\y+1) -- (\p+\on,\y) -- (\p+2,\y);
    }
  }
  \draw[pickyGray, dashed] (0,-0.4) -- (0,7.2);
  \draw[pickyGray, dashed] (2,-0.4) -- (2,7.2);
  \node[anchor=north, pickyGray] at (1,-0.4) {one period};
\end{tikzpicture}
\caption{Pulse-width modulation: same period, different on-shares. The wider
the pulse, the higher the average power --- top 25\,\%, middle 50\,\%, bottom 75\,\%.}
\end{figure}

Two quantities describe a PWM signal: the *frequency* (how often per second a period
runs through) and the *duty cycle* (how wide the on-pulse is within the period). The
frequency must be high enough that the load no longer "sees" the flicker --- for an
LED a few hundred hertz suffice, a motor often needs more, a servo demands exactly
50 Hz with very narrow pulses.

## PWM with the HAL

The HAL separates the two quantities cleanly:

```c
void hal_pwm_init(uint32_t freq);     /* set frequency, start PWM */
void hal_pwm_duty_pct(uint8_t pct);    /* set duty cycle 0 … 100 % */
```

An LED that softly breathes brighter and darker:

```c
#include "hal.h"

int main(void)
{
    hal_pwm_init(1000);               /* 1 kHz — far above the flicker limit */

    for (;;) {
        for (uint8_t p = 0; p <= 100; p++) {   /* brighten */
            hal_pwm_duty_pct(p);
            hal_delay_ms(10);
        }
        for (uint8_t p = 100; p > 0; p--) {    /* darken */
            hal_pwm_duty_pct(p);
            hal_delay_ms(10);
        }
    }
}
```

Let us describe the course. `hal_pwm_init(1000)` sets the PWM hardware to 1
kilohertz --- far faster than the eye can follow, so that the LED glows evenly
instead of flickering. The first inner loop raises the duty cycle step by step from
0 to 100 %; at 10 ms per step the brightening takes about one second. The second
loop lowers it again. The result is the familiar "breathing" of an LED. Note the
second loop condition `p > 0` instead of `p >= 0`: because `p` is a `uint8_t`,
`p >= 0` would never be false and the loop would run forever --- exactly the sign
trap from Chapter 11.

\begin{hinweis}[Behind \texttt{duty\_pct} lies the 16-bit rule]
Internally the HAL converts the percent duty cycle into a compare value for the PWM
register. On the pic14 exactly this computation was the source of the notorious SDCC
codegen bug (Chapter 46) --- a 32-bit division immediately before SFR bit accesses.
Therefore \texttt{hal\_pwm\_duty\_pct} computes there deliberately in pure 16-bit
arithmetic. A fine example of how hardware peculiarities carry through all the way
into the choice of the number type.
\end{hinweis}

## The servo: PWM with meaning

A model-building *servo* is a pretty special example. It expects a fixed frequency
of 50 Hz (that is, one period every 20 milliseconds), and the *width* of the pulse
--- not its percentage of the period --- determines the angle: about 1 ms for the
left stop, 1.5 ms for the middle, 2 ms for the right. Here, then, it is the
absolute pulse width that matters, not the duty cycle in percent --- one reason why
the workshop in Chapter 38 treats the servo separately.

\begin{werkstatt}[Exercise: LED brightness by pot]
Connect the ADC from Chapter 24 with the PWM: a potentiometer on an ADC channel is
to control the brightness of an LED steplessly. Design the main loop --- and pay
attention to the conversion of the 10-bit ADC value into a percent duty cycle.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
hal_adc_init();
hal_pwm_init(1000);
for (;;) {
    uint16_t roh = hal_adc_read(0);         /* 0 … 1023 */
    uint8_t  pct = (uint8_t)((uint32_t)roh * 100u / 1023u);
    hal_pwm_duty_pct(pct);                   /* brightness follows the pot */
}
\end{verbatim}

\textbf{Description.} The ADC delivers 0…1023, the PWM wants 0…100. The conversion
is \texttt{roh * 100 / 1023} --- but \texttt{roh * 100} grows up to
$1023 \times 100 = 102\,300$ and blows \texttt{uint16\_t} (Chapter 11!). Therefore
the cast \texttt{(uint32\_t)roh}, which lifts the multiplication to 32 bits; after
the division by 1023 the result (0…100) fits again into \texttt{uint8\_t}. If you
turn the pot, the ADC value wanders, the duty cycle follows, and the LED grows
steplessly brighter or darker. Here three earlier chapters interlock at once: the
ADC (24), the width-care (11), and the PWM of this chapter --- a first small system
out of several peripherals. Exactly such connections are the craft of firmware.
\end{loesung}

The chip can now measure analog and act analog. What it still lacks is the
conversation with other devices --- with sensors, memories, displays, which are
connected not over simple legs but over bus protocols of their own. The beginning is
made by the fastest and simplest of these buses: the SPI. The next chapter belongs
to it.
