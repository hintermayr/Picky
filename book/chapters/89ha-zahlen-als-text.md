# Zahlen als Text --- ohne printf

\epigraph{„\texttt{printf} ist ein Schweizer Taschenmesser. Auf einem kleinen PIC schleppt man lieber das eine Messer, das man braucht.“}{--- Mammut}

Sobald Firmware mit Menschen spricht --- über eine Konsole, ein Display, einen Log ---, muss sie
Zahlen in *Text* verwandeln: aus der Zahl 42 die zwei Zeichen ,,4`` und ,,2``. Umgekehrt muss sie
getippten Text in Zahlen zurückverwandeln. Der bequeme Weg wäre `printf` und `scanf` --- aber die
sind auf kleinen Chips erstaunlich teuer. Dieses Kapitel zeigt, warum, und wie man es schlank
selbst macht.

## Warum nicht einfach printf?

`printf` ist mächtig: Es formatiert Ganzzahlen, Fließkommazahlen, Hex, mit Breiten und Füllzeichen,
nach einem zur Laufzeit gelesenen Formatstring. Diese Mächtigkeit hat einen Preis, der auf einem
kleinen PIC schwer wiegt:

- **Code-Größe:** Eine volle `printf`-Implementierung zieht Kilobytes Code in den Flash --- oft mehr,
  als das ganze übrige Programm braucht. Allein die `%f`-Fließkomma-Unterstützung ist riesig.
- **Stapel und Zeit:** Das Auswerten des Formatstrings zur Laufzeit kostet Rechenzeit und Stapel,
  und `printf` ist nicht ohne Weiteres ohne-Blockierung oder interrupt-fest.

\begin{hinweis}[Die schlanke printf-Variante prüfen --- oder umgehen]
Viele Embedded-Toolchains bieten eine \emph{abgespeckte} \texttt{printf}-Variante an (ohne
Fließkomma, mit reduzierten Formaten), die man per Compiler-Schalter oder Bibliothekswahl aktiviert
--- das halbiert oft den Platzbedarf (Kapitel 54). Prüfen Sie zuerst, ob Ihre Toolchain das bietet.
Wo es auf jedes Byte Flash ankommt oder wo man volle Kontrolle und Interrupt-Festigkeit braucht,
schreibt man die zwei, drei Umwandlungen aber besser selbst --- sie sind klein und lehrreich.
\end{hinweis}

## Zahl zu Text: Ziffern rückwärts herausholen

Eine Ganzzahl in Text zu verwandeln ist im Kern eine Folge von ,,Teilen durch 10 und Rest
nehmen``: Der Rest der Division durch 10 ist die letzte Ziffer, der Quotient der Rest der Zahl ---
das wiederholt man, bis nichts mehr übrig ist. Die Ziffern entstehen dabei *rückwärts* (letzte
zuerst), also kehrt man am Ende die Reihenfolge um:

```c
/* uint16_t als Dezimaltext; buf muss >= 6 Byte sein (max "65535"+'\0') */
void u16_to_str(uint16_t wert, char *buf) {
    char tmp[6];
    uint8_t i = 0;
    do {
        tmp[i++] = (char)('0' + (wert % 10u));  /* letzte Ziffer als Zeichen */
        wert /= 10u;                             /* Zahl verkürzen           */
    } while (wert > 0u);
    uint8_t j = 0;
    while (i > 0u) { buf[j++] = tmp[--i]; }       /* rückwärts -> richtig herum */
    buf[j] = '\0';
}
```

Der Kniff \texttt{'0' + ziffer} verwandelt den Zahlenwert 0--9 in das entsprechende ASCII-*Zeichen*
,,0``--,,9`` (Kapitel 11): Die Ziffernzeichen liegen im Zeichensatz lückenlos hintereinander. Die
`do`-`while`-Schleife läuft mindestens einmal, damit auch die Zahl 0 das Zeichen ,,0`` ergibt.

## Text zu Zahl: Ziffern aufsummieren

Der umgekehrte Weg liest die Zeichen von *links* und baut die Zahl auf, indem er bei jeder Ziffer
das bisherige Ergebnis mit 10 multipliziert und die neue Ziffer addiert:

```c
/* Dezimaltext -> uint16_t; stoppt am ersten Nicht-Ziffer-Zeichen */
uint16_t str_to_u16(const char *s) {
    uint16_t wert = 0u;
    while (*s >= '0' && *s <= '9') {        /* nur echte Ziffern           */
        wert = wert * 10u + (uint16_t)(*s - '0');  /* '0'..'9' -> 0..9      */
        s++;
    }
    return wert;
}
```

Das \texttt{*s - '0'} ist die Umkehrung von oben: Es verwandelt das Zeichen ,,7`` in den Zahlenwert
7. Die Bedingung \texttt{*s >= '0' \&\& *s <= '9'} ist zugleich die *Prüfung*: Sobald ein Zeichen
kommt, das keine Ziffer ist (ein Leerzeichen, ein Buchstabe, das abschließende Nullbyte), hört die
Umwandlung auf --- so verarbeitet genau dieselbe Funktion das Zahlen-Argument aus dem
Kommando-Interpreter (Kapitel 89h).

\begin{hinweis}[Überlauf und Vorzeichen bedenken]
Die schlanke \texttt{str\_to\_u16} prüft \emph{nicht} auf Überlauf: Tippt jemand ,,99999``, läuft die
\texttt{uint16\_t} über (Kapitel 11) und liefert stillschweigend einen falschen Wert. Wo die Eingabe
von außen kommt (und das tut sie fast immer), gehört eine \emph{Grenzprüfung} dazu --- vor der
Multiplikation testen, ob \texttt{wert} zu groß würde, und sonst abbrechen oder begrenzen. Für
negative Zahlen behandelt man ein führendes \texttt{'-'} gesondert und rechnet mit einem
vorzeichenbehafteten Typ. Diese Härtung ist derselbe Grundsatz wie beim Interpreter: jeder Eingabe
von außen misstrauen (Kapitel 43, 89h).
\end{hinweis}

\begin{aufgabe}[Hexadezimal ausgeben]
Die Dezimalausgabe oben teilt durch 10. Wie ändern Sie \texttt{u16\_to\_str} so, dass sie
\emph{hexadezimal} ausgibt (Basis 16, Ziffern 0--9 und A--F)? Nennen Sie die zwei Änderungen und
erklären Sie, warum Hex für Registerwerte oft die bessere Wahl ist.
\end{aufgabe}

\begin{loesung}
\textbf{Zwei Änderungen:} \textbf{(1)} Statt durch 10 teilt und modulo-rechnet man durch/mit
\textbf{16}: \texttt{wert \% 16u} liefert die letzte Hex-Ziffer (0--15), \texttt{wert /= 16u}
verkürzt. \textbf{(2)} Die Ziffer 0--15 muss ins richtige \emph{Zeichen} übersetzt werden --- und hier
reicht \texttt{'0' + ziffer} nicht mehr, denn ab 10 kommen Buchstaben: \texttt{ziffer < 10 ? ('0' +
ziffer) : ('A' + ziffer - 10)}. Also 0--9 → ,,0``--,,9`` und 10--15 → ,,A``--,,F``. Der Rest (rückwärts
sammeln, dann umkehren) bleibt gleich; der Puffer darf etwas kürzer sein (max ,,FFFF``+Nullbyte = 5
Byte). \textbf{Warum Hex für Register besser ist:} Eine Hex-Ziffer entspricht genau vier Bits (einem
Nibble, Anhang G) --- man \emph{sieht} die Bits fast direkt. \texttt{0xA3} liest man sofort als
\texttt{1010 0011}; die Dezimalform ,,163`` verrät die Bitstruktur nicht. Bei Registern, Masken und
Flags, wo es auf \emph{einzelne Bits} ankommt (Kapitel 12, 16), ist die Hex-Ausgabe darum viel
nützlicher als die dezimale. (Deshalb zeigt auch der Debugger Registerwerte in Hex.) \textbf{Die
Lehre:} Dieselbe ,,teilen und Rest``-Mechanik erzeugt \emph{jede} Basis --- nur der Teiler und die
Ziffer-zu-Zeichen-Abbildung wechseln. Wer sie einmal verstanden hat, braucht für solche Ausgaben
nie wieder das schwergewichtige \texttt{printf}.
\end{loesung}

Nun kann die Firmware Zahlen lesen und schreiben. Oft genug muss sie damit aber auch *rechnen* ---
und zwar Dinge, die der kleine Chip ohne Fließkomma-Einheit nur mühsam berechnet. Die klassische
Abhilfe, vorberechnete Werte abzulesen statt sie auszurechnen, zeigt das nächste Kapitel.
