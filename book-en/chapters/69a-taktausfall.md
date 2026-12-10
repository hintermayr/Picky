# 69a When the clock fails: start-up and the Fail-Safe Clock Monitor

\epigraph{“The clock is the heartbeat. A heart that starts up hesitantly or stops is no detail --- it is the end.”}{--- Mammut}

The clock tree of the previous chapter took something tacit for granted: that the
clock is *there* --- clean, immediate and forever. In reality neither is true. A
crystal needs time to start oscillating, sometimes many milliseconds, and it can
*fail* --- through a hairline crack, a cold solder joint, a torn-off trace. If the
clock fails, the CPU freezes mid-instruction: no crash, no message, simply standstill.
In a toy that is annoying, in a motor controller dangerous. Modern PICs offer two
mechanisms against it, and both are worth understanding.

## Start-up: run first, switch over later

An external crystal is accurate but starts oscillating *sluggishly*. Were the chip to
wait for it, it would be lame at power-on at first. The answer is called **Two-Speed
Start-up**: the chip starts at once on its fast internal RC oscillator (INTOSC) and
already executes code while the crystal spins up in the background. Once it is stable,
the hardware (or the code) switches over seamlessly.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[->, pickyGray, thick] (0,0) -- (10.5,0) node[right]{$t$};
  % phase 1: INTOSC
  \draw[pickyAccentD, very thick] (0,0.9) -- (3.2,0.9);
  \node[above, font=\scriptsize] at (1.6,0.9) {running on INTOSC};
  % crystal ramp
  \draw[pickyGray, dashed] (0,0.3) .. controls (2,0.3) and (2.8,1.4) .. (3.2,1.4);
  \node[below, font=\scriptsize, pickyGray] at (1.6,0.25) {crystal starts up};
  % switch
  \draw[pickyGray, thin] (3.2,0) -- (3.2,1.6);
  \node[above, align=center, font=\scriptsize] at (5.3,0.9) {switch over once stable};
  \draw[pickyAccentD, very thick] (3.2,1.4) -- (7.2,1.4);
  \node[above, font=\scriptsize] at (5.6,1.4) {running on crystal};
  % failure
  \draw[red!70!black, thick] (7.2,1.4) -- (7.7,1.4);
  \draw[red!70!black, thick, decorate, decoration={zigzag, segment length=3pt, amplitude=2pt}] (7.7,1.4) -- (8.3,1.4);
  \node[above, font=\scriptsize, red!70!black] at (7.9,1.5) {failure};
  \draw[->, pickyAccentD, very thick] (8.3,1.4) -- (8.4,0.9) -- (10.2,0.9);
  \node[above, align=center, font=\scriptsize] at (9.3,0.9) {FSCM falls back\\ onto INTOSC};
\end{tikzpicture}
\caption{Above, the clock over time: start on the internal oscillator, switch over to the stable crystal, and --- at its failure --- the automatic fallback through the Fail-Safe Clock Monitor.}
\end{figure}

## Fail-Safe Clock Monitor: the watchman in operation

The **Fail-Safe Clock Monitor** (FSCM) watches over the external clock *during
running operation*. If it stays off, the hardware switches back on its own to the
internal oscillator --- the chip runs on, if less accurately --- and triggers a
*clock-fail interrupt*. This interrupt is the firmware's chance to go into a safe
state before something worse happens:

```c
/* FSCM is switched on via a config bit (e.g. FCMEN). */

void __interrupt() isr(void) {
    if (PIR2bits.OSCFIF) {          /* oscillator failure detected */
        motor_sofort_aus();         /* FIRST into the safe state       */
        fehler_merken(FEHLER_TAKT); /* record the cause for later      */
        PIR2bits.OSCFIF = 0;        /* acknowledge the flag            */
        /* Now runs on INTOSC -- timing is inaccurate,                 */
        /* so no more time-critical control, only make safe.           */
    }
    /* ... other interrupt sources ... */
}
```

Decisive is the order: **first** the actuators into the safe state (motor off,
heater off, valve closed), **then** record the cause. For from the failure on,
everything runs on the inaccurate internal oscillator --- every time base, every PWM
frequency, every baud rate is no longer right. Only rescue now, no more control.

\begin{hinweis}[Three building blocks, not one]
The FSCM is an insurance, not a guarantee. It detects a \emph{completely} failed
clock reliably, but not every partial disturbance (a crystal oscillating on the wrong
overtone, say). Robust firmware therefore rests on \emph{three} building blocks:
\textbf{(1)} Two-Speed Start-up against the sluggish start, \textbf{(2)} the FSCM
against failure in operation, \textbf{(3)} the watchdog (Chapter 28) as the last
resort --- it strikes even when a disturbance bypasses the FSCM and the firmware hangs
anyway. All three are partly armed via \emph{config bits} (Appendix B), not just by
code --- a forgotten \texttt{FCMEN} bit leaves the watchman mute.
\end{hinweis}

\begin{aufgabe}[The cracked crystal]
A motor controller generates its PWM from a 20-MHz crystal. In continuous operation
the crystal gets a hairline crack through vibration and fails. \textbf{(a)} What
happens with no precaution whatsoever? \textbf{(b)} What does an active FSCM change
--- and why may the PWM control \emph{not} simply keep running afterwards?
\textbf{(c)} Why is the watchdog still sensible despite the FSCM?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Without a precaution the CPU stops as soon as the clock is gone ---
mid-instruction. The PWM hardware then keeps its last state: depending on the moment,
a switching output can stick \emph{permanently on}, so the motor runs on at full duty
cycle or a half-bridge burns through. No one switches off anymore, because the
processor is dead. \textbf{(b)} With an active FSCM the chip falls back automatically
onto the internal oscillator and runs on; the clock-fail interrupt gives the firmware
the chance to \emph{actively} switch off the output stage. The control may not keep
running afterwards, because the time base is now the inaccurate internal RC
oscillator: the PWM frequency and all dead times are no longer right, and a motor
control with the wrong time base is worse than none. Right is to go into a defined
safe state (output stage off, report fault) and wait for intervention/restart.
\textbf{(c)} The FSCM detects the \emph{complete} failure; but there are disturbances
it does not catch cleanly (e.g.\ a crystal oscillating sporadically on an overtone, or
a hung interrupt after the fallback). The watchdog is the last resort independent of
the clock topic: if the main loop no longer runs cleanly through, it resets the chip
--- no matter why. \textbf{The lesson:} safety arises from \emph{layered} precautions,
not from a single mechanism.
\end{loesung}

A device that starts oscillating reliably and arms itself against a dying clock
stands on firm ground. Now it should also be able to *renew* itself --- take up new
firmware, in the field, without a programmer. How a bootloader makes that possible and
what one must watch out for, the next chapter shows.
