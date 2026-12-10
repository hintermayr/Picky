# 89i Nachschlagetabellen: Rechenzeit gegen Speicher tauschen

\epigraph{„Warum rechnen, was man schon weiß? Die Tabelle erinnert sich, damit der Prozessor nicht nachdenken muss.“}{--- Mammut}

Kleine Mikrocontroller haben keine Fließkomma-Einheit und oft keinen schnellen Multiplizierer ---
ein Sinus, eine Wurzel, eine Logarithmus-Kennlinie zur Laufzeit auszurechnen, kostet viele Takte
oder ist gar nicht machbar. Die klassische Antwort ist uralt und elegant: die
*Nachschlagetabelle*. Man rechnet die Werte *vorab* aus und legt sie in den Flash; zur Laufzeit
*liest* man nur noch ab. Dieses Kapitel zeigt das Prinzip, seine Varianten und seine Grenzen.

## Das Prinzip: einmal rechnen, oft ablesen

Eine Nachschlagetabelle (*lookup table*, LUT) ist ein Array konstanter, vorab berechneter Werte im
Programmspeicher. Statt $\sin(x)$ zur Laufzeit zu berechnen, legt man die Sinuswerte für alle
interessierenden Winkel in eine Tabelle und greift mit dem Winkel als *Index* zu:

```c
/* Sinus als Tabelle: 256 Schritte über 0..2pi, Werte skaliert auf -127..127 */
static const int8_t sinus_tab[256] = {
    0, 3, 6, 9, 12, 15, 18, 21, /* ... vorab berechnet ... */
};

/* int8_t sin eines 8-Bit-Winkels: ein Array-Zugriff, keine Rechnung */
int8_t sin8(uint8_t winkel) {
    return sinus_tab[winkel];     /* O(1), konstante Zeit, kein FPU nötig */
}
```

Der Zugriff ist *ein* Lesebefehl --- unabhängig davon, wie teuer die ursprüngliche Berechnung war.
Das ist der Kern: Man *tauscht Rechenzeit gegen Speicherplatz*. Für einen PIC mit viel Flash und
wenig Rechenkraft ist das fast immer ein guter Tausch.

\begin{hinweis}[Tabellen gehören in den Flash, nicht ins RAM]
Eine Nachschlagetabelle ist \emph{konstant} --- sie ändert sich nie. Darum deklariert man sie
\texttt{const} (und auf PICs ggf.\ mit dem passenden Speicherattribut), damit sie im \emph{Flash}
liegt und nicht wertvolles RAM belegt (Kapitel 18, 72). Eine 256-Byte-Sinustabelle im RAM wäre auf
einem Chip mit 256\,Byte RAM eine Katastrophe; im Flash neben dem Programm stört sie nicht. Das
\texttt{const} ist hier kein Stildetail, sondern entscheidet, welcher knappe Speicher verbraucht
wird.
\end{hinweis}

## Interpolation: zwischen den Stützstellen lesen

Eine Tabelle hat endlich viele Einträge. Braucht man einen Wert *zwischen* zwei Stützstellen,
*interpoliert* man linear --- genau wie bei der Sensorkennlinie (Kapitel 83): den unteren und oberen
Nachbarn ablesen und proportional dazwischen mischen. So kommt man mit einer *kleinen* Tabelle und
etwas Rechnung zu *feiner* Auflösung, statt eine riesige Tabelle für jeden möglichen Wert
vorzuhalten. Das ist der übliche Kompromiss: kleine Tabelle plus lineare Interpolation.

## Grenzen und die CORDIC-Alternative

Tabellen sind nicht immer die Antwort. Braucht man sehr *viele* Funktionen oder sehr *feine*
Auflösung, wird die Tabelle groß und frisst den Flash. Für trigonometrische Funktionen gibt es dann
eine berühmte Alternative, den *CORDIC*-Algorithmus: Er berechnet Sinus, Kosinus und mehr nur mit
*Schiebeoperationen und Additionen* --- ganz ohne Multiplizierer und ohne große Tabelle (er braucht
nur eine winzige Tabelle von Winkelkonstanten). Wo Flash knapp und ein Multiplizierer teuer ist,
ist CORDIC die klassische Wahl; manche PICs (und viele dsPICs) haben ihn sogar in Hardware. Die
Faustregel: wenige/grobe Werte → Tabelle; viele/feine trigonometrische Werte bei knappem Flash →
CORDIC.

\begin{aufgabe}[Tabelle oder Rechnung?]
Für drei Aufgaben sollen Sie entscheiden, ob eine Nachschlagetabelle sinnvoll ist: (a) die
Umrechnung eines 10-Bit-ADC-Rohwerts in eine Temperatur über eine stark gekrümmte
NTC-Kennlinie; (b) die Multiplikation zweier beliebiger 16-Bit-Zahlen; (c) die Ausgabe eines
Sinus für eine Tonerzeugung mit fester Frequenzauflösung.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Ja, Tabelle (mit Interpolation).} Die NTC-Kennlinie ist stark nichtlinear und zur
Laufzeit nur mit aufwendigen Funktionen (Logarithmus/Exponential) zu berechnen --- auf einem kleinen
PIC teuer bis unmöglich. Eine Tabelle mit z.\,B.\ 32 Stützstellen über den ADC-Bereich plus linearer
Interpolation trifft die Kurve gut und kostet nur ein paar Lesebefehle (Kapitel 83). Klarer Fall
für ,,einmal vorab rechnen, oft ablesen``. \textbf{(b) Nein, keine Tabelle.} Eine Tabelle für
,,beliebige 16-Bit mal 16-Bit`` hätte $65536 \times 65536$ Einträge --- völlig unmöglich zu
speichern. Multiplikation ist außerdem eine \emph{Grundoperation}, die der Chip (oder eine kleine
Routine) ohnehin beherrscht. Hier rechnet man; eine Tabelle wäre absurd groß. \textbf{(c) Ja,
Tabelle.} Ein Sinus für Tonerzeugung braucht nur eine feste Zahl von Stützstellen pro Periode
(etwa 256), passt bequem in den Flash und liefert bei jedem Sample-Takt in konstanter Zeit einen
Wert --- ideal, weil die Tonausgabe \emph{schnell} und \emph{gleichmäßig} sein muss und keine
Laufzeitberechnung dulden würde. \textbf{Die Lehre:} Eine Tabelle lohnt, wenn die Berechnung
\emph{teuer}, der Wertebereich \emph{klein genug} und die benötigte Auflösung \emph{begrenzt} ist.
Sie lohnt nicht, wenn der Eingaberaum riesig (b) oder die Operation ohnehin billig ist. Erst den
Eingaberaum und die Kosten abschätzen, dann entscheiden --- genau wie bei der Speicherwahl
(Kapitel 85).
\end{loesung}

Tabellen liefern nicht nur Zahlen ab --- eine Tabelle kann auch das *Verhalten* eines Programms
steuern: welcher Zustand bei welchem Ereignis folgt. Diese besonders mächtige Spielart, der
tabellengetriebene Zustandsautomat, ist das Thema des nächsten Kapitels.
