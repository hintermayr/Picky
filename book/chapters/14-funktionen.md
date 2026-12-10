# 14 Funktionen: Ordnung im knappen Raum

\epigraph{„Ein guter Name ist die beste Dokumentation.“}{--- Mammut}

Sobald ein Programm über ein paar Zeilen hinauswächst, braucht es Ordnung. C bietet
dafür die *Funktion*: ein benanntes Stück Code, das man einmal schreibt und
beliebig oft aufruft. Auf dem Mikrocontroller kommt zu diesem allgemeinen Nutzen
eine besondere Verantwortung hinzu, denn Funktionsaufrufe kosten Platz auf dem
Stapel --- und der ist, wie alles hier, knapp.

## Die Anatomie einer Funktion

Eine Funktion hat einen Rückgabetyp, einen Namen, eine Parameterliste und einen
Rumpf:

```c
uint16_t quadrat(uint8_t x)      /* Rückgabetyp  Name (Parameter) */
{
    return (uint16_t)x * x;      /* Rumpf: tut etwas, liefert ein Ergebnis */
}
```

Der Aufruf sieht dann so aus: `uint16_t y = quadrat(12);`. Lesen Sie die Signatur
genau: `quadrat` nimmt einen `uint8_t` entgegen und gibt einen `uint16_t` zurück ---
breiter, weil das Quadrat einer 8-Bit-Zahl bis 65 025 reichen kann und sonst
überliefe. Der Cast `(uint16_t)x` stellt sicher, dass schon die Multiplikation in
16 Bit rechnet. Das ist genau die Breiten-Sorgfalt aus Kapitel 11, nun im Kontext
eines Aufrufs.

Gibt eine Funktion nichts zurück, ist ihr Rückgabetyp `void`. Nimmt sie keine
Parameter, schreibt man `void` auch in die Klammern --- `int main(void)`. Das ist
kein Zierrat: In C bedeutet eine leere Klammer etwas anderes (beliebige Parameter)
als `(void)` (ausdrücklich keine).

## Warum man Code in Funktionen zerlegt

Funktionen leisten dreierlei, und jedes davon ist auf dem Mikrocontroller Gold wert:

- **Lesbarkeit.** Ein Aufruf `entpralle_taste()` sagt, *was* geschieht; die zwanzig
  Zeilen dahinter sagen, *wie*. Wer den Ablauf verstehen will, liest die Namen; wer
  das Detail braucht, steigt hinab.
- **Wiederverwendung.** Dieselbe Logik an drei Stellen? Einmal als Funktion
  geschrieben, dreimal aufgerufen --- und ein späterer Fehler nur an einer Stelle zu
  beheben.
- **Prüfbarkeit.** Eine kleine, klar umrissene Funktion lässt sich im Kopf oder im
  Simulator einzeln durchdenken. Große, verschlungene `main()`-Funktionen hingegen
  sind der Nährboden für Fehler.

Genau nach diesem Prinzip ist die Picky-HAL gebaut: `hal_delay_ms`,
`HAL_PIN_OUTPUT`, `hal_uart_send` --- jede Funktion kapselt einen Handgriff hinter
einem sprechenden Namen und verbirgt die familienspezifischen Register darunter.

\begin{hinweis}[Erst deklarieren, dann benutzen]
C liest eine Datei von oben nach unten. Eine Funktion, die weiter unten steht, muss
oben als \emph{Prototyp} angekündigt werden --- eine Zeile wie
\texttt{uint16\_t quadrat(uint8\_t x);} (mit Semikolon, ohne Rumpf). Solche
Prototypen sammelt man in Header-Dateien (\texttt{.h}), die man per \texttt{\#include}
einbindet. So weiß jede Datei, welche Funktionen es gibt, noch bevor sie definiert
sind.
\end{hinweis}

## Parameter: Werte wandern als Kopie

Wenn Sie einer Funktion einen Wert übergeben, bekommt sie eine *Kopie*. Ändert die
Funktion ihren Parameter, bleibt das Original beim Aufrufer unberührt:

```c
void verdopple(uint8_t n)
{
    n = n * 2;        /* ändert nur die Kopie */
}
/* nach verdopple(x) ist x unverändert */
```

Das ist oft genau richtig --- aber manchmal will man, dass eine Funktion den Wert
des Aufrufers *wirklich* ändert, oder man will ein großes Gebilde nicht kopieren.
Dann übergibt man nicht den Wert, sondern einen *Zeiger* auf ihn. Zeiger sind das
Thema des nächsten Kapitels; hier genügt der Merksatz: In C wandern Werte als
Kopie, es sei denn, man reicht ausdrücklich eine Adresse herüber.

## Der Stapel: wo Funktionen wohnen

Jeder Funktionsaufruf braucht ein wenig Speicher für seine lokalen Variablen und die
Rücksprungadresse. Dieser Speicher liegt auf dem *Stapel* (engl.\ *stack*): Bei
jedem Aufruf wächst er, bei jeder Rückkehr schrumpft er wieder. Auf einem PC ist
der Stapel riesig und man denkt nicht daran. Auf einem PIC mit vielleicht 256 Byte
RAM ist er winzig --- und das hat Folgen:

\begin{hinweis}[Rekursion: auf kleinen PICs mit Vorsicht]
Eine Funktion, die sich selbst aufruft (\emph{Rekursion}), stapelt mit jeder Ebene
neuen Speicher. Auf den kleinsten PICs, deren Stapel nur eine Handvoll Ebenen tief
ist, kann tiefe Rekursion den Speicher sprengen --- oft ohne klare Fehlermeldung,
nur mit seltsamem Verhalten. In Firmware löst man Wiederholung fast immer mit
Schleifen, nicht mit Rekursion. Große, lokale Felder in Funktionen sind aus dem
gleichen Grund heikel: Auch sie leben auf dem knappen Stapel.
\end{hinweis}

Diese Knappheit ist kein Grund zur Angst, sondern zur Achtsamkeit. Kleine
Funktionen mit wenigen lokalen Variablen, keine wilde Rekursion, große Puffer lieber
als `static` oder global statt auf dem Stapel --- mit diesen Gewohnheiten bleibt der
Stapel im Rahmen, und man erntet alle Vorteile der Funktion ohne ihre Gefahren.

\begin{werkstatt}[Vom Klumpen zur Ordnung]
Nehmen Sie das Blink-Programm aus dem Prolog und zerlegen Sie es gedanklich in
Funktionen:

\begin{enumerate}
  \item Welche Zeilen gehören in eine Funktion \texttt{init()}, die einmal läuft?
  \item Welche in eine Funktion \texttt{blinke()}, die die Hauptschleife aufruft?
  \item Welchen Rückgabetyp und welche Parameter hätte jede --- und warum \texttt{void}?
  \item Welche Prototypen müssten oben stehen, damit \texttt{main()} sie kennt?
\end{enumerate}

So winzig das Beispiel ist --- die Übung schult den Blick fürs Zerlegen. Jedes große
Firmware-Projekt ist nichts anderes als viele kleine, gut benannte Funktionen, über
einer schlanken Hauptschleife zusammengefügt.
\end{werkstatt}

Mit Funktionen haben wir Ordnung gewonnen. Doch ein Thema haben wir dabei
aufgeschoben, und es ist das mächtigste und gefürchtetste der Sprache zugleich: der
*Zeiger* --- jene Variable, die nicht einen Wert enthält, sondern eine Adresse.
Ohne ihn gäbe es keine Registerzugriffe, keine effizienten Puffer, keine HAL. Ihm
widmet sich das nächste Kapitel.
