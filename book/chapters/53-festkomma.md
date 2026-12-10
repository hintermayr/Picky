# 53 Festkomma: Rechnen mit Brüchen ohne FPU

\epigraph{„Das Komma ist nur eine Verabredung --- halte sie ein, und die ganze Zahl gehorcht dir.“}{--- Mammut}

Ein Temperaturwert von 23,7 Grad, ein Verstärkungsfaktor von 1,5, ein Filter mit
Koeffizient 0,125 --- Firmware muss ständig mit Brüchen rechnen. Doch die kleinen PICs
haben keine Fließkomma-Einheit (FPU). Jede `float`-Operation wird dort von einer
Softwarebibliothek erledigt, die hunderte Takte frisst und reichlich Programmspeicher
belegt. Dieses Kapitel zeigt die Alternative, die erfahrene Firmware-Entwickler fast
immer wählen: *Festkomma-Arithmetik* --- Brüche mit ganzen Zahlen, schnell und
vorhersehbar.

## Warum `float` auf kleinen PICs teuer ist

Eine `float`-Multiplikation auf einem PIC16 bedeutet: Mantisse und Exponent auspacken,
die Mantissen multiplizieren, den Exponenten addieren, normalisieren, runden, wieder
einpacken --- alles in Software, Bit für Bit. Das kostet leicht das Zehn- bis
Hundertfache einer Ganzzahl-Multiplikation und zieht eine dicke Bibliothek in den
knappen Flash. Auf einem PIC32 mit Hardware-FPU ist das kein Thema; auf einem PIC16 ist
es oft der Unterschied zwischen „passt“ und „passt nicht“.

\begin{hinweis}[Erst messen, dann meiden]
\texttt{float} ist nicht verboten --- es ist nur teuer. Auf einem PIC24/dsPIC oder gar
PIC32 mit FPU kann \texttt{float} völlig in Ordnung sein, und lesbarer Code ist ein
echter Wert. Die Regel lautet: Wissen, was es kostet, und bewusst wählen. Festkomma ist
das Werkzeug für den Fall, dass die Kosten zu hoch sind --- nicht ein Dogma für jeden
Fall.
\end{hinweis}

## Die Grundidee: das verschobene Komma

Festkomma heißt: Man merkt sich das Komma *im Kopf* (genauer: an einer festen
Bitposition) und rechnet mit gewöhnlichen Ganzzahlen. Will man etwa drei
Nachkommastellen in Binär, multipliziert man jeden Wert gedanklich mit $2^8 = 256$ und
speichert das Ergebnis als Ganzzahl. Man nennt das *Q8*: acht Bit hinter dem Komma.

- Die reale Zahl $1{,}5$ wird gespeichert als $1{,}5 \cdot 256 = 384$.
- Die reale Zahl $0{,}125$ wird gespeichert als $0{,}125 \cdot 256 = 32$.

Zum Anzeigen rechnet man zurück: Ganzzahlanteil ist `wert / 256`, der Rest `wert % 256`
liefert die Nachkommastellen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \foreach \i/\lab in {0/b15,1/{},2/{},3/{},4/{},5/{},6/{},7/b8} {
    \node[draw=pickyAccent, fill=pickyAccent!14, minimum size=7mm] (a\i) at (\i*7mm,0) {};
  }
  \foreach \i/\lab in {0/b7,1/{},2/{},3/{},4/{},5/{},6/{},7/b0} {
    \node[draw=pickyGray, fill=codeBg, minimum size=7mm] (b\i) at (\i*7mm+57mm,0) {};
  }
  \node[below=1mm of a3] {\scriptsize Ganzzahlanteil (8 Bit)};
  \node[below=1mm of b3] {\scriptsize Nachkomma (8 Bit)};
  \draw[pickyAccentD, line width=1pt] (56.5mm,-5mm) -- (56.5mm,8mm);
  \node[pickyAccentD] at (56.5mm,11mm) {\scriptsize gedachtes Komma};
\end{tikzpicture}
\caption{Q8 in einem 16-Bit-Wort: links die ganze Zahl, rechts der Bruch --- das Komma ist nur Verabredung.}
\end{figure}

## Die vier Grundrechenarten in Q8

Addition und Subtraktion sind geschenkt: Zwei Q8-Werte darf man direkt addieren, das
Komma steht ja bei beiden an derselben Stelle. Multiplikation und Division brauchen
eine Korrektur, weil sich die Kommastellen verschieben:

```c
typedef int16_t q8_t;            /* Q8: 8 Bit Nachkomma, Bereich ca. -128..+127,99 */
#define Q8(x)   ((q8_t)((x) * 256.0))   /* nur zur Übersetzungszeit mit Konstanten! */

static inline q8_t q8_add(q8_t a, q8_t b) { return a + b; }
static inline q8_t q8_sub(q8_t a, q8_t b) { return a - b; }

static inline q8_t q8_mul(q8_t a, q8_t b) {
    return (q8_t)(((int32_t)a * b) >> 8);   /* Produkt hat 16 Nachkommabits -> 8 weg */
}

static inline q8_t q8_div(q8_t a, q8_t b) {
    return (q8_t)(((int32_t)a << 8) / b);   /* erst hochschieben, dann teilen */
}
```

Zwei Dinge sind entscheidend. Erstens das Zwischenergebnis in `int32_t`: Das Produkt
zweier 16-Bit-Zahlen braucht bis zu 32 Bit, sonst läuft es über (Kapitel 11).
Zweitens die Schieberei: Nach der Multiplikation stehen 16 Nachkommabits da, also muss
man 8 wegschieben, um wieder bei Q8 zu landen; vor der Division schiebt man den Zähler
erst hoch, damit die Auflösung nicht verloren geht.

\begin{hinweis}[\texttt{Q8()} nur mit Konstanten]
Das Makro \texttt{Q8(x)} enthält eine \texttt{double}-Multiplikation --- aber nur, um
\emph{Konstanten} wie \texttt{Q8(1.5)} zur Übersetzungszeit umzurechnen. Der Compiler
rechnet das weg, es landet kein Fließkomma im fertigen Code. Rufen Sie \texttt{Q8()}
niemals mit einer \emph{Laufzeit}-Variablen auf --- dann holte es die teure
\texttt{float}-Bibliothek doch wieder herein, genau die, die wir vermeiden wollten.
\end{hinweis}

## Ein echtes Beispiel: der gleitende Mittelwert

Sensorwerte zappeln. Ein einfacher Tiefpass glättet sie: Der neue Mittelwert ist ein
gewichteter Mix aus altem Mittelwert und neuer Messung. Mit einem Gewicht von $1/8$
(also $0{,}125$) sieht das in Festkomma so aus --- ganz ohne Multiplikation, nur mit
Schieben:

```c
static q8_t mittel;   /* läuft als Q8 */

q8_t glaetten(q8_t neu) {
    /* mittel += (neu - mittel) / 8 */
    mittel += (neu - mittel) >> 3;   /* >>3 teilt durch 8, exakt und schnell */
    return mittel;
}
```

Hier verschmelzen zwei Lektionen: Festkomma hält die Nachkommastellen (der Mittelwert
driftet fein nach), und die Division durch eine Zweierpotenz wird zum Schieben
(Kapitel 12). Auf einem PIC16 läuft das in einer Handvoll Takten --- die
`float`-Variante bräuchte hunderte.

\begin{aufgabe}[Thermometer in Q4]
Ein Sensor liefert über \texttt{hal\_adc\_read} einen 12-Bit-Rohwert (0\dots4095), der
linear für $0\dots50{,}0\,^\circ\mathrm{C}$ steht. Rechnen Sie den Rohwert in eine
Temperatur im Format Q4 um (4 Bit Nachkomma, also Schritte von $1/16\,^\circ$) und geben
Sie sie als „\texttt{23.6 C}“ über die UART aus --- alles in Ganzzahl-Arithmetik. Welche
Zwischenbreite brauchen Sie, damit nichts überläuft?
\end{aufgabe}

\begin{loesung}
Die Umrechnung: Temperatur $= \text{roh} \cdot 50{,}0 / 4095$. In Q4 wollen wir das
Ergebnis mal 16. Also: \texttt{(int32\_t)roh * (50*16) / 4095}. Das Produkt
$4095 \cdot 800 \approx 3{,}3$ Millionen passt nicht in 16 Bit --- darum \emph{muss} das
Zwischenergebnis \texttt{int32\_t} sein. Das Resultat ist die Temperatur in
Sechzehnteln. Zur Ausgabe: Ganzzahlanteil \texttt{t >> 4}, Nachkomma \texttt{(t \& 15)}.
Für eine Dezimalstelle rechnet man die Nachkomma-Sechzehntel in Zehntel um:
\texttt{((t \& 15) * 10) >> 4}. So entsteht „\texttt{23.6 C}“ ohne ein einziges
\texttt{float}. Die Lehre: Die Zwischenbreite richtet sich nach dem \emph{größten}
Produkt, das auftreten kann --- nicht nach dem Endergebnis.
\end{loesung}

Festkomma gibt uns Brüche zum Preis von Ganzzahlen. Doch manchmal führt an `float` kein Weg vorbei
--- weil eine FPU vorhanden ist, der Wertebereich riesig oder der Code schlicht lesbarer sein soll.
Dann lauern eigene Fallen, die nichts mit Rechenzeit zu tun haben, sondern mit der *Natur* der
Fließkommazahl selbst. Ihnen gilt das nächste Kapitel, bevor wir die Werkzeugkette öffnen.
