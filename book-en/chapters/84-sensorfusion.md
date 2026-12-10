# 84 Sensor Fusion: One Truth from Many Measurements

\epigraph{“One witness errs, two contradict each other, many yield a picture. So too with sensors.”}{--- Mammut}

Some quantities no single sensor can deliver reliably. The tilt of a device in space, its
motion, its heading --- every sensor available for it has a weakness that another makes up for.
*Sensor fusion* merges several measurements into a statement that is better than any single one.
That sounds like higher mathematics --- and can be --- but the most important methods are well
within reach on a microcontroller. This chapter shows the principle on the classic example of
attitude determination.

## The problem: every sensor has its weakness

Take the tilt of a device. Two sensors can contribute:

- An **accelerometer** measures Earth's gravity and thereby “feels” where down is ---
  *long-term* accurate, but it is briefly falsified by every motion (every additional
  acceleration) and it is noisy.
- A **rate sensor** (*gyroscope*) measures how fast the device *turns* --- *short-term* precise
  and quiet, but its value must be integrated, and in doing so a tiny measurement error sums up
  into a steadily growing *drift*.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(6,0) node[right]{time};
  \draw[pickyGray,->] (0,-1.2)--(0,1.4) node[above]{angle error};
  % Accel: noisy around 0
  \draw[pickyAccent, line width=0.6pt]
    (0,0.1)--(0.5,0.5)--(1,-0.2)--(1.5,0.4)--(2,-0.3)--(2.5,0.3)--(3,-0.1)--(3.5,0.4)--(4,-0.2)--(4.5,0.3)--(5,0.0)--(5.5,0.2);
  \node[pickyAccent, font=\scriptsize] at (4.6,0.7) {Accel: noisy};
  % Gyro: drifts away
  \draw[pickyAccentD, line width=1pt] (0,0)--(5.5,1.1);
  \node[pickyAccentD, font=\scriptsize] at (4.3,1.25) {Gyro: drifts};
  % Fusion: near 0
  \draw[pickyGray, line width=1pt, dashed] (0,0)--(5.5,0.05);
  \node[pickyGray, font=\scriptsize] at (3,-0.4) {Fusion: quiet \emph{and} stable};
\end{tikzpicture}
\caption{The accelerometer is noisy around the true value, the gyroscope slowly drifts away. The fusion unites their strengths.}
\end{figure}

Each alone is no good: the accelerometer is long-term correct but short-term restless; the
gyroscope is short-term quiet but long-term wrong. The fusion takes from each what is good.

## The complementary filter: simple and effective

The simplest fusion method is the *complementary filter*. The idea in one sentence: take the
gyroscope for the *fast* changes (high-pass) and the accelerometer for the *slow* correction
(low-pass), and mix the two in a fixed ratio.

```c
/* complementary filter for the tilt angle, dt = time step in seconds */
static float winkel = 0.0f;   /* on chips with an FPU; else fixed-point (Ch. 53) */

float fusion_schritt(float gyro_rate, float accel_winkel, float dt) {
    /* 98% gyro integration + 2% accel correction */
    winkel = 0.98f * (winkel + gyro_rate * dt) + 0.02f * accel_winkel;
    return winkel;
}
```

Read the one line: `winkel + gyro_rate * dt` continues the gyro rotation (fast, quiet); the
factor `0.98` lets this part dominate. The `0.02 * accel_winkel` pulls the result *slowly*
toward the accelerometer angle and *thereby corrects the drift* of the gyroscope. So you get an
angle that is *quiet* (from the gyro) and *does not drift away* (from the accel) --- the
strengths of both, without their weaknesses.

\begin{hinweis}[The mixing constant is a time constant]
The ratio 98:2 is not arbitrary but determines \emph{how fast} the accel correction catches up
with the gyro drift. More accel share (say 95:5) corrects the drift faster but lets more of the
accel noise and of motion disturbances through; more gyro share (99:1) is quieter but drifts
longer. You choose the mix by the application: a quietly standing device may have more gyro
share, a heavily moving one needs more accel correction. Setting this one constant is the whole
art of the complementary filter.
\end{hinweis}

## When it must be more accurate: the Kalman filter

The complementary filter is the 80-percent solution. Where it comes down to the last bit ---
drones, navigation ---, you take the *Kalman filter*. At its core it does the same (prediction
from the fast sensor, correction from the slow one), but it weights both *optimally* and
*dynamically* according to their estimated uncertainties, instead of with a fixed constant. The
price is considerably more computational effort (matrix arithmetic) and complexity.

\begin{hinweis}[First the complementary filter, then maybe Kalman]
For the vast majority of microcontroller applications the complementary filter suffices entirely
--- it is cheap, understandable, and robust. The Kalman filter is more powerful, but also harder
to parameterize correctly (setting its noise assumptions wrong makes it \emph{worse} than the
simple filter) and more expensive to compute. Begin with the complementary filter; reach for the
Kalman only when you can \emph{prove} that the simple one does not suffice. The simplest solution
that fulfills the task wins --- here, too.
\end{hinweis}

\begin{aufgabe}[Rescuing a drifting attitude]
A device determines its tilt angle solely from the gyroscope, by integrating the rate of turn.
After a minute of standstill it shows 5\,° of tilt, although it lies flat. What has happened, why
does an accelerometer help, and why may you \emph{not} simply take the accelerometer
\emph{alone}?
\end{aufgabe}

\begin{loesung}
\textbf{What happens:} The gyroscope measures the rate of turn with a tiny, constant error (a
\emph{bias}). The integration sums this error over time --- after a minute it has become 5\,° of
\emph{drift}, although nothing has moved. That is the fundamental weakness of any integrated
signal: the error grows without bound. \textbf{Why the accelerometer helps:} It measures the
direction of gravity \emph{absolutely} --- it “knows” long-term where down is and does not
drift. Mix it in (complementary filter) slowly and it pulls the integrated gyro angle back to
the truth again and again and holds the drift at zero. \textbf{Why not the accel alone:} The
accelerometer measures \emph{every} acceleration, not only gravity --- as soon as the device
moves, the motion acceleration falsifies the angle, and it is noisy anyway. Taken alone it would
be unusable at every jolt. That is why \emph{both}: the gyro delivers the quiet, fast changes,
the accel the slow, drift-free correction. It is exactly this complementarity --- the one good
where the other is weak --- that is the reason fusion is more than the sum of its parts.
\end{loesung}

Sensor fusion turns several imperfect measurements into a reliable statement. All this data ---
measured values, calibrations, attitudes --- often wants to be stored permanently. Which memory
technologies a microcontroller has for that and when to take which is clarified in the next
chapter.
