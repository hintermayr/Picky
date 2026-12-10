# 52a Daten sicher zwischen ISR und Hauptprogramm teilen

\epigraph{„Zwei Hände am selben Wert, und keine weiß von der anderen --- so entsteht der Fehler, der nur montags um drei Uhr auftritt.“}{--- Mammut}

Eine Interrupt-Service-Routine (Kapitel 22) läuft *jederzeit* los --- mitten in einer beliebigen
Zeile des Hauptprogramms, zwischen zwei Maschinenbefehlen. Wenn ISR und Hauptprogramm sich eine
Variable teilen, ist das bequem und gefährlich zugleich. Der Ringpuffer des vorigen Kapitels kam
damit zurecht, weil seine Indizes schmal genug für einen unteilbaren Zugriff sind. Dieses Kapitel
zeigt, warum das die Ausnahme ist --- und mit welchen zwei Werkzeugen man den allgemeinen Fall sicher
macht: dem Schlüsselwort `volatile` und dem *kritischen Abschnitt*.

## Problem 1: Der Compiler glaubt, die Variable ändert sich nicht

Setzt eine ISR ein Flag, auf das das Hauptprogramm in einer Schleife wartet, darf der Compiler nicht
annehmen, der Wert bleibe konstant. Genau das tut er aber, wenn die Variable nicht als `volatile`
markiert ist --- er liest sie einmal in ein Register und dreht sich für immer:

```c
volatile uint8_t taste_gedrueckt = 0;   /* volatile: bei JEDEM Zugriff neu aus dem RAM lesen */

void __interrupt() isr(void) {
    if (INTCONbits.INTF) {
        taste_gedrueckt = 1;             /* in der ISR gesetzt */
        INTCONbits.INTF = 0;
    }
}

void main(void) {
    /* ... Einrichtung ... */
    while (!taste_gedrueckt) { /* warten */ }   /* ohne volatile: Endlosschleife! */
    taste_gedrueckt = 0;
    /* ... reagieren ... */
}
```

Ohne `volatile` optimiert der Compiler die Schleife im schlimmsten Fall zu „lies einmal, springe
ewig“. Jede Variable, die eine ISR schreibt und das Hauptprogramm liest (oder umgekehrt), gehört
nach `volatile` (Kapitel 17).

## Problem 2: Der zerrissene Zugriff

`volatile` sorgt dafür, dass gelesen *wird* --- aber nicht dafür, dass der Wert *in einem Stück*
gelesen wird. Ein 8-Bit-PIC bewegt eine 16-Bit-Variable in zwei Schritten: erst das untere, dann das
obere Byte. Schlägt der Interrupt *zwischen* diesen beiden Schritten zu und ändert die Variable, setzt
sich der Wert im Hauptprogramm aus zwei verschiedenen Zeitpunkten zusammen --- ein Wert, den es nie
gab. Man nennt das einen *zerrissenen* Zugriff (engl.\ *tearing*).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=0mm]
  % Hauptprogramm liest 0x01FF (511), ISR schreibt dazwischen 0x0200 (512)
  \node[draw, fill=codeBg, minimum width=26mm, minimum height=7mm] (a) {liest Low-Byte: \texttt{0xFF}};
  \node[draw, fill=pickyAccentD!20, minimum width=40mm, minimum height=7mm, below=4mm of a] (b) {ISR schlägt zu: Wert $511 \rightarrow 512$};
  \node[draw, fill=codeBg, minimum width=26mm, minimum height=7mm, below=4mm of b] (c) {liest High-Byte: \texttt{0x02}};
  \node[right=10mm of b, align=left, font=\scriptsize] (r) {Ergebnis: \texttt{0x02FF} $= 767$\\[1mm]weder $511$ noch $512$ ---\\ein Phantomwert};
  \draw[->, pickyGray] (a) -- (b);
  \draw[->, pickyGray] (b) -- (c);
  \draw[->, pickyAccentD, thick] (c.east) -- (r.west);
\end{tikzpicture}
\caption{Ein zerrissener 16-Bit-Zugriff: Das Hauptprogramm liest Low- und High-Byte zu zwei Zeitpunkten; die ISR verändert den Wert dazwischen. Das Resultat gehört zu keinem der beiden Zeitpunkte.}
\end{figure}

## Lösung: Der kritische Abschnitt

Die saubere Antwort ist, den mehrschrittigen Zugriff *unteilbar* zu machen, indem man die Interrupts
für seine Dauer kurz sperrt. Das ist der *kritische Abschnitt*:

```c
volatile uint16_t ms_ticks = 0;     /* von der Timer-ISR hochgezählt */

uint16_t ticks_lesen(void) {
    uint16_t schnappschuss;
    uint8_t  gie_alt = INTCONbits.GIE;  /* alten Zustand merken          */
    INTCONbits.GIE = 0;                 /* Interrupts sperren            */
    schnappschuss = ms_ticks;           /* jetzt ungestört in einem Stück */
    INTCONbits.GIE = gie_alt;           /* vorigen Zustand wiederherstellen */
    return schnappschuss;
}
```

Entscheidend ist, `GIE` nicht blind auf 1 zu setzen, sondern den *alten* Zustand zu sichern und
wiederherzustellen --- sonst schaltet eine solche Funktion, aus einem bereits interruptfreien Kontext
aufgerufen, die Interrupts unerwünscht wieder ein.

\begin{hinweis}[Drei Regeln für geteilte Variablen]
\textbf{(1)} Jede zwischen ISR und Hauptprogramm geteilte Variable ist \texttt{volatile}. \textbf{(2)}
Passt sie in ein Maschinenwort (auf dem 8-Bit-PIC: ein Byte), ist ein \emph{einzelner} Lese- oder
Schreibzugriff schon unteilbar --- kein kritischer Abschnitt nötig. \textbf{(3)} Ist sie breiter als
ein Wort, \emph{oder} werden mehrere zusammengehörige Variablen gemeinsam gelesen/geschrieben (etwa
\texttt{x}, \texttt{y}, \texttt{z} eines Messpunkts), muss der ganze Zugriff in einen kritischen
Abschnitt. Den Abschnitt so \emph{kurz} wie möglich halten --- nur kopieren, nicht rechnen ---, denn
währenddessen stehen \emph{alle} Interrupts.
\end{hinweis}

\begin{aufgabe}[Den Phantomwert vermeiden]
Eine Timer-ISR zählt \texttt{volatile uint16\_t ms\_ticks} im Millisekundentakt hoch. Das
Hauptprogramm will die seit einem Startzeitpunkt vergangene Zeit berechnen:
\texttt{dauer = ms\_ticks - start;}. \textbf{(a)} Warum ist diese eine Zeile auf einem 8-Bit-PIC
riskant, obwohl \texttt{ms\_ticks} doch \texttt{volatile} ist? \textbf{(b)} Schreibe sie so um, dass
kein zerrissener Wert entstehen kann. \textbf{(c)} Warum wäre es falsch, stattdessen die gesamte
Berechnung in den kritischen Abschnitt zu legen?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} \texttt{ms\_ticks} ist 16 Bit breit; der PIC liest sie in zwei Byte-Schritten. Schlägt
die Timer-ISR genau zwischen diesen Schritten zu (und bei einem 1-ms-Takt tut sie das früher oder
später garantiert), liefert der Ausdruck einen zerrissenen Wert --- \texttt{volatile} erzwingt zwar
das Lesen aus dem RAM, macht es aber nicht unteilbar. \textbf{(b)} Den Zugriff in einen kritischen
Abschnitt kapseln und nur den \emph{Schnappschuss} herausreichen:
\begin{quote}\ttfamily
uint16\_t jetzt;\\
uint8\_t gie\_alt = INTCONbits.GIE;\\
INTCONbits.GIE = 0;\\
jetzt = ms\_ticks;\\
INTCONbits.GIE = gie\_alt;\\
uint16\_t dauer = jetzt - start;
\end{quote}
Die Subtraktion arbeitet nun mit einem in sich konsistenten Wert. (Die Überlauf-Arithmetik der
vorzeichenlosen Subtraktion liefert die Dauer übrigens auch dann korrekt, wenn der Zähler
zwischendurch übergelaufen ist.) \textbf{(c)} Weil der kritische Abschnitt \emph{alle} Interrupts
sperrt und damit die Zeitbasis selbst anhält: Läge die Subtraktion mit darin, verlöre man zwar keine
Ticks (das Sperren verschluckt keine Zähl\-schritte, die ISR holt sie danach nach), aber man
verlängerte die interruptfreie Zeit ohne Not. Die Regel lautet: im kritischen Abschnitt nur den Wert
\emph{kopieren}, danach \emph{draußen} rechnen. Je kürzer gesperrt wird, desto geringer die
Interrupt-Latenz --- und die ist bei zeitkritischer Firmware oft wertvoller als jede
Rechenoptimierung.
\end{loesung}

Mit `volatile` und dem kritischen Abschnitt sind geteilte Daten sicher --- der Datenfluss zwischen
den beiden „Händen“ der Firmware stimmt. Nun kehren wir zum Rechnen zurück: Wie bringt man einem
Chip ohne Fließkomma-Einheit bei, mit Nachkommastellen umzugehen? Davon handelt das nächste Kapitel.
