\part{Die analoge Wirklichkeit}

# 80 Den ADC genau machen: Auflösung, Referenz, Rauschen

\epigraph{„Die Welt ist analog; der Chip ist digital. Zwischen beiden steht der ADC --- und er lügt, wenn man ihn lässt.“}{--- Mammut}

Kapitel 24 hat den ADC benutzt, um eine Spannung in eine Zahl zu verwandeln. Doch zwischen
,,einen Wert lesen`` und ,,einen *richtigen* Wert lesen`` liegt eine Welt. Ein ADC liefert
immer *eine* Zahl --- ob sie etwas bedeutet, hängt von Referenz, Rauschen, Timing und Technik ab.
Dieses Kapitel macht aus dem rohen Wandler ein verlässliches Messinstrument. Denn die
häufigste Enttäuschung des Einsteigers ist nicht ,,der ADC geht nicht``, sondern ,,der ADC
misst Unsinn`` --- und fast immer liegt es an einer dieser Stellen.

## Auflösung ist nicht Genauigkeit

Ein 12-Bit-ADC teilt seinen Messbereich in $2^{12} = 4096$ Stufen. Das ist seine *Auflösung*
--- die Feinheit der Skala. Es ist *nicht* seine *Genauigkeit*. Ein verrauschter, schlecht
referenzierter 12-Bit-ADC kann in Wahrheit nur 8 verlässliche Bit liefern; die unteren vier
zappeln bloß. Auflösung ist, wie viele Stellen die Anzeige hat; Genauigkeit ist, wie viele
davon man glauben darf.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(6,0) node[right]{Eingangsspannung};
  \draw[pickyGray,->] (0,0)--(0,2.6) node[above]{Zählwert};
  % Treppe (Quantisierung)
  \draw[pickyAccentD, line width=1pt]
    (0,0)--(1,0)--(1,0.5)--(2,0.5)--(2,1)--(3,1)--(3,1.5)--(4,1.5)--(4,2)--(5,2)--(5,2.4)--(5.5,2.4);
  % ideale Gerade
  \draw[pickyGray, dashed] (0,0)--(5.5,2.6);
  \node[pickyAccentD, font=\scriptsize] at (4.2,0.8) {Stufen = Auflösung};
  \node[pickyGray, font=\scriptsize] at (1.8,2.2) {ideal};
\end{tikzpicture}
\caption{Der ADC quantisiert die stetige Spannung in Stufen. Mehr Bit heißt feinere Stufen --- aber nur, wenn Referenz und Rauschen mitspielen, sind die feinen Stufen auch echt.}
\end{figure}

## Die Referenz: der Maßstab, an dem alles hängt

Ein ADC misst nie absolut, sondern stets *relativ zu einer Referenzspannung*. Er sagt: ,,Die
Eingangsspannung ist dieser Bruchteil der Referenz.`` Ist die Referenz 3,3\,V und der Zählwert
genau die Hälfte (2048 von 4096), dann war die Spannung 1,65\,V. *Jeder Fehler der Referenz
geht direkt in jede Messung ein.*

\begin{hinweis}[Die Versorgung ist eine schlechte Referenz]
Der bequemste, aber oft schlechteste Weg: die Versorgungsspannung (\texttt{VDD}) als Referenz
nehmen. Denn \texttt{VDD} ist nicht stabil --- sie sackt ab, wenn ein Motor anläuft, rauscht
unter Last, schwankt mit der Batterie. Misst man gegen eine zappelnde Referenz, zappelt jede
Messung mit, \emph{obwohl das Eingangssignal ruhig ist}. Für genaue Messungen nimmt man eine
eigene, stabile \emph{Referenzspannungsquelle} (eine Präzisionsreferenz) oder die interne
Bandabstandsreferenz des Chips. Die Frage ,,wogegen messe ich eigentlich?`` ist die erste, die
man bei ungenauen ADC-Werten stellt.
\end{hinweis}

## Rauschen bekämpfen: Mittelung und Oversampling

Selbst mit guter Referenz zappelt der letzte Zählwert --- durch Rauschen auf dem Signal, in der
Versorgung, im Chip. Das wirksamste Gegenmittel ist *Mittelung*: Man misst mehrfach und nimmt
den Durchschnitt. Zufälliges Rauschen hebt sich dabei teilweise auf --- mittelt man über $N$
Werte, sinkt das Rauschen um den Faktor $\sqrt{N}$.

```c
uint16_t adc_gemittelt(uint8_t kanal, uint8_t n) {
    uint32_t summe = 0;
    for (uint8_t i = 0; i < n; i++) {
        summe += hal_adc_read(kanal);
    }
    return (uint16_t)(summe / n);
}
```

Eine raffiniertere Form ist das *Oversampling*: Misst man $4^k$-mal und mittelt richtig, gewinnt
man sogar $k$ *zusätzliche* echte Bit Auflösung aus einem rauschenden Signal --- aus einem
12-Bit-ADC werden mit 256-fachem Oversampling (und ein wenig Rauschen, das die Stufen ,,verwischt``)
effektiv 16 Bit. Man kauft Auflösung mit Zeit.

\begin{hinweis}[Erst das Signal beruhigen, dann wandeln]
Der ADC braucht einen \emph{Augenblick}, um seinen internen Kondensator auf die
Eingangsspannung zu laden (die \emph{Abtast-/Haltezeit}). Ist die Signalquelle hochohmig (ein
Spannungsteiler mit großen Widerständen, ein Sensor mit hohem Innenwiderstand), lädt der
Kondensator zu langsam, und man misst einen \emph{zu niedrigen} Wert. Abhilfe: die
Abtastzeit verlängern (im ADC einstellbar) oder einen \emph{Puffer} (einen Operationsverstärker
als Impedanzwandler) vor den ADC setzen. Der häufigste ,,der ADC misst zu wenig``-Fehler ist
eine zu hohe Quellimpedanz --- nicht der ADC selbst.
\end{hinweis}

\begin{aufgabe}[Eine Batteriespannung genau messen]
Sie messen eine Batteriespannung von bis zu 6\,V mit einem 12-Bit-ADC, dessen Eingang maximal
3,3\,V verträgt. (a) Wie teilen Sie die Spannung herunter, und was ist dann die kleinste
auflösbare Spannungsstufe? (b) Warum ist ein Spannungsteiler aus zwei 1-M$\Omega$-Widerständen hier
eine schlechte Idee, und wie beheben Sie es? (c) Der Wert zappelt in der letzten Stelle --- was
tun Sie?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Ein Spannungsteiler halbiert die 6\,V auf 3\,V (zwei gleiche Widerstände) --- sicher
unter 3,3\,V. Die ADC-Stufe ist dann $3{,}3\,\text{V} / 4096 \approx 0{,}8\,\text{mV}$ am
Eingang, was nach dem Teiler $\times 2 \approx 1{,}6\,\text{mV}$ Batteriespannung je Zählstufe
entspricht. \textbf{(b)} Zwei 1-M$\Omega$-Widerstände bilden eine \emph{hochohmige} Quelle: Der
ADC-Kondensator lädt sich an diesem hohen Widerstand zu langsam, und man misst zu wenig (siehe
Hinweis). Abhilfe: \emph{kleinere} Widerstände (z.\,B.\ 10\,k$\Omega$ + 10\,k$\Omega$ --- niederohmiger, lädt
schnell) oder einen Puffer-Verstärker dazwischen; dabei den Kompromiss zum Ruhestrom beachten
(kleinere Widerstände ziehen mehr Dauerstrom aus der Batterie, Kapitel 55). \textbf{(c)} Das
Zappeln ist Rauschen --- \emph{mitteln}: mehrere Messungen nehmen und den Durchschnitt bilden
(oder Oversampling). Dazu eine stabile Referenz statt \texttt{VDD} verwenden. So wird aus dem
zappelnden Rohwert eine ruhige, verlässliche Batteriespannung. Die drei Hebel --- Teiler
(Bereich), niederohmig/Puffer (Abtastung), Mittelung + gute Referenz (Rauschen) --- sind das
Standardrezept jeder genauen Analogmessung.
\end{loesung}

Der ADC ist das Tor von der analogen Welt in den Chip --- und wir haben gesehen, dass es
sorgfältig gehütet sein will. Doch vor dem ADC liegt oft noch eine ganze *analoge Signalkette*:
Verstärker, Filter, Schutzbeschaltung. Ihr gilt das nächste Kapitel.
