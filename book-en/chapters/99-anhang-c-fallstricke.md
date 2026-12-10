# Appendix L: C Pitfalls Cheat Sheet

The language C gives the programmer much freedom --- and with it many occasions to trip
himself up. This appendix gathers the pitfalls that strike most often in firmware,
each with the problem, an example and the remedy. They are explained scattered over the whole book;
here they stand bundled for looking up (above all Chapters 11, 12, 17, 66).

## Integer traps

**Signed overflow is undefined.** If a `signed int` runs over its range,
the result in C is *undefined* (the compiler may do anything) --- with the `unsigned`,
by contrast, C reckons cleanly modulo. That is why, for counters, registers and bit work, one should *always* take `unsigned`.

```c
int8_t  a = 127; a++;   /* UNDEFINED (not guaranteed -128)          */
uint8_t b = 255; b++;   /* defined: becomes 0 (modulo 256)          */
```

**Silent truncation on assignment.** A wide value written into a narrower type
loses the upper bits --- without a warning, if one does not watch out.

```c
uint16_t gross = 300;
uint8_t  klein = gross;   /* klein is 44 (300 - 256), not 300!       */
```

**Integer promotion changes intermediate types.** In expressions, narrow types (`uint8_t`) are first
*promoted* to `int`, before the arithmetic is done. That surprises with multiplication and shifting:

```c
uint8_t x = 200, y = 200;
uint16_t p = x * y;       /* x,y become int -> 40000 fits (good)     */
uint8_t  q = x * y;       /* 40000 then truncated to uint8_t -> junk */
```

Rule of thumb: place the *result* in a type that is wide enough, and if needed cast explicitly
(`(uint16_t)x * y`), so that the intermediate value does not overflow.

**Division by zero and modulo by zero** crash or deliver nonsense --- always check the divisor
beforehand against zero (Chapter 43).

## Comparison and logic

**`=` instead of `==` in a condition.** An assignment in the condition is almost always a typo
for the comparison --- and the compiler accepts it without complaint (MISRA forbids it, Chapter 66).

```c
if (status = READY) { … }   /* ASSIGNMENT, always true (if != 0)!   */
if (status == READY) { … }  /* meant: comparison                    */
```

**Sign comparison `unsigned < 0`.** An `unsigned` is never negative --- a `while (i >= 0)` with
`unsigned i` runs *endlessly*, because `i` after 0 wraps to a huge number instead of becoming negative.

**Comparing floating-point for equality.** `if (x == 0.1f)` almost always goes wrong, because 0.1 in
binary format is not exactly representable. One compares with a small tolerance --- or better:
reckons in fixed-point (Chapter 53).

## Pointers and memory

**Uninitialized variable / wild pointer.** A local variable has, without assignment, a
*random* value; a pointer to it points somewhere. Always initialize.

**Buffer without a bounds check.** To write into an array past its end (classically on
reading inputs) overwrites neighboring data --- the buffer overflow, the mother of many crashes
(Chapters 43, 72, 89h). Check the bound *before* writing.

**Returning a pointer to a local variable.** A local variable exists only as long as the function
runs; a pointer to it is invalid after the return.

```c
char *name(void) { char buf[8] = "PIC"; return buf; } /* WRONG: buf is gone */
```

## The `volatile` chapter

**`volatile` forgotten.** A variable that is used by an ISR \emph{and} by the main program,
or a hardware register, must be `volatile` --- otherwise the optimizer “remembers” an old
value and never sees the change (Chapters 17, 65). The most classic of all firmware errors:

```c
uint8_t flag;                       /* ISR sets flag */
while (!flag) { }                   /* without volatile, possibly an endless loop */
volatile uint8_t flag;              /* right */
```

**`volatile` alone does not make atomic.** A `volatile uint16_t` that the ISR changes, the
main part can read *half old, half new* (two byte accesses). For multi-byte values, on reading briefly disable the
interrupts or take a snapshot (Chapter 22).

## Preprocessor

**Macro arguments without parentheses.** A macro replaces text, not values --- missing parentheses lead
to a wrong order of computation:

```c
#define QUAD(x)  x*x
QUAD(1+2)   /* becomes 1+2*1+2 = 5, not 9!                           */
#define QUAD(x) ((x)*(x))   /* right: each substitution parenthesized */
```

\begin{hinweis}[The compiler is your first checker]
Almost every one of these pitfalls is reported by a compiler with \emph{warnings switched on}
(\texttt{-Wall -Wextra}) or a static checker, before it does damage
(Chapters 44, 66). Whoever ignores warnings or silences them forgoes the cheapest
bug finder there is. Treat warnings as errors --- then the machine catches the
most of these traps before they strike in the field.
\end{hinweis}

With this cheat sheet the book closes. From the first blinking LED over every interface,
every family, every tool, up to the finished product and its pitfalls, we have taken the whole
way. What remains is the doing --- and the certainty that every error that comes has already
met someone before and has a cause that one can find. Exactly that turns the one
reading into one who writes firmware. Enjoy the journey --- by Mammut.
