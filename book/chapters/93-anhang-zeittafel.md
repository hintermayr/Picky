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
