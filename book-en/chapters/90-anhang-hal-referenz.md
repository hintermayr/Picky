\appendix

# Appendix A: The HAL Reference

This appendix lists the complete Picky HAL (*Hardware Abstraction Layer*), just as
it is defined in `hal/include/hal.h`. Every function is usable the same way across all families;
the family-specific registers lie hidden beneath it (Chapter
34). The pin macros take port and bit as two arguments, e.g. `HAL_PIN_OUTPUT(B, 0)`.

## Digital Input and Output (GPIO)

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\textbf{Macro} & \textbf{Effect} \\
\hline
\texttt{HAL\_PIN\_OUTPUT(P, b)} & switch leg as an output \\
\texttt{HAL\_PIN\_INPUT(P, b)}  & switch leg as an input \\
\texttt{HAL\_PIN\_ANALOG(P, b)} & leg as an analog input (for the ADC) \\
\texttt{HAL\_PIN\_PULLUP(P, b)} & activate internal pull-up resistor \\
\texttt{HAL\_PIN\_WRITE(P, b, v)} & set output to 0 or 1 \\
\texttt{HAL\_PIN\_READ(P, b)}   & read input level (0 or 1) \\
\texttt{HAL\_PIN\_TOGGLE(P, b)} & toggle output \\
\hline
\end{tabular}
\end{center}

## Time

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_delay\_ms(n)} & block for n milliseconds \\
\texttt{hal\_delay\_us(n)} & block for n microseconds \\
\texttt{hal\_timer0\_init\_ms(n)} & set timer 0 to an n-ms interval \\
\texttt{hal\_timer0\_expired()} & true when the interval is up (resets) \\
\texttt{hal\_timer1\_init\_ms(n)} & as above, second timer \\
\texttt{hal\_timer1\_expired()} & as above \\
\hline
\end{tabular}
\end{center}

The delays reckon with `F_CPU`: if this value does not match the real clock,
every time is wrong (Chapter 20, 46).

## Serial Interface (UART)

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_uart\_init(baud)} & start UART at the baud rate \\
\texttt{hal\_uart\_write(b)}   & send one byte \\
\texttt{hal\_uart\_puts(s)}    & send a string \\
\texttt{hal\_uart\_available()} & true when a byte has been received \\
\texttt{hal\_uart\_read()}     & fetch the received byte \\
\hline
\end{tabular}
\end{center}

## Analog-to-Digital Converter (ADC)

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_adc\_init()}   & switch on the converter \\
\texttt{hal\_adc\_read(k)}  & convert channel k, raw value (usually 0…1023) \\
\hline
\end{tabular}
\end{center}

## PWM

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_pwm\_init(hz)}      & start PWM at the frequency hz \\
\texttt{hal\_pwm\_duty\_pct(p)}  & duty cycle to p percent (0…100) \\
\hline
\end{tabular}
\end{center}

## SPI and I²C

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_spi\_init(hz)}       & start SPI master at the clock frequency \\
\texttt{hal\_spi\_transfer(b)}    & send one byte and receive at the same time \\
\texttt{hal\_i2c\_init(hz)}       & start I²C master \\
\texttt{hal\_i2c\_start(adr)}     & start condition with address byte \\
\texttt{hal\_i2c\_write(b)}       & send one byte \\
\texttt{hal\_i2c\_read(ack)}      & receive one byte (ack = 1: keep reading) \\
\texttt{hal\_i2c\_stop()}         & stop condition \\
\hline
\end{tabular}
\end{center}

## Interrupts

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_interrupt\_global\_enable()}  & enable interrupts globally \\
\texttt{hal\_interrupt\_global\_disable()} & disable interrupts globally \\
\hline
\end{tabular}
\end{center}

## The HAL in Action --- a Mini-Program

The individual functions join into complete programs that look *the same across all families*.
The following example reads an analog value, reports it over UART, and makes an LED blink in
time --- without a single family-specific register line:

```c
#include "hal.h"

int main(void) {
    HAL_PIN_OUTPUT(B, 0);          /* LED on RB0                       */
    HAL_PIN_ANALOG(A, 0);          /* RA0 as analog input              */
    hal_adc_init();
    hal_uart_init(9600);
    hal_timer0_init_ms(500);       /* 500-ms tick for the blinking     */

    for (;;) {
        if (hal_timer0_expired()) {         /* every 500 ms:           */
            HAL_PIN_TOGGLE(B, 0);           /* toggle LED              */
            uint16_t roh = hal_adc_read(0); /* convert channel 0       */
            hal_uart_puts("ADC=");
            uart_zahl16(roh);               /* own helper (Ch. 23)     */
            hal_uart_puts("\r\n");
        }
        /* loop keeps spinning freely -- nothing blocks (Ch. 35)       */
    }
}
```

Read how the documented functions play together: the initialization at the top sets up pins,
ADC, UART, and timer; the loop checks the timer *non-blockingly* (Chapter 35) and, when it
expires, does its three tasks. Exactly this program runs --- after choosing the family and the pins in the
configurator (Chapter 48) --- from the PIC16 to the PIC32, without changing a line. That is the whole
point of a HAL (Chapter 34).

\begin{hinweis}[What the HAL deliberately does not have]
The HAL covers the common peripherals, not every special function. For EEPROM/NVM
(Chapter 29, 41) you write the two small wrappers \texttt{nvm\_read}/\texttt{nvm\_write}
yourself, because the procedures are too different per family; the watchdog you reset directly
with the intrinsic \texttt{CLRWDT()} (Chapter 28, 43). Helper functions such as
\texttt{uart\_zahl16} (send a number as text, Chapter 23) likewise belong to the application code,
not the HAL --- they build on \texttt{hal\_uart\_write}.
\end{hinweis}

\begin{hinweis}[Maturity --- named honestly]
GPIO, time, and UART are thoroughly proven across all families. ADC, timer, PWM, SPI, and
I²C are register-safeguarded but not hardware-tested-everywhere starting points ---
checked on 8-bit in the simulator, on 16-/32-bit via disassembly. Before you adopt them into a
serious device, check the respective module against the datasheet of your
chip. That is no weakness, but honesty: a HAL is a beginning, not a
promise.
\end{hinweis}
