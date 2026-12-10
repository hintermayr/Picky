# 72 Memory without `malloc`: pools and fixed buffers

\epigraph{“In the small, every byte is counted --- and every one that secretly takes for itself becomes a traitor.”}{--- Mammut}

On the big computer one requests memory when one needs it (`malloc`) and gives it back
when one is done (`free`). In firmware one almost never does that --- and
safety-critical standards even forbid it (Chapter 66). Why? And how does one get by
without it? This chapter explains why dynamic memory is dangerous on small machines,
and shows the patterns with which one replaces it: fixed buffers and *pools*.

## Why `malloc` is avoided in firmware

Dynamic memory management brings three problems that are harmless on a PC but grave on
a PIC:

- **Fragmentation.** After many `malloc`/`free` the free memory decomposes into small,
  scattered gaps. At some point there is enough free *in total*, but no *contiguous*
  piece large enough --- and `malloc` fails, although “there is room”. In a device
  meant to run for years, that is a ticking bomb.
- **Unpredictable time.** A `malloc` can be fast one time, slow another, depending on
  the state of the memory. In real-time firmware, where an operation must finish in a
  fixed time, this unpredictability is untenable.
- **Silent failure.** What does the program do when `malloc` returns null (no memory
  left)? Too often: nothing good. On a device without a user who can restart it, a
  memory shortage is fatal.

\begin{hinweis}[The secret \texttt{malloc}]
Beware: some library functions call \texttt{malloc} \emph{hidden} ---
\texttt{sprintf} with certain formats, some string functions, parts of the standard
library. On small PICs their mere inclusion pulls a heap management into the scarce
memory. That is why experienced firmware developers avoid not only their \emph{own}
\texttt{malloc} but also the functions that secretly bring it along. Picky's HAL and
the frugal patterns of this book deliberately get by without.
\end{hinweis}

## The way out: everything static

The basic stance of firmware: *all memory is allocated fixed at compile time.* Every
buffer, every array has a fixed size known at translation time. Then it stands already
before the first start that everything fits into memory --- there is no surprise at
runtime.

```c
/* instead of: char *puffer = malloc(64);  ... free(puffer); */
static uint8_t puffer[64];   /* fixed, always there, no management needed */
```

That seems restrictive but is liberating: what fits at compile time always fits. The
linker (Chapter 54) tells one at once if the memory does not suffice --- and not only
the device in the field. This *predictability* is the whole gain.

## The pool: fixed management of equal pieces

Sometimes one does need “dynamic”-seeming allocation --- say: up to eight messages
in processing at once, each the same size. For that there is the *pool* (also
*fixed-block allocator*): a fixed array of equal-sized blocks plus a list of which are
free. One “fetches” a block and “gives it back” --- but all from a fixed supply,
without fragmentation.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize,
  frei/.style={draw=pickyGray, minimum width=14mm, minimum height=10mm, fill=codeBg},
  belegt/.style={draw=pickyAccentD, line width=0.9pt, minimum width=14mm, minimum height=10mm, fill=pickyAccent!18}]
  \foreach \i/\s/\t in {0/belegt/used,1/frei/free,2/belegt/used,3/frei/free,4/frei/free} {
    \node[\s] (b\i) at (\i*14mm,0) {\t};
    \node[pickyGray, font=\scriptsize, below=0.5mm of b\i] {\texttt{[\i]}};
  }
  \node[pickyGray, font=\scriptsize, above=2mm of b2] {fixed supply of equal-sized blocks};
\end{tikzpicture}
\caption{A pool: a fixed array of equal-sized blocks. “Fetching” marks a free one as used, “giving back” makes it free again --- without fragmentation, in fixed time.}
\end{figure}

```c
#define POOL_N 8
static uint8_t  bloecke[POOL_N][32];   /* 8 blocks of 32 bytes each */
static uint8_t  belegt[POOL_N];        /* 0 = free, 1 = used */

uint8_t *pool_hole(void) {
    for (uint8_t i = 0; i < POOL_N; i++) {
        if (!belegt[i]) { belegt[i] = 1; return bloecke[i]; }
    }
    return NULL;                        /* all used -> report honestly */
}

void pool_gib_zurueck(uint8_t *p) {
    for (uint8_t i = 0; i < POOL_N; i++) {
        if (bloecke[i] == p) { belegt[i] = 0; return; }
    }
}
```

This pool has all the advantages of `malloc` *without* its dangers: all blocks are the
same size, so *no fragmentation*; fetching and giving back are short, *time-predictable*
loops; and the maximum consumption is fixed (eight blocks, never more). If `pool_hole`
returns null, one knows *at once* at design time that eight simultaneous messages are
the limit --- and can choose the number deliberately.

\begin{hinweis}[Pool size is a design decision]
The number of blocks (\texttt{POOL\_N}) is no side matter but a deliberate upper
bound: “This many simultaneous operations I allow.” It forces one to think about the
\emph{worst case} --- how many messages can really be open at once? --- and makes it
\emph{visible} and \emph{bounded}. Exactly this limitation, which \texttt{malloc}
obscures, is an advantage in firmware: a device whose limits are fixed behaves
predictably even under load.
\end{hinweis}

\begin{aufgabe}[Ring buffer or pool?]
You receive messages of variable length over UART and want to cache them for later
processing. When is a \emph{ring buffer} (Chapter 52) the right tool, when a
\emph{pool}? Design the combination for the case “up to 4 messages in processing at
once, each up to 64 bytes”.
\end{aufgabe}

\begin{loesung}
A \textbf{ring buffer} suits a \emph{stream} of bytes or like elements that are
processed in \emph{order} (first in, first out) --- ideal for the raw UART receive. A
\textbf{pool} suits when one wants to hold several \emph{objects} at once and free them
in \emph{arbitrary} order --- ideal for “several messages in processing”. The
combination for the named case: a \emph{ring buffer} takes the raw bytes from the UART
ISR (decouples fast/slow). The main loop pulls complete messages from it,
\emph{fetches} a 64-byte block from a \emph{pool} with \texttt{POOL\_N = 4} for each,
copies the message into it and lines the block up in a processing list. Once a message
is fully processed, it \emph{gives} its block \emph{back}. Thus the ring buffer carries
the \emph{flow}, the pool the \emph{simultaneous holding} --- and both together get by
entirely without \texttt{malloc}, with a firmly known maximum consumption ($64 \times
4$ bytes plus ring buffer). That is the standard scaffolding of serious communication
firmware.
\end{loesung}

With static memory and pools we keep the consumption under control --- predictable and
bounded. Another core competence of serious firmware is the *computing with signals*:
smoothing measured values, filtering, freeing them of noise. To the digital filters
that accomplish this, the next chapter is devoted.
