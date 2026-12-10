\part{Werkzeug, Funk und Außenwelt}

# 89 USB verstehen: der universelle Stecker

\epigraph{„USB ist bequem für den, der es benutzt --- und ehrfurchtgebietend für den, der es versteht.“}{--- Mammut}

Kaum ein Stecker ist so allgegenwärtig wie USB. Für den Anwender ist er simpel: einstecken, es
läuft. Darunter liegt aber einer der komplexesten Busse, denen ein Firmware-Entwickler begegnet.
Dieses Kapitel nimmt die Scheu: Es erklärt, *wie* USB denkt, und zeigt, wie man es mit einem PIC
nutzt, ohne den ganzen Stapel selbst zu schreiben.

## Warum USB anders ist als UART & Co.

UART, SPI und I²C sind *symmetrisch* genug, dass man sie in wenigen Registern beherrscht. USB ist
anders --- und das aus gutem Grund: Es ist ein *Host-zentrierter*, *aufzählender*,
*klassenbasierter* Bus.

- **Host-zentriert:** Es gibt genau einen *Host* (meist der PC), der alles steuert. Geräte
  (*Devices*) sprechen nie von sich aus; sie antworten nur, wenn der Host fragt. Der PIC ist in
  aller Regel das *Device*.
- **Aufzählung (*Enumeration*):** Beim Einstecken befragt der Host das Gerät: *Wer bist du, was
  kannst du?* Das Gerät antwortet mit *Deskriptoren* --- Datenstrukturen, die Hersteller, Produkt
  und Fähigkeiten beschreiben. Erst danach ist es nutzbar.
- **Klassen:** Statt für jedes Gerät einen eigenen Treiber zu brauchen, kennt der Host
  *Geräteklassen* --- CDC (serieller Port), HID (Tastatur/Maus), MSC (Massenspeicher). Meldet sich
  ein Gerät als Klassengerät, nutzt der Host seinen *schon vorhandenen* Treiber.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=7mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=26mm, minimum height=9mm, fill=codeBg]
  \node[bx] (host) {Host (PC)\\fragt \& steuert};
  \node[bx, right=22mm of host] (dev) {Device (PIC)\\antwortet};
  \draw[->, pickyAccentD, thick] (host.north east) to[bend left=20] node[above, font=\scriptsize]{\emph{Wer bist du?}} (dev.north west);
  \draw[->, pickyGray, thick] (dev.south west) to[bend left=20] node[below, font=\scriptsize]{Deskriptoren} (host.south east);
\end{tikzpicture}
\caption{USB ist host-zentriert: Der Host fragt, das Gerät antwortet mit Deskriptoren. Nie beginnt das Gerät das Gespräch.}
\end{figure}

## Endpunkte und Transfers

Innerhalb eines Geräts läuft der Datenverkehr über *Endpunkte* --- nummerierte ,,Briefkästen``, je
einer für eine Richtung. Endpunkt 0 ist für die Steuerung (die Aufzählung) reserviert; weitere
Endpunkte tragen die Nutzdaten. USB kennt vier Transferarten, und die Wahl prägt das Verhalten:

- **Control** --- kurze Steuer-/Konfigurationsbefehle (Endpunkt 0).
- **Bulk** --- große Datenmengen ohne Zeitgarantie, aber mit Fehlerkorrektur (Drucker, Speicher).
- **Interrupt** --- kleine Datenmengen mit garantierter *maximaler* Latenz (Maus, Tastatur).
- **Isochron** --- stetiger Datenstrom mit Zeitgarantie, aber *ohne* Wiederholung (Audio, Video).

\begin{hinweis}[Schreibe den USB-Stapel nicht selbst]
Die Aufzählung, die Deskriptoren, das Timing der Endpunkte --- all das korrekt und robust zu
implementieren ist Wochenarbeit und eine Quelle endloser Fehler. \emph{Tu es nicht.} Microchip
liefert fertige, erprobte USB-Stacks (im MCC/Harmony-Rahmen) für die PICs mit USB-Peripherie. Deine
Aufgabe ist, die \emph{Klasse} zu wählen (meist CDC) und die Deskriptoren mit deinen Hersteller-/
Produktangaben zu füllen --- den Rest erledigt der Stapel. Das ist kein Faulheitsrat, sondern
Ingenieurskunst: fremde, erprobte Lösung nutzen, wo sie existiert (Kapitel 54).
\end{hinweis}

## CDC: USB, das sich wie ein serieller Port anfühlt

Für die meisten PIC-Projekte ist die Antwort auf ,,ich will USB`` die Klasse **CDC** (*Communications
Device Class*). Der PIC meldet sich als virtueller serieller Port; am PC erscheint ein gewöhnlicher
COM-Port, ohne dass ein Treiber installiert werden muss. Die Firmware schreibt und liest dann über
eine schlanke API, fast wie bei der UART (Kapitel 23) --- aber über USB, mit dessen Geschwindigkeit
und ohne Pegelwandler. So bekommt ein Gerät eine bequeme PC-Anbindung für Konfiguration, Logging
oder Firmware-Updates, und die Anwendung muss von USB kaum etwas wissen.

\begin{aufgabe}[Die richtige Transferart wählen]
Ordnen Sie jeder Anwendung die passende USB-Transferart zu und begründen Sie: (a) eine USB-Maus;
(b) ein USB-Lautsprecher; (c) ein USB-Datenlogger, der eine große Messdatei auf den PC überträgt.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Maus → Interrupt-Transfer.} Es sind winzige Datenmengen (ein paar Byte je Bewegung),
aber die \emph{Latenz} muss garantiert klein sein --- der Zeiger soll ohne spürbare Verzögerung
folgen. Interrupt-Transfers sichern eine maximale Latenz zu, ohne Bandbreite zu verschwenden.
\textbf{(b) Lautsprecher → Isochron.} Audio ist ein \emph{stetiger} Strom mit fester Datenrate; er
braucht Zeitgarantie (sonst stockt der Ton), aber \emph{keine} Wiederholung --- ein verlorenes Paket
nachzusenden käme ohnehin zu spät und würde nur stören. Genau das ist isochron: Zeitgarantie ohne
Fehlerwiederholung. \textbf{(c) Datei → Bulk.} Hier zählt \emph{Korrektheit}, nicht Zeit: Die
Messdatei muss vollständig und fehlerfrei ankommen, aber ob das 0{,}5 oder 2 Sekunden dauert, ist
gleich. Bulk-Transfers nutzen die freie Bandbreite, wiederholen fehlerhafte Pakete und haben keine
Zeitgarantie --- ideal für Massendaten. Die Lehre: Die Transferart folgt aus der \emph{Natur} der
Daten --- dringend-klein (Interrupt), stetig-zeitkritisch (isochron) oder viel-fehlerfrei (Bulk).
\end{loesung}

USB bindet das Gerät an den Draht zum PC. Manchmal aber soll die Verbindung ganz ohne Draht
auskommen --- davon handelt das nächste Kapitel.
