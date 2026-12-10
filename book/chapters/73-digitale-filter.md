# 73 Digitale Filter: Signale glätten und formen

\epigraph{„Ein roher Messwert ist ein Gerücht. Ein gefilterter ist eine Aussage.“}{--- Mammut}

Jeder Sensor rauscht. Ein ADC-Wert zappelt, ein Temperaturfühler flackert, ein Mikrofon
liefert neben dem Nutzsignal allerlei Störung. *Digitale Filter* verwandeln diesen rohen
Strom in etwas Brauchbares --- sie glätten, trennen Wichtiges von Rauschen, formen das Signal.
Besonders die dsPIC-Familie (Kapitel 32) ist für genau diese Signalverarbeitung gebaut. Dieses
Kapitel zeigt die drei Filter, die man am häufigsten braucht --- und alle drei in
Ganzzahl-Arithmetik, passend zum kleinen Chip (Kapitel 53).

## Der gleitende Mittelwert: der einfachste Tiefpass

Das naheliegendste Glätten: Nimm den Durchschnitt der letzten *N* Werte. Ein neuer Ausreißer
geht nur mit einem *N*-tel ins Ergebnis ein, das Rauschen mittelt sich heraus. Das ist ein
*FIR-Filter* (*finite impulse response*) --- seine Antwort auf einen einzelnen Impuls klingt
nach genau *N* Schritten ab.

```c
#define N 8
static uint16_t fenster[N];
static uint8_t  pos = 0;
static uint32_t summe = 0;

uint16_t gleitender_mittelwert(uint16_t neu) {
    summe -= fenster[pos];     /* ältesten Wert abziehen  */
    summe += neu;              /* neuen addieren          */
    fenster[pos] = neu;        /* im Fenster ablegen      */
    pos = (pos + 1) & (N - 1); /* Ringindex (N = Zweierpotenz!) */
    return (uint16_t)(summe / N);
}
```

Der Kniff: Man rechnet die Summe nicht jedes Mal neu über alle *N* Werte, sondern *aktualisiert*
sie --- alten Wert abziehen, neuen addieren. Mit *N* als Zweierpotenz wird die Division durch
*N* zum Schieben (Kapitel 12). So kostet jeder neue Wert nur eine Handvoll Operationen,
unabhängig von der Fenstergröße.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(8,0) node[right]{Zeit};
  \draw[pickyGray,->] (0,-0.2)--(0,2.2) node[above]{Wert};
  % verrauschtes Signal
  \draw[pickyGray, line width=0.5pt]
    (0,1)--(0.5,1.5)--(1,0.7)--(1.5,1.6)--(2,0.9)--(2.5,1.4)--(3,0.8)--(3.5,1.5)--(4,1.0)--(4.5,1.5)--(5,0.9)--(5.5,1.4)--(6,1.0)--(6.5,1.3)--(7,1.1)--(7.5,1.2);
  % geglättet
  \draw[pickyAccentD, line width=1pt]
    (0,1.1)--(1,1.15)--(2,1.1)--(3,1.15)--(4,1.15)--(5,1.15)--(6,1.15)--(7.5,1.15);
  \node[pickyGray, font=\scriptsize] at (6.5,1.75) {roh};
  \node[pickyAccentD, font=\scriptsize] at (6.6,0.7) {geglättet};
\end{tikzpicture}
\caption{Der gleitende Mittelwert (dick) folgt dem Trend des verrauschten Signals (dünn), ohne dessen Zappeln.}
\end{figure}

## Der exponentielle Filter: glätten mit einem Wert Speicher

Der gleitende Mittelwert braucht *N* gespeicherte Werte. Der *exponentielle* Filter (ein
einfacher *IIR*-Filter, *infinite impulse response*) kommt mit *einem* aus: Er mischt den
alten geglätteten Wert mit dem neuen Messwert in festem Verhältnis. Wir sahen ihn schon in
Kapitel 53:

```c
static int32_t zustand;   /* Q8-Festkomma für feine Auflösung */

int16_t exp_filter(int16_t neu) {
    /* zustand += (neu - zustand) / 8   -- Gewicht 1/8 */
    zustand += (((int32_t)neu << 8) - zustand) >> 3;
    return (int16_t)(zustand >> 8);
}
```

Je größer das Schiebemaß (hier `>>3` für $1/8$), desto *träger* und glatter der Filter ---
desto länger ,,erinnert`` er sich. Der Vorteil gegenüber dem Mittelwert: nur *ein*
gespeicherter Zustand, kein Fenster. Der Nachteil: Er klingt nie ganz ab (daher *infinite*),
und ein einzelner großer Ausreißer wirkt lange nach.

\begin{hinweis}[FIR oder IIR --- die Grundwahl]
\textbf{FIR} (gleitender Mittelwert): braucht ein Fenster von \emph{N} Werten, ist aber
berechenbar stabil und seine Wirkung endet nach \emph{N} Schritten. \textbf{IIR}
(exponentiell): braucht fast keinen Speicher, ist sehr billig, aber ein Fehler oder Ausreißer
wirkt theoretisch ewig nach, und schlecht gewählte Koeffizienten können ihn instabil machen.
Faustregel für den kleinen Chip: Für einfaches Glätten mit minimalem Speicher der
exponentielle IIR; wenn die \emph{genaue} Form der Glättung zählt oder Stabilität garantiert
sein muss, der FIR.
\end{hinweis}

## Der Medianfilter: gegen Ausreißer

Mittelwerte haben eine Schwäche: Ein *einzelner* grober Ausreißer (ein Blitz im Sensor, ein
Wackelkontakt) zieht den Durchschnitt mit. Dagegen hilft der *Medianfilter*: Er nimmt von den
letzten *N* Werten nicht den Durchschnitt, sondern den *mittleren* (den Median) --- und ein
einzelner Extremwert landet am Rand der Sortierung, nicht in der Mitte, und fällt damit heraus.

```c
/* Median von 3 Werten -- robust gegen einen einzelnen Ausreißer */
uint16_t median3(uint16_t a, uint16_t b, uint16_t c) {
    if (a > b) { uint16_t t = a; a = b; b = t; }   /* a <= b */
    if (b > c) { uint16_t t = b; b = c; c = t; }   /* b <= c */
    if (a > b) { uint16_t t = a; a = b; b = t; }   /* a <= b */
    return b;                                       /* der mittlere */
}
```

Für drei Werte genügen drei Vergleiche. Der Median ist unschlagbar gegen *vereinzelte*
Ausreißer: Ein einzelner Fehlwert unter drei (oder fünf, sieben \dots) wird einfach
ignoriert, während ein Mittelwert ihn anteilig durchließe. Oft kombiniert man beides: erst
Median gegen Ausreißer, dann Mittelwert gegen Rauschen.

\begin{aufgabe}[Den richtigen Filter wählen]
Für drei Sensoren sollen Sie je einen Filter wählen und begründen: (a) ein Temperaturfühler,
dessen Wert sich nur langsam ändert, aber leicht rauscht; (b) ein Drucksensor, der meist
sauber misst, aber gelegentlich einen völlig falschen Einzelwert liefert; (c) ein Mikrofon
für Sprache, bei dem es auf schnelle Änderungen ankommt. Welcher Filter passt jeweils --- und
welcher wäre hier ein Fehler?
\end{aufgabe}

\begin{loesung}
\textbf{(a) Temperatur:} Ein \emph{exponentieller IIR} mit träger Einstellung --- das Signal
ändert sich langsam, also darf stark geglättet werden, und ein IIR spart Speicher. Ein
scharfer Filter wäre hier verschenkt. \textbf{(b) Druck mit Einzelausreißern:} Ein
\emph{Medianfilter} (3 oder 5 Werte) --- er wirft genau die vereinzelten Falschwerte heraus,
die ein Mittelwert durchließe. Ein gleitender Mittelwert wäre hier der \emph{Fehler}: Er
verteilt den Ausreißer über mehrere Ausgaben, statt ihn zu beseitigen. \textbf{(c) Sprache:}
\emph{Kaum oder gar nicht glätten} --- bei Sprache \emph{ist} die schnelle Änderung das
Nutzsignal; ein Tiefpass (Mittelwert/IIR) würde gerade die hohen Frequenzen töten, auf die es
ankommt, und die Sprache dumpf machen. Hier wäre jeder glättende Filter ein Fehler; man
braucht allenfalls einen Filter, der \emph{bestimmte} Störfrequenzen entfernt (ein Bandfilter),
nicht pauschales Glätten. Die Lehre: Der ,,beste`` Filter gibt es nicht --- er hängt davon ab,
was Nutzsignal und was Störung ist, und diese Frage muss man \emph{vor} der Wahl beantworten.
\end{loesung}

Mit digitalen Filtern verwandeln wir rohe Messwerte in verlässliche Aussagen. Doch Firmware,
die rechnet, filtert und kommuniziert, muss auch *geprüft* werden --- und das am besten, bevor
sie je einen Chip berührt. Wie man Firmware-Logik auf dem PC testet, ganz ohne Hardware, zeigt
das nächste Kapitel.
