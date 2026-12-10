# Appendix H: Everyday Formulas and Conversions

This appendix gathers the calculations that recur constantly in firmware practice --- clock and
time, baud rates, ADC and voltage, timers, current and energy. Each formula is derived in the given
chapter; here they stand ready to hand for looking up.

## Clock and time

Every time in the program hangs on the clock frequency $F_{\mathrm{CPU}}$ (Chapters 20, 69):

$$T_{\mathrm{clock}} = \frac{1}{F_{\mathrm{CPU}}}, \qquad F_{\mathrm{CPU}} = \frac{1}{T_{\mathrm{clock}}}$$

At $F_{\mathrm{CPU}} = 8\,\mathrm{MHz}$ a clock lasts $0{.}125\,\mu\mathrm{s}$. On many PICs
the instruction cycle is $F_{\mathrm{CPU}}/4$. Rules of thumb:

```
  1 MHz  -> 1 us per clock       16 MHz -> 62,5 ns
  8 MHz  -> 125 ns               48 MHz -> ~20,8 ns
```

## Baud rate (UART)

The divider value for a desired baud rate (simple mode, Chapter 56):

$$\mathrm{BRG} = \frac{F_{\mathrm{CPU}}}{16 \cdot \mathrm{baud}} - 1$$

The *real* baud rate from the (integer-rounded) BRG and the *error*:

$$\mathrm{baud}_{\mathrm{real}} = \frac{F_{\mathrm{CPU}}}{16 \cdot (\mathrm{BRG}+1)}, \qquad
\mathrm{error} = \frac{\mathrm{baud}_{\mathrm{real}} - \mathrm{baud}}{\mathrm{baud}}$$

The magnitude of the error should stay below about 2\,\% (Chapter 56). Odd crystals like
$3{.}6864\,\mathrm{MHz}$ hit common baud rates with zero error.

## ADC and voltage

An ADC with $n$ bits and reference voltage $U_{\mathrm{ref}}$ (Chapters 24, 80):

$$1\,\mathrm{LSB} = \frac{U_{\mathrm{ref}}}{2^n}, \qquad
U = \mathrm{raw} \cdot \frac{U_{\mathrm{ref}}}{2^n}, \qquad
\mathrm{raw} = U \cdot \frac{2^n}{U_{\mathrm{ref}}}$$

Example: $n = 10$, $U_{\mathrm{ref}} = 5\,\mathrm{V}$ gives $1\,\mathrm{LSB} = 5/1024 \approx
4{.}88\,\mathrm{mV}$. Averaging $N$ measurements lowers the random noise by $\sqrt{N}$
(oversampling, Chapter 80).

## Timer

For a time interval $t$ at timer input clock $f_{\mathrm{t}}$ and prescaler $p$ (Chapter 21):

$$\mathrm{steps} = \frac{f_{\mathrm{t}}}{p} \cdot t, \qquad
\mathrm{reload} = 2^{b} - \mathrm{steps}$$

where $b$ is the bit width of the timer (e.g. 16). If the steps do not fit in $2^b$, one chooses
a larger prescaler $p$ --- at the cost of fine resolution.

## Voltage divider and series resistor

A voltage divider of $R_1$ (top) and $R_2$ (bottom, Chapter 81):

$$U_{\mathrm{out}} = U_{\mathrm{in}} \cdot \frac{R_2}{R_1 + R_2}$$

The series resistor of an LED with forward voltage $U_{\mathrm{LED}}$ and desired current $I$ (Chapter 86):

$$R = \frac{U_{\mathrm{supply}} - U_{\mathrm{LED}}}{I}$$

Example: $(5 - 2)\,\mathrm{V} / 0{.}01\,\mathrm{A} = 300\,\Omega$ for 10\,mA.

## PWM

Duty cycle and mean voltage of a PWM signal (Chapter 25):

$$\mathrm{Duty} = \frac{t_{\mathrm{on}}}{T_{\mathrm{period}}}, \qquad
U_{\mathrm{mean}} = \mathrm{Duty} \cdot U_{\mathrm{supply}}$$

## RC network: time constant and settling

A resistor $R$ with a capacitor $C$ forms an *RC network* --- the basis of every
low-pass filter (filtered PWM, Chapter 25) and of every debounce delay. The *time constant*:

$$\tau = R \cdot C$$

After $\tau$ the capacitor is charged to about 63\,\% of the final value, after $5\tau$ practically
fully ($> 99\,\%$). The voltage while charging over time:

$$U(t) = U_{\mathrm{final}} \cdot \left(1 - e^{-t/\tau}\right)$$

Example: $R = 10\,\mathrm{k}\Omega$, $C = 1\,\mu\mathrm{F}$ gives
$\tau = 10^4 \cdot 10^{-6} = 0{.}01\,\mathrm{s} = 10\,\mathrm{ms}$; after about 50\,ms ($5\tau$) the
value is stable. For a filtered PWM one chooses $\tau$ clearly *larger* than the PWM period, so that the
ripple stays small --- but not so large that the signal becomes sluggish (a trade-off, Chapter 25).

## Cutoff frequency of the low-pass

The $-3$-dB cutoff frequency of an RC low-pass --- above it the filter attenuates (Chapter 81):

$$f_{\mathrm{c}} = \frac{1}{2\pi R C}$$

With $R = 10\,\mathrm{k}\Omega$, $C = 1\,\mu\mathrm{F}$: $f_{\mathrm{c}} = 1/(2\pi \cdot 10^4 \cdot
10^{-6}) \approx 16\,\mathrm{Hz}$. Signal components above it are increasingly smoothed --- this is how
one dimensions a filter against noise or for a PWM-smoothed analog signal.

## Current and energy (battery life)

Average current from wake and sleep phases (Chapters 55, 89g):

$$I_{\varnothing} = I_{\mathrm{wake}} \cdot \frac{t_{\mathrm{wake}}}{T} + I_{\mathrm{sleep}} \cdot
\frac{T - t_{\mathrm{wake}}}{T}$$

Runtime from battery capacity $Q$ (in mAh) and average current:

$$t_{\mathrm{runtime}} = \frac{Q}{I_{\varnothing}}$$

Example: $Q = 220\,\mathrm{mAh}$, $I_{\varnothing} = 8{.}2\,\mu\mathrm{A}$ gives
$220\,000\,\mu\mathrm{Ah} / 8{.}2\,\mu\mathrm{A} \approx 26\,800\,\mathrm{h} \approx 3\,\mathrm{years}$.
Always reckon with a reserve --- the real cell gives less than the datasheet (Chapter 89g).

\begin{hinweis}[Carry the units through consistently]
The most common arithmetic mistake in firmware is not a wrong term, but a slipped
\emph{unit} --- milliseconds against seconds, microamperes against milliamperes, hertz against
kilohertz. Carry the units through the whole calculation and cancel them like numbers; if
at the end the expected unit comes out (volts, seconds, ohms), the term is usually right too. A
calculation whose units do not work out is \emph{always} wrong, however plausible the number
looks.
\end{hinweis}
