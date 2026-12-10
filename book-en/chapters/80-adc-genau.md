\part{The Analog Reality}

# 80 Making the ADC Accurate: Resolution, Reference, Noise

\epigraph{“The world is analog; the chip is digital. Between the two stands the ADC --- and it lies if you let it.”}{--- Mammut}

Chapter 24 used the ADC to turn a voltage into a number. But between “reading a value” and
“reading a *correct* value” lies a world. An ADC always delivers *a* number --- whether it
means anything depends on reference, noise, timing, and technique. This chapter turns the raw
converter into a reliable measuring instrument. For the most common disappointment of the
beginner is not “the ADC doesn't work” but “the ADC measures nonsense” --- and almost always
it comes down to one of these points.

## Resolution is not accuracy

A 12-bit ADC divides its measuring range into $2^{12} = 4096$ steps. That is its *resolution*
--- the fineness of the scale. It is *not* its *accuracy*. A noisy, poorly referenced 12-bit ADC
may in truth deliver only 8 reliable bits; the lower four merely jitter. Resolution is how many
digits the display has; accuracy is how many of them you may believe.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(6,0) node[right]{input voltage};
  \draw[pickyGray,->] (0,0)--(0,2.6) node[above]{count value};
  % staircase (quantization)
  \draw[pickyAccentD, line width=1pt]
    (0,0)--(1,0)--(1,0.5)--(2,0.5)--(2,1)--(3,1)--(3,1.5)--(4,1.5)--(4,2)--(5,2)--(5,2.4)--(5.5,2.4);
  % ideal line
  \draw[pickyGray, dashed] (0,0)--(5.5,2.6);
  \node[pickyAccentD, font=\scriptsize] at (4.2,0.8) {steps = resolution};
  \node[pickyGray, font=\scriptsize] at (1.8,2.2) {ideal};
\end{tikzpicture}
\caption{The ADC quantizes the continuous voltage into steps. More bits means finer steps --- but only if reference and noise play along are the fine steps real.}
\end{figure}

## The reference: the yardstick on which everything hangs

An ADC never measures absolutely, but always *relative to a reference voltage*. It says: “The
input voltage is this fraction of the reference.” If the reference is 3.3\,V and the count
value is exactly half (2048 of 4096), then the voltage was 1.65\,V. *Every error of the
reference goes directly into every measurement.*

\begin{hinweis}[The supply is a poor reference]
The most convenient but often worst way: taking the supply voltage (\texttt{VDD}) as the
reference. For \texttt{VDD} is not stable --- it sags when a motor starts, it is noisy under
load, it swings with the battery. Measure against a jittering reference and every measurement
jitters along, \emph{even though the input signal is quiet}. For accurate measurements you take
a dedicated, stable \emph{voltage reference source} (a precision reference) or the chip's
internal bandgap reference. The question “what am I actually measuring against?” is the first
one you ask when ADC values are inaccurate.
\end{hinweis}

## Fighting noise: averaging and oversampling

Even with a good reference the last count value jitters --- through noise on the signal, in the
supply, in the chip. The most effective remedy is *averaging*: you measure several times and
take the mean. Random noise partly cancels itself out in the process --- average over $N$ values
and the noise drops by a factor of $\sqrt{N}$.

```c
uint16_t adc_gemittelt(uint8_t kanal, uint8_t n) {
    uint32_t summe = 0;
    for (uint8_t i = 0; i < n; i++) {
        summe += hal_adc_read(kanal);
    }
    return (uint16_t)(summe / n);
}
```

A more refined form is *oversampling*: measure $4^k$ times and average correctly and you gain
even $k$ *additional* real bits of resolution out of a noisy signal --- a 12-bit ADC with
256-fold oversampling (and a little noise that “smears” the steps) becomes effectively 16
bits. You buy resolution with time.

\begin{hinweis}[First settle the signal, then convert]
The ADC needs a \emph{moment} to charge its internal capacitor to the input voltage (the
\emph{sample/hold time}). If the signal source is high-impedance (a voltage divider with large
resistors, a sensor with high internal resistance), the capacitor charges too slowly and you
measure a value that is \emph{too low}. The remedy: lengthen the sampling time (adjustable in
the ADC) or place a \emph{buffer} (an operational amplifier as an impedance converter) before
the ADC. The most common “the ADC measures too little” bug is too high a source impedance ---
not the ADC itself.
\end{hinweis}

\begin{aufgabe}[Measuring a battery voltage accurately]
You measure a battery voltage of up to 6\,V with a 12-bit ADC whose input tolerates at most
3.3\,V. (a) How do you scale the voltage down, and what is then the smallest resolvable voltage
step? (b) Why is a voltage divider of two 1-M$\Omega$ resistors a bad idea here, and how do you
fix it? (c) The value jitters in the last digit --- what do you do?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} A voltage divider halves the 6\,V to 3\,V (two equal resistors) --- safely under
3.3\,V. The ADC step is then $3{.}3\,\text{V} / 4096 \approx 0{.}8\,\text{mV}$ at the input,
which after the divider corresponds to $\times 2 \approx 1{.}6\,\text{mV}$ of battery voltage
per count step. \textbf{(b)} Two 1-M$\Omega$ resistors form a \emph{high-impedance} source: the
ADC capacitor charges too slowly at this high resistance and you measure too little (see the
note). The remedy: \emph{smaller} resistors (e.g.\ 10\,k$\Omega$ + 10\,k$\Omega$ ---
lower-impedance, charges fast) or a buffer amplifier in between; mind the trade-off with
quiescent current (smaller resistors draw more continuous current from the battery, Chapter
55). \textbf{(c)} The jitter is noise --- \emph{average}: take several measurements and form the
mean (or oversample). On top of that use a stable reference instead of \texttt{VDD}. Thus the
jittering raw value becomes a quiet, reliable battery voltage. The three levers --- divider
(range), low-impedance/buffer (sampling), averaging + good reference (noise) --- are the standard
recipe of every accurate analog measurement.
\end{loesung}

The ADC is the gate from the analog world into the chip --- and we have seen that it wants to be
carefully guarded. But before the ADC there often lies a whole *analog signal chain*:
amplifiers, filters, protection circuitry. The next chapter is devoted to it.
