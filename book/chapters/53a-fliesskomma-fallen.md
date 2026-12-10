# 53a Wenn es doch `float` sein muss: die Fließkomma-Fallen

\epigraph{„Die Fließkommazahl tut, als sei sie eine reelle Zahl. Sie ist es nicht --- sie ist eine endliche Lüge mit erstaunlich guter Ausrede.“}{--- Mammut}

Das vorige Kapitel riet zu Festkomma, *weil* `float` auf kleinen PICs teuer ist. Aber manchmal
entscheidet man sich bewusst dafür: Ein dsPIC oder PIC32 bringt eine FPU mit, der Wertebereich einer
physikalischen Größe sprengt jedes sinnvolle Festkomma-Format, oder die Lesbarkeit zählt mehr als die
Takte. Dann muss man wissen, dass eine Fließkommazahl sich *nicht* wie die Mathematik-Zahl verhält,
die sie vortäuscht. Drei Fallen erwischen fast jeden einmal.

## Falle 1: `==` lügt

```c
float a = 0.1f + 0.2f;
if (a == 0.3f) { /* wird NIE erreicht */ }
```

Weder $0{,}1$ noch $0{,}2$ noch $0{,}3$ lassen sich in binärer Fließkomma-Darstellung *exakt*
speichern --- genauso wenig wie sich $1/3$ als endlicher Dezimalbruch schreiben lässt. Die kleinen
Rundungsfehler summieren sich, und der exakte Vergleich schlägt fehl. Fließkommazahlen vergleicht man
daher nie mit `==`, sondern auf *Nähe*:

```c
#include <math.h>
if (fabsf(a - 0.3f) < 1e-6f) { /* nahe genug */ }
```

## Falle 2: Große Zahl frisst kleine

Fließkomma hat eine *feste Anzahl* signifikanter Stellen (bei 32-Bit-`float` rund sieben). Je größer
der Wert, desto grober das Raster der darstellbaren Nachbarn:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[->, pickyGray, thick] (0,0) -- (10.2,0);
  \foreach \x in {0,0.3,0.6,0.9,1.3,1.8,2.5,3.6,5.2,7.6} {
    \draw[pickyAccentD, thick] (\x,-0.12) -- (\x,0.12);
  }
  \node[below, font=\scriptsize] at (0.3,-0.2) {dicht bei $0$};
  \node[below, font=\scriptsize] at (7.6,-0.2) {weit draußen: große Lücken};
  \node[above, align=center, font=\scriptsize] at (5,0.4) {Darstellbare \texttt{float}-Werte liegen nahe null eng,\\ bei großen Beträgen weit auseinander.};
\end{tikzpicture}
\caption{Fließkommazahlen sind nicht gleichmäßig verteilt. Addiert man zu einem großen Wert einen kleinen, kann der kleine ins Nichts fallen --- der große Wert hat an dieser Stelle gar keinen passenden Nachbarn.}
\end{figure}

Addiert man wiederholt einen kleinen Betrag auf einen wachsenden `float` --- der klassische Fall ist
ein Zeitzähler, der im Millisekundentakt um `0.001f` erhöht wird ---, so wird der Summand irgendwann
*kleiner als das Raster* der großen Summe und verschwindet spurlos. Die Uhr bleibt stehen, obwohl die
Schleife weiterläuft. Die Lehre: **Zeit und Zählgrößen immer als Ganzzahl führen** (Ticks zählen,
Kapitel 20/21) und erst bei der *Ausgabe* in eine physikalische Einheit umrechnen.

## Falle 3: NaN und Unendlich vergiften still

Eine ungültige Operation --- `0.0f/0.0f`, die Wurzel aus einer negativen Zahl, ein Überlauf ---
liefert keinen Absturz und keine Fehlermeldung, sondern einen Sonderwert: `NaN` („not a number“) oder
`±Inf`. Diese Werte *stecken an*: Jede Rechnung mit ihnen ergibt wieder `NaN`. Und `NaN` ist mit
*nichts* vergleichbar --- sogar `nan == nan` ist `false`. Ein einziger ungültiger Messwert kann so
unbemerkt eine ganze Regelschleife lahmlegen:

```c
#include <math.h>
if (isnan(messwert) || isinf(messwert)) {
    messwert = letzter_gueltiger;   /* abfangen, bevor es sich ausbreitet */
}
```

\begin{hinweis}[Die versteckte Falle: \texttt{printf("\%f")}]
Selbst wenn man intern sauber mit \texttt{float} rechnet, schlägt die \emph{Ausgabe} zu:
\texttt{printf("\%f", x)} zieht auf vielen Compilern (XC8, SDCC) eine umfangreiche
Fließkomma-Formatierungsroutine in den Flash --- schnell ein paar Kilobyte, die auf einem PIC16
bitter fehlen. Oft ist \texttt{\%f} per Voreinstellung gar nicht aktiv und muss über einen
Compiler-Schalter erst eingeschaltet werden. Die sparsame Alternative: den Wert mit Festkomma-Tricks
selbst in Ziffern zerlegen (Kapitel 89ha) --- dann bleibt die \texttt{float}-Bibliothek ganz draußen.
\end{hinweis}

\begin{aufgabe}[Die Uhr, die stehen blieb]
Ein Gerät führt die Betriebszeit in Sekunden als \texttt{float sekunden} und erhöht sie in einer
10-ms-ISR um \texttt{0.01f}. Im Labor (Minuten) stimmt alles. Nach einigen Tagen Dauerbetrieb im Feld
meldet das Gerät eine Betriebszeit, die deutlich zu niedrig ist und kaum noch wächst. \textbf{(a)}
Was passiert, und ab welcher Größenordnung ungefähr? \textbf{(b)} Wie rechnet man es richtig?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Ein 32-Bit-\texttt{float} hat rund sieben signifikante Dezimalstellen. Solange
\texttt{sekunden} klein ist, lässt sich \texttt{+0.01} sauber addieren. Wächst der Wert aber in die
Größenordnung von etwa $10^5$ Sekunden (rund ein Tag), wird das Darstellungsraster gröber als
$0{,}01$: Der Summand fällt unter die Auflösung und wird beim Addieren schlicht verworfen. Die Uhr
„klebt“ --- jeder weitere Tick verpufft, der Wert wächst immer langsamer und bleibt schließlich fast
stehen. Der Fehler zeigt sich erst nach Tagen, nie im kurzen Labortest --- genau das macht ihn so
tückisch. \textbf{(b)} Die Zeit als \emph{Ganzzahl} führen: einen \texttt{volatile uint32\_t}-Zähler
in der ISR um eins erhöhen (er zählt 10-ms-Ticks) und erst bei Bedarf in Sekunden umrechnen
(\texttt{ticks / 100} für den ganzzahligen, \texttt{ticks \% 100} für den Nachkomma-Anteil). Ein
\texttt{uint32\_t} zählt über 497 Tage in 10-ms-Schritten, ein \texttt{uint64\_t} praktisch
unbegrenzt --- und jeder Tick zählt \emph{exakt}, weil Ganzzahl-Addition kein Raster und keinen
Rundungsfehler kennt. \textbf{Die Lehre:} \texttt{float} ist für \emph{Berechnungen} über einen
begrenzten Wertebereich gut, aber eine schlechte Wahl für einen monoton \emph{wachsenden
Akkumulator}. Zählen ist Ganzzahl-Arbeit.
\end{loesung}

Ob Festkomma oder Fließkomma --- wir haben entschieden, *wie* der Chip mit Zahlen umgeht. Zeit, einen
Schritt zurückzutreten und zu sehen, *wie* aus unserem C überhaupt die Bytes werden, die der Chip
ausführt. Das nächste Kapitel öffnet die Werkzeugkette: Compiler, Linker und Aufbausteuerung im
Detail.
