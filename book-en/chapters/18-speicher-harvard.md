# 18 Memory and Harvard: Two Separate Worlds

\epigraph{“On the PIC, code and data live in different houses --- and the mail is not forwarded automatically.”}{--- Mammut}

To close the third part, we deepen a peculiarity we have already met several times
and that deeply shapes the thinking about memory on the small PICs: the *Harvard
architecture*, which separates program and data physically. Whoever understands it
grasps a whole class of otherwise baffling error messages --- and writes code that
uses the scarce resources cleverly.

## Two memories, two buses

Recall Chapter 3: the 8- and 16-bit PICs follow the *Harvard architecture*. Program
memory (flash) and data memory (RAM) are separated not only logically, but
*physically* --- each with its own bus. The CPU fetches instructions over the one
and data over the other, even simultaneously. That makes the chip fast and
predictable. But it has a consequence: a pointer that refers into RAM cannot read
the flash, and vice versa. They are two separate worlds of addresses that merely
happen to resemble each other in numbers.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily, node distance=10mm,
  mem/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
              fill=codeBg, minimum width=34mm, minimum height=16mm, align=center},
  cpu/.style={draw=pickyAccent, line width=1pt, rounded corners=3pt,
              fill=pickyAccent!14, minimum width=22mm, minimum height=16mm, align=center,
              font=\sffamily\bfseries},
  arr/.style={{Stealth[length=2.4mm]}-{Stealth[length=2.4mm]}, line width=0.9pt, draw=pickyGray}]
  \node[cpu] (cpu) {CPU};
  \node[mem, left=16mm of cpu]  (flash) {Flash\\{\scriptsize program + constants}};
  \node[mem, right=16mm of cpu] (ram)   {RAM\\{\scriptsize variables}};
  \draw[arr] (flash) -- node[above,font=\scriptsize\itshape,text=pickyGray]{instruction bus} (cpu);
  \draw[arr] (cpu)   -- node[above,font=\scriptsize\itshape,text=pickyGray]{data bus} (ram);
\end{tikzpicture}
\caption{Harvard: separate buses for program and data. Two worlds, one processor.}
\end{figure}

## The Harvard trap in practice

The separation most often strikes with constant strings. Let us look at a seemingly
harmless piece of code that wants to send a text over UART:

```c
const char *gruss = "Hello, World!";   /* text lies in FLASH */

void sende(const char *s)
{
    while (*s) {            /* as long as the null byte is not reached */
        uart_byte(*s);     /* send one character */
        s++;               /* advance to the next character */
    }
}
```

Let us describe it in detail. `const char *gruss = "Hello, World!"` stores the
string as a constant --- and on an 8-bit PIC it ends up in the *flash*, since it
never changes and RAM is too precious. The pointer `gruss`, by contrast, is an
ordinary variable and refers with a *data* address to this flash location. In
`sende`, `*s` dereferences this address --- but over the *data* bus, which leads
into RAM, not into the flash. On a classic 8-bit PIC you thereby read *not* the
greeting, but some random RAM byte. The program compiles without error, but outputs
garbage.

\begin{hinweis}[Why this never happens on the PC]
A PC (and the PIC32) follows the \emph{von Neumann} architecture: code and data
share \emph{one} address space and \emph{one} bus. There a pointer points anywhere,
no matter whether to code or data --- the trap does not exist at all. That is why a
program carried over from PC C feels "normal" on the PIC32 and suddenly
treacherous on the PIC16. It is not the language that changes, but the architecture
beneath it.
\end{hinweis}

## How compilers bridge the gulf

The compilers know the problem and offer ways out --- only different ones:

- **SDCC (pic14/pic16):** constants in flash you mark with keywords like
  `__code`; there are special access functions to read them. Often it also suffices
  to lay out `const` data so that the compiler generates the right access itself.
- **XC8:** historically with `const` and special qualifiers; newer versions hide
  much and store `const` sensibly.
- **XC16 (PIC24/dsPIC):** 16-bit PICs have a mechanism (*Program Space
  Visibility*) that fades a section of the flash into the data space, so that
  normal pointers to constants work.
- **XC32 (PIC32):** von Neumann --- no special treatment needed.

For portable code this is an annoyance. The clean solution is to lock such details
into the HAL: a function `hal_print(const char *s)` that internally chooses the
right access for each family, so that the application code notices nothing of it.
Exactly this encapsulation is the deeper reason why the effort of a HAL pays off.

## Saving RAM: const belongs in the flash

The separation also has a gratifying side. Large, unchanging tables --- say a
characteristic curve for converting ADC values, or the bit patterns for a
seven-segment display --- belong in the flash, not in the scarce RAM. The little
word `const` is the key to it:

```c
/* 10 support points of a characteristic curve — in flash, costs no RAM */
const uint16_t kennlinie[10] = {
    0, 112, 227, 345, 468, 597, 733, 878, 1004, 1023
};
```

Without `const`, the compiler would lay these 20 bytes in RAM --- on a chip with
256 bytes of RAM a palpable waste. With `const` they move into the flash, where
there is more room anyway, and the RAM stays free for what really changes. On the
8-bit PICs, however, you must then heed the flash read access described above --- a
compromise that the HAL takes off your hands.

\begin{werkstatt}[Exercise: Laying out a lookup table]
You want to convert raw ADC values (0…255) into percent (0…100), but without
division at runtime --- that is expensive on small PICs. Design:

\begin{enumerate}
  \item A lookup table that contains, for each of the 256 possible ADC values, the
        percentage value. Where should it lie --- RAM or flash? Which type?
  \item The function \texttt{uint8\_t prozent(uint8\_t adc)}, which \emph{looks up}
        the value instead of computing it.
  \item How much RAM does the right placement save, and why is the table variant on
        an 8-bit PIC often faster than \texttt{adc*100/255}?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Table.} 256 percentage values, each between 0 and 100 --- that fits into
one \texttt{uint8\_t} each. As \texttt{const}, the table belongs in the flash, for
it never changes:

\begin{verbatim}
const uint8_t adc_prozent[256] = {
    0, 0, 1, 1, 2, ...  /* precomputed: round(i*100/255) */
};
\end{verbatim}

\textbf{2. Function.} The lookup is a single array access:

\begin{verbatim}
uint8_t prozent(uint8_t adc)
{
    return adc_prozent[adc];   /* one flash read access, no division */
}
\end{verbatim}

Because \texttt{adc} can only be 0…255 and the table has 256 entries, the index can
never run off the edge --- the width of the type guarantees the safety (Chapters 11
\& 15). On an 8-bit PIC you would address the flash access, depending on the
compiler, through \texttt{const}/\texttt{\_\_code}; the HAL can encapsulate that.

\textbf{3. Trade-off.} The table costs 256 bytes of \emph{flash} and \emph{zero}
bytes of RAM --- decisive on a chip with 256 bytes of RAM. The expression
\texttt{adc*100/255} would need, at runtime, a multiplication \emph{and} a
division; the 8-bit PICs have no hardware division, the compiler would have to
resolve it into a long sequence of instructions. The table access, by contrast, is
done in a few cycles. That is a classic \emph{time-against-space trade}: we
sacrifice flash memory to save computing time (and RAM) --- in firmware often
exactly the right direction.
\end{loesung}

With that, the third part ends. We now master the language C for the machine ---
from the types through bits, control flow, functions, pointers, and `struct`s up to
`volatile`, the preprocessor, and the Harvard separation. The vocabulary is
complete. In the fourth part we apply it at last to the peripherals: we learn to
master the sense organs and hands of the microcontroller --- beginning with the
digital inputs and outputs, the GPIO.
