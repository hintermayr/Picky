# 60 CAN: der robuste Feldbus

\epigraph{„Wo es rüttelt, staubt und funkt, zählt nicht Tempo, sondern Verlässlichkeit.“}{--- Mammut}

Der *CAN-Bus* wurde in den 1980ern bei Bosch für das Automobil erfunden und ist heute das
Rückgrat jedes Fahrzeugs, vieler Maschinen und der Industrieautomation. Seine Stärke ist
nicht Geschwindigkeit, sondern *Robustheit*: Er funktioniert über lange Leitungen, in
elektrisch verseuchter Umgebung, mit vielen gleichberechtigten Teilnehmern --- und er
regelt Kollisionen ohne Datenverlust. Viele PICs (etwa PIC18 mit ECAN, PIC24/dsPIC und
PIC32) bringen ein CAN-Modul mit. Dieses Kapitel erklärt, warum CAN so zäh ist.

## Differentiell, nachrichtenorientiert, ohne Adressen

CAN überträgt wie RS-485 *differentiell* über zwei Leitungen (CANH und CANL) --- das macht
es unempfindlich gegen Störungen (Kapitel 56). Doch zwei Dinge unterscheiden CAN
grundlegend von allem Bisherigen:

- **Keine Teilnehmer-Adressen.** CAN adressiert nicht *Geräte*, sondern *Nachrichten*.
  Jede Nachricht trägt einen *Identifier*, der ihren *Inhalt* benennt (,,Motordrehzahl``,
  ,,Bremsdruck``), nicht ihr Ziel. Jeder Knoten hört mit und *filtert* selbst heraus, was
  ihn angeht. So kann man Teilnehmer hinzufügen, ohne andere zu ändern.
- **Dominante und rezessive Bits.** Eine 0 ist *dominant*, eine 1 *rezessiv*: Zieht
  irgendein Knoten eine 0, setzt sie sich gegen alle 1en durch --- genau wie low bei
  open-drain (Kapitel 58). Darauf beruht die geniale Kollisionsauflösung.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm,
  knoten/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
                 minimum width=16mm, minimum height=8mm, align=center},
  term/.style={draw=pickyGray, fill=white, minimum width=5mm, minimum height=5mm}]
  \draw[pickyAccentD, line width=1pt] (0,0.35) -- (9,0.35) node[right]{CANH};
  \draw[pickyAccentD, line width=1pt] (0,-0.05) -- (9,-0.05) node[right]{CANL};
  \node[term] at (-0.3,0.15) {$120\,\Omega$};
  \node[term] at (9.3,0.15) {$120\,\Omega$};
  \foreach \x/\n in {1.5/ECU1, 4/ECU2, 6.5/ECU3} {
    \node[knoten] (\n) at (\x,1.3) {\n};
    \draw[pickyGray] (\x,0.9)--(\x,0.35);
    \draw[pickyGray] (\x+0.25,0.9)--(\x+0.25,-0.05);
  }
  \node[pickyGray] at (4,2.1) {\scriptsize gleichberechtigte Knoten, Abschlusswiderstände an beiden Enden};
\end{tikzpicture}
\caption{Ein CAN-Bus: zwei differentielle Leitungen, an beiden Enden mit 120\,$\Omega$ abgeschlossen, viele gleichberechtigte Steuergeräte (ECUs).}
\end{figure}

## Der Rahmen: Identifier, Steuerung, Daten, Prüfsumme

Eine CAN-Nachricht (ein *Data Frame*) ist streng gegliedert. Vereinfacht:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize,
  f/.style={draw=pickyGray, minimum height=9mm, align=center, fill=codeBg},
  idf/.style={f, fill=pickyAccent!18}]
  \node[f, minimum width=8mm]  (sof) at (0,0) {SOF};
  \node[idf, minimum width=22mm] (id) at (0,0) [right=0pt of sof] {Identifier\\{\scriptsize 11 od. 29 Bit}};
  \node[f, minimum width=14mm] (ctl) at (0,0) [right=0pt of id] {Steuer\\{\scriptsize DLC}};
  \node[f, minimum width=26mm] (data) at (0,0) [right=0pt of ctl] {Daten\\{\scriptsize 0\dots8 Byte}};
  \node[f, minimum width=14mm] (crc) at (0,0) [right=0pt of data] {CRC\\{\scriptsize Prüfung}};
  \node[f, minimum width=10mm] (ack) at (0,0) [right=0pt of crc] {ACK};
  \node[f, minimum width=8mm]  (eof) at (0,0) [right=0pt of ack] {EOF};
\end{tikzpicture}
\caption{Aufbau eines CAN-Data-Frames: Start, Identifier (Priorität!), Steuerfeld mit Längencode, bis zu 8 Datenbytes, CRC-Prüfsumme, Bestätigung, Ende.}
\end{figure}

Bemerkenswert ist die *CRC-Prüfsumme*: CAN prüft jede Nachricht hardwareseitig auf
Übertragungsfehler und wiederholt sie bei Bedarf automatisch --- Fehlererkennung steckt im
Protokoll, nicht in Ihrer Firmware. Und die Datenlast ist klein (klassisch bis 8 Byte):
CAN ist für viele *kurze, häufige* Statusnachrichten gemacht, nicht für Dateitransfer.

## Arbitrierung: Priorität ohne Kollision

Hier liegt die Krönung. Beginnen zwei Knoten *gleichzeitig* zu senden, entscheidet der
*Identifier* --- und zwar verlustfrei. Jeder Sender schreibt seinen Identifier Bit für Bit
und liest zugleich den Bus mit. Schreibt Knoten A ein rezessives Bit (1), Knoten B aber
ein dominantes (0), *gewinnt die 0* --- und A sieht auf dem Bus eine 0, obwohl er eine 1
wollte. A erkennt: ,,Ein Höherprioriger sendet`` --- und zieht sich sofort zurück, *mitten
im Identifier*, ohne dass B etwas merkt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.7]
  \def\r{1} \def\d{0}  % rezessiv=1(high), dominant=0(low)
  % Knoten A will 1 0 1 1..., Knoten B will 1 0 0 ...
  \node[pickyGray] at (-1.1,0.5) {Knoten A};
  \draw[pickyAccent, line width=1pt] (0,\r)--(1,\r)--(1,\d)--(2,\d)--(2,\r)--(3,\r);
  \node[pickyAccentD] at (3.4,0.5) {verliert bei Bit 3};
  \node[pickyGray] at (-1.1,-1.5) {Bus} ;
  \draw[pickyAccentD, line width=1pt] (0,\r-2)--(1,\r-2)--(1,\d-2)--(2,\d-2)--(2,\d-2)--(3,\d-2)--(4,\d-2);
  \node[pickyGray] at (0.5,2.0) {Bit1}; \node[pickyGray] at (1.5,2.0) {Bit2}; \node[pickyGray] at (2.5,2.0) {Bit3};
  \draw[-{Stealth[length=1.4mm]}, pickyAccentD] (2.5,1.6)--(2.5,-0.9);
  \node[pickyAccentD, font=\scriptsize] at (4.6,-1.5) {dominante 0 gewinnt};
\end{tikzpicture}
\caption{Arbitrierung: Bei Bit 3 will A rezessiv (1), B dominant (0). Die dominante 0 setzt sich durch; A sieht sie, erkennt den Verlust und schweigt --- B sendet ungestört weiter.}
\end{figure}

Die Folge: Der *niedrigste Identifier gewinnt immer* und hat damit die höchste Priorität.
Wichtige Nachrichten (ein Identifier nahe null) drängen sich automatisch vor --- ohne
zentralen Schiedsrichter, ohne verlorene Bits, ohne Zeitverlust. Deshalb kann man sich im
Auto auf CAN verlassen: Die Bremsnachricht kommt *immer* vor der Komfortmeldung durch.

\begin{hinweis}[Abschlusswiderstände: 120\,$\Omega$ an beiden Enden]
Ein CAN-Bus \emph{muss} an seinen \emph{beiden} Enden mit je 120\,$\Omega$ abgeschlossen sein ---
nicht in der Mitte, nicht nur einmal. Diese Widerstände verhindern Reflexionen auf der
Leitung, die sonst die Bits verschleifen. Ein häufiger Inbetriebnahme-Fehler: nur ein
Widerstand oder gar keiner. Dann läuft CAN bei kurzen Leitungen scheinbar, versagt aber
sporadisch und bei höherem Tempo --- ein klassischer ,,Geisterfehler``.
\end{hinweis}

\begin{aufgabe}[Prioritäten vergeben]
Sie entwerfen die Nachrichten eines kleinen Fahrzeugs: Notaus, Motordrehzahl (alle
10\,ms), Innenraumtemperatur (alle 1\,s), Türstatus (bei Änderung). Vergeben Sie
11-Bit-Identifier so, dass im Kollisionsfall stets die \emph{richtige} Nachricht
durchkommt. Welche bekommt den niedrigsten Identifier, welche den höchsten --- und warum
ist die \emph{Sende­häufigkeit} dabei weniger wichtig als die \emph{Dringlichkeit}?
\end{aufgabe}

\begin{loesung}
Niedrigster Identifier (höchste Priorität) an \textbf{Notaus} --- diese Nachricht muss im
Zweifel \emph{alles} verdrängen, auch wenn sie nur selten kommt. Dann \textbf{Motordrehzahl}
(zeitkritisch, häufig), dann \textbf{Türstatus}, zuletzt (höchster Identifier,
niedrigste Priorität) \textbf{Innenraumtemperatur} --- die darf ruhig warten. Etwa:
Notaus \texttt{0x001}, Drehzahl \texttt{0x0A0}, Tür \texttt{0x200}, Temperatur
\texttt{0x400}. Der Denkfehler, den man vermeiden muss: Priorität nach \emph{Häufigkeit}
zu vergeben. Häufig heißt nicht dringend --- die Temperatur kommt oft, ist aber unwichtig;
der Notaus kommt fast nie, aber wenn, dann muss er \emph{sofort} durch. CAN belohnt genau
diese Trennung: Dringlichkeit wird zur Zahl, und die kleinste Zahl gewinnt. Darum ist die
Vergabe der Identifier eine der wichtigsten Entwurfsentscheidungen eines CAN-Systems ---
sie legt fest, wer im Ernstfall schweigt und wer spricht.
\end{loesung}

CAN zeigt, wie ein Protokoll Verlässlichkeit zur obersten Tugend macht. Ganz anders
tickt der letzte Bus dieses Teils: Er trägt keine Steuerbefehle, sondern einen
kontinuierlichen Strom --- digitalen Ton. Sehen wir uns I²S an, die Schnittstelle der
Audiowelt.
