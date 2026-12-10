# 89j Zufall auf dem Mikrocontroller

\epigraph{„Ein Computer ist die ordentlichste Maschine der Welt. Ihm Zufall zu entlocken, ist eine kleine Kunst.“}{--- Mammut}

Manchmal braucht Firmware einen Wert, der *nicht* vorhersehbar ist: eine zufällige Wartezeit, damit
zwei Geräte nicht ewig gleichzeitig senden; eine eindeutige Kennung; ein Spielelement; ein
kryptographischer Schlüssel. Doch ein Mikrocontroller ist eine *deterministische* Maschine --- er tut
bei gleichem Zustand immer genau dasselbe. Woher also den Zufall nehmen? Dieses Kapitel zeigt die
Stufen, von billig-und-ausreichend bis echt-und-aufwendig, und --- wichtiger --- *wann* welche genügt.

## Pseudozufall: berechnet, aber ausreichend

Für die meisten Zwecke genügt ein *Pseudozufallsgenerator* (PRNG): eine Formel, die aus einem
Startwert (*seed*) eine lange, zufällig *aussehende* Folge erzeugt. Sie ist nicht wirklich zufällig
--- bei gleichem Startwert kommt dieselbe Folge ---, aber für Wartezeiten, Streuung oder Spiele reicht
das völlig. Ein klassischer, winziger PRNG ist das *linear rückgekoppelte Schieberegister* (LFSR):

```c
/* 16-Bit-LFSR: ein Schieben + ein paar XOR, erzeugt eine lange Folge */
static uint16_t zustand = 0xACE1;   /* seed != 0 */

uint16_t rand_lfsr(void) {
    uint16_t bit = ((zustand >> 0) ^ (zustand >> 2)
                  ^ (zustand >> 3) ^ (zustand >> 5)) & 1u;
    zustand = (zustand >> 1) | (bit << 15);
    return zustand;
}
```

Das kostet nur ein paar Schiebe- und XOR-Operationen --- billiger geht Zufall kaum (es ist dieselbe
Mathematik, die auch CRC-Prüfsummen erzeugt, Kapitel 71).

\begin{hinweis}[Der Startwert darf nicht immer gleich sein]
Ein PRNG mit \emph{festem} Startwert liefert nach jedem Einschalten \emph{dieselbe} Folge --- die
,,zufällige`` Wartezeit wäre bei allen Geräten und jedem Start identisch, und zwei Geräte kollidierten
doch wieder. Man muss den Generator mit etwas \emph{Veränderlichem} starten (\emph{seeden}): dem
Stand eines frei laufenden Timers im Moment des ersten Tastendrucks, einer gespeicherten und bei
jedem Start hochgezählten Zahl im NVM, oder --- am besten --- einem echten Zufallswert (siehe unten).
Ohne guten Startwert ist der beste PRNG wertlos. Das ist der häufigste Zufalls-Fehler überhaupt.
\end{hinweis}

## Echter Zufall: aus dem Rauschen der Welt

Wo es auf *Unvorhersehbarkeit* ankommt --- vor allem bei Sicherheit, Schlüsseln, eindeutigen
Kennungen ---, reicht Pseudozufall nicht; ein Angreifer, der Formel und Startwert kennt, sagt alles
vorher. Dann braucht es *echten* Zufall aus einer physikalischen Quelle (*Entropie*):

- **Rauschen des ADC:** Die untersten Bits einer ADC-Messung an einem offenen oder verrauschten
  Eingang zappeln zufällig (Kapitel 80). Sammelt man viele solcher niederwertigen Bits, gewinnt man
  echte Entropie --- langsam, aber echt.
- **Hardware-Zufallsgenerator (TRNG):** Manche moderne PICs/PIC32 haben einen eingebauten
  Rauschgenerator, der auf Abruf echte Zufallsbytes liefert --- die sauberste Quelle, wenn vorhanden.
- **Zeitliche Jitter:** die genaue Zeit zwischen unabhängigen Ereignissen (Tastendrücke,
  Interrupt-Zeitpunkte relativ zu einem schnellen Zähler).

Die übliche Praxis kombiniert beides: Man gewinnt aus einer physikalischen Quelle genug Entropie für
einen *guten Startwert* und erzeugt daraus mit einem schnellen PRNG die vielen benötigten Werte.

\begin{aufgabe}[Welcher Zufall wofür?]
Entscheiden und begründen Sie für drei Fälle, ob ein einfacher PRNG genügt oder echter Zufall nötig
ist: (a) eine zufällige Backoff-Wartezeit von 0--50\,ms, damit mehrere Funkknoten nicht gleichzeitig
senden; (b) ein geheimer Schlüssel, mit dem ein Gerät seine Firmware-Updates signiert prüft; (c) die
Startposition eines Gegners in einem kleinen Geschicklichkeitsspiel auf einem Display-Gerät.
\end{aufgabe}

\begin{loesung}
\textbf{(a) PRNG genügt --- aber gut geseedet.} Es geht nur darum, dass die Knoten \emph{verschiedene}
Wartezeiten wählen, nicht darum, dass ein Angreifer sie nicht vorhersagen kann. Ein LFSR reicht; der
\emph{Startwert} muss aber je Gerät verschieden sein (z.\,B.\ aus der eindeutigen Seriennummer oder
etwas ADC-Rauschen), sonst würfeln alle gleich und kollidieren weiter. \textbf{(b) Echter Zufall
zwingend.} Ein kryptographischer Schlüssel darf \emph{nie} vorhersehbar sein --- kennt ein Angreifer
die PRNG-Formel und den Startwert, rekonstruiert er den Schlüssel und kann gefälschte Firmware
signieren. Hier braucht es echte Entropie (TRNG oder sorgfältig gesammeltes ADC-/Jitter-Rauschen),
und der Schlüssel muss sicher gespeichert werden (Kapitel 70, 89d). Pseudozufall wäre hier ein
gefährlicher Fehler. \textbf{(c) PRNG genügt vollauf.} Ein Spielgegner soll nur ,,überraschend``
erscheinen; ob ein findiger Spieler das Muster theoretisch vorhersagen könnte, ist belanglos. Ein
einfacher, mit dem Timerstand beim ersten Tastendruck geseedeter LFSR ist perfekt --- echter Zufall
wäre hier verschwendeter Aufwand. \textbf{Die Lehre:} Die Frage ist nie ,,wie zufällig?``, sondern
,,was passiert, wenn es jemand vorhersagt?``. Ist die Antwort ,,nichts Schlimmes`` (a, c), genügt
ein gut geseedeter PRNG; ist sie ,,ein Sicherheitsbruch`` (b), muss es echter Zufall sein. Aufwand
nach Bedarf --- derselbe Grundsatz wie im ganzen Buch.
\end{loesung}

Zufall, Tabellen, ein Kommando-Interpreter --- lauter Techniken, die ein Wert *ins* oder *aus* dem
Gerät bewegen. Eine letzte gehört dazu: einen analogen Wert *ausgeben*, nicht nur einlesen. Davon
handelt das abschließende Kapitel dieses Teils.
