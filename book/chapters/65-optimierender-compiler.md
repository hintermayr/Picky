# 65 Wie ein optimierender Compiler arbeitet

\epigraph{„Ein guter Compiler tut, was du meinst --- nicht, was du schreibst. Meist ist das ein Segen, manchmal eine Falle.“}{--- Mammut}

Im letzten Kapitel schien der Compiler verblüffend klug: Er wählte Spezialbefehle und
drehte Schleifen. Diese Klugheit ist kein Zufall, sondern ein eigenes Handwerk ---
*Optimierung*. Ein moderner Compiler formt Ihren Code um, bevor er ihn übersetzt: Er
rechnet Konstantes vorab aus, wirft Totes weg, hält Werte in Registern. Dieses Kapitel
zeigt die wichtigsten dieser Kunstgriffe --- und warum man wissen muss, dass es sie gibt,
denn gelegentlich kollidieren sie mit der Hardware-Welt der Firmware.

## Optimierungsstufen: von roh bis scharf

Jeder Compiler kennt *Stufen*, meist über den Schalter `-O`:

- **`-O0`** --- keine Optimierung. Der Code entsteht geradeheraus, Zeile für Zeile, gut zum
  *Debuggen* (jede C-Zeile hat ihren Assembler-Abschnitt), aber groß und langsam.
- **`-O1`, `-O2`** --- zunehmende Optimierung auf Geschwindigkeit.
- **`-Os`** --- Optimierung auf *Größe* (*size*). In der Firmware oft die beste Wahl, weil
  der Flash knapp ist und kleinerer Code häufig auch schneller lädt.

\begin{hinweis}[\texttt{-Os} ist meist die richtige Firmware-Stufe]
Auf dem PC optimiert man auf Tempo; auf dem Mikrocontroller meist auf \emph{Größe}. Der
Grund ist der knappe Flash (Kapitel 3): Ein Programm, das nicht hineinpasst, ist unendlich
langsam. \texttt{-Os} erzeugt kompakten Code, der fast immer auch flott genug ist. Picky
setzt für seine Builds darum sinnvolle Standardstufen; wer von Hand baut, greift auf den
Kleinen zuerst zu \texttt{-Os}.
\end{hinweis}

## Konstantenfaltung: vorab rechnen

Die einfachste Optimierung: Was *zur Übersetzungszeit* feststeht, rechnet der Compiler
gleich aus. Aus

```c
uint16_t ms = 10;
uint32_t ticks = ms * 1000 * 60;   /* Minuten in Millisekunden? */
```

macht er nicht etwa zwei Multiplikationen zur Laufzeit, sondern setzt direkt `600000` ein
--- er *faltet* die Konstanten zu einer. Darum kostet das `F_CPU / 4 / baud` in der HAL
nichts: Sind `F_CPU` und `baud` Konstanten, steht das Ergebnis schon im fertigen Code. Das
ist auch der Grund, warum man Umrechnungen ruhig lesbar ausschreiben darf --- der Compiler
rechnet sie weg (vgl.\ das `Q8()`-Makro in Kapitel 53).

## Tote Zweige und tote Zuweisungen entfernen

Der Compiler erkennt Code, der *nie etwas bewirkt*, und streicht ihn (*dead code
elimination*). Eine Zuweisung an eine Variable, die danach nie gelesen wird, verschwindet.
Ein `if (0) { ... }` wird komplett entfernt, ein `if (1)` zum bloßen Rumpf. Das klingt
harmlos und ist meist ein Segen --- bis es die Firmware trifft:

```c
uint8_t x = PORTA;   /* Register lesen ... */
x = PORTA;           /* ... und das erste Lesen scheinbar "vergeuden" */
```

Ohne weitere Angabe denkt der Compiler: ,,Das erste `x = PORTA` wird nie benutzt, weg
damit`` --- und *liest das Register nur einmal*. Bei einem gewöhnlichen RAM-Wert wäre das
korrekt. Bei einem *Hardware-Register*, dessen bloßes Lesen eine Nebenwirkung hat (etwa ein
Flag löscht), ist es ein Fehler. Genau hier kommt `volatile` ins Spiel.

\begin{hinweis}[\texttt{volatile}: der Riegel gegen die Optimierung]
\texttt{volatile} sagt dem Compiler: ,,Diese Zelle kann sich von außen ändern, und jeder
Zugriff hat Bedeutung --- optimiere \emph{nichts} davon weg.`` Darum sind alle
Hardware-Register \texttt{volatile}, und darum muss eine Variable, die eine ISR und die
Hauptschleife teilen, \texttt{volatile} sein (Kapitel 17 und 52). Die Optimierung ist
mächtig und meist ein Gewinn --- aber sie nimmt an, dass Speicher sich nur durch Ihren Code
ändert. In der Hardware-Welt stimmt das nicht, und \texttt{volatile} ist die Ausnahme, die
Sie dem Compiler ansagen. Fehlt es, ,,verschwinden`` Registerzugriffe, und das Programm
verhält sich unerklärlich --- einer der klassischsten Firmware-Fehler überhaupt.
\end{hinweis}

## Werte in Registern halten

Speicherzugriffe kosten Zeit. Darum versucht der Compiler, viel benutzte Werte in
Prozessor-Registern zu halten, statt sie ständig aus dem RAM zu holen (*register
allocation*). Eine Schleifenvariable, die hundertmal gebraucht wird, lebt idealerweise in
einem Register, nicht im Speicher. Auf dem registerarmen Mid-Range-PIC (ein einziges W!)
ist der Spielraum klein, auf dem PIC32 mit seinen vielen Registern groß. Auch hier gilt:
Eine `volatile`-Variable *darf* nicht im Register gehalten werden --- sie muss jedes Mal
frisch aus dem Speicher kommen, weil sie sich von außen geändert haben könnte.

## Inlining und Stärkereduktion

Zwei weitere Kunstgriffe begegnen einem oft im Listing:

- **Inlining:** Eine kleine Funktion wird nicht *aufgerufen*, sondern an die Aufrufstelle
  *hineinkopiert* --- das spart den Aufruf-Aufwand (Stapel, Rücksprung) und eröffnet
  weitere Optimierungen über die Grenze hinweg. Darum lohnen winzige Hilfsfunktionen in C:
  Der Compiler macht sie oft kostenlos, indem er sie einbettet. (Die HAL nutzt dafür
  `static inline`, Kapitel 34.)
- **Stärkereduktion (*strength reduction*):** Eine teure Operation wird durch eine
  billigere ersetzt, die dasselbe tut. Die Multiplikation `x * 8` wird zum Schieben
  `x << 3`, eine Division durch eine Zweierpotenz ebenso (Kapitel 12). Der Compiler kennt
  diese Tricks und wendet sie an --- weshalb man `x * 8` ruhig lesbar schreiben darf, statt
  selbst zu schieben.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  o/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
            minimum width=40mm, minimum height=8mm, align=left}]
  \node[o] (a) {\texttt{x * 8}\hfill $\to$\hfill \texttt{x << 3} \;\; {\scriptsize(billiger)}};
  \node[o, below=of a] (b) {\texttt{10*60*1000}\hfill $\to$\hfill \texttt{600000} \;\; {\scriptsize(vorab)}};
  \node[o, below=of b] (c) {\texttt{if(0)\{...\}}\hfill $\to$\hfill \emph{entfernt}};
  \node[o, below=of c] (d) {\texttt{kleine\_fkt()}\hfill $\to$\hfill \emph{eingebettet}};
  \node[pickyGray, right=3mm of a, font=\scriptsize] {Stärkereduktion};
  \node[pickyGray, right=3mm of b, font=\scriptsize] {Konstantenfaltung};
  \node[pickyGray, right=3mm of c, font=\scriptsize] {toter Code};
  \node[pickyGray, right=3mm of d, font=\scriptsize] {Inlining};
\end{tikzpicture}
\caption{Vier typische Umformungen eines optimierenden Compilers --- jede macht den fertigen Code kleiner oder schneller, ohne seinen Sinn zu ändern.}
\end{figure}

## Wenn Optimierung und Firmware kollidieren

Fast immer ist Optimierung ein reiner Gewinn. Doch in der Firmware gibt es drei Stellen,
an denen man sie kennen *muss*:

1. **Register und geteilte Variablen** --- brauchen `volatile`, sonst optimiert der
   Compiler Zugriffe weg (siehe oben).
2. **Zeitschleifen** --- eine leere Zählschleife als Verzögerung wird vom Optimierer als
   ,,tut nichts`` erkannt und *gelöscht*. Darum nutzt die HAL geeichte Verzögerungen oder
   `volatile`-Zähler, nie eine nackte leere Schleife.
3. **Reihenfolge von Zugriffen** --- der Compiler darf Zugriffe umordnen, solange das
   Ergebnis ,,gleich`` aussieht. Bei Hardware, wo die *Reihenfolge* zählt (erst Datenregister
   füllen, dann Startbit setzen), erzwingt man die Ordnung über `volatile` und, auf größeren
   Kernen, Speicherbarrieren.

\begin{aufgabe}[Die verschwundene Verzögerung]
Ein Kollege schreibt eine eigene Verzögerung: \texttt{for (uint16\_t i = 0; i < 50000;
i++);} --- eine leere Schleife, die ,,Zeit verbrennen`` soll. Mit \texttt{-O0} blinkt die
LED sichtbar, mit \texttt{-Os} blinkt sie viel zu schnell oder gar nicht mehr sichtbar.
Erklären Sie, was der Optimierer getan hat, und nennen Sie \emph{zwei} saubere Wege, eine
Verzögerung zu bauen, die auch \texttt{-Os} überlebt.
\end{aufgabe}

\begin{loesung}
Der Optimierer hat erkannt, dass die Schleife \emph{nichts bewirkt} --- \texttt{i} wird
hochgezählt, aber nie benutzt, und der Rumpf ist leer. Nach den Regeln von C darf er den
ganzen beobachtbaren Effekt als ,,keiner`` einstufen und die Schleife \emph{streichen};
\texttt{-O0} tat das nicht, \texttt{-Os} schon. Deshalb verschwand die Verzögerung. Zwei
saubere Wege: \textbf{(1)} Die Zählvariable \texttt{volatile} machen ---
\texttt{for (volatile uint16\_t i = 0; i < 50000; i++);} --- dann \emph{muss} der Compiler
jeden Durchlauf ausführen, weil ein \texttt{volatile}-Zugriff als beobachtbar gilt.
\textbf{(2)} Besser noch: die \emph{geeichte} HAL-Verzögerung \texttt{hal\_delay\_ms}
benutzen, die entweder einen Hardware-Timer nutzt (optimierungsfest von Natur aus) oder
intern genau diesen \texttt{volatile}-Trick sauber kapselt. Die Lehre: Eine Verzögerung ist
kein ,,nichts tun``, sondern ein \emph{beobachtbares Verstreichen von Zeit} --- und das muss
man dem Compiler ansagen, sonst hält er sein Wort ,,was nichts bewirkt, kommt weg`` und
nimmt einem die Pause. Verlassen Sie sich nie auf eine nackte Leerschleife für Timing.
\end{loesung}

Damit schließt der Teil unter der Haube. Wir haben die nackte Maschine gesehen (Assembler),
den Weg dorthin (Übersetzung) und die Klugheit des Übersetzers (Optimierung). Ein letztes
großes Thema bleibt, bevor wir zu den Aufgaben kommen --- eines, das in Medizintechnik,
Fahrzeug und Industrie über Leben entscheidet: Wie schreibt man Firmware, die *sicher* sein
muss, und was die Norm MISRA C dazu verlangt.
