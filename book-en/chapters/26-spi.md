# 26 SPI: the Fast Wire Between Chips

\epigraph{“Four wires, one clock, no chatter --- SPI is the motorway among the buses.”}{--- Mammut}

So far our chip spoke with the human (UART) and measured the world (ADC). Now it
learns to talk with *other chips* --- with memories, sensors, displays, radio
modules. The first and fastest of these bus standards is *SPI*, the *Serial
Peripheral Interface*. It is simple, fast, and at home in countless devices.

## Four lines, one controller

SPI knows a *controller* (formerly *master*) --- mostly our
microcontroller --- and one or more *peripherals* (formerly *slaves*).
The controller sets the clock; all transmission happens in its rhythm. Four lines form
the bus:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=22mm,
  chip/.style={draw=pickyAccent, line width=0.9pt, rounded corners=3pt,
               fill=pickyAccent!12, minimum width=26mm, minimum height=20mm, align=center},
  lab/.style={font=\sffamily\scriptsize, text=pickyGray}]
  \node[chip] (m) {\textbf{Controller}\\{\scriptsize (MCU)}};
  \node[chip, right=34mm of m] (s) {\textbf{Peripheral}\\{\scriptsize (sensor)}};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] (m.east |- 0,0.6) ++(0,0) -- ++(34mm,0)
      node[lab, midway, above]{SCK (clock)};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] ([yshift=2mm]m.east) -- ([yshift=2mm]s.west)
      node[lab, midway, above]{MOSI (controller $\to$ peripheral)};
  \draw[{Stealth[length=2mm]}-, pickyAccentD, line width=0.8pt] ([yshift=-3mm]m.east) -- ([yshift=-3mm]s.west)
      node[lab, midway, below]{MISO (peripheral $\to$ controller)};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] ([yshift=-7mm]m.east) -- ([yshift=-7mm]s.west)
      node[lab, midway, below]{SS (select)};
\end{tikzpicture}
\caption{The SPI bus: clock (SCK), two data lines (MOSI/MISO), and a select
(SS). The controller clocks, the peripheral obeys.}
\end{figure}

- **SCK** --- the clock, produced by the controller. Every pulse pushes a bit.
- **MOSI** --- *Master Out, Slave In*: data from the controller to the peripheral.
- **MISO** --- *Master In, Slave Out*: data from the peripheral to the controller.
- **SS** --- *Slave Select*: the controller pulls this line to low to say "you are now
  meant". Several peripherals get an SS of their own each.

The elegant thing: SPI is a *ring exchange*. With every clock pulse the controller
pushes one bit out (MOSI) and pulls one in at the same time (MISO). Sending and
receiving are the *same* event --- with every byte you send, you get one back.

## SPI with the HAL

Therefore the HAL also has only *one* transfer function:

```c
void    hal_spi_init(hal_spi_mode_t mode);  /* HAL_SPI_MASTER or _SLAVE */
uint8_t hal_spi_transfer(uint8_t data);     /* sends data, delivers the received byte */
```

Reading a register in an SPI sensor --- the typical pattern:

```c
#include "hal.h"
#define CS  B, 2          /* chip select (SS) on RB2 */

uint8_t sensor_register(uint8_t adr)
{
    HAL_PIN_WRITE(CS, 0);               /* select peripheral (SS to low) */
    hal_spi_transfer(adr | 0x80);       /* send address (bit 7 = "read") */
    uint8_t wert = hal_spi_transfer(0); /* send dummy, read in the answer */
    HAL_PIN_WRITE(CS, 1);               /* release selection (SS to high) */
    return wert;
}
```

Let us describe the course precisely. First `HAL_PIN_WRITE(CS, 0)` pulls the select
line to low --- only now does the peripheral listen. We steer the SS here as an
ordinary GPIO leg, for which leg the peripheral gets is decided by the wiring. Then we
send the register address; the set bit 7 (`| 0x80`) is, with many sensors, the
convention for "I want to read". The second `hal_spi_transfer(0)` looks like
sending, but serves the *receiving*: we push an inconsequential null byte out, only
to produce the eight clock pulses under which the peripheral pushes its answer in on
MISO. This byte is the return value. Finally `HAL_PIN_WRITE(CS, 1)` frees the bus
again.

\begin{hinweis}[Sending is receiving]
The most frequent thinking error with SPI: "I only want to \emph{read}, why must I
send something?" Because the controller produces the clock and the peripheral can only
answer \emph{in} the clock. Without a sent byte there are no clock pulses --- and
without clock pulses no answer. So one sends a dummy byte \emph{in order} to be able
to receive. Conversely, with pure sending one simply ignores the byte delivered
back.
\end{hinweis}

## Clock subtleties: Mode 0 to 3

SPI has a catch: controller and peripheral must agree on at which *clock edge* a bit
counts and whether the clock lies high or low in the rest state. These two decisions
give four *modes* (Mode 0 to 3). If the peripheral is on Mode 0 and the controller on Mode
3, only nonsense arrives. The peripheral's datasheet says which mode applies; the HAL
and the configurator set it accordingly.

\begin{werkstatt}[Exercise: Writing a byte into an SPI EEPROM]
A small SPI EEPROM expects, for writing: first a command byte \texttt{0x02}
(``write''), then two address bytes (high, low), then the data byte --- all with SS
active. Write the function \texttt{eeprom\_write(uint16\_t adr, uint8\_t wert)}.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#define CS  B, 2

void eeprom_write(uint16_t adr, uint8_t wert)
{
    HAL_PIN_WRITE(CS, 0);                    /* select device */
    hal_spi_transfer(0x02);                  /* command: write */
    hal_spi_transfer((uint8_t)(adr >> 8));   /* address, upper byte */
    hal_spi_transfer((uint8_t)(adr & 0xFF)); /* address, lower byte */
    hal_spi_transfer(wert);                  /* the data byte */
    HAL_PIN_WRITE(CS, 1);                    /* release selection -> write begins */
}
\end{verbatim}

\textbf{Description.} The whole transmission stands between \texttt{CS}-low and
\texttt{CS}-high --- with SPI the release of the selection often marks the end of a
command and triggers, at the EEPROM, the actual write. The 16-bit address we break
into two bytes: \texttt{adr >> 8} shifts the upper byte down (Chapter 12),
\texttt{adr \& 0xFF} masks the lower one out. The casts \texttt{(uint8\_t)} make
clear that we send exactly one byte each. The return values of the \texttt{transfer}
calls we ignore here --- after all, we only \emph{write}. A real EEPROM routine
would beforehand send a ``write enable'' command and afterward wait for the end of
the write; the pattern, however --- \emph{select, clock out command and data,
deselect} --- is the same with all SPI devices.
\end{loesung}

SPI is fast, but wasteful with lines: each peripheral needs its own SS, and four wires
flow. Where legs are scarce and tempo secondary, there is a more sparing bus that
gets by with only *two* lines for any number of participants --- I²C. The next
chapter belongs to it.
