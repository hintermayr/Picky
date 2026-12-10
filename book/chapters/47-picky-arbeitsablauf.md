\part{Programmieren mit Picky}

# 47 Der Arbeitsablauf mit Picky

\epigraph{„Ein Werkzeug ist dann gut, wenn es dir aus dem Weg geht --- und im richtigen Moment zur Stelle ist.“}{--- Mammut}

In Kapitel 7 haben wir Picky eingerichtet; durch das ganze Buch hindurch haben wir
seine HAL benutzt. Jetzt, nachdem Sie die Maschine von innen kennen, lohnt ein
eigener Teil für das Werkzeug selbst. Denn Picky ist mehr als ein Startknopf: Es ist
ein durchgängiger Arbeitsablauf vom leeren Ordner bis zur blinkenden LED --- und, wie
wir sehen werden, sogar über den Wechsel des Prozessors hinweg.

Dieser achte Teil erzählt, wie man mit Picky *täglich* arbeitet: der Kreislauf aus
Bauen, Flashen und Prüfen (dieses Kapitel), der grafische Hardware-Konfigurator wie
bei Microchips MCC (Kapitel 48), die portable HAL und der Prozessorwechsel (Kapitel 49)
und schließlich die ARM-Welt der PIC32C (Kapitel 50). Wer nur die LED blinken lassen
will, kam mit Teil II aus; wer Picky *beherrschen* will, ist hier richtig.

## Der Kreislauf: Wählen, Bauen, Flashen, Prüfen

Jede Firmware-Entwicklung mit Picky dreht sich um einen kleinen, immer gleichen
Kreislauf. Man wählt einmal das Ziel, und von da an wiederholt man vier Handgriffe,
bis das Programm das tut, was es soll:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=14mm,
  pstep/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
               fill=codeBg, minimum width=26mm, minimum height=9mm, align=center},
  pstart/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
               fill=pickyAccent!14, minimum width=30mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[pstart] (sel) {Compiler \& MCU wählen};
  \node[pstep, below=of sel] (edit) {\texttt{main.c} schreiben};
  \node[pstep, below=of edit] (build) {\textbf{Build}\\{\scriptsize .hex erzeugen}};
  \node[pstep, below=of build] (check) {\textbf{Code prüfen}\\{\scriptsize cppcheck}};
  \node[pstep, right=22mm of build] (flash) {\textbf{Flash}\\{\scriptsize auf den Chip}};
  \node[pstep, right=22mm of check] (debug) {\textbf{Debuggen}\\{\scriptsize gpsim/GDB}};
  \draw[arr] (sel) -- (edit);
  \draw[arr] (edit) -- (build);
  \draw[arr] (build) -- (check);
  \draw[arr] (build) -- (flash);
  \draw[arr] (flash) -- (debug);
  \draw[arr] (check.west) to[out=180,in=180] (edit.west);
\end{tikzpicture}
\caption{Der Picky-Kreislauf: einmal wählen, dann bauen/prüfen/flashen/debuggen im Takt.}
\end{figure}

Das Besondere ist nicht, *dass* es diese Schritte gibt --- die kennt jede
Entwicklung. Das Besondere ist, dass Picky sie an *einer* Stelle bündelt und mit der
einmal getroffenen Ziel-Entscheidung verknüpft. Sie wählen `PIC16F877A` mit SDCC ---
und von da an weiß jeder Build, jeder Flash und jede Prüfung, für welchen Chip mit
welchem Compiler sie arbeitet. Kein `-mcpu` von Hand, kein vergessenes Linkerskript.

## Schritt null: das Projekt

Alles beginnt mit *Neues Projekt anlegen*. Picky fragt nach einem Namen und erzeugt
die vertraute Struktur aus Kapitel 7: `main.c`, die HAL-Kopie unter `lib/picky-hal/`,
die Projektdateien unter `.vscode/` und die lesbare Konfiguration unter `.picky/`.

Seit den jüngsten Versionen geschieht beim *Wählen der MCU* noch mehr: Fehlt im
Projekt noch kein `main.c` oder keine HAL, legt Picky beides gleich für den gewählten
Controller mit an. So kann man auch in einem leeren Ordner einfach „Compiler & MCU
wählen“ drücken und hat sofort ein übersetzbares Gerüst --- das Anlegen eines
Projekts und das Wählen des Ziels verschmelzen zu einem Handgriff.

\begin{hinweis}[Alles sichtbar, nichts versteckt]
Picky speichert die gesamte Projekt-Konfiguration als lesbare Dateien im Projekt ---
Compiler, Ziel-MCU, Taktfrequenz, Config-Bits. Nichts liegt in einer verborgenen
Datenbank. Das hat zwei Folgen: Ihre Firmware ist \emph{reproduzierbar} (ein Kollege
mit demselben Ordner baut dieselbe \texttt{.hex}), und sie ist \emph{versionierbar}
(die Konfiguration gehört in Ihr Git-Repository wie der Quelltext selbst).
\end{hinweis}

## Bauen: von `main.c` zur `.hex`

Der *Build* ruft die in Kapitel 6 beschriebene Kette auf --- Compiler, Assembler,
Linker --- mit genau den Schaltern, die zum gewählten Ziel passen. Picky legt dabei im
Hintergrund eine VS-Code-*Task* an; Sie sehen das Ergebnis im Terminal und, bei
Fehlern, als klickbare Markierungen direkt im Quelltext.

Was Picky Ihnen abnimmt, ist das Wissen um die Eigenheiten jeder Kette:

- Für **SDCC** den richtigen Prozessor-Schalter und den PIC-Port.
- Für **XC8** das Gerätepaket (DFP) und die Config-Bit-Syntax.
- Für **XC16** das Geräte-Linkerskript (`.gld`), das sonst leicht vergessen wird ---
  Picky sucht es und übergibt es mit `-T` (siehe den Stolperstein in Kapitel 7).
- Für **XC32** das DFP, das mit `-mdfp=` benannt werden muss --- bei den PIC32C sogar
  in verschachtelter Form bis zur genauen Untervariante (Kapitel 50).

Alle Zwischenprodukte landen in einem Build-Ordner; die fertige `.hex` ist das, was
anschließend auf den Chip wandert. Merken Sie sich diesen Ordner: Beim
Prozessorwechsel wird er wichtig (Kapitel 49).

## Flashen: auf den echten Chip

*Flash* überträgt die `.hex` auf die Hardware. Picky unterstützt dafür zwei Wege:

- **`ipecmd`** --- das Kommandozeilen-Werkzeug aus MPLAB X. Es spricht die moderne
  Microchip-Hardware an: die Programmer **PICkit 4** und **PICkit 5**, die Debugger
  **ICD 3**, **ICD 4** und **ICD 5**, dazu **ICE 4**, **SNAP** und die on-board
  Varianten (PKOB). Für 16-/32-Bit-Teile ist `ipecmd` der Standardweg, und Picky
  stellt ihn für PIC24/dsPIC/PIC32/PIC32C automatisch ein.
- **`pk2cmd`** --- das klassische Werkzeug für den betagten PICkit 2, nützlich für die
  alten 8-Bit-PICs.

Welcher *Programmer* genau angeschlossen ist, sagen Sie Picky über die Einstellung
`picky.programmer`; die Liste reicht vom PICkit 4/5 über ICD 3/4/5 bis zu den
on-board Debuggern. So landet im `ipecmd`-Aufruf der richtige Werkzeug-Code, ohne dass
Sie ihn nachschlagen müssen.

\begin{hinweis}[Erst der Simulator, dann der Draht]
Für viele Übungen dieses Buches brauchen Sie \emph{keine} Hardware. Der Simulator
\texttt{gpsim} (Kapitel 10) führt die \texttt{.hex} am Rechner aus; Sie können LEDs,
Register und Stimuli beobachten. Flashen Sie erst, wenn der Simulator das Verhalten
bestätigt --- das spart Zeit und schont den Chip.
\end{hinweis}

## Prüfen: Fehler finden, bevor sie fahren

*Code prüfen* lässt `cppcheck` über den Quelltext laufen --- eine statische Analyse,
die Fehler findet, die der Compiler durchgehen lässt: nicht initialisierte Variablen,
tote Zuweisungen, verdächtige Vergleiche. Gerade in der Firmware, wo ein Fehler erst
auf dem fahrenden Gerät auffällt, ist dieser Schritt Gold wert. Teil VII hat ihm ein
ganzes Kapitel gewidmet (Kapitel 44); hier genügt: Picky macht ihn zu einem
Knopfdruck, und die Funde erscheinen als Markierungen im Editor.

## Debuggen: zusehen, was geschieht

Bleibt das Verhalten rätselhaft, hilft nur Zusehen. Picky richtet dafür die
Debug-Konfiguration ein --- im Simulator `gpsim` für die 8-Bit-Welt, über GDB für die
größeren Familien. Setzen Sie Haltepunkte, lassen Sie das Programm schrittweise
laufen, beobachten Sie Register und Variablen. Kapitel 10 zeigt die Technik im
Detail; der Punkt hier ist, dass auch das Debuggen Teil desselben Kreislaufs ist und
nicht ein Ausbruch in ein fremdes Werkzeug.

\begin{werkstatt}[Den Kreislauf einmal ganz durchlaufen]
Nehmen Sie das Blink-Projekt aus dem Prolog und gehen Sie bewusst jeden Schritt des
Kreislaufs ab:

\begin{enumerate}
  \item \emph{Compiler \& MCU wählen} --- etwa \texttt{PIC16F877A} mit SDCC.
  \item \emph{Build} --- erscheint eine \texttt{.hex} im Build-Ordner?
  \item \emph{Code prüfen} --- meldet \texttt{cppcheck} etwas? (Beim sauberen Blink: nichts.)
  \item \emph{Debuggen} im Simulator --- sehen Sie das Bit an \texttt{PORTB} kippen?
\end{enumerate}

Erst wenn der Simulator das Blinken zeigt, lohnt der fünfte Schritt: \emph{Flash} auf
echte Hardware, falls vorhanden.
\end{werkstatt}

Der Kreislauf sitzt. Doch bisher haben wir die Hardware von Hand in `main.c`
eingestellt --- Taktquelle, Peripherie, Beine. Im nächsten Kapitel übergeben wir diese
Fleißarbeit an den *Hardware-Konfigurator*, der sie grafisch erledigt und daraus Code
erzeugt --- so, wie man es von Microchips MCC kennt.
