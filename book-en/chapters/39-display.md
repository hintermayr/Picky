# 39 Workshop: Driving a Display

\epigraph{“A device with a display of its own needs no witness anymore --- it speaks for itself.”}{--- Mammut}

So far our device spoke only to the PC. Now we give it a face of its own: a character
display that shows values, entirely without a computer attached. We take the classic
HD44780 text display, connected via an I²C port expander --- so we need only the two
lines from Chapter 27. The project shows how to build, out of the HAL building blocks,
a *driver* for a foreign component.

## The principle: commands and data

An HD44780 display understands two kinds of bytes: *commands* (clear display, set
cursor) and *data* (the characters to be shown). A control bit distinguishes them. Over
the I²C expander you send each byte, accompanied by a few control lines that the
expander switches for us. The details of the expander vary --- the *pattern*, though, is
instructive and everywhere similar: out of small send functions you build layer upon
layer a comfortable driver.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=42mm, minimum height=8mm, align=center},
  top/.style={box, fill=pickyAccent!14},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[top] (app) {\texttt{lcd\_print("23.4 C")}};
  \node[box, below=of app] (char) {\texttt{lcd\_zeichen(c)} — one character};
  \node[box, below=of char] (byte) {\texttt{lcd\_sende(byte, modus)}};
  \node[box, below=of byte] (i2c) {\texttt{hal\_i2c\_*} — bus};
  \draw[arr] (app) -- (char);
  \draw[arr] (char) -- (byte);
  \draw[arr] (byte) -- (i2c);
\end{tikzpicture}
\caption{A driver in layers: comfortable on top (\texttt{lcd\_print}), the bare I²C bus
below. Each layer uses only the one beneath.}
\end{figure}

## The driver in layers

```c
#include "hal.h"
#define LCD_ADR 0x27           /* I2C address of the port expander */

/* lowest layer: one byte to the display, modus = 0 command / 1 data */
static void lcd_sende(uint8_t wert, uint8_t modus)
{
    hal_i2c_start((LCD_ADR << 1) | 0);
    hal_i2c_write(modus ? 0x01 : 0x00);   /* control bit: data or command */
    hal_i2c_write(wert);                   /* the actual byte              */
    hal_i2c_stop();
    hal_delay_us(50);                      /* display needs a moment       */
}

/* middle layer: show one character */
static void lcd_zeichen(char c) { lcd_sende((uint8_t)c, 1); }

/* upper layer: a whole string */
static void lcd_print(const char *s) { while (*s) lcd_zeichen(*s++); }

static void lcd_init(void)
{
    hal_i2c_init(100000);
    hal_delay_ms(50);
    lcd_sende(0x38, 0);   /* 8-bit, 2 lines, 5x8 */
    lcd_sende(0x0C, 0);   /* display on, cursor off */
    lcd_sende(0x01, 0);   /* clear */
    hal_delay_ms(2);
    lcd_sende(0x06, 0);   /* cursor advances to the right */
}

int main(void)
{
    lcd_init();
    lcd_print("Picky LCD");
    for (;;) { }
}
```

## The description in detail

The heart is the layering (Chapters 14 and 34). `lcd_sende` is the *lowest* layer: it
speaks the I²C bus directly (Chapter 27) --- start with write address, a control byte
that distinguishes command/data, then the payload byte, stop, and a tiny pause, because
the display needs a few microseconds to digest. Above it lies `lcd_zeichen`, which does
nothing further than call `lcd_sende` with mode "data." And at the very top `lcd_print`,
which runs through a string character by character, up to the null byte (Chapter 15),
and hands each to `lcd_zeichen`.

This layering is no end in itself. Each level uses only the one beneath and hides its
toil: whoever writes `lcd_print("Hello")` does not think about I²C start conditions. It
is exactly the principle of the HAL (Chapter 34), here in miniature for a single
component --- and it is the way you tame every foreign chip: below the raw bus accesses,
on top a comfortable vocabulary.

`lcd_init` sends the initialization commands in the order prescribed by the datasheet
--- such fixed sequences are usual with displays and always stand in the component's
datasheet.

\begin{hinweis}[Every driver begins in the datasheet]
The numbers \texttt{0x38}, \texttt{0x0C}, \texttt{0x01} seem arbitrary --- they stand
that way in the HD44780 datasheet. To write a driver always means: read the component's
datasheet, look up its commands and timing requirements, and cast them into code. The
\emph{structure} (layers, bus accesses) is everywhere the same; the \emph{numbers} are
peculiar to each component. That is why reading datasheets (the workshop from
Chapter 3!) is a core competence --- no driver arises without it.
\end{hinweis}

\begin{werkstatt}[Extension: Set the cursor and show the temperature]
Connect the display with the thermometer from Chapter 37:
\begin{enumerate}
  \item Write \texttt{lcd\_cursor(zeile, spalte)}, which sets the write location.
  \item Show the temperature in the first line, updated every second.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Cursor.} The HD44780 sets the write location by command \texttt{0x80 +
address}; line 0 begins at 0x00, line 1 at 0x40:

\begin{verbatim}
static void lcd_cursor(uint8_t zeile, uint8_t spalte)
{
    uint8_t adr = (zeile == 0 ? 0x00 : 0x40) + spalte;
    lcd_sende(0x80 | adr, 0);   /* Set-DDRAM-Address command */
}
\end{verbatim}

\textbf{2. Display.} You use \texttt{sende\_temp} from Chapter 37 --- only now you give
the digits to the display instead of to the UART. Most cleanly you first assemble the
text in a small buffer and then call \texttt{lcd\_print}:

\begin{verbatim}
hal_timer0_init_ms(1000);
for (;;) {
    if (hal_timer0_expired()) {
        int16_t t = miss_temperatur();   /* from Chapter 37 */
        lcd_cursor(0, 0);
        lcd_print("Temp: ");
        /* output t as "23.4 C" -- the same fixed-point logic as in Ch. 37, */
        /* only with lcd_zeichen instead of hal_uart_write */
    }
}
\end{verbatim}

\textbf{The core thought:} the \emph{logic} of the temperature output (integer part,
point, decimal place) is the same as in Chapter 37 --- only the \emph{output target}
changes from UART to display. Had we from the start routed the output through an
interchangeable "send one character" function, we would now have to swap only that.
That is the deeper worth of layers and functions: you change \emph{where to}, not
\emph{how}. Here the order from Chapter 14 pays off a second time.
\end{loesung}

With display, drive, and sensing, our device is almost complete. What is missing is a
method to let the many tasks --- blink, measure, display, listen for buttons --- run
cleanly side by side when they become more than a handful. For that one needs a simple
*scheduler*. To it the next chapter devotes itself.
