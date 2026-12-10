# 76 Motors and Control: Moving the World

\epigraph{“An output that merely switches is a switch. An output that controls is an engineer.”}{--- Mammut}

Firmware that only measures and displays stays an observer. The moment it *moves something* ---
turns a motor, sets a valve, guides a heater ---, it becomes an actor. Chapters 25 and 38
brushed against PWM and motors; here we go deeper into moving: the drivers that let a motor
turn at all, the kinds of motor, and --- the heart of it --- the *controller*, which does not
merely set but measures the result and follows up.

## The driver: why the pin does not turn the motor directly

A GPIO pin delivers a few milliamperes at 3.3\,V --- a motor wants amperes at perhaps 12\,V. In
between belongs a *driver*: a transistor or an *H-bridge* that translates the chip's weak
control signal into the motor's strong current. The H-bridge can also reverse the *direction*
by flipping the polarity of the voltage at the motor.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % H-bridge schematic
  \draw[pickyGray, line width=0.8pt] (0,0) rectangle (3,2.4);
  \node[draw=pickyAccent, circle, fill=pickyAccent!14, minimum size=9mm] (m) at (1.5,1.2) {M};
  \foreach \x/\y in {0/0,3/0,0/2.4,3/2.4} {
    \node[draw=pickyAccentD, fill=white, minimum size=4mm] at (\x,\y) {};
  }
  \node[pickyGray, font=\scriptsize] at (1.5,2.8) {+V top};
  \node[pickyGray, font=\scriptsize] at (1.5,-0.4) {ground bottom};
  \node[pickyGray, font=\scriptsize, right=5mm of m] {4 switches};
  \node[pickyAccentD, font=\scriptsize, align=left] at (6.3,1.2) {switch diagonally\\$\to$ direction of turn};
\end{tikzpicture}
\caption{The H-bridge: four switches around the motor. Close the one diagonal pair and it turns forward, the other and it turns backward.}
\end{figure}

\begin{hinweis}[Never both switches of one side at the same time]
The deadly trap of the H-bridge: switch on \emph{top and bottom of the same side} at the same
time and you connect \texttt{+V} directly to ground --- a short circuit that sends the drivers
up in smoke (\emph{shoot-through}). The firmware must \emph{safely} rule this out, often with a
short \emph{dead time} when switching over: first both off, wait briefly, then the other
diagonal on. Many motor PWM modules (in the dsPIC, for instance) generate this dead time in
hardware --- one reason why there are dedicated PWM units for motors.
\end{hinweis}

## The kinds of motor in brief

- **DC motor:** turns as long as voltage is applied; speed via PWM (Chapter 25), direction via
  the H-bridge. Simple, but “blind” without feedback.
- **Servo:** a small motor with built-in control that drives to a *position*, dictated by the
  *pulse width* of a PWM signal (typically a 1--2\,ms pulse every 20\,ms).
- **Stepper motor:** turns in fixed *steps* by energizing its coils in a fixed sequence. Allows
  precise positioning without a sensor, as long as you lose no steps.

## From setting to controlling: the control loop

To drive a motor simply with fixed PWM is *steering* (open loop): you dictate something and
hope. Load changes, friction, battery voltage --- everything distorts the result. *Controlling*
(closed loop) closes the loop: you *measure* the result (the speed, the position, the
temperature), compare it with the *setpoint*, and correct the manipulated variable until the
deviation vanishes.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=9mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=18mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt},
  sum/.style={draw=pickyAccentD, circle, line width=0.9pt, minimum size=6mm}]
  \node (soll) {Setpoint};
  \node[sum, right=8mm of soll] (s) {$-$};
  \node[b, right=9mm of s] (reg) {Controller\\{\scriptsize PID}};
  \node[b, right=9mm of reg] (mot) {Motor};
  \node (ist) [right=9mm of mot] {Actual};
  \draw[arr] (soll)--(s); \draw[arr] (s)-- node[above,pickyGray,font=\scriptsize]{error} (reg);
  \draw[arr] (reg)-- node[above,pickyGray,font=\scriptsize]{manipulated variable} (mot); \draw[arr] (mot)--(ist);
  \draw[arr] (mot.south) to[out=-90,in=-90] node[below,pickyGray,font=\scriptsize]{measurement (feedback)} (s.south);
\end{tikzpicture}
\caption{The control loop: the controller forms the manipulated variable from setpoint minus actual (the error); measuring the result closes the loop.}
\end{figure}

## The PID controller

The most widespread controller is the *PID controller* --- named after its three parts, which
together form the manipulated variable from the error:

- **P (proportional):** reacts to the *current* error --- the larger the deviation, the stronger
  the correction. Alone it often leaves a small residual error.
- **I (integral):** sums the error over *time* --- so the controller works away even small,
  stubborn residual errors, until the deviation is truly zero.
- **D (derivative):** reacts to the *change* of the error --- it damps, brakes overshoot when
  the actual value approaches the setpoint quickly.

```c
/* a plain PID step (fixed-point-capable) */
static int32_t integral = 0, fehler_alt = 0;

int32_t pid_schritt(int32_t soll, int32_t ist) {
    int32_t fehler = soll - ist;
    integral += fehler;                         /* I: accumulate the error  */
    int32_t ableitung = fehler - fehler_alt;    /* D: change                */
    fehler_alt = fehler;
    return (KP * fehler + KI * integral + KD * ableitung) >> SKAL;  /* weighted sum */
}
```

The three weights `KP`, `KI`, `KD` determine the behavior --- *setting* them (*tuning* them) is
the real art. Too much P oscillates, too much I wanders sluggishly, too much D makes it
jittery.

\begin{hinweis}[Integral windup --- the classic PID trap]
The most common PID trap: if the motor cannot follow the setpoint for a while (it is at the
stop, blocked, or the PWM is already at 100\,\%), the I part keeps summing ever on --- the
\texttt{integral} value runs away (\emph{windup}). When the blockage clears, the integral is
enormous and drives the motor far past the target until it laboriously winds back down. The
remedy: \emph{limit} the integral (\emph{clamping}) or stop summing while the manipulated
variable is at the stop. A PID without windup protection works in the lab and fails in the
field --- precisely when the load once grows too large.
\end{hinweis}

\begin{aufgabe}[Designing a temperature controller]
You control a heater to 60\,°C. With a pure P controller the temperature stops at 57\,°C and
never quite reaches 60. Which part is missing, and why? With P and I together it overshoots to
65\,°C before it settles --- which part tames that, and what do you do against windup when the
heater runs at full power for minutes while heating up?
\end{aufgabe}

\begin{loesung}
\textbf{The residual error} (57 instead of 60): the pure P controller lacks the \textbf{I
part}. P forms its manipulated variable \emph{proportional} to the error --- but to keep the
heater running at all, it needs a manipulated variable \emph{other than zero}, and with P there
is one only as long as an error remains. So a small permanent error settles in
(\emph{steady-state error}). The I part sums this remainder over time and keeps pushing the
manipulated variable up until the error is truly zero --- it fetches the last 3\,°C.
\textbf{The overshoot} (65 instead of 60): the \textbf{D part} tames that. It sees that the
temperature \emph{rises quickly} and brakes the manipulated variable already \emph{before} the
setpoint is reached --- so it does not coast past with momentum. \textbf{Against windup} during
the long heat-up: limit the integral (clamping) or freeze it while the heater is at the stop
(100\,\%) --- otherwise it sums up enormously during the minutes of full load and boils the
temperature far past 60 before it winds back down. With P (base force), I (residual error
gone), D (braking overshoot), and windup protection (for the stop), the controller is fit for
practice --- each part has its clear task.
\end{loesung}

With controllers the firmware guides the physical world --- motors, heaters, positions. Another
basic need of many devices is knowledge of *time*: not just delays, but date and time of day
over years. The real-time clock and time reckoning are the subject of the next chapter.
