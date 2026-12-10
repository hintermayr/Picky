# 73 Digital filters: smoothing and shaping signals

\epigraph{“A raw measured value is a rumor. A filtered one is a statement.”}{--- Mammut}

Every sensor is noisy. An ADC value jitters, a temperature probe flickers, a
microphone delivers all manner of disturbance beside the wanted signal. *Digital
filters* turn this raw stream into something usable --- they smooth, separate the
important from the noise, shape the signal. The dsPIC family in particular (Chapter 32)
is built for exactly this signal processing. This chapter shows the three filters one
needs most often --- and all three in integer arithmetic, suited to the small chip
(Chapter 53).

## The moving average: the simplest low-pass

The most obvious smoothing: take the average of the last *N* values. A new outlier
enters the result only by an *N*-th, the noise averages itself out. That is a *FIR
filter* (*finite impulse response*) --- its response to a single impulse dies away
after exactly *N* steps.

```c
#define N 8
static uint16_t fenster[N];
static uint8_t  pos = 0;
static uint32_t summe = 0;

uint16_t gleitender_mittelwert(uint16_t neu) {
    summe -= fenster[pos];     /* subtract the oldest value */
    summe += neu;              /* add the new one           */
    fenster[pos] = neu;        /* store in the window       */
    pos = (pos + 1) & (N - 1); /* ring index (N = power of two!) */
    return (uint16_t)(summe / N);
}
```

The trick: one does not recompute the sum over all *N* values each time but *updates*
it --- subtract the old value, add the new one. With *N* as a power of two, the
division by *N* becomes a shift (Chapter 12). Thus each new value costs only a handful
of operations, independent of the window size.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(8,0) node[right]{time};
  \draw[pickyGray,->] (0,-0.2)--(0,2.2) node[above]{value};
  % noisy signal
  \draw[pickyGray, line width=0.5pt]
    (0,1)--(0.5,1.5)--(1,0.7)--(1.5,1.6)--(2,0.9)--(2.5,1.4)--(3,0.8)--(3.5,1.5)--(4,1.0)--(4.5,1.5)--(5,0.9)--(5.5,1.4)--(6,1.0)--(6.5,1.3)--(7,1.1)--(7.5,1.2);
  % smoothed
  \draw[pickyAccentD, line width=1pt]
    (0,1.1)--(1,1.15)--(2,1.1)--(3,1.15)--(4,1.15)--(5,1.15)--(6,1.15)--(7.5,1.15);
  \node[pickyGray, font=\scriptsize] at (6.5,1.75) {raw};
  \node[pickyAccentD, font=\scriptsize] at (6.6,0.7) {smoothed};
\end{tikzpicture}
\caption{The moving average (thick) follows the trend of the noisy signal (thin), without its jitter.}
\end{figure}

## The exponential filter: smoothing with one value of memory

The moving average needs *N* stored values. The *exponential* filter (a simple *IIR*
filter, *infinite impulse response*) gets by with *one*: it mixes the old smoothed
value with the new measured value in a fixed ratio. We saw it already in Chapter 53:

```c
static int32_t zustand;   /* Q8 fixed-point for fine resolution */

int16_t exp_filter(int16_t neu) {
    /* zustand += (neu - zustand) / 8   -- weight 1/8 */
    zustand += (((int32_t)neu << 8) - zustand) >> 3;
    return (int16_t)(zustand >> 8);
}
```

The larger the shift amount (here `>>3` for $1/8$), the more *sluggish* and smooth the
filter --- the longer it “remembers”. The advantage over the average: only *one*
stored state, no window. The disadvantage: it never quite dies away (hence *infinite*),
and a single large outlier echoes for a long time.

\begin{hinweis}[FIR or IIR --- the basic choice]
\textbf{FIR} (moving average): needs a window of \emph{N} values, but is computably
stable and its effect ends after \emph{N} steps. \textbf{IIR} (exponential): needs
almost no memory, is very cheap, but an error or outlier echoes theoretically forever,
and badly chosen coefficients can make it unstable. Rule of thumb for the small chip:
for simple smoothing with minimal memory, the exponential IIR; when the \emph{exact}
shape of the smoothing matters or stability must be guaranteed, the FIR.
\end{hinweis}

## The median filter: against outliers

Averages have a weakness: a *single* gross outlier (a flash in the sensor, a loose
contact) pulls the average along with it. Against this the *median filter* helps: of
the last *N* values it takes not the average but the *middle* one (the median) --- and
a single extreme value lands at the edge of the sorting, not in the middle, and thus
falls out.

```c
/* Median of 3 values -- robust against a single outlier */
uint16_t median3(uint16_t a, uint16_t b, uint16_t c) {
    if (a > b) { uint16_t t = a; a = b; b = t; }   /* a <= b */
    if (b > c) { uint16_t t = b; b = c; c = t; }   /* b <= c */
    if (a > b) { uint16_t t = a; a = b; b = t; }   /* a <= b */
    return b;                                       /* the middle one */
}
```

For three values three comparisons suffice. The median is unbeatable against
*isolated* outliers: a single faulty value among three (or five, seven \dots) is
simply ignored, whereas an average would let it through proportionally. Often one
combines both: first median against outliers, then average against noise.

\begin{aufgabe}[Choosing the right filter]
For three sensors you are to choose a filter each and justify it: (a) a temperature
probe whose value changes only slowly but is slightly noisy; (b) a pressure sensor
that mostly measures cleanly but occasionally delivers a completely wrong single
value; (c) a microphone for speech, where fast changes matter. Which filter suits each
--- and which would be a mistake here?
\end{aufgabe}

\begin{loesung}
\textbf{(a) Temperature:} An \emph{exponential IIR} with a sluggish setting --- the
signal changes slowly, so it may be smoothed strongly, and an IIR saves memory. A sharp
filter would be wasted here. \textbf{(b) Pressure with single outliers:} A \emph{median
filter} (3 or 5 values) --- it throws out exactly the isolated wrong values that an
average would let through. A moving average would be the \emph{mistake} here: it
distributes the outlier over several outputs instead of eliminating it. \textbf{(c)
Speech:} \emph{Smooth little or not at all} --- with speech the fast change \emph{is}
the wanted signal; a low-pass (average/IIR) would kill exactly the high frequencies
that matter and make the speech dull. Here any smoothing filter would be a mistake; at
most one needs a filter that removes \emph{specific} disturbing frequencies (a
band-pass filter), not blanket smoothing. The lesson: there is no “best” filter ---
it depends on what is wanted signal and what is disturbance, and this question one must
answer \emph{before} the choice.
\end{loesung}

With digital filters we turn raw measured values into reliable statements. But firmware
that computes, filters and communicates must also be *tested* --- and best before it
ever touches a chip. How one tests firmware logic on the PC, entirely without hardware,
the next chapter shows.
