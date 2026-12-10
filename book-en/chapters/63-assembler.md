\part{Under the Hood: Assembler and Compiler}

# 63 Assembler: the naked machine

\epigraph{“Whoever has once thought in assembler writes better C forever after.”}{--- Mammut}

This book has celebrated C because it stands close to the machine. Now we take the
last step and touch the machine itself: *assembler*, the symbolic form of the raw
machine instructions. Not because you ought to write firmware in it --- one rarely
does that nowadays --- but because understanding assembler illuminates everything
that lies above it. Whoever sees how few, how simple the steps are that the CPU
truly takes understands at last *why* C behaves the way it behaves. We take the
Mid-Range PIC (PIC16) as our teaching example, because its simplicity becomes a
virtue here.

## A machine with one bucket: the W register

The Mid-Range PIC is radically simple. Its heart is a *single* working register,
the *W* (*working register*) --- a single 8-bit bucket through which almost all
data must pass. To compute here means: fetch something into W, do something with W,
put W away again. Beside it sit the *file registers* --- the whole of RAM and all
hardware registers, addressed uniformly as numbered memory cells.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  r/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=18mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[r, fill=pickyAccent!16] (w) {\textbf{W}\\{\scriptsize 8 bit}};
  \node[r, right=24mm of w] (alu) {ALU\\{\scriptsize computes}};
  \node[r, below=12mm of alu] (f) {file registers\\{\scriptsize RAM + SFRs}};
  \draw[arr] (w) -- (alu);
  \draw[arr] (f) -- (alu);
  \draw[arr] (alu) to[bend left=30] node[above,pickyGray,font=\scriptsize]{result} (w);
  \draw[arr] (alu.east) to[out=0,in=0] node[right,pickyGray,font=\scriptsize]{or back into the file} (f.east);
\end{tikzpicture}
\caption{The Mid-Range data flow: values move over W and the file registers through the ALU --- one bucket, many cells.}
\end{figure}

This explains a peculiarity of many PIC instructions: they have a *destination bit*
`d` that says *where* the result goes --- back into W (`,w`) or into the file cell
(`,f`). The same addition can thus fill W or update the memory cell, depending on a
single bit in the instruction.

## The instruction set: few, but enough

The Mid-Range PIC knows only *35 instructions* --- a tiny supply, yet one with
which anything can still be built. They fall into a few groups:

- **Moving:** `movlw k` (load the constant *k* into W), `movwf f` (write W into
  file *f*), `movf f,d` (move file *f* into W or back).
- **Arithmetic/logic:** `addwf`, `subwf`, `andwf`, `iorwf`, `xorwf`, plus `incf`, `decf`.
- **Bits:** `bsf f,b` (set bit *b* in *f*), `bcf f,b` (clear it) --- the foundation
  of all GPIO work.
- **Branching:** `btfss`/`btfsc` (test a bit, skip the next instruction if
  set/clear), `goto`, `call`/`return`.

\begin{hinweis}[Branching by skipping]
The Mid-Range PIC has no “jump if equal” like larger CPUs. Instead
\texttt{btfss}/\texttt{btfsc} tests a single bit and \emph{skips the next
instruction}, depending on the outcome. A branch is therefore built out of “test
bit, skip a \texttt{goto}”. It is precisely this tininess of the instruction set
that is the reason a \texttt{if} in C decomposes into several machine instructions
on the PIC16 --- and why a bit test is especially cheap there: it already \emph{is}
a single machine instruction.
\end{hinweis}

## Blink in assembler

Nothing makes it more tangible than the familiar blink --- this time without C, in
pure Mid-Range assembler (gpasm/MPASM syntax, schematic):

```asm
        #include <p16f877a.inc>

        ORG     0x0000          ; reset vector: here the chip starts
        goto    START

START:
        bcf     STATUS, RP1
        bsf     STATUS, RP0     ; select bank 1 (TRIS lives there)
        bcf     TRISB, 0        ; RB0 as output (0 = output)
        bcf     STATUS, RP0     ; back to bank 0

SCHLEIFE:
        bsf     PORTB, 0        ; LED on  (set bit 0)
        call    WARTE
        bcf     PORTB, 0        ; LED off (clear bit 0)
        call    WARTE
        goto    SCHLEIFE        ; repeat forever

WARTE:                          ; crude counting loop as a delay
        movlw   0xFF
        movwf   0x20            ; counter into a free RAM cell
WARTE_L:
        decfsz  0x20, f         ; count down, skip the goto at 0
        goto    WARTE_L
        return

        END
```

Read it as what the CPU literally does: set a bit (`bsf PORTB,0` --- the LED on), a
counting loop as a delay, clear a bit, wait again, and back to the start via `goto`.
The `bsf PORTB,0` is exactly the *one* machine instruction that Chapter 4 spoke of
--- here you see it in the wild. The whole program is nothing but a handful of such
elementary steps.

\begin{hinweis}[Bank switching: the Mid-Range's plague]
Did the \texttt{bsf STATUS, RP0} catch your eye? The Mid-Range PIC addresses only a
small file area directly and splits memory into \emph{banks} that you must switch
between --- \texttt{TRISB} lies in a different bank than \texttt{PORTB}. This bank
switching is an eternal source of errors in assembler programming and one of the
reasons you are glad the C compiler takes it off your hands. Whoever has once spent
an hour hunting a bug that was only a forgotten bank switch values C all the more.
\end{hinweis}

## When assembler still makes sense today

Firmware is written in C today. Yet a few niches remain in which assembler counts:

- **Time-critical kernels:** a delay accurate to the clock, an interrupt routine
  that must finish in a few cycles --- there one counts cycles, and that is only
  exactly possible in assembler.
- **Startup code:** the very first instructions after reset, before the C runtime
  environment stands (setting up the stack, zeroing variables), are often assembler.
- **Understanding and debugging:** when a compiler produces something unexpected,
  you read the assembler listing (Chapter 64) --- and must be able to understand it.

\begin{aufgabe}[Learning to read assembler]
Translate these three C lines in your head into Mid-Range assembler, using only the
instructions shown above: \texttt{PORTB = 0;} then \texttt{if (PORTA \& 1) PORTB = 0xFF;}.
Roughly how many machine instructions does it become, and which part costs the most
--- the assignment or the test? What does that tell you about the true cost of a
seemingly harmless \texttt{if}?
\end{aufgabe}

\begin{loesung}
\texttt{PORTB = 0;} is \texttt{clrf PORTB} --- \emph{one} instruction. The test
\texttt{if (PORTA \& 1) PORTB = 0xFF;} needs more: test the bit and skip if needed
(\texttt{btfss PORTA, 0}), a \texttt{goto} over the body, and the body itself
(\texttt{movlw 0xFF} / \texttt{movwf PORTB}). So roughly:
\begin{verbatim}
        clrf    PORTB          ; PORTB = 0
        btfss   PORTA, 0       ; if bit 0 is set, skip the goto
        goto    WEITER         ; otherwise skip the body
        movlw   0xFF
        movwf   PORTB          ; PORTB = 0xFF
WEITER:
\end{verbatim}
The \emph{test} costs more instructions than the assignment --- although it looks
more harmless in the C source. The lesson: control flow (branches, jumps) is not
free on small machines; every \texttt{if} becomes test-plus-jump. That does not mean
you avoid \texttt{if} --- it means that in hot loops you know where the cycles go and
place a test there deliberately. Precisely this feeling for the costs is the gift a
glance into the assembler makes to the C programmer.
\end{loesung}

We have seen the naked machine --- one bucket, a few cells, 35 instructions. The
next question presses itself upon us: how does the compiler get from our comfortable
C to exactly these instructions? The way from the C line to assembler, step by step
and very precisely, is the subject of the next chapter.
