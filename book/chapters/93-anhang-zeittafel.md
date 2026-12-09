# Anhang D: Eine kleine Zeittafel von C

Kapitel 2 erzählte die Geschichte von C als Erzählung. Hier steht sie als Tafel --- zum
Nachschlagen und Staunen, wie alt und wie lebendig diese Sprache zugleich ist. Die
Jahreszahlen folgen der allgemein anerkannten Entstehungsgeschichte.

\begin{center}\small
\begin{tabular}{@{}llp{8.2cm}@{}}
\hline
\textbf{Jahr} & \textbf{Meilenstein} & \textbf{Bedeutung} \\
\hline
1967 & BCPL & Martin Richards entwirft eine schlanke Systemsprache --- der Urahn. \\
1969 & B & Ken Thompson vereinfacht BCPL für die frühen Unix-Rechner. \\
1972 & \textbf{C entsteht} & Dennis Ritchie erweitert B um Typen und baut C, um Unix in einer Hochsprache zu schreiben. \\
1978 & \textbf{K\&R} & Kernighan und Ritchie veröffentlichen „The C Programming Language“ --- jahrelang \emph{der} Standard. \\
1989 & ANSI C (C89) & Das amerikanische Normungsgremium standardisiert C erstmals offiziell. \\
1990 & ISO C90 & Die internationale Norm übernimmt C89 praktisch unverändert. \\
1999 & \textbf{C99} & Neue Typen (\texttt{stdint.h}, \texttt{bool}), Zeilenkommentare \texttt{//}, Deklarationen mittendrin --- vieles, das dieses Buch nutzt. \\
2011 & C11 & Nebenläufigkeit, \texttt{\_Static\_assert}, anonyme Strukturen. \\
2018 & C17 & Pflege-Ausgabe: Fehler korrigiert, nichts Neues. \\
2024 & C23 & Jüngste Auffrischung --- C bleibt in Bewegung, mehr als ein halbes Jahrhundert nach seiner Geburt. \\
\hline
\end{tabular}
\end{center}

## Die PIC-Seite --- Hardware parallel zur Sprache

Während C reifte, entwickelte sich die PIC-Familie. Die folgende Tafel stellt die wichtigsten
Stationen daneben; einige Jahreszahlen sind Näherungen für die breite Markteinführung (Kapitel 5).

\begin{center}\small
\begin{tabular}{@{}llp{8.0cm}@{}}
\hline
\textbf{Jahr} & \textbf{Station} & \textbf{Bedeutung} \\
\hline
1976 & PIC-Ursprung & Bei General Instrument entsteht der erste PIC-Kern als schlichter
Peripherie-Controller (\emph{Peripheral Interface Controller}). \\
1989 & Microchip & Microchip Technology wird eigenständig und macht den PIC zum Produkt. \\
um 1993 & EEPROM an Bord & Der PIC16C84 bringt seriell programmierbaren Speicher --- man kann den
Chip ohne UV-Löschung immer wieder neu beschreiben. \\
um 1998 & Flash-Durchbruch & Der PIC16F84 mit Flash wird zum Liebling einer ganzen
Bastler-Generation. \\
2000er & PIC18 & Die 8-Bit-Welt wird größer und C-freundlicher (mehr Speicher, besserer
Befehlssatz). \\
um 2004 & dsPIC & 16-Bit-\emph{Digital Signal Controller} --- PIC trifft Signalverarbeitung. \\
um 2007 & PIC24 \& PIC32 & 16-Bit (PIC24) und 32-Bit auf MIPS-Basis (PIC32) --- deutlich mehr
Rechenkraft. \\
ab ca.\ 2017 & PIC32C (ARM) & Nach der Atmel-Übernahme kommen PIC32-Varianten mit ARM-Cortex-M-Kern
hinzu. \\
\hline
\end{tabular}
\end{center}

Nebeneinander gelesen zeigen die beiden Tafeln dasselbe Wunder aus zwei Richtungen: Eine 1972
geborene Sprache programmiert heute Chips, deren jüngste Kerne ein halbes Jahrhundert später
entstanden --- und dieselben Grundgriffe aus den frühen Kapiteln tragen vom winzigen PIC10 bis zum
32-Bit-ARM.

\begin{hinweis}[Warum das für die PIC-Welt zählt]
Die eingebettete Welt ist konservativ: Viele PIC-Compiler ruhen auf C89/C90, einige
bieten C99 oder mehr. Die Werkzeuge dieses Buches --- SDCC und die XC-Reihe --- verstehen
die C99-Annehmlichkeiten, auf die wir uns verlassen haben (feste Breiten aus
\texttt{stdint.h}, \texttt{for (uint8\_t i = 0; \ldots)}). Wer für sehr alte Chips oder
exotische Compiler schreibt, prüft aber, welchen Standard sie unterstützen --- denn die
Sprache mag fünfzig Jahre alt sein, doch nicht jeder Compiler kennt ihre jüngsten
Kapitel. Dass ein 1972 geborenes C heute einen 2024 verkauften ARM-Cortex-PIC32
programmiert, ist eine der bemerkenswertesten Kontinuitäten der ganzen Technikgeschichte.
\end{hinweis}
