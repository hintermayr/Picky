# 13 Kontrollfluss: Entscheidungen und der ewige Herzschlag

\epigraph{„Ein Programm ohne Schleife ist ein Streichholz: einmal, kurz, vorbei.“}{--- Mammut}

Zahlen und Bits sind die Bausteine, aber ein Programm lebt erst, wenn es
*entscheidet* und *wiederholt*. In diesem Kapitel geht es um den Kontrollfluss ---
die Verzweigungen und Schleifen, mit denen aus statischen Ausdrücken ein Ablauf
wird. Und es geht um eine Besonderheit der eingebetteten Welt, die jedem
PC-Programmierer zunächst seltsam vorkommt: die Schleife, die niemals endet.

## Verzweigen mit if

Die einfachste Entscheidung ist das `if`. Es prüft eine Bedingung und führt einen
Block nur aus, wenn sie wahr ist:

```c
if (taste_gedrueckt()) {
    led_an();
} else {
    led_aus();
}
```

In C ist „wahr“ schlicht *ungleich null*, „falsch“ ist *null*. Das führt zu einer
typischen Kurzschreibweise beim Abfragen von Bits: `if (PORTB & (1 << 0))` ist
genau dann wahr, wenn Bit 0 gesetzt ist --- denn dann ist das Ergebnis der
UND-Verknüpfung ungleich null. Man braucht kein `== 1`; das Bit selbst *ist* schon
die Wahrheit.

\begin{hinweis}[Die Zuweisung, die keine Prüfung ist]
Der klassische Anfängerfehler: \texttt{if (x = 5)} statt \texttt{if (x == 5)}. Ein
einzelnes \texttt{=} \emph{weist zu} (und ist danach immer wahr, weil 5 ungleich
null ist), zwei \texttt{==} \emph{vergleichen}. C warnt nicht immer. Eine alte
Schutzgewohnheit ist, die Konstante nach vorn zu schreiben: \texttt{if (5 == x)} ---
dann meckert der Compiler beim Tippfehler \texttt{if (5 = x)}, weil man einer Zahl
nichts zuweisen kann.
\end{hinweis}

## Wiederholen mit while und for

Zum Wiederholen kennt C `while` (prüfe, dann wiederhole) und `for` (mit Zähler).
Beide tun im Kern dasselbe; `for` fasst nur Startwert, Bedingung und Fortschaltung
in einer Zeile zusammen:

```c
for (uint8_t i = 0; i < 8; i++) {
    LATB ^= (1 << i);      /* nacheinander jedes Bit von Port B kippen */
}
```

Lesen Sie den Kopf der `for`-Schleife als drei Teile: `i = 0` einmal am Anfang,
`i < 8` vor jedem Durchlauf geprüft, `i++` nach jedem Durchlauf. Solche
Zähl-Schleifen braucht man überall --- um durch die Bits eines Ports zu laufen, durch
die Elemente eines Feldes, durch eine feste Zahl von Wiederholungen.

## Die Schleife, die niemals endet

Jetzt kommt die Besonderheit. Ein PC-Programm läuft los, erledigt seine Aufgabe und
*endet* --- es kehrt zum Betriebssystem zurück. Ein Mikrocontroller-Programm darf
das nicht. Es gibt kein Betriebssystem, zu dem es zurückkehren könnte; wenn `main()`
endet, bleibt der Chip einfach stehen. Darum hat fast jedes Firmware-Programm im
Kern eine *Endlosschleife*, die bis zum Abschalten läuft:

```c
int main(void)
{
    init();                 /* einmal: Hardware einrichten */
    for (;;) {              /* für immer: */
        aufgabe();          /*   die eigentliche Arbeit    */
    }
    return 0;               /* wird nie erreicht           */
}
```

Dieses `for (;;)` --- eine `for`-Schleife ohne Start, ohne Bedingung, ohne
Fortschaltung --- bedeutet schlicht „wiederhole ewig“. Man nennt es die
*Hauptschleife* (engl.\ *main loop* oder *superloop*). Sie ist der Herzschlag der
Firmware: Oben richtet man einmal alles ein, dann pumpt die Schleife unermüdlich,
Runde um Runde, solange Strom anliegt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  font=\sffamily, node distance=7mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
              fill=codeBg, minimum height=9mm, minimum width=34mm, align=center},
  arr/.style={-{Stealth[length=2.6mm]}, line width=0.9pt, draw=pickyGray}]
  \node[box, fill=pickyAccent!14] (init) {\textbf{init()}\\{\scriptsize einmal}};
  \node[box, below=of init] (work) {aufgabe()};
  \node[box, below=of work] (more) {\dots\ weitere Arbeit};
  \draw[arr] (init) -- (work);
  \draw[arr] (work) -- (more);
  \draw[arr] (more.east) -- ++(16mm,0) |- node[right, pos=0.25, font=\scriptsize\itshape, text=pickyGray]{für immer} (work.east);
\end{tikzpicture}
\caption{Die Hauptschleife: einmal einrichten, dann ewig wiederholen.}
\end{figure}

\begin{hinweis}[Nichts darf die Schleife blockieren --- zu lange]
Alles, was in der Hauptschleife passiert, bestimmt, wie reaktionsschnell das Gerät
ist. Ein langes \texttt{hal\_delay\_ms(1000)} mitten in der Schleife bedeutet: Eine
Sekunde lang reagiert das Gerät auf nichts. Gute Firmware hält die Runden kurz und
überlässt das Warten den Timern und Interrupts --- davon handeln die Kapitel 21 und
22. Fürs Erste genügt das Bild: die Schleife soll \emph{drehen}, nicht \emph{stehen}.
\end{hinweis}

## Mehrwege mit switch

Wenn eine Variable viele mögliche Werte hat und für jeden etwas anderes geschehen
soll, wird eine Kette von `if/else if` schnell unübersichtlich. Dafür gibt es
`switch`:

```c
switch (zustand) {
    case LEERLAUF:   led_aus();        break;
    case MESSEN:     starte_adc();     break;
    case SENDEN:     sende_daten();    break;
    default:         fehler();         break;
}
```

`switch` eignet sich hervorragend für *Zustandsmaschinen* --- Programme, die je nach
aktuellem Zustand unterschiedlich handeln und zwischen Zuständen wechseln. Fast jede
nicht-triviale Firmware ist im Kern eine Zustandsmaschine, und wir werden ihnen in
den Werkstätten des sechsten Teils immer wieder begegnen.

\begin{hinweis}[Das vergessene break]
Ohne \texttt{break} am Ende eines \texttt{case} „fällt“ die Ausführung in den
nächsten \texttt{case} hinein (\emph{fall-through}). Manchmal ist das gewollt,
meistens ein Fehler. Vergiss das \texttt{break} nicht --- es ist eine der häufigsten
Ursachen für rätselhaftes Verhalten in Zustandsmaschinen.
\end{hinweis}

\begin{werkstatt}[Ein Lauflicht im Kopf]
Entwerfen Sie --- nur auf Papier --- die Hauptschleife für ein Lauflicht: Acht LEDs
an Port B, von denen immer genau eine leuchtet, und das Licht wandert einmal pro
halbe Sekunde eine Position weiter.

\begin{enumerate}
  \item Welche Variable merkt sich, welche LED gerade leuchtet?
  \item Wie setzen Sie Port B so, dass nur diese eine LED an ist? (Tipp: \texttt{1 << pos})
  \item Wie wandert die Position weiter --- und was passiert nach der achten LED?
        (Überlauf aus Kapitel 11 bedenken.)
  \item Wo in der Schleife steht das \texttt{hal\_delay\_ms(500)}?
\end{enumerate}

Dieses Programm bauen wir im sechsten Teil wirklich --- mitsamt Tastenentprellung.
Hier geht es nur darum, den Fluss im Kopf durchzuspielen: einrichten, dann ewig
drehen. Wer das kann, hat die Grundform jeder Firmware verstanden.
\end{werkstatt}

Wir können nun entscheiden und wiederholen. Doch je größer ein Programm wird, desto
mehr brauchen wir Ordnung --- Möglichkeiten, Arbeit in benannte, wiederverwendbare
Teile zu zerlegen. Das nächste Kapitel widmet sich den Funktionen: wie man Code
bündelt, benennt und mit kühlem Kopf durch die knappen Ressourcen eines PIC führt.
