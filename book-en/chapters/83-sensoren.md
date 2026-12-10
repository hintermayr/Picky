# 83 Understanding Sensors: Characteristic Curve and Calibration

\epigraph{“A sensor never measures what you want --- it measures what it measures. The translation is your task.”}{--- Mammut}

A sensor delivers a voltage, a resistance, a number over I²C --- but never directly the quantity
you actually want to know. Between the raw measured value and the real temperature, the real
pressure, the real position lies the sensor's *characteristic curve* and its *calibration*. This
chapter shows how to get from the raw value to the physical quantity --- and why two sensors of
the same build nevertheless measure differently.

## The characteristic curve: the relation of raw value to quantity

The *characteristic curve* describes how the raw value depends on the measured quantity. In the
lucky case it is *linear* --- a straight line: $\text{quantity} = a \cdot \text{raw} + b$. Then
two constants suffice. Often, though, it is *curved*: an NTC thermistor, for instance, falls
exponentially in resistance with temperature; a sensor saturates at the edges.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(5.2,0) node[right]{raw value};
  \draw[pickyGray,->] (0,0)--(0,2.8) node[above]{quantity};
  % linear
  \draw[pickyAccentD, line width=1pt] (0.2,0.3)--(4.8,2.5);
  \node[pickyAccentD, font=\scriptsize] at (3.8,1.5) {linear};
  % nonlinear
  \draw[pickyAccent, line width=1pt] (0.2,0.2) .. controls (1.5,0.4) and (3,2.2) .. (4.8,2.6);
  \node[pickyAccent, font=\scriptsize] at (1.5,1.6) {curved};
\end{tikzpicture}
\caption{Two characteristic curves: the linear one needs two constants, the curved one a formula or a table.}
\end{figure}

For curved characteristic curves there are two ways: a *formula* (when the physics supplies one,
such as the Steinhart-Hart equation for NTCs) or a *conversion table* (*lookup table*) with
in-between values by interpolation --- on small PICs often the more frugal way, because a table
lookup is cheaper than a costly formula with logarithms.

```c
/* linear interpolation in a characteristic-curve table */
int16_t kennlinie(uint16_t roh, const uint16_t *x, const int16_t *y, uint8_t n) {
    for (uint8_t i = 1; i < n; i++) {
        if (roh <= x[i]) {
            int32_t spanne_x = x[i] - x[i-1];
            int32_t spanne_y = y[i] - y[i-1];
            return y[i-1] + (int16_t)(((int32_t)(roh - x[i-1]) * spanne_y) / spanne_x);
        }
    }
    return y[n-1];   /* above the range: last value */
}
```

The table fixes a few support points, between which you interpolate linearly --- accurate enough
for most sensors and much cheaper than the exact formula.

## Calibration: why same build is not same

Two sensors of the same type *never measure exactly alike*. Manufacturing tolerances lead to an
*offset* (the whole characteristic curve shifted) and a *slope error* (the curve steeper or
flatter). *Calibration* means measuring out these individual deviations and correcting them.

- **One-point calibration** corrects only the offset: you measure *one* known state (ice water =
  0\,°C, say) and shift the curve so that it is right there.
- **Two-point calibration** corrects offset *and* slope: you measure *two* known states (0\,°C
  and 100\,°C) and adjust the line accordingly.

\begin{hinweis}[Calibration data belongs in the NVM]
The individual calibration values of a device --- the offset and slope of \emph{this} specimen
--- must not stand in the program code (which is the same for all devices) but belong in the
non-volatile memory (EEPROM/flash, Chapter 29) of the individual device. In manufacturing you
calibrate each specimen once and store its values; the firmware reads them at startup and
computes with them. Thus each device carries its own “correction sheet” with it --- and you can
load the same firmware onto thousands of differently calibrated devices.
\end{hinweis}

## The sensor also lies over time: drift and aging

Sensors are not only specimen-dependent but also *time-dependent*: they *drift* with
temperature, age, and stress. A gas sensor loses sensitivity over months, a pressure sensor
shifts its zero point with temperature. Good firmware meets this with:

- **Temperature compensation** --- measuring a second sensor (temperature) along and correcting
  the main quantity computationally.
- **Zero adjustment** --- in a known rest state (no pressure, no load) following up the offset
  (*auto-zero*).
- **Plausibility** --- discarding values outside the physically possible (Chapter 43).

\begin{aufgabe}[Evaluating an NTC temperature sensor]
An NTC resistor sits in a voltage divider at the ADC. Its resistance falls nonlinearly with
temperature. Describe the path from the ADC raw value to the temperature in degrees --- which
steps in which order? Why is a table here often better than the exact formula, and where do you
fit in the specimen-specific calibration?
\end{aufgabe}

\begin{loesung}
The path in steps: \textbf{(1)} Average the ADC raw value (Chapter 80) to remove noise.
\textbf{(2)} Compute the NTC resistance from the raw value (from the known voltage divider ---
simple arithmetic). \textbf{(3)} From resistance to temperature: \emph{here} is the
nonlinearity. Instead of the exact Steinhart-Hart formula (which needs logarithms --- expensive
on an 8-bit PIC and delicate in fixed-point) you take a \textbf{table}
resistance$\to$temperature with linear interpolation (Chapter 53): fast, no \texttt{float},
accurate enough. \textbf{(4)} The specimen-specific \textbf{calibration} you apply as an offset
\emph{after} the table conversion --- you measured the device once at a known temperature (e.g.\
ice water 0\,°C) and stored the difference from the reading in the NVM; this difference you add
to the table result. So the order is: \emph{average $\to$ resistance $\to$ table $\to$
calibration offset}. The table is better than the formula because it turns the expensive
nonlinear math into a cheap memory access plus interpolation --- on the small chip the decisive
difference. And the calibration sits at the end, because it corrects the individual deviation of
\emph{this} specimen, not the physical characteristic curve (which is the same for all in the
table).
\end{loesung}

We now understand individual sensors. But some quantities cannot be won reliably from \emph{one}
sensor at all --- the attitude of a body in space, for instance. For that one *fuses* several
sensors into a better statement than each could deliver alone. The next chapter devotes itself
to this sensor fusion.
