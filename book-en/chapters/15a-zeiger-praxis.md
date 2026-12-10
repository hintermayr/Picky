# 15a Pointers in Practice: Mastering Addresses

\epigraph{“A pointer is not a value --- it is a path to a value. Never confuse the two.”}{--- Mammut}

Pointers are the key tool of close-to-the-metal programming and at the same time the
most frequent source of baffling bugs. Chapter 15 laid the groundwork: a pointer
holds an *address*. In this chapter we turn that into craft --- we address hardware
through pointers, compute with them, pass them around functions, and learn where
they bite. Nowhere does understanding pay off as immediately as here.

## The idea in one picture

A pointer is a variable whose content is an *address*. The star `*` follows that
address to the actual value (*dereferencing*); the ampersand `&`, conversely,
yields the address of a variable.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  zelle/.style={draw=pickyGray, minimum width=16mm, minimum height=9mm},
  adr/.style={pickyGray, font=\scriptsize}]
  \node[zelle, fill=codeBg] (p) at (0,0) {\texttt{0x1F4}};
  \node[adr, above=0.5mm of p] {\texttt{p} (pointer)};
  \node[adr, below=0.5mm of p] {\scriptsize sits at 0x100};
  \node[zelle, fill=pickyAccent!14] (v) at (5,0) {\texttt{42}};
  \node[adr, above=0.5mm of v] {\texttt{wert}};
  \node[adr, below=0.5mm of v] {\scriptsize sits at 0x1F4};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (p.east) to[bend left=18] node[above, pickyAccentD, font=\scriptsize]{\texttt{*p} follows here} (v.west);
\end{tikzpicture}
\caption{\texttt{p} contains the address \texttt{0x1F4}; there sits \texttt{wert = 42}. \texttt{*p} reads the 42, \texttt{p} itself is the 0x1F4.}
\end{figure}

This double meaning --- the pointer *is* an address, yet *points to* a value --- is
the whole source of the confusion. Train the reflex: `p` is the path, `*p` is the
destination. Whoever keeps the two cleanly apart has half understood pointers.

## Pointers to registers: hardware as a variable

Here the power shows itself in the embedded world. A hardware register *is* a memory
cell at a fixed address. A pointer to exactly that address makes the register into
an ordinary variable --- this is exactly how the manufacturer headers and the HAL
reach hardware:

```c
/* Suppose the port latch LATB sits at address 0x0F81 (device-specific). */
volatile uint8_t *latb = (volatile uint8_t *)0x0F81;

*latb |= (1u << 0);   /* set bit 0 -- writes straight into the register */
```

Two things are decisive. The conversion `(volatile uint8_t *)0x0F81` says: "Treat
the number 0x0F81 as the address of a byte." And the `volatile` (Chapter 17)
forbids the compiler to optimize the access away --- indispensable, because a
register can change from the outside. Without pointers, hardware would be
unreachable; with them, it becomes a variable.

\begin{hinweis}[The three spellings of the same access]
\texttt{LATB}, \texttt{(*latb)}, and \texttt{LATBbits.LATB0} often mean the same
cell. The name \texttt{LATB} from the manufacturer header \emph{is}, at its core,
exactly such a \texttt{volatile} access placed at a fixed address, only hidden
behind a macro. Whoever sees through this understands why \texttt{LATB |= 1} and
the pointer access are identical --- and why \texttt{volatile} must never be
missing there.
\end{hinweis}

## Pointer arithmetic: steps in element sizes

If you add a number to a pointer, it jumps *not* by that many bytes, but by that
many *elements*. `p + 1` points to the next element of the type that `p` refers to
--- so with a `uint16_t *` two bytes further, with a `uint32_t *` four. The compiler
figures the element size in silently:

```c
uint16_t messwerte[4] = {10, 20, 30, 40};
uint16_t *p = messwerte;   /* points to messwerte[0] */

uint16_t a = *p;           /* 10            */
uint16_t b = *(p + 2);     /* 30 -- two elements further, not two bytes */
p++;                       /* p now points to messwerte[1] */
```

That is why `messwerte[i]` and `*(messwerte + i)` are exactly the same thing in C
--- the array bracket is just a convenient notation for pointer arithmetic. An
array "decays" when used into a pointer to its first element; this closeness of
array and pointer is a core piece of C.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  zc/.style={draw=pickyGray, minimum width=14mm, minimum height=9mm, fill=codeBg}]
  \foreach \i/\v in {0/10,1/20,2/30,3/40} {
    \node[zc] (e\i) at (\i*14mm,0) {\texttt{\v}};
    \node[pickyGray, font=\scriptsize, below=0.5mm of e\i] {\texttt{[\i]}};
  }
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] (e0.north) ++(0,6mm) -- node[above,pickyAccentD,font=\scriptsize]{\texttt{p}} (e0.north);
  \draw[-{Stealth[length=2mm]}, pickyAccent, line width=0.8pt] (e2.north) ++(0,6mm) -- node[above,pickyAccent,font=\scriptsize]{\texttt{p+2}} (e2.north);
\end{tikzpicture}
\caption{\texttt{p+2} jumps two \emph{elements} further --- the compiler knows the element size and figures it in.}
\end{figure}

## Function pointers: passing behavior around

A pointer can refer not only to data, but also to *code* --- to the beginning of a
function. With a *function pointer* you pass behavior around as a value: the basis
of *callbacks* and of tables that call a different function depending on the
situation.

```c
typedef void (*handler_t)(uint8_t);   /* pointer to: function(uint8_t)->void */

void bei_taste(uint8_t code)  { /* ... */ }
void bei_timer(uint8_t code)  { /* ... */ }

/* A table of behavior -- instead of a long switch chain: */
handler_t tabelle[2] = { bei_taste, bei_timer };

void ereignis(uint8_t quelle, uint8_t code) {
    tabelle[quelle](code);            /* calls the matching function */
}
```

Instead of a growing `switch` statement, a table selects the behavior via an index
--- fast, compact, and extensible. In firmware this appears as the interrupt vector
table, as a state machine (Chapter 51), or as a driver interface.

\begin{hinweis}[Function pointers in the flash of the small ones]
On the Harvard PICs (Chapter 18), code lives in \emph{program memory}, data in RAM
--- separate worlds. A function pointer therefore points into program memory, a
data pointer into RAM; they are \emph{not} interchangeable. The compiler keeps them
apart, but it explains why on small PICs you cannot simply aim a data pointer at
code --- the address spaces are physically different.
\end{hinweis}

## Where pointers bite

The same power that makes hardware reachable does damage when you steer it wrongly.
The three classic bugs:

- **The null pointer.** A pointer that points to nothing carries the value `NULL`.
  Reading or writing `*NULL` is a bug --- on a PC a crash, on a PIC often a silent
  write access to address 0, where an important register may lie.
  *Check pointers before you follow them.*
- **The wild pointer.** A pointer that was never set to anything valid, or that
  points to already-freed memory (*dangling*). Following it reads or overwrites
  foreign data --- the classic, hard-to-find firmware bug.
- **The edge of the array.** Pointer arithmetic knows no bounds: `p + 100` on an
  array of length 4 points somewhere. C does not check this. Writing past the edge
  silently spoils neighboring data.

\begin{hinweis}[\texttt{const} as self-protection]
If a function only wants to \emph{read} through a pointer, you write
\texttt{const}: \texttt{void drucke(const char *s)}. That tells the compiler --- and
every reader --- that \texttt{s} is not changed, and lets it report every
accidental write access as an error. \texttt{const} costs nothing at runtime and
catches a whole class of bugs at compile time. In good firmware, every read-only
pointer is a \texttt{const} pointer.
\end{hinweis}

\begin{aufgabe}[Filling a buffer through a pointer]
Write \texttt{uint8\_t hex\_ausgeben(char *ziel, uint8\_t wert)}, which writes the
value as two hex digits into \texttt{ziel} (such as \texttt{"3F"}) and returns the
number of characters written. Use pure pointer arithmetic, no \texttt{printf}. What
must the caller guarantee about \texttt{ziel} --- and why is \emph{that} the most
dangerous spot in the whole function?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
uint8_t hex_ausgeben(char *ziel, uint8_t wert) {
    const char *ziffern = "0123456789ABCDEF";
    *ziel++ = ziffern[(wert >> 4) & 0x0F];   /* upper nibble  */
    *ziel++ = ziffern[wert & 0x0F];          /* lower nibble */
    return 2;
}
\end{verbatim}
\texttt{*ziel++} writes and advances the pointer --- pointer arithmetic in its
purest form. The caller must guarantee that \texttt{ziel} points to \emph{at least
two} (better three, with room for a terminating \texttt{'\textbackslash 0'})
writable bytes. That is exactly the most dangerous spot: the function \emph{cannot
check it}. A too-short buffer leads to a write access past the edge --- and C says
not a word. That is why you document the required buffer size for every such
function, and why experienced firmware often passes the size along as an additional
argument (\texttt{hex\_ausgeben(char *ziel, size\_t platz, ...)}), to guard the edge
itself. The pointer gives power; knowing the bound is the duty that comes with it.
\end{loesung}

With pointers we master addresses --- data *and* code. One question remains open:
how do you bundle several related registers or values into *one* structure? How do
you lay a whole register group as a named structure over an address? That is the
task of the `struct`, to which the next chapter is devoted --- and there pointers
and structures come together to describe the hardware most readably.
