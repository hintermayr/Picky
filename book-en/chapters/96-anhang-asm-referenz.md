# Appendix I: Assembler Quick Reference

This appendix sums up the instruction world of the 8-bit PICs in such a way that one can *read* a
listing --- not in order to program in assembler (the compiler does that today, Chapter 64), but
to understand what it has produced. The exact instruction list and the cycle counts stand in the
datasheet of the concrete chip; here it is about the *way of thinking* and the most common instructions.

\begin{hinweis}[Everything turns on W and the file registers]
The 8-bit PIC has a single central working register, the \texttt{W} (for \emph{Working}).
Almost every instruction moves data \emph{through} W: from a memory location (a \emph{file register},
\texttt{f}) to W, computed there, back again. The “destination bit” \texttt{d} of many instructions
says where the result goes: \texttt{d=0} (often written as \texttt{,w}) to W, \texttt{d=1}
(\texttt{,f}) back into the file register. Whoever internalizes this reads half the PIC world.
\end{hinweis}

## Moving data

```asm
movlw  0x25      ; load the constant (literal) 0x25 into W
movwf  PORTB     ; write W into the file register PORTB
movf   PORTA, w  ; load PORTA into W (d=0 -> destination W)
movf   zaehler,f ; load zaehler into itself (sets the Z flag in the process!)
clrf   PORTB     ; set the file register PORTB to 0
clrw             ; set W to 0
```

## Arithmetic and logical operations

```asm
addlw  1         ; W = W + 1 (literal)
addwf  summe,f   ; summe = summe + W (result back into the register)
subwf  wert,w    ; W = wert - W
incf   zaehler,f ; zaehler = zaehler + 1
decf   zaehler,f ; zaehler = zaehler - 1
andlw  0x0F      ; W = W AND 0x0F (mask the lower 4 bits)
iorwf  flags,f   ; flags = flags OR W (set bits)
xorlw  0xFF      ; W = W XOR 0xFF (flip all bits)
```

## Single bits and register addressing

```asm
bsf    PORTB, 0  ; set bit 0 of PORTB     (Bit Set File)
bcf    PORTB, 0  ; clear bit 0 of PORTB   (Bit Clear File)
```

That is the assembler equivalent of \texttt{LATB |= (1<<0)} and \texttt{\&= \~{}(1<<0)} in C
(Chapter 12) --- a single instruction, because the PIC can do the bit setting in hardware.

## Branching and jumping

```asm
btfss  STATUS, Z ; "Bit Test File, Skip if Set": skips the
                 ; next instruction if the Z flag is set
goto   schleife  ; unconditional jump to the label
call   unterprog ; call a subroutine (return address onto the stack)
return           ; return from the subroutine
retlw  0x00      ; return and deliver a constant in W in the process
```

\begin{hinweis}[The PIC knows no “if”, only “skip the next instruction”]
The most striking peculiarity: there is no comparison jump like “jump if equal”.
Instead a \texttt{btfsc}/\texttt{btfss} tests a flag and \emph{skips the one
following instruction} or not. An \texttt{if} from C is assembled from this: first an operation
that sets a flag (such as \texttt{subwf}, which on equality sets the Z flag), then a
\texttt{btfss STATUS,Z}, then a \texttt{goto}. Whoever recognizes this again in the listing understands why
a harmless C \texttt{if} sometimes becomes several assembler lines (Chapter 64).
\end{hinweis}

## The status flags

After arithmetic instructions the \texttt{STATUS} register holds the important flags, from which all
branches are fed:

- **Z (Zero):** set when the last result was zero --- the basis of every
  equality comparison.
- **C (Carry):** carry of the addition or “no borrow” of the subtraction --- carries the
  greater/less information.
- **DC (Digit Carry):** carry out of the lower half-byte --- for BCD arithmetic.

A C comparison \texttt{if (a > b)} becomes in the listing a subtraction plus a test of the
C flag; \texttt{if (a == b)} a subtraction plus a test of the Z flag. So the compiler translates
every condition into a flag and a conditional skip --- the whole control logic of the chip built on
three bits.
