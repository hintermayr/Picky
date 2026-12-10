# 64 How the compiler translates C into assembler

\epigraph{“The compiler is no magician. It is a very conscientious translator --- and you can look over its shoulder.”}{--- Mammut}

In the last chapter we got to know the naked machine instructions. Now we build the
bridge that makes all the comfort of this book possible in the first place: how does
a C line become a sequence of machine instructions? We look very closely over the
compiler's shoulder --- construct by construct --- and translate each one by hand
alongside, the way it does. Afterwards you will read an assembler listing no longer
as a secret script, but as the literal translation of your own code.

## The listing: the compiler shows its work

Every PIC compiler can output its result as an *assembler listing* --- your C beside
the generated assembler. With XC8, say, via a switch; with SDCC an `.asm` file
appears. The listing is the most important tool of this chapter: it is the truth
about what the machine really does. Whenever you are unsure whether a C formulation
is efficient --- look.

\begin{hinweis}[The golden habit]
Look once at the listing of \emph{one} of your functions. Not to optimize, but to
\emph{see}. Almost everyone who does this for the first time has the same double
surprise: how \emph{few} instructions a familiar line becomes --- and how
\emph{cleverly} the compiler solves some things you would never have hit upon
yourself. This one habit turns a C programmer into a firmware engineer.
\end{hinweis}

## Assignment and constant

Let us begin quite simply. The C line `PORTB = 0x55;` must write the constant `0x55`
into the register `PORTB`. But the Mid-Range PIC cannot write a constant *directly*
into a file cell --- it must take the detour through W (Chapter 63):

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm]
  \node[align=left, font=\ttfamily\small] (c) {PORTB = 0x55;};
  \node[pickyGray, right=14mm of c] (arr) {$\longrightarrow$};
  \node[align=left, font=\ttfamily\small, right=14mm of arr] (a)
    {movlw 0x55\\movwf PORTB};
  \node[pickyGray, font=\scriptsize, below=1mm of c] {one C line};
  \node[pickyGray, font=\scriptsize, below=1mm of a] {two machine instructions};
\end{tikzpicture}
\caption{An assignment decomposes into “constant into W” and “W into register” --- the bucket W lies in between.}
\end{figure}

Already here one sees the principle: C hides the bucket W, the compiler inserts it.
An *assignment of zero* the compiler can even cast into a single instruction (`clrf
PORTB`), because there is a special instruction for it --- a first example of the
fact that the compiler chooses the most fitting instruction sequence, not the most
obvious one.

## Arithmetic: `a = b + c`

An addition of two variables follows the bucket pattern: fetch one operand into W,
add the other to it, put the result away. Suppose `a`, `b`, `c` lie in file cells:

```asm
; a = b + c;
        movf    b, w        ; W = b   (b into the bucket)
        addwf   c, w        ; W = W + c = b + c
        movwf   a           ; a = W
```

Three instructions. Note the `,w` in `addwf c,w`: the destination bit (Chapter 63)
steers the result into W instead of into `c` --- so `c` stays unchanged. Had the
compiler produced `addwf c,f`, `c` would have been overwritten. By such subtleties
one recognizes how precisely the compiler thinks along.

\begin{hinweis}[Why 16-bit arithmetic on the PIC16 is expensive]
What happens with \texttt{uint16\_t} on an 8-bit PIC? The bucket W is only 8 bits
wide --- so the compiler must break every 16-bit operation into \emph{two} 8-bit
steps: first add the lower eight bits, then the upper ones \emph{with carry}. An
addition thus becomes four or five instructions instead of three. This is exactly
what Chapter 11 meant when it advised choosing the narrowest sufficient width: every
superfluous byte of width costs real instructions on the small parts in \emph{every}
calculation.
\end{hinweis}

## The branch: `if`

An `if` does not exist directly in machine language --- it is built from *testing a
bit* and *skipping* (Chapter 63). The C line `if (PORTA & 1) PORTB = 0xFF;` the
compiler translates in effect to:

```asm
; if (PORTA & 1) ...
        btfss   PORTA, 0    ; test bit 0; skip next instruction if set
        goto    ENDE_IF     ; (bit was 0) -> skip the body
        movlw   0xFF        ; body:
        movwf   PORTB       ;   PORTB = 0xFF
ENDE_IF:
```

The logic is turned on its head: the compiler tests *for the opposite* of the
condition and then jumps over the body. This is the usual pattern --- “check
whether the case does *not* occur, and then skip”. From this one sees why a simple
bit test (`if (PORTA & 1)`) is especially cheap: it hits exactly the `btfss`
instruction. A test like `if (x > 10)` is more expensive, because first a comparison
(a subtraction) must set the flags.

## The loop: `for`

A counting loop combines assignment, comparison and jump-back. Let us look at a
down-counting loop, which the compiler especially likes to produce because it can
test against zero:

```asm
; for (i = 10; i != 0; i--) { ... }
        movlw   10
        movwf   i           ; i = 10
SCHLEIFE:
        ; ... body ...
        decfsz  i, f        ; i--; skip the goto if i is now 0
        goto    SCHLEIFE
```

The instruction `decfsz` (*decrement, skip if zero*) unites counting down *and* the
test against zero in *one* instruction --- precisely why a *down*-counting loop on
the PIC is often cheaper than one counting up, which would need its own comparison.
A good compiler recognizes this and turns the loop around when the direction does
not matter. Here you see how hardware peculiarities strike through into the
translation.

\begin{hinweis}[Why \texttt{while(1)} is just a \texttt{goto}]
The endless loop \texttt{for(;;)} or \texttt{while(1)}, the heart of every firmware
(Chapter 8), becomes a single \texttt{goto} onto itself --- no comparison, no
condition, nothing. The compiler \emph{sees} that the condition is always true and
leaves the test out entirely. This is the cheapest conceivable construct and the
reason the main loop costs practically nothing beyond what stands inside it.
\end{hinweis}

## The function call

A call `warte();` becomes `call WARTE` --- and the `return` at the end of the
function becomes `return`. In between lies the work that Chapter 14a described: the
`call` lays the return address onto the hardware stack, `return` fetches it back.
Arguments and return value the compiler passes, depending on the calling convention,
over W and fixed memory cells --- on the Mid-Range usually over *fixed* places (not
over a RAM stack), which Chapter 14a explained as the overlay model. In the listing
you see all of that openly: where the arguments wander, where the return value lands.

## Array access

`messwerte[i]` is comfortable in C --- in machine language it is *address
arithmetic* (Chapter 15a). The compiler takes the array's base address, adds `i`
(times the element size) and accesses via an *indirect* access. On the Mid-Range
this happens over a special register pair (`FSR`/`INDF`): `FSR` gets the computed
address, an access to `INDF` then reads/writes *the cell that FSR points to*. Thus
the square bracket becomes a small calculation plus an indirect access --- exactly
the pointer arithmetic that Chapter 15a described as “an array is a pointer”, here
in instructions.

\begin{aufgabe}[Two formulations, one listing]
Write two C functions that do the same thing --- set a bit in \texttt{PORTB} ---
once as \texttt{PORTB |= (1<<3);} and once as \texttt{PORTBbits.RB3 = 1;}. Predict
\emph{before} looking which produces fewer machine instructions, and give your
reasons. Then think of \texttt{bsf} from Chapter 63 --- does that change your
prediction?
\end{aufgabe}

\begin{loesung}
The surprise: both almost certainly produce the \emph{same} single instruction ---
\texttt{bsf PORTB, 3}. The naive thought “\texttt{PORTB |= (1<<3)} is read, or,
write back --- so three instructions” holds for a general processor, but the PIC
has in \texttt{bsf} a \emph{dedicated bit-set instruction}. A good compiler
\emph{recognizes} the pattern “set exactly one bit” and maps it onto \texttt{bsf}
--- no matter whether you wrote it as an or-mask or as a named bit field. The lesson
is double: first, the two spellings are identical at runtime, so choose the
\emph{more readable} one. Second --- and more important --- this very case confirms
the golden habit: had you guessed, half would be off; the listing tells the truth.
Only be careful if \texttt{PORTB} lies across a bank boundary or is \texttt{volatile}
with a side effect --- then the compiler may spell out the read-modify-write after
all, and you see it by looking.
\end{loesung}

We have translated every basic construct of C into machine instructions and seen in
the process that the compiler is often *cleverer* than one thinks --- it chooses
special instructions, turns loops around, fuses patterns together. This cleverness
has a name: *optimization*. How an optimizing compiler works and why it sometimes
does exactly the right thing and sometimes something astonishing is clarified by the
next chapter.
