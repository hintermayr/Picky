# 23 UART: the Chip Learns to Speak

\epigraph{“The first complete message a chip sends, you never forget.”}{--- Mammut}

So far our microcontroller has answered only with light. Now we teach it real words.
The *UART* --- the *Universal Asynchronous Receiver/Transmitter* --- is the most
classic serial interface, and for the developer it is invaluable: over it the chip
sends text to the PC, and it is the most important tool for watching a program
think when no debugger is to hand.

## How two wires become words

"Serial" means: the bits of a byte are pushed one after another over *one* line,
bit by bit, instead of all eight at once. "Asynchronous" means: there is no shared
clock line --- sender and receiver must agree beforehand on a *speed*, the *baud
rate* (bits per second, say 9600 or 115200). Both then count the bit duration
themselves. Exactly for that reason UART needs a precise time base (Chapter 20): if
the clocks of sender and receiver deviate too far, the message falls apart into
garbage.

Two wires suffice: *TX* (the chip sends) and *RX* (the chip receives), connected
crosswise --- TX of the one to RX of the other.

\begin{hinweis}[Baud rate must be the same on both sides]
The most frequent UART mishap: chip sends at 9600 baud, the terminal on the PC is
set to 115200 --- the result is confused characters. Second most frequent: the chip
runs on the internal RC oscillator, whose imprecision (Chapter 20) distorts the baud
rate so far that nothing fits anymore. For reliable UART it holds: the same baud
rate on both sides \emph{and} a crystal as the clock source.
\end{hinweis}

## UART with the HAL

The HAL makes sending and receiving a matter of a few lines:

```c
void    hal_uart_init(uint32_t baud);   /* start the interface */
void    hal_uart_write(uint8_t c);      /* send one byte       */
void    hal_uart_puts(const char *s);   /* send a string */
uint8_t hal_uart_available(void);       /* 1 when a byte is there  */
uint8_t hal_uart_read(void);            /* read one byte (waits)  */
```

A complete echo program --- the chip gives back what it receives, and greets at
startup:

```c
#include "hal.h"

int main(void)
{
    hal_uart_init(9600);
    hal_uart_puts("Picky UART ready.\r\n");

    for (;;) {
        if (hal_uart_available()) {   /* has a byte arrived? */
            uint8_t c = hal_uart_read();
            hal_uart_write(c);        /* send exactly this byte back */
        }
    }
}
```

Let us describe the course. `hal_uart_init(9600)` sets up the interface at 9600
baud --- internally the HAL computes, from `F_CPU` and the desired baud rate, the
matching divider value for the baud-rate register. `hal_uart_puts` sends the
greeting character by character up to the terminating null byte (Chapter 15); the
`\r\n` produces a line break that most terminals expect. In the loop
`hal_uart_available()` asks whether the hardware has received a byte; only then does
`hal_uart_read()` read it --- otherwise this function would *block* and wait for a
byte. The received byte goes straight back with `hal_uart_write`: an echo.

\begin{hinweis}[\texttt{available()} before \texttt{read()}]
\texttt{hal\_uart\_read()} is \emph{blocking}: if no byte is there, it waits until
one comes --- and the main loop stands still that long. Therefore, in a reactive
loop, one always asks \texttt{hal\_uart\_available()} first and reads only when
something is really present. Thus the loop stays free for other tasks. For larger
amounts of data one uses an interrupt-filled receive buffer (Chapter 22) --- the
workshop in Chapter 36 builds that out.
\end{hinweis}

## Sending numbers, not only text

Often you want to send not a fixed text, but a *value* --- say a measurement. For
that you must first turn the number into its digit characters. The principle is
shown by this little function, which sends a number 0…255 as decimal text:

```c
void uart_zahl(uint8_t n)
{
    char buf[4];              /* max. "255" + null byte */
    uint8_t i = 0;
    if (n == 0) { hal_uart_write('0'); return; }
    while (n > 0) {           /* collect digits from the back */
        buf[i++] = '0' + (n % 10);   /* last digit as a character */
        n /= 10;                     /* cut off the rest */
    }
    while (i > 0) {           /* send in reverse order */
        hal_uart_write(buf[--i]);
    }
}
```

The core is `'0' + (n % 10)`: the ASCII characters of the digits lie one after
another without gaps, so the character for the digit 7 is simply `'0' + 7`. `n % 10`
yields the last digit, `n /= 10` cuts it off --- thus one collects the digits from
the back and then sends them backward, so that they appear the right way round.

\begin{werkstatt}[Exercise: A serial menu]
The chip is to react to single key presses in the terminal: \texttt{'1'} switches
an LED on, \texttt{'0'} off, \texttt{'?'} sends a help text. Design the main loop.
\end{werkstatt}

\begin{loesung}
A \texttt{switch} over the received byte suffices --- a tiny state logic:

\begin{verbatim}
hal_uart_init(9600);
hal_uart_puts("1=on 0=off ?=help\r\n");
HAL_PIN_OUTPUT(LED);
for (;;) {
    if (!hal_uart_available()) continue;   /* nothing there -> on */
    uint8_t c = hal_uart_read();
    switch (c) {
        case '1': HAL_PIN_WRITE(LED, 1);
                  hal_uart_puts("LED on\r\n");  break;
        case '0': HAL_PIN_WRITE(LED, 0);
                  hal_uart_puts("LED off\r\n"); break;
        case '?': hal_uart_puts("1=on 0=off ?=help\r\n"); break;
        default:  hal_uart_puts("?\r\n");       break;
    }
}
\end{verbatim}

\textbf{Description.} \texttt{if (!hal\_uart\_available()) continue;} keeps the loop
reactive: without a received byte it jumps straight back to the beginning and could
handle other tasks there. If a byte comes, the \texttt{switch} (Chapter 13)
branches by the character. The \texttt{default} branch catches everything
unexpected and returns a question mark --- a small but important courtesy: the
device answers \emph{always}, so that the user knows it is alive. This "serial
menu" is the basic scaffold of the serial console, which we build out in Chapter 36
into a full-fledged command interpreter.
\end{loesung}

The chip now speaks and hears. But so far it knows the world only digitally --- on
or off, 0 or 1. Reality is analog: temperatures, voltages, brightnesses move
steplessly. To capture them, the chip needs a special organ that turns the analog
into numbers --- the analog-to-digital converter. The next chapter belongs to it.
