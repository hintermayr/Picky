# 24 ADC: the Analog World in Numbers

\epigraph{“Reality knows no on and off --- only more and less.”}{--- Mammut}

So far our world was digital: a leg up or down, a bit zero or one. But reality is
analog. A temperature is not on or off, it is 23.4 degrees; a voltage glides
steplessly. To capture such quantities, the microcontroller needs a special organ:
the *analog-to-digital converter* (ADC). It measures a voltage and turns it into a
number --- and thereby opens the chip the door to the physical world.

## From voltage to number

An ADC compares the voltage to be measured with a *reference voltage* and expresses
the ratio as a whole number. The fineness of the conversion determines the
*resolution*: a 10-bit ADC, as many PICs have, divides the range into
$2^{10} = 1024$ steps (0 to 1023). If the reference lies at 5 volts, then

$$ \text{voltage} = \frac{\text{ADC value}}{1023} \times 5\,\text{V} $$

An ADC value of 0 means 0 volts, 1023 means the full 5 volts, and 512 roughly the
half, that is 2.5 volts. Each step is about 4.9 millivolts wide --- finer than that
this ADC cannot distinguish.

\begin{hinweis}[The reference is the measure of all things]
The ADC measures not absolutely, but \emph{relative to the reference}. If the
reference voltage fluctuates (say because it hangs on the fluctuating supply), all
measurements wander along with it. For precise measurements one takes a stable
reference. The HAL uses by default the supply voltage as the reference ---
convenient, but only as precise as the supply itself.
\end{hinweis}

## ADC with the HAL

The HAL makes measuring a matter of two calls:

```c
void     hal_adc_init(void);              /* switch on the converter */
uint16_t hal_adc_read(uint8_t channel);   /* measure one channel  */
```

A PIC has several ADC *channels*, each led to a particular leg. `hal_adc_read(0)`
measures channel 0 (often leg AN0). A program that measures a voltage and reports it
over UART:

```c
#include "hal.h"

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    hal_timer0_init_ms(1000);        /* measure once per second */

    for (;;) {
        if (hal_timer0_expired()) {
            uint16_t roh = hal_adc_read(0);   /* 0 … 1023 */
            /* convert to millivolts: (roh * 5000) / 1023 */
            uint16_t mv = (uint16_t)(((uint32_t)roh * 5000u) / 1023u);
            uart_zahl16(mv);
            hal_uart_puts(" mV\r\n");
        }
    }
}
```

The decisive trick lies in the conversion. `roh * 5000` can become up to
$1023 \times 5000 = 5\,115\,000$ --- far over the 65,535 that a `uint16_t` holds
(Chapter 11!). Therefore the cast `(uint32_t)roh` lifts the computation to 32 bits
*before* multiplying; only after the division by 1023 does the result fit again
into 16 bits. Whoever forgets this cast gets, through a silent overflow, completely
wrong millivolts --- without any error message. It is exactly the width trap from
Chapter 11, here in the wild.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  % Achsen
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (6.4,0) node[right]{time / voltage};
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (0,3.4) node[above]{ADC value};
  % analoge Rampe
  \draw[pickyAccentD, line width=1pt] (0,0) -- (6,3);
  % Quantisierungs-Treppe
  \draw[pickyAccent, line width=1.1pt]
    (0,0) -- (1,0) -- (1,0.5) -- (2,0.5) -- (2,1) -- (3,1) -- (3,1.5)
    -- (4,1.5) -- (4,2) -- (5,2) -- (5,2.5) -- (6,2.5);
  \node[pickyAccentD, anchor=west] at (3.1,3.05) {analog voltage};
  \node[pickyAccent, anchor=west] at (4.1,2.15) {digital steps};
  \foreach \y/\l in {0.5/1,1/2,1.5/3,2/4,2.5/5} {
    \draw[pickyGray, dashed, line width=0.3pt] (0,\y) -- (0.06,\y);
  }
\end{tikzpicture}
\caption{Quantization: the ADC presses the stepless voltage into discrete steps.
Each stair step is a whole number; in between it cannot distinguish.}
\end{figure}

\begin{hinweis}[{Analog leg, digital mode}]
Recall the GPIO trap (Chapter 19): after reset some legs are in \emph{analog} mode,
others in digital. For the ADC the measuring leg must stay \emph{analog} (or be
switched analog) --- for a digital input on the same port it must be \emph{digital}.
If you confuse this, the ADC measures nonsense or the digital input reads nothing.
The configurator sets this accordingly; by hand it is the register
\texttt{ANSEL}/\texttt{AD1PCFG}.
\end{hinweis}

## Noise and average

Real measurements *rustle with noise*: two values measured in quick succession
often differ by a few steps, even when the voltage has not changed at all. The
simplest countermeasure is the *moving average* --- averaging several measurements
to compute out the jitter.

\begin{werkstatt}[Exercise: Averaging eight measurements]
Write a function \texttt{uint16\_t adc\_mittel(uint8\_t kanal)} that takes eight
measurements of the same channel and delivers their average. Pay special attention
to the type width of the sum.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
uint16_t adc_mittel(uint8_t kanal)
{
    uint16_t summe = 0;              /* 8 x max. 1023 = 8184 < 65535: ok */
    for (uint8_t i = 0; i < 8; i++)
        summe += hal_adc_read(kanal);
    return summe >> 3;              /* divide by 8 = shift 3 bits */
}
\end{verbatim}

\textbf{Description.} The sum of eight 10-bit values is at most
$8 \times 1023 = 8184$ --- that still fits comfortably into \texttt{uint16\_t} (up to
65,535), so here we need \emph{no} \texttt{uint32\_t}. Had we averaged
\emph{a thousand} values, it would look different (Chapter 11). The division by 8 we
write as \texttt{>> 3} (Chapter 12): a right shift by three bits is the same as the
division by $2^3 = 8$ and, on small PICs, markedly cheaper than a real division.
Because 8 is a power of two, this comes out evenly --- with an odd count one would
really have to divide. The average smooths the noise: the more measurements, the
calmer the value, but the more sluggish the reaction --- a further
time-against-quality trade.
\end{loesung}

The chip can now *read* the analog world. In the next chapter it learns to *act*
analogically as well --- not through a real variable voltage, but through an elegant
trick that, with fast on and off, produces the impression of in-between: pulse-width
modulation.
