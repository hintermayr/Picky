# 87 Vom Prototyp zur Serie

\epigraph{„Ein Gerät, das einmal funktioniert, ist ein Kunststück. Tausend, die funktionieren, sind ein Produkt.“}{--- Mammut}

Auf dem Labortisch läuft alles. Ein Exemplar, bei Zimmertemperatur, mit dem Programmiergerät am
Kabel. Der Weg von dort zu tausend Geräten, die beim Kunden jahrelang zuverlässig laufen, ist weit
--- und ein guter Teil davon ist *Firmware*-Arbeit. Dieses Kapitel zeigt, woran man beim Sprung zur
Serie denken muss.

## Was in der Serie anders ist

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm]
  \tikzstyle{ph}=[draw, rounded corners, align=center, minimum width=22mm, minimum height=9mm, fill=codeBg]
  \node[ph] (proto) {Prototyp\\1 Stück};
  \node[ph, right=8mm of proto] (klein) {Kleinserie\\Tests, Jigs};
  \node[ph, right=8mm of klein] (serie) {Serie\\1000+ Stück};
  \draw[->, pickyGray] (proto) -- (klein);
  \draw[->, pickyGray] (klein) -- (serie);
  \node[pickyGray, font=\scriptsize, align=center] at (proto.south) [below=1mm] {läuft\\einmal};
  \node[pickyGray, font=\scriptsize, align=center] at (serie.south) [below=1mm] {läuft\\immer};
\end{tikzpicture}
\caption{Der Weg zur Serie führt über die Kleinserie: Hier entstehen die Test- und Fertigungshilfen, die tausend gleiche Geräte erst möglich machen.}
\end{figure}

In der Serie treten Probleme auf, die das eine Laborgerät nie zeigt:

- **Exemplarstreuung:** Kein Bauteil ist exakt wie das andere. Der interne Oszillator weicht ab, der
  ADC-Offset streut, die Versorgungsspannung schwankt. Firmware muss mit *Toleranzen* rechnen, nicht
  mit dem einen vermessenen Exemplar.
- **Temperatur und Umwelt:** Das Gerät läuft bei $-20$\,°C im Winter und bei $+60$\,°C im
  Schaltschrank. Timing, Taktfrequenz und Sensorwerte driften mit der Temperatur.
- **Fertigung:** Jedes Gerät muss *programmiert*, *kalibriert* und *geprüft* werden --- tausendfach,
  schnell, ohne Entwickler daneben.

## Programmieren und kalibrieren am Band

Am Fließband hängt kein Entwickler mit der IDE. Stattdessen:

- **Serienprogrammierung** über ein Gang-Programmiergerät oder einen Bootloader (Kap.~70). Jedes
  Gerät bekommt dieselbe Firmware --- plus, oft, eine *individuelle* Kennung (Seriennummer,
  MAC-Adresse), die in einen reservierten Flash-/EEPROM-Bereich geschrieben wird.
- **Kalibrierung am Band:** Gegen eine bekannte Referenz misst ein Prüfplatz die individuellen
  Abweichungen jedes Geräts (ADC-Offset, Oszillator-Trimmung) und schreibt die Korrekturwerte ins
  NVM (Kap.~83). Die Firmware liest sie beim Start und rechnet sie heraus --- so wird aus streuender
  Hardware ein einheitliches Verhalten.

\begin{hinweis}[Kalibrierdaten getrennt von der Firmware]
Lege die am Band geschriebenen Kalibrier- und Seriennummern in einen \emph{eigenen} NVM-Bereich,
getrennt vom Programm. Dann kann ein Firmware-Update (Bootloader) den Programmcode überschreiben,
\emph{ohne} die mühsam am Prüfplatz ermittelten, gerätindividuellen Werte zu zerstören. Wer beides
vermischt, verliert bei jedem Update die Kalibrierung --- ein teurer Fehler in der Serie.
\end{hinweis}

## Firmware, die sich selbst prüft

Serientaugliche Firmware hilft bei der eigenen Fertigung. Ein eingebauter *Testmodus* (etwa über
eine Jumper-Brücke oder ein UART-Kommando beim Start aktiviert) lässt den Prüfplatz jeden Ausgang
schalten, jeden Eingang lesen, jeden Sensor abfragen --- so stellt das Band in Sekunden fest, ob ein
Gerät vollständig und richtig bestückt ist. Ein *Power-on-Self-Test* (POST) prüft bei jedem Start
die wichtigsten Bausteine und meldet Defekte, statt stumm Falsches zu tun.

\begin{aufgabe}[Streuung oder Fehler?]
Von 1000 gefertigten Geräten zeigen alle am Prüfplatz eine Temperaturanzeige, die um 1 bis 3\,°C zu
hoch liegt --- jedes etwas anders. Der Prototyp im Labor war exakt. Ist das ein Firmware-Bug, und wie
gehen Sie vor?
\end{aufgabe}

\begin{loesung}
Es ist \emph{kein} Firmware-Bug im klassischen Sinn, sondern \textbf{Exemplarstreuung}, die im Labor
unsichtbar blieb. Der eine Prototyp war zufällig gut getroffen (oder wurde beim Entwickeln von Hand
feinjustiert); die Serie zeigt die reale Streuung von Sensor, ADC-Referenz und interner Oszillator-
/Referenzspannung. Dass alle zu \emph{hoch} liegen, deutet zusätzlich auf einen systematischen
\emph{Offset} (etwa die Eigenerwärmung durch benachbarte Bauteile oder eine ADC-Referenz, die etwas
daneben liegt). \textbf{Vorgehen:} (1) Nicht im Code ,,pauschal 2\,° abziehen`` --- das würde die
individuelle Streuung ignorieren. (2) Stattdessen am Prüfplatz \emph{jedes} Gerät gegen eine
Referenztemperatur messen und den individuellen Korrekturwert ins NVM schreiben (Ein- oder
Zweipunktkalibrierung, Kap.~83). (3) Die Firmware liest diesen Wert beim Start und korrigiert
damit. So wird aus 1000 streuenden Geräten eines, das überall gleich und richtig anzeigt. Die Lehre:
Was im Labor exakt war, ist in der Serie nur \emph{eine Stichprobe von eins} --- erst die Kalibrierung
am Band macht Streuung beherrschbar.
\end{loesung}

Ein serienreifes Gerät ist das eine. Dass auch der nächste Entwickler --- oder Sie selbst in zwei
Jahren --- das Gerät noch versteht, ist das andere. Darum geht es zum Abschluss: um Dokumentation.
