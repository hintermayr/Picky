# 89f Project 2: A Regulated Motor Control with CAN

\epigraph{“A control loop forgives no carelessness with timing: it reckons with time itself.”}{--- Mammut}

The second project puts *real time* at the centre. A direct-current motor is to be regulated to a
given speed, the setpoint comes over a CAN bus from a higher-level
controller, and the actual speed is delivered by a rotary encoder. Here it matters that the controller reckons
*punctually* and the hardware stays *safe* --- a motor is powerful enough to do damage.

## Step 1: Requirements

- Regulates the speed of a DC motor to a setpoint (0--3000\,rpm).
- Receives the setpoint over CAN (Chapter 60), sends the actual speed back periodically.
- The controller reckons with a *fixed*, precise tick (e.g.\ every 10\,ms).
- Goes into a *safe state* on faults (CAN loss, overcurrent, encoder defective): motor off.

The last line is the most important --- it turns a toy into a device you can be responsible for.

## Step 2: The architecture

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=7mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=19mm, minimum height=9mm, fill=codeBg]
  \node[bx] (can) {CAN\\setpoint};
  \node[bx, right=10mm of can] (pid) {PID controller\\(every 10\,ms)};
  \node[bx, right=10mm of pid] (pwm) {PWM →\\H-bridge};
  \node[bx, below=8mm of pwm] (motor) {motor};
  \node[bx, below=8mm of pid] (geber) {rotary encoder\\(actual)};
  \draw[->, pickyGray] (can) -- node[above, font=\scriptsize]{set} (pid);
  \draw[->, pickyGray] (pid) -- node[above, font=\scriptsize]{ctrl} (pwm);
  \draw[->, pickyGray] (pwm) -- (motor);
  \draw[->, pickyGray] (motor) -- node[right, font=\scriptsize]{turns} (geber);
  \draw[->, pickyAccentD] (geber) -- node[below, font=\scriptsize]{actual} (pid);
\end{tikzpicture}
\caption{The closed control loop: setpoint from CAN, actual value from the encoder, the PID controller drives the motor via PWM and H-bridge.}
\end{figure}

The core is a *closed control loop* (Chapter 76): the PID controller compares the set and
actual speed and drives the motor via a PWM signal (Chapter 25) and an H-bridge. The
actual speed is counted by a rotary encoder (Chapter 78) over time.

## Step 3: The timing --- the controller belongs in the timer interrupt

A PID controller reckons with time: the I term sums over $dt$, the D term differentiates with respect to $dt$
(Chapter 76). If $dt$ is not right --- because the controller runs sometimes after 8, sometimes after 15\,ms ---, the
regulation becomes restless or unstable. That is why it reckons *not* in the main loop, but in a
*timer interrupt* with a fixed 10-ms tick:

```c
/* Timer ISR, exactly every 10 ms (dt = 0.01 s, constant) */
void __interrupt() regler_tick(void) {
    if (timer_flag()) {
        uint16_t ist = geber_drehzahl();      /* measure actual speed */
        int16_t stell = pid_rechne(soll, ist);/* one PID step, fixed dt */
        pwm_setze(begrenze(stell));            /* manipulated value to the H-bridge */
        timer_flag_loeschen();
    }
}
```

Because the timer triggers the interrupt *with hardware precision*, $dt$ is exactly constant --- the foundation of every
good regulation. The main loop stays free for the slow things: process CAN messages, send
status, monitor faults.

\begin{hinweis}[The safe state is not negotiable]
“Motor off on fault” sounds self-evident, but it demands care: what if the CAN bus
falls silent (cable off)? Then the motor must \emph{not} keep running forever with the last setpoint.
Solution: a \emph{dead-man timer} --- if no valid CAN setpoint arrives for longer than, say,
200\,ms, the firmware shuts the motor off. Likewise with an implausible encoder speed or
overcurrent. The safe state is monitored and driven \emph{actively}, not hoped for. That is
the difference between a device and a risk (Chapters 43, 89d).
\end{hinweis}

## Step 4: Testing at the limit case

Controller tests live off the limit cases: step response (setpoint jumps from 0 to 2000 --- how quickly
and with how much overshoot does the motor follow?), load shock (brake the motor --- does the controller catch
the speed again?), and the fault cases (pull the CAN cable --- does the motor go off within 200\,ms?).
Only when the *safe states* grip reliably is the device one you can be responsible for.

\begin{aufgabe}[The controller oscillates]
After a setpoint jump the speed swings vigorously over and under the setpoint before it
settles --- sometimes not at all. In addition it stands out: the controller reckons sometimes every 10, sometimes every 14\,ms,
because it does after all run in the main loop behind the CAN reception. What are the two problems and their
remedy?
\end{aufgabe}

\begin{loesung}
\textbf{Problem 1 (cause of the oscillation, part A): fluctuating $dt$.} Because the controller runs in the
main loop behind the CAN reception, its time step is not constant --- sometimes 10, sometimes
14\,ms. But the PID reckons the I and D terms \emph{with} $dt$; if it fluctuates, the
controller contributions fluctuate, and the regulation becomes restless to unstable. \emph{Remedy:} move the controller step into
a \textbf{timer interrupt} with a fixed tick (as above), so that $dt$ is constant with hardware
precision. The CAN reception stays in the main loop and may no longer
delay the control tick. \textbf{Problem 2 (part B of the oscillation): controller tuning.} Even with constant $dt$,
vigorous overshoot points to \emph{too much P} and/or \emph{too little D} (Chapter 76):
the P term overcorrects, the missing D term does not brake before the target. \emph{Remedy:} tune
by the method from Chapter 76 --- first raise P until it just oscillates, then with D
damp the oscillation, lastly I against the residual error. \textbf{Order:} \emph{first} establish the fixed
$dt$ (otherwise any tuning is right only by chance), \emph{then} tune. The lesson:
a control loop is only as good as its tick --- irregular timing undoes the best tuning.
\end{loesung}

After memory and real time, the third project devotes itself to power: a sensor node that transmits by radio
for years from a coin cell.
