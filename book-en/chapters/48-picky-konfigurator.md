# 48 The Hardware Configurator

\epigraph{“First draw the wiring, then write the code --- not the other way around.”}{--- Mammut}

Every peripheral in this book began with the same diligent work: set a few registers,
enable a clock, assign legs. That is instructive when one does it *once* by hand --- and
tiresome when one repeats it on every project. Microchip has the *MPLAB Code Configurator*
(MCC) for this: a graphical interface that assigns pins and peripherals and generates
initialization code from them. Picky's *hardware configurator* follows the same idea ---
leaner, open, and without a database in the dark.

## What the configurator is --- and what it is not

Let us be honest about the claim. The configurator is **not** a register-exact clone of
the MCC; to rebuild such a thing for thousands of devices would be a life's work of its
own. What it accomplishes is what one most often needs in everyday work:

- the **graphical assignment** of pins and peripherals --- which SERCOM, which legs, which
  function;
- the choice of **clock source and clock frequency**;
- the setting of the most important **config bits** (fuses);
- and from that the **generation** of a readable header file that your `main.c` and the HAL
  automatically pick up.

That covers the lion's share. For exotic registers the direct access remains --- and that
you have learned after this book anyway.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
              fill=codeBg, minimum width=34mm, minimum height=10mm, align=center},
  gen/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
              fill=pickyAccent!14, minimum width=34mm, minimum height=10mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[box] (ui) {Configurator interface\\{\scriptsize clock · pins · peripherals}};
  \node[gen, below=of ui] (hdr) {\texttt{picky\_board.h}\\{\scriptsize generated macros}};
  \node[box, below left=10mm and -6mm of hdr] (hal) {HAL\\{\scriptsize reads the macros}};
  \node[box, below right=10mm and -6mm of hdr] (main) {\texttt{main.c}\\{\scriptsize your program}};
  \draw[arr] (ui) -- node[right,pickyGray]{\scriptsize generates} (hdr);
  \draw[arr] (hdr) -- (hal);
  \draw[arr] (hdr) -- (main);
\end{tikzpicture}
\caption{The configurator generates \texttt{picky\_board.h}; HAL and program pick it up automatically.}
\end{figure}

## The preselected MCU

A small but important detail first: the configurator opens already on *the* controller you
chose in the project. Whoever previously set `PIC16F877A` finds exactly this chip
preselected --- not some default value. If the project MCU changes while the configurator is
open, it switches over by itself. So you always describe the hardware on which you really
build.

That sounds self-evident, but it is not: it demands that the configurator *observe* the
project configuration and listen for changes. That is exactly what it does --- and spares
you the classic error of accidentally wiring the legs of the wrong chip.

## Clock and config bits

The first tab is for the clock. You choose the source (internal oscillator, crystal, PLL)
and the frequency. From this results the `F_CPU` to which all time functions of the HAL
refer (Chapter 20) --- `hal_delay_ms` computes with exactly this value.

Right next to it lie the *config bits*. These are the fuses from Chapter 28: watchdog on or
off, brown-out threshold, protection of the low-voltage-programming leg. The configurator
writes them as `#pragma config` lines (with XC8/XC16/XC32) or as the fitting SDCC form. A
wrongly set fuse is one of the most common reasons why a freshly flashed chip seems "dead"
--- here you see them in one place and can set them deliberately.

\begin{hinweis}[The most dangerous bit]
On many PICs a single fuse switches the clock from an external crystal to the internal
oscillator or the other way around. If it is set wrong, the chip runs at a different
frequency than intended --- or not at all, if no crystal is connected. The configurator
makes this choice visible; check it first when a restart behaves strangely.
\end{hinweis}

## Assign pins and peripherals

The heart of it is the pin assignment. For each peripheral you activate --- UART, SPI, I²C,
PWM ---, you fix *which legs* it uses and, where necessary, *which instance* of the module.
On the classic PICs the assignment is often hard-wired; on the more modern parts (and
especially on the PIC32C with their SERCOM blocks) it is freely selectable --- one and the
same SERCOM can be UART, SPI, or I²C, on different legs.

For the PIC32C the configurator therefore offers its own fields: the SERCOM number and the
legs in the speaking form `PA04/D` --- Port A, leg 4, peripheral function D. This mirrors
exactly the way of thinking of the ARM world, which we open in Chapter 50.

## The generated `picky_board.h`

When you press *Generate*, the configurator writes a header file --- with the PIC32C it is
called `picky_board.h` --- with nothing but `#define` lines. For a UART on SERCOM 3, say,
like this (shortened):

```c
/* generated by Picky's configurator -- do not change by hand */
#define PICKY_UART_SERCOM    3
#define PICKY_UART_TX_GROUP  0   /* Port A */
#define PICKY_UART_TX_PIN    4
#define PICKY_UART_TX_FUNC   3   /* function D */
#define PICKY_UART_RX_GROUP  0
#define PICKY_UART_RX_PIN    5
#define PICKY_UART_RX_FUNC   3
```

These macros are exactly the ones `hal_uart.c` waits for. The HAL has a default for every
value; the generated file overwrites it with your choice. In this way the bridge between
drawing and code arises, without your typing a single register address.

## How HAL and program find the file

The last trick is the automatic inclusion. Right at the top of `hal.h` stands:

```c
#if defined(__has_include)
#  if __has_include("picky_board.h")
#    include "picky_board.h"
#  endif
#endif
```

`__has_include` is a preprocessor test (Chapter 17): if the file exists, it is pulled in;
if it does not, nothing happens, and the HAL takes its default values. Picky also makes
sure the folder with the generated files lies in the search path. Result: you generate
`picky_board.h`, press *Build* --- and your peripheral runs on the drawn legs, without
`main.c` knowing even a line of it.

\begin{hinweis}[Do not change the generated file by hand]
Treat \texttt{picky\_board.h} like a compiled product: you \emph{generate} it anew, you do
not \emph{edit} it. Whoever writes into it by hand loses their change at the next
\emph{Generate} --- and, worse, loses the certainty that drawing and code agree. If you need
something the configurator cannot do, set it deliberately in \texttt{main.c}, clearly
separated from the generated part.
\end{hinweis}

\begin{werkstatt}[Draw a UART instead of typing it]
Set up a PIC32C project (say a \texttt{PIC32CM}; see Chapter 50) and configure a UART
\emph{without} a single register line:

\begin{enumerate}
  \item Open the configurator; check that your chip is preselected.
  \item Activate the UART, choose a SERCOM and two legs (e.g.\ \texttt{PA04/D} for TX,
        \texttt{PA05/D} for RX).
  \item Press \emph{Generate} and look at \texttt{picky\_board.h} --- do you recognize the
        macros again?
  \item Write into \texttt{main.c} only \texttt{hal\_uart\_init(9600); hal\_uart\_puts("Hello");}
        and build.
\end{enumerate}

The goal: to experience that the drawn assignment arrives in the build without further
intervention. In Chapter 50 we look at what actually happens on the ARM side in the
process.
\end{werkstatt}

The configurator takes the wiring work off our hands and generates code that fits the
chosen MCU. But what happens when this MCU *changes* --- when the PIC16 becomes a PIC32?
That is exactly the promise of the portable HAL, and the next chapter is devoted to it.
