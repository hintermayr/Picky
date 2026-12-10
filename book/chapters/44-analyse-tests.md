# 44 Prüfen, messen, testen

\epigraph{„Vertrauen ist gut. Ein grüner Testlauf ist besser.“}{--- Mammut}

Code, der kompiliert, ist nicht Code, der stimmt. Zwischen „der Compiler meckert nicht“
und „das Gerät tut, was es soll“ liegt ein ganzes Handwerk: statische Analyse,
Simulation, Tests, Messung. In diesem Kapitel lernen wir die Werkzeuge kennen, mit denen
man Fehler findet, *bevor* sie teuer werden --- die meisten davon stecken schon in Picky.

## Drei Ebenen der Prüfung

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  lvl/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=76mm, minimum height=9mm, align=left},
  tag/.style={font=\sffamily\bfseries\footnotesize, pickyAccentD}]
  \node[lvl] (a) {\textbf{1. Statisch} \quad liest den Code, ohne ihn auszuführen (cppcheck)};
  \node[lvl, below=0pt of a] (b) {\textbf{2. Simuliert} \quad führt ihn im Simulator aus (gpsim)};
  \node[lvl, below=0pt of b] (c) {\textbf{3. Getestet} \quad prüft Logik mit kleinen Programmen (Host)};
\end{tikzpicture}
\caption{Drei Ebenen, von billig und oberflächlich (oben) zu teuer und tief (unten).
Jede fängt Fehler, die die andere übersieht.}
\end{figure}

## Ebene 1: Statische Analyse

Ein *statischer Analysator* liest den Quelltext wie ein sehr pedantischer Kollege und
warnt vor verdächtigen Stellen --- ohne das Programm je auszuführen. Picky bringt den
freien Analysator *cppcheck* mit; der Befehl **„Picky: Code prüfen“** ruft ihn auf.

```c
void beispiel(void) {
    uint8_t puffer[4];
    for (uint8_t i = 0; i <= 4; i++)     /* <= statt < : Fehler! */
        puffer[i] = 0;                    /* puffer[4] existiert nicht */

    int x;
    if (x > 0) { /* ... */ }              /* x nie initialisiert */
}
```

### Die Beschreibung im Detail

Dieses Schnipsel kompiliert anstandslos --- und enthält zwei klassische Fehler, die
cppcheck sofort findet. Die Schleife läuft mit `i <= 4` einmal zu oft und schreibt in
`puffer[4]`, das es nicht gibt (das Array hat die Indizes 0…3): ein *Pufferüberlauf*
(Kapitel 15). Und `x` wird abgefragt, bevor ihm je ein Wert zugewiesen wurde: eine
*uninitialisierte Variable*, deren Inhalt reiner Zufall ist. Beide Fehler sind
heimtückisch, weil das Programm „meistens“ zu laufen scheint. Der Analysator macht sie
sichtbar, in Sekunden, ohne Hardware.

\begin{hinweis}[Die Compiler-Warnungen sind die erste Analyse]
Noch vor cppcheck steht der Compiler selbst. Mit \texttt{-Wall} (alle Warnungen) macht
schon SDCC oder XC viele Fehler sichtbar. Die goldene Regel: \textbf{Warnungen sind
Fehler.} Ein Projekt mit hundert ignorierten Warnungen hat in Wahrheit hundert
ungelesene Hinweise auf Fehler. Wer seine Warnungen von Anfang an auf null hält, bekommt
jede neue sofort zu sehen --- statt sie im Rauschen zu verlieren.
\end{hinweis}

## Ebene 2: Simulation

Der Simulator *gpsim* (Kapitel 10) führt das Programm Befehl für Befehl aus, ohne echten
Chip. Man kann anhalten, Register ansehen, Zeit messen --- und so prüfen, ob der Code
nicht nur *compiliert*, sondern das *Richtige tut*. Für die 8-Bit-Familien ist er Picks
wichtigstes Prüfwerkzeug.

```
# gpsim-Sitzung (sinngemäß):
load main.cod          # Programm samt Debug-Info laden
break main             # Haltepunkt am Anfang
run                    # bis dorthin laufen
step                   # einzelne Schritte
print PORTB            # Register ansehen -- ist das Bit gesetzt?
```

### Die Beschreibung im Detail

Die Simulation schließt eine Lücke, die die statische Analyse offenlässt: Sie prüft das
*Verhalten über die Zeit*. Blinkt die LED wirklich? Stimmt die Verzögerung? Wird das
richtige Portbit gesetzt? `break` hält an einer Stelle, `step` geht Schritt für Schritt,
`print` zeigt ein Register. So beobachtet man das Programm beim Denken --- und sieht
Fehler, die kein Analysator finden kann, weil sie erst im Ablauf entstehen. Genau so
wurden die Blink-Beispiele dieses Buches geprüft, bevor sie hier standen.

## Ebene 3: Logik auf dem PC testen

Die reine *Rechenlogik* --- eine Umrechnung, ein Ringpuffer, eine Zustandsmaschine ---
hängt gar nicht an der Hardware. Solchen Code kann man auf dem PC übersetzen und mit
einem winzigen Testprogramm prüfen, tausendmal schneller als auf dem Chip.

```c
/* temp.c enthält miss_umrechnung() -- reine Mathematik, keine Register */
#include <assert.h>
#include "temp.h"

int main(void) {
    assert(adc_zu_zehntelgrad(0)    == 0);      /* 0 mV  -> 0.0 °C */
    assert(adc_zu_zehntelgrad(1023) == 500);    /* max   -> 50.0 °C */
    assert(adc_zu_zehntelgrad(511)  == 249);    /* Mitte -> ~24.9 °C */
    return 0;   /* kommt es hierher, haben alle asserts gehalten */
}
```

### Die Beschreibung im Detail

Der Trick ist, die *Logik* sauber von der *Hardware* zu trennen (Kapitel 34): Rechnet
`adc_zu_zehntelgrad` nur mit Zahlen und fasst keine Register an, lässt sie sich mit
`gcc temp.c test.c` auf dem PC übersetzen und ausführen. Jedes `assert` prüft eine
bekannte Eingabe gegen ihr erwartetes Ergebnis: Hält die Behauptung nicht, bricht das
Programm mit einer Meldung ab und nennt die Zeile. Läuft es bis `return 0` durch, sind
alle Fälle grün. So testet man die kniffligen Umrechnungen aus Kapitel 24, 37 und 41 in
Millisekunden --- und findet einen Rechenfehler, lange bevor man eine Platine
anfasst.

\begin{hinweis}[Testbarkeit ist ein Entwurfsziel]
Dass man \texttt{adc\_zu\_zehntelgrad} überhaupt auf dem PC testen kann, ist kein
Zufall --- es ist die Belohnung dafür, dass die Funktion \emph{rein} ist: Sie nimmt eine
Zahl, gibt eine Zahl zurück, berührt keine Hardware. Je mehr Logik man so von den
Registern löst, desto größer der Teil des Geräts, den man schnell und sicher testen
kann. „Schreibe es so, dass du es testen kannst“ ist darum keine lästige Pflicht,
sondern ein Entwurfsprinzip, das besseren Code erzwingt.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Einen Ringpuffer testen]
Schreiben Sie ein PC-Testprogramm für den Ringpuffer aus Kapitel 41, das prüft:
(a) ein frischer Ring liefert sinnvoll, (b) nach 3 Werten ist der jüngste korrekt,
(c) nach Überlauf (mehr als \texttt{RINGGROESSE} Werte) wird der älteste überschrieben.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#include <assert.h>
#include "ring.h"

int main(void) {
    ring_t r = {0};

    /* (a) frisch: anzahl 0 */
    assert(r.anzahl == 0);

    /* (b) drei Werte -> jüngster ist der letzte */
    ring_push(&r, 10);
    ring_push(&r, 20);
    ring_push(&r, 30);
    assert(r.anzahl == 3);
    assert(ring_get(&r, 0) == 30);   /* jüngster  */
    assert(ring_get(&r, 2) == 10);   /* ältester  */

    /* (c) Überlauf: RINGGROESSE+1 Werte, ältester fällt raus */
    for (int i = 0; i < RINGGROESSE + 1; i++)
        ring_push(&r, (uint16_t)(100 + i));
    assert(r.anzahl == RINGGROESSE);           /* bleibt gedeckelt */
    assert(ring_get(&r, 0) == 100 + RINGGROESSE); /* der allerletzte */
    return 0;
}
\end{verbatim}

\textbf{Beschreibung.} Die drei Blöcke prüfen genau die drei heiklen Lebenslagen eines
Rings. (a) stellt sicher, dass der frische Ring nicht behauptet, Werte zu haben. (b)
prüft die Reihenfolge: \texttt{ring\_get(0)} muss den \emph{jüngsten}, \texttt{ring\_get(2)}
den \emph{ältesten} der drei liefern --- fängt Fehler im Rückwärts-Index. (c) ist der
entscheidende Fall: Nach \texttt{RINGGROESSE+1} Einschüben darf \texttt{anzahl} nicht über
die Größe wachsen, und der älteste Wert muss überschrieben sein. Genau hier stecken die
Modulo-Fehler, die man mit bloßem Hinsehen übersieht --- und die dieser Test in
Millisekunden aufdeckt. Ein Ring, der diese drei asserts besteht, ist mit großer
Sicherheit korrekt; einer, den man nur „durchgelesen“ hat, ist es vielleicht.
\end{loesung}

Prüfen, simulieren, testen --- drei Netze, die zusammen die meisten Fehler fangen, bevor
sie in ein Gerät gelangen. Doch Code wird nicht nur geschrieben und geprüft, er wird
*gelesen* --- oft Jahre später, von jemand anderem oder vom eigenen, vergesslichen Ich.
Wie man Code schreibt, der auch dann noch spricht, ist die Kunst des nächsten Kapitels.
