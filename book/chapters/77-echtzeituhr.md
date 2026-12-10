# 77 Echtzeituhr: Datum und Zeit über Jahre

\epigraph{„Verzögerungen messen Augenblicke. Eine Uhr trägt die Jahre.“}{--- Mammut}

Bisher ging es um *kurze* Zeit --- Verzögerungen, Timer-Ticks, Baudraten. Viele Geräte aber
müssen die *lange* Zeit kennen: das Datum, die Uhrzeit, über Jahre hinweg, auch über
Stromausfälle. Ein Datenlogger stempelt seine Werte, eine Schaltuhr folgt dem Kalender, ein
Gerät vermerkt, wann es zuletzt gewartet wurde. Dafür gibt es die *Echtzeituhr* (englisch
*Real-Time Clock*, RTC). Dieses Kapitel zeigt, wie sie tickt, wie man Zeit sinnvoll speichert
und wo die Tücken der Zeitrechnung lauern.

## Das Problem: Zeit, die den Reset überlebt

Ein gewöhnlicher Timer (Kapitel 21) beginnt bei jedem Neustart von vorn --- er weiß nichts von
gestern. Eine Echtzeituhr dagegen *zählt weiter*, auch wenn der Hauptprozessor schläft oder
neu startet, oft gepuffert durch eine kleine Batterie. Zwei Wege gibt es:

- **Eingebaute RTC:** Viele PICs (vor allem die größeren) haben ein RTC-Modul an Bord, das aus
  einem separaten, langsamen Takt zählt und auch im Tiefschlaf weiterläuft.
- **Externer RTC-Baustein:** Ein eigener Chip (etwa der DS3231) hält Datum und Uhrzeit, oft
  sehr genau temperaturkompensiert, und wird über I²C (Kapitel 58) abgefragt. Eine
  Knopfzelle überbrückt den Stromausfall.

\begin{hinweis}[Der 32,768-kHz-Quarz --- eine krumme Zahl mit Sinn]
Echtzeituhren laufen fast immer an einem Quarz mit der seltsamen Frequenz 32\,768\,Hz. Der
Grund ist schön: $32\,768 = 2^{15}$. Teilt man diese Frequenz 15-mal durch zwei --- was in
Hardware nur eine Kette von Flipflops ist ---, kommt \emph{genau} 1\,Hz heraus: ein Puls pro
Sekunde. Darum tickt praktisch jede Uhr der Welt mit dieser krummen Zahl; sie ist die
natürlichste Brücke von einem Quarz zur Sekunde.
\end{hinweis}

## Zeit speichern: der Zählwert seit einem Stichtag

Wie hält man einen Zeitpunkt im Speicher? Datum und Uhrzeit als getrennte Felder (Jahr, Monat,
Tag, Stunde \dots) sind unhandlich zum Rechnen. Die elegante Lösung: *ein einziger Zähler* ---
die Zahl der Sekunden seit einem festen *Stichtag* (der *Epoche*). Die Unix-Welt zählt seit dem
1.\ Januar 1970; viele Mikrocontroller nehmen einen eigenen Stichtag. Als `uint32_t` fasst
dieser Zähler über 136 Jahre Sekunden.

```c
typedef uint32_t zeitstempel_t;   /* Sekunden seit dem Stichtag */

/* Differenz zweier Zeitpunkte ist einfach eine Subtraktion: */
uint32_t sekunden_zwischen(zeitstempel_t a, zeitstempel_t b) {
    return (a > b) ? (a - b) : (b - a);
}
```

Der Vorteil: *Rechnen* mit Zeit wird trivial --- Differenzen, Vergleiche, ,,in 300 Sekunden`` ist
eine Addition. Nur zur *Anzeige* rechnet man den Zähler in Jahr/Monat/Tag/Stunde um. So trennt
man das bequeme *Rechnen* (ein Zähler) vom menschlichen *Lesen* (Kalenderfelder) --- genau wie
beim Festkomma die Maschinenzahl von der Anzeige (Kapitel 53).

## Die Tücken der Zeitrechnung

Zeit ist voller Fallen, die schon große Systeme zu Fall gebracht haben:

- **Schaltjahre.** Alle vier Jahre ein Tag mehr --- aber nicht alle hundert, doch alle
  vierhundert. Die Regel vollständig umzusetzen (nicht nur ,,durch 4 teilbar``) ist Pflicht,
  sonst driftet der Kalender.
- **Der Überlauf.** Ein 32-Bit-Sekundenzähler seit 1970 läuft 2038 über (das berühmte
  ,,Jahr-2038-Problem``). Für Geräte mit langer Lebensdauer wählt man einen späteren Stichtag
  oder einen 64-Bit-Zähler.
- **Zeitzonen und Sommerzeit.** Die *innere* Zeit hält man am besten in einer einzigen,
  neutralen Zeit (UTC); Zeitzone und Sommerzeit rechnet man nur zur Anzeige dazu. Wer intern
  mit Ortszeit rechnet, verzweifelt an der Sommerzeit-Umstellung, bei der eine Stunde fehlt
  oder doppelt vorkommt.

\begin{hinweis}[Intern UTC, außen Ortszeit]
Die goldene Regel der Zeitprogrammierung: \emph{Speichere und rechne in UTC, zeige in
Ortszeit.} Eine einzige, umsprungsfreie Zeitbasis im Innern macht alle Differenzen und
Vergleiche eindeutig; die ganze Komplexität von Zeitzonen und Sommerzeit bleibt auf die
\emph{Anzeige} beschränkt, wo sie hingehört. Mischt man beides, entstehen die berüchtigten
Fehler, bei denen ein Ereignis scheinbar vor seinem Vorgänger passiert oder eine Dauer
plötzlich eine Stunde daneben liegt.
\end{hinweis}

\begin{aufgabe}[Schaltjahr und Tageslänge]
Schreiben Sie \texttt{uint8\_t ist\_schaltjahr(uint16\_t jahr)} vollständig korrekt (nicht nur
,,durch 4``). Wie viele Tage hat der Februar 2000, wie viele 1900 --- und warum ist gerade dieser
Unterschied die Falle, an der viele naive Umsetzungen scheitern?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
uint8_t ist_schaltjahr(uint16_t jahr) {
    if (jahr % 400 == 0) { return 1; }   /* durch 400: Schaltjahr   */
    if (jahr % 100 == 0) { return 0; }   /* durch 100 (nicht 400): keines */
    if (jahr %   4 == 0) { return 1; }   /* sonst durch 4: Schaltjahr */
    return 0;
}
\end{verbatim}
Die Reihenfolge der Prüfungen ist entscheidend: erst 400, dann 100, dann 4. \textbf{Februar
2000} hat \textbf{29} Tage ($2000 \% 400 == 0$, also Schaltjahr). \textbf{Februar 1900} hat
\textbf{28} Tage ($1900$ ist durch 100, aber \emph{nicht} durch 400 teilbar --- \emph{kein}
Schaltjahr). Genau das ist die Falle: Die naive Regel ,,durch 4 teilbar`` macht \emph{beide}
zu Schaltjahren und liegt bei 1900 falsch. Weil 2000 ,,zufällig`` durch 400 teilbar ist, fiel
der Fehler lange nicht auf --- viele Programme, die nur ,,\% 4`` prüften, funktionierten rund um
2000 scheinbar richtig und hätten erst 2100 (durch 100, nicht 400 --- \emph{kein} Schaltjahr)
versagt. Die vollständige Regel kostet zwei Zeilen mehr und erspart einen Fehler, der sich erst
nach Jahrzehnten zeigt.
\end{loesung}

Mit der Echtzeituhr weiß das Gerät, *wann* es ist. Was noch fehlt, ist die Brücke zum Menschen
in die andere Richtung --- die Eingabe: Taster, Drehgeber, Menüs. Wie man Bedienelemente sauber
einliest und zu einer Oberfläche fügt, zeigt das nächste Kapitel.
