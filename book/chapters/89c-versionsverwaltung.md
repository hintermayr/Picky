# 89c Versionsverwaltung für Firmware

\epigraph{„Ohne Versionsverwaltung ist jede Änderung ein Sprung ohne Netz. Mit ihr ist sie ein Schritt, den man zurücknehmen kann.“}{--- Mammut}

Jede Firmware entsteht in vielen kleinen Schritten --- und nicht jeder ist richtig. Ohne ein
Gedächtnis für diese Schritte ist man verloren: Welche Änderung hat den Fehler gebracht? Wie sah
der Code aus, als das Gerät beim Kunden noch lief? Die *Versionsverwaltung* (hier: Git) gibt
Firmware ein lückenloses Gedächtnis und macht jede Änderung nachvollziehbar und umkehrbar. Dieses
Kapitel zeigt, warum sie für Firmware besonders wichtig ist --- und was man wirklich braucht.

## Warum gerade Firmware sie braucht

Firmware hat eine Eigenheit, die Versionsverwaltung doppelt wertvoll macht: Eine ausgelieferte
Version läuft *jahrelang* im Feld, in einem Gerät, das man nicht mehr in der Hand hat. Kommt nach
zwei Jahren ein Fehlerbericht, muss man *exakt* den Code wiederherstellen können, der in jenem
Gerät steckt --- Byte für Byte, mit derselben Toolchain-Version.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \tikzstyle{c}=[circle, draw, fill=codeBg, minimum size=5mm, inner sep=0pt]
  \node[c] (a) at (0,0) {};
  \node[c] (b) at (1.4,0) {};
  \node[c] (d) at (2.8,0) {};
  \node[c, fill=pickyAccent, text=white] (e) at (4.2,0) {};
  \node[c] (f) at (5.6,0) {};
  \draw[pickyGray,->] (a)--(b); \draw[pickyGray,->] (b)--(d);
  \draw[pickyGray,->] (d)--(e); \draw[pickyGray,->] (e)--(f);
  \node[pickyGray, font=\scriptsize, align=center] at (a.south) [below=1mm] {erster\\Commit};
  \node[pickyAccentD, font=\scriptsize, align=center] at (e.north) [above=1mm] {Tag:\\v1.2 (Serie)};
  \node[pickyGray, font=\scriptsize, align=center] at (f.south) [below=1mm] {weiter\\entwickeln};
\end{tikzpicture}
\caption{Jeder Commit ist ein Schritt mit Gedächtnis; ein \emph{Tag} markiert die ausgelieferte Version, die man jederzeit wieder exakt herstellt.}
\end{figure}

- **Commit:** ein Schnappschuss des ganzen Projekts mit einer Beschreibung --- *was* änderte sich
  und *warum* (Kapitel 88). Der kleinste Baustein des Gedächtnisses.
- **Tag:** ein benannter Zeiger auf einen bestimmten Commit --- `v1.2`, die Version, die in die
  Serie ging. Mit einem Tag holt man den ausgelieferten Stand jederzeit exakt zurück.
- **Branch (Zweig):** eine Entwicklungslinie neben der Hauptlinie --- um eine neue Funktion oder
  einen Fehlerbehebungs-Versuch zu entwickeln, ohne den stabilen Stand zu gefährden.

## Was man wirklich braucht --- und was nicht hineingehört

Man muss kein Git-Meister sein. Für Firmware reichen wenige Gewohnheiten weit:

1. **Kleine, häufige Commits** mit einer ehrlichen Beschreibung des *Warum*. Ein Commit pro
   abgeschlossenem Gedanken --- nicht ein Riesen-Commit am Freitag.
2. **Tags für jede Auslieferung.** Der Moment, in dem Firmware ein Gerät verlässt, muss im
   Gedächtnis markiert sein.
3. **Verzweigen für Riskantes.** Ein neuer Treiber, ein Umbau --- in einem Zweig, bis er läuft, dann
   zurück in die Hauptlinie.

\begin{hinweis}[Erzeugtes gehört nicht ins Archiv]
Nimm \emph{nur die Quelle} in die Versionsverwaltung --- deinen C-Code, die Konfiguration, die
Dokumentation, die Build-Dateien (CMake/Makefile). \emph{Nicht} hinein gehören die erzeugten
Artefakte: der Build-Ordner, die \texttt{.hex}, die \texttt{.o}, die \texttt{.pdf}. Sie entstehen
jederzeit neu aus der Quelle (dafür ist die \texttt{.gitignore} da). Ebenso wenig gehören
\emph{Geheimnisse} hinein (Schlüssel, Passwörter) --- ein einmal eingecheckter Schlüssel bleibt für
immer in der Historie. Faustregel: Was der Build erzeugt oder was geheim ist, bleibt draußen; alles,
woraus man das Gerät \emph{wiederherstellen} kann, bleibt drin.
\end{hinweis}

\begin{aufgabe}[Den ausgelieferten Stand wiederfinden]
Vor einem Jahr ging Firmware \texttt{v1.0} in Serie; seither wurde kräftig weiterentwickelt. Jetzt
meldet ein Kunde einen Fehler im ausgelieferten Gerät. Wie stellen Sie sicher, dass Sie den Fehler
im \emph{richtigen} Code suchen --- und warum wäre ,,ich erinnere mich ungefähr`` eine Katastrophe?
\end{aufgabe}

\begin{loesung}
Weil \texttt{v1.0} beim Ausliefern \emph{getaggt} wurde, holt man genau diesen Commit zurück (etwa
in einen neuen Zweig, von dem Tag ausgehend) --- und hat damit \emph{exakt} den Code, der im Gerät
des Kunden läuft, Byte für Byte, samt der damaligen Konfiguration. Nur so sucht man den Fehler im
richtigen Stand; im \emph{aktuellen} Code zu suchen wäre sinnlos, weil sich dort seit einem Jahr
alles geändert hat --- der Fehler könnte dort längst anders aussehen, verschwunden oder durch neue
überlagert sein. \textbf{Warum ,,ungefähr erinnern`` eine Katastrophe ist:} Firmware ist exakt --- ein
einziges geändertes Byte, eine andere Compiler-Version, ein anderer Optimierungsgrad kann das
Verhalten ändern. Wer den ausgelieferten Stand nur ,,ungefähr`` rekonstruiert, debuggt in Wahrheit
einen \emph{anderen} Code als den im Feld und jagt Phantome. Das Tag macht aus ,,ungefähr`` ein
,,exakt`` --- und genau dafür ist es da. (Ideal hält man auch die Toolchain-Version fest, damit der
Nachbau wirklich identisch wird --- Kapitel 54.)
\end{loesung}

Versionsverwaltung sichert, dass man jeden ausgelieferten Stand kennt. Was eine Firmware
überhaupt ausliefern *darf*, bestimmen Normen und Zulassungen --- davon handelt das letzte Kapitel
dieses Teils.
