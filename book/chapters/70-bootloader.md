# 70 Bootloader und Firmware-Update

\epigraph{„Ein Gerät, das sich selbst erneuern kann, altert nicht --- es lernt.“}{--- Mammut}

Bisher kam neue Firmware über einen Programmer auf den Chip (Kapitel 47). Im Feld aber steht
kein Programmer: Das Gerät hängt in einer Maschine, an der Wand, im Fahrzeug. Soll es dennoch
neue Firmware aufnehmen --- einen Fehler beheben, eine Funktion nachrüsten ---, braucht es einen
*Bootloader*: ein kleines, fest eingebranntes Programm, das sich selbst überschreiben kann.
Dieses Kapitel erklärt, wie ein Bootloader den Flash neu beschreibt, ohne sich dabei das
eigene Grab zu schaufeln.

## Die Idee: ein Programm, das Programme lädt

Der Flash wird in zwei Bereiche geteilt. Im ersten, kleinen Bereich liegt der *Bootloader* ---
er wird *einmal* mit dem Programmer eingebrannt und danach nie wieder angetastet. Im großen
Rest liegt die *Anwendung*, die der Bootloader austauschen kann.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \node[draw=pickyAccentD, line width=1pt, fill=pickyAccent!18, minimum width=30mm, minimum height=10mm, align=center] (bl) at (0,2.2) {\textbf{Bootloader}\\{\scriptsize fest, klein}};
  \node[draw=pickyAccent, line width=0.8pt, fill=codeBg, minimum width=30mm, minimum height=24mm, align=center] (app) at (0,0.3) {\textbf{Anwendung}\\{\scriptsize austauschbar}};
  \node[pickyGray, font=\scriptsize, left=2mm of bl] {\texttt{0x0000}};
  \node[pickyGray, font=\scriptsize, right=14mm of bl, align=left] {Start nach Reset:\\prüft auf Update};
  \node[pickyGray, font=\scriptsize, right=14mm of app, align=left] {wird vom Bootloader\\neu geschrieben};
\end{tikzpicture}
\caption{Zwei Bereiche im Flash: der unveränderliche Bootloader und die austauschbare Anwendung.}
\end{figure}

Der Ablauf nach jedem *Reset*: Zuerst läuft der Bootloader. Er prüft, ob ein *Update
ansteht* --- etwa weil ein bestimmter Pin gezogen ist, ein Zeichen über die UART kommt, oder
ein Merker im Speicher gesetzt wurde. Steht keines an, *springt er zur Anwendung* und tritt
ab. Steht eines an, empfängt er die neue Firmware (über UART, USB, Funk \dots) und
*schreibt sie Stück für Stück in den Anwendungsbereich*. Danach springt er in die frische
Anwendung.

## Flash selbst beschreiben

Das Herz des Bootloaders ist das *Selbstbeschreiben* des Flash. PICs erlauben das über
spezielle Register und eine streng vorgeschriebene Entriegelungssequenz (Kapitel 29): Erst
wird eine Flash-*Seite* gelöscht (Flash kann man nur seitenweise löschen, nicht byteweise),
dann werden die neuen Daten hineingeschrieben. Der Bootloader tut das für Block um Block, bis
die ganze neue Anwendung steht.

\begin{hinweis}[Löschen und Schreiben: die Körnung des Flash]
Flash hat eine grobe Körnung: Gelöscht wird in \emph{Seiten} (oft einige hundert Byte),
beschrieben in \emph{Reihen} oder \emph{Worten}. Man kann eine einzelne Zelle nicht einfach
ändern --- erst die ganze Seite löschen (alle Bits auf 1), dann neu schreiben (einzelne Bits
auf 0). Ein Bootloader muss diese Körnung kennen und seine empfangenen Daten passend
ausrichten. Schreibt er über eine Seitengrenze, ohne sie vorher zu löschen, bleibt die Hälfte
stehen --- und die neue Firmware ist beschädigt.
\end{hinweis}

## Die große Gefahr: der halbe Flash

Was, wenn mitten im Update der Strom ausfällt? Dann steht die Anwendung nur *halb* im Flash ---
unvollständig, nicht lauffähig. Springt der Bootloader trotzdem hinein, stürzt das Gerät ab;
schlimmer, es könnte sich gar nicht mehr erholen (ein *brick*, ein ,,Ziegelstein``). Ein guter
Bootloader schützt dagegen:

- **Prüfsumme vor dem Sprung.** Nach dem Update (und bei jedem Start) prüft der Bootloader,
  ob die Anwendung *vollständig und unverfälscht* ist --- über eine Prüfsumme oder CRC am Ende
  des Abbilds (Kapitel 71). Stimmt sie nicht, springt er *nicht* hinein, sondern bleibt im
  Update-Modus und wartet auf einen neuen Versuch.
- **Der Bootloader bleibt unantastbar.** Weil er sich selbst nie überschreibt, überlebt er
  jedes misslungene Update. Solange der Bootloader lebt, kann das Gerät *immer* wieder neu
  bespielt werden --- es gibt keinen endgültigen ,,brick``.

\begin{hinweis}[Niemals den Bootloader überschreiben]
Die eine Regel, die ein Gerät rettbar hält: Der Bootloader-Bereich ist \emph{tabu}. Viele
PICs schützen ihn per Config-Bit hardwareseitig gegen Schreibzugriffe (\emph{boot block
protection}). Nutzen Sie das. Solange der Bootloader intakt ist, ist kein Update tödlich ---
ein unterbrochenes Update lässt sich wiederholen. Überschreibt man ihn versehentlich, bleibt
nur der Programmer. Der Bootloader ist das Sicherheitsnetz; durchschneiden Sie es nie.
\end{hinweis}

## Der Sprung von Boot zu App

Der Übergang vom Bootloader zur Anwendung ist ein feiner Moment. Der Bootloader muss die
Hardware in einen sauberen Zustand bringen (Peripherie abschalten, Interrupts sperren) und
dann an die *Startadresse* der Anwendung springen. Die Anwendung ihrerseits muss wissen, dass
sie *nicht* bei Adresse 0 liegt (dort sitzt der Bootloader), sondern versetzt --- ihre
Interrupt-Vektoren und ihr Startcode sind entsprechend verschoben. Dieses Zusammenspiel
(Bootloader kennt die App-Adresse, App ist für diese Adresse gebaut) ist der heikelste Teil
und verlangt abgestimmte Linkerskripte (Kapitel 54) für beide Teile.

\begin{aufgabe}[Einen sicheren Update-Ablauf entwerfen]
Entwerfen Sie den Ablauf eines UART-Bootloaders, der gegen Stromausfall \emph{während} des
Updates abgesichert ist. In welcher Reihenfolge empfangen, prüfen, schreiben und springen
Sie --- und an welcher Stelle entscheidet sich, ob ein unterbrochenes Update das Gerät
unbrauchbar macht oder nicht?
\end{aufgabe}

\begin{loesung}
Sicherer Ablauf: \textbf{(1)} Bootloader startet, erkennt Update-Wunsch (Pin/Zeichen).
\textbf{(2)} Er empfängt das \emph{ganze} neue Abbild über UART und schreibt es blockweise in
den Anwendungsbereich (löschen, schreiben, pro Seite). \textbf{(3)} Am Ende empfängt er die
mitgelieferte \emph{Prüfsumme/CRC} und rechnet die CRC über den \emph{geschriebenen} Flash
nach. \textbf{(4)} Nur wenn sie stimmt, setzt er einen ,,gültig``-Merker und springt in die
Anwendung; sonst bleibt er im Update-Modus. \textbf{Die entscheidende Stelle} ist, dass der
,,gültig``-Merker \emph{zuletzt} und erst \emph{nach} erfolgreicher CRC-Prüfung gesetzt wird.
Fällt der Strom \emph{während} des Schreibens aus, ist der Merker nie gesetzt --- beim nächsten
Start sieht der Bootloader ,,ungültig`` und startet die Anwendung gar nicht erst, sondern
wartet auf einen neuen Versuch. Weil der Bootloader selbst unberührt bleibt (\emph{boot block
protection}), überlebt er den Abbruch. So wird aus einem potenziell tödlichen Stromausfall
nur ein wiederholbarer Fehlversuch. Die Reihenfolge ,,erst alles schreiben, dann prüfen, erst
ganz zuletzt für gültig erklären`` ist das ganze Geheimnis der Ausfallsicherheit.
\end{loesung}

Ein Bootloader prüft die Firmware über eine Prüfsumme --- und die ist nur ein Beispiel für
ein tieferes Thema: Wie sichert man Daten gegen Verfälschung, und wie packt man sie in
Nachrichten, die ein Empfänger zuverlässig auseinandernimmt? Dem Entwurf robuster Protokolle,
von der Rahmung bis zur CRC, gilt das nächste Kapitel.
