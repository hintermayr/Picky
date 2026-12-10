# Preface {.unnumbered}

\epigraph{“A program is a letter a human writes to a machine --- and that other humans must read.”}{--- Mammut}

There are two ways to read this book. The first: you open to the chapter you
happen to need, read the register table, copy the example code, and return to
your workbench. That is fine. This book is also a reference work, and it will
serve you faithfully that way.

The second way is the one I prefer. Read it from the beginning. Not because the
order is some law, but because this book tells a story --- the story of a
language that was born in a back room at Bell Labs to write an operating system,
and that half a century later makes a light-emitting diode blink inside a chip
the size of a fingernail. Between those two points lies everything you need to
know to become a good firmware developer. And, like every good story, it comes to
you not as a loose heap of individual facts but as a path that leads from one
place to the next.

## Who is Mammut?

Mammut is me --- or, more precisely: Mammut is the voice that will guide you
through this book. An old engineer who has spent too many nights with an
oscilloscope and a cup of coffee gone cold to still believe that microcontrollers
*have to be* complicated. They are not. They are merely patient: they do exactly
what their registers say --- no more, no less, and never what you meant. The whole
art lies in meaning what you write.

We do not yet know each other well, so for now I will keep a certain politeness.
But I promise you: by the end of this book, we will know each other well enough.

## What you should bring

Little. You should be able to operate a computer and feel no fear of a command
line. Experience with a programming language --- any one --- helps, but is no
requirement; the parts about C begin at zero. You need no soldering experience,
for we will bring almost everything to life in the simulator first, before we
touch real silicon.

## What you will be able to do at the end

You will not merely write C, but *understand* why it looks the way it looks ---
and what each line actually costs the machine. You will be able to tell the five
great PIC families apart, from the tiny 8-bit baseline parts to the 32-bit PIC32
with its MIPS core. You will see GPIO, timers, UART, ADC, PWM, SPI, and I²C not
as alphabet soup but as old acquaintances. And you will write firmware that not
only works, but that another human --- perhaps you yourself, two years from now
--- can still read and repair.

## The tool: Picky

The examples in this book build on *Picky*, a lean development environment for
PIC microcontrollers that gathers free and official tools under one roof and
brings along a portable hardware abstraction (the *HAL*). Every code example in
this book can be compiled, simulated, and brought onto real hardware with Picky.
But you can also follow every line with a bare compiler and a text editor ---
Picky takes work off your hands, it hides nothing.

\begin{hinweis}[How to read the code]
Lines of code are numbered and set in a colored frame. When the text mentions a
register such as \lstinline|TRISB| or a function such as
\lstinline|hal_delay_ms()|, the identifier appears in typewriter type.
\textbf{Workshop} boxes invite you to an exercise of your own;
\textbf{Note} boxes sum up what one is later glad to remember --- often because I
once forgot it myself.
\end{hinweis}

Turn the page. It is night in a small lab, and a light-emitting diode is about to
light up for the first time.

*--- Mammut*
