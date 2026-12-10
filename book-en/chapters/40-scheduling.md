# 40 Workshop: A Small Scheduler

\epigraph{“When the tasks become more than the fingers on one hand, the main loop needs a plan.”}{--- Mammut}

In the last workshops two or three tasks ran side by side --- blink, measure, display.
That still went by hand, with a few timer queries in the main loop. If there are more,
the loop becomes unmanageable. In this workshop we build order into it: a tiny
*cooperative scheduler* that calls several tasks at fixed intervals --- without an
operating system, in a few lines.

## The idea: a table of tasks

Instead of querying a timer by hand for each task, we keep a *table*: each task is a
function plus its interval plus the point in time when it is due again. The scheduler
runs through the table and calls every task whose time has come. That is
*cooperative*: each task runs briefly and voluntarily returns control --- nobody is
interrupted (unlike with interrupts).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=3mm,
  row/.style={draw=pickyAccent, line width=0.6pt, fill=codeBg,
              minimum width=58mm, minimum height=7mm, align=left},
  head/.style={row, fill=pickyAccent!14, font=\sffamily\bfseries}]
  \node[head] (h) {function\hfill interval\hfill next run};
  \node[row, below=0pt of h] (r1) {blinke()\hfill 500 ms\hfill t=1500};
  \node[row, below=0pt of r1] (r2) {miss()\hfill 1000 ms\hfill t=2000};
  \node[row, below=0pt of r2] (r3) {anzeige()\hfill 250 ms\hfill t=1250};
\end{tikzpicture}
\caption{The task table: function, interval, and the next due point in time. The
scheduler calls whoever's time has come.}
\end{figure}

## The scheduler

It needs a time base: a free-running millisecond counter that a timer interrupt counts
up. Then the rest is easy.

```c
#include "hal.h"

volatile uint32_t ms_jetzt = 0;      /* counted up by the timer ISR */

typedef void (*aufgabe_fn)(void);    /* pointer to a task function */

typedef struct {
    aufgabe_fn fn;        /* what is to be done      */
    uint16_t   intervall; /* every how many ms       */
    uint32_t   faellig;   /* when the next time      */
} aufgabe_t;

static void blinke(void)  { HAL_PIN_TOGGLE(B, 0); }
static void messen(void)  { /* read ADC ... */ }
static void anzeige(void) { /* update display ... */ }

static aufgabe_t plan[] = {
    { blinke,  500, 0 },
    { messen, 1000, 0 },
    { anzeige, 250, 0 },
};
#define N_AUFGABEN (sizeof(plan) / sizeof(plan[0]))

static void scheduler(void)
{
    for (uint8_t i = 0; i < N_AUFGABEN; i++) {
        if ((int32_t)(ms_jetzt - plan[i].faellig) >= 0) {   /* time come? */
            plan[i].faellig = ms_jetzt + plan[i].intervall; /* set next appointment */
            plan[i].fn();                                   /* execute task */
        }
    }
}

int main(void)
{
    HAL_PIN_OUTPUT(B, 0);
    /* ... set up timer ISR that increments ms_jetzt every millisecond ... */
    hal_interrupt_global_enable();
    for (;;) {
        scheduler();     /* the main loop does only this now */
    }
}
```

## The description in detail

The core is the *function pointer* `aufgabe_fn`. The line `typedef void
(*aufgabe_fn)(void)` defines a type: "pointer to a function that takes nothing and
returns nothing." With it a `struct` can *store* a function like a value --- that is the
key that makes the table possible. Each entry `aufgabe_t` holds three things: *what* is
to be done (`fn`), *how often* (`intervall`), and *when next* (`faellig`).

The array `plan[]` is the table, and `N_AUFGABEN` computes its length with the classic
idiom `sizeof(plan) / sizeof(plan[0])` --- total size divided by the size of one entry.
Thus you need not maintain the number of tasks by hand anywhere; if you add a line,
everything fits automatically.

The `scheduler` runs through the table and checks for each task whether its time has
come. Note the comparison `(int32_t)(ms_jetzt - plan[i].faellig) >= 0` --- that is the
*overflow-safe* time arithmetic from Chapter 11! Because `ms_jetzt` at some point runs
past its 32 bits, you may not write `ms_jetzt >= faellig`; the *difference*, read as a
signed number, by contrast stays correct even across the overflow. If the time is
there, the scheduler sets the next appointment and calls the function via its pointer.

\begin{hinweis}[Cooperative means: each task must be short]
This scheduler interrupts nothing --- it calls a task and waits until it returns \emph{of
its own accord}. If a task blocks (a \texttt{hal\_delay\_ms}, an endless loop),
\emph{all} others stand still. The iron rule is therefore: each task does its little
bit and returns at once --- like the ISRs from Chapter 22, only in the main program.
Whoever keeps to that gets, with twenty lines, a system that does a dozen things
seemingly at the same time.
\end{hinweis}

\begin{werkstatt}[Exercise: Switching off a task at runtime]
Extend the scheduler so that you can switch individual tasks on and off (such as the
display, to save power) without deleting them from the table.
\end{werkstatt}

\begin{loesung}
You give each entry an \texttt{aktiv} flag and check it in the scheduler:

\begin{verbatim}
typedef struct {
    aufgabe_fn fn;
    uint16_t   intervall;
    uint32_t   faellig;
    uint8_t    aktiv;        /* 1 = running, 0 = idle */
} aufgabe_t;

/* in the scheduler, before the time check: */
if (!plan[i].aktiv) continue;    /* skip idle task */
\end{verbatim}

To switch off you set \texttt{plan[i].aktiv = 0}, to switch on 1 (and best
\texttt{faellig = ms\_jetzt + intervall}, so that it does not catch up at once).

\textbf{Why this is elegant:} the task stays in the table, with its interval and its
code --- only its \emph{state} changes. You could, over the serial console from
Chapter 36, introduce a command \texttt{display off} that flips exactly this flag. Thus
the device grows into a controllable system: tasks that you switch on and off at
runtime, a console to operate it, a scheduler that keeps everything in time. That is,
in miniature, the architecture by which large embedded systems too are built.
\end{loesung}

With the scheduler we have the organizational backbone for devices with many tasks. As
the next-to-last workshop we build a device that not only processes data but *collects*
and preserves it over time --- a data logger. It unites ADC, time, non-volatile memory,
and clean data keeping.
