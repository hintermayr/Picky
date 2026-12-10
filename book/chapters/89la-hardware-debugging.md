# 89la Auf echter Hardware debuggen: ICD und PICkit

\epigraph{„Der Simulator ist ein ehrliches Modell. Die Hardware ist die Wahrheit. Zwischen beiden liegt die interessanteste Lücke.“}{--- Mammut}

Der Simulator (Kapitel 50a) ist das Labor vor der Hardware: schnell, geduldig, jederzeit
anhaltbar. Doch er bleibt ein *Modell* --- er kennt nur, was einprogrammiert wurde. Der echte Chip
auf der echten Platine hängt an echten Sensoren, echtem Rauschen, echtem Timing. Irgendwann muss
man dort debuggen, wo es wirklich geschieht. Dieses Kapitel zeigt, womit --- und wo die Grenze
zwischen Simulator und Hardware verläuft.

## Der In-Circuit-Debugger: ein Fenster in den laufenden Chip

Ein *In-Circuit-Debugger* (ICD) ist ein kleines Gerät zwischen PC und Zielchip --- bei Microchip die
*PICkit*- und *MPLAB-ICD*-Reihe. Es nutzt wenige Beine des PIC (die Programmier-/Debug-Leitungen),
um die Firmware *im eingebauten Chip* zu steuern, als säße man direkt darin:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=10mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=22mm, minimum height=9mm, fill=codeBg]
  \node[bx] (pc) {PC\\(MPLAB/Picky)};
  \node[bx, right=12mm of pc] (icd) {PICkit /\\ICD};
  \node[bx, right=12mm of icd] (ziel) {Ziel-PIC\\auf Platine};
  \draw[<->, pickyGray] (pc) -- node[above, font=\scriptsize]{USB} (icd);
  \draw[<->, pickyAccentD] (icd) -- node[above, font=\scriptsize]{ICSP} (ziel);
\end{tikzpicture}
\caption{Der In-Circuit-Debugger sitzt zwischen PC und Zielchip und steuert über wenige ICSP-Leitungen die Firmware im eingebauten PIC.}
\end{figure}

Damit kann man dasselbe wie im Simulator --- Haltepunkte setzen, Schritt für Schritt gehen, Register
und Variablen ansehen ---, aber am *realen* Gerät, mit allen echten Eingängen. Dieselben Leitungen
(ICSP, *In-Circuit Serial Programming*) dienen auch zum *Flashen*; Debugger und Programmiergerät
sind oft dasselbe Gerät.

\begin{hinweis}[Debuggen kostet Ressourcen des Zielchips]
Anders als der Simulator ,,leiht`` sich der Hardware-Debugger einige Ressourcen des Zielchips: ein
paar Beine (die Debug-Leitungen dürfen dann nicht anderweitig belegt sein), etwas Programmspeicher
und oft eine Hardware-Haltepunkt-Einheit mit begrenzter Zahl. Darum verhält sich ein Chip \emph{im
Debug-Modus} minimal anders als im freien Lauf --- die berüchtigten Fehler, die ,,nur ohne Debugger``
oder ,,nur mit Debugger`` auftreten. Wer das weiß, sucht an der richtigen Stelle: Verschwindet ein
Fehler, sobald der Debugger dranhängt, ist oft ein Timing- oder ein belegter-Pin-Problem im Spiel.
\end{hinweis}

## Wann Simulator, wann Hardware?

Beide Werkzeuge haben ihren Platz --- und man verschwendet Zeit, wenn man das falsche nimmt:

- **Simulator** (Kapitel 50a): für *reine Logik* --- Rechnet die Funktion richtig? Stimmt der
  Zustandsautomat? Läuft die Entprellung? Alles, was nur vom Code abhängt, prüft man hier schneller
  und bequemer, ohne Hardware, mit beliebig vielen Haltepunkten und anhaltbarer Zeit.
- **Hardware-Debugger:** für alles, was die *echte Welt* braucht --- echte Sensorwerte, echtes
  Timing an schnellen Bussen, Störungen, analoges Verhalten, das Zusammenspiel mit echten
  Bausteinen. Was der Simulator nicht kennt, zeigt nur die Hardware.

\begin{werkstatt}[Die richtige Reihenfolge der Werkzeuge]
Eine bewährte Fehlersuch-Leiter, vom billigsten zum teuersten Werkzeug: \textbf{(1)} Logik im
\emph{Simulator} klären (schnell, kostenlos). \textbf{(2)} Bleibt es unklar, am \emph{Hardware-
Debugger} mit Haltepunkten ins reale Gerät schauen. \textbf{(3)} Geht es um \emph{Signale} statt um
Code --- verschliffene Flanken, Spannungseinbrüche, Bus-Timing ---, zum \emph{Oszilloskop/Logic-
Analyzer} greifen (Kapitel 89b). Jede Stufe klärt, was die vorige offenließ. Wer gleich mit dem
teuersten Werkzeug beginnt, zahlt mehr Zeit, nicht weniger.
\end{werkstatt}

\begin{aufgabe}[Simulator, Debugger oder Skop?]
Wählen Sie das passende Werkzeug und begründen Sie: (a) Eine Umrechnungsfunktion liefert für
bestimmte Eingaben falsche Werte. (b) Ein Sensor am I²C-Bus liefert nur am echten Gerät, nie
reproduzierbar, gelegentlich Mist. (c) Der Chip startet sporadisch neu, und Sie vermuten einen
Spannungseinbruch.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Simulator.} Eine Umrechnungsfunktion hängt nur vom Code und ihren Eingaben ab --- reine
Logik. Im Simulator (Kapitel 50a) füttert man die kritischen Eingaben, setzt einen Haltepunkt und
sieht Schritt für Schritt, wo das Ergebnis abweicht --- schnell, kostenlos, ohne Hardware. Debugger
oder Skop wären hier unnötiger Aufwand. \textbf{(b) Hardware-Debugger} (und ggf.\ Logic-Analyzer).
Dass es \emph{nur am echten Gerät} und \emph{nicht reproduzierbar} auftritt, schließt den Simulator
aus --- er kennt den echten Sensor, das echte Bus-Timing und das echte Rauschen nicht. Am
Hardware-Debugger beobachtet man die realen Werte; zeigt sich, dass es ums Bus-\emph{Timing} oder
fehlende ACKs geht, ergänzt der Logic-Analyzer mit dem dekodierten I²C-Verkehr (Kapitel 89b, 58).
\textbf{(c) Oszilloskop.} Ein sporadischer Neustart durch vermuteten Spannungseinbruch ist ein
\emph{analoges} Problem: Nur das Skop zeigt den Spannungsverlauf über die Zeit und fängt mit einem
Trigger ,,wenn $U$ unter die Schwelle fällt`` den seltenen Einbruch ein (Kapitel 89b, 82). Ein
Debugger säße hier auf dem falschen Dampfer, weil das Problem \emph{vor} der Software entsteht ---
und der Debugger den Einbruch womöglich sogar verdeckt (siehe Hinweis oben). \textbf{Die Lehre:}
Reine Logik → Simulator; reales Verhalten/Werte → Hardware-Debugger; Signale/Spannungen → Skop.
Die Natur des Fehlers wählt das Werkzeug, nicht die Gewohnheit.
\end{loesung}

Der Debugger zeigt, *was* die Firmware zur Laufzeit tut. Was der Build überhaupt *erzeugt* hat ---
wie viel Flash und RAM belegt sind, wie viel Stapel noch frei ist ---, steht in einem Dokument, das
viele nie öffnen: dem Map-File. Davon handelt das nächste Kapitel.
