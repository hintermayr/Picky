# 88 Dokumentation, die man liest

\epigraph{„Code sagt, \emph{was} geschieht. Nur die Dokumentation sagt, \emph{warum}.“}{--- Mammut}

Firmware lebt lange --- oft länger als die Erinnerung an ihre Entstehung. Das Gerät läuft zehn
Jahre im Feld, und irgendwann soll jemand eine Kleinigkeit ändern. Ob das eine Stunde oder eine Woche
dauert, entscheidet sich nicht am Code, sondern an der Dokumentation. Dieses Kapitel sagt, was man
dokumentiert, was nicht, und wie man es nah am Code hält.

## Die drei Ebenen: Warum, Was, Wie

Dokumentation hat drei Ebenen, und nur zwei davon gehören in Prosa:

- **Das *Warum*** --- warum diese Lösung, dieser Grenzwert, dieser Umweg? Das steht *nirgends* im
  Code und ist das Wertvollste, was Sie hinterlassen können. ,,Warum 7\,ms Entprellzeit und nicht
  10?`` --- weil die Taster des Lieferanten X maximal 6\,ms prellen, gemessen am 12.\,März.
- **Das *Was*** --- was tut dieses Modul, welche Schnittstelle bietet es, welche Annahmen macht es?
  Gehört an den Anfang jeder Datei und jeder öffentlichen Funktion.
- **Das *Wie*** --- die Einzelschritte. Das sagt der Code selbst am besten. *Hier* ist Prosa
  überflüssig und sogar schädlich.

\begin{hinweis}[Kommentiere das Warum, nicht das Was]
Der Kommentar \texttt{i++; /* i um eins erhöhen */} ist wertlos --- er wiederholt, was jeder liest.
Wertvoll ist \texttt{/* +1, weil der Sensor ab Kanal 1 zählt, nicht ab 0 */}. Faustregel: Wenn der
Kommentar nur den Code übersetzt, lösche ihn und mach den Code klarer (bessere Namen, kleinere
Funktionen). Wenn er einen Grund, eine Quelle oder eine Gefahr nennt, die der Code nicht zeigt, ist
er Gold. Ein veralteter Kommentar ist schlimmer als keiner --- er lügt. Darum: wenige, aber wahre.
\end{hinweis}

## Was ein Firmware-Projekt mindestens dokumentiert

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=4mm]
  \tikzstyle{doc}=[draw, rounded corners, align=center, minimum width=30mm, minimum height=8mm, fill=codeBg]
  \node[doc] (readme) {README --- bauen \& flashen};
  \node[doc, below=of readme] (pinmap) {Pin-Belegung (aus Schaltplan)};
  \node[doc, below=of pinmap] (regs) {Konfiguration \& Config-Bits};
  \node[doc, below=of regs] (proto) {Protokolle \& Datenformate};
  \node[doc, below=of proto] (changelog) {Changelog --- was sich wann änderte};
  \draw[pickyGray,->] (readme)--(pinmap); \draw[pickyGray,->](pinmap)--(regs);
  \draw[pickyGray,->] (regs)--(proto); \draw[pickyGray,->](proto)--(changelog);
\end{tikzpicture}
\caption{Das dokumentarische Minimum eines Firmware-Projekts --- fünf Dinge, die den nächsten Entwickler Tage sparen.}
\end{figure}

Fünf Dinge reichen weit, und keines davon ist aufwendig:

1. **README:** Wie baut und flasht man das Projekt? Welche Toolchain, welche Version, welcher
   Befehl? Ein Außenstehender muss das Gerät *ohne Nachfrage* zum Laufen bringen können.
2. **Pin-Belegung:** Welcher Pin tut was --- die Brücke zum Schaltplan (Kap.~86). Picky erzeugt sie
   als `picky_board.h` gleich mit.
3. **Konfiguration und Config-Bits:** Taktquelle, Watchdog, Brownout --- die Weichen, die ganz am
   Anfang gestellt werden und alles Weitere prägen.
4. **Protokolle und Datenformate:** Wie sprechen Gerät und Außenwelt (UART-Rahmen, Registerkarten,
   NVM-Belegung)? Ohne das ist jede Schnittstelle ein Rätsel.
5. **Changelog:** Was änderte sich in welcher Version und *warum*? Das ist das Gedächtnis des
   Projekts über die Jahre.

## Dokumentation nah am Code halten

Dokumentation, die in einem vergessenen Ordner liegt, veraltet. Dokumentation *im Repository*, neben
dem Code, altert mit ihm --- und wird im selben Commit mitgeändert. Darum: README und Doku als
Textdateien (Markdown) ins Versionsverwaltungssystem, Diagramme als Quelltext (etwa dasselbe
TikZ/Graphviz, das dieses Buch nutzt), damit auch sie versionierbar bleiben. *Dieses Buch selbst*
ist so entstanden --- aus Textdateien, versioniert, aus Quelltext gebaut.

\begin{aufgabe}[Guter und schlechter Kommentar]
Beurteilen Sie die beiden Kommentare. Welcher ist nützlich, welcher überflüssig oder gefährlich ---
und wie würden Sie es besser machen?
\begin{verbatim}
/* (a) */  delay_ms(50);   /* 50 Millisekunden warten */
/* (b) */  delay_ms(50);   /* Relais braucht >=40ms zum
                              Anziehen (Datenblatt S.12) */
\end{verbatim}
\end{aufgabe}

\begin{loesung}
\textbf{(a) ist überflüssig.} Der Kommentar wiederholt wörtlich, was der Code schon sagt
(\texttt{delay\_ms(50)} wartet 50\,ms) --- er trägt nichts bei und muss bei jeder Änderung des Werts
mitgepflegt werden, sonst lügt er. Besser: ersatzlos streichen. \textbf{(b) ist Gold.} Er nennt das
\emph{Warum}, das im Code unsichtbar ist: die 50 stehen da, weil das Relais laut Datenblatt
mindestens 40\,ms zum Anziehen braucht (mit etwas Reserve). Das rettet den nächsten Entwickler davor,
den Wert ,,zur Beschleunigung`` auf 10\,ms zu senken und sich über sporadisch nicht schaltende
Relais zu wundern. \textbf{Noch besser} macht man es, indem der \emph{Grund} auch im Code sichtbar
wird: eine benannte Konstante wie \texttt{RELAIS\_ANZUG\_MS} statt der nackten 50, mit dem
Datenblatt-Kommentar an \emph{ihrer} Definition. Dann steht die Begründung an genau einer Stelle,
und jeder Aufruf spricht für sich. Die Lehre des ganzen Buches in einem Kommentar: \emph{Was} sagt
der Code, \emph{Warum} sagst nur du.
\end{loesung}

Damit schließt sich der Kreis. Von den Wurzeln der Sprache C über jedes Register, jede
Schnittstelle, jede Familie bis zum fertigen, dokumentierten Produkt haben wir den ganzen Weg
genommen. Was bleibt, ist das Üben --- und dafür warten im Anhang die Aufgaben.
