# 89n Ein echtes Protokoll: Modbus RTU

\epigraph{„Modbus ist alt, schlicht und überall. Genau das macht es zum perfekten Lehrstück.“}{--- Mammut}

Bisher haben wir die Bausteine einzeln gesehen: UART (Kapitel 23), CRC (Kapitel 71),
Zustandsautomaten (Kapitel 51), Serialisierung (voriges Kapitel). *Modbus RTU* fügt sie zu einem
vollständigen, industriell allgegenwärtigen Protokoll zusammen. Es ist bewusst einfach, seit den
1970ern im Einsatz und läuft auf Millionen von Geräten --- und genau deshalb ist es das ideale
Lehrstück für ein *echtes* Protokoll vom ersten bis zum letzten Byte.

## Der Aufbau: Master fragt, Slave antwortet

Modbus RTU ist ein *Master-Slave*-Protokoll über eine serielle Leitung (oft RS-485, ein robuster
differentieller UART-Bus für große Distanzen). Ein Master fragt, ein adressierter Slave antwortet
--- nie umgekehrt. Jede Nachricht (ein *Frame*) hat denselben schlichten Aufbau:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \tikzstyle{fld}=[draw, align=center, minimum height=9mm, fill=codeBg]
  \node[fld, minimum width=16mm] (addr) at (0,0) {Adresse\\1 Byte};
  \node[fld, minimum width=18mm, anchor=west] (fn) at (addr.east) {Funktion\\1 Byte};
  \node[fld, minimum width=30mm, anchor=west] (data) at (fn.east) {Daten\\0..252 Byte};
  \node[fld, minimum width=16mm, anchor=west] (crc) at (data.east) {CRC\\2 Byte};
  \draw[pickyGray, <->] (addr.north west)++(0,0.3) -- node[above]{ein Modbus-Frame} (crc.north east|-addr.north west)++(0,0.3);
\end{tikzpicture}
\caption{Jeder Modbus-RTU-Frame: Slave-Adresse, Funktionscode, Nutzdaten, abschließende CRC-Prüfsumme. Schlichter geht ein Protokoll kaum.}
\end{figure}

- **Adresse** (1 Byte): welcher Slave gemeint ist (1--247; 0 ist Broadcast an alle).
- **Funktionscode** (1 Byte): was zu tun ist --- etwa \texttt{0x03} ,,Halteregister lesen``,
  \texttt{0x06} ,,ein Register schreiben``.
- **Daten** (variabel): abhängig vom Funktionscode --- Registeradresse, Anzahl, Werte. Mehrbyte-Werte
  liegen *big-endian* (voriges Kapitel).
- **CRC** (2 Byte): die Prüfsumme über alle vorigen Bytes (Kapitel 71), damit der Empfänger
  Übertragungsfehler erkennt.

## Der Takt macht den Rahmen: die 3,5-Zeichen-Pause

Modbus RTU hat eine elegante Eigenheit: Es gibt *kein* Start- oder Endezeichen im Datenstrom.
Stattdessen markiert eine *Stille* die Frame-Grenzen --- eine Pause von mindestens *3,5
Zeichenzeiten* ohne Daten trennt einen Frame vom nächsten. Empfängt man nach einer solchen Pause
Bytes und dann wieder eine Pause, weiß man: Dazwischen lag *ein* Frame.

\begin{hinweis}[Modbus zwingt zum sauberen Timing]
Diese 3,5-Zeichen-Regel macht Modbus zum Musterbeispiel für timing-bewusste Firmware. Man braucht
einen Timer (Kapitel 21), der bei jedem empfangenen Byte neu gestartet wird; läuft er ab (3,5
Zeichenzeiten verstrichen, keine neuen Daten), gilt der Frame als komplett und wird verarbeitet. Ein
zweiter, kürzerer Grenzwert (1,5 Zeichen) erkennt Lücken \emph{innerhalb} eines Frames als Fehler.
So verschränkt Modbus UART-Empfang, Timer und Zustandsautomat zu einem Ganzen --- wer es
implementiert, hat alle drei verstanden (Kapitel 51). Bei zu langsamer Verarbeitung oder
blockierendem Code reißt dieses Timing, und Frames verschmelzen --- ein häufiger Anfängerfehler.
\end{hinweis}

## Warum Modbus ein gutes Vorbild ist

Modbus zeigt, woraus ein brauchbares Protokoll besteht, ohne zu überfordern: eine *Adressierung*
(wer ist gemeint), ein *Kommando* (was ist zu tun), *Nutzdaten* in festgelegter Reihenfolge, eine
*Prüfsumme* gegen Fehler und eine klare *Frame-Abgrenzung*. Dieselben fünf Zutaten finden sich in
fast jedem seriellen Protokoll wieder --- wer ein eigenes entwirft, nimmt Modbus als Schablone und
geht selten fehl.

\begin{aufgabe}[Einen Modbus-Frame prüfen]
Ein Master soll vom Slave mit Adresse 17 das Halteregister 2 auslesen (Funktionscode \texttt{0x03},
Anzahl 1). Skizzieren Sie die Byte-Folge des Frames (ohne die konkrete CRC auszurechnen), und
erklären Sie, woran der Slave erkennt, dass die Nachrichtüberhaupt an ihn gerichtet und unverfälscht
ist.
\end{aufgabe}

\begin{loesung}
\textbf{Byte-Folge:} \texttt{0x11} (17 = Adresse des Slaves), \texttt{0x03} (Funktion
,,Halteregister lesen``), \texttt{0x00 0x02} (Startregister 2, big-endian als 16-Bit-Zahl),
\texttt{0x00 0x01} (Anzahl 1, ebenfalls 16-bit big-endian), dann \texttt{CRC\_lo CRC\_hi} (die zwei
CRC-Bytes). Also acht Bytes: \texttt{11 03 00 02 00 01 <CRC> <CRC>}. \textbf{Woran der Slave erkennt,
dass es an ihn geht:} Am \emph{ersten Byte}, der Adresse: Nur der Slave mit Adresse \texttt{0x11}
fühlt sich angesprochen; alle anderen am Bus lesen die Adresse, sehen, dass sie nicht gemeint sind,
und \emph{verwerfen} den Rest des Frames (bis zur nächsten 3,5-Zeichen-Pause). \textbf{Woran er
Unverfälschtheit erkennt:} An der \emph{CRC}. Der Slave rechnet die CRC über die empfangenen Bytes
(Adresse bis Ende der Daten) selbst nach und vergleicht sie mit den zwei gesendeten CRC-Bytes.
Stimmen sie, war die Übertragung fehlerfrei; stimmen sie nicht, wurde ein Byte durch eine Störung
verfälscht, und der Slave \emph{antwortet nicht} (der Master bemerkt das Ausbleiben per Timeout und
wiederholt). \textbf{Die Lehre:} Die beiden Enden des Frames tragen die Schutzfunktionen --- vorn die
\emph{Adressierung} (betrifft es mich?), hinten die \emph{CRC} (ist es heil angekommen?). Genau
diese Robustheit macht Modbus seit Jahrzehnten industrietauglich (Kapitel 71, 89d).
\end{loesung}

Modbus hält Geräte im Betrieb am Reden. Eine letzte Praxisfrage bleibt: Wie bringt man \emph{neue}
Firmware auf ein Gerät, das längst beim Kunden steht --- sicher und ohne es zu zerstören? Davon
handelt das abschließende Kapitel.
