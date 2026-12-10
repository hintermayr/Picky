# 16 Structs and Registers: Things with Names

\epigraph{“A register without a name is a phone number without a contact.”}{--- Mammut}

Numbers, bits, pointers, arrays --- we lack one last tool to bundle what belongs
together: the `struct`. It gathers several values under one roof and gives each a
name. For the embedded world it has, beyond that, a special meaning, for with it
the manufacturer headers map the registers of the hardware in such a way that you
can call individual bits by name instead of juggling masks.

## Values under one roof

A `struct` groups named fields:

```c
typedef struct {
    uint16_t roh;        /* raw ADC value */
    int16_t  grad_zehntel; /* temperature in 1/10 °C */
    uint8_t  gueltig;    /* 1 = freshly measured */
} messung_t;

messung_t m;
m.roh = 512;
m.grad_zehntel = 234;    /* 23.4 °C */
```

The dot `.` accesses a field. Instead of passing three loose variables around, you
now have *one* structure `m` that belongs together and can travel through functions
together. The `typedef` in front of it spares you from writing `struct` everywhere
later --- you simply say `messung_t`.

\begin{hinweis}[Pointer to struct: the arrow]
If you have a pointer to a \texttt{struct} --- say because a function is to change
it --- you use, instead of the dot, the arrow \texttt{->}:
\texttt{void markiere(messung\_t *mp)\{ mp->gueltig = 1; \}}. \texttt{mp->gueltig}
is just the convenient notation for \texttt{(*mp).gueltig}: "follow the pointer,
then take the field". In firmware you almost always pass \texttt{struct}s around by
pointer, so as not to copy them --- the arrow is therefore everywhere.
\end{hinweis}

## How registers come to have names

Now to the real point. Recall Chapter 12: to set a single bit in a register, we
wrote `LATB |= (1 << 0)`. That works, but it is not exactly telling. The
manufacturer headers offer a more readable form, and it rests on `struct`s --- more
precisely on a variant called a *bit field*, in which you prescribe a field's bit
width:

```c
/* this is (in essence) how the manufacturer header defines the register LATB: */
typedef union {
    uint8_t LATB;              /* the whole byte at once */
    struct {
        unsigned LATB0 : 1;   /* bit 0, a single bit */
        unsigned LATB1 : 1;   /* bit 1 */
        /* ... up to LATB7 */
    };
} LATBbits_t;
```

Behind this lies yet a second idea, the *union*: it lays several views over the
*same* memory. Here the whole byte `LATB` and the eight individual bits
`LATB0`…`LATB7` lie at the same address --- so you can address the register either
as a whole or bit by bit. With that, the cryptic mask becomes a name:

```c
LATBbits.LATB0 = 1;    /* RB0 to high — readable like an assignment */
LATB = 0x00;           /* or the whole byte at once                 */
```

\begin{hinweis}[Both ways are right]
The named form (\texttt{LATBbits.LATB0 = 1}) is readable, but bound to the family
--- the names appear that way only in its header. The raw form (\texttt{LATB |= 1})
is the same everywhere. The Picky HAL deliberately chooses the raw, portable form
under the hood and offers telling macros over it
(\texttt{HAL\_PIN\_TOGGLE(B,0)}) --- the best of both worlds: readable \emph{and}
cross-family.
\end{hinweis}

## Bit fields with good judgment

Bit fields are elegant, but not free. The language leaves the compiler freedom in
how it arranges and pads bits; between families and compilers this can differ. For
the *hardware* registers this is no problem, because the manufacturer's headers fit
exactly to its compiler. In your *own* data structures, however --- say to bundle
flags space-savingly --- you should use bit fields with deliberation, and when in
doubt work rather with explicit masks, which you control completely.

\begin{hinweis}[struct for order, mask for control]
Take \texttt{struct}s to bundle related \emph{data} (measurements, states,
configurations). Take the manufacturer's bit-field headers when you want to address
\emph{a named register bit} readably. And take raw masks (\texttt{\&}, \texttt{|},
\texttt{\^{}}) when you need full control and portability --- just as the HAL does.
\end{hinweis}

\begin{werkstatt}[Reading a status register]
Suppose a sensor delivers its status byte, in which individual bits mean something:
bit 0 = data ready, bit 1 = error, bits 4–7 = error code. Design two ways to
evaluate it:

\begin{enumerate}
  \item With \textbf{masks}: how do you check "data ready"? How "error"? How do you
        extract the error code? (Chapter 12 helps.)
  \item With your own \textbf{bit-field struct}: what would it look like, and how
        would the evaluation then read?
  \item Which of the two forms would you prefer in portable code --- and why?
\end{enumerate}

Both ways reach the goal; the difference is readability against portability. To
make this trade-off consciously --- instead of blindly following a habit --- is a
sign of maturity in dealing with C.
\end{werkstatt}

We now have the full vocabulary of the language for the hardware together. But two
notions have been brushed again and again in the last chapters, yet never
illuminated: `volatile` --- the keyword without which register accesses become
unreliable --- and the preprocessor, which sets the switches through `#define` and
`#if` before the compiler even begins. The next chapter belongs to them.
