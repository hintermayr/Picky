# 41 Workshop: a Data Logger

\epigraph{“A measurement that outlives no one is a whisper in the wind. A recorded measurement is a witness.”}{--- Mammut}

Until now our measurements have been fleeting: measured, reported, forgotten. In this
workshop we build a device that remembers. A *data logger* takes a measurement at fixed
intervals, writes it into a ring buffer, and saves it permanently in the EEPROM --- so
the recording survives even a power failure. The project gathers nearly everything we
have learned: ADC, timer, non-volatile memory, clean data structures, and a touch of
state logic.

## The plan: measure, buffer, save

Three layers work together. A timer paces the measurement. A *ring buffer* in RAM holds
the most recent values for quick access. And at certain intervals a value travels into
the EEPROM (Chapter 29), so that nothing is lost.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=9mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=26mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (t) {Timer\\(1 s)};
  \node[box, right=12mm of t] (adc) {ADC\\measure};
  \node[box, right=12mm of adc] (ring) {ring buffer\\(RAM)};
  \node[box, below=10mm of ring] (eep) {EEPROM\\save};
  \draw[arr] (t) -- (adc);
  \draw[arr] (adc) -- (ring);
  \draw[arr] (ring) -- node[right, font=\scriptsize]{every N} (eep);
\end{tikzpicture}
\caption{The data flow: the timer triggers the measurement, the value goes into the
ring buffer, and every N-th value is written permanently into the EEPROM.}
\end{figure}

## The ring buffer

A ring buffer is an array with two pointers --- a write index that runs in a circle.
When it reaches the end, it starts again at the front and overwrites the oldest value.
In this way it always holds the *most recent* N measurements, with a constant memory
footprint.

```c
#include "hal.h"

#define RINGGROESSE 16

typedef struct {
    uint16_t werte[RINGGROESSE];  /* the measured values       */
    uint8_t  schreib;             /* where the next one goes    */
    uint8_t  anzahl;              /* how many are valid         */
} ring_t;

static void ring_push(ring_t *r, uint16_t wert)
{
    r->werte[r->schreib] = wert;                 /* store it           */
    r->schreib = (uint8_t)((r->schreib + 1) % RINGGROESSE); /* onward, in a circle */
    if (r->anzahl < RINGGROESSE) r->anzahl++;    /* until full: keep counting */
}

/* i = 0 is the most recent value, i = 1 the one before, ... */
static uint16_t ring_get(const ring_t *r, uint8_t i)
{
    uint8_t idx = (uint8_t)((r->schreib + RINGGROESSE - 1 - i) % RINGGROESSE);
    return r->werte[idx];
}
```

### The description in detail

The ring is a `struct` with the array `werte` and two small housekeeping numbers
(Chapter 16). `schreib` points to the next free slot; `anzahl` remembers how many values
are already valid (important as long as the ring has not even once run all the way
around).

`ring_push` is the heart of it. It stores the value at the write position and advances
the index by one with `(schreib + 1) % RINGGROESSE`. This *modulo trick* is the whole
magic of the ring: when `schreib` reaches the value 16, `16 % 16` yields 0 again --- the
index jumps back to the start and overwrites the oldest entry. In this way the buffer
never needs more than its 16 slots, no matter how long the device runs.

`ring_get(r, 0)` returns the most recent value, `ring_get(r, 1)` the one before, and so
on. The calculation `schreib + RINGGROESSE - 1 - i` counts backward from the write
pointer; the `+ RINGGROESSE` in front prevents the number from going negative before the
modulo takes hold --- the same caution as in any ring arithmetic.

\begin{hinweis}[Why modulo and not \texttt{if}?]
Instead of \texttt{\% RINGGROESSE} one could also write: \texttt{if (schreib ==
RINGGROESSE) schreib = 0}. Both are correct. But if \texttt{RINGGROESSE} is a power of
two (16 = $2^4$), the compiler turns \texttt{\% 16} into a simple bit masking
(\texttt{\& 15}) --- lightning fast, without an expensive division. That is why ring
sizes are gladly chosen as a power of two. It is the same bit-thinking as in Chapter 12:
whoever knows the hardware chooses the numbers so that the work comes easy to the chip.
\end{hinweis}

## The interplay

For saving we use the two NVM wrappers from Chapter 29 --- `nvm_write(adresse, wert)` and
`nvm_read(adresse)` --- which hide the family-specific unlock dance behind a comfortable
"EEPROM as a slow array."

```c
static ring_t ring;
#define EE_BASIS   0x00     /* EEPROM start address of the recording */
#define SICHER_ALLE 4       /* save every 4th value permanently       */

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    hal_timer0_init_ms(1000);
    uint8_t zaehler = 0;
    uint8_t ee_pos = EE_BASIS;

    for (;;) {
        if (!hal_timer0_expired()) continue;   /* only on the one-second beat */

        uint16_t roh = hal_adc_read(0);
        ring_push(&ring, roh);                  /* into the RAM ring     */

        if (++zaehler >= SICHER_ALLE) {         /* every 4th into EEPROM */
            zaehler = 0;
            nvm_write(ee_pos,     (uint8_t)(roh >> 8));  /* high byte */
            nvm_write(ee_pos + 1, (uint8_t)(roh & 0xFF)); /* low byte  */
            ee_pos = (uint8_t)(ee_pos + 2);     /* two bytes per value    */
        }

        uart_zahl16(ring_get(&ring, 0));        /* report the most recent value */
        hal_uart_puts("\r\n");
    }
}
```

### The description in detail

The main loop is once again timer-paced (Chapter 21): `continue` jumps straight back as
long as the second is not up --- the loop stays free. Every second a measurement is taken
and the raw value is pushed into the ring.

The save into the EEPROM happens *not* on every measurement, but only on every fourth
(`SICHER_ALLE`). That is deliberate: EEPROM cells tolerate only a limited number of write
cycles (Chapter 29), and every write takes milliseconds. Saving less often spares the
cells and saves time. A 16-bit value does not fit into one EEPROM byte, so we split it:
`roh >> 8` is the high byte, `roh & 0xFF` the low byte (Chapter 12) --- two bytes, written
one after the other, and the address pointer `ee_pos` advances by two.

In this way a device arises with a *memory on two levels*: the fast RAM ring for the most
recent past, and the slow but durable EEPROM for the permanent trail.

\begin{werkstatt}[Exercise: average and resume]
Extend the logger:
\begin{enumerate}
  \item Additionally output the moving average of the last 8 values.
  \item After a reset the device should continue writing at the right EEPROM slot,
        instead of overwriting the old recording.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Moving average.} Thanks to \texttt{ring\_get} this is straightforward:

\begin{verbatim}
static uint16_t ring_mittel8(const ring_t *r)
{
    uint8_t n = (r->anzahl < 8) ? r->anzahl : 8;   /* as many as there are */
    if (n == 0) return 0;
    uint32_t summe = 0;
    for (uint8_t i = 0; i < n; i++)
        summe += ring_get(r, i);                   /* the n most recent     */
    return (uint16_t)(summe / n);
}
\end{verbatim}

The 32-bit \texttt{summe} is a must: eight 10-bit values sum to as much as 8184, which
still fits in 16 bits --- but no longer with larger rings or 12-bit ADCs, and the 32-bit
type costs almost nothing for a one-off sum. \texttt{n} accounts for the fact that at the
beginning there are not yet eight values (Chapter 11).

\textbf{2. Resume.} One stores the write position itself in the EEPROM --- at a fixed slot
outside the data area --- and reads it back at startup:

\begin{verbatim}
#define EE_POS_SPEICHER 0xF0    /* a reserved EEPROM slot */

/* at startup, before the loop: */
ee_pos = nvm_read(EE_POS_SPEICHER);
if (ee_pos < EE_BASIS || ee_pos > 0xE0) ee_pos = EE_BASIS;  /* plausibility */

/* after each EEPROM write: */
nvm_write(EE_POS_SPEICHER, ee_pos);
\end{verbatim}

\textbf{The core idea.} A non-volatile memory keeps its contents across a reset --- but
only if one also *knows* where one was. That is why one stores the state (here: the write
pointer) itself in the EEPROM as well. The plausibility check catches the very first
startup, when the EEPROM still holds random values (often \texttt{0xFF}) --- an important
reflex, about which Chapter 43 will have more to tell us. With these two additions the
logger becomes a device you can switch on and off without losing its history: exactly
what makes a real data logger.
\end{loesung}

The logger is a big step: for the first time our work outlives the supply voltage. With
that we are ready for the closing project of this part --- a small but complete weather
station that joins all the building blocks into a whole.
