# 12 Expressions and Bits: the currency of the machine

\epigraph{“Whoever can shift bits speaks the mother tongue of the processor.”}{--- Mammut}

In the last chapter we regarded numbers as a whole. Now we take them apart. For on
the microcontroller the single *bit* is no triviality but the actual currency: every
register is a collection of bits, each of them a tiny switch with its own meaning.
Whoever writes firmware spends a large part of their time setting, clearing,
tipping, and querying individual bits. This chapter makes you sure in it.

## The four basic grips

C offers a handful of *bitwise* operators, and with them every bit can be addressed
purposefully. Picture a byte as eight switches, numbered from the right (bit 0) to
the left (bit 7):

```c
uint8_t r = 0b00000000;   /* all eight switches off */

r |=  (1 << 3);           /* SET bit 3    -> 0b00001000 */
r &= ~(1 << 3);           /* CLEAR bit 3  -> 0b00000000 */
r ^=  (1 << 3);           /* TIP bit 3    -> toggle */
uint8_t b = (r >> 3) & 1; /* READ bit 3   -> 0 or 1   */
```

These four lines are half the craft. Let us read them exactly:

- **Setting** with `|=` (OR): `(1 << 3)` produces a byte in which only bit 3 is set
  (`0b00001000`). An OR with it switches exactly this bit on and leaves all others
  untouched.
- **Clearing** with `&= ~`: `~(1 << 3)` is the opposite --- all bits set except bit
  3. An AND with it leaves everything standing, only bit 3 is switched off.
- **Tipping** with `^=` (XOR): toggles bit 3 --- was it on, it is now off, and the
  other way around. Exactly that is what our blink program does with the LED.
- **Reading**: shift bit 3 all the way to the right (`>> 3`) and mask out everything
  else with `& 1`. What remains is 0 or 1.

\begin{hinweis}[The mask is the key]
\texttt{(1 << n)} is called a \emph{bitmask}: a pattern that marks exactly the bits
in question. The whole bit craft consists in building the right mask and applying it
with the right operator (\texttt{|}, \texttt{\&}, \texttt{\^{}}). Several bits at
once? \texttt{(1<<2)|(1<<5)} marks bit 2 and 5 at the same time.
\end{hinweis}

## Why the clearing looks the way it looks

The `&= ~(1 << 3)` confuses newcomers most, so a close look is worthwhile. One wants
to clear *one* bit without touching the others. The AND operator (`&`) has the
property: a bit stays 1 only when *both* sides are 1. So if one builds a mask that is
1 everywhere *except* at the target place, all bits are preserved --- only the target
bit is ANDed with a 0 and thereby cleared.

Exactly this mask the tilde `~` delivers (bitwise NOT): it tips every bit of
`(1 << 3)` --- from `0b00001000` becomes `0b11110111`. AND a byte with it, and
everything survives, only bit 3 falls. This pattern --- *inverted mask and AND* --- is
one of the most used in all firmware.

\begin{hinweis}[Shift, do not count]
\texttt{(1 << n)} is almost always more readable and faster than a written-out
constant like \texttt{0x08}. It tells the reader directly: "bit number \texttt{n}."
And if the bit number does once change, one changes a number, not an impenetrable
hex pattern.
\end{hinweis}

## Registers are just bytes with a side effect

Remember Chapter 3: a register is a memory cell wired to the hardware. Everything we
have just learned is applied directly to it. If one wants to switch pin RB3 to
output, one clears bit 3 in the direction register; if one wants to set it high, one
sets bit 3 in the output register:

```c
TRISB &= ~(1 << 3);   /* RB3 becomes output (clear TRIS bit) */
LATB  |=  (1 << 3);   /* RB3 high                             */
LATB  &= ~(1 << 3);   /* RB3 low                              */
LATB  ^=  (1 << 3);   /* RB3 toggle                           */
```

That is, line for line, the same as above --- only that the side effect this time
moves a physical leg. Exactly for this reason the bit craft is so central: it *is*
the language in which one speaks with the hardware. Every HAL macro we use resolves
in the end into such lines.

## Shifting as arithmetic

The shift operators `<<` and `>>` do even more than build masks: they are also a fast
form of multiplication and division by powers of two. A left shift by one doubles, a
right shift halves:

```c
uint16_t x = 50;
uint16_t twice  = x << 1;   /* 100  — times 2  */
uint16_t eighth = x >> 3;   /* 6    — by 8 (integer, remainder falls away) */
```

On a small PIC that knows no fast multiplication, a shift is often considerably
cheaper than a real multiplication. Good compilers use that of their own accord, but
to know that `× 8` is the same as `<< 3` helps in understanding code and in
optimizing tight loops.

\begin{werkstatt}[Bit gymnastics]
Solve these little tasks in your head or on paper. Let
\texttt{uint8\_t r = 0b10100101;} be given.

\begin{enumerate}
  \item What value does \texttt{r \& (1 << 0)} have --- is bit 0 set?
  \item Write the expression that \emph{sets} bits 1 and 6 without changing the
        others.
  \item Write the expression that inverts \emph{all} bits of \texttt{r}.
  \item How does one check with a single mask whether \emph{any} of the lower four
        bits is set?
  \item What does \texttt{(r >> 4) \& 0x0F} yield --- and what is this pattern good for?
\end{enumerate}

The last point extracts the upper half-byte (\emph{nibble}) --- a grip one needs
constantly when taking status registers apart. Whoever solves these five tasks surely
has learned the mother tongue of the processor.
\end{werkstatt}

With numbers and bits we have the building blocks of every expression together. But a
program is more than a sequence of computations --- it makes decisions and repeats
things. In the next chapter it is about control flow: about `if`, `for`, and `while`,
and about how the eternal loop `for (;;)` becomes the heartbeat of every firmware.
