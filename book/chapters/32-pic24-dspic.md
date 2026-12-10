# 32 Die Rechner: PIC24 und dsPIC

\epigraph{„Mit 16 Bit beginnt das Rechnen Freude zu machen.“}{--- Mammut}

Mit dem Sprung auf 16 Bit betreten wir eine neue Welt. Die PIC24-Familie rechnet mit
doppelt so breiten Zahlen, hat deutlich mehr Speicher und eine modernere, an C
orientierte Architektur. Ihre berühmte Schwester, der *dsPIC*, trägt obendrein einen
digitalen Signalprozessor in sich. Übersetzt werden beide mit Microchips XC16 --- jenem
Compiler, mit dem wir in diesem Projekt das dsPIC-Beispiel gebaut haben.

## Breiter rechnen, bequemer programmieren

Der augenfälligste Unterschied ist die Wortbreite: 16 Bit. Eine Addition zweier
16-Bit-Zahlen ist nun *ein* Befehl, wo der 8-Bit-PIC zwei brauchte. Rechnungen, die
auf den Kleinen mühsam und langsam waren, laufen hier flüssig. Dazu kommt mehr
Speicher --- Kilobyte an RAM statt Hunderte Byte --- und eine Architektur mit mehreren
Arbeitsregistern statt des einen W. Für den C-Programmierer fühlt sich das spürbar
freier an: weniger Kämpfe mit Knappheit, mehr Raum für klaren Code.

Wichtig für das Verständnis aus Kapitel 18: Auch die 16-Bit-PICs sind im Kern Harvard
(getrennte Busse), aber sie haben einen Mechanismus (*Program Space Visibility*), der
einen Ausschnitt des Flash in den Datenraum einblendet --- dadurch funktionieren
normale Zeiger auf Konstanten weitgehend wie erwartet. Die Harvard-Falle schmerzt
hier schon deutlich weniger als auf dem PIC16.

## Das „ds“: ein Signalprozessor an Bord

Das Besondere am dsPIC verbirgt sich im „ds“ --- *digital signal*. Er trägt
Rechenwerke in sich, die eine *Multiplikation samt Aufaddieren* in einem einzigen
Takt erledigen (*Multiply-Accumulate*, MAC). Das klingt speziell, ist aber der Kern
unzähliger Aufgaben: digitale Filter, Audioverarbeitung, Motorregelung --- überall dort
rechnet man Summen von Produkten, und genau die macht der dsPIC blitzschnell.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=20mm, minimum height=9mm, align=center},
  mac/.style={box, fill=pickyAccent!18, minimum width=24mm},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (a) {Wert A};
  \node[box, below=4mm of a] (b) {Wert B};
  \node[box, right=12mm of a, yshift=-7mm] (mul) {$\times$};
  \node[mac, right=10mm of mul] (acc) {Akkumulator\\{\scriptsize $+=$}};
  \draw[arr] (a) -| (mul);
  \draw[arr] (b) -| (mul);
  \draw[arr] (mul) -- (acc);
  \draw[arr] (acc.north) to[bend left=40] node[above,font=\scriptsize\itshape,text=pickyGray]{1 Takt} (acc.east);
\end{tikzpicture}
\caption{Multiply-Accumulate im dsPIC: multiplizieren und aufsummieren in einem Takt
--- das Herz jeder Signalverarbeitung.}
\end{figure}

\begin{hinweis}[Wann der dsPIC sich lohnt]
Für reine Steueraufgaben --- Beine schalten, UART, einfache Logik --- ist ein dsPIC
Verschwendung; ein PIC16/18 tut es. Der dsPIC lohnt, sobald \emph{gerechnet} wird und
zwar in Echtzeit: ein Audiofilter, eine feldorientierte Motorregelung, eine schnelle
Regelschleife. Dann ist seine MAC-Einheit nicht Luxus, sondern die Voraussetzung,
dass die Rechnung überhaupt in die verfügbare Zeit passt.
\end{hinweis}

## Code auf dem dsPIC --- und die XC16-Tücke

Für die HAL und den Anwendungscode ändert sich wenig: `TRISB`, `LATB`, `PORTB` heißen
gleich, nur sind sie 16 Bit breit, und die einzelnen Bits sprechen die
Hersteller-Header als `_TRISB0` (mit führendem Unterstrich) an. Die Picky-HAL fasst
PIC24 und dsPIC in der Gruppe `PICKY_16BIT` zusammen und schreibt die Register
entsprechend.

Beim Bauen lauert eine Tücke, die wir in diesem Projekt mühsam ausgegraben haben:

\begin{hinweis}[XC16 braucht das Linkerskript ausdrücklich]
In der hier verwendeten XC16-Installation wird das Device-Linkerskript (die
\texttt{.gld}-Datei mit dem Speicherplan des Chips) \emph{nicht} automatisch angewendet.
Fehlt es, bleiben beim Linken alle SFR-Symbole (\texttt{\_TRISB}, \texttt{\_LATB}
\dots) unaufgelöst --- das Programm übersetzt, lässt sich aber nicht zusammenbinden.
Die Lösung: das passende \texttt{.gld} mit \texttt{-T} mitgeben. Picky sucht es
inzwischen selbst. Außerdem schreibt \texttt{xc16-bin2hex <elf> -omf=elf} die
\texttt{.hex} daneben, und die FGS-Config-Pragmas kollidieren auf dem
dsPIC33FJ128MC802 mit dem Linkerskript --- man lässt sie weg. Solche Details sind der
Grund, warum eine IDE wie Picky existiert: Sie bekommt man einmal richtig, dann nie
wieder zu Gesicht.
\end{hinweis}

Das dsPIC-Beispiel dieses Projekts (`examples/blink-dspic`, ein dsPIC33FJ128MC802)
baut genau so durch --- das Disassembly zeigt `bclr.b` für das TRIS-Bit und `btg.b`
für das Umschalten des LAT-Bits, die 16-Bit-Verwandten der `BCF`/`BTG`-Befehle aus dem
letzten Kapitel. Dasselbe Blink-Denken, nur 16 Bit breit.

Mit PIC24 und dsPIC haben wir die Mittelklasse erkundet --- breiter, schneller, mit
Signalprozessor für die Rechenlast. Es bleibt die Oberklasse, die in eine ganz andere
Linie der Computergeschichte gehört und sich spürbar „normaler“ anfühlt: der PIC32 mit
seinem MIPS-Kern --- und, neu in Picky, die ARM-Cortex-Verwandten. Ihnen gehört das
nächste Kapitel.
