# 71 Protokolle entwerfen: Rahmen, Prüfsummen, CRC

\epigraph{„Ein Draht lügt gelegentlich. Ein gutes Protokoll ertappt ihn dabei.“}{--- Mammut}

Wann immer zwei Geräte reden --- über UART, Funk, einen Bus ---, stellen sich dieselben Fragen:
*Wo beginnt eine Nachricht, wo endet sie? Ist sie vollständig angekommen? Wurde unterwegs
etwas verfälscht?* Ein rohes Bytestrom beantwortet keine davon. Ein *Protokoll* legt die
Antworten fest. Dieses Kapitel zeigt, wie man ein eigenes, robustes Nachrichtenformat
entwirft --- mit Rahmung, Längen und einer Prüfsumme, die Übertragungsfehler zuverlässig
ertappt.

## Das Problem: ein Strom ist kein Paket

Eine UART liefert *Bytes*, einen nach dem anderen, ohne Grenzen. Empfängt man `0x03 0x41
0x42 0x43`, woher weiß man, ob das eine Nachricht ist, drei, oder ob der Anfang fehlt? Ein
Protokoll *rahmt* den Strom: Es markiert Anfang und Ende, sodass der Empfänger eine
vollständige Nachricht als solche erkennt --- auch wenn er mitten im Strom einsteigt oder ein
Byte verloren ging.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize,
  f/.style={draw=pickyGray, minimum height=9mm, align=center, fill=codeBg},
  hi/.style={f, fill=pickyAccent!18}]
  \node[hi, minimum width=14mm] (sof) at (0,0) {Start\\\scriptsize \texttt{0x7E}};
  \node[f, minimum width=14mm] (len) [right=0pt of sof] {Länge\\\scriptsize \texttt{n}};
  \node[f, minimum width=28mm] (pl) [right=0pt of len] {Nutzdaten\\\scriptsize \texttt{n} Bytes};
  \node[hi, minimum width=16mm] (crc) [right=0pt of pl] {CRC\\\scriptsize Prüfung};
  \node[hi, minimum width=14mm] (eof) [right=0pt of crc] {Ende\\\scriptsize \texttt{0x7E}};
\end{tikzpicture}
\caption{Ein typischer Rahmen: Startmarke, Längenfeld, Nutzdaten, Prüfsumme, Endmarke --- jede Frage des Empfängers hat ihr Feld.}
\end{figure}

## Rahmung: wo fängt es an?

Die einfachste Rahmung ist eine *Startmarke* --- ein festgelegtes Byte (etwa `0x7E`), das eine
Nachricht einleitet. Der Empfänger verwirft alles, bis er die Startmarke sieht, und beginnt
dann zu sammeln. Doch was, wenn die Nutzdaten *selbst* ein `0x7E` enthalten? Zwei Auswege:

- **Längenfeld.** Direkt nach der Startmarke steht, *wie viele* Nutzbytes folgen. Der
  Empfänger liest genau so viele und muss den Inhalt nicht nach dem Endezeichen durchsuchen.
- **Byte-Stuffing.** Taucht die Startmarke in den Daten auf, wird sie durch eine
  Ersatzfolge codiert (ein *Escape*-Byte plus Ausweichwert), die der Empfänger zurückwandelt.
  So bleibt die echte Marke eindeutig.

\begin{hinweis}[Länge \emph{und} Prüfsumme --- beide braucht es]
Ein Längenfeld allein genügt nicht: Verfälscht sich das Längenbyte selbst, liest der
Empfänger zu viele oder zu wenige Bytes und gerät aus dem Takt. Darum deckt die Prüfsumme
\emph{auch die Länge} mit ab. Und eine Prüfsumme allein genügt auch nicht --- ohne Rahmung
weiß der Empfänger nicht, \emph{worüber} er prüfen soll. Erst Rahmung \emph{und} Prüfsumme
zusammen machen ein Protokoll robust: Die eine findet die Grenzen, die andere prüft den
Inhalt.
\end{hinweis}

## Prüfsummen: wurde etwas verfälscht?

Eine *Prüfsumme* ist ein kurzer Wert, den der Sender aus den Daten berechnet und mitschickt.
Der Empfänger rechnet dieselbe Funktion über die empfangenen Daten und vergleicht. Stimmen
sie nicht, war die Übertragung fehlerhaft --- die Nachricht wird verworfen (und, wenn das
Protokoll es vorsieht, erneut angefordert). Es gibt sie in steigender Güte:

- **Summe / XOR** --- einfach alle Bytes aufaddieren oder xor-verknüpfen. Billig, aber
  schwach: Vertauschte Bytes oder zwei sich aufhebende Fehler bleiben unentdeckt.
- **CRC** (*Cyclic Redundancy Check*) --- eine Prüfsumme auf Basis der Polynomdivision.
  Deutlich stärker: Sie erkennt alle Ein- und Zwei-Bit-Fehler, alle Fehlerbündel bis zur
  Länge des Polynoms und die allermeisten anderen. Der Standard für ernsthafte Protokolle.

## CRC, verständlich gemacht

Die CRC wirkt wie Magie, ist aber im Kern einfach: Man behandelt die Daten als eine *große
Zahl* und nimmt den *Rest* einer Division durch ein festgelegtes *Polynom* (eine feste
Zahl). Dieser Rest ist die CRC. Weil schon ein einzelnes gekipptes Bit den Rest völlig
verändert, verrät jede Verfälschung sich fast sicher. In Software rechnet man die CRC nicht
mit echter Division, sondern mit Schieben und XOR, byteweise:

```c
/* CRC-16 (CCITT), byteweise -- eine der verbreitetsten Varianten */
uint16_t crc16(const uint8_t *daten, uint16_t n) {
    uint16_t crc = 0xFFFF;
    for (uint16_t i = 0; i < n; i++) {
        crc ^= (uint16_t)daten[i] << 8;
        for (uint8_t b = 0; b < 8; b++) {
            if (crc & 0x8000) { crc = (uint16_t)((crc << 1) ^ 0x1021); }
            else              { crc = (uint16_t)(crc << 1); }
        }
    }
    return crc;
}
```

Jedes Byte wird ,,eingemischt`` und dann achtmal geschoben; bei gesetztem obersten Bit folgt
ein XOR mit dem Polynom `0x1021`. Am Ende steht der 16-Bit-Rest. Auf kleinen PICs, wo die
bitweise Schleife zu langsam ist, nutzt man eine *Tabelle* (256 vorberechnete Werte), die acht
Schiebeschritte durch einen Tabellenzugriff ersetzt --- schneller, aber 512 Byte Flash teurer.

\begin{hinweis}[Prüfsumme findet Fehler, korrigiert sie aber nicht]
Eine CRC sagt nur: ,,hier stimmt etwas nicht`` --- sie sagt \emph{nicht}, \emph{was} und
\emph{kann nichts reparieren}. Die Reaktion auf eine falsche CRC muss das Protokoll regeln:
Nachricht verwerfen und erneut anfordern (bei TCP-artigen, gesicherten Verbindungen) oder
schlicht überspringen (bei unkritischen Strömen). Wer Fehler nicht nur erkennen, sondern
\emph{korrigieren} will, braucht aufwändigere Codes (Vorwärtsfehlerkorrektur) --- für die
meisten Mikrocontroller-Protokolle genügt aber ,,erkennen und wiederholen``.
\end{hinweis}

\begin{aufgabe}[Ein Mini-Protokoll entwerfen]
Entwerfen Sie ein Rahmenformat für Befehle an ein Gerät über UART: ein Befehlsbyte plus bis
zu 16 Datenbytes. Legen Sie die Felder fest, wählen Sie die Prüfung, und beschreiben Sie den
Empfänger als Zustandsautomaten. Was tut der Empfänger, wenn mitten in einer Nachricht ein
Byte verloren geht?
\end{aufgabe}

\begin{loesung}
Ein solides Format: \texttt{[0x7E][Länge][Befehl][Daten...][CRC-hi][CRC-lo]}, wobei
\texttt{Länge} die Zahl von Befehl+Daten zählt und die CRC-16 über Länge+Befehl+Daten geht.
Der Empfänger ist ein Zustandsautomat (Kapitel 51): \texttt{SUCHE\_START} (verwirft alles bis
\texttt{0x7E}) $\to$ \texttt{LÄNGE} (liest Längenbyte) $\to$ \texttt{DATEN} (sammelt so viele
Bytes) $\to$ \texttt{CRC} (liest zwei Bytes) $\to$ prüft. Stimmt die CRC, wird der Befehl
ausgeführt; sonst verworfen. \textbf{Geht ein Byte verloren}, liest der Empfänger im Zustand
\texttt{DATEN} ein Byte zu wenig und wartet ewig --- \emph{außer} man baut zwei Schutzmechanismen
ein: einen \emph{Timeout} (kommt in z.\,B.\ 100\,ms kein weiteres Byte, zurück zu
\texttt{SUCHE\_START}) und die Tatsache, dass die nächste echte Nachricht wieder mit
\texttt{0x7E} beginnt --- sobald der Automat neu synchronisiert, läuft es weiter. Genau dafür
ist der Zustand \texttt{SUCHE\_START}: Er macht das Protokoll \emph{selbstsynchronisierend},
sodass ein einzelner Fehler nur \emph{eine} Nachricht kostet, nicht den ganzen weiteren
Verkehr. Der Timeout ist der unscheinbare, aber unverzichtbare Teil --- ohne ihn hängt der
Empfänger beim ersten verlorenen Byte für immer.
\end{loesung}

Robuste Protokolle hüten die Daten auf dem Draht. Innerhalb des Chips stellt sich eine
verwandte Frage der Disziplin: Wie verwaltet man Speicher, wenn man --- wie in sicherer
Firmware geboten --- kein \texttt{malloc} benutzen darf? Dem statischen Speicher und den
Pool-Mustern gilt das nächste Kapitel.
