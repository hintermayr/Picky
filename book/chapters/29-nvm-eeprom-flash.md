# 29 NVM: Daten, die den Stromausfall überleben

\epigraph{„Was der Chip sich merken soll, muss er aufschreiben --- der RAM vergisst beim Abschalten alles.“}{--- Mammut}

Ein Gerät, das bei jedem Einschalten wieder bei null beginnt, ist blind für seine
eigene Geschichte. Eine Waage müsste jedes Mal neu kalibriert, ein Zähler bei jedem
Stromausfall zurückgesetzt, eine Einstellung immer wieder neu gewählt werden. Damit
ein Gerät sich etwas *dauerhaft* merkt, braucht es nichtflüchtigen Speicher ---
*NVM*, *Non-Volatile Memory*. Ihm gehört das letzte Kapitel dieses Teils.

## Flüchtig und nichtflüchtig

Erinnern wir uns an Kapitel 3: Der *RAM* ist flüchtig --- beim Abschalten ist alles
vergessen. Das *Flash*, in dem das Programm wohnt, ist nichtflüchtig --- es behält
seinen Inhalt. Für dauerhafte *Daten* gibt es zwei Wege, und beide sind
nichtflüchtig:

- **EEPROM** --- ein kleiner, eigens für Daten gedachter nichtflüchtiger Speicher.
  Viele PIC16/PIC18 haben ein paar hundert Byte davon. Man kann ihn byteweise lesen
  und schreiben, und er verträgt sehr viele Schreibzyklen.
- **Flash als Datenspeicher** --- man schreibt in den Programmspeicher selbst. Das
  geht bei allen Familien, ist aber gröber: Flash lässt sich nur in größeren Blöcken
  (*Pages*) löschen und beschreiben, und verträgt weniger Schreibzyklen als EEPROM.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt,
              minimum width=30mm, minimum height=12mm, align=center}]
  \node[box, fill=codeBg] (ram) {\textbf{RAM}\\{\scriptsize Variablen}};
  \node[box, fill=pickyAccent!14, right=8mm of ram] (ee) {\textbf{EEPROM}\\{\scriptsize Daten}};
  \node[box, fill=pickyAccent!14, right=8mm of ee] (fl) {\textbf{Flash}\\{\scriptsize Programm + Daten}};
  \node[pickyGray, below=1mm of ram, font=\scriptsize] {flüchtig};
  \node[pickyAccentD, below=1mm of ee, font=\scriptsize] {nichtflüchtig};
  \node[pickyAccentD, below=1mm of fl, font=\scriptsize] {nichtflüchtig};
\end{tikzpicture}
\caption{Drei Speicher, zwei Eigenschaften: Nur was im EEPROM oder Flash steht,
übersteht das Abschalten.}
\end{figure}

\begin{hinweis}[Schreibzyklen sind endlich]
Nichtflüchtiger Speicher nutzt sich ab: EEPROM verträgt typisch Hunderttausende bis
Millionen Schreibvorgänge pro Zelle, Flash oft nur einige Zehntausend. Das klingt
viel --- bis man in einer schnellen Schleife schreibt. Ein Zähler, der jede
Millisekunde ins EEPROM geschrieben wird, ist in Stunden verschlissen. Die Regel
lautet: \textbf{nur schreiben, wenn sich etwas wirklich geändert hat}, und selten.
Lesen dagegen nutzt sich nicht ab.
\end{hinweis}

## Der typische Umgang

Schreiben in NVM ist kein einfaches `=` wie bei einer Variablen --- es ist eine kleine
Prozedur mit genau vorgeschriebenen Schritten, oft mit einer *Entsperr-Sequenz*, die
versehentliches Überschreiben verhindert. Die genaue Abfolge unterscheidet sich stark
zwischen den Familien, und die Picky-HAL kapselt NVM derzeit nicht --- man nutzt die
Routinen des Compilers oder spricht die NVM-Register direkt an. Das *Muster* aber ist
überall gleich, und es lohnt, es im Kopf zu haben:

```c
/* sinngemäßer Ablauf eines EEPROM-Byte-Schreibvorgangs (PIC16/PIC18): */
/* 1) Adresse und Datenbyte in die NVM-Register legen                   */
/* 2) Schreibmodus wählen, Interrupts kurz sperren                      */
/* 3) die vorgeschriebene Entsperr-Sequenz ausführen                    */
/* 4) den Schreibvorgang starten und auf sein Ende warten               */
/* 5) Interrupts wieder freigeben                                        */
```

Dieser Tanz ist Absicht: NVM-Inhalt ist kostbar, und die Hersteller erschweren das
versehentliche Beschreiben bewusst. Für den Alltag kapselt man ihn hinter zwei
Funktionen --- `nvm_read(adresse)` und `nvm_write(adresse, wert)` ---, genau wie es die
HAL für die anderen Peripherien tut, und ruft diese im Programm auf, als wäre NVM ein
etwas langsameres Array.

\begin{hinweis}[Schreiben kostet Zeit --- und blockiert]
Ein NVM-Schreibvorgang dauert nicht Nanosekunden wie ein RAM-Zugriff, sondern
Millisekunden. Während dieser Zeit kann der Chip (je nach Familie) nichts anderes tun
oder muss aktiv warten. In zeitkritischer Firmware schreibt man NVM darum nicht
mitten in einer schnellen Regelschleife, sondern an ruhigen Stellen --- beim
Herunterfahren, nach einer Einstellungsänderung, in großen Abständen.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Einen Betriebsstundenzähler sichern]
Ein Gerät soll zählen, wie viele Stunden es insgesamt lief, und diesen Stand über
Stromausfälle retten. Entwerfen Sie die Strategie --- nicht den familienspezifischen
Schreibcode, sondern das \emph{Wann} und \emph{Wie oft}.

\begin{enumerate}
  \item Warum darf man den Zähler nicht jede Sekunde ins EEPROM schreiben?
  \item Wie oft und wann schreibt man ihn stattdessen?
  \item Wie überlebt der Zähler einen Stromausfall \emph{zwischen} zwei Schreibvorgängen
        möglichst gut?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Nicht jede Sekunde.} Bei einem Schreibvorgang pro Sekunde wären das rund
31 Millionen pro Jahr --- jenseits der Lebensdauer einer EEPROM-Zelle (Kapitel-Hinweis
oben). Der Speicher wäre in Wochen verschlissen, und der Zähler verlöre genau das, was
er bewahren soll.

\textbf{2. Selten und bewusst.} Man hält den laufenden Stand im RAM und schreibt ihn
nur gelegentlich ins EEPROM --- etwa einmal pro \emph{Stunde} (passend zur Einheit) oder
immer dann, wenn sich die volle Stundenzahl erhöht hat. Das sind über zehn Jahre nur
rund 90\,000 Schreibvorgänge --- gut im Rahmen. Zusätzlich kann man beim geordneten
Herunterfahren (wenn ein Brown-out naht, Kapitel 28) noch einmal sichern.

\textbf{3. Den Verlust begrenzen.} Zwischen zwei Schreibvorgängen kann höchstens das
verloren gehen, was seit dem letzten Sichern dazukam --- bei stündlichem Schreiben also
schlimmstenfalls knapp eine Stunde. Das ist der bewusste Kompromiss: Schriebe man
häufiger, nutzte man den Speicher ab; schriebe man seltener, verlöre man bei einem
Ausfall mehr. Für einen fortgeschritteneren Schutz verteilt man den Wert reihum über
mehrere EEPROM-Zellen (\emph{wear leveling}) und merkt sich, welche die neueste ist ---
so verlängert man die Lebensdauer um das Vielfache. Doch schon die einfache Regel
\emph{selten, bewusst, im RAM puffern} löst das Problem für die meisten Geräte.
\end{loesung}

Damit ist der vierte Teil vollendet. Wir beherrschen die ganze Peripherie des
Mikrocontrollers --- GPIO, Zeit, Timer, Interrupts, UART, ADC, PWM, SPI, I²C,
Watchdog und nichtflüchtigen Speicher. Wir haben jede dieser Ideen in portablem C
über die HAL kennengelernt. Im fünften Teil wenden wir den Blick auf die *Familien
im Detail*: Was unterscheidet einen winzigen PIC10 von einem dsPIC, von einem
PIC32? Wir beginnen bei den Kleinsten --- und sehen, wie dasselbe Denken sich in
jeder Familie konkret ausprägt.
