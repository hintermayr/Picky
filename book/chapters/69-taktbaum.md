# 69 Der Taktbaum: Oszillatoren, PLL und Teiler

\epigraph{„Alles im Chip tanzt nach einem Takt. Stimmt der Takt nicht, stolpert das ganze Werk.“}{--- Mammut}

Jeder Befehl, jede Übertragung, jede Verzögerung dieses Buches hing an einer stillen
Voraussetzung: dem *Takt*. Er ist der Herzschlag des Chips --- die Frequenz, in der die CPU
Befehle abarbeitet und die Peripherie zählt. Kapitel 20 hat ihn gestreift; hier öffnen wir
den ganzen *Taktbaum*: woher der Takt kommt, wie eine PLL ihn vervielfacht und wie Teiler
ihn an die einzelnen Werke verteilen. Denn ein falsch eingestellter Taktbaum ist das
häufigste Rätsel bei der Inbetriebnahme --- und mit Verständnis in Minuten gelöst.

## Woher der Takt kommt: die Quellen

Am Anfang steht eine *Taktquelle*, die eine Grundfrequenz erzeugt. PICs bieten meist mehrere:

- **Interner Oszillator** --- ein im Chip eingebauter Schwinger, oft 8\,MHz oder einstellbar.
  Bequem (kein externes Bauteil), aber ungenau (einige Prozent Toleranz, temperaturabhängig).
- **Externer Quarz** --- ein Schwingquarz an zwei Pins, sehr genau (wenige ppm). Nötig, wenn
  es auf exakte Zeit ankommt (präzise Baudraten, Uhren, Kapitel 56).
- **Externes Taktsignal** --- ein fertiger Takt von außen, etwa von einem anderen Chip.

\begin{hinweis}[Das Fuse, das den Chip ,,tot`` macht]
Welche Quelle gilt, bestimmt ein \emph{Config-Bit} (Fuse, Kapitel 28). Steht es auf
,,externer Quarz``, aber es ist keiner angeschlossen, \emph{startet der Chip nicht} --- er
wartet ewig auf einen Takt, der nie kommt. Umgekehrt läuft er mit dem internen Oszillator
plötzlich mit anderer Frequenz, und alle Zeiten stimmen nicht. Das falsch gesetzte
Takt-Fuse ist \emph{der} Klassiker des ,,frisch geflasht und tot``. Darum prüft man es im
Konfigurator (Kapitel 48) immer zuerst.
\end{hinweis}

## Die PLL: aus wenig viel machen

Ein Quarz schwingt oft nur mit einigen Megahertz --- die CPU aber soll mit 40, 80 oder gar
200\,MHz laufen. Die Brücke schlägt die *PLL* (*Phase-Locked Loop*), ein Regelkreis, der eine
Eingangsfrequenz *vervielfacht*. Vereinfacht: Sie nimmt den Quarztakt, multipliziert ihn mit
einem einstellbaren Faktor und liefert einen stabilen, hohen Systemtakt. So wird aus einem
genauen 8-MHz-Quarz ein genauer 80-MHz-Systemtakt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=9mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=9mm, align=center},
  src/.style={draw=pickyAccentD, line width=1pt, rounded corners=2pt, fill=pickyAccent!14,
            minimum width=20mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[src] (q) {Quarz\\{\scriptsize 8 MHz}};
  \node[b, right=of q] (pll) {PLL\\{\scriptsize $\times 10$}};
  \node[b, right=of pll] (sys) {Systemtakt\\{\scriptsize 80 MHz}};
  \node[b, below=10mm of sys] (cpu) {CPU};
  \node[b, left=10mm of cpu] (per) {Peripherie\\{\scriptsize /2, /4 ...}};
  \draw[arr] (q)--(pll); \draw[arr] (pll)--(sys);
  \draw[arr] (sys)--(cpu);
  \draw[arr] (sys.south) to[out=-120,in=0] (per.east);
\end{tikzpicture}
\caption{Der Taktbaum: Quelle $\to$ PLL (vervielfacht) $\to$ Systemtakt, von dort über Teiler an CPU und Peripherie.}
\end{figure}

## Teiler: jedem sein Tempo

Nicht alles im Chip will mit dem vollen Systemtakt laufen. Ein langsamer Sensor-Bus, ein
Timer für Sekunden, ein stromsparender Zweig --- sie brauchen weniger. Dafür sitzen hinter dem
Systemtakt *Teiler* (*prescaler* / *postscaler*), die die Frequenz für einzelne Werke
herunterbrechen: die CPU vielleicht auf voller Frequenz, der Peripheriebus auf der Hälfte,
ein Timer auf einem Bruchteil. So entsteht ein *Baum*: eine Wurzel (die Quelle), ein Stamm
(PLL und Systemtakt) und Äste (die geteilten Takte zu den Modulen).

Auf den Cortex-M-PIC32C (Kapitel 50) ist dieser Baum besonders ausgeprägt: Der *GCLK* verteilt
mehrere Generatoren an die Peripherien, und jedes Modul bekommt seinen Takt gezielt
zugewiesen --- weshalb dort ,,Takt freischalten`` ein eigener, leicht vergessener Schritt ist.

\begin{hinweis}[Warum \texttt{F\_CPU} stimmen muss]
Die ganze HAL rechnet mit \texttt{F\_CPU} --- der Frequenz, mit der die CPU wirklich läuft.
\texttt{hal\_delay\_ms} zählt Takte, \texttt{hal\_uart\_init} teilt \texttt{F\_CPU} für die
Baudrate. Stimmt der im Code angenommene \texttt{F\_CPU}-Wert nicht mit dem \emph{echten}
Taktbaum überein, ist \emph{alles} verschoben: Verzögerungen dauern falsch lang, die UART
sendet mit falscher Baudrate (und gibt Kauderwelsch aus). Darum ist die erste Frage bei
,,die Zeiten stimmen nicht`` immer: Läuft der Chip wirklich mit der Frequenz, die mein
\texttt{F\_CPU} behauptet? Ein Blick auf Quelle, PLL-Faktor und Teiler gibt die Antwort.
\end{hinweis}

## Takt und Strom: schneller ist nicht immer besser

Der Taktbaum ist auch ein Stromhebel (Kapitel 55): Die dynamische Leistung steigt grob
*linear* mit der Frequenz. Ein Chip, der mit 8\,MHz statt 80\,MHz läuft, verbraucht rund ein
Zehntel --- aber rechnet auch zehnmal langsamer. Viele PICs erlauben, den Takt *zur Laufzeit*
umzustellen: schnell, wenn gerechnet wird, langsam, wenn gewartet wird. Der Taktbaum ist
damit nicht nur Fundament, sondern Werkzeug: Wer ihn beherrscht, stimmt Tempo und Verbrauch
genau auf die Aufgabe ab.

\begin{aufgabe}[Einen Taktbaum auslegen]
Sie haben einen 12-MHz-Quarz und brauchen: einen 48-MHz-Systemtakt für die CPU, einen
24-MHz-Peripheriebus und einen Timer, der genau alle 1\,ms tickt. Welchen PLL-Faktor und
welche Teiler wählen Sie, und wie stellen Sie den Timer auf 1\,ms? Was prüfen Sie zuerst,
wenn danach die UART-Ausgabe doppelt so schnell wie erwartet erscheint?
\end{aufgabe}

\begin{loesung}
\textbf{PLL:} $12\,\text{MHz} \times 4 = 48\,\text{MHz}$ Systemtakt --- Faktor \textbf{4}.
\textbf{Peripheriebus:} $48/2 = 24\,\text{MHz}$ --- Teiler \textbf{2}. \textbf{Timer 1\,ms:}
Der Timer zählt (sagen wir) mit dem Peripherietakt 24\,MHz; in 1\,ms sind das 24\,000
Schritte. Mit einem Vorteiler von z.\,B.\ 8 sind es 3000 Schritte --- man lädt den Timer so,
dass er nach 3000 (bzw.\ 24\,000 ohne Vorteiler) überläuft. \textbf{Fehlersuche:} Erscheint
die UART doppelt so schnell, läuft der \emph{tatsächliche} Takt doppelt so hoch wie im Code
angenommen --- fast immer stimmt \texttt{F\_CPU} nicht mit dem Taktbaum überein: Vermutlich
ist der PLL-Faktor oder ein Teiler anders gesetzt, als \texttt{F\_CPU} annimmt (etwa
\texttt{F\_CPU} auf 24\,MHz gesetzt, aber der Bus läuft mit 48). Man prüft die Kette
Quelle$\to$PLL$\to$Teiler gegen den \texttt{F\_CPU}-Wert. Die Lehre: ,,Faktor zwei``-Fehler
bei Zeit und Baudrate riechen immer nach einem verrutschten Teiler im Taktbaum.
\end{loesung}

Mit dem Taktbaum haben wir das Fundament gelegt, auf dem alles schwingt. Doch ein Fundament kann
bröckeln: Ein Quarz, der beim Start nicht anschwingt, oder einer, der mitten im Betrieb ausfällt,
bringt die ganze Maschine zum Stillstand --- lautlos und im schlimmsten Moment. Wie ein Chip sich
gegen einen zögerlichen oder sterbenden Takt wappnet, zeigt das nächste Kapitel.
