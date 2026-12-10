# 85 Daten, die bleiben: Speichertechnologien im Vergleich

\epigraph{„Rechnen kann jeder Chip. Sich erinnern --- das will gelernt sein.“}{--- Mammut}

Firmware muss sich Dinge merken, die einen Stromausfall überleben: Kalibrierwerte, Zählerstände,
Konfigurationen, Messreihen. Der Arbeitsspeicher (RAM) kann das nicht --- er vergisst alles, sobald
die Spannung weg ist. Dafür gibt es *nichtflüchtige* Speicher, und davon gleich mehrere Arten mit
sehr unterschiedlichen Eigenschaften. Dieses Kapitel ordnet sie ein und sagt, wann man welche nimmt.

## Die Landkarte der Speicher

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=3mm]
  \tikzstyle{mem}=[draw, rounded corners, align=center, minimum height=10mm, minimum width=24mm, fill=codeBg]
  \node[mem] (ram) {RAM\\flüchtig};
  \node[mem, right=8mm of ram] (eeprom) {EEPROM\\byteweise};
  \node[mem, right=8mm of eeprom] (fram) {FRAM\\schnell, oft};
  \node[mem, below=6mm of ram] (flash) {Flash\\blockweise};
  \node[mem, right=8mm of flash] (sd) {SD-Karte\\groß, Dateien};
  \node[mem, right=8mm of sd] (otp) {OTP\\einmal};
  \node[pickyGray, font=\scriptsize] at (ram.north) [above=1mm] {flüchtig};
  \draw[pickyGray, ->] (ram.south) -- (flash.north);
\end{tikzpicture}
\caption{Die wichtigsten Speichertypen rund um einen Mikrocontroller --- vom flüchtigen RAM bis zur großen SD-Karte.}
\end{figure}

Drei Fragen entscheiden die Wahl: *Wie oft* wird geschrieben? *Wie viel* muss gespeichert werden?
Und *wie granular* --- einzelne Bytes oder ganze Blöcke?

## EEPROM: der Klassiker für Kleinkram

EEPROM (*Electrically Erasable Programmable ROM*) ist der klassische Ort für einzelne Konfigurations-
und Kalibrierwerte. Viele PICs haben ein kleines internes EEPROM (einige hundert Bytes bis wenige
Kilobytes); größere Mengen hängt man extern über I²C oder SPI an.

- **Granularität:** byteweise beschreib- und löschbar --- ideal für ,,ändere nur diesen einen Wert``.
- **Haltbarkeit:** typisch ~100\,000 bis 1\,000\,000 Schreibzyklen *pro Zelle*.
- **Geschwindigkeit:** Schreiben dauert Millisekunden --- für gelegentliche Werte unkritisch, für
  Dauerschreiberei zu langsam und verschleißend.

\begin{hinweis}[Schreibzyklen sind endlich --- verteile die Last]
Jede EEPROM-Zelle hält nur eine begrenzte Zahl Schreibvorgänge aus. Wer denselben Zähler
\emph{jede Sekunde} an dieselbe Adresse schreibt, hat die Zelle in wenigen Wochen verschlissen.
Gegenmittel: \emph{Wear-Leveling} --- den Wert reihum über viele Adressen schreiben und per
Sequenznummer den jüngsten finden. So verteilt sich der Verschleiß. Schreibe ohnehin nur, wenn sich
der Wert \emph{geändert} hat (vorher lesen und vergleichen), nicht im festen Takt.
\end{hinweis}

## FRAM: schreiben, so oft man will

FRAM (*Ferroelectric RAM*) verhält sich wie nichtflüchtiges RAM: byteweise beschreibbar, in
Bus-Geschwindigkeit, und mit praktisch unbegrenzter Zyklenzahl (~$10^{12}$ und mehr). Wo oft und
schnell protokolliert werden muss --- ein Betriebsstundenzähler, ein Zustand, der jede Millisekunde
gesichert sein will ---, ist FRAM die sorgenfreie Wahl. Der Preis: teurer pro Byte und in kleineren
Kapazitäten als Flash.

\begin{hinweis}[FRAM für den ,,letzten Atemzug``]
Weil FRAM sofort und ohne Löschzyklus schreibt, eignet es sich für die \emph{Brownout}-Sicherung:
Erkennt das Gerät den Spannungseinbruch, kann es in den verbleibenden Millisekunden noch den
kritischen Zustand wegschreiben --- bei Flash mit seinen langen Löschzeiten undenkbar.
\end{hinweis}

## Flash: viel Platz, aber blockweise

Flash ist der Speicher, in dem auch Ihr Programm liegt. Als Datenspeicher (intern oder als externer
SPI-Flash-Baustein) bietet er *viel* Platz günstig --- aber mit einer Eigenheit: Er wird *blockweise*
gelöscht. Man kann einzelne Bytes (bzw. Bits von 1 auf 0) programmieren, aber zum ,,Zurücksetzen``
muss man einen ganzen Sektor (oft 4\,KB) auf einmal löschen.

- **Granularität:** schreiben byte-/seitenweise, *löschen* nur sektorweise.
- **Haltbarkeit:** typisch ~10\,000 bis 100\,000 Löschzyklen pro Sektor --- weniger als EEPROM.
- **Stärke:** große Datenmengen (Messreihen, Firmware-Images, Fonts, Tabellen) günstig.

Dieses ,,Löschen nur im Großen`` macht Flash-Datenverwaltung anspruchsvoll: Man schreibt neue Daten
fortlaufend in freie Seiten und löscht einen Sektor erst, wenn er voll ist --- genau das tut ein
*Flash-Dateisystem* oder ein *Ringpuffer über Flash*.

## SD-Karte: wenn es um Megabytes geht

Reicht selbst externer Flash nicht, kommt die SD-Karte ins Spiel --- Gigabytes, über SPI oder SDIO
angebunden, mit echtem Dateisystem (FAT) über eine Bibliothek wie FatFs. Damit schreibt Firmware
Dateien, die ein PC direkt lesen kann --- ideal für Datenlogger. Der Preis: mechanischer
Steckverbinder, höherer Strombedarf, ein komplexer Software-Stack und Karten, deren interne
Flash-Qualität stark schwankt.

\begin{werkstatt}[Speicher wählen in drei Fragen]
\textbf{1. Wie viel?} Ein paar Werte → internes EEPROM/FRAM. Kilobytes bis Megabytes → externer
Flash. Megabytes bis Gigabytes, PC-lesbar → SD-Karte.\\
\textbf{2. Wie oft?} Selten (Konfiguration) → EEPROM/Flash. Dauernd → FRAM.\\
\textbf{3. Wie granular?} Einzelne Werte ändern → EEPROM/FRAM. Große Blöcke am Stück → Flash/SD.\\
Im Zweifel: die kleinste, einfachste Technik, die die Aufgabe erfüllt. Eine SD-Karte für drei
Kalibrierwerte ist so verkehrt wie ein EEPROM für einen Megabyte-Messlog.
\end{werkstatt}

\begin{aufgabe}[Den richtigen Speicher wählen]
Ordnen Sie jeder Anwendung den passenden Speicher zu und begründen Sie kurz:
(a) Drei Kalibrierwerte, einmal ab Werk gesetzt, selten geändert.
(b) Ein Betriebsstundenzähler, der jede Sekunde den aktuellen Stand sichern soll.
(c) Ein Temperatur-Datenlogger, der über Monate alle 10\,s einen Messwert aufzeichnet und am PC
ausgewertet wird.
\end{aufgabe}

\begin{loesung}
\textbf{(a) EEPROM} (intern). Winzige Datenmenge, byteweise, selten geschrieben --- genau sein
Einsatzfeld. Flash ginge auch, wäre aber durch das blockweise Löschen umständlicher. \textbf{(b)
FRAM.} ,,Jede Sekunde schreiben`` verschleißt EEPROM-Zellen in Wochen und Flash noch schneller;
FRAM verträgt praktisch unbegrenzt viele Schreibzyklen und schreibt dazu in Bus-Geschwindigkeit.
Ohne FRAM müsste man beim EEPROM zu Wear-Leveling greifen und den Wert nur bei Änderung schreiben ---
beim stetig laufenden Stundenzähler hilft das wenig. \textbf{(c) SD-Karte.} Über Monate alle 10\,s
summiert sich zu hunderttausenden Werten --- das sind Megabytes, zu viel für internes EEPROM/FRAM und
unbequem für rohen Flash. Die SD-Karte bietet den Platz und, über FAT, eine Datei, die der PC ohne
Weiteres einliest. Der rote Faden: Erst \emph{Menge} und \emph{Schreibhäufigkeit} abschätzen, dann
die Technik --- nicht umgekehrt.
\end{loesung}

Damit ist die analoge und speichernde Außenwelt umrissen. Im nächsten Teil wenden wir uns zu, wie
aus all diesen Bausteinen ein Produkt wird: vom Schaltplan über die Serienreife bis zur
Dokumentation.
