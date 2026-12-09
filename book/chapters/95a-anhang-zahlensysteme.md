# Anhang G: Zahlensysteme und Bitoperationen

Firmware rechnet dauernd mit Bits, Bytes, Hexadezimalzahlen und Vorzeichen. Dieser Anhang fasst das
Rechnen damit kompakt zusammen --- zum Nachschlagen, wenn beim Lesen eines Registerwerts oder einer
Bitmaske der Faden reißt. Die ausführliche Einführung steht in den Kapiteln 11 und 12.

## Dezimal, Binär, Hexadezimal

Dieselbe Zahl, drei Schreibweisen. Hexadezimal ist in der Firmware beliebt, weil *eine* Hex-Ziffer
genau *vier* Bits (ein *Nibble*) abbildet --- man sieht die Bits fast direkt:

```
Dezimal   Binär        Hex     in C
   0       0000 0000    0x00    0 oder 0x00
  10       0000 1010    0x0A    10 oder 0x0A
  15       0000 1111    0x0F    0x0F
  16       0001 0000    0x10    0x10
 128       1000 0000    0x80    0x80   (Bit 7)
 170       1010 1010    0xAA    0xAA
 255       1111 1111    0xFF    0xFF   (alle 8 Bit)
```

Merkhilfen: \texttt{0xFF} = 255 = alle acht Bit eines Bytes gesetzt; \texttt{0x80} = 128 = nur das
höchste Bit (Bit 7); \texttt{0x0F} maskiert das untere Nibble, \texttt{0xF0} das obere. In C
schreibt man Binärkonstanten als \texttt{0b1010} (bei vielen Compilern), Hex als \texttt{0x…}, und
das Suffix \texttt{u} (\texttt{0xFFu}) macht die Konstante \emph{unsigned}.

## Die Zweierpotenzen

Fast jede Bitarithmetik dreht sich um Zweierpotenzen. Die ersten auswendig zu kennen spart viel
Nachschlagen:

```
 2^0 = 1       2^4 = 16       2^8  = 256
 2^1 = 2       2^5 = 32       2^10 = 1024  ("1 K")
 2^2 = 4       2^6 = 64       2^16 = 65536  (uint16_t-Bereich)
 2^3 = 8       2^7 = 128      2^32 = 4294967296 (uint32_t)
```

Ein \texttt{uint}$n$ fasst Werte von 0 bis $2^n - 1$. Daher: \texttt{uint8\_t} 0\dots255,
\texttt{uint16\_t} 0\dots65535, \texttt{uint32\_t} 0\dots rund 4,29 Milliarden. Das ist die Grundlage
jeder Überlaufüberlegung (Kapitel 11).

## Vorzeichen: das Zweierkomplement

Negative Zahlen stellt C im *Zweierkomplement* dar: Das höchste Bit ist das Vorzeichen (1 =
negativ), und $-x$ bildet man, indem man alle Bits kippt und 1 addiert. Bei 8 Bit:

```
  0000 0001 =  +1
  0000 0000 =   0
  1111 1111 =  -1    (alle Bits gekippt von 0, +1)
  1000 0000 = -128   (kleinste int8_t-Zahl)
  0111 1111 = +127   (größte int8_t-Zahl)
```

Ein \texttt{int8\_t} reicht also von $-128$ bis $+127$, ein \texttt{int16\_t} von $-32768$ bis
$+32767$. Der Vorzeichen-Überlauf (über $+127$ hinaus) ist in C *undefiniert* --- anders als beim
unsigned, der sauber modulo rechnet (Kapitel 11). Darum: für reine Zähler und Register stets
*unsigned* nehmen.

## Die Bitoperationen in C

```c
a & b     /* UND:  Bit im Ergebnis 1, wenn in BEIDEN 1   -> maskieren       */
a | b     /* ODER: Bit 1, wenn in MINDESTENS EINEM 1     -> Bits setzen     */
a ^ b     /* XOR:  Bit 1, wenn die beiden VERSCHIEDEN    -> Bits kippen     */
~a        /* NICHT: alle Bits kippen                     -> Maske negieren  */
a << n    /* nach links schieben (= * 2^n)               -> Bit an Position */
a >> n    /* nach rechts schieben (= / 2^n, unsigned)                        */
```

Daraus folgen die vier Grundgriffe der Registerarbeit (Kapitel 12):

```c
reg |=  (1u << n);     /* Bit n SETZEN,    übrige unberührt */
reg &= ~(1u << n);     /* Bit n LÖSCHEN,   übrige unberührt */
reg ^=  (1u << n);     /* Bit n KIPPEN,    übrige unberührt */
if (reg & (1u << n))   /* Bit n PRÜFEN (wahr, wenn gesetzt) */
```

Und das Maskieren mehrerer Bits auf einmal:

```c
wert &= 0x0F;                 /* nur das untere Nibble behalten */
wert = (wert & ~0x30) | 0x20; /* die Bits 4-5 auf den Wert 0b10 setzen */
```

\begin{hinweis}[Schieben und Maskieren statt Multiplizieren und Dividieren]
Auf einem Chip ohne schnellen Multiplizierer sind \texttt{x << 3} (mal 8) und \texttt{x >{}> 2}
(geteilt durch 4, unsigned) um ein Vielfaches billiger als \texttt{x * 8} bzw. \texttt{x / 4} ---
der Compiler macht das bei Zweierpotenzen von selbst (Kapitel 65), aber es hilft, es zu sehen.
Ebenso ersetzt \texttt{x \& (N-1)} die Operation \texttt{x \% N}, wenn \texttt{N} eine Zweierpotenz
ist --- der Grund, warum Ringpuffer gern eine Zweierpotenz-Größe haben (Kapitel 52). Bit-Arithmetik
ist die Sprache, in der der kleine Prozessor am schnellsten rechnet.
\end{hinweis}
