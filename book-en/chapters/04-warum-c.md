# 4 Why C Reigns on Small Machines

\epigraph{“C is portable assembly language --- and that is a compliment.”}{--- an embedded veteran}

It is one of the most astonishing facts of computing: a language, designed in 1972
for a minicomputer the size of a refrigerator, is half a century later still the
first choice for programming a chip smaller than the thumbnail of its inventor.
While all around languages came and went --- Pascal, Perl, Ruby, dozens more --- C
remained the tool of the embedded world. Not out of inertia, as critics like to
claim, but for good, solid reasons. These reasons we want to pursue in this
chapter, for whoever understands *why* C reigns here programs more cleverly with
it.

## The reckoning of the small machine

Remember the numbers from the last chapter. A small PIC has perhaps 256 bytes of
RAM and 2 kilobytes of flash. That is no typo. For comparison: this sentence, as
text, takes up more memory than some PICs have RAM available. In such a world,
every language that generously hands out memory "in the background" is disqualified
from the outset.

Modern high-level languages live on convenience, and convenience costs. A *garbage
collector* that gathers up forgotten memory needs room and runs at unpredictable
times --- on a chip that is to steer a motor at a microsecond beat, an
unpredictable pause for thought is life-threatening. A *runtime environment* that
manages objects, exceptions, and dynamic types often weighs more than the entire
memory of a PIC. All of these are magnificent achievements --- on a machine that
has megabytes to spare. On our machine they are unthinkable.

C, by contrast, demands nothing of the sort. It has no hidden runtime, no gatherer,
no bookkeeping behind your back. What you write is (almost) all that runs. A C
program for a PIC can get by *entirely without an operating system*; it *is* the
only program on the machine, from the first to the last instruction. This
frugality is the first and most important reason for C's rule in the small.

\begin{hinweis}[What "bare metal" means]
Firmware on a PIC runs \emph{bare metal} --- on the naked metal, with no operating
system beneath it. There is no kernel that manages memory, no shell, no processes.
Your \texttt{main()} is the master of the house. That is an enormous power and an
equally great responsibility: no one catches your mistakes. C is built for exactly
this world --- it presupposes no system beneath it.
\end{hinweis}

## C does not lie about the costs

In the prologue the sentence fell: *C does not lie about the costs.* Now we can
make good on it. In C there is an unusually close, almost transparent relationship
between what you write and what the machine does. Write `a + b`, and the machine
adds two numbers --- one, perhaps two instructions. Write `array[i]`, and it
computes an address and reads a memory cell. There are no hidden method calls, no
notifications to an observer, no secret memory reservation. What stands there
happens --- and only that.

This transparency has a name: C is a *system-near* language. It sits just far
enough above the assembler that one no longer has to rewrite for each type of
processor, but so near to it that one always senses which machine instructions
arise. An experienced developer reads a piece of C and *sees* the assembler result
roughly before them. It is exactly this predictability that one needs when a timing
has to be right to the microsecond or when, in 256 bytes of RAM, not a single one
may be superfluous.

Let us look at a tiny example. This function sets a single bit in a register:

```c
void led_an(void)
{
    LATB |= (1 << 0);     /* set bit 0 of LATB, rest untouched */
}
```

A PIC compiler often translates that into a *single* machine instruction --- a
"bit set" instruction, which the CPU executes in one clock. One line of C, one
clock of silicon. The relationship between intent and execution can hardly be
closer. We will watch exactly how such instructions arise from C in Chapter 9;
here the realization suffices that it lies so close together at all.

\begin{hinweis}[Zero cost as a promise]
C follows, wherever it can, the principle: what you do not use costs you nothing.
There is no function that runs along in the background eating up compute time
merely because it exists. Every instruction that is executed, \emph{you} caused.
On a machine that must economize with every clock and every byte, this promise is
worth gold.
\end{hinweis}

## Nearness to the hardware: bits, bytes, and registers

The third reason is perhaps the decisive one: C was created to *speak about
hardware*, and it has the right words for it. In the last chapter we saw that
programming a microcontroller means writing numbers into registers. C brings along
exactly the tools one needs for that:

- **Bit operations.** With `|`, `&`, `^`, `~`, `<<` and `>>` one sets, clears,
  tips, and shifts individual bits --- the basic grips of all register work.
- **Fixed widths.** With types like `uint8_t` or `uint16_t` one says exactly how
  wide a number is --- indispensable when a register has exactly eight bits.
- **Pointers to addresses.** A C pointer can point at a *particular memory address*
  --- say at the address of a register. With it one can address hardware as if it
  were a perfectly ordinary variable.
- **`volatile`.** A keyword that tells the compiler: "This cell can change from the
  outside at any time --- really read it every time." Without `volatile` there
  would be no reliable register work; we devote a whole chapter to it.

None of these abilities is an accident. C is designed for systems programming, and
the small machine is systems programming in its purest form. Where other languages
hide the hardware behind abstractions, C hands it to you openly on the palm. That
can be uncomfortable --- but it is exactly what the register world demands.

\begin{werkstatt}[The same idea, three spellings]
Setting a bit in a register can be expressed in C in several ways. All three do
the same thing; observe how C leaves you the choice of how close to the hardware
you want to write:

\begin{verbatim}
LATB = LATB | 0x01;     /* explicit: OR combination, assignment     */
LATB |= 0x01;           /* shorter: compound assignment              */
LATBbits.LATB0 = 1;     /* readable: named bit via a struct          */
\end{verbatim}

The third form uses a bitfield \texttt{struct} that the vendor headers provide ---
readable, but bound to the family. The first and second are raw and the same
everywhere. None is "more correct" than the other; C leaves you the decision
between readability and rawness. It is exactly this freedom that makes the language
a tool and not a guardian.
\end{werkstatt}

## Portability: think once, many chips

There is a fourth reason, and it is the secret hero of this whole book. Assembler
is chained to one type of processor; a program for the PIC16 is, for the PIC32,
worthless text. C, by contrast, is *portable*: the same logic --- a loop, a state
machine, a debouncing algorithm --- can be used across whole families with minimal
adaptations.

"Minimal adaptations" is the honest word here, not "none." The registers are called
differently, the widths differ, the compilers have quirks. But the *core* --- your
idea, your algorithm --- stays. And it is exactly at this seam that the *hardware
abstraction layer* comes in, the Picky HAL that accompanies us through the book. It
writes down the family-specific registers once and offers uniform functions over
them, so that

```c
HAL_PIN_OUTPUT(B, 0);
HAL_PIN_TOGGLE(B, 0);
```

has the same meaning on a PIC16, a dsPIC, and a PIC32 --- although underneath three
different registers are written. C makes this abstraction possible in the first
place: its mixture of hardware-nearness (to operate the registers) and portability
(to lay a uniform facade over them) is exactly the property a HAL needs. In a
high-level language the facade would be easy, but the registers unreachable; in
assembler the registers would be reachable, but the facade impossible. C stands
exactly in the middle.

## Why C --- and not C++ or C#?

Here the curious reader cuts in: *There are, after all, more modern languages from
the same family --- C++ and C\#. Why not those?* The question is justified, for
both carry the C in their name. Yet appearances deceive, and the answer tells much
about the nature of the small machine.

**C\# drops out quickly.** It was designed for an entirely different world: for the
.NET runtime, which comes along with a *garbage collector*, a just-in-time
compiler, and a lavish class library. C\# code does not run directly on the CPU
but on a virtual machine, which itself demands megabytes of memory and a full-grown
processor to start with. On a chip with 256 bytes of RAM that is as unthinkable as
a concert grand piano in a matchbox. C\# is an outstanding language --- for servers,
desktop programs, and telephones, not for the PIC.

**C++ lies much closer.** Like C it translates directly into machine code, needs no
runtime VM, and follows the same principle "what you do not use costs you nothing."
Indeed C++ is quite genuinely used on the larger microcontrollers, and one can
write very frugal firmware in it. Why then not go straight to C++?

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  lvl/.style={draw, line width=0.8pt, rounded corners=2pt, minimum width=30mm,
              minimum height=9mm, align=center},
  cs/.style={lvl, draw=pickyGray, fill=pickyGray!12},
  cpp/.style={lvl, draw=pickyAccent, fill=codeBg},
  cc/.style={lvl, draw=pickyAccentD, fill=pickyAccent!14},
  lbl/.style={pickyGray, font=\sffamily\scriptsize}]
  \node[cs]  (cs)  {C\#\\{\scriptsize + .NET runtime, GC, JIT}};
  \node[cpp] (cpp) [below=of cs] {C++\\{\scriptsize classes, templates, RAII}};
  \node[cc]  (cc)  [below=of cpp] {C\\{\scriptsize naked, transparent, small}};
  \node[lbl, right=6mm of cs]  {farthest from the machine};
  \node[lbl, right=6mm of cc]  {closest to the machine};
  \draw[-{Stealth[length=2mm]}, pickyGray] (cs.east) ++(0,-16mm) -- ++(0,-14mm)
        node[midway, right, lbl]{less hidden};
\end{tikzpicture}
\caption{Three relatives, three distances to the hardware: the deeper, the more transparent becomes what the machine really does.}
\end{figure}

The reason is no technical ban but a weighing-up, and it has three parts.

- **Transparency.** C++ brings along powerful conveniences --- constructors and
  destructors, operator overloading, templates, exceptions, virtual methods. Each
  of them can generate code in the hidden: a harmless-looking `obj = other;`
  perhaps calls a copy constructor, one line hides a call through a *vtable*. It is
  exactly this transparency that makes C so valuable --- "what stands there happens,
  and only that" --- that softens in C++. On a machine where every byte and every
  clock counts, that is a real loss.
- **Weight and tools.** Some C++ features drag runtime support behind them:
  exceptions (`try`/`catch`) and runtime type information (RTTI) cost program
  memory and are therefore mostly switched off entirely on small targets. But then
  one writes a trimmed C++ that lacks precisely the parts for which one would have
  chosen it. Moreover the C compiler is available and mature for even the tiniest
  PIC variant; a full-fledged C++ compiler is not everywhere.
- **Simplicity as a virtue.** Firmware lives for decades and is tended by many
  hands. C is small enough that a human can keep the *whole* language in their head.
  C++ is many times larger; its language scope alone is a study of its own. Where
  reliability over years counts, a language that hides little and surprises little
  is often the cleverer choice --- not despite but *because of* its plainness.

\begin{hinweis}[Not "worse," but "at home elsewhere"]
This is no judgment on the worth of C++ or C\#. Both are magnificent languages in
their own territory --- C\# on servers and desktops, C++ everywhere that large,
complex programs \emph{profit} from abstraction, from game engines to browsers, and
quite genuinely on fatter microcontrollers. The point is a different one: on the
\emph{smallest} machine, transparency counts more than comfort, and there the
plainest tool wins. Whoever masters the small machine afterward understands the
large languages better too --- for they now know what those languages take off their
hands.
\end{hinweis}

There are, for the sake of completeness, younger challengers --- Rust, for instance,
which joins hardware-nearness with strict safety guarantees and is growing in the
embedded field. Yet for the PIC world, with its thousand variants and its C
compilers matured over decades, C remains to this day the lingua franca. That is
why it is the language of this book --- not out of nostalgia, but because for this
machine it is the right one.

## The price of power

It would be dishonest to close this chapter without naming the price. C's strengths
are at the same time its dangers. Because the language allows you everything, it
also allows you everything wrong. A pointer that points into the void silently
overwrites someone else's memory. A field index that runs over the edge reads
garbage or does damage. A forgotten `volatile` specification lets the compiler
"optimize away" a register access, and the program behaves inexplicably. C does not
catch these mistakes; it presupposes that you know what you are doing.

That sounds threatening, and it is --- but it is manageable. The art of defensive
firmware, to which we devote a whole later chapter, consists exactly in taming this
sharpness without giving up the power. Good PIC developers are not those who never
make a mistake, but those who know *where* C bites, and guide their fingers
accordingly.

\begin{hinweis}[The bargain with C]
C treats you like an adult. It assumes that you know what a byte is, where your
memory ends, and why a register can change of its own accord. In return it conceals
nothing from you and never stands in your way. This bargain is the core of embedded
programming --- and the reason why this book spends so much effort showing you the
machine for real.
\end{hinweis}

With that we have laid the foundation. We know the language and its origin
(Chapter 2), we know the machine (Chapter 3), and we now know why this language of
all languages reigns on this machine. One last question of the first part remains
before we get our hands dirty: *which* machines are there, really? In the next
chapter we spread the whole PIC dynasty out before you --- from the eight-leg tiny
part to the 32-bit heavyweight --- and draw the map on which the rest of the book
moves.
