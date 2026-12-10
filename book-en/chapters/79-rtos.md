# 79 When an RTOS Pays Off

\epigraph{“An operating system is a wager: that the order it grants is worth more than the simplicity it takes.”}{--- Mammut}

Through the whole book the firmware ran *bare metal* --- without an operating system, in a
cooperative loop (Chapter 67). For the vast majority of devices that is exactly right: simple,
transparent, frugal. Yet there is a point at which a project grows so large and its timing
demands so strict that a true *real-time operating system* (RTOS) pays off. This chapter shows
what an RTOS offers, what it costs --- and how to decide honestly whether you need one.

## What an RTOS offers: real tasks

The cooperative scheduler demands that every task return *voluntarily* and *quickly* (Chapter
67). An RTOS turns that around: it gives *preemptive multitasking*. Every task is its own
endless loop with its own stack, and a timer interrupt *interrupts* it to give the core to
another --- even in the middle of the code, even while it “waits”.

```c
/* an RTOS task may block -- the RTOS switches away meanwhile */
void sensor_task(void *arg) {
    for (;;) {
        uint16_t wert = sensor_lesen();
        queue_senden(mess_queue, &wert);
        rtos_delay(100);        /* "sleep" 100 ms -- frees the core! */
    }
}
```

The `rtos_delay(100)` looks like the forbidden `hal_delay_ms` --- but is fundamentally
different: it *blocks only this task*; the RTOS uses the 100\,ms to let *other* tasks run. That
is the great gain: you write each task *straight-line and blocking*, as though it alone had the
machine, and the RTOS weaves them into apparent simultaneity.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.6]
  \draw[pickyGray,->] (0,0)--(8.5,0) node[right]{time};
  \foreach \y/\n/\c in {2.4/A/pickyAccentD, 1.2/B/pickyAccent, 0/C/pickyGray} {
    \node[\c] at (-0.5,\y+0.3) {\n};
  }
  % Task A blocks
  \draw[pickyAccentD, line width=5pt] (0,2.7)--(1,2.7) (3,2.7)--(3.8,2.7) (6,2.7)--(6.7,2.7);
  \draw[pickyAccent,  line width=5pt] (1,1.5)--(2.2,1.5) (3.8,1.5)--(4.6,1.5) (6.7,1.5)--(7.4,1.5);
  \draw[pickyGray,    line width=5pt] (2.2,0.3)--(3,0.3) (4.6,0.3)--(6,0.3) (7.4,0.3)--(8.2,0.3);
  \node[pickyGray, font=\scriptsize] at (4,-0.7) {the scheduler divides the time among the tasks};
\end{tikzpicture}
\caption{Preemptive scheduling: the RTOS switches between tasks on a beat (or on blocking) --- each believes it runs alone.}
\end{figure}

## The tools: queues, semaphores, mutexes

Because tasks can now be interrupted *at any time*, there need to be tools so they do not get
in each other's way --- which an RTOS brings along:

- **Queue:** the safe way to pass data *between* tasks. One task puts in, another fetches; the
  RTOS handles the safeguarding (it is a protected ring buffer, Chapter 52).
- **Semaphore:** signals an event from one task (or ISR) to another --- “a measured value is
  there”, “the key was pressed”. The waiting task *sleeps* until the signal comes.
- **Mutex:** protects a shared resource (an SPI bus, say) so that only *one* task uses it at a
  time. Whoever holds it has exclusive access; others wait.

\begin{hinweis}[The price tag of the RTOS]
An RTOS is not free. It costs \textbf{RAM} (each task needs its own stack --- on a PIC with a
few hundred bytes of RAM often unbearable), \textbf{flash} (the kernel itself takes space),
\textbf{compute time} (switching costs clocks) and --- most expensive of all ---
\textbf{complexity}: preemption brings \emph{race conditions} and \emph{deadlocks} that you
cannot have at all bare metal. You trade the simplicity of the cooperative loop for the power
of real tasks --- and must for that master a whole class of new, subtle bugs.
\end{hinweis}

## Does your device need an RTOS?

The honest answer for most PIC projects is: *no*. An RTOS pays off when several things come
together:

- **Many independent tasks** with their *own* timing demands that can only be woven together
  cooperatively with difficulty.
- **Hard real time:** a task *must* react within a fixed deadline, even when another is in the
  middle of a long computation --- only preemption can guarantee that.
- **Enough resources:** a larger PIC (PIC24/dsPIC/PIC32) with kilobytes of RAM. On a PIC16 an
  RTOS is almost always out of place.

If that does not apply, the cooperative loop with state-based tasks (Chapter 67) is the smarter
choice: less memory, no race conditions, easy to test (Chapter 74). The best-known RTOS for
microcontrollers is *FreeRTOS*, which also runs on PIC24/dsPIC/PIC32; whoever uses it should do
so deliberately, not out of habit.

\begin{hinweis}[First cooperative, then RTOS --- almost never the other way]
A good path: begin \emph{cooperative}. Break the device into state-based tasks in a loop
(Chapter 67). When you hit a real limit --- a hard deadline that cannot be met because another
task runs too long ---, \emph{then} the moment for an RTOS has come, and you know exactly
\emph{why}. The other way around --- starting with an RTOS because it sounds “more
professional” --- buys you complexity that the project often does not need at all. The simplest
solution that fulfills the task is the best.
\end{hinweis}

\begin{aufgabe}[Cooperative or RTOS?]
Assess three devices: (a) a weather station that measures every 10\,s, transmits hourly, and
refreshes a display; (b) a motor controller that \emph{must} serve a control loop every 50\,µs
while communicating over CAN on the side; (c) a battery-powered door sensor that almost always
sleeps. Which justifies an RTOS, which does not --- and why?
\end{aufgabe}

\begin{loesung}
\textbf{(a) Weather station: cooperative.} All tasks are \emph{slow} and uncritical (seconds,
hours); nothing has a hard microsecond deadline. A cooperative loop with time-driven tasks
(Chapter 67) handles that with ease --- an RTOS would be oversized and would waste RAM.
\textbf{(b) Motor controller: RTOS (or interrupt-based).} Here there is a \emph{hard real-time}
demand: the 50-µs control loop must \emph{not} wait until the CAN communication is finished.
That demands preemption --- either an RTOS that runs the control loop as a high-priority task,
or (often the better choice with \emph{one} hard task) the control loop in a high-priority
\emph{timer interrupt} and the rest cooperative. \textbf{(c) Door sensor: cooperative,
minimal.} It almost always sleeps (Chapter 55) and does on waking a single thing --- an RTOS
would be downright absurd here, it would cost only power and memory for nothing. The lesson: an
RTOS justifies itself solely through \emph{hard, competing real time} with \emph{sufficient
resources} --- and even then a well-placed interrupt is often the leaner answer. “Many tasks”
alone does not suffice; it must be “many tasks that cannot be woven together cooperatively”.
\end{loesung}

With the question of the RTOS we have considered the architecture of firmware to its limit ---
from the plain loop to the preemptive kernel. With that the part on firmware in the large comes
to a close. What remains is to take the learned into your own hands: the following appendix
extends the collection of exercises with the themes of this and the preceding parts.
