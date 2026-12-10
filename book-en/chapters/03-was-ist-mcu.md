# 3 Of Bits and Building Blocks: what a microcontroller is

\epigraph{“A computer is a machine that waits to be misunderstood.”}{--- Mammut, on a long evening}

In the last chapter we watched a language be born. Now we must get to know the
machine that is meant to speak it. For however elegant a C program may be --- it
remains a figment until it runs on something. And the "something" this book is
about is no data center and no laptop. It is a crumb.

Let us lay the PIC16F877A from the prologue under the magnifying glass once more,
this time not as a wonder but as a device. What *is* the thing, really, that we
will be talking about for the next seven hundred pages? The honest answer is: a
complete computer, shrunk to the size of a fingernail and sold for the price of a
cup of coffee. But that answer explains nothing. Let us take the time to take it
apart.

## The computer and the controller

There is a difference between a *microprocessor* and a *microcontroller*, and it
is more important than it sounds. The processor in your laptop --- a piece of
silicon with billions of transistors --- can compute, and nothing else. It needs
company: memory chips, a chipset, graphics, storage media, a power supply, a whole
mainboard full of helpers. The processor is the brain, but it is a brain in a jar,
dependent on a dozen organs all around it.

A microcontroller is the opposite of this division of labor. It packs everything
a small computer needs to live into *a single package*: the compute core, the
program memory, the working memory, a clock generator, and --- this is the decisive
part --- the ability to speak with the physical world. Legs that put out or measure
voltage. Counters that measure off time. Converters that turn an analog voltage
into a number. A microcontroller is not a brain in a jar; it is a whole little
organism that can lie alone on a table and do something.

\begin{hinweis}[The rule of thumb]
Processor: computes, needs help for everything else. Controller: computes
\emph{and} senses \emph{and} acts, on its own. A PIC is a controller. That is why
in the prologue an LED and a resistor suffice --- the rest is already inside the
chip.
\end{hinweis}

This difference shapes everything that follows. Because a controller stands alone
in the world, without an operating system, without a protecting layer between your
program and the bare hardware, you as the programmer carry a responsibility that
an app developer never gets to know. There is no one who cleans up behind you.
Forget to switch a leg to output, and it stays dark. Count the clocks wrong, and
your clock runs wrong. The machine does *exactly* what you said --- not what you
meant. That is the strictness the prologue spoke of, and it is at the same time
the freedom: nothing stands between you and the silicon.

## The anatomy of a PIC

Let us open the package --- in spirit --- and look at what is inside. Every PIC,
from the eight-leg tiny part to the 32-bit heavyweight, consists of the same basic
organs. The sizes change, the names of the registers change, but the blueprint
stays.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  node distance=5mm and 9mm,
  core/.style={draw=pickyAccent, line width=1pt, rounded corners=3pt,
               fill=pickyAccent!12, minimum height=13mm, minimum width=24mm,
               align=center, font=\sffamily\small\bfseries},
  blk/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt,
              fill=codeBg, minimum height=11mm, minimum width=24mm,
              align=center, font=\sffamily\footnotesize},
  bus/.style={-{Stealth[length=2.6mm]}, line width=0.9pt, draw=pickyGray},
  lbl/.style={font=\sffamily\scriptsize\itshape, text=pickyGray}]

  \node[core] (cpu) {CPU\\{\scriptsize compute core}};
  \node[blk, above left=of cpu]  (flash) {Flash\\{\scriptsize program}};
  \node[blk, below left=of cpu]  (ram)   {RAM\\{\scriptsize variables}};
  \node[blk, above right=of cpu] (clk)   {Clock\\{\scriptsize oscillator}};
  \node[blk, right=16mm of cpu]  (gpio)  {GPIO\\{\scriptsize legs}};
  \node[blk, below right=of cpu] (periph){Peripherals\\{\scriptsize UART, ADC\dots}};

  \draw[bus] (flash) -- (cpu);
  \draw[bus] (ram)   -- (cpu);
  \draw[bus] (clk)   -- (cpu);
  \draw[bus] (cpu)   -- (gpio);
  \draw[bus] (cpu)   -- (periph);
  \draw[bus] (cpu.east) to[bend left=12] (periph.north);
\end{tikzpicture}
\caption{The organs of a microcontroller. The compute core in the middle,
surrounded by memory, clock, and the senses that reach the outside world.}
\end{figure}

**The compute core (CPU).** The heart. It fetches instructions from the program
memory, decodes them, and executes them --- one after another, in stoic order. An
8-bit PIC computes with numbers of eight bits width, so 0 to 255 in one go; a
PIC32 processes 32 bits at once. This number, the *word width*, determines how
much the core can move with a single grasp, and it runs as a red thread through
the whole book.

**The program memory (Flash).** Here your program dwells, in the form of those
machine instructions into which the compiler translated your C text. Flash is
*non-volatile*: it keeps its contents even when the power is gone --- that is why
the LED blinks again at the next power-up, without anyone reloading the program. A
small PIC has perhaps 2 kilobytes of flash, a large one several hundred.

**The working memory (RAM).** The short-term memory. Here lie your variables while
the program runs. RAM is *volatile*: at power-off everything is forgotten. And it
is scarce --- often laughably scarce. Where a PC reckons in gigabytes, a small PIC
has perhaps 256 bytes. Not megabytes. *Bytes.* This scarcity is no oversight but a
condition of life in the embedded world, and it will change your thinking about
code forever.

**The clock generator (oscillator).** The heartbeat. A crystal or an internal
oscillating circuit sets the beat in which the CPU works --- millions of times per
second. Every instruction costs a certain number of clocks; from that follows how
long `hal_delay_ms(500)` really takes. Whoever wants to master time must
understand the clock, and a whole later chapter is devoted to it.

**The peripherals.** The sense organs and hands. These are the circuits that make
the PIC a controller rather than a pure computer: digital inputs and outputs
(GPIO), serial interfaces (UART, SPI, I²C), analog-to-digital converters (ADC),
counters and timers (Timer), pulse-width modulators (PWM). Each of these works is
a small specialist, and Part IV of this book will introduce them one after another
in detail --- together with the HAL code that tames them.

## Everything is a number: the register

Now we come to the core of the whole thing, to the one idea you must have
understood in order to program microcontrollers. It runs: *you speak with the
hardware through registers, and a register is nothing but a memory cell with a
side effect.*

Remember `HAL_PIN_OUTPUT(B, 0)` from the prologue. Behind this friendly facade
hides nothing more mysterious than that a certain bit in a certain memory cell is
set to 0. This cell is called, on the PIC, `TRISB` --- the *tri-state* register of
port B. Each of its eight bits decides over one of the eight legs of port B: a `1`
makes the leg an input (it *listens*), a `0` an output (it *speaks*). "TRIS" from
tri-state, and the mnemonic that every PIC programmer knows runs:

\begin{hinweis}[{1 = Input, 0 = Output}]
Memory aid: the \textbf{1} looks like an \textbf{I} (Input), the \textbf{0} like
an \textbf{O} (Output). A set TRIS bit makes an input, a cleared one an output.
This one confusion has left more beginner LEDs dark than any loose contact.
\end{hinweis}

The astonishing thing about it: to the CPU, `TRISB` looks like perfectly ordinary
memory. It writes a number into it, just as into a variable. But this memory cell
is not made of forgetfulness; it is connected with wires that lead into the
silicon and there throw real switches. Write a 0 into the lowest bit of `TRISB`,
and inside the chip a transistor tips, and the leg RB0 becomes physically an
output. *That* is the whole magic: memory that does something.

Let us look at the blink program once more, but this time without the HAL, naked
down to the register --- the way one would have written it in 1998:

```c
#include <xc.h>

int main(void)
{
    TRISB = 0x00;          /* all eight bits 0: port B entirely output */
    for (;;) {
        LATB = 0x01;       /* RB0 high: LED on  */
        __delay_ms(500);
        LATB = 0x00;       /* RB0 low:  LED off */
        __delay_ms(500);
    }
}
```

Three registers appear here, and they are the three faces of every digital leg
that you will keep apart for the rest of your life:

- `TRISB` --- the *direction*: does the leg listen or does it speak?
- `LATB` --- the *latch*: what level does an output put out?
- `PORTB` --- the *actual state*: what level is really present at the leg?

The fine but consequential difference between `LATB` (what I *want* to put out)
and `PORTB` (what is really *present*) has already cost whole afternoons; we come
back to it in detail in the GPIO chapter. For now the picture suffices:
programming a microcontroller means writing the right numbers into the right
memory cells, at the right time. Everything else --- loops, functions, pointers
--- is only the surroundings that help us do exactly that elegantly and repeatably.

\begin{hinweis}[Why the HAL exists]
The naked code above works --- but only on this one family. A PIC32 does not know
an eight-bit \texttt{LATB} but a 32-bit \texttt{LATB} and alongside it helper
registers like \texttt{LATBSET}. A dsPIC names the direction bit
\texttt{\_TRISB0}. So that \texttt{HAL\_PIN\_OUTPUT(B,0)} means the same thing on
\emph{all} families, the Picky HAL hides these dialects. What it does exactly we
see in Chapter 34 --- here only this counts: beneath every HAL line sits, in the
end, a register access like this one.
\end{hinweis}

## Harvard versus von Neumann: two memories, one chip

One detail of the PIC architecture deserves attention early, because it explains
why some things on these chips feel peculiar. Most large computers follow the
*von Neumann architecture*: program and data lie in the same memory, on the same
data bus. Your laptop loads a program from the disk into RAM and runs it from
there; code and data are of the same stuff.

The small PICs --- the 8- and 16-bit families --- follow instead the *Harvard
architecture*: program memory and data memory are *physically separate*, with
their own buses. The code lies in flash and stays there; the CPU fetches
instructions over the one bus and data over the other, at the same time. That
makes the chip fast and predictable --- but it has a consequence that regularly
trips up newcomers:

\begin{hinweis}[The Harvard trap]
On an 8-bit PIC, a constant string like \texttt{"Hello"} lies in the \emph{program
memory}, not in RAM. An ordinary \texttt{char*} pointer, however, points into the
\emph{data memory}. The two worlds are separate; a pointer of the one cannot read
the other. That is why older PIC compilers need special keywords (\texttt{const},
\texttt{\_\_rom}, \texttt{PROGMEM} relatives) to access constants in flash. The
32-bit PICs are von Neumann and do not know this problem --- one of many reasons
why they feel "more normal."
\end{hinweis}

We will devote a whole chapter to this separation (Chapter 18), for it explains a
series of otherwise puzzling error messages and is one of the places where the
embedded world differs tangibly from the world of large computers. For now just
remember: on the small PICs, program and data are two separate countries with
separate roads.

## From the tiny part to the heavyweight: a first look at the families

Microchip does not sell *one* PIC but a whole dynasty, grown over decades. Part V
of this book will portray each family singly and thoroughly; here only the map
shall arise, so that you know what is being talked about when a name falls in what
follows.

| Family         | Word width | Typical use                              | Compiler |
|----------------|:----------:|------------------------------------------|----------|
| PIC10/12/16    | 8 bit      | Tiny control tasks, penny articles       | SDCC, XC8 |
| PIC18          | 8 bit      | More comfortable 8-bit projects, lots of I/O | SDCC, XC8 |
| PIC24 / dsPIC  | 16 bit     | Signal processing, motor control         | XC16 |
| PIC32          | 32 bit     | Networking, USB, graphics, compute load  | XC32 |

Read this table as a journey, not as a list. On the left the tiny part with eight
legs, which clocks a motor in a toothbrush and costs a few cents. On the right the
32-bit heavyweight with Ethernet and USB, which can carry a small Linux-less
operating system. In between a steady growth of width, memory, and speed --- and a
steady change of compiler, from SDCC and XC8 through XC16 to XC32.

And yet, and this is the point of this whole book: they all speak at the core *the
same* language. They all write numbers into registers. They all have GPIO, timers,
serial interfaces. Whoever has learned how to switch a leg on a PIC16 and let a
timer count has learned the thinking that also tames the PIC32 --- only the names
and the widths change. To peel out exactly this common idea and at the same time
name honestly the dialect differences is the task we have pledged ourselves to.

\begin{werkstatt}[Mind cinema: measuring out your chip]
Even before you write your first own code, a small exercise with the datasheet is
worthwhile --- the craft tool of every firmware developer. Find the datasheet of a
PIC that appeals to you (say the PIC16F877A from the prologue), and answer for
yourself:

\begin{enumerate}
  \item How much \textbf{flash} (program memory) does it have --- in words or bytes?
  \item How much \textbf{RAM} (data memory) is available to your variables?
  \item How many \textbf{legs} are GPIO, and what are the ports called (A, B, C\dots)?
  \item Which \textbf{peripherals} are on board --- UART? ADC? How many timers?
  \item At what maximum \textbf{clock} may it run?
\end{enumerate}

You will need these five numbers for every project. Whoever knows them by heart for
their chip programs with their feet on the ground --- and knows at once whether an
idea even fits into the memory. In the next chapter we see why C of all languages
is the one with which these sparse resources are best mastered.
\end{werkstatt}

With that the stage is built. We now know the machine in its basic features: a
complete small computer that stands alone in the world, that speaks with it
through registers, whose memory is scarce and whose time is precious. In the next
chapter we return to our language and ask why the aged, unsparing C of all things
rules on these tiny machines to this day --- and why it probably will go on doing
so.
