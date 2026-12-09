# Anhang G: Assembler-Kurzreferenz

Dieser Anhang fasst die Befehlswelt der 8-Bit-PICs so zusammen, dass man ein Listing *lesen*
kann --- nicht, um in Assembler zu programmieren (das tut heute der Compiler, Kapitel 64), sondern
um zu verstehen, was er erzeugt hat. Die genaue Befehlsliste und die Taktzahlen stehen im
Datenblatt des konkreten Chips; hier geht es um die *Denkweise* und die häufigsten Befehle.

\begin{hinweis}[Alles dreht sich um W und die Datei-Register]
Der 8-Bit-PIC hat ein einziges zentrales Arbeitsregister, das \texttt{W} (für \emph{Working}).
Fast jeder Befehl bewegt Daten \emph{durch} W: aus einem Speicherplatz (einem \emph{File Register},
\texttt{f}) nach W, dort verrechnet, wieder zurück. Das ,,Ziel-Bit`` \texttt{d} vieler Befehle
sagt, wohin das Ergebnis geht: \texttt{d=0} (oft als \texttt{,w} geschrieben) nach W, \texttt{d=1}
(\texttt{,f}) zurück ins File-Register. Wer das verinnerlicht, liest die halbe PIC-Welt.
\end{hinweis}

## Daten bewegen

```asm
movlw  0x25      ; lade die Konstante (literal) 0x25 nach W
movwf  PORTB     ; schreibe W in das File-Register PORTB
movf   PORTA, w  ; lade PORTA nach W (d=0 -> Ziel W)
movf   zaehler,f ; lade zaehler in sich selbst (setzt dabei das Z-Flag!)
clrf   PORTB     ; setze das File-Register PORTB auf 0
clrw             ; setze W auf 0
```

## Rechnen und logisch verknüpfen

```asm
addlw  1         ; W = W + 1 (literal)
addwf  summe,f   ; summe = summe + W (Ergebnis zurück ins Register)
subwf  wert,w    ; W = wert - W
incf   zaehler,f ; zaehler = zaehler + 1
decf   zaehler,f ; zaehler = zaehler - 1
andlw  0x0F      ; W = W AND 0x0F (untere 4 Bit maskieren)
iorwf  flags,f   ; flags = flags OR W (Bits setzen)
xorlw  0xFF      ; W = W XOR 0xFF (alle Bits kippen)
```

## Einzelne Bits und Register-Adressierung

```asm
bsf    PORTB, 0  ; Bit 0 von PORTB setzen   (Bit Set File)
bcf    PORTB, 0  ; Bit 0 von PORTB löschen  (Bit Clear File)
```

Das ist die Assembler-Entsprechung zu \texttt{LATB |= (1<<0)} bzw. \texttt{\&= \~{}(1<<0)} in C
(Kapitel 12) --- ein einziger Befehl, weil der PIC das Bitsetzen in Hardware kann.

## Verzweigen und springen

```asm
btfss  STATUS, Z ; "Bit Test File, Skip if Set": überspringt den
                 ; nächsten Befehl, wenn das Z-Flag gesetzt ist
goto   schleife  ; unbedingter Sprung zum Label
call   unterprog ; Unterprogramm aufrufen (Rücksprungadresse auf den Stack)
return           ; aus dem Unterprogramm zurück
retlw  0x00      ; zurück und dabei eine Konstante in W liefern
```

\begin{hinweis}[Der PIC kennt kein ,,if``, nur ,,überspringe den nächsten Befehl``]
Die auffälligste Eigenheit: Es gibt keinen Vergleichs-Sprung wie ,,springe, wenn gleich``.
Stattdessen prüft ein \texttt{btfsc}/\texttt{btfss} ein Flag und \emph{überspringt den einen
folgenden Befehl} oder nicht. Ein \texttt{if} aus C wird daraus zusammengesetzt: erst eine Operation,
die ein Flag setzt (etwa \texttt{subwf}, das bei Gleichheit das Z-Flag setzt), dann ein
\texttt{btfss STATUS,Z}, dann ein \texttt{goto}. Wer das im Listing wiedererkennt, versteht, warum
ein harmloses C-\texttt{if} manchmal zu mehreren Assembler-Zeilen wird (Kapitel 64).
\end{hinweis}

## Die Status-Flags

Nach Rechenbefehlen stehen im \texttt{STATUS}-Register die wichtigen Flags, aus denen alle
Verzweigungen gespeist werden:

- **Z (Zero):** gesetzt, wenn das letzte Ergebnis null war --- die Grundlage jedes
  Gleichheits-Vergleichs.
- **C (Carry):** Übertrag der Addition bzw. ,,kein Borgen`` der Subtraktion --- trägt die
  Größer/Kleiner-Information.
- **DC (Digit Carry):** Übertrag aus dem unteren Halbbyte --- für BCD-Arithmetik.

Ein C-Vergleich \texttt{if (a > b)} wird im Listing zu einer Subtraktion plus einem Test des
C-Flags; \texttt{if (a == b)} zu einer Subtraktion plus Test des Z-Flags. So übersetzt der Compiler
jede Bedingung in ein Flag und einen bedingten Übersprung --- die ganze Kontrolllogik des Chips auf
drei Bits gebaut.
