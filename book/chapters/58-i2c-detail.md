# 58 I²C im Detail: zwei Drähte für viele

\epigraph{„Sparsamkeit an Drähten erkauft man mit Reichtum an Regeln.“}{--- Mammut}

SPI kauft Tempo mit Leitungen; I²C kehrt den Handel um. Mit nur *zwei* Drähten --- einer
Daten-, einer Taktleitung --- spricht ein Master beliebig viele Teilnehmer an, jeden über
eine eindeutige *Adresse*. Dieser Geiz an Leitungen verlangt ein ausgefeiltes Protokoll:
Start- und Stopp-Bedingungen, Adressierung, Bestätigungen. Kapitel 27 hat I²C benutzt;
hier zerlegen wir das Protokoll Bedingung für Bedingung.

## Zwei Leitungen, offen und hochgezogen

I²C (*Inter-Integrated Circuit*) braucht genau zwei Signale:

- **SDA** --- *Serial Data*: die Datenleitung.
- **SCL** --- *Serial Clock*: der Takt, meist vom Master.

Beide sind *open-drain*: Ein Teilnehmer kann die Leitung aktiv auf *low* ziehen, aber
niemand treibt sie aktiv auf *high*. Den hohen Pegel stellt ein *Pull-up-Widerstand* her,
der die Leitung sanft nach oben zieht, wenn niemand sie hält. Das hat einen tiefen Sinn:
Ziehen zwei Teilnehmer gleichzeitig, gewinnt immer *low* --- es gibt keinen Kurzschluss,
nur ein definiertes Ergebnis. Diese Eigenschaft trägt die ganze Arbitrierung (dazu unten).

\begin{hinweis}[Die vergessenen Pull-ups]
Der häufigste I²C-Fehler überhaupt: die Pull-up-Widerstände fehlen. Ohne sie kann die
Leitung nie \emph{high} werden --- sie bleibt auf low hängen, und gar nichts
funktioniert. Typische Werte sind 4{,}7\,k$\Omega$ (bei 100\,kHz) bis hinab zu 1\,k$\Omega$ (bei
schnellen 400\,kHz/1\,MHz) gegen die Versorgungsspannung. \emph{Je ein Pull-up auf SDA
und SCL}, nicht pro Teilnehmer, sondern einmal für den ganzen Bus. Wer einen I²C-Bus für
,,tot`` hält, prüfe als Allererstes die Pull-ups.
\end{hinweis}

## Das Protokoll: Start, Adresse, ACK, Daten, Stopp

Eine I²C-Übertragung ist eine feste Abfolge von Bedingungen und Bytes. Das Besondere:
*Start* und *Stopp* sind keine Bits, sondern *Pegelwechsel von SDA, während SCL high
ist* --- der einzige Moment, in dem sich SDA sonst nie ändern darf.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  \def\hi{1.1} \def\lo{0.1}
  % SDA
  \node[pickyGray] at (-0.7,2.0) {SDA};
  \draw[pickyAccent, line width=1pt]
    (0,\hi+2)--(0.4,\hi+2)--(0.4,\lo+2)      % START: SDA faellt bei SCL high
    --(1.4,\lo+2)--(1.4,\hi+2)--(2.4,\hi+2)   % Datenbits (beispielhaft)
    --(2.4,\lo+2)--(3.4,\lo+2)                 % ACK (low vom Slave)
    --(3.4,\hi+2)--(3.9,\hi+2)                 % Stopp-Vorbereitung
    --(3.9,\lo+2)--(4.3,\lo+2)--(4.3,\hi+2)--(4.8,\hi+2); % STOP: SDA steigt bei SCL high
  % SCL
  \node[pickyGray] at (-0.7,0.5) {SCL};
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(0.6,\hi)--(0.6,\lo)--(1.0,\lo)--(1.0,\hi)--(1.6,\hi)--(1.6,\lo)--(2.0,\lo)
    --(2.0,\hi)--(2.6,\hi)--(2.6,\lo)--(3.0,\lo)--(3.0,\hi)--(3.6,\hi)--(3.6,\lo)--(4.1,\lo)--(4.1,\hi)--(4.8,\hi);
  % Marken
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (0.4,3.6)--(0.4,3.25); \node[pickyGray] at (0.4,3.8){START};
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (2.9,3.6)--(2.9,2.3);  \node[pickyGray] at (2.9,3.8){ACK};
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (4.3,3.6)--(4.3,3.25); \node[pickyGray] at (4.3,3.8){STOP};
\end{tikzpicture}
\caption{I²C-Signalspiel: START (SDA fällt bei SCL high), Datenbits (SDA wechselt nur bei SCL low), ACK (Slave zieht SDA low), STOP (SDA steigt bei SCL high).}
\end{figure}

Der vollständige Ablauf einer Übertragung liest sich so:

1. **START** --- der Master zieht SDA auf low, während SCL high ist. Der Bus ist nun
   belegt.
2. **Adresse + R/W** --- sieben Adressbits, dann ein Bit für *Lesen* (1) oder *Schreiben*
   (0). So sprechen 7 Bits bis zu 112 Geräte an (einige Adressen sind reserviert).
3. **ACK** --- der *angesprochene* Slave zieht SDA im neunten Takt auf low und bestätigt:
   ,,Ich bin da.`` Bleibt SDA high (*NACK*), meldet sich niemand --- die Adresse war
   falsch oder das Gerät fehlt.
4. **Datenbytes** --- je acht Bit, jedes vom Empfänger mit ACK/NACK quittiert.
5. **STOP** --- der Master lässt SDA auf high steigen, während SCL high ist. Der Bus ist
   frei.

\begin{hinweis}[Die Adresse wird verschoben --- eine ewige Fehlerquelle]
Datenblätter geben I²C-Adressen mal als 7-Bit-Wert (etwa \texttt{0x48}), mal schon als
8-Bit-,,Schreibadresse`` (\texttt{0x90}) an --- und verwirren damit Generationen von
Entwicklern. Pickys HAL erwartet in \texttt{hal\_i2c\_start(addr\_rw)} die \emph{fertige}
8-Bit-Form: die 7-Bit-Adresse um eins nach links geschoben, das unterste Bit ist R/W.
Aus \texttt{0x48} wird so \texttt{(0x48 << 1) | 0} = \texttt{0x90} zum Schreiben,
\texttt{0x91} zum Lesen. Verrechnet man sich hier um dieses eine Bit, antwortet das
Gerät mit NACK --- und man sucht an der völlig falschen Stelle.
\end{hinweis}

## Clock Stretching: der Slave bittet um Zeit

I²C hat einen eleganten Mechanismus, wenn ein Slave nicht Schritt hält: Er darf *SCL
selbst auf low halten*, nachdem der Master den Takt losgelassen hat. Weil SCL open-drain
ist (nur low gewinnt), *wartet* der Master dann automatisch, bis der Slave SCL wieder
freigibt. Das nennt man *clock stretching* --- der Slave ,,dehnt`` den Takt, um Zeit zu
gewinnen, etwa während eine Messung läuft oder ein EEPROM schreibt.

\begin{hinweis}[Clock Stretching bricht Bit-Banging]
Wer I²C von Hand nachbaut (Bit-Banging, Kapitel 59), muss nach dem Freigeben von SCL
\emph{nachsehen}, ob SCL auch wirklich high geworden ist --- und sonst warten. Vergisst man
das, taktet der Master über einen noch arbeitenden Slave hinweg und liest Müll.
Hardware-I²C-Module erledigen das Warten selbst; die weiche Nachbildung muss es bewusst
tun. Es ist der Grund, warum sauberes Bit-Bang-I²C überraschend kniffelig ist.
\end{hinweis}

## Mehrere Master: Arbitrierung ohne Kollision

I²C erlaubt sogar *mehrere Master* an einem Bus --- und löst Kollisionen elegant über
dieselbe open-drain-Eigenschaft. Beginnen zwei Master gleichzeitig zu senden, schreibt
jeder seine Bits und *liest zugleich die Leitung mit*. Schreibt Master A eine 1 (lässt
SDA los, Pull-up zieht high), Master B aber eine 0 (zieht low), dann *gewinnt low* --- und
Master A *sieht* auf der Leitung eine 0, obwohl er eine 1 wollte. Daran erkennt er: ,,Ich
habe verloren`` --- und zieht sich sofort zurück, ohne dass ein Byte verloren geht. Der
Gewinner merkt von alledem nichts und sendet ungestört weiter. Diese *verlustfreie
Arbitrierung* ist eine der schönsten Ideen der Bus-Technik.

\begin{aufgabe}[Einen Registerwert aus einem I²C-Sensor lesen]
Ein Temperatursensor hat die 7-Bit-Adresse \texttt{0x48}. Man liest sein Temperatur-
register (Registerzeiger \texttt{0x00}) in zwei Phasen: erst dem Sensor \emph{schreiben},
welches Register man will, dann von ihm \emph{lesen}. Skizzieren Sie die Folge aus START,
Adressen, ACK und STOP mit der HAL. Warum braucht man \emph{zwei} START-Bedingungen (die
zweite ein ,,repeated start``) und nicht einen STOP dazwischen?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
hal_i2c_start((0x48<<1)|0);   /* START + Schreibadresse 0x90 */
hal_i2c_write(0x00);          /* Registerzeiger: "ich will Register 0" */
hal_i2c_start((0x48<<1)|1);   /* REPEATED START + Leseadresse 0x91 */
uint8_t hi = hal_i2c_read(1); /* erstes Byte lesen, mit ACK (noch eins folgt) */
uint8_t lo = hal_i2c_read(0); /* zweites Byte lesen, mit NACK (letztes Byte) */
hal_i2c_stop();               /* STOP */
\end{verbatim}
Der ,,repeated start`` (ein zweiter START \emph{ohne} vorherigen STOP) ist entscheidend:
Ein STOP gäbe den Bus frei, und in einem System mit mehreren Mastern könnte ein anderer
sich dazwischendrängen --- dann läse man das Register eines fremden Zugriffs. Der repeated
start \emph{hält den Bus die ganze Zeit belegt} und verbindet ,,sag, welches Register`` und
,,lies es`` zu einer untrennbaren Transaktion. Beachten Sie auch das ACK/NACK beim Lesen:
Der Master quittiert jedes Byte, das noch \emph{nicht} das letzte ist, mit ACK; das
\emph{letzte} mit NACK --- so sagt er dem Slave ,,genug, hör auf zu senden``.
\end{loesung}

Mit I²C haben wir das Gegenstück zu SPI: wenige Leitungen, viel Protokoll. Beide
Busse nutzen dedizierte Hardware im Chip. Der nächste Bus kommt mit noch weniger aus ---
einem einzigen Draht --- und zeigt uns dafür eine Kunst, die wir bisher gemieden haben:
das Protokoll zu Fuß zu bauen, Bit für Bit und Mikrosekunde für Mikrosekunde.
