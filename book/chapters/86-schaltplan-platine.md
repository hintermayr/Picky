\part{Vom Baustein zum Produkt}

# 86 Schaltplan und Platine lesen

\epigraph{„Der Schaltplan ist die Landkarte. Wer ihn nicht lesen kann, verirrt sich schon im Vorgarten.“}{--- Mammut}

Firmware lebt nicht im luftleeren Raum. Sie steuert einen echten Chip auf einer echten Platine,
verdrahtet mit echten Bauteilen. Früher oder später landet vor jedem Firmware-Entwickler ein
*Schaltplan* --- und wer ihn lesen kann, findet Fehler, die im Code unsichtbar bleiben. Dieses
Kapitel macht Sie nicht zum Elektroniker, aber zum souveränen Leser.

## Was ein Schaltplan zeigt --- und was nicht

Ein Schaltplan (*schematic*) zeigt die *logischen* Verbindungen: welcher Pin mit welchem verbunden
ist, über welche Bauteile. Er sagt *nichts* über die räumliche Anordnung --- das ist Sache des
*Layouts* (der Platine). Zwei Punkte mit demselben *Netznamen* (etwa `VCC`, `SDA`, `nRESET`) sind
verbunden, auch ohne gezeichnete Linie dazwischen. Das ist die erste Lesekunst: Netznamen verfolgen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % MCU box
  \draw[rounded corners] (0,0) rectangle (3,2.4);
  \node[align=center] at (1.5,1.2) {PIC\\MCU};
  % VCC + decoupling
  \draw (1.5,2.4) -- (1.5,3) node[above]{VCC};
  \draw (2.6,2.4) -- (2.6,2.8);
  \draw (2.5,2.8) -- (2.7,2.8); \draw (2.5,2.9) -- (2.7,2.9);
  \node[right] at (2.75,2.85) {100\,nF};
  \draw (2.6,2.9) -- (2.6,3.1) node[above]{VCC};
  % Reset pullup
  \draw (0,1.8) -- (-1,1.8) node[left]{nMCLR};
  \draw (-0.5,1.8) -- (-0.5,2.6);
  \draw (-0.6,2.6) rectangle (-0.4,3.0); \node[right] at (-0.35,2.8){10\,k};
  \draw (-0.5,3.0) -- (-0.5,3.3) node[above]{VCC};
  % LED
  \draw (3,0.6) -- (4,0.6) node[right]{RB0};
  \draw (3.5,0.6) -- (3.5,0.2);
  \draw (3.4,0.2) -- (3.6,0.2) -- (3.5,0.0) -- cycle;
  \draw (3.4,0.0) -- (3.6,0.0);
  \draw (3.5,0.0) -- (3.5,-0.4) node[below]{GND};
\end{tikzpicture}
\caption{Ein Minimalschaltplan: MCU mit Abblockkondensator an VCC, Pull-up am Reset-Pin, eine LED mit Vorwiderstand an einem GPIO.}
\end{figure}

## Die immer wiederkehrenden Muster

Fast jeder Mikrocontroller-Schaltplan enthält dieselben Grundmuster. Wer sie erkennt, liest den
Rest fast von allein:

- **Abblockkondensator** (100\,nF) direkt an jedem Versorgungspin, so nah wie möglich. Er puffert
  die kurzen Stromspitzen beim Schalten. Fehlt er, wird der Chip bei schnellen Lastwechseln instabil
  --- ein Fehler, den keine Firmware beheben kann.
- **Pull-up am Reset-Pin** (`nMCLR`, oft 10\,k gegen VCC), damit der Chip nicht zufällig in Reset
  fällt. Das führende `n` (oder ein Überstrich) heißt: *aktiv bei Low*.
- **Pull-ups auf I²C-Leitungen** (SDA/SCL), weil der Bus *open-drain* ist (Kap.~58).
- **Vorwiderstand vor jeder LED**, der den Strom begrenzt.
- **Quarz mit zwei Lastkondensatoren** am Oszillator-Pin-Paar (sofern kein interner Takt genutzt wird).

\begin{hinweis}[Firmware-Fehler, der keiner ist]
Erstaunlich viele ,,Firmware-Bugs`` sind in Wahrheit Hardware: ein fehlender Abblockkondensator, ein
vergessener Pull-up, ein Pin, der im Schaltplan anders beschaltet ist als im Code angenommen. Bevor
Sie stundenlang im Code suchen, \emph{lesen Sie den Schaltplan} und messen Sie nach. Was auf der
Leitung wirklich anliegt, weiß das Oszilloskop besser als jede Annahme.
\end{hinweis}

## Von der Firmware zur Platine und zurück

Der Schaltplan ist der Vertrag zwischen Hardware und Firmware. Steht dort, dass die LED an `RB0`
hängt und *gegen GND* geschaltet ist, muss die Firmware `RB0` auf *High* setzen, um sie
einzuschalten. Hängt sie gegen VCC (Low-side), ist es umgekehrt. Genau solche Details klärt *nur*
der Schaltplan --- der Code allein verrät die Polarität nicht.

\begin{aufgabe}[Polarität aus dem Schaltplan]
Eine LED ist mit der Anode an VCC und mit der Kathode über einen Vorwiderstand an den Pin `RC2`
geschaltet. Welchen Pegel muss die Firmware auf `RC2` ausgeben, um die LED leuchten zu lassen ---
und warum?
\end{aufgabe}

\begin{loesung}
\textbf{Low.} Die LED leuchtet, wenn Strom von der Anode (VCC) zur Kathode fließt. Der Strom muss
also vom Pin \emph{aufgenommen} werden (der Pin zieht nach GND, \emph{low-side} geschaltet). Das
geschieht, wenn `RC2` auf \emph{Low} liegt: Dann besteht die Spannungsdifferenz VCC\,→\,Pin, Strom
fließt durch LED und Widerstand in den Pin. Setzt die Firmware `RC2` auf \emph{High} (nahe VCC),
ist die Differenz nahe null --- kein Strom, die LED bleibt dunkel. Das ist genau umgekehrt zur
,,LED gegen GND``-Schaltung aus dem Diagramm oben. Merke: Die Polarität steckt in der Hardware, und
nur der Schaltplan verrät sie. Wer sie rät, baut eine Firmware, die ,,invertiert`` arbeitet --- und
sucht den Fehler an der falschen Stelle.
\end{loesung}

Wer den Schaltplan lesen kann, hat die Brücke zwischen Code und Kupfer geschlagen. Als Nächstes
geht es darum, wie aus einem funktionierenden Prototyp ein serienreifes Produkt wird.
