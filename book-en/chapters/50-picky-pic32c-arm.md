# 50 The ARM World: PIC32C and Cortex-M

\epigraph{“A new core speaks a new language --- but the grammar of the craft remains.”}{--- Mammut}

The PIC32C bear the familiar PIC name, yet under the hood a foreign heart beats: an ARM
Cortex-M instead of the in-house PIC or MIPS core. Their registers come from the SAM
world, which Microchip inherited with the takeover of Atmel --- PORT groups instead of
`TRIS`, SERCOM blocks instead of fixed UART/SPI/I²C modules, a GCLK tree instead of simple
oscillator bits. That Picky's HAL draws this world too under its facade is its
masterpiece. In this chapter we open it.

## Why the PIC32C are different

A Cortex-M is a standard core that many manufacturers license. That brings tools and
knowledge from the whole ARM world --- and a peripheral landscape that has little in common
with the classic PICs. Three differences shape the HAL work:

- **PORT groups.** Legs are organized in groups (A, B, C, D), each with registers like
  `DIRSET`/`DIRCLR` (direction), `OUTSET`/`OUTCLR`/`OUTTGL` (level), and `PINCFG`
  (properties). Instead of setting a bit in `TRIS`, one *writes* into `DIRSET` --- writing a
  1 sets, zeros stay untouched. This spares the read-modify-write and is by nature atomic.
- **SERCOM.** A SERCOM is a multipurpose block that by configuration becomes USART, SPI, or
  I²C --- the same hardware, three faces. Which legs it uses is freely selectable (the *pad*
  assignment over `RXPO`/`TXPO`, `DOPO`/`DIPO`).
- **Clock tree (GCLK + MCLK).** Before a peripheral works, it must get two things: a
  peripheral clock over the Generic Clock Controller (`GCLK`, via `PCHCTRL`) and the
  enabling of its bus clock (`MCLK`, via `APBxMASK`). If one forgets either, the module
  stays silent --- one of the most common beginner's errors on Cortex-M.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=7mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
            fill=codeBg, minimum width=30mm, minimum height=8mm, align=center},
  s/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
            fill=pickyAccent!14, minimum width=30mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[b] (gclk) {GCLK \;:\; peripheral clock};
  \node[b, right=10mm of gclk] (mclk) {MCLK \;:\; bus clock enabled};
  \node[s, below=10mm of $(gclk)!0.5!(mclk)$] (ser) {SERCOM};
  \node[b, below=8mm of ser] (fn) {USART \,/\, SPI \,/\, I\textsuperscript{2}C};
  \draw[arr] (gclk) -- (ser);
  \draw[arr] (mclk) -- (ser);
  \draw[arr] (ser) -- node[right,pickyGray]{\scriptsize CTRLA.MODE} (fn);
\end{tikzpicture}
\caption{A SERCOM needs two clocks and becomes UART, SPI, or I²C via \texttt{CTRLA.MODE}.}
\end{figure}

## GPIO: from TRIS to DIRSET

The HAL hides this difference behind the same vocabulary. Internally, though, it chooses
its own branch for the PIC32C (`PICKY_ARM`), which accesses the PORT groups:

```c
#if defined(PICKY_ARM)
  #define HAL_GRP(p)         (PORT_REGS->GROUP[HAL_GRP_##p])
  #define HAL_PIN_OUTPUT(p,b) (HAL_GRP(p).PORT_DIRSET = (1u << (b)))
  #define HAL_PIN_INPUT(p,b)  (HAL_GRP(p).PORT_DIRCLR = (1u << (b)))
  #define HAL_PIN_TOGGLE(p,b) (HAL_GRP(p).PORT_OUTTGL = (1u << (b)))
#else
  /* classic: TRIS/LAT as in Part V */
#endif
```

For your program `HAL_PIN_TOGGLE(A, 4)` stays the same as ever. Beneath it this becomes a
write access to `OUTTGL` of group A --- an example of how a good abstraction makes two
completely different register worlds into one vocabulary.

## The SERCOM as UART

At the SERCOM one sees the way of thinking most clearly. To operate it as a UART, the HAL
does, in order:

1. **Enable the clock** --- activate the SERCOM in the `MCLK` bus-mask register and assign
   it a generator via `GCLK->PCHCTRL`.
2. **Connect the legs** --- set the pad assignment (`RXPO`/`TXPO`) and route the legs onto
   the SERCOM function via the pinmux.
3. **Choose the mode** --- set in `CTRLA` the mode "USART with internal clock source," plus
   data order and sampling.
4. **Compute the baud rate** --- the SERCOM uses a 16-times oversampled value:
   $\mathrm{BAUD} = 65536 \cdot (1 - 16 \cdot \mathrm{baud} / F_{\mathrm{CPU}})$.
5. **Enable** --- `CTRLB` with transmit and receive enable, then `ENABLE` --- and each time
   wait on `SYNCBUSY`, because the SERCOM takes over some registers only after a clock
   synchronization.

Which SERCOM and which legs they are comes from the configurator's `picky_board.h`
(Chapter 48). The HAL assembles the register name via token concatenation ---
`SERCOM3_REGS`, the matching MCLK mask, the GCLK identifier --- and so works with the module
you have drawn.

\begin{hinweis}[SYNCBUSY: patience with the clock]
Many Cortex-M peripherals run in their own clock domain. If one writes a register, the
takeover needs a few clocks, and a \texttt{SYNCBUSY} bit indicates that it is still
running. Whoever does not wait for it and writes on at once overwrites the half-taken-over
value --- a treacherous, sporadic error. Picky's HAL waits at the right spots; if you ever
write your own register code, think of it.
\end{hinweis}

## Time, ADC, Timer, PWM on ARM

The same translation work the HAL performs for the remaining modules:

- **Delays** run over the `SysTick` --- a 24-bit counter that every Cortex-M possesses.
  `hal_delay_ms` loads it and waits until it has run down, instead of spinning a counted
  empty loop as on the PIC.
- **ADC** uses the SAM ADC: clock over MCLK/GCLK, 12-bit resolution, reference and
  prescaler set, channel chosen, conversion started, waited on `RESRDY`, result read ---
  behind the same `hal_adc_read(kanal)` as everywhere.
- **Timer** runs over a `TC` block in compare mode (MFRQ), prescaler and compare value
  determine the period.
- **PWM** uses the same `TC` in MPWM mode: one compare value for the period, one for the
  duty cycle, the output to a selectable leg (`WO`).
- **Interrupts** switch over the Cortex-M standard commands `__enable_irq()` /
  `__disable_irq()`.

The message is always the same: on top the unchanged HAL vocabulary, beneath the
ARM-specific way. Whoever has understood Chapters 19--27 knows the *what*; this branch
delivers the ARM *how*.

## Building for PIC32C: the nested DFP

One peculiarity in compiling deserves mention, because it otherwise costs hours. XC32
needs for the PIC32C a Device Family Pack --- as for all PIC32. For the PIC32C, however, it
is *nested* down to the exact subvariant. Instead of a plain package name, the compiler
demands a path of the kind

```text
-mdfp=<package>/<version>/<subvariant>
```

that is, say the JH series in a certain version down to the concrete part. Picky finds this
nested DFP automatically and sets the switch for you --- you need not search the path
together by hand. To *know* that it exists helps only when a message ever says "target not
recognized": then the DFP assignment is wrong, and a glance at the toolchain status
(Chapter 7) shows what Picky has found.

\begin{hinweis}[PIC32C is not PIC32MX]
Do not confuse the two: the classic \texttt{PIC32MX}/\texttt{MZ} bears a \emph{MIPS} core,
the \texttt{PIC32C} an \emph{ARM Cortex-M}. The HAL carries both under
\texttt{PICKY\_32BIT}, but separates them via \texttt{PICKY\_ARM}: only the PIC32C takes
the ARM branch, the MIPS-PIC32 stays with its own way (say the MIPS cycle counter for
delays). A register access intended for MIPS on an ARM --- or the other way around --- is a
classic, well-hidden error.
\end{hinweis}

\begin{werkstatt}[Make the LED blink on a Cortex-M]
Close the circle to the Prologue --- but on ARM:

\begin{enumerate}
  \item Set up a project for a \texttt{PIC32CM} (XC32 is chosen).
  \item Write the familiar blink: \texttt{HAL\_PIN\_OUTPUT}, in the loop
        \texttt{HAL\_PIN\_TOGGLE} and \texttt{hal\_delay\_ms(500)}.
  \item Build. Picky sets \texttt{-DPICKY\_FAMILY\_PIC32C} and the nested DFP.
  \item Consider: which registers does \texttt{HAL\_PIN\_TOGGLE} now set --- and why did
        \texttt{hal\_delay\_ms} have to move to the SysTick for it?
\end{enumerate}

When the same four lines that made a PIC16 blink in the Prologue now make a Cortex-M blink,
you have seen the promise of the portable HAL with your own eyes.
\end{werkstatt}

With that we have spanned the arc from the first blink in the Prologue to ARM firmware,
generated from the same source text. Picky is no box that hides the machine; it is an
orderly workbench that leaves it visible. One tool of this workbench we have so far only
touched upon, and it deserves a chapter of its own, for it is the most powerful of all when
a program behaves puzzlingly: the built-in simulator and debugger. With it we close the
eighth part.
