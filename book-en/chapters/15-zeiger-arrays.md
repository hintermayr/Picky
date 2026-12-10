# 15 Pointers and Arrays: Addresses and Rows

\epigraph{“A pointer is not a number you have --- but a place you mean.”}{--- Mammut}

So now, the pointer --- for many the dark heart of C, but in truth one of the
clearest ideas of the language, once you see it rightly. A pointer is a variable
that does not *contain* a value, but *points* to a place where a value lies: an
address in memory. Without pointers there would be neither register accesses nor
buffers nor the HAL. Let us take the fear out of it.

## Address and content

Every variable lives at an address in memory. Two operators mediate between the
variable and its address:

```c
uint8_t wert = 42;       /* a variable with the content 42 */
uint8_t *p   = &wert;    /* p points to wert (&  = "address of") */

uint8_t x = *p;          /* x = 42   (*  = "content at the address") */
*p = 99;                 /* wert is now 99 — changed through the pointer */
```

Read the symbols as words: `&wert` means "the address of `wert`", `*p` means "the
content at the address that `p` points to". The star `*` thus has two roles: in the
declaration `uint8_t *p` it marks `p` *as* a pointer; in the expression `*p` it
*follows* the pointer to its content (one says: it *dereferences*).

\begin{hinweis}[The picture of the mailbox]
Picture memory as a wall full of numbered mailboxes. A variable is the
\emph{content} of a box; its address is the \emph{number} of the box. A pointer is
a slip of paper on which a box number is written. \texttt{\&} reads off the number,
\texttt{*} goes to the box with that number and looks inside. There is no more
magic to it than that.
\end{hinweis}

## What this is good for

Pointers solve three problems that would be unsolvable without them:

- **Functions that change.** In the last chapter we saw: values travel as a copy.
  If a function wants to change the caller's original, it gets the caller's address
  and writes through `*p`. Thus `lies_sensor(&ergebnis)` can deposit a result at
  the caller.
- **Not copying large things.** Passing a buffer of a hundred bytes as a copy would
  be waste. Instead you hand over its address --- four bytes or fewer --- and work
  through that.
- **Addressing hardware.** A register lies at a fixed address. A pointer to exactly
  that address makes the register into an ordinary variable. This is exactly how
  the register names of the manufacturer headers are defined.

## Arrays: values in rank and file

An *array* is a row of like-typed values, packed one after another in memory
without gaps:

```c
uint8_t messwerte[4] = { 10, 20, 30, 40 };
uint8_t dritter = messwerte[2];   /* 30 — counting starts at 0! */
```

The counting begins at **0**: the first element is `messwerte[0]`, the last, with
four elements, is `messwerte[3]`. This zero-counting is the most frequent
stumbling block of all --- and it is closely bound up with pointers, for in C array
and pointer are close relatives: the name `messwerte` stands almost everywhere for
the *address of the first element*. `messwerte[2]` is in truth "go to the start
address, advance two elements, look inside" --- pointer arithmetic with a friendly
notation.

\begin{hinweis}[The edge is sacred --- and unguarded]
C does \textbf{not} check whether an index lies in the valid range.
\texttt{messwerte[7]} on an array of length 4 reads (or overwrites!) foreign memory
--- without an error message, with unforeseeable consequences. This \emph{buffer
overflow} is one of the most dangerous sources of bugs in C. The remedy is
discipline: always bound loops with \texttt{i < laenge}, never with
\texttt{i <= laenge}, and keep the length as a named constant.
\end{hinweis}

## Strings are arrays

A text in C is nothing special, but an array of characters, terminated by an
invisible null byte (`'\0'`):

```c
char gruss[] = "Hello";   /* 6 bytes: 'H','a','l','l','o','\0' */
```

The terminating null byte marks the end; many functions (such as when sending over
UART) run character by character until they reach it. If you forget it --- say when
assembling texts in a buffer --- the machine happily reads on past the end, until
it happens to find a zero somewhere. Here too it holds: the edge is unguarded, care
is everything.

\begin{hinweis}[Harvard reminder]
On the 8-bit PICs, a constant string like \texttt{"Hello"} lies in \emph{program
memory}, separate from RAM (Chapter 3). An ordinary \texttt{char*}, however, points
into RAM. Older compilers therefore need special annotations (\texttt{const},
\texttt{\_\_rom}) to read such texts. The 32-bit PICs (von Neumann) do not know this
problem. Chapter 18 goes into it more deeply.
\end{hinweis}

\begin{werkstatt}[Forming an average]
Write --- first on paper --- a function that forms the average of an array of ADC
measurements:

\begin{enumerate}
  \item What parameters does it need? (Hint: a pointer to the values \emph{and}
        their count --- for the array does not "know" its own length.)
  \item What type does the sum need? With 1000 values of 0…1023, \texttt{uint16\_t}
        is not enough (Chapter 11!).
  \item How does the loop traverse the array without running off the edge?
  \item What does the function return when the count is 0? (Avoid dividing by
        zero!)
\end{enumerate}

That an array does not know its own length and that you must always carry it along
is one of the fundamental truths of C --- and the source of many bugs when you
forget it. Whoever writes this function cleanly has united pointers, arrays, and
widths in a single grip.
\end{werkstatt}

Pointers and arrays give us the means to address and to row up data. One building
block is still missing to bundle what belongs together --- and to address the
registers of the hardware with names instead of with bit masks: the `struct`. The
next chapter is devoted to it, and to the elegant way the manufacturer headers map
the registers with it.
