\part{Firmware at Large: Architecture and Practice}

# 67 Many tasks, one core: the cooperative scheduler

\epigraph{“A good plan lets everyone have their turn at the right time --- without an overseer.”}{--- Mammut}

So far our firmware mostly did *one* thing in the main loop. Real devices juggle
many: blink an LED, read a sensor, serve a console, debounce a button --- all
seemingly at once, on a core that can ever only do one thing. The embedded world's
answer is usually *not* an operating system, but a tiny, transparent *cooperative
scheduler*. This chapter builds one from the ground up and shows why it is the right
choice for most devices.

## The problem: concurrency without parallelism

A PIC core executes at any time exactly *one* instruction. “At once” is an illusion
that arises when it switches between tasks fast enough. There are two ways to
organize this switching:

- **Preemptive** (a real RTOS): a timer interrupt breaks into a task mid-run and
  switches to another. Powerful, but complex --- every task needs its own stack,
  shared data must be locked, bugs are hard to find.
- **Cooperative**: each task runs *until it voluntarily returns* and then leaves the
  core to the next. No interrupting in the middle of the code, no own stack per task,
  no locks. Simple, surveyable, and for most devices entirely sufficient.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  t/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=22mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt}]
  \node[t] (a) {Task A\\{\scriptsize LED}};
  \node[t, right=of a] (b) {Task B\\{\scriptsize sensor}};
  \node[t, right=of b] (c) {Task C\\{\scriptsize console}};
  \draw[arr] (a) -- node[above,pickyGray,font=\scriptsize]{done} (b);
  \draw[arr] (b) -- node[above,pickyGray,font=\scriptsize]{done} (c);
  \draw[arr] (c.south) to[out=-90,in=-90] node[below,pickyGray,font=\scriptsize]{from the start} (a.south);
\end{tikzpicture}
\caption{The cooperative round dance: each task does its short piece and hands off --- the loop strings them together endlessly.}
\end{figure}

\begin{hinweis}[The golden rule of cooperative tasks]
Every task must be \emph{short} and \emph{return quickly} --- it may \emph{never}
block (no \texttt{hal\_delay\_ms(500)} in the middle of a task!). For as long as one
task runs, no other gets its turn. A task that waits paralyzes the whole device. That
is the price of simplicity: the scheduler can interrupt no one, so everyone must be
polite of their own accord. That is why one breaks waiting into “is it my turn
yet?” --- a check that returns at once instead of blocking.
\end{hinweis}

## A time-driven scheduler

The most useful cooperative scheduler is *time-driven*: each task is to run at a
fixed interval (the LED every 500\,ms, the sensor every 100\,ms, the console as often
as possible). One describes each task by its function, its interval and the time of
its next run:

```c
typedef struct {
    void (*fn)(void);     /* what the task does           */
    uint16_t intervall;   /* in ms; 0 = every pass        */
    uint16_t naechster;   /* time of the next run         */
} task_t;

static task_t tasks[] = {
    { led_task,     500, 0 },
    { sensor_task,  100, 0 },
    { konsole_task,   0, 0 },   /* as often as possible */
};
#define N_TASKS (sizeof(tasks)/sizeof(tasks[0]))

void scheduler_lauf(void) {
    uint16_t jetzt = millis();           /* ms since start (from a timer) */
    for (uint8_t i = 0; i < N_TASKS; i++) {
        if (tasks[i].intervall == 0 ||
            (uint16_t)(jetzt - tasks[i].naechster) < 0x8000) {
            tasks[i].fn();                            /* run the task        */
            tasks[i].naechster = jetzt + tasks[i].intervall;  /* plan the next   */
        }
    }
}

int main(void) {
    hardware_init();
    for (;;) { scheduler_lauf(); }   /* the whole operation */
}
```

The main loop only calls `scheduler_lauf` anymore. The scheduler checks for each task
whether its time has come, runs it if needed, and plans the next run. Adding a new
task means: write one line into the table. Thus the device grows without the
structure falling apart.

\begin{hinweis}[The time comparison with the overflow trick]
Note \texttt{(uint16\_t)(jetzt - naechster) < 0x8000}. This comparison stays
\emph{correct even when the millisecond counter overflows} (after 65.5\,s with
16\,bits). The unsigned difference “wraps” cleanly around the overflow (Chapter 11),
and the top bit (\texttt{< 0x8000}) distinguishes “already due” from “not yet”. A
naive comparison \texttt{jetzt >= naechster} would at overflow either skip a task or
fire it constantly. This small trick is the difference between a scheduler that runs
forever and one that stumbles every minute.
\end{hinweis}

## State machines as tasks

What if a task does have a multi-stage sequence --- say “pull CS, wait, send byte,
release CS”? It may not wait. The solution combines two patterns of this book: each
task is a *state machine* (Chapter 51). It remembers in a static variable *where* it
stands, does *one step* on each call, and returns at once:

```c
void sensor_task(void) {
    static enum { RUHE, GESTARTET, WARTE } zustand = RUHE;
    switch (zustand) {
    case RUHE:      messung_starten();  zustand = GESTARTET; break;
    case GESTARTET: if (messung_laeuft()) break; zustand = WARTE; break;
    case WARTE:     wert = messung_lesen(); zustand = RUHE;  break;
    }
}
```

Instead of *waiting* until the measurement is done, the task *checks* on each call and
returns if it is not yet time. Thus it shares the core with all the others, although
its sequence stretches over many passes. This “machine-as-task” is the workhorse of
non-blocking firmware.

\begin{aufgabe}[Turning blocking into non-blocking]
This task blocks: \texttt{void blink()\{ led\_an(); hal\_delay\_ms(500); led\_aus();
hal\_delay\_ms(500); \}}. Rewrite it so that it runs in a cooperative scheduler ---
that is, returns at once on each call and still toggles every 500\,ms.
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
void blink(void) {
    static uint16_t letzter = 0;
    static uint8_t  an = 0;
    uint16_t jetzt = millis();
    if ((uint16_t)(jetzt - letzter) >= 500) {
        letzter = jetzt;
        an = !an;
        if (an) { led_an(); } else { led_aus(); }
    }
    /* returns at once -- no delay! */
}
\end{verbatim}
The trick is replacing the \texttt{delay} with a \emph{time comparison and a static
marker}: on each call the task looks whether 500\,ms have passed since the last toggle
and otherwise returns at once. \texttt{static} preserves the state across the calls
(the variables live on, although the function ends). Thus the LED blinks exactly as
before, but the task never blocks --- the other tasks run in between undisturbed. This
conversion “\texttt{delay} $\to$ time comparison + static state” is \emph{the} core
competence for cooperative firmware; whoever masters it builds devices that do a
hundred things seemingly at once.
\end{loesung}

With the cooperative scheduler we have brought many tasks onto one core --- through
politeness instead of force. Sometimes, though, the core is simply too slow or too
busy to serve a data stream. Then a silent helper that moves data without even asking
the CPU helps: the DMA. The next chapter is devoted to it.
