# 37 Workshop: A Thermometer

\epigraph{“Between the raw numeric value and a temperature lies the whole art of measurement.”}{--- Mammut}

In this workshop we build a small thermometer. It measures the voltage of a
temperature sensor, converts it into degrees Celsius, and reports it over the serial
console from the last chapter. The project looks simple --- and yet teaches the central
art of all measurement: the path from the raw ADC value to a meaningful quantity,
clean and without floating-point.

## The sensor and the calculation

A widespread sensor type (such as the LM35) delivers a voltage that rises *linearly*
with the temperature: 10 millivolts per degree Celsius. 25 °C thus gives 250 mV, 30 °C
300 mV. Our path is thereby laid out:

$$ \text{ADC} \;\longrightarrow\; \text{Millivolt} \;\longrightarrow\; \text{tenths of a degree} $$

From Chapter 24 we know the first arrow: `mv = adc * 5000 / 1023` (with the 32-bit
cast!). The second is now easy --- 10 mV per degree means: tenths of a degree =
millivolts. 250 mV is 25.0 °C, that is 250 tenths of a degree. The conversion is, with
this sensor, the identity. We carry the temperature deliberately in *tenths of a
degree* as `int16_t` --- fixed-point instead of `float` (Chapter 11).

\begin{hinweis}[Why tenths of a degree instead of float?]
A temperature of 23.4 °C one could carry as a \texttt{float} --- but on an 8-bit PIC
floating-point costs flash and time (Chapter 11). If you instead carry the whole number
234 (tenths of a degree), you have the same precision at zero cost: the decimal point
sits in your mind at a fixed place, and on output you set it by hand. This
\emph{fixed-point} technique is ubiquitous in firmware --- temperatures, voltages,
percentages, everything you prefer to compute in small integer units.
\end{hinweis}

## The program

```c
#include "hal.h"
#include <string.h>

/* print tenths of a degree nicely: 234 -> "23.4" */
static void sende_temp(int16_t zehntel)
{
    if (zehntel < 0) { hal_uart_write('-'); zehntel = (int16_t)-zehntel; }
    uart_zahl16((uint16_t)(zehntel / 10));   /* integer part */
    hal_uart_write('.');
    hal_uart_write((uint8_t)('0' + (zehntel % 10)));  /* one decimal place */
    hal_uart_puts(" C\r\n");
}

static int16_t miss_temperatur(void)
{
    uint16_t summe = 0;
    for (uint8_t i = 0; i < 8; i++)            /* average 8 measurements */
        summe += hal_adc_read(0);
    uint16_t adc = summe >> 3;                 /* mean (Chapter 24) */
    uint16_t mv  = (uint16_t)(((uint32_t)adc * 5000u) / 1023u);
    return (int16_t)mv;                        /* 10 mV/degree -> mV == tenths of a degree */
}

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    hal_timer0_init_ms(1000);                  /* once per second */
    hal_uart_puts("Thermometer ready.\r\n");

    for (;;) {
        if (hal_timer0_expired()) {
            sende_temp(miss_temperatur());
        }
    }
}
```

## The description in detail

`miss_temperatur` bundles the whole measurement path. First it averages eight ADC
values to smooth the noise (Chapter 24) --- the sum of eight 10-bit values stays under
65,535, so `uint16_t` suffices, and `>> 3` divides by 8. Then the conversion into
millivolts with the *indispensable* 32-bit cast: `adc * 5000` would overflow as a
`uint16_t` (Chapter 11!), which is why `(uint32_t)adc` lifts the multiplication to 32
bits. Because the sensor delivers 10 mV per degree, the millivolts already *are* the
tenths of a degree --- the function returns them as `int16_t` (signed, so that negative
degrees are possible).

`sende_temp` turns the number 234 into the readable text "23.4 C". A negative sign is
output first and the number made positive. Then the actual trickery of the fixed-point:
`zehntel / 10` is the integer part (23), `zehntel % 10` the one decimal place (4), which
is sent as a digit character `'0' + 4` (Chapter 23). In between you set the point by
hand. Thus from a single integer a decimal number arises on the screen --- entirely
without `float`.

The main loop is, thanks to the timer, as lean as can be (Chapter 21): once per second
measure and send, otherwise free. You could effortlessly run the serial console from
Chapter 36 alongside, so that you change the measurement rate by command --- the tasks
do not disturb each other.

\begin{werkstatt}[Extension: Min, max, and an alarm]
Extend the thermometer:
\begin{enumerate}
  \item It should remember the lowest and highest temperature ever measured.
  \item If the temperature exceeds a threshold (e.g.\ 30.0 °C), a warning LED should
        come on.
  \item Why does the comparison need no floating-point at all?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
static int16_t tmin = 32767, tmax = -32768;   /* start values: extreme */
#define WARN   B, 7
#define SCHWELLE  300                          /* 30.0 C in tenths of a degree */

/* in the main loop, after measuring: */
int16_t t = miss_temperatur();
if (t < tmin) tmin = t;                        /* new minimum? */
if (t > tmax) tmax = t;                        /* new maximum? */
HAL_PIN_WRITE(WARN, (t >= SCHWELLE) ? 1 : 0);  /* alarm LED */
sende_temp(t);
\end{verbatim}

\textbf{Description.} \texttt{tmin} starts at the largest possible \texttt{int16\_t}
value and \texttt{tmax} at the smallest --- so the first real measurement replaces both
guaranteed. The two \texttt{if} shift the bounds whenever a measurement falls below or
exceeds them. The alarm is a single comparison: because we carry the threshold
\emph{likewise} in tenths of a degree (\texttt{SCHWELLE = 300}), we compare integer with
integer --- no floating-point needed, no rounding problem. That is the quiet advantage of
fixed-point (point 3): comparisons, bounds, and alarms become simple, exact integer
operations. A thermostat is nothing other than this one \texttt{>=} comparison --- and you
have just built it.
\end{loesung}

From the raw ADC value to a readable, monitored temperature --- the thermometer shows
the whole arc of measurement in miniature. Next we turn from measuring to moving: we
control a motor and a servo and learn how PWM turns a chip into a drive.
