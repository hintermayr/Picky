# 34 Writing Portably: the Picky HAL

\epigraph{“A good abstraction does not conceal what happens beneath --- it only orders it.”}{--- Mammut}

Through the whole book ran one claim: the same C runs on all families, only the
registers differ. The *hardware abstraction layer* --- the Picky HAL --- makes this
claim true. As the crowning of the fifth part we open it up and see how it is built.
For *using* a HAL is easy; *understanding* it makes you a better firmware developer.

## The problem the HAL solves

We saw in Part V: a GPIO leg is everywhere named `TRISx`/`LATx`/`PORTx` --- but on the
PIC16 it is 8 bits wide, on the dsPIC 16 bits with single bits like `_TRISB0`, on the
PIC32 32 bits with helpers like `LATxSET`. Were you to write application code directly
against these registers, it would be chained to one family. The HAL lays a *uniform
façade* over it: on top, expressive, family-spanning functions and macros; below ---
behind `#if` switches --- the respective correct register access.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  layer/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
                minimum width=66mm, minimum height=10mm, align=center},
  app/.style={layer, fill=pickyAccent!14},
  hal/.style={layer, fill=codeBg},
  hw/.style={layer, fill=white}]
  \node[app] (app) {\textbf{your program} \;:\; \texttt{HAL\_PIN\_TOGGLE(B,0)}};
  \node[hal, below=of app] (hal) {\textbf{Picky HAL} \;:\; \texttt{\#if} switch per family};
  \node[hw, below=of hal, xshift=-22mm, minimum width=20mm] (a) {PIC16\\{\scriptsize LATB}};
  \node[hw, below=of hal, minimum width=20mm] (b) {dsPIC\\{\scriptsize LATB (16)}};
  \node[hw, below=of hal, xshift=22mm, minimum width=20mm] (c) {PIC32\\{\scriptsize LATB (32)}};
  \draw[-{Stealth[length=2mm]}, pickyGray] (app) -- (hal);
  \draw[-{Stealth[length=2mm]}, pickyGray] (hal) -- (a);
  \draw[-{Stealth[length=2mm]}, pickyGray] (hal) -- (b);
  \draw[-{Stealth[length=2mm]}, pickyGray] (hal) -- (c);
\end{tikzpicture}
\caption{The HAL as an intermediate layer: one façade on top, three register worlds below.}
\end{figure}

## The three family groups

The HAL groups the families into three groups, by word width --- exactly the ordering
from Chapter 5. In the central header file `hal.h` this happens with the preprocessor
(Chapter 17):

```c
#if   defined(PICKY_FAMILY_PIC32) || defined(PICKY_FAMILY_PIC32C)
  #define PICKY_32BIT 1
#elif defined(PICKY_FAMILY_PIC24) || defined(PICKY_FAMILY_DSPIC)
  #define PICKY_16BIT 1
#else
  #define PICKY_8BIT  1
#endif
```

Which `PICKY_FAMILY_*` applies, Picky prescribes at build time via `-D` (Chapter 6).
From it the HAL derives the group, and each peripheral source (`hal_uart.c`,
`hal_adc.c` \dots) has one branch per group. Thus *one* source file carries the code
for three worlds, and the preprocessor picks exactly one at build time --- the others
disappear before the compiler sees them.

## GPIO as a teaching piece

Most clearly you see the principle in GPIO. The HAL defines the toggling of a leg as a
macro that builds the port letter into the register name via *token concatenation*
(`##`):

```c
#define HAL_PIN_TOGGLE(p, b)  (HAL_WREG(p) ^= (1u << (b)))
```

The `HAL_WREG(p)` resolves depending on the family: on most PICs it is `LAT##p` (that
is, `LATB`, if `p` equals `B`), on very old Mid-Range chips without a latch register
`PORT##p`. The rest is the toggling maneuver from Chapter 12 --- an XOR with a mask.
What looks like wizardry (`HAL_PIN_TOGGLE(B, 0)` works everywhere) is in truth only
careful text work by the preprocessor plus an `#if` for the register width.

\begin{hinweis}[Why macros instead of functions?]
GPIO macros instead of functions are deliberate: a macro is resolved at compile time
to the bare register access --- on the PIC16, then, to a single
\texttt{BSF}/\texttt{BCF}/\texttt{BTG} instruction (Chapter 30), without the overhead
of a function call (stack, return, Chapter 14). For the most time-critical, most
frequent maneuvers the HAL therefore chooses macros. For larger operations (UART, ADC
\dots) it takes real functions, whose call overhead does not weigh against the work.
\end{hinweis}

## Loading only what the chip has

A fine detail: not every chip has every peripheral. A tiny PIC without an I²C module
should not even try to compile `hal_i2c.c`. Therefore Picky selects the HAL source
files to match the device --- the core always, and one module per peripheral that the
device possesses according to its description. Thus the build stays lean and does not
break on registers that do not exist on this chip at all.

\begin{werkstatt}[Exercise: Porting a HAL function in your head]
Suppose you are to add to the HAL a function \texttt{hal\_pin\_drive\_strong(p, b)}
that (where supported) sets a leg's output driver to high current. Consider:

\begin{enumerate}
  \item Where in the HAL does it belong --- macro or function, which file?
  \item How do you structure the family-dependent part?
  \item What do you do for a family that does not know the feature at all?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Placement.} Since the register is named completely differently per family
(and some have none at all), a \emph{function} with \texttt{\#if} branches is cleaner
than a macro --- say in \texttt{hal\_core.c} or a new \texttt{hal\_gpio.c}, declared in
\texttt{hal.h}.

\textbf{2. Structure.} The same build as the existing modules --- one branch per family
group:

\begin{verbatim}
void hal_pin_drive_strong(...) {
#if   defined(PICKY_32BIT)
    /* PIC32: set the matching drive-strength register */
#elif defined(PICKY_16BIT)
    /* dsPIC/PIC24: there it is named differently ... */
#else
    /* 8-bit: many do not know it -> see point 3 */
#endif
}
\end{verbatim}

\textbf{3. Not supported.} For a family without this feature you make the function a
deliberate \emph{nothing} --- exactly as the HAL does with \texttt{HAL\_PIN\_PULLUP} on
chips without internal pull-ups (\texttt{((void)0)}). Thus the application code stays
portable: it may call the function everywhere; where the feature is missing, nothing
simply happens, instead of the build breaking. This stance --- \emph{one uniform
interface, even if nothing happens beneath it now and then} --- is the secret of every
good HAL. It promises the user a reliable vocabulary and carries the differences of
the hardware out of sight.
\end{loesung}

With that the fifth part ends. We now know each family from the inside and understand
how the HAL joins them into a portable whole. The theory is complete --- time to apply
it. In the sixth part we build real projects: workshops in which everything learned
flows together. We begin with a classic that unites GPIO, timers, and clean
debouncing --- the LED chaser with a button.
