# 42 Capstone Project: the Weather Station

\epigraph{“A big device is nothing but many small ones that do not stand in each other's way.”}{--- Mammut}

Now we join together what has emerged in Part VI. The *weather station* measures
temperature and brightness, shows them on the display, reports them over the serial
console, records the history in the EEPROM --- and all of that at the same time,
coordinated by the scheduler. No single building block is new; what is new is how they
play together as a *system*. That is precisely the art of firmware: not the single line,
but the architecture.

## The architecture

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  core/.style={draw=pickyAccent, line width=0.9pt, rounded corners=3pt, fill=pickyAccent!14,
               minimum width=34mm, minimum height=10mm, align=center, font=\sffamily\bfseries},
  mod/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=26mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.7pt, draw=pickyGray}]
  \node[core] (sch) {Scheduler\\(Ch. 40)};
  \node[mod, above left=9mm and 10mm of sch] (temp) {Temperature\\(Ch. 37)};
  \node[mod, above=9mm of sch] (licht) {Brightness\\(ADC, Ch. 24)};
  \node[mod, above right=9mm and 10mm of sch] (log) {Logger\\(Ch. 41)};
  \node[mod, below left=9mm and 10mm of sch] (lcd) {Display\\(Ch. 39)};
  \node[mod, below=9mm of sch] (uart) {Console\\(Ch. 36)};
  \foreach \n in {temp,licht,log,lcd,uart} \draw[arr] (sch) -- (\n);
\end{tikzpicture}
\caption{The scheduler at the center calls five independent tasks, each at its own beat.
Each is, by itself, a workshop from Part VI.}
\end{figure}

The principle is the one from Chapter 40: a table of tasks, each with its interval. No
task knows about the others; they only share the common peripherals and a small common
data area.

## The shared state

So that the tasks can exchange values without knowing one another, we set up a lean
*shared state* --- a few variables that the measuring tasks fill and the displaying ones
read.

```c
#include "hal.h"

/* Used by several tasks -> volatile, because the ISR-paced time base */
/* and various tasks all access it (Chapter 17).                      */
typedef struct {
    int16_t  temp_zehntel;   /* temperature in 1/10 °C (Chapter 37) */
    uint16_t licht_roh;      /* brightness, raw ADC value           */
    uint8_t  neu;            /* flag: new since the last display?   */
} messung_t;

static volatile messung_t mess;
```

### The description in detail

The `messung_t` structure is the link between the tasks. The measuring tasks write into
it, the display and log tasks read out of it --- nobody calls the other directly. This
pattern, *communication through shared data instead of through direct calls*, keeps the
tasks decoupled: you can change, test, or switch off each one individually without
touching the others.

The `volatile` here is no ornament (Chapter 17): because the time base counts up in an
ISR and several tasks access `mess`, the compiler must not optimize away or reorder
accesses. The `neu` flag is a small but fine trick: the measuring task sets it, the
display task clears it after it has updated --- so the display redraws only when there is
really something new, and otherwise saves work.

## The tasks and their plan

```c
static void mess_temp(void)
{
    mess.temp_zehntel = miss_temperatur();   /* from Chapter 37 */
    mess.neu = 1;
}
static void mess_licht(void)
{
    mess.licht_roh = hal_adc_read(1);        /* second ADC channel */
    mess.neu = 1;
}
static void zeige(void)
{
    if (!mess.neu) return;                    /* nothing new -> do nothing */
    mess.neu = 0;
    lcd_cursor(0, 0);
    lcd_print("T=");
    /* output temp_zehntel formatted (Chapter 37/39) ...                 */
}
static void logge(void)      { logger_push(mess.temp_zehntel); }   /* Chapter 41 */
static void konsole(void)    { konsole_tick(); }                   /* Chapter 36 */

static aufgabe_t plan[] = {
    { mess_temp,  1000, 0 },   /* every second       */
    { mess_licht, 1000, 0 },   /* every second       */
    { zeige,       250, 0 },   /* four times a second */
    { logge,     60000, 0 },   /* every minute       */
    { konsole,      10, 0 },   /* very often: keys   */
};
#define N (sizeof(plan)/sizeof(plan[0]))

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    lcd_init();                 /* Chapter 39 */
    /* set up the time-base timer ISR that counts up ms_jetzt (Chapter 40) */
    hal_interrupt_global_enable();
    for (;;) scheduler(plan, N);   /* the scheduler from Chapter 40 */
}
```

### The description in detail

Each task is tiny and returns immediately --- the iron rule of the cooperative scheduler
(Chapter 40). `mess_temp` and `mess_licht` write their value into `mess` and set the
`neu` flag. `zeige` checks this flag and does something only then: that way the slow
display does not run four times a second for nothing. `logge` pushes the temperature
value into the data logger from Chapter 41 --- once per minute, since EEPROM write cycles
are precious (Chapter 29). `konsole` calls the non-blocking command evaluation from
Chapter 36 very often, so that keystrokes arrive smoothly.

The different intervals in `plan[]` are the entire design of the device in six numbers:
what must happen often (keys: every 10 ms), what rarely suffices (logging: every
60,000 ms). The scheduler turns these numbers into a device that seemingly does
everything at once --- on a single core, without an operating system, in a few hundred
bytes of RAM.

\begin{hinweis}[This is how a real product grows]
This weather station is, at its core, finished firmware architecture: a scheduler,
decoupled tasks, shared state, deliberate intervals. A commercial device adds above all
\emph{more of the same} --- more sensors, error handling, a menu, perhaps radio. But the
skeleton stays this one. Whoever has once built it themselves reads other people's
firmware with different eyes: they no longer look for the one clever line, but for the
architecture --- and find it.
\end{hinweis}

\begin{werkstatt}[Final exercise: extend the station]
Build out the weather station in three steps:
\begin{enumerate}
  \item A console command \texttt{dump} that outputs the last 16 logged values.
  \item A warning LED that blinks when the temperature exceeds an adjustable threshold
        --- the threshold changeable via the console command \texttt{set <wert>}.
  \item Consider: which task may \emph{never} block, and why would a
        \texttt{hal\_delay\_ms(500)} in \texttt{zeige} bring the whole device to a stall?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. \texttt{dump}.} In \texttt{fuehre\_aus} (Chapter 36) one more branch, which
outputs the logger's ring buffer (Chapter 41) from newest to oldest:

\begin{verbatim}
else if (strcmp(cmd, "dump") == 0) {
    for (uint8_t i = 0; i < ring.anzahl; i++) {
        uart_zahl16(ring_get(&ring, i));
        hal_uart_puts("\r\n");
    }
}
\end{verbatim}

\textbf{2. Threshold and warning LED.} A global threshold, a \texttt{set} command (like
\texttt{pwm <zahl>} from Chapter 36) and a scheduler task that blinks:

\begin{verbatim}
static int16_t schwelle = 300;         /* 30.0 °C, changeable via console */
else if (strncmp(cmd, "set ", 4) == 0)
    schwelle = (int16_t)text_zu_zahl(cmd + 4);

static void warnen(void) {             /* as a task, interval 200 ms */
    if (mess.temp_zehntel >= schwelle) HAL_PIN_TOGGLE(B, 7);  /* blinks  */
    else                               HAL_PIN_WRITE(B, 7, 0); /* off    */
}
\end{verbatim}

\textbf{3. Why \texttt{zeige} must never block.} The scheduler is \emph{cooperative}
(Chapter 40): it calls a task and waits until it returns. A \texttt{hal\_delay\_ms(500)}
in \texttt{zeige} would hold the scheduler fast for half a second --- during that time
\emph{no} other task would run: no measurement, no console, no blinking. The keys would
hang, the warning LED would stand still. That is why one never builds delays with
\texttt{delay}, but through the scheduler's intervals: instead of "wait 500 ms and then
do X" it reads "run X as a task with interval 500 ms." That is the difference between a
toy and a device you can take seriously --- and the thread running through all of Part VI.
\end{loesung}

With that the workshop journey comes to an end: from the single blinking leg (Chapter 35)
to the complete, concurrent weather station. You can now measure, report, move, display,
record, and coordinate. What remains is maturity: to make code you *trust* out of code
that *works*. The last part of the book is devoted to this step --- defensive firmware,
tests, style, and the art of debugging.
