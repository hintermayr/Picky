# 89ha Numbers as Text --- without printf

\epigraph{“\texttt{printf} is a Swiss army knife. On a small PIC you would rather carry the one knife you need.”}{--- Mammut}

As soon as firmware speaks with humans --- over a console, a display, a log ---, it must
turn numbers into *text*: out of the number 42 the two characters “4” and “2”. Conversely it must
turn typed text back into numbers. The convenient way would be `printf` and `scanf` --- but those
are surprisingly expensive on small chips. This chapter shows why, and how to do it leanly
yourself.

## Why not just printf?

`printf` is powerful: it formats integers, floating-point numbers, hex, with widths and fill characters,
according to a format string read at runtime. This power has a price that weighs heavily on a
small PIC:

- **Code size:** a full `printf` implementation pulls kilobytes of code into the flash --- often more
  than the whole rest of the program needs. The `%f` floating-point support alone is huge.
- **Stack and time:** evaluating the format string at runtime costs computing time and stack,
  and `printf` is not without further ado non-blocking or interrupt-safe.

\begin{hinweis}[Check the lean printf variant --- or avoid it]
Many embedded toolchains offer a \emph{slimmed-down} \texttt{printf} variant (without
floating point, with reduced formats) that you activate by a compiler switch or library choice
--- that often halves the space needed (Chapter 54). Check first whether your toolchain offers it.
Where every byte of flash matters, or where you need full control and interrupt safety,
you are better off writing the two or three conversions yourself --- they are small and instructive.
\end{hinweis}

## Number to text: pulling digits out backwards

Turning an integer into text is at heart a sequence of “divide by 10 and take the
remainder”: the remainder of the division by 10 is the last digit, the quotient the rest of the number ---
you repeat that until nothing is left. The digits arise *backwards* (last
first), so at the end you reverse the order:

```c
/* uint16_t as decimal text; buf must be >= 6 bytes (max "65535"+'\0') */
void u16_to_str(uint16_t wert, char *buf) {
    char tmp[6];
    uint8_t i = 0;
    do {
        tmp[i++] = (char)('0' + (wert % 10u));  /* last digit as a character */
        wert /= 10u;                             /* shorten the number       */
    } while (wert > 0u);
    uint8_t j = 0;
    while (i > 0u) { buf[j++] = tmp[--i]; }       /* backwards -> right way round */
    buf[j] = '\0';
}
```

The trick \texttt{'0' + digit} turns the numeric value 0--9 into the corresponding ASCII *character*
“0”--“9” (Chapter 11): the digit characters lie seamlessly one after another in the character set. The
`do`-`while` loop runs at least once, so that even the number 0 yields the character “0”.

## Text to number: summing up digits

The reverse way reads the characters from *left* and builds the number up by, at each digit,
multiplying the result so far by 10 and adding the new digit:

```c
/* decimal text -> uint16_t; stops at the first non-digit character */
uint16_t str_to_u16(const char *s) {
    uint16_t wert = 0u;
    while (*s >= '0' && *s <= '9') {        /* only real digits            */
        wert = wert * 10u + (uint16_t)(*s - '0');  /* '0'..'9' -> 0..9      */
        s++;
    }
    return wert;
}
```

The \texttt{*s - '0'} is the inverse of the above: it turns the character “7” into the numeric value
7. The condition \texttt{*s >= '0' \&\& *s <= '9'} is at the same time the *check*: as soon as a character
comes that is not a digit (a space, a letter, the terminating null byte), the
conversion stops --- thus exactly the same function processes the number argument from the
command interpreter (Chapter 89h).

\begin{hinweis}[Consider overflow and sign]
The lean \texttt{str\_to\_u16} does \emph{not} check for overflow: if someone types “99999”, the
\texttt{uint16\_t} overflows (Chapter 11) and silently delivers a wrong value. Where the input
comes from outside (and it almost always does), a \emph{limit check} belongs with it --- before the
multiplication, test whether \texttt{wert} would become too large, and otherwise abort or clamp. For
negative numbers you treat a leading \texttt{'-'} separately and reckon with a
signed type. This hardening is the same principle as with the interpreter: distrust every input
from outside (Chapters 43, 89h).
\end{hinweis}

\begin{aufgabe}[Outputting hexadecimal]
The decimal output above divides by 10. How do you change \texttt{u16\_to\_str} so that it outputs
\emph{hexadecimal} (base 16, digits 0--9 and A--F)? Name the two changes and
explain why hex is often the better choice for register values.
\end{aufgabe}

\begin{loesung}
\textbf{Two changes:} \textbf{(1)} Instead of dividing and taking modulo by 10, you divide/mod by
\textbf{16}: \texttt{wert \% 16u} delivers the last hex digit (0--15), \texttt{wert /= 16u}
shortens. \textbf{(2)} The digit 0--15 must be translated into the right \emph{character} --- and here
\texttt{'0' + digit} no longer suffices, for from 10 on come letters: \texttt{ziffer < 10 ? ('0' +
ziffer) : ('A' + ziffer - 10)}. So 0--9 → “0”--“9” and 10--15 → “A”--“F”. The rest (collect backwards,
then reverse) stays the same; the buffer may be a little shorter (max “FFFF”+null byte = 5
bytes). \textbf{Why hex is better for registers:} one hex digit corresponds to exactly four bits (one
nibble, Appendix G) --- you almost \emph{see} the bits directly. \texttt{0xA3} you read at once as
\texttt{1010 0011}; the decimal form “163” does not reveal the bit structure. With registers, masks, and
flags, where \emph{individual bits} matter (Chapters 12, 16), the hex output is therefore much
more useful than the decimal. (That is also why the debugger shows register values in hex.) \textbf{The
lesson:} the same “divide and remainder” mechanics generate \emph{any} base --- only the divisor and the
digit-to-character mapping change. Whoever has understood it once never again needs the
heavyweight \texttt{printf} for such outputs.
\end{loesung}

Now the firmware can read and write numbers. One number that especially often wants to be turned into something
human-readable is the *time*: a real-time clock delivers naked seconds,
the human wants a date. How to compute the one into the other is shown by the next chapter.
