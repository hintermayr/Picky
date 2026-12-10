# 8 Blink in All Families

\epigraph{“The first program you write only once --- and remember a lifetime.”}{--- Mammut}

Now the moment has come. The workbench stands, the toolchains are found, the project
is created. In this chapter we make an LED blink for the first time --- and not on
one but on all three example families of this book. So you see from the start what
stays the same and what changes when one carries the same thought across 8, 16, and
32 bits.

## The one program

Here it is once more, the program from the prologue --- this time not as a promise
but as a working tool:

```c
#include "hal.h"

int main(void)
{
    HAL_PIN_OUTPUT(B, 0);      /* RB0 as output */
    for (;;) {
        HAL_PIN_TOGGLE(B, 0);  /* invert the state */
        hal_delay_ms(500);     /* wait half a second */
    }
    return 0;
}
```

The remarkable thing: this `main.c` is *identical* for all three families. No
`#ifdef`, no family-specific register name, nothing. The whole diversity of the
hardware sits under the HAL, in `HAL_PIN_OUTPUT`, `HAL_PIN_TOGGLE`, and
`hal_delay_ms`. That is the portability from Chapter 4 in its purest form: thought
once, built everywhere.

\begin{hinweis}[A leg named B0]
That the LED hangs on \texttt{RB0} of all pins is convention, not compulsion. The
HAL macros take the port letter (\texttt{B}) and the bit number (\texttt{0})
separately and from them assemble internally the right registers. If your LED hangs
elsewhere, you simply change the two specifications --- say
\texttt{HAL\_PIN\_OUTPUT(D, 0)} for the PIC32 of our example, whose LED sits on
\texttt{RD0}.
\end{hinweis}

## Building three times

Press *Build*. Picky assembles the chain from Chapter 6 --- fitting to the family
you chose in `.picky/` --- and produces a `.hex`. In the output window you see the
raw invocations pass by. Depending on the family, different things happen, although
your `main.c` stayed the same:

**8-bit (PIC16, SDCC).** The free chain translates with `sdcc -mpic14`, links with
`gplink`, and delivers a `.hex`. That is the family with which we built the very
first example of this project and watched it run in the simulator --- here everything
is small and surveyable.

**16-bit (dsPIC, XC16).** Now `xc16-gcc` steps up, with `-mcpu=33FJ128MC802`, the
linker script of the device (`-T`), and a closing conversion from `.elf` to `.hex`
by means of `xc16-bin2hex`. Under the HAL, 16-bit registers are now written, and the
LED logic addresses `TRISB`/`LATB` of the dsPIC.

**32-bit (PIC32, XC32).** Here `xc32-gcc` works with `-mprocessor=32MX795F512L` and
the device family pack (`-mdfp=`). Under the HAL the registers now come out 32 bits
wide, and the delay rests on the MIPS core timer instead of on a counting loop. Your
`main.c` notices none of it.

| Family  | Compiler invocation (shortened)    | Peculiarity |
|---------|------------------------------------|--------------|
| PIC16   | `sdcc -mpic14 -p16f877a`           | free chain, directly `.hex` |
| dsPIC   | `xc16-gcc -mcpu=33FJ128MC802 -T ...` | linker script needed, then `bin2hex` |
| PIC32   | `xc32-gcc -mprocessor=... -mdfp=...`   | device family pack needed |

\begin{hinweis}[The same LED, three ways into the silicon]
Hold before your eyes what happens here: \emph{one} source file, \emph{three}
entirely different compilers, three different register worlds --- and in the end
three times the same behavior. That is no accident but the result of careful
abstraction. Whoever has once seen that with their own eyes understands why the
effort of a HAL is worth it.
\end{hinweis}

## From building to blinking

A `.hex` is not yet light. Two ways lead onward, and both are provided for in this
book.

**The simulator.** For the 8-bit world the `.hex` can be loaded into *gpsim* and run
without any hardware. One sees the registers change, can step through bit by bit,
and watch how the bit in `LATB` tips. Exactly this way we verified the first example
of this project before ever a chip was in play. For learning that is priceless: the
simulator does not lie and rewards patience.

**The real hardware.** If a programmer hangs on the computer, *Flash to device*
transfers the `.hex` into the chip. Reset --- and the LED blinks. For 16- and 32-bit
this way leads over Microchip's IPE; Picky calls it in the background.

\begin{hinweis}[What is verified in this book --- and what is not]
Honesty belongs to the craft. In this project the 8-bit example actually \emph{ran}
in the simulator; the 16- and 32-bit examples are \emph{built} up to the finished
\texttt{.hex} and their machine code checked by disassembler, but not tried out on
real hardware. Where this book speaks of "verified," it means exactly that --- and
says at which level. You will learn to value this distinction as a habit of your
own: always say \emph{how far} you have checked something.
\end{hinweis}

\begin{werkstatt}[Your first light]
Make your first LED blink now --- in the simulator if no hardware is there,
otherwise on the chip:

\begin{enumerate}
  \item Press \emph{Build}. Does a \texttt{.hex} arise? Which invocations do you see in the log?
  \item Without hardware: load the \texttt{.hex} into gpsim and let it run.
    Observe how \texttt{LATB} changes.
  \item With hardware: \emph{Flash to device}, then Reset. Does it blink?
  \item Change \texttt{hal\_delay\_ms(500)} to \texttt{100}. Build, flash ---
    does it blink faster now?
\end{enumerate}

The last point is the most important. In the moment in which \emph{you} change the
blink frequency and the machine obeys, reading has become ability. Welcome to the
embedded world.
\end{werkstatt}

The LED blinks. What appeared in the prologue as a small wonder is now a grip you
master. But a good craftsman is not content that it works --- they want to know
*why*. In the next chapter we open the `.hex` file and trace how out of our four
lines of C a memory image becomes, byte for byte.
