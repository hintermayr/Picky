# 89a Ohne Draht: Funk für Mikrocontroller

\epigraph{„Das Kabel ist ehrlich: Es zeigt, wohin die Daten gehen. Der Funk verlangt, dass man es weiß, ohne es zu sehen.“}{--- Mammut}

Immer mehr Geräte sollen drahtlos sprechen --- mit dem Handy, mit einer Basisstation, miteinander.
Funk erspart das Kabel, handelt sich dafür aber neue Sorgen ein: begrenzte Reichweite, gestörte
Übertragung, Stromverbrauch und rechtliche Grenzen. Dieses Kapitel ordnet die gängigen Funktechniken
ein und zeigt, wie ein PIC sie nutzt --- fast immer über ein fertiges *Funkmodul*.

## Das Grundprinzip: der PIC steuert ein Modul

Hochfrequenztechnik selbst zu bauen ist eine eigene Ingenieurskunst (Antennen, Impedanzen,
Zulassungen). Darum spricht der PIC in aller Regel *nicht* direkt mit der Antenne, sondern mit einem
fertigen, zugelassenen **Funkmodul** über UART, SPI oder I²C. Das Modul trägt den Hochfrequenzteil
und oft einen eigenen Protokollstapel; der PIC gibt ihm Daten und Befehle.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=10mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=22mm, minimum height=9mm, fill=codeBg]
  \node[bx] (pic) {PIC\\Anwendung};
  \node[bx, right=14mm of pic] (mod) {Funkmodul\\HF + Stapel};
  \draw[<->, pickyGray, thick] (pic) -- node[above, font=\scriptsize]{UART/SPI} (mod);
  % antenna
  \draw[pickyAccentD, thick] (mod.east) -- ++(0.5,0) ;
  \draw[pickyAccentD, thick] ($(mod.east)+(0.5,0)$) -- ++(0.2,0.4);
  \draw[pickyAccentD, thick] ($(mod.east)+(0.5,0)$) -- ++(0.2,-0.4);
  \node[pickyGray, font=\scriptsize] at ($(mod.east)+(1.1,0)$) {Funk};
\end{tikzpicture}
\caption{Der PIC spricht über einen gewöhnlichen Bus mit dem Funkmodul; der Hochfrequenzteil steckt im zugelassenen Modul.}
\end{figure}

\begin{hinweis}[Zulassung nicht unterschätzen]
Ein eigener Sender braucht eine \emph{Funkzulassung} (in Europa die CE-Funkrichtlinie) ---
aufwendig und teuer. Ein vorzertifiziertes Modul bringt seine Zulassung mit, solange man Antenne und
Einbaubedingungen des Herstellers einhält. Das ist der eigentliche Grund, Module zu nehmen: nicht
nur die HF-Technik, sondern auch die \emph{Rechtssicherheit} kauft man mit (Kapitel 89d).
\end{hinweis}

## Die gängigen Techniken im Vergleich

Welche Funktechnik passt, entscheidet sich an *Reichweite*, *Datenrate* und *Strom* --- und diese
drei stehen im Spannungsverhältnis: viel von einem geht auf Kosten der anderen.

- **Bluetooth Low Energy (BLE):** kurze Reichweite (Meter), mäßige Datenrate, *sehr* sparsam ---
  gemacht für Batteriegeräte, die mit dem Handy sprechen. Der Klassiker für Sensoren am Körper, für
  Konfiguration per App.
- **WLAN (Wi-Fi):** mittlere Reichweite, *hohe* Datenrate, *hoher* Strom --- wo es ins
  Heimnetz/Internet gehen soll und Strom kein Engpass ist.
- **LoRa:** *sehr große* Reichweite (Kilometer), *winzige* Datenrate, sparsam --- gemacht für
  wenige Byte über weite Strecken (Umweltsensoren auf dem Feld, Zählerstände).
- **Proprietär im ISM-Band** (z.\,B.\ 433/868\,MHz, 2{,}4\,GHz): einfache Funkstrecken für eigene
  Protokolle --- Fernbedienungen, einfache Telemetrie, wo man kein großes Ökosystem braucht.

\begin{werkstatt}[Funktechnik in drei Fragen]
\textbf{1. Wie weit?} Meter → BLE. Zimmer/Haus mit Internet → WLAN. Kilometer → LoRa.\\
\textbf{2. Wie viel pro Zeit?} Viel (Bilder, Streams) → WLAN. Wenig (Messwerte) → BLE/LoRa.\\
\textbf{3. Wie lange soll die Batterie halten?} Jahre → BLE/LoRa. Netzbetrieb → WLAN geht auch.\\
Reichweite, Datenrate und Strom bilden ein Dreieck; man bekommt nie alle drei zugleich maximal.
Die Anwendung sagt, welche Ecke man opfert.
\end{werkstatt}

\begin{aufgabe}[Die passende Funktechnik]
Ein batteriebetriebener Bodenfeuchte-Sensor steht auf einem Acker, 2\,km von der Basisstation
entfernt, und soll einmal pro Stunde einen einzigen Messwert senden --- zwei Jahre lang mit einer
Knopfzelle. Welche Funktechnik passt, und warum scheiden die anderen aus?
\end{aufgabe}

\begin{loesung}
\textbf{LoRa.} Die Anforderung ist das Lehrbuchprofil für LoRa: \emph{sehr große Reichweite}
(2\,km), \emph{winzige Datenmenge} (ein Messwert pro Stunde) und \emph{extreme Sparsamkeit} (zwei
Jahre aus einer Knopfzelle). LoRa erreicht Kilometer bei minimalem Strom, weil es sehr langsam und
schmalbandig sendet --- genau richtig für wenige Byte selten. \textbf{Warum nicht die anderen:}
\emph{BLE} reicht nur wenige Meter --- 2\,km sind unmöglich. \emph{WLAN} käme zwar weit genug, wenn
ein Netz da wäre, aber es braucht viel zu viel Strom (die Knopfzelle wäre in Tagen leer) und
überhaupt ein WLAN auf dem Acker, das es nicht gibt. \emph{Proprietäres ISM-Funk} könnte sparsam
sein, erreicht aber kaum zuverlässig 2\,km und brächte kein fertiges Reichweiten-Ökosystem mit. Die
Lehre: Erst das Profil (Weite, Menge, Strom, Dauer) aufschreiben, dann die Technik wählen --- hier
zeigt das Profil mit dem Finger auf LoRa.
\end{loesung}

Ob über Kabel oder Funk --- wenn die Daten nicht wie erwartet fließen, braucht man Werkzeug, um der
Übertragung beim Arbeiten zuzusehen. Davon handelt das nächste Kapitel.
