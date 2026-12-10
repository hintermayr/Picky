# 38 Workshop: Motor and Servo

\epigraph{“To control a motor means to dose energy --- and the chip can do that only through fast on and off.”}{--- Mammut}

So far our device has measured and reported. Now we let it *act*: we control a direct-
current motor in speed and a hobby servo in angle. Both obey the PWM from Chapter 25
--- but in different ways, and precisely the difference is instructive.

## The DC motor: speed via duty cycle

A direct-current motor turns the faster the higher the average voltage across it is.
And average voltage you generate, as we know, with PWM: the wider the on pulse, the
more energy, the faster the motor. The duty cycle *is* the speed.

\begin{hinweis}[Never the motor directly on the leg]
A microcontroller leg delivers a few milliamperes --- a motor draws a hundred times
more and generates dangerous voltage spikes on switch-off. \textbf{Between chip and
motor there always belongs a driver} (a transistor, an H-bridge) and a flyback diode.
The chip only steers the \emph{gate} of the driver with its PWM signal; the power flows
through the driver. If you connect the motor directly, the leg --- often the whole chip
--- is quickly destroyed. This hardware rule is as important as any line of code.
\end{hinweis}

The controlling itself is then trivial --- it is the PWM from Chapter 25:

```c
hal_pwm_init(20000);        /* 20 kHz: above the audible range */
hal_pwm_duty_pct(60);       /* 60 % -> about 60 % speed */
```

The high frequency of 20 kHz is deliberate: below it the motor whistles audibly at the
PWM rate; above the hearing limit it runs quietly. The load --- the rotor's inertia ---
smooths the fast on and off into a steady rotation.

## The servo: angle via pulse width

The servo ticks differently, and that surprises many. It expects a signal with a
*fixed* frequency of 50 Hz --- that is, one period every 20 milliseconds --- and reads
the target angle from the *width* of the on pulse:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, yscale=0.6]
  \foreach \y/\lab/\w in {0/{1{.}0 ms $\to$ left}/0.5, 2.6/{1{.}5 ms $\to$ center}/0.75, 5.2/{2{.}0 ms $\to$ right}/1.0} {
    \draw[pickyGray, -{Stealth[length=1.6mm]}] (-0.2,\y) -- (8.6,\y);
    \node[anchor=east, pickyAccentD, font=\scriptsize] at (-0.3,\y+0.5) {\lab};
    \draw[pickyAccent, line width=1pt]
      (0,\y) -- (0,\y+1) -- (\w,\y+1) -- (\w,\y) -- (4,\y) -- (4,\y+1) -- (4+\w,\y+1) -- (4+\w,\y) -- (8,\y);
  }
  \node[pickyGray, font=\scriptsize] at (4,-0.6) {period: 20 ms (50 Hz), constant};
\end{tikzpicture}
\caption{The servo: the period stays 20 ms, only the pulse width (1–2 ms) determines
the angle. Here the absolute width counts, not the percent duty cycle.}
\end{figure}

Around 1.0 ms pulse width means the left stop, 1.5 ms the center, 2.0 ms the right.
Because here the *absolute width* counts and not the percentage share of the period,
the percent-based `hal_pwm_duty_pct` does not fit well: 1.5 ms of 20 ms is only 7.5 %
--- and the usable angle range would lie between 5 % and 10 %, resolved far too coarsely.
The servo therefore demands its own small drive.

## Driving the servo --- without fine PWM

When the PWM resolution does not suffice, you generate the pulse by hand: 50 times per
second a precisely measured high pulse, the rest low. The pattern:

```c
#include "hal.h"
#define SERVO B, 1

/* angle 0..180 degrees -> pulse width 1000..2000 us */
static void servo_puls(uint8_t grad)
{
    uint16_t us = 1000u + (uint16_t)((uint32_t)grad * 1000u / 180u);
    HAL_PIN_WRITE(SERVO, 1);
    hal_delay_us(us);               /* high for the pulse width */
    HAL_PIN_WRITE(SERVO, 0);
    /* rest of the 20-ms period low: 20000 - us, roughly */
    hal_delay_ms(20);
}

int main(void)
{
    HAL_PIN_OUTPUT(SERVO);
    for (;;) {
        servo_puls(0);    for (uint8_t i=0;i<10;i++) servo_puls(0);
        servo_puls(90);   for (uint8_t i=0;i<10;i++) servo_puls(90);
        servo_puls(180);  for (uint8_t i=0;i<10;i++) servo_puls(180);
    }
}
```

## The description in detail

`servo_puls` first converts the angle into a pulse width: 0° gives 1000 µs, 180° gives
2000 µs, linear in between. Note again the 32-bit cast --- `grad * 1000` grows up to
180,000 and bursts `uint16_t` (Chapter 11). Then `HAL_PIN_WRITE(SERVO, 1)` pulls the leg
to high, `hal_delay_us(us)` holds this pulse exactly `us` microseconds, and
`HAL_PIN_WRITE(SERVO, 0)` ends it. The following pause fills (roughly) the rest of the
20-ms period.

\begin{hinweis}[This example blocks --- deliberately]
The \texttt{hal\_delay} calls halt the loop --- for a pure servo demo fine, but in a
device that is to do other things on the side, a problem (Chapter 20). The clean
solution generates the servo pulse with a \emph{timer interrupt} that fires every
20\,ms and measures the pulse width with hardware precision, while the main loop stays
free. That is considerably more involved --- here we deliberately show the simple,
understandable variant first and name its limit. Precisely this weighing between
"simple and blocking" and "involved and concurrent" is daily firmware practice.
\end{hinweis}

\begin{werkstatt}[Exercise: Servo follows the pot]
A potentiometer on the ADC should set the servo angle: pot left $\to$ servo left, pot
right $\to$ servo right. Write the conversion.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
hal_adc_init();
HAL_PIN_OUTPUT(SERVO);
for (;;) {
    uint16_t roh  = hal_adc_read(0);                       /* 0 .. 1023 */
    uint8_t  grad = (uint8_t)((uint32_t)roh * 180u / 1023u); /* 0 .. 180 */
    servo_puls(grad);
}
\end{verbatim}

\textbf{Description.} The ADC delivers 0…1023, the servo wants 0…180 degrees. The
conversion \texttt{roh * 180 / 1023} needs the 32-bit cast again, because
\texttt{roh * 180} grows up to $184\,140$. \texttt{servo\_puls} turns the angle into the
pulse width. If you turn the pot, the ADC value travels, the angle follows, the servo
moves along. That is exactly the same chain as with the LED dimmer in Chapter 25 --- ADC
in, actuator out, with width-care in between. Two peripherals, one clean data flow: thus
you build, piece by piece out of simple links, a real device.
\end{loesung}

The chip can now measure, report, and move. What a finished device often still lacks is
a display of its own --- a display that shows values without a PC being connected. How to
drive a character display over the I²C bus from Chapter 27, the next workshop shows.
