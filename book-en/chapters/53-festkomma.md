# 53 Fixed-Point: Computing with Fractions Without an FPU

\epigraph{“The decimal point is only an agreement --- keep it, and the whole number obeys you.”}{--- Mammut}

A temperature of 23.7 degrees, a gain factor of 1.5, a filter with coefficient
0.125 --- firmware must constantly compute with fractions. But the small PICs
have no floating-point unit (FPU). Every `float` operation there is handled by a
software library that eats hundreds of clock cycles and occupies plenty of
program memory. This chapter shows the alternative that experienced firmware
developers almost always choose: *fixed-point arithmetic* --- fractions with
whole numbers, fast and predictable.

## Why `float` is expensive on small PICs

A `float` multiplication on a PIC16 means: unpack mantissa and exponent,
multiply the mantissas, add the exponents, normalize, round, pack back up ---
all in software, bit by bit. That easily costs ten to a hundred times an integer
multiplication and pulls a fat library into the scarce flash. On a PIC32 with a
hardware FPU this is a non-issue; on a PIC16 it is often the difference between
"fits" and "does not fit."

\begin{hinweis}[First measure, then avoid]
\texttt{float} is not forbidden --- it is only expensive. On a PIC24/dsPIC or
even a PIC32 with FPU, \texttt{float} can be perfectly fine, and readable code
is a real value. The rule is: know what it costs, and choose deliberately.
Fixed-point is the tool for the case where the costs are too high --- not a
dogma for every case.
\end{hinweis}

## The basic idea: the shifted decimal point

Fixed-point means: you keep the decimal point *in your head* (more precisely: at
a fixed bit position) and compute with ordinary integers. If, say, you want
three fractional digits in binary, you mentally multiply every value by $2^8 =
256$ and store the result as an integer. This is called *Q8*: eight bits behind
the point.

- The real number $1{.}5$ is stored as $1{.}5 \cdot 256 = 384$.
- The real number $0{.}125$ is stored as $0{.}125 \cdot 256 = 32$.

To display it you compute back: the integer part is `wert / 256`, the remainder
`wert % 256` yields the fractional digits.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \foreach \i/\lab in {0/b15,1/{},2/{},3/{},4/{},5/{},6/{},7/b8} {
    \node[draw=pickyAccent, fill=pickyAccent!14, minimum size=7mm] (a\i) at (\i*7mm,0) {};
  }
  \foreach \i/\lab in {0/b7,1/{},2/{},3/{},4/{},5/{},6/{},7/b0} {
    \node[draw=pickyGray, fill=codeBg, minimum size=7mm] (b\i) at (\i*7mm+57mm,0) {};
  }
  \node[below=1mm of a3] {\scriptsize integer part (8 bit)};
  \node[below=1mm of b3] {\scriptsize fraction (8 bit)};
  \draw[pickyAccentD, line width=1pt] (56.5mm,-5mm) -- (56.5mm,8mm);
  \node[pickyAccentD] at (56.5mm,11mm) {\scriptsize imagined point};
\end{tikzpicture}
\caption{Q8 in a 16-bit word: on the left the whole number, on the right the fraction --- the point is only an agreement.}
\end{figure}

## The four basic operations in Q8

Addition and subtraction come for free: you may add two Q8 values directly --- the
point stands at the same place in both. Multiplication and division need a
correction, because the fractional places shift:

```c
typedef int16_t q8_t;            /* Q8: 8 fractional bits, range about -128..+127.99 */
#define Q8(x)   ((q8_t)((x) * 256.0))   /* only at compile time, with constants! */

static inline q8_t q8_add(q8_t a, q8_t b) { return a + b; }
static inline q8_t q8_sub(q8_t a, q8_t b) { return a - b; }

static inline q8_t q8_mul(q8_t a, q8_t b) {
    return (q8_t)(((int32_t)a * b) >> 8);   /* product has 16 fractional bits -> drop 8 */
}

static inline q8_t q8_div(q8_t a, q8_t b) {
    return (q8_t)(((int32_t)a << 8) / b);   /* first shift up, then divide */
}
```

Two things are decisive. First, the intermediate result in `int32_t`: the
product of two 16-bit numbers needs up to 32 bits, else it overflows (Chapter
11). Second, the shifting: after the multiplication there stand 16 fractional
bits, so you must shift 8 away to land back at Q8; before the division you first
shift the numerator up so that the resolution is not lost.

\begin{hinweis}[\texttt{Q8()} only with constants]
The macro \texttt{Q8(x)} contains a \texttt{double} multiplication --- but only
to convert \emph{constants} like \texttt{Q8(1.5)} at compile time. The compiler
computes it away; no floating-point lands in the finished code. Never call
\texttt{Q8()} with a \emph{runtime} variable --- then it would pull the
expensive \texttt{float} library back in after all, the very one we wanted to
avoid.
\end{hinweis}

## A real example: the moving average

Sensor values jitter. A simple low-pass smooths them: the new average is a
weighted mix of the old average and the new measurement. With a weight of $1/8$
(that is, $0{.}125$) it looks like this in fixed-point --- entirely without
multiplication, only with shifting:

```c
static q8_t mittel;   /* runs as Q8 */

q8_t glaetten(q8_t neu) {
    /* mittel += (neu - mittel) / 8 */
    mittel += (neu - mittel) >> 3;   /* >>3 divides by 8, exact and fast */
    return mittel;
}
```

Here two lessons merge: fixed-point keeps the fractional digits (the average
drifts along finely), and the division by a power of two becomes a shift
(Chapter 12). On a PIC16 this runs in a handful of clock cycles --- the `float`
variant would need hundreds.

\begin{aufgabe}[Thermometer in Q4]
A sensor delivers via \texttt{hal\_adc\_read} a 12-bit raw value (0\dots4095),
which stands linearly for $0\dots50{.}0\,^\circ\mathrm{C}$. Convert the raw value
into a temperature in Q4 format (4 fractional bits, that is, steps of
$1/16\,^\circ$) and output it as "\texttt{23.6 C}" over the UART --- all in
integer arithmetic. Which intermediate width do you need so that nothing
overflows?
\end{aufgabe}

\begin{loesung}
The conversion: temperature $= \text{raw} \cdot 50{.}0 / 4095$. In Q4 we want the
result times 16. So: \texttt{(int32\_t)roh * (50*16) / 4095}. The product
$4095 \cdot 800 \approx 3{.}3$ million does not fit in 16 bits --- that is why the
intermediate result \emph{must} be \texttt{int32\_t}. The result is the
temperature in sixteenths. For output: integer part \texttt{t >> 4}, fraction
\texttt{(t \& 15)}. For one decimal place you convert the fractional sixteenths
into tenths: \texttt{((t \& 15) * 10) >> 4}. Thus "\texttt{23.6 C}" arises without
a single \texttt{float}. The lesson: the intermediate width is governed by the
\emph{largest} product that can occur --- not by the final result.
\end{loesung}

Fixed-point gives us fractions at the price of integers. But sometimes there is
no way around `float` --- because an FPU is present, the value range huge, or the
code should simply be more readable. Then its own traps lurk, which have nothing
to do with computing time, but with the *nature* of the floating-point number
itself. To them the next chapter belongs, before we open the toolchain.
