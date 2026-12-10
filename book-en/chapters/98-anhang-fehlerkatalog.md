# Appendix K: Catalog of Common Firmware Errors

This appendix gathers the errors that hit every firmware developer at some point --- ordered by
*symptom*, for that is how one meets them in reality: something does not do what it should, and one searches
for the cause. For each symptom stand the most probable causes and the first check step. As
a whole this catalog is the quintessence of the chapter on debugging (Chapter 46).

## “The device does nothing at all.”

- **Configuration bits wrong**, above all the *oscillator* (Chapter 46, Appendix B). If the chip runs
  with a different clock than intended, nothing is right. *First step:* check the fuses, measure at the clock pin
  whether any clock is present at all.
- **Watchdog accidentally on** and not reset → the device restarts endlessly
  (Chapter 28). *First step:* check the watchdog in the fuses; does it look like a continuous reset?
- **Reset pin floating** (no pull-up on nMCLR) → random resets (Chapter 86). *First step:*
  measure the voltage at the reset pin.
- **No/wrong supply, missing decoupling capacitor** (Chapter 86). *First step:* measure VCC at the
  chip pin, not at the power supply.

## “The times are not right (too fast/too slow).”

- **Wrong `F_CPU` value** or PLL not switched on → every \texttt{delay} and baud-rate
  calculation is off (Chapters 20, 69). *First step:* measure the actual clock frequency
  (e.g. output a square-wave signal and measure it on the oscilloscope) and compare with \texttt{F\_CPU}.
- **Prescaler/reload value of the timer wrongly computed** (Chapter 21). *First step:* make the
  tick period visible with a pin toggle and measure it.

## “The serial connection delivers garbage.”

- **Baud rate or frame format different** on the two sides (Chapter 56). *First step:*
  compare both baud rates and the 8N1 format; compute the baud-rate error from an odd clock.
- **TX/RX not crossed** or no common ground (Appendix J). *First step:* check the wiring
  against the cheat sheet.

## “An interrupt behaves strangely / values jump.”

- **`volatile` forgotten** on a variable that is used by the ISR and the main program
  (Chapters 17, 65) → the optimizer “remembers” an old value. *First step:* check all variables shared between
  the ISR and \texttt{main} for \texttt{volatile}.
- **Non-atomic access** to a multi-byte variable that the ISR changes (Chapter 22) → the
  main part reads half old, half new bytes. *First step:* on reading, briefly disable the interrupts
  or use a snapshot mechanism.
- **Interrupt flag not cleared in the ISR** → the ISR fires again at once. *First step:*
  check the clearing of the flag at the ISR end.

## “It works until it runs longer (crash after hours).”

- **Counter overflow** (a \texttt{uint8\_t}/\texttt{uint16\_t} that is too small) or
  timestamp overflow (Chapters 11, 77). *First step:* reckon the range limits against the run time.
- **Stack overflow** through too deep nesting or large local buffers (Chapter 72). *First
  step:* check RAM usage and maximum call depth; make large buffers \texttt{static}.
- **Buffer index overflows** (ring buffer without clean masking, Chapter 52). *First step:*
  check the index arithmetic and the buffer size (power of two?).

## “It works on my device, but not on all.”

- **Part-to-part scatter**, not calibrated (Chapter 87). *First step:* compare several specimens;
  calibrate on the line instead of correcting wholesale.
- **Reliance on undefined behavior** (uninitialized variable, signed overflow), which one
  specimen/compiler happens to make “right” (Chapters 11, 66). *First step:* build with warnings at the
  highest level and a static checker (Chapter 44).

## “After the optimization it runs differently.”

- **Missing `volatile`** on hardware registers or wait flags (Chapter 65). *First step:*
  check wait loops on flags.
- **Timing assumptions in “empty” wait loops** that the optimizer throws away (Chapter 65).
  *First step:* use real timers instead of counting loops.

\begin{hinweis}[The order of the suspects]
When a freshly flashed device does nothing, check \emph{in this order}: (1) supply and
ground, (2) oscillator fuses, (3) watchdog, (4) reset pin. These four explain the great majority of the
“does nothing at all” cases (Chapter 46). Only when they are ruled out is a look into the
actual program code worthwhile. This discipline --- from the simple and common to the complex and rare
--- is the whole secret of efficient debugging.
\end{hinweis}

This catalog is the quintessence of debugging: every error that comes has already met
someone before and has a cause that one can find --- from the simple and common to the
complex and rare. The last appendix places beside it the linguistic pitfalls of C itself,
for they too are recurring causes that one must know.
