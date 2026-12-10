\part{Origins: History and Foundations}

# 1 Prologue: An LED in the Night

\epigraph{“In the beginning was the register, and the register was empty.”}{--- from a datasheet, loosely quoted}

Picture a table. It is late, the windows are black, and on the table, between a
roll of desoldering braid and a stack of printed datasheets, lies a tiny piece of
plastic with forty little legs. A PIC16F877A. Four euros apiece if you buy ten.
Inside it, on an area of silicon smaller than this letter *O*, a few thousand
transistors wait for someone to tell them what to do.

They are still doing nothing. The chip is connected to a power source, a
light-emitting diode hangs from one of its legs, and yet it stays dark. That is
the normal state of silicon: it waits. A microcontroller without a program is
like an orchestra without a score --- all the musicians are there, the
instruments are tuned, but nobody is playing.

What happens next is the reason this book exists. Someone writes a few lines of
text --- no more than a short paragraph --- and sends them through a chain of
tools, until the text becomes a sequence of numbers, and the numbers become a
pattern of electric charge in the chip's flash memory. One presses *Reset*. And
the light-emitting diode begins to blink.

Once a second. On, off, on, off.

It is the most trivial program in the world, and it is a small miracle. For in
that moment a human has impressed their will upon a piece of matter. No human
touches the switch; the chip does it, millions of times, tirelessly, exactly on
beat, long after the programmer has gone to sleep. Everyone who has ever seen that
first blink remembers it. It is the spark from which all else grows: the
thermostat, the pacemaker, the washing machine, the satellite.

## The four lines that contain everything

Let us not pretend there is a secret. Here is the program that makes the
light-emitting diode blink. You need not understand it yet --- regard it as the
first page of a novel whose characters you will come to know well later.

```c
#include "hal.h"

int main(void)
{
    HAL_PIN_OUTPUT(B, 0);          /* leg RB0 becomes an output */
    for (;;) {                      /* forever: */
        HAL_PIN_TOGGLE(B, 0);      /*   invert the state of RB0 */
        hal_delay_ms(500);         /*   wait half a second */
    }
    return 0;                        /* never reached */
}
```

Four lines of action, framed by the scaffolding that every C program carries. The
first tells the chip that a certain leg --- *RB0* in the language of the hardware
--- should give out current rather than measure it. Then a loop begins that never
ends: invert the state of the leg, wait half a second, and start again. On, off,
on, off. That is all there is.

And yet these lines hold the whole journey of this book. There is the word `for`,
which comes from a language invented half a century ago. There is
`HAL_PIN_OUTPUT`, which resolves into the writing of a *register* --- those
mysterious memory cells through which a processor speaks with the outside world.
There is `hal_delay_ms`, behind which hides the question of how fast this chip
actually thinks and how it counts time. Each of these questions leads deeper, and
we will pursue them all.

## The path from text to deed

Before the light-emitting diode can blink, the text must pass through a
transformation. No processor understands `for` or `hal_delay_ms`; it understands
only numbers --- *machine instructions*. The chain of tools that turns readable C
into those numbers is the secret protagonist of the first chapters.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  node distance=8mm and 12mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
              fill=codeBg, minimum height=10mm, minimum width=20mm,
              align=center, font=\sffamily\small},
  lbl/.style={font=\sffamily\footnotesize\itshape, text=pickyGray},
  arr/.style={-{Stealth[length=3mm]}, line width=0.9pt, draw=pickyGray}]
  \node[box] (src)  {\texttt{main.c}\\{\footnotesize source text}};
  \node[box, right=of src]  (cc)   {Compiler};
  \node[box, right=of cc]   (link) {Linker};
  \node[box, right=of link] (hex)  {\texttt{.hex}\\{\footnotesize image}};
  \node[box, right=of hex]  (chip) {Chip};
  \draw[arr] (src)  -- (cc);
  \draw[arr] (cc)   -- (link);
  \draw[arr] (link) -- (hex);
  \draw[arr] (hex)  -- node[lbl, above]{flash} (chip);
  \node[lbl, below=1mm of cc] {compiles};
  \node[lbl, below=1mm of link] {links};
\end{tikzpicture}
\caption{A program's journey: text becomes machine.}
\end{figure}

The *compiler* reads the human-readable text and translates each translation unit
into machine instructions. The *linker* joins the parts and fixes at which
address in memory each piece comes to rest. Out falls a file in Intel HEX format
--- a plain text file full of hexadecimal numbers that describes exactly which
byte belongs at which flash address. A *programmer*, finally, pushes those bytes
into the chip. Reset. Light.

In the chapters to come we will take each of these steps apart --- not out of
pedantry, but because the best firmware developers are those who know what is
happening under their hands. Whoever understands how `for (;;)` becomes a jump
address does not debug in the dark.

## Why C of all languages, why PIC of all chips?

One could program microcontrollers in many languages, and people do. But none has
held on as stubbornly as C. It is old enough to run on even the smallest machine,
and spare enough to hide nothing from the programmer. C does not lie about costs.
When you move a byte, the machine moves a byte. This honesty has a price --- C is
also merciless with whoever does not pay attention --- and an invaluable worth:
you can at any time grasp what truly happens.

And the PICs? They are the workhorses of the embedded world. Over decades
Microchip has built a dynasty of families, from the eight-legged tiny part for a
few cents to the 32-bit behemoth with Ethernet and USB. They all speak, with
small differences of dialect, the same language of the register. Whoever
understands one family understands the idea behind them all --- and it is exactly
this idea that this book wishes to convey.

So it is settled. The light-emitting diode has blinked, the curtain is open. But
before we learn how to make the machine speak, we should listen to where its
language comes from. For that we must go back half a century --- to an open-plan
office in New Jersey where two men wanted to write an operating system and first
had to invent a language for it.
