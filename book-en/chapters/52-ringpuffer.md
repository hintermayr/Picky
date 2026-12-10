# 52 The Ring Buffer: Bridge Between Fast and Slow

\epigraph{“Between the one who is in a hurry and the one who has time stands a good buffer.”}{--- Mammut}

In firmware, two speeds constantly meet. An interrupt receives a UART character
in microseconds; the main loop processes it when it gets around to it. An ADC
delivers measured values at a fixed rate; the evaluation takes now longer, now
shorter. Between the two worlds the *ring buffer* mediates --- one of the most
elegant and most used data structures of embedded programming. This chapter
builds it from the ground up and shows the traps that make it dangerous.

## The idea: a circle of memory

A ring buffer is an ordinary array whose end you mentally connect to its
beginning. Two pointers run around it in a circle: the *write pointer* (`head`),
where the next element goes, and the *read pointer* (`tail`), from where the
next is read. If a pointer runs past the end of the array, it jumps back to the
beginning by modulo.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  zelle/.style={draw=pickyGray, minimum size=8mm},
  voll/.style={zelle, fill=pickyAccent!20},
  leer/.style={zelle, fill=codeBg}]
  \foreach \i/\s in {0/leer,1/voll,2/voll,3/voll,4/leer,5/leer,6/leer,7/leer} {
    \node[\s] (c\i) at (\i*8mm,0) {};
  }
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (c1.north) ++(0,6mm) -- node[above]{\scriptsize tail (read)} (c1.north);
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (c4.south) ++(0,-6mm) -- node[below]{\scriptsize head (write)} (c4.south);
\end{tikzpicture}
\caption{Three filled cells between \texttt{tail} and \texttt{head}; the rest is free.}
\end{figure}

## A lean implementation

Here is a ring buffer for bytes, with a deliberately chosen power of two as its
size --- more on that in a moment:

```c
#define RB_SIZE 64u              /* must be a power of two! */
#define RB_MASK (RB_SIZE - 1u)

typedef struct {
    volatile uint8_t head;       /* the producer writes (e.g. ISR) */
    volatile uint8_t tail;       /* the consumer reads */
    uint8_t buf[RB_SIZE];
} ringpuffer_t;

/* true if something is in it */
static inline uint8_t rb_hat_daten(const ringpuffer_t *r) {
    return r->head != r->tail;
}

/* store an element; returns 0 if the buffer was full */
uint8_t rb_schreiben(ringpuffer_t *r, uint8_t wert) {
    uint8_t next = (r->head + 1u) & RB_MASK;
    if (next == r->tail) {
        return 0;                /* full -> discard value, do not overwrite */
    }
    r->buf[r->head] = wert;
    r->head = next;
    return 1;
}

/* take out an element; only call when rb_hat_daten() was true */
uint8_t rb_lesen(ringpuffer_t *r) {
    uint8_t wert = r->buf[r->tail];
    r->tail = (r->tail + 1u) & RB_MASK;
    return wert;
}
```

The trick with the power of two: the expensive modulo (`%`) becomes a cheap
bitwise AND (`& RB_MASK`) --- on an 8-bit PIC without hardware division an
enormous difference (Chapter 12). That is why the small restriction to 2, 4, 8,
16, 32, 64 \dots~pays off almost always.

\begin{hinweis}[One cell always stays empty]
Do you notice that \texttt{rb\_schreiben} already brakes when \emph{one} cell
would still be free? That is intentional. With two pointers, "completely full"
cannot be told apart from "completely empty" --- in both cases \texttt{head ==
tail} holds. The usual solution: one cell always stays unused, then \texttt{head
== tail} means unambiguously "empty." A buffer of size 64 thus holds 63
elements. The price of one cell for unambiguous, lock-free logic --- a good
bargain.
\end{hinweis}

## The dangerous spot: the interrupt

Ring buffers shine exactly where it gets tricky: between an interrupt routine
(ISR) and the main loop. The ISR *writes* (it is the producer), the loop *reads*
(it is the consumer). When --- and only when --- each side changes exclusively
its own pointer, *no* lock is needed for it:

- The ISR touches only `head`, the loop only `tail`.
- Each side does *read* the other's pointer (for the full/empty test), but never
  *writes* it.

With that, neither half can get in the other's way. This design --- *one*
producer, *one* consumer, separate pointers --- is the classic single-producer
single-consumer ring buffer, and it is the workhorse of the buffered UART.

\begin{hinweis}[Why \texttt{volatile} --- and why it is not enough]
The pointers are \texttt{volatile}, because the ISR and the main loop both see
them and the compiler would otherwise keep stale copies in registers (Chapter
17). But beware: \texttt{volatile} does \emph{not} order accesses across byte
boundaries. An 8-bit pointer is written on the PIC in one go --- good. A 16-bit
pointer on an 8-bit core, by contrast, in two steps; then the reader \emph{must}
briefly block interrupts, or the value can be read half-updated. Keep the
pointers narrow enough, therefore, that a write is atomic.
\end{hinweis}

## Buffered UART as an application

Let us put it together. A receive ISR places every arriving character into the
buffer; the main loop picks it up at its leisure:

```c
static ringpuffer_t rx;

/* in the UART receive ISR: */
void uart_rx_isr(void) {
    rb_schreiben(&rx, uart_hardware_byte());  /* may quietly fall under the table */
}

/* in the main loop: */
void konsole_pflegen(void) {
    while (rb_hat_daten(&rx)) {
        uint8_t c = rb_lesen(&rx);
        befehl_parser(c);                      /* may now take its time */
    }
}
```

The gain: the ISR stays tiny and fast --- it does nothing but store. The actual,
possibly slow work (assembling a command, replying) happens in the loop, where
time does not matter. That is exactly how, in firmware, you separate the
*urgent* from the *important*.

\begin{aufgabe}[Fill level and overflow]
Extend the ring buffer with a function \texttt{rb\_fuellstand} that returns the
number of occupied elements --- for arbitrary positions of \texttt{head} and
\texttt{tail}, even across the wrap. Consider besides: what is the \emph{right}
reaction to a full receive buffer --- discard the new character, overwrite the
oldest, or signal a "stop" to the sender? Name one scenario each in which each
of the three answers is best.
\end{aufgabe}

\begin{loesung}
\textbf{Fill level:} \texttt{(head - tail) \& RB\_MASK} --- the masking handles
the wrap by itself, because the difference in power-of-two arithmetic computes
"around the circle" anyway. \textbf{Overflow:} \emph{Discarding} is right if
every character is equally important and a loss is bearable (telemetry,
logging). \emph{Overwriting the oldest} fits if only the \emph{newest} data
counts (a live measured value, where the old is worthless). \emph{Flow control}
("stop" to the sender, via XON/XOFF or RTS/CTS) is right if \emph{no} byte may
be lost --- say, in a file transfer. The art is to ask the question at all: a
buffer whose overflow behavior no one has thought about loses data at the worst
conceivable moment.
\end{loesung}

The ring buffer decouples fast producers from calm consumers --- and it works
only because at one spot we tacitly assumed that a write access to the indices is
*indivisible*. This assumption holds for a narrow index, but it is not a matter
of course: as soon as an interrupt and the main program touch the same variable,
a whole class of insidious bugs lurks. The next chapter is devoted to them,
before we turn again to computing.
