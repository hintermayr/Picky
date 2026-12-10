# 83 Sensoren verstehen: Kennlinie und Kalibrierung

\epigraph{„Ein Sensor misst nie, was du willst --- er misst, was er misst. Die Übersetzung ist deine Aufgabe.“}{--- Mammut}

Ein Sensor liefert eine Spannung, einen Widerstand, eine Zahl über I²C --- aber nie direkt die
Größe, die man eigentlich wissen will. Zwischen dem rohen Messwert und der echten Temperatur,
dem echten Druck, der echten Position liegt die *Kennlinie* des Sensors und die *Kalibrierung*.
Dieses Kapitel zeigt, wie man vom Rohwert zur physikalischen Größe kommt --- und warum zwei
baugleiche Sensoren trotzdem verschieden messen.

## Die Kennlinie: der Zusammenhang Rohwert zu Größe

Die *Kennlinie* beschreibt, wie der Rohwert von der gemessenen Größe abhängt. Im Glücksfall ist
sie *linear* --- eine Gerade: $\text{Größe} = a \cdot \text{roh} + b$. Dann genügen zwei
Konstanten. Oft aber ist sie *gekrümmt*: Ein Heißleiter (NTC) etwa fällt im Widerstand
exponentiell mit der Temperatur; ein Sensor sättigt an den Rändern.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(5.2,0) node[right]{Rohwert};
  \draw[pickyGray,->] (0,0)--(0,2.8) node[above]{Größe};
  % linear
  \draw[pickyAccentD, line width=1pt] (0.2,0.3)--(4.8,2.5);
  \node[pickyAccentD, font=\scriptsize] at (3.8,1.5) {linear};
  % nichtlinear
  \draw[pickyAccent, line width=1pt] (0.2,0.2) .. controls (1.5,0.4) and (3,2.2) .. (4.8,2.6);
  \node[pickyAccent, font=\scriptsize] at (1.5,1.6) {gekrümmt};
\end{tikzpicture}
\caption{Zwei Kennlinien: Die lineare braucht zwei Konstanten, die gekrümmte eine Formel oder eine Tabelle.}
\end{figure}

Für gekrümmte Kennlinien gibt es zwei Wege: eine *Formel* (wenn die Physik eine liefert, etwa die
Steinhart-Hart-Gleichung für NTCs) oder eine *Umrechnungstabelle* (*lookup table*) mit
Zwischenwerten per Interpolation --- auf kleinen PICs oft der sparsamere Weg, weil eine
Tabellensuche billiger ist als eine aufwändige Formel mit Logarithmen.

```c
/* lineare Interpolation in einer Kennlinientabelle */
int16_t kennlinie(uint16_t roh, const uint16_t *x, const int16_t *y, uint8_t n) {
    for (uint8_t i = 1; i < n; i++) {
        if (roh <= x[i]) {
            int32_t spanne_x = x[i] - x[i-1];
            int32_t spanne_y = y[i] - y[i-1];
            return y[i-1] + (int16_t)(((int32_t)(roh - x[i-1]) * spanne_y) / spanne_x);
        }
    }
    return y[n-1];   /* über dem Bereich: letzter Wert */
}
```

Die Tabelle legt einige Stützpunkte fest, dazwischen interpoliert man linear --- genau genug für
die meisten Sensoren und viel billiger als die exakte Formel.

## Kalibrierung: warum baugleich nicht gleich ist

Zwei Sensoren vom selben Typ messen *nie exakt gleich*. Fertigungstoleranzen führen zu einem
*Offset* (die ganze Kennlinie verschoben) und einem *Steigungsfehler* (die Kennlinie steiler oder
flacher). *Kalibrierung* heißt, diese individuellen Abweichungen auszumessen und zu korrigieren.

- **Ein-Punkt-Kalibrierung** korrigiert nur den Offset: Man misst *einen* bekannten Zustand
  (etwa Eiswasser = 0\,°C) und verschiebt die Kennlinie so, dass sie dort stimmt.
- **Zwei-Punkt-Kalibrierung** korrigiert Offset *und* Steigung: Man misst *zwei* bekannte
  Zustände (0\,°C und 100\,°C) und passt Gerade entsprechend an.

\begin{hinweis}[Kalibrierdaten gehören in den NVM]
Die individuellen Kalibrierwerte eines Geräts --- Offset und Steigung \emph{dieses} Exemplars ---
dürfen nicht im Programmcode stehen (der ist für alle Geräte gleich), sondern gehören in den
nichtflüchtigen Speicher (EEPROM/Flash, Kapitel 29) des einzelnen Geräts. Bei der Fertigung
kalibriert man jedes Exemplar einmal und legt seine Werte ab; die Firmware liest sie beim Start
und rechnet damit. So trägt jedes Gerät sein eigenes ,,Korrekturblatt`` mit sich --- und man kann
dieselbe Firmware auf tausende unterschiedlich kalibrierte Geräte spielen.
\end{hinweis}

## Der Sensor lügt auch zeitlich: Drift und Alterung

Sensoren sind nicht nur exemplarabhängig, sondern auch *zeitabhängig*: Sie *driften* mit
Temperatur, Alter und Belastung. Ein Gassensor verliert über Monate an Empfindlichkeit, ein
Drucksensor verschiebt seinen Nullpunkt mit der Temperatur. Gute Firmware begegnet dem mit:

- **Temperaturkompensation** --- einen zweiten Sensor (Temperatur) mitmessen und die Hauptgröße
  rechnerisch korrigieren.
- **Nullpunktabgleich** --- in einem bekannten Ruhezustand (kein Druck, keine Last) den Offset
  nachführen (*auto-zero*).
- **Plausibilität** --- Werte außerhalb des physikalisch Möglichen verwerfen (Kapitel 43).

\begin{aufgabe}[Einen NTC-Temperatursensor auswerten]
Ein NTC-Widerstand sitzt in einem Spannungsteiler am ADC. Sein Widerstand fällt nichtlinear mit
der Temperatur. Beschreiben Sie den Weg vom ADC-Rohwert zur Temperatur in Grad --- welche Schritte
in welcher Reihenfolge? Warum ist hier eine Tabelle oft besser als die exakte Formel, und wo
bringen Sie die exemplarspezifische Kalibrierung unter?
\end{aufgabe}

\begin{loesung}
Der Weg in Schritten: \textbf{(1)} ADC-Rohwert mitteln (Kapitel 80), um Rauschen zu entfernen.
\textbf{(2)} Aus dem Rohwert den NTC-Widerstand berechnen (aus dem bekannten Spannungsteiler ---
einfache Arithmetik). \textbf{(3)} Vom Widerstand zur Temperatur: \emph{hier} ist die
Nichtlinearität. Statt der exakten Steinhart-Hart-Formel (die Logarithmen braucht --- auf einem
8-Bit-PIC teuer und in Festkomma heikel) nimmt man eine \textbf{Tabelle} Widerstand$\to$Temperatur
mit linearer Interpolation (Kapitel 53): schnell, kein \texttt{float}, genau genug. \textbf{(4)}
Die exemplarspezifische \textbf{Kalibrierung} bringt man als Offset \emph{nach} der
Tabellenumrechnung an --- man hat das Gerät einmal bei einer bekannten Temperatur (z.\,B.\
Eiswasser 0\,°C) gemessen und die Differenz zur Anzeige im NVM abgelegt; diese Differenz addiert
man zum Tabellenergebnis. Reihenfolge also: \emph{mitteln $\to$ Widerstand $\to$ Tabelle $\to$
Kalibrier-Offset}. Die Tabelle ist besser als die Formel, weil sie die teure nichtlineare Mathe
in einen billigen Speicherzugriff plus Interpolation verwandelt --- auf dem kleinen Chip der
entscheidende Unterschied. Und die Kalibrierung sitzt am Ende, weil sie die individuelle
Abweichung \emph{dieses} Exemplars korrigiert, nicht die physikalische Kennlinie (die für alle
gleich in der Tabelle steht).
\end{loesung}

Einzelne Sensoren verstehen wir nun. Manche Größen aber lassen sich aus \emph{einem} Sensor gar
nicht zuverlässig gewinnen --- die Lage eines Körpers im Raum etwa. Dafür *verschmilzt* man
mehrere Sensoren zu einer besseren Aussage, als jeder allein liefern könnte. Dieser Sensorfusion
widmet sich das nächste Kapitel.
