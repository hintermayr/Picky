# 12 Ausdrücke und Bits: die Währung der Maschine

\epigraph{„Wer Bits schieben kann, spricht die Muttersprache des Prozessors.“}{--- Mammut}

Im letzten Kapitel haben wir Zahlen als Ganzes betrachtet. Jetzt zerlegen wir sie.
Denn auf dem Mikrocontroller ist das einzelne *Bit* keine Nebensache, sondern die
eigentliche Währung: Jedes Register ist eine Sammlung von Bits, jedes davon ein
winziger Schalter mit einer eigenen Bedeutung. Wer Firmware schreibt, verbringt
einen Großteil seiner Zeit damit, einzelne Bits zu setzen, zu löschen, zu kippen
und abzufragen. Dieses Kapitel macht Sie darin sicher.

## Die vier Grundhandgriffe

C bietet eine Handvoll *bitweiser* Operatoren, und mit ihnen lässt sich jedes Bit
gezielt ansprechen. Stellen Sie sich ein Byte als acht Schalter vor, von rechts
(Bit 0) nach links (Bit 7) nummeriert:

```c
uint8_t r = 0b00000000;   /* alle acht Schalter aus */

r |=  (1 << 3);           /* Bit 3 SETZEN  -> 0b00001000 */
r &= ~(1 << 3);           /* Bit 3 LÖSCHEN -> 0b00000000 */
r ^=  (1 << 3);           /* Bit 3 KIPPEN  -> umschalten */
uint8_t b = (r >> 3) & 1; /* Bit 3 LESEN   -> 0 oder 1   */
```

Diese vier Zeilen sind das halbe Handwerk. Lesen wir sie genau:

- **Setzen** mit `|=` (ODER): `(1 << 3)` erzeugt ein Byte, in dem nur Bit 3 gesetzt
  ist (`0b00001000`). Ein ODER damit schaltet genau dieses Bit ein und lässt alle
  anderen unberührt.
- **Löschen** mit `&= ~`: `~(1 << 3)` ist das Gegenteil --- alle Bits gesetzt außer
  Bit 3. Ein UND damit lässt alles stehen, nur Bit 3 wird ausgeknipst.
- **Kippen** mit `^=` (XOR): schaltet Bit 3 um --- war es an, ist es jetzt aus, und
  umgekehrt. Genau das tut unser Blink-Programm mit der LED.
- **Lesen**: Bit 3 nach ganz rechts schieben (`>> 3`) und mit `& 1` alles andere
  ausblenden. Übrig bleibt 0 oder 1.

\begin{hinweis}[Die Maske ist der Schlüssel]
\texttt{(1 << n)} heißt \emph{Bitmaske}: ein Muster, das genau die Bits markiert,
um die es geht. Das ganze Bit-Handwerk besteht darin, die richtige Maske zu bauen
und mit dem richtigen Operator (\texttt{|}, \texttt{\&}, \texttt{\^{}}) anzuwenden.
Mehrere Bits auf einmal? \texttt{(1<<2)|(1<<5)} markiert Bit 2 und 5 zugleich.
\end{hinweis}

## Warum das Löschen so aussieht, wie es aussieht

Das `&= ~(1 << 3)` verwirrt Einsteiger am meisten, darum lohnt ein genauer Blick.
Man will *ein* Bit löschen, ohne die anderen anzurühren. Der UND-Operator (`&`)
hat die Eigenschaft: Ein Bit bleibt nur dann 1, wenn *beide* Seiten 1 sind. Baut
man also eine Maske, die überall 1 ist *außer* an der Zielstelle, so bleiben alle
Bits erhalten --- nur das Zielbit wird mit einer 0 verundet und damit gelöscht.

Genau diese Maske liefert die Tilde `~` (bitweises NICHT): Sie kippt jedes Bit von
`(1 << 3)` --- aus `0b00001000` wird `0b11110111`. Verundet man ein Byte damit,
überlebt alles, nur Bit 3 fällt. Dieses Muster --- *invertierte Maske und UND* ---
ist eines der meistbenutzten in aller Firmware.

\begin{hinweis}[Schieben, nicht zählen]
\texttt{(1 << n)} ist fast immer besser lesbar und schneller als eine
ausgeschriebene Konstante wie \texttt{0x08}. Sie sagt dem Leser direkt: „Bit
Nummer \texttt{n}“. Und wenn sich die Bitnummer einmal ändert, ändert man eine
Zahl, nicht ein undurchschaubares Hex-Muster.
\end{hinweis}

## Register sind nur Bytes mit Nebenwirkung

Erinnern Sie sich an Kapitel 3: Ein Register ist eine Speicherzelle, die mit der
Hardware verdrahtet ist. Alles, was wir gerade gelernt haben, wendet man direkt
darauf an. Will man Pin RB3 als Ausgang schalten, löscht man Bit 3 im
Richtungsregister; will man ihn auf High legen, setzt man Bit 3 im Ausgaberegister:

```c
TRISB &= ~(1 << 3);   /* RB3 wird Ausgang (TRIS-Bit löschen) */
LATB  |=  (1 << 3);   /* RB3 auf High                         */
LATB  &= ~(1 << 3);   /* RB3 auf Low                          */
LATB  ^=  (1 << 3);   /* RB3 umschalten                       */
```

Das ist, Zeile für Zeile, dasselbe wie oben --- nur dass die Nebenwirkung diesmal
ein physisches Beinchen bewegt. Genau deshalb ist das Bit-Handwerk so zentral: Es
*ist* die Sprache, in der man mit der Hardware spricht. Jedes HAL-Makro, das wir
benutzen, löst sich am Ende in solche Zeilen auf.

## Verschieben als Rechnen

Die Schiebeoperatoren `<<` und `>>` tun noch mehr, als Masken zu bauen: Sie sind
auch eine schnelle Form der Multiplikation und Division mit Zweierpotenzen. Ein
Linksschub um eins verdoppelt, ein Rechtsschub halbiert:

```c
uint16_t x = 50;
uint16_t doppelt = x << 1;   /* 100  — mal 2  */
uint16_t achtel  = x >> 3;   /* 6    — durch 8 (ganzzahlig, Rest fällt weg) */
```

Auf einem kleinen PIC, der keine schnelle Multiplikation kennt, ist ein Schub oft
deutlich günstiger als eine echte Multiplikation. Gute Compiler nutzen das von
selbst, aber zu wissen, dass `× 8` dasselbe ist wie `<< 3`, hilft beim Verstehen
von Code und beim Optimieren enger Schleifen.

\begin{werkstatt}[Bit-Gymnastik]
Lösen Sie diese kleinen Aufgaben im Kopf oder auf Papier. Gegeben sei
\texttt{uint8\_t r = 0b10100101;}

\begin{enumerate}
  \item Welchen Wert hat \texttt{r \& (1 << 0)} --- ist Bit 0 gesetzt?
  \item Schreiben Sie den Ausdruck, der die Bits 1 und 6 \emph{setzt}, ohne die
        anderen zu ändern.
  \item Schreiben Sie den Ausdruck, der \emph{alle} Bits von \texttt{r} umkehrt.
  \item Wie prüft man mit einer einzigen Maske, ob \emph{irgendeines} der unteren
        vier Bits gesetzt ist?
  \item Was ergibt \texttt{(r >> 4) \& 0x0F} --- und wozu ist dieses Muster gut?
\end{enumerate}

Der letzte Punkt extrahiert das obere Halbbyte (\emph{Nibble}) --- ein Handgriff,
den man beim Zerlegen von Statusregistern ständig braucht. Wer diese fünf Aufgaben
sicher löst, hat die Muttersprache des Prozessors gelernt.
\end{werkstatt}

Mit Zahlen und Bits haben wir die Bausteine jedes Ausdrucks beisammen. Doch ein
Programm ist mehr als eine Folge von Berechnungen --- es trifft Entscheidungen und
wiederholt Dinge. Im nächsten Kapitel geht es um den Kontrollfluss: um `if`, `for`
und `while`, und darum, wie die ewige Schleife `for (;;)` zum Herzschlag jeder
Firmware wird.
