# 49 Switching the Processor

\epigraph{“The best code is the one you need not write again when the hardware changes.”}{--- Mammut}

Here everything comes together that this book has claimed about portability. A project
written against the Picky HAL should keep running on a different controller --- ideally,
without your touching the application code. From the tiny PIC16 to the fat PIC32, yes even
over into the ARM world of the PIC32C. In this chapter we see how this switch proceeds,
what Picky does in the process, and where the limits lie.

## The promise and its foundation

The foundation we know from Chapter 34: the application code addresses only the HAL ---
`hal_uart_init`, `HAL_PIN_TOGGLE`, `hal_adc_read`. Which registers stir beneath it the
preprocessor decides based on a single switch that Picky sets when building:
`-DPICKY_FAMILY_PIC16`, `...PIC18`, `...PIC24`, `...DSPIC`, `...PIC32`, or `...PIC32C`.

If one switches the target MCU, Picky switches this switch. The same `main.c`, the same
HAL sources --- but a different branch of each `#if` fork becomes active, and at the next
build code arises for the new chip. That is the whole magic: not magic at runtime, but a
decision at compile time.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=8mm,
  src/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
              fill=pickyAccent!14, minimum width=30mm, minimum height=9mm, align=center},
  t/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
              fill=codeBg, minimum width=24mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[src] (src) {the same \texttt{main.c} + HAL};
  \node[t, below left=12mm and 6mm of src] (a) {PIC16\\{\scriptsize -D..\_PIC16}};
  \node[t, below=12mm of src] (b) {PIC32\\{\scriptsize -D..\_PIC32}};
  \node[t, below right=12mm and 6mm of src] (c) {PIC32C\\{\scriptsize -D..\_PIC32C}};
  \draw[arr] (src) -- (a);
  \draw[arr] (src) -- (b);
  \draw[arr] (src) -- (c);
\end{tikzpicture}
\caption{One source text, three targets --- the family switch when building decides.}
\end{figure}

## The switch in practice

Concretely, a processor switch with Picky proceeds like this. You invoke *Choose compiler
& target MCU* again and determine the new chip. Picky recognizes that the device has
changed and does several things in the background:

1. It writes the new MCU and the fitting compiler into `.picky/`.
2. It switches, if needed, the flash tool --- for PIC24/dsPIC/PIC32/PIC32C to `ipecmd`.
3. It creates missing project files (`main.c`, HAL) for the new target, if they are not
   there yet.
4. **It empties the build folder.** In it lay the object files of the old family ---
   compiled for a different architecture, with different registers. If they stayed, the
   linker could mix the old and new world. Picky clears them away, so that the first build
   after the switch arises cleanly from the ground up.
5. It switches an open configurator to the new device.

After that you press *Build* --- and the same program runs on the new processor.

\begin{hinweis}[Why the build folder must be emptied]
A \texttt{.o} file carries the machine code of a \emph{particular} architecture. A
\texttt{hal\_uart.o} compiled for the PIC16 is worthless on a PIC32 --- worse, it can
confuse the linker with contradictory symbols. That is why emptying the build folder on a
family switch is no luxury, but a necessity. Whoever switches between targets by hand
should do the same: first clean up, then build anew.
\end{hinweis}

## What stays portable --- and what does not

As beautiful as the promise is, it has limits, and an honest book names them.

**Portable stays** everything that runs over the HAL interface: GPIO, delays, UART, SPI,
I²C, ADC, timer, PWM, global interrupts. Write your application consistently against these
functions, and it survives the switch almost unchanged.

**Not readily portable** is a threefold thing:

- **Numbers instead of names.** An ADC channel `3` sits on different chips on different
  legs. The HAL takes the channel number, but *which leg* that is depends on the package.
  After the switch the same channel can physically lie elsewhere.
- **Resource limits.** A program that fills the memory of a PIC32 does not fit into a
  PIC16. Portability of the source text does not mean portability of the footprint.
- **Fuses and clock.** Config bits and clock sources are family-specific. The configurator
  helps, but a switch demands rethinking the clock --- an internal 8 MHz oscillator of the
  PIC16 has no exact counterpart on a PIC32C.

\begin{hinweis}[Direct register access is the snare]
Every line of application code that touches a register directly --- \texttt{LATB}, a
SERCOM, a PLL register ---, is a chain to exactly one family. That is sometimes necessary
and entirely legitimate. But then know that \emph{this} spot makes work on a switch. The
discipline to mark and bundle such spots is the difference between "runs immediately after
the switch" and "one hunts an afternoon."
\end{hinweis}

## A journey from the PIC16 to the PIC32C

Let us make the journey in our heads. A data logger (Chapter 41) runs on a PIC16: it reads
a sensor over I²C, stores values in the EEPROM, and reports them over UART. The code
addresses only the HAL.

Now it should move to a PIC32C --- more memory, faster core, native 32-bit arithmetic. You
choose the new chip. Picky switches to XC32 and `ipecmd`, empties the build folder, sets
`-DPICKY_FAMILY_PIC32C`. When building, each HAL source chooses its ARM branch: `TRISB`/`LATB`
becomes the PORT group access, the classic I²C machine becomes a SERCOM in I²C mode, the
timing loop becomes a SysTick counter (all in Chapter 50). Your `main.c` stays word for
word the same.

What you rethink: the legs (now over the configurator as `PAxx/function`), the clock (ARM
PLL instead of PIC oscillator), and the fuses of the new part. The *logic* of the logger
--- read, buffer, send --- you do not touch. That is the gain.

\begin{werkstatt}[One program, two processors]
Take a small HAL program you understand (the serial console from Chapter 36 suits well),
and let it run on two families:

\begin{enumerate}
  \item Build and check in the simulator for an 8-bit PIC (SDCC/XC8).
  \item Change \emph{Choose compiler \& MCU} to a PIC24 or PIC32.
  \item Observe: Picky empties the build folder and switches the compiler.
  \item Build again --- \emph{without} changing \texttt{main.c}. Does it compile?
  \item If something snags: is it really the logic, or only clock/legs/fuses?
\end{enumerate}

Keep a record of what you had to touch. Almost always it is the peripheral assignment,
never the program logic --- and that is exactly the lesson of this chapter.
\end{werkstatt}

The switch succeeds because the HAL unites the families under one interface. Furthest
removed from the classic PICs lies the ARM world of the PIC32C --- and precisely that it
too fits under the same facade is the strictest test of the promise. To it we devote the
last chapter of this part.
