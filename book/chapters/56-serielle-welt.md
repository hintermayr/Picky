\part{Schnittstellen und Busse im Detail}

# 56 Die serielle Welt: UART, RS-232, RS-485

\epigraph{„Zwei Drähte und eine Verabredung über die Zeit --- mehr braucht es nicht, um zu reden.“}{--- Mammut}

Kapitel 23 hat die UART benutzt, um Zeichen zu senden. Jetzt sehen wir ihr bis auf die
einzelne Flanke zu. Die serielle Übertragung ist die älteste und zäheste
Kommunikationsform der eingebetteten Welt --- und wer sie *wirklich* versteht, debuggt
Übertragungsfehler nicht mehr durch Raten, sondern durch Hinsehen. Dieses Kapitel öffnet
den Rahmen, die Zeit und die elektrischen Varianten RS-232 und RS-485.

## Asynchron: niemand sendet den Takt mit

Das Besondere der UART (*Universal Asynchronous Receiver/Transmitter*) steckt im Wort
*asynchron*: Es gibt *keine* Taktleitung. Sender und Empfänger haben je eine eigene Uhr,
und sie müssen sich allein über eine *Verabredung* synchronisieren --- die *Baudrate*,
die Zahl der Symbole pro Sekunde. Beide stellen dieselbe Baudrate ein; der Empfänger
tastet die Leitung in genau diesem Takt ab. Stimmen die Uhren auch nur um wenige Prozent
nicht überein, verrutscht die Abtastung, und Zeichen kippen.

Damit der Empfänger überhaupt *weiß, wann* ein Zeichen beginnt, rahmt die UART jedes
Byte ein: ein *Startbit* leitet ein, ein oder mehr *Stoppbits* schließen ab.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  % Achsen
  \def\hi{1.2} \def\lo{0.2}
  \draw[pickyGray,->] (-0.3,0) -- (11.2,0) node[right]{Zeit};
  % Byte 0x53='S'; Pegelfolge: idle(hi) start(lo) d0..d7(LSB zuerst) stop(hi)
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(1,\hi)                 % idle
    --(1,\lo)--(2,\lo)               % start (0)
    --(2,\hi)--(3,\hi)               % b0=1
    --(3,\hi)--(4,\hi)               % b1=1
    --(4,\lo)--(5,\lo)               % b2=0
    --(5,\lo)--(6,\lo)               % b3=0
    --(6,\hi)--(7,\hi)               % b4=1
    --(7,\lo)--(8,\lo)               % b5=0
    --(8,\hi)--(9,\hi)               % b6=1
    --(9,\lo)--(10,\lo)              % b7=0
    --(10,\hi)--(11,\hi);            % stop (1)
  % Marken
  \foreach \x/\t in {0.5/Ruhe,1.5/Start,2.5/b0,3.5/b1,4.5/b2,5.5/b3,6.5/b4,7.5/b5,8.5/b6,9.5/b7,10.5/Stop}
    \node[pickyGray] at (\x,-0.35) {\t};
  \draw[decorate, decoration={brace, amplitude=3pt}, pickyAccent] (2,1.55) -- (10,1.55)
    node[midway, above, pickyAccent]{8 Datenbits, LSB zuerst};
\end{tikzpicture}
\caption{Ein UART-Rahmen für das Byte \texttt{0x53} (`S'): Startbit (low), acht Datenbits LSB zuerst, Stoppbit (high). Dazwischen tastet der Empfänger in der Mitte jedes Bits ab.}
\end{figure}

Lesen Sie den Rahmen von links: Die Leitung ruht auf *high*. Das Startbit zieht sie auf
*low* --- die fallende Flanke weckt den Empfänger und startet seine Uhr. Dann folgen acht
Datenbits, **das niederwertigste zuerst** (LSB first), und schließlich das Stoppbit
(*high*), das die Leitung in die Ruhe zurückbringt. Der Empfänger tastet jedes Bit in
*seiner Mitte* ab --- dort ist das Signal am stabilsten.

\begin{hinweis}[Warum die Baudrate so genau sein muss]
Über einen Rahmen von zehn Bits darf sich die Abtastung des Empfängers höchstens um ein
halbes Bit gegenüber dem Sender verschieben, sonst trifft sie beim letzten Bit daneben.
Ein halbes Bit auf zehn sind 5\,\% --- in der Praxis verlangt man unter 2\,\%
Taktabweichung über den ganzen Rahmen. Genau darum rechnet die HAL die Baudrate so
sorgfältig (Kapitel 23) und darum sind \emph{krumme} Taktfrequenzen für exakte Baudraten
günstiger als runde: Ein 3{,}6864-MHz-Quarz etwa teilt sich glatt auf 115200\,Baud.
\end{hinweis}

## Rahmenformate: 8N1 und Verwandte

Das verbreitetste Format heißt *8N1*: 8 Datenbits, *N*o parity (kein Paritätsbit),
1 Stoppbit. Die Varianten unterscheiden sich in drei Stellschrauben:

- **Datenbits:** meist 8, selten 7 (für reinen ASCII-Text).
- **Parität:** optional ein Prüfbit --- *even* (gerade) oder *odd* (ungerade) --- das die
  Zahl der Einsen im Byte auf gerade bzw. ungerade ergänzt. Es erkennt jeden Ein-Bit-
  Fehler, korrigiert aber nichts.
- **Stoppbits:** 1 oder 2. Zwei geben dem Empfänger etwas mehr Zeit, sich zu fangen.

Sender und Empfänger müssen in allen drei Punkten übereinstimmen. Ein häufiger Fehler:
Eine Seite sendet 8N1, die andere erwartet 8E1 (gerade Parität) --- dann deutet der
Empfänger das Paritätsbit als Datenbit, und alles ist verschoben.

## Die Pegel: TTL, RS-232 und ihre Tücke

Was die UART im Chip erzeugt, sind *logische* Pegel: 0\,V für low, die
Versorgungsspannung (3{,}3 oder 5\,V) für high --- man nennt das *TTL-Pegel* oder
*UART-TTL*. Direkt zwischen zwei Mikrocontrollern reicht das.

*RS-232* dagegen --- die alte PC-Schnittstelle --- dreht die Logik um und spreizt die
Spannung: Eine logische 1 ist dort *negativ* (−3 bis −15\,V), eine 0 *positiv*. Das macht
das Signal über längere Kabel robuster, verlangt aber einen *Pegelwandler* (ein
klassischer Baustein ist der MAX232), der zwischen den TTL-Pegeln des Chips und den
RS-232-Spannungen übersetzt.

\begin{hinweis}[Der Klassiker: TTL direkt an RS-232 gehängt]
Ein häufiger Anfängerschaden: den TTL-TX-Pin des PIC direkt auf eine echte
RS-232-Leitung legen. Die −12\,V der Gegenseite treffen auf einen Pin, der nur
0\dots3{,}3\,V verträgt --- und zerstören ihn. Zwischen Chip-UART und echter
RS-232-Buchse gehört \emph{immer} ein Pegelwandler. Zwischen zwei Mikrocontrollern (beide
TTL) gehört \emph{keiner} --- dann verbindet man schlicht TX$\to$RX, RX$\gets$TX und
Masse an Masse.
\end{hinweis}

## RS-485: einer spricht, viele hören --- über weite Strecken

Wo es weit wird (hunderte Meter) oder viele Teilnehmer an *einem* Bus hängen, kommt
*RS-485* ins Spiel. Sein Trick ist die *differentielle* Übertragung: Statt eines Signals
gegen Masse überträgt RS-485 die *Differenz* zweier Leitungen (A und B). Störungen
treffen beide Drähte gleich und heben sich in der Differenz auf --- das macht RS-485
außerordentlich robust gegen elektrisches Rauschen, wie es in Fabriken herrscht.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm,
  knoten/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
                 minimum width=16mm, minimum height=8mm, align=center}]
  \draw[pickyAccentD, line width=1pt] (0,0.35) -- (9,0.35) node[right]{A};
  \draw[pickyAccentD, line width=1pt] (0,-0.05) -- (9,-0.05) node[right]{B};
  \foreach \x/\n in {1/M, 3.2/S1, 5.4/S2, 7.6/S3} {
    \node[knoten] (\n) at (\x,1.3) {\n};
    \draw[pickyGray] (\x,0.9) -- (\x,0.35);
    \draw[pickyGray] (\x+0.25,0.9) -- (\x+0.25,-0.05);
  }
  \node[pickyGray] at (1,2.0) {\scriptsize Master};
  \draw[decorate,decoration={brace,amplitude=3pt},pickyGray] (3.2,2.0)--(7.85,2.0)
    node[midway,above,pickyGray]{\scriptsize Teilnehmer (half-duplex)};
\end{tikzpicture}
\caption{RS-485 als Bus: ein differentielles Adernpaar (A/B), viele Knoten. Immer darf nur einer senden --- die Firmware schaltet den Sendetreiber frei und wieder ab.}
\end{figure}

RS-485 ist meist *halb-duplex*: Dasselbe Adernpaar trägt Hin- und Rückrichtung, also
darf zu jeder Zeit nur *einer* senden. Genau hier kommt die Firmware ins Spiel: Vor dem
Senden schaltet sie den Leitungstreiber über einen GPIO-Pin (oft *DE*, *driver enable*)
frei, sendet, wartet, bis das letzte Bit die Leitung verlassen hat, und schaltet den
Treiber wieder ab, damit ein anderer sprechen kann. Dieses *Umschalten zur rechten Zeit*
ist die ganze Kunst eines RS-485-Treibers --- schaltet man zu früh ab, schneidet man das
letzte Byte ab.

\begin{hinweis}[Das verlorene letzte Byte]
Der häufigste RS-485-Fehler: Die Firmware schreibt das letzte Byte in das UART-
Senderegister und schaltet den Treiber \emph{sofort} ab. Aber das Byte liegt dann noch im
Schieberegister und ist \emph{nicht} auf der Leitung! Man muss auf das Flag warten, das
\emph{,,alles gesendet, Schieberegister leer``} meldet (oft \texttt{TRMT} o.\,ä.), nicht
nur auf \emph{,,Senderegister frei``}. Erst danach darf der Treiber abschalten. Diese
feine Unterscheidung kostet so manchen eine durchwachte Nacht.
\end{hinweis}

\begin{aufgabe}[Einen Rahmen von Hand dekodieren]
Auf einem Logikanalysator sehen Sie bei 9600\,Baud (8N1) folgenden Pegelverlauf nach der
Ruhe: low, dann (je ein Bit) high, lo, lo, lo, hi, hi, hi, lo, dann high. Welches Byte
wurde übertragen? Gehen Sie vor wie der Empfänger: Startbit erkennen, acht Datenbits LSB
zuerst sammeln, Stoppbit prüfen. Wie lange dauert dieser eine Rahmen in Mikrosekunden?
\end{aufgabe}

\begin{loesung}
Das erste low ist das \emph{Startbit} (zählt nicht zum Datum). Die acht Datenbits sind
dann: 1,0,0,0,1,1,1,0 --- aber \emph{LSB zuerst}, also ist Bit\,0 = 1, Bit\,1 = 0, \dots,
Bit\,7 = 0. Als Zahl von MSB nach LSB geschrieben: 0\,1\,1\,1\,0\,0\,0\,1 =
\texttt{0x71} = 113 = ASCII `q'. Das abschließende high ist das Stoppbit --- korrekt. Zur
Dauer: Bei 9600\,Baud ist ein Bit $1/9600 \approx 104\,\text{µs}$ lang; ein 8N1-Rahmen
hat 10 Bits (Start + 8 + Stopp), also $\approx 1{,}04\,\text{ms}$. Diese
Rückwärtsrechnung --- vom Pegel zum Byte --- ist genau das Handwerk, mit dem man
Übertragungsfehler findet: Man \emph{sieht} dann, ob Baudrate, Bitreihenfolge oder
Rahmenformat nicht passen.
\end{loesung}

Die serielle Welt klärt sich, wenn man den Rahmen und die Zeit vor Augen hat. Doch wo
zwei Partner einen gemeinsamen Takt teilen dürfen, geht es schneller und einfacher --- das
ist das Reich von SPI, dem wir uns als Nächstes bis auf die Taktflanke widmen.
