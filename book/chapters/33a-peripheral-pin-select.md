# 33a Umlegbare Pins: Peripheral Pin Select

\epigraph{„Auf den alten PICs war ein Pin sein Schicksal. Auf den neuen ist er eine Entscheidung --- und wer sie vergisst, sucht den Fehler an der falschen Stelle.“}{--- Mammut}

Auf einem klassischen PIC16 ist die Welt einfach: Die UART-Sendeleitung liegt auf *genau einem* Pin,
im Datenblatt festgenagelt, und keine Konfiguration der Welt ändert das. Auf den jüngeren Familien ---
PIC24, dsPIC, den Q-Typen des PIC18 und den PIC32 --- gilt das nicht mehr. Dort trägt ein großer Teil
der Pins *keine* feste Funktion; welches Peripheriesignal auf welchem Pin erscheint, legt die Firmware
zur Laufzeit fest. Diese Technik heißt **Peripheral Pin Select** (PPS). Sie ist ein Segen für das
Platinenlayout --- und die wohl häufigste Ursache für „die UART sendet einfach nichts“ bei Umsteigern.

## Der Unterschied: feste gegen umlegbare Pins

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % Peripherie-Signale links, Pins rechts, Kreuzschiene dazwischen
  \node[draw, fill=codeBg, minimum width=16mm, minimum height=6mm] (u1tx) {U1TX};
  \node[draw, fill=codeBg, minimum width=16mm, minimum height=6mm, below=3mm of u1tx] (u1rx) {U1RX};
  \node[draw, fill=codeBg, minimum width=16mm, minimum height=6mm, below=3mm of u1rx] (sdo) {SDO1};

  \node[draw, fill=pickyAccentD!15, minimum width=16mm, minimum height=6mm, right=34mm of u1tx] (rp42) {RP42};
  \node[draw, fill=pickyAccentD!15, minimum width=16mm, minimum height=6mm, below=3mm of rp42] (rpi20) {RPI20};
  \node[draw, fill=pickyAccentD!15, minimum width=16mm, minimum height=6mm, below=3mm of rpi20] (rp43) {RP43};

  \node[above=5mm of u1tx, font=\scriptsize\bfseries] {Peripherie};
  \node[above=5mm of rp42, font=\scriptsize\bfseries] {Pins};

  \draw[->, pickyAccentD, thick] (u1tx.east) -- (rp42.west);
  \draw[->, pickyGray, thick] (rpi20.west) -- (u1rx.east);
  \draw[->, pickyGray, dashed] (sdo.east) -- (rp43.west);

  \node[below=9mm of u1rx, align=center, font=\scriptsize] {Die Zuordnung ist \emph{Software} ---\\ dieselbe UART kann morgen auf anderen Pins liegen.};
\end{tikzpicture}
\caption{PPS als Kreuzschiene: Peripheriesignale (links) werden frei auf umlegbare Pins (rechts) geführt. Durchgezogen = Ausgänge, grau = Eingänge.}
\end{figure}

Wichtig: Nicht *jeder* Pin ist umlegbar. Versorgungs-, Oszillator- und oft die Analog-Pins bleiben
fest; nur die als `RPn` (ein- und ausgabefähig) bzw.\ `RPIn` (nur Eingang) bezeichneten Pins nehmen am
Spiel teil. Welche das sind, sagt die PPS-Tabelle im Datenblatt (Kapitel 89l).

## Die eine Regel, die man sich merken muss

PPS wird in *zwei Richtungen* konfiguriert --- und genau hier verdrehen sich die meisten:

> **Eingänge:** Man sagt der *Peripherie*, von welchem Pin sie hören soll.
> **Ausgänge:** Man sagt dem *Pin*, welche Peripherie er ausgeben soll.

```c
/* dsPIC33 / PIC24: UART1 auf umlegbare Pins legen */

__builtin_write_OSCCONL(OSCCON & 0xBF);  /* IOLOCK loesen -- PPS entsperren   */

RPINR18bits.U1RXR = 20;   /* EINGANG: U1RX hoert auf Pin RPI20              */
RPOR5bits.RP42R   = 1;    /* AUSGANG: Pin RP42 gibt U1TX aus (Funktionscode 1) */

__builtin_write_OSCCONL(OSCCON | 0x40);  /* IOLOCK setzen -- PPS wieder sperren */
```

Beim Eingang schreibt man die *Pinnummer* in das Register der Peripherie (`U1RXR`). Beim Ausgang
schreibt man den *Funktionscode* der Peripherie in das Register des Pins (`RP42R`). Vertauscht man
das, übersetzt der Compiler klaglos --- und nichts funktioniert.

\begin{hinweis}[Die Entsperr-Sequenz nicht vergessen]
PPS-Register sind gegen versehentliches Beschreiben verriegelt. Vor der Konfiguration muss
\texttt{IOLOCK} gelöst, danach wieder gesetzt werden; auf dem PIC18-Q heißt derselbe Mechanismus
\texttt{PPSLOCK} und braucht eine feste Schreibfolge (\texttt{0x55}, \texttt{0xAA}, dann das Bit).
Steht die Konfiguration ohne Entsperren da, verpufft jeder Schreibzugriff wirkungslos --- ein Fehler,
den kein Compiler meldet. Und: Die meisten Teile erlauben PPS nur \emph{einmal} nach dem Reset
(wenn das \texttt{IOL1WAY}-Bit gesetzt ist). Dann gilt: beim Start alles auf einmal zuordnen, nicht
später umkonfigurieren.
\end{hinweis}

Auf dem PIC18-Q liest sich dasselbe knapper, folgt aber derselben Regel:

```c
U1RXPPS = 0x13;   /* EINGANG: U1RX hoert auf RB3 (Portcode 0x13) */
RC6PPS  = 0x13;   /* AUSGANG: Pin RC6 gibt U1TX aus              */
```

## Warum die HAL das verstecken will

PPS ist der Inbegriff dessen, was eine Hardware-Abstraktionsschicht (nächstes Kapitel) wegräumt:
dieselbe logische Aussage --- „UART1 soll auf diesen beiden Pins liegen“ --- schreibt sich auf jeder
Familie anders und mit familienspezifischen Fallen. Ein Konfigurator, der die PPS-Tabelle des
gewählten Teils kennt, kann die richtige Entsperr-Sequenz und die richtigen Register selbst erzeugen;
der Anwendungscode nennt nur noch Peripherie und Pin.

\begin{aufgabe}[Stumme UART]
Ein Umsteiger portiert Firmware von einem PIC16 auf einen dsPIC33. Er stellt Baudrate, Datenformat
und \texttt{TRIS}-Bits korrekt ein, aktiviert die UART --- und am Sende-Pin bleibt es still, während
der Empfang gar nicht reagiert. Der Code enthält keine einzige \texttt{RPINR}- oder
\texttt{RPOR}-Zuweisung. \textbf{(a)} Was fehlt, und warum hat es auf dem PIC16 nie gefehlt?
\textbf{(b)} Nenne \emph{zwei} weitere, unabhängige Fehler, die trotz vorhandener PPS-Zuweisungen
dieselbe stumme UART erzeugen könnten.
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Es fehlt die PPS-Konfiguration: Auf dem dsPIC trägt der Sende-/Empfangspin ohne
ausdrückliche Zuordnung \emph{keine} UART-Funktion --- U1TX und U1RX hängen „in der Luft“. Auf dem
PIC16 war die UART fest auf bestimmte Pins verdrahtet, deshalb musste man dort nie etwas zuordnen; genau
diese stillschweigende Selbstverständlichkeit bricht beim Umstieg weg. \textbf{(b)} Zum Beispiel:
\emph{(1)} Die Entsperr-Sequenz (\texttt{IOLOCK}/\texttt{PPSLOCK}) fehlt oder steht an der falschen
Stelle --- dann verpuffen die Zuweisungen wirkungslos. \emph{(2)} Eingang und Ausgang sind vertauscht
(Pinnummer ins Pin-Register statt ins Peripherie-Register geschrieben oder umgekehrt). Weitere mögliche
Ursachen: ein analog belegter Pin (\texttt{ANSEL} nicht gelöscht), ein nicht umlegbarer Pin gewählt,
oder --- bei gesetztem \texttt{IOL1WAY} --- ein zweiter, ignorierter Konfigurationsversuch nach dem
Reset. \textbf{Die Lehre:} Beim Familienwechsel ist nicht der Code das Problem, sondern eine
Annahme, die auf der alten Familie unsichtbar galt. Genau solche Annahmen aufzuspüren ist die halbe
Portierungsarbeit --- und der Grund, eine HAL dazwischenzulegen.
\end{loesung}

Umlegbare Pins sind nur eines von vielen Beispielen dafür, wie sich die Familien im Detail
unterscheiden, obwohl das C darüber gleich bleibt. Genau diese Vielfalt zu einem portablen Ganzen zu
fügen --- und sie hinter einer klaren Schnittstelle zu ordnen --- ist die Aufgabe der Picky-HAL. Wie
sie das anstellt, zeigt als Krönung des fünften Teils das nächste Kapitel.
