# 2 The Birth of C

\epigraph{“C is a language that was not designed, but grew.”}{--- Dennis Ritchie, in spirit}

Every language has a birthplace, and the birthplace of C is an open-plan office
of the Bell Telephone Laboratories in Murray Hill, New Jersey, in the last years
of the 1960s. There some of the sharpest minds of their time worked on an
ambitious project named *Multics* --- an operating system that was meant to
deliver computing time as naturally as the power station delivers electricity.
Multics was visionary, overloaded, and too late. In 1969 Bell Labs pulled the
plug and got out. The engineers who had worked on it suddenly stood there without
a great project --- and with the burning wish to do it better, but smaller.

One of them was Ken Thompson. In the basement he found a little-used machine, a
DEC PDP-7, a device with barely a few thousand words of memory and a round
cathode-ray screen. In truth Thompson only wanted to keep running a game he had
written: *Space Travel*, a simulation of the solar system. But to let the game
run comfortably it needed a file system, an editor, a way to handle processes ---
in short: an operating system. And so, almost in passing, out of the wish to play
in peace, arose the system that would change the world. A colleague, Brian
Kernighan, proposed the name: *Unix* --- a wry pun aimed at the oversized Multics.

## A language for an operating system

Unix was at first written in assembler, the language of the bare machine
instructions. Assembler is powerful but merciless: every line holds for exactly
one type of processor, and whoever wants to bring the system onto a new machine
rewrites everything. Thompson wanted a higher-level language, one that would take
off his hands the tedious bookkeeping of registers and addresses without tearing
away his control.

He reached for a language that came from England: *BCPL*, created in 1967 by
Martin Richards, itself a simplification of the still older *CPL*. BCPL was lean
and knew only a single data type --- the machine word. For the cramped PDP-7 even
BCPL was still too big, so Thompson whittled himself a stripped-down variant of it
and called it simply *B*. B knew, like its forebear, only a single thing: the
word. No characters, no integers of different widths, no floating-point numbers
--- only words.

That went well as long as all machines treated their words alike. But in 1970 the
team got a new machine, the DEC PDP-11, and with it a problem. The PDP-11
addressed *bytes*, not just words; it distinguished between a single character and
a larger number. B, which stubbornly regarded everything as one word, no longer
fit the hardware. The language had to learn that the world consists of things of
different sizes.

## Ritchie's work

This task fell to Dennis Ritchie, a quiet, precise thinker. Between 1971 and 1973
he extended B step by step: he gave the language *types* --- `char` for a single
byte, `int` for an integer in machine width, later `float` and `double` for
floating-point numbers. He added `struct`, to bundle data that belong together.
From the one word of B grew a whole vocabulary of data sizes. At some point
something new had come out of B, and it needed a name. The next letter of the
alphabet was the obvious choice --- some say the next one after BCPL. Either way:
from now on the language was called *C*.

![The family tree: from CPL through BCPL and B to C and its standards.](diagrams/out/02-c-stammbaum.png){height=18.5cm}

The real triumph came in 1973. Thompson and Ritchie dared something that had
previously been held impossible: they rewrote the kernel of Unix itself in C. An
operating system in a higher-level language! The skeptics feared it would be too
slow and too big. It was neither the one nor the other. And it had a property that
changed everything: one could *port* it. If you wanted to bring Unix onto a new
machine, you had only to adapt the compiler and a handful of machine-near parts
--- the rest, written in C, simply moved house. An operating system was no longer
chained to a single piece of metal. This idea, as self-evident as it seems to us
today, was a revolution.

## The book with the white cover

In 1978 a slim book with a white cover appeared: *The C Programming Language*,
written by Brian Kernighan and Dennis Ritchie. Generations of programmers know it
by just two letters: *K&R*. It was less a manual than a model --- terse, clear,
with examples one learned by heart. Its very first program merely put out a
greeting:

```c
#include <stdio.h>

int main(void)
{
    printf("hello, world\n");
    return 0;
}
```

This `hello, world` has ever since been the ritual first sentence one speaks in
every new language and on every new machine. In this book we will keep a ritual of
our own --- not `hello, world` on a screen, but a blinking light-emitting diode on
a little leg. But the spirit is the same: the smallest possible program that
proves the whole chain works.

K&R described the language so precisely that the description itself became the
standard. People spoke of *K&R C*. But a description in a book is no law, and over
time the many compiler makers began to interpret the language each a little
differently. C threatened to splinter into dialects.

## From house custom to standard

So that C would not break apart on its own success, in 1983 a committee of the
American standards institute ANSI sat down together. Six years later, in 1989, the
first official standard stood: *ANSI C*, also called *C89*. A year after that the
international organization ISO took over the text practically unchanged as *C90*.
From now on there was a binding document to which programmers and compiler
builders could appeal. C had grown up.

The standard did not stand still. It breathed to the beat of the decades:

\begin{hinweis}[The milestones of the C standard]
\textbf{C89/C90} --- the first standard; function prototypes, \lstinline|void|,
standard library. \quad
\textbf{C99} --- \lstinline|//| comments, \lstinline|inline|, variables declared
mid-block, \lstinline|long long|, the header \lstinline|<stdint.h>| with
fixed-width types (\lstinline|uint8_t| \& co.) and \lstinline|<stdbool.h>|.
\quad
\textbf{C11} --- threads, atomic operations, \lstinline|_Static_assert|,
anonymous structures. \quad
\textbf{C17} --- a maintenance edition that smooths out ambiguities. \quad
\textbf{C23} --- \lstinline|bool| and \lstinline|true|/\lstinline|false| as
keywords, \lstinline|nullptr|, binary literals like \lstinline|0b1010|,
\lstinline|_BitInt|.
\end{hinweis}

For this book *C99* in particular is a turning point. With `<stdint.h>` the
language finally received what the embedded world needed most urgently: types
whose width in bits is guaranteed. A `uint8_t` is on every machine exactly eight
bits wide --- on the tiny PIC16 just as on the 32-bit PIC32. Whoever writes
firmware must know the width of their numbers down to the bit, for a register is
after all exactly eight or sixteen or thirty-two bits wide, not "roughly the size
of an integer." You will see `uint8_t` and its siblings again on nearly every page
of this book.

## How C found its way to the machine in the chip

C was born to tame great computers. How did it come onto a four-euro chip with a
few kilobytes of memory? The path leads through a property that C had from the
start: it is *close to the machine, but not to any particular one*. C makes few
assumptions. It demands no large runtime substructure, no garbage collector, no
heavyweight library. A C program can, if it must, get by with almost nothing ---
and "almost nothing" is exactly all that a microcontroller has to offer.

So in the 1990s and 2000s people wrote compilers that translated C not for PDP-11
or PC, but for the sparse instruction sets of small microcontrollers. For the PIC
world several arose: the free *SDCC* (Small Device C Compiler), which serves the
8-bit PICs, and Microchip's in-house compilers --- *XC8* for the 8-bit families,
*XC16* for the 16-bit PIC24 and dsPIC, *XC32* for the 32-bit PIC32 with its MIPS
core. Each of them takes the same C, shaped by K&R and ANSI, and pours it into the
machine instructions of its target family. The same language, five very different
silicon worlds.

Right here begins the tension on which this book lives. C promises portability ---
"write once, compile everywhere." The hardware, though, is stubbornly diverse: a
PIC16 has no `LAT` register, a PIC32 addresses its peripherals in entirely
different places, a dsPIC reckons in sixteen bits where a baseline part counts in
eight. The art of portable firmware consists in working out the common and cleanly
encapsulating the different. The *HAL* --- the hardware abstraction layer --- which
we build up piece by piece in this book, is nothing other than this compromise,
cast in code.

## What we take away from the history

Three things you should keep from this chapter, if you keep nothing else. First: C
arose to make an operating system *portable* --- portability is not an ingredient
but the core of its soul. Second: C does not conceal the costs. What you write,
the machine pays for; this honesty is your most important tool when debugging.
Third: the language is standardized, yet alive --- and for the embedded world the
arrival of fixed bit widths with C99 was the decisive moment.

With that we have the foundation. We know where the language comes from and why it
suits small machines. In the next chapter we turn to the other half of the story:
what is this thing, really, that we want to program? What distinguishes a
microcontroller from the computer on which you are perhaps reading these lines
right now? We open the chip and look at what dwells inside.
