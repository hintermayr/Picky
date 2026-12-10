# Appendix E: Where to Go From Here

This book is a beginning, not an end. Whoever wants to dig deeper will find the paths here ---
deliberately brief, for the best source about a chip is and remains its datasheet.

## The datasheet: the first and last source

Every PIC has a *datasheet*, often several hundred pages, and a more compact
*Family Reference Manual* for the peripheral details. There stand the true
register names, the config bits, the timing requirements, the pin assignments. Every workshop in this
book began in the datasheet (Chapters 3, 39). One does not read it from front to back,
but looks things up on purpose: the chapter on the peripheral one happens to need. This
ability --- to be able to *use* a datasheet --- separates the hobbyist from the developer.
The datasheets of all the chips treated here are available free of charge from Microchip.

## The language C itself

- **Kernighan \& Ritchie, “The C Programming Language”** --- the classic, lean book
  by the language's inventors (Chapter 2). Old, but in its clarity unsurpassed to this day.
- **The C standard** (C99/C11/C17) --- the last word when in doubt about what the language
  guarantees. For everyday work a good reference work suffices; for edge cases (overflow,
  undefined behavior, Chapter 11) a look into the standard is worth it.

## The tools

- **SDCC** (Small Device C Compiler) --- the free compiler for the 8-bit PICs, with a
  thorough manual. Free software, also for experiments without licensing costs.
- **gputils** (gpasm, gplink) and **gpsim** --- free assembler/linker and simulator for
  the 8-bit world, the backbone of Picky's simulation (Chapter 10).
- **Microchip XC8 / XC16 / XC32** and **MPLAB X** --- the manufacturer's own compilers and
  the device database from which Picky draws its more than 2400 controllers (Appendix A,
  Chapter 6). The free-to-use XC variants suffice for everything in this book.

## And then?

The next step is not a book, but a board. Find yourself a small,
real project --- a lamp that reacts to brightness; a thermometer with a display;
a data logger for the houseplant --- and build it to the end, with all the vexation and
all the joy that go with it. Nothing teaches so thoroughly as a device of your own that
at first refuses and in the end does, after all, what you had thought up.

\begin{hinweis}[Mammut's last piece of advice]
Stay curious and stay honest --- toward the chip and toward yourself.
The chip never lies (Chapter 46); it does what you tell it. Your task is to understand ever
more precisely what it is you are actually telling it. This understanding has no end, and
that is the beauty of it. Enjoy the journey --- the chips are waiting for you.
\end{hinweis}
