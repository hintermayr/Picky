# 89lb Das Map-File lesen: Speicher sichtbar machen

\epigraph{„Ein Programm, das ,gerade noch passt`, passt gerade noch nicht. Das Map-File sagt dir, wie knapp es wirklich ist.“}{--- Mammut}

Nach jedem Build liegt neben der Firmware ein Dokument, das die meisten nie öffnen: das *Map-File*
(die Speicherlandkarte), die der Linker erzeugt (Kapitel 54). Es sagt genau, *was wohin* im Chip
gelegt wurde und *wie viel* Flash und RAM belegt sind. Auf kleinen Mikrocontrollern, wo jedes Byte
zählt, ist es das wichtigste Dokument nach dem Fehler ,,passt nicht mehr``. Dieses Kapitel zeigt,
was darin steht und wie man es nutzt.

## Was das Map-File verrät

Der Linker legt den Code und die Daten in die *Sektionen* des Chips (Kapitel 18, 54): Programmcode
und Konstanten in den Flash, veränderliche Daten ins RAM. Das Map-File listet jede Sektion mit
Startadresse und Größe --- und ganz am Ende eine *Zusammenfassung*, wie viel von jedem Speicher
verbraucht ist:

```
Program Memory (Flash):   6144 / 8192 bytes  (75,0 %)
Data Memory (RAM):         412 /  512 bytes  (80,5 %)
```

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % RAM bar
  \node[anchor=east] at (0,1.0) {RAM};
  \draw (0.2,0.8) rectangle (6.2,1.2);
  \fill[pickyAccent] (0.2,0.8) rectangle (5.03,1.2);   % 80%
  \node[anchor=west, font=\scriptsize] at (6.4,1.0) {belegt};
  % between globals and stack
  \draw[pickyGray,|-|] (0.2,0.55) -- node[below, font=\scriptsize]{globale Variablen} (3.5,0.55);
  \draw[pickyGray,|-|] (3.5,0.55) -- node[below, font=\scriptsize]{Stack wächst $\leftarrow$} (5.03,0.55);
  \draw[pickyGray,|-|] (5.03,0.55) -- node[below, font=\scriptsize]{frei} (6.2,0.55);
\end{tikzpicture}
\caption{Das RAM eines kleinen PIC: feste globale Variablen unten, der Stapel wächst ihnen entgegen, dazwischen schrumpft der freie Platz. Das Map-File zeigt die Grenzen.}
\end{figure}

Die Flash-Zahl ist leicht zu deuten: Passt der Code hinein? Die RAM-Zahl ist tückischer --- denn sie
zeigt nur die *festen* (globalen und statischen) Variablen. Der *Stack* kommt *noch dazu* und steht
nicht fest im Map-File.

## Die Stapel-Falle

Das RAM teilen sich zwei Nutzer: die *festen* Daten (globale und `static`-Variablen, vom Map-File
genau beziffert) und der *Stack* (Rücksprungadressen, Funktionsargumente, lokale Variablen), der zur
Laufzeit *wächst und schrumpft*. Zeigt das Map-File 80\,\% RAM-Belegung durch feste Daten, bleiben
nur 20\,\% für den Stack --- und wenn der bei einer tiefen Funktionsverschachtelung oder einem großen
lokalen Puffer darüber hinauswächst, überschreibt er die festen Variablen. Das ist der
*Stapelüberlauf* (Kapitel 72): ein Absturz, der *nicht* im Map-File steht, weil er erst zur Laufzeit
entsteht.

\begin{hinweis}[Große Puffer gehören nicht auf den Stack]
Die häufigste Stapel-Falle ist ein großer lokaler Puffer: \texttt{void f(void) \{ char buf[256];
\ldots \}} legt 256 Byte \emph{auf den Stack} --- auf einem Chip mit 512 Byte RAM die halbe Welt, und
nur, solange \texttt{f} läuft. Ruft \texttt{f} noch etwas auf, reicht es womöglich nicht. Abhilfe:
große Puffer \texttt{static} machen (dann stehen sie fest im RAM und tauchen im Map-File auf, wo man
sie \emph{sieht}) oder ganz vermeiden. Faustregel: Was groß ist, gehört ins \emph{sichtbare} feste
RAM, nicht in den \emph{unsichtbaren} Stack. Das Map-File kann nur warnen, was es sieht --- also
sorge dafür, dass es das Große sieht.
\end{hinweis}

## Das Map-File im Alltag nutzen

Zwei Gewohnheiten zahlen sich aus. Erstens: Nach jedem Build den Blick auf die Belegungszahlen ---
steigt der RAM-Verbrauch plötzlich stark, hat man unbemerkt etwas Großes angelegt. Zweitens: Wenn
,,es nicht mehr passt``, zeigt das Map-File, *welche* Sektion übergelaufen ist und welche Symbole am
meisten Platz fressen --- so sucht man gezielt, statt zu raten (eine riesige Konstantentabelle? ein
vergessenes großes Array?). Das Map-File verwandelt ein diffuses ,,zu groß`` in eine konkrete Liste.

\begin{aufgabe}[Es passt nicht mehr --- was tun?]
Nach einer kleinen Änderung meldet der Linker, das RAM reiche nicht mehr. Das Map-File zeigt: Die
festen Daten belegen jetzt 95\,\% des RAM, vorher waren es 70\,\%. Wie finden Sie die Ursache, und
welche \emph{zwei} grundsätzlichen Wege gibt es, den Verbrauch zu senken?
\end{aufgabe}

\begin{loesung}
\textbf{Ursache finden:} Der Sprung von 70 auf 95\,\% zeigt, dass die Änderung etwas Großes ins feste
RAM gelegt hat. Im Map-File sucht man die \emph{Liste der Symbole} der RAM-Sektion und sortiert
gedanklich nach Größe --- fast immer sticht ein neuer, großer Posten heraus: ein großes Array, ein
Puffer, eine versehentlich \emph{nicht} als \texttt{const} deklarierte Tabelle (die dadurch im RAM
statt im Flash landet). Das Map-File benennt den Schuldigen konkret, statt dass man raten muss.
\textbf{Zwei Wege, den Verbrauch zu senken:} \textbf{(1) In den Flash verschieben, was konstant ist.}
Eine Nachschlagetabelle oder ein Text, der sich nie ändert, gehört mit \texttt{const} in den Flash,
nicht ins RAM (Kapitel 89i, 18) --- das ist oft die größte und billigste Ersparnis, wenn eine Tabelle
versehentlich im RAM lag. \textbf{(2) Die Datenmenge selbst verkleinern:} schmalere Typen
(\texttt{uint8\_t} statt \texttt{int}, wo es reicht, Kapitel 11), kleinere Puffer, oder Daten, die
nicht gleichzeitig gebraucht werden, denselben Speicher teilen lassen (etwa über eine
\texttt{union}). \textbf{Die Lehre:} Das Map-File macht aus ,,RAM voll`` eine konkrete Diagnose ---
\emph{welches} Symbol, \emph{wie groß}. Erst damit optimiert man gezielt den größten Brocken, statt
überall ein bisschen zu sparen. Und oft ist die Lösung kein Sparen, sondern ein vergessenes
\texttt{const}, das die Daten in den reichlich vorhandenen Flash verschiebt.
\end{loesung}

Datenblatt, Debugger und Map-File geben das Bild des *einen* Geräts im eigenen Aufbau. Sobald zwei
Geräte miteinander reden, kommt eine neue Frage hinzu, die kein Map-File beantwortet: Wie packt man
Daten so, dass die Gegenseite sie richtig versteht? Davon handelt das nächste Kapitel.
