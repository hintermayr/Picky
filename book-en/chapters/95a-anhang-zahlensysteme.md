# Appendix G: Number Systems and Bit Operations

Firmware reckons constantly with bits, bytes, hexadecimal numbers and signs. This appendix sums up
that arithmetic compactly --- to look up when, while reading a register value or a
bit mask, the thread snaps. The thorough introduction is in Chapters 11 and 12.

## Decimal, binary, hexadecimal

The same number, three notations. Hexadecimal is popular in firmware, because *one* hex digit
maps exactly *four* bits (one *nibble*) --- one sees the bits almost directly:

```
Decimal   Binary       Hex     in C
   0       0000 0000    0x00    0 or 0x00
  10       0000 1010    0x0A    10 or 0x0A
  15       0000 1111    0x0F    0x0F
  16       0001 0000    0x10    0x10
 128       1000 0000    0x80    0x80   (bit 7)
 170       1010 1010    0xAA    0xAA
 255       1111 1111    0xFF    0xFF   (all 8 bits)
```

Memory aids: \texttt{0xFF} = 255 = all eight bits of a byte set; \texttt{0x80} = 128 = only the
highest bit (bit 7); \texttt{0x0F} masks the lower nibble, \texttt{0xF0} the upper. In C
one writes binary constants as \texttt{0b1010} (on many compilers), hex as \texttt{0x…}, and
the suffix \texttt{u} (\texttt{0xFFu}) makes the constant \emph{unsigned}.

## The powers of two

Almost all bit arithmetic turns on powers of two. Knowing the first ones by heart saves much
looking up:

```
 2^0 = 1       2^4 = 16       2^8  = 256
 2^1 = 2       2^5 = 32       2^10 = 1024  ("1 K")
 2^2 = 4       2^6 = 64       2^16 = 65536  (uint16_t range)
 2^3 = 8       2^7 = 128      2^32 = 4294967296 (uint32_t)
```

A \texttt{uint}$n$ holds values from 0 to $2^n - 1$. Hence: \texttt{uint8\_t} 0\dots255,
\texttt{uint16\_t} 0\dots65535, \texttt{uint32\_t} 0\dots about 4,29 billion. That is the basis
of every overflow consideration (Chapter 11).

## Sign: two's complement

Negative numbers C represents in *two's complement*: the highest bit is the sign (1 =
negative), and $-x$ is formed by flipping all bits and adding 1. With 8 bits:

```
  0000 0001 =  +1
  0000 0000 =   0
  1111 1111 =  -1    (all bits flipped from 0, +1)
  1000 0000 = -128   (smallest int8_t number)
  0111 1111 = +127   (largest int8_t number)
```

An \texttt{int8\_t} thus ranges from $-128$ to $+127$, an \texttt{int16\_t} from $-32768$ to
$+32767$. Signed overflow (beyond $+127$) is in C *undefined* --- unlike the
unsigned, which cleanly reckons modulo (Chapter 11). Therefore: for pure counters and registers always
take *unsigned*.

## The bit operations in C

```c
a & b     /* AND:  bit in the result 1 if 1 in BOTH       -> masking        */
a | b     /* OR:   bit 1 if 1 in AT LEAST ONE             -> setting bits    */
a ^ b     /* XOR:  bit 1 if the two DIFFER                -> flipping bits   */
~a        /* NOT:  flip all bits                          -> negate a mask   */
a << n    /* shift left (= * 2^n)                         -> bit to position */
a >> n    /* shift right (= / 2^n, unsigned)                                 */
```

From this follow the four basic grips of register work (Chapter 12):

```c
reg |=  (1u << n);     /* SET bit n,     others untouched */
reg &= ~(1u << n);     /* CLEAR bit n,   others untouched */
reg ^=  (1u << n);     /* FLIP bit n,    others untouched */
if (reg & (1u << n))   /* TEST bit n (true if set)        */
```

And masking several bits at once:

```c
wert &= 0x0F;                 /* keep only the lower nibble            */
wert = (wert & ~0x30) | 0x20; /* set bits 4-5 to the value 0b10        */
```

## Useful bit tricks

A few classic tricks that recur constantly in firmware --- brief, tried, and valid on every
chip:

```c
/* Is n a power of two? (n>0)  -> exactly one bit set                 */
bool ist_2er_potenz(uint16_t n) { return n != 0u && (n & (n - 1u)) == 0u; }

/* Remainder modulo a power of two N (instead of costly %)            */
rest = index & (N - 1u);          /* only valid if N is a power of two! */

/* Low and high nibble of a byte                                      */
lo = b & 0x0Fu;                   /* lower 4 bits                      */
hi = (b >> 4) & 0x0Fu;            /* bring the upper 4 bits down       */

/* Swap two nibbles (0xAB -> 0xBA)                                    */
b = (uint8_t)((b << 4) | (b >> 4));

/* Set a bit at position p to the value v (0/1), rest untouched       */
reg = (reg & ~(1u << p)) | ((uint16_t)(v & 1u) << p);

/* Count the set bits (population count), plain and portable          */
uint8_t anzahl = 0;
for (uint16_t m = wert; m; m &= (m - 1u)) { anzahl++; }  /* m&(m-1) clears the lowest 1-bit */

/* Swap two values without a helper variable (XOR trick; a and b != same cell) */
a ^= b;  b ^= a;  a ^= b;
```

The recurring core is \texttt{n \& (n - 1)}: subtracting 1 flips the lowest set
bit and all the zeros below it; the AND with the original thus \emph{clears} exactly the lowest
1-bit. From this follow two tricks at once --- the power test (afterward the result is zero if only
one bit was there) and the bit counting (repeat as often as needed until nothing is left).

\begin{hinweis}[Use tricks sparingly and with a comment]
Bit tricks are elegant, but also opaque --- \texttt{n \& (n-1)} does not read of itself.
Use them where they measurably buy something (a hot loop, a ring-buffer index),
and \emph{always} write a comment with them that explains the \emph{why} (Chapter 88). A
clever one-liner without explanation is for the next reader --- or for you a year from now --- a
riddle. Readable, well-named code wins in case of doubt against the tricky; the trick must earn
its place through real benefit.
\end{hinweis}

\begin{hinweis}[Shift and mask instead of multiply and divide]
On a chip without a fast multiplier, \texttt{x << 3} (times 8) and \texttt{x >{}> 2}
(divided by 4, unsigned) are many times cheaper than \texttt{x * 8} and \texttt{x / 4} ---
the compiler does this on its own for powers of two (Chapter 65), but it helps to see it.
Likewise \texttt{x \& (N-1)} replaces the operation \texttt{x \% N} when \texttt{N} is a power of
two --- the reason ring buffers like to have a power-of-two size (Chapter 52). Bit arithmetic
is the language in which the little processor reckons the fastest.
\end{hinweis}
