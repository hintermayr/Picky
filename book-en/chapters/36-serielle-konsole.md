# 36 Workshop: A Serial Console

\epigraph{“Give a device a command line, and you can talk with it like an old friend.”}{--- Mammut}

In this workshop we build perhaps the most useful tool of all firmware development: a
*serial console*. Over it you type commands at the PC, and the chip answers ---
switching LEDs, querying measured values, changing settings, all in plain text.
Whoever has once built a console into their device never wants to work without one
again: it is remote control, test bench, and debugger in one.

## The plan

We collect incoming characters line by line in a buffer until the user presses
*Enter*. Then we break the line into a command and evaluate it. The whole thing stays
non-blocking: between the characters the main loop spins freely and could operate an
LED chaser on the side.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=7mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (rx) {receive character};
  \node[box, right=14mm of rx] (buf) {into line buffer};
  \node[box, below=of buf] (enter) {Enter? line complete};
  \node[box, left=14mm of enter] (parse) {interpret command};
  \node[box, below=of parse] (act) {execute + answer};
  \draw[arr] (rx) -- (buf);
  \draw[arr] (buf) -- (enter);
  \draw[arr] (enter) -- (parse);
  \draw[arr] (parse) -- (act);
  \draw[arr] (act.west) -- ++(-6mm,0) |- (rx.west);
\end{tikzpicture}
\caption{The life of a command: collect characters, interpret on Enter, execute,
answer, from the top.}
\end{figure}

## The program

```c
#include "hal.h"
#include <string.h>

#define LED   B, 0
#define MAXZEILE 24

static char   zeile[MAXZEILE];
static uint8_t len = 0;

static void antwort(const char *s) { hal_uart_puts(s); hal_uart_puts("\r\n"); }

static void fuehre_aus(const char *cmd)
{
    if      (strcmp(cmd, "on")   == 0) { HAL_PIN_WRITE(LED, 1); antwort("ok: LED on"); }
    else if (strcmp(cmd, "off")  == 0) { HAL_PIN_WRITE(LED, 0); antwort("ok: LED off"); }
    else if (strcmp(cmd, "adc")  == 0) { uart_zahl16(hal_adc_read(0)); antwort(""); }
    else if (strcmp(cmd, "help") == 0) { antwort("on off adc help"); }
    else if (cmd[0] == '\0')           { /* empty line: ignore */ }
    else                               { antwort("? unknown"); }
}

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    HAL_PIN_OUTPUT(LED);
    antwort("Picky console. 'help' for commands.");

    for (;;) {
        if (!hal_uart_available()) continue;    /* nothing there: carry on */
        char c = (char)hal_uart_read();

        if (c == '\r' || c == '\n') {           /* Enter: line complete */
            zeile[len] = '\0';                  /* terminate the string */
            hal_uart_puts("\r\n");
            fuehre_aus(zeile);
            len = 0;                            /* reset the buffer */
        }
        else if (len < MAXZEILE - 1) {          /* take in the character */
            zeile[len++] = c;
            hal_uart_write((uint8_t)c);         /* echo: the typist sees himself */
        }
    }
}
```

## The description in detail

The *line buffer* `zeile` and its fill level `len` are the memory between the
characters. In the main loop `hal_uart_read()` fetches one character at a time --- but
only if `hal_uart_available()` reports one (Chapter 23); otherwise `continue` jumps
back immediately, and the loop stays free.

The logic distinguishes two cases. If the character is *Enter* (`\r` or `\n`), the
line is complete: `zeile[len] = '\0'` sets the terminating null byte (Chapter 15),
which turns the character array into a valid string, and `fuehre_aus(zeile)` interprets
it. Afterward `len = 0` --- the buffer is empty again. Otherwise `zeile[len++] = c`
takes in the character, but only as long as there is still room (`len < MAXZEILE -
1`) --- this bound is not ornament, but the protection against the buffer overflow from
Chapter 15: without it a long input stream would write past the end of the array. The
`hal_uart_write(c)` is the *echo* --- it sends every typed character back, so that the
user sees in the terminal what they are writing.

The evaluation in `fuehre_aus` is a chain of `strcmp` comparisons from `<string.h>`:
`strcmp` returns 0 when two strings are equal. Each known command triggers its action
and answers; `adc` reads the converter (Chapter 24) and sends the value; anything
unknown gets a polite "? unknown". That the device *always* answers --- even to
nonsense --- is the same politeness as in the serial menu from Chapter 23: the user
always knows that the console is alive.

\begin{hinweis}[Why not everything in an ISR?]
You could receive the characters by UART interrupt (Chapter 22) and place them in a
ring buffer --- for high data rates that is even necessary, so that no character is lost
while the main loop is busy. The \emph{interpreting} of the line, though, never belongs
in the ISR: it calls \texttt{strcmp}, sends answers, takes time. The division of labor
remains: \emph{ISR collects characters, main loop interprets the line} --- the golden
rule from Chapter 22.
\end{hinweis}

\begin{werkstatt}[Extension: A command with an argument]
Add a command \texttt{pwm <number>} that sets the PWM duty cycle to a value 0…100
(Chapter 25). How do you separate command and argument, and how do you convert the
text "75" into the number 75?
\end{werkstatt}

\begin{loesung}
You look for the space, split there, and convert the rest with a small text-to-number
function (the counterpart to \texttt{uart\_zahl} from Chapter 23):

\begin{verbatim}
static uint8_t text_zu_zahl(const char *s)
{
    uint16_t n = 0;
    while (*s >= '0' && *s <= '9')      /* digit by digit */
        n = n * 10 + (uint16_t)(*s++ - '0');
    return (n > 100) ? 100 : (uint8_t)n; /* clamp to 0..100 */
}
/* in fuehre_aus: */
else if (strncmp(cmd, "pwm ", 4) == 0) {
    hal_pwm_duty_pct(text_zu_zahl(cmd + 4));  /* after "pwm " cmd+4 points */
    antwort("ok");
}
\end{verbatim}

\textbf{Description.} \texttt{strncmp(cmd, "pwm ", 4)} checks only the first four
characters --- that is, whether the line begins with "pwm ". \texttt{cmd + 4} is then a
pointer to what comes after (pointer arithmetic, Chapter 15): the number as text.
\texttt{text\_zu\_zahl} builds it up digit by digit --- \texttt{*s - '0'} turns the
character \texttt{'7'} into the number 7 (the reverse of Chapter 23) --- and clamps the
result to 0…100, so that a typo like "pwm 999" does not feed the HAL an impossible duty
cycle. This \emph{checking of the input} is the first step toward defensive firmware,
to which we devote Chapter 43.
\end{loesung}

With the serial console we have built a universal tool that accompanies us through all
further projects. In the next chapter we connect it with a real sensor and build a
small thermometer --- from the raw ADC value to the readable temperature display.
