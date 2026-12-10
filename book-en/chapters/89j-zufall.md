# 89j Randomness on the Microcontroller

\epigraph{“A computer is the most orderly machine in the world. Coaxing randomness out of it is a small art.”}{--- Mammut}

Sometimes firmware needs a value that is *not* predictable: a random wait time so that
two devices do not forever transmit at the same moment; a unique identifier; a game element; a
cryptographic key. But a microcontroller is a *deterministic* machine --- given the same state it always does
exactly the same thing. So where to take the randomness from? This chapter shows the
levels, from cheap-and-sufficient to genuine-and-costly, and --- more important --- *when* each one suffices.

## Pseudorandomness: computed, but sufficient

For most purposes a *pseudorandom generator* (PRNG) suffices: a formula that from a
starting value (*seed*) produces a long, random-*looking* sequence. It is not truly random
--- given the same starting value the same sequence comes out ---, but for wait times, spread, or games that
is perfectly enough. A classic, tiny PRNG is the *linear feedback shift register* (LFSR):

```c
/* 16-bit LFSR: one shift + a few XORs, produces a long sequence */
static uint16_t zustand = 0xACE1;   /* seed != 0 */

uint16_t rand_lfsr(void) {
    uint16_t bit = ((zustand >> 0) ^ (zustand >> 2)
                  ^ (zustand >> 3) ^ (zustand >> 5)) & 1u;
    zustand = (zustand >> 1) | (bit << 15);
    return zustand;
}
```

That costs only a few shift and XOR operations --- randomness hardly comes cheaper (it is the same
mathematics that also produces CRC checksums, Chapter 71).

\begin{hinweis}[The starting value must not always be the same]
A PRNG with a \emph{fixed} starting value delivers the \emph{same} sequence after every power-up --- the
“random” wait time would be identical on all devices and at every start, and two devices would collide
yet again. You must start (\emph{seed}) the generator with something \emph{changing}: the
state of a free-running timer at the moment of the first keypress, a stored number counted up at
every start in the NVM, or --- best of all --- a true random value (see below).
Without a good starting value the best PRNG is worthless. This is the most common randomness error of all.
\end{hinweis}

## True randomness: from the noise of the world

Where *unpredictability* matters --- above all with security, keys, unique
identifiers ---, pseudorandomness does not suffice; an attacker who knows the formula and the starting value predicts
everything. Then you need *true* randomness from a physical source (*entropy*):

- **Noise of the ADC:** The lowest bits of an ADC measurement at an open or noisy
  input flicker randomly (Chapter 80). If you collect many such low-order bits, you gain
  real entropy --- slowly, but genuine.
- **Hardware random generator (TRNG):** Some modern PICs/PIC32 have a built-in
  noise generator that delivers true random bytes on demand --- the cleanest source, where present.
- **Timing jitter:** the exact time between independent events (keypresses,
  interrupt instants relative to a fast counter).

Common practice combines both: you gain from a physical source enough entropy for
a *good starting value* and from it produce, with a fast PRNG, the many values needed.

\begin{aufgabe}[Which randomness for what?]
Decide and justify for three cases whether a simple PRNG suffices or true randomness is needed
: (a) a random backoff wait time of 0--50\,ms so that several radio nodes do not transmit
at the same time; (b) a secret key with which a device verifies the signatures of its firmware updates; (c) the
starting position of an opponent in a small skill game on a display device.
\end{aufgabe}

\begin{loesung}
\textbf{(a) A PRNG suffices --- but well seeded.} The point is only that the nodes choose \emph{different}
wait times, not that an attacker cannot predict them. An LFSR suffices; the
\emph{starting value} must however be different per device (e.g.\ from the unique serial number or
some ADC noise), otherwise all roll the same and keep colliding. \textbf{(b) True randomness
mandatory.} A cryptographic key must \emph{never} be predictable --- if an attacker knows
the PRNG formula and the starting value, he reconstructs the key and can sign forged firmware
. Here you need true entropy (TRNG or carefully collected ADC/jitter noise),
and the key must be stored securely (Chapter 70, 89d). Pseudorandomness would be a
dangerous error here. \textbf{(c) A PRNG suffices entirely.} A game opponent need only appear “surprising”
; whether an ingenious player could in theory predict the pattern is immaterial. A
simple LFSR seeded with the timer state at the first keypress is perfect --- true randomness
would be wasted effort here. \textbf{The lesson:} The question is never “how random?”, but
“what happens if someone predicts it?”. If the answer is “nothing bad” (a, c), a
well-seeded PRNG suffices; if it is “a security breach” (b), it must be true randomness. Effort
as needed --- the same principle as throughout the whole book.
\end{loesung}

Randomness, tables, a command interpreter --- all of them techniques that move a value *into* or *out of* the
device. One last one belongs here: *outputting* an analog value, not just reading it in. That is the
subject of the closing chapter of this part.
