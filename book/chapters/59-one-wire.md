# 59 1-Wire: ein Draht für alles

\epigraph{„Wenn dir nur ein Draht bleibt, wird die Zeit selbst zur Sprache.“}{--- Mammut}

I²C kam mit zwei Drähten aus; *1-Wire* kommt mit *einem* aus --- und überträgt darüber
sogar seine Versorgung. Der berühmteste Vertreter ist der Temperatursensor DS18B20, den
man an einen einzigen Pin hängt. Das ist nur möglich, weil 1-Wire die Information nicht
in Pegeln, sondern in *Zeitdauern* codiert. Dieses Kapitel baut das Protokoll zu Fuß ---
und führt damit zugleich in die Kunst des *Bit-Banging* ein: ein Protokoll allein mit
GPIO und präziser Zeit nachzubilden.

## Die Idee: Pegel sind billig, Zeit ist die Botschaft

Bei 1-Wire ruht die eine Leitung (open-drain mit Pull-up, wie bei I²C) auf *high*. Jede
Kommunikation beginnt damit, dass jemand sie kurz auf *low* zieht. Was ein Bit bedeutet,
hängt allein davon ab, *wie lange* das Low dauert --- gemessen in Mikrosekunden. Der eine
Draht trägt so Takt, Daten und Richtung in einem, codiert über die Zeit.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  \def\hi{1} \def\lo{0}
  % "1"-Slot: kurzer low-Puls
  \node[pickyGray] at (-0.9,0.5) {,,1``};
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(0,\lo)--(0.3,\lo)--(0.3,\hi)--(2,\hi);
  \draw[decorate,decoration={brace,amplitude=2pt},pickyGray] (0,-0.2)--(0.3,-0.2) node[midway,below,pickyGray]{\scriptsize kurz ($\sim$6\,µs)};
  % "0"-Slot: langer low-Puls
  \node[pickyGray] at (3.1,0.5) {,,0``};
  \draw[pickyAccentD, line width=1pt]
    (4,\hi)--(4,\lo)--(5.5,\lo)--(5.5,\hi)--(6,\hi);
  \draw[decorate,decoration={brace,amplitude=2pt},pickyGray] (4,-0.2)--(5.5,-0.2) node[midway,below,pickyGray]{\scriptsize lang ($\sim$60\,µs)};
  \draw[-{Stealth[length=1.4mm]},pickyAccent] (0.6,1.5)--(0.6,1.05) node[above,pickyAccent,yshift=4mm]{\scriptsize Master tastet hier ab};
  \draw[-{Stealth[length=1.4mm]},pickyAccent] (4.6,1.5)--(4.6,0.05);
\end{tikzpicture}
\caption{Ein Zeitschlitz von $\sim$60\,µs: Ein kurzer Low-Puls meint ,,1``, ein langer ,,0``. Der Master liest in einem festen Fenster nach Beginn des Schlitzes.}
\end{figure}

## Der Reset: wer ist da?

Jede Transaktion beginnt mit einem *Reset-Puls*: Der Master zieht die Leitung für eine
vergleichsweise lange Zeit (etwa 480\,µs) auf low und lässt dann los. Ist ein Gerät am
Bus, antwortet es mit einem *Präsenzpuls* --- es zieht die Leitung selbst kurz auf low.
Sieht der Master dieses Low, weiß er: ,,Jemand ist da.`` Bleibt die Leitung high, ist der
Bus leer.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.8]
  \def\hi{1} \def\lo{0}
  \draw[pickyAccentD, line width=1pt]
    (0,\hi)--(0,\lo)--(2.4,\lo)       % Master-Reset ~480us (gestaucht)
    --(2.4,\hi)--(3.1,\hi)            % Master laesst los, kurze Erholung
    --(3.1,\lo)--(4.3,\lo)            % Slave zieht: Praesenzpuls
    --(4.3,\hi)--(5.3,\hi);
  \node[pickyGray] at (1.2,-0.4) {Master zieht (Reset)};
  \node[pickyAccent] at (3.7,-0.4) {Slave: Präsenz};
  \draw[-{Stealth[length=1.4mm]},pickyAccent] (3.7,1.5)--(3.7,0.05);
\end{tikzpicture}
\caption{Reset und Präsenz: Der Master zieht lang auf low; ein vorhandenes Gerät antwortet mit einem eigenen Low-Puls --- der Handschlag von 1-Wire.}
\end{figure}

## Bit-Banging: das Protokoll zu Fuß

1-Wire-Hardware gibt es kaum --- man baut das Protokoll fast immer *in Software* nach, als
*Bit-Banging*. Das Rezept ist entwaffnend einfach und zugleich anspruchsvoll, weil es auf
Mikrosekunden ankommt. Ein Bit *schreiben* heißt: Leitung low ziehen, eine genau bemessene
Zeit warten, loslassen. Ein Bit *lesen* heißt: kurz low ziehen (den Schlitz eröffnen),
loslassen, nach einem festen Moment die Leitung abtasten.

```c
/* Grundbausteine -- Zeiten in Mikrosekunden, gerätespezifisch */
void ow_write_bit(uint8_t bit) {
    HAL_PIN_OUTPUT(OW, OWPIN);
    HAL_PIN_WRITE(OW, OWPIN, 0);     /* Leitung low: Schlitz beginnt */
    if (bit) { hal_delay_us(6);  HAL_PIN_INPUT(OW, OWPIN); hal_delay_us(64); }
    else     { hal_delay_us(60); HAL_PIN_INPUT(OW, OWPIN); hal_delay_us(10); }
}

uint8_t ow_read_bit(void) {
    uint8_t b;
    HAL_PIN_OUTPUT(OW, OWPIN);
    HAL_PIN_WRITE(OW, OWPIN, 0);     /* Schlitz eröffnen */
    hal_delay_us(6);
    HAL_PIN_INPUT(OW, OWPIN);        /* loslassen, Slave darf nun ziehen/freigeben */
    hal_delay_us(9);
    b = HAL_PIN_READ(OW, OWPIN);     /* im Fenster abtasten */
    hal_delay_us(55);
    return b;
}
```

Man sieht: Der ganze ,,Treiber`` ist eine Abfolge aus *Pegel setzen* und *genau warten*.
Die Richtung der Leitung wechselt ständig zwischen Ausgang (ziehen) und Eingang
(abtasten/freigeben) --- genau das verlangt ein open-drain-Draht. Aus diesen zwei
Bausteinen setzt man dann `ow_write_byte` und `ow_read_byte` zusammen (acht Bits, LSB
zuerst) und darauf die Gerätebefehle.

\begin{hinweis}[Bit-Banging und die Tyrannei der Zeit]
Bit-Banging lebt und stirbt mit der Zeitgenauigkeit. Die Fenster von 1-Wire sind eng ---
wenige Mikrosekunden Spiel. Ein \emph{Interrupt}, der mitten im Schlitz zuschlägt und die
CPU für 30\,µs entführt, zerstört das Bit. Darum sperrt man während zeitkritischer
1-Wire-Sequenzen oft kurz die Interrupts (Kapitel 22) und verlässt sich auf eine
geeichte \texttt{hal\_delay\_us}. Dieselbe Vorsicht gilt für jedes Bit-Bang-Protokoll:
Weiche Protokolle sind Zeit-Protokolle, und Zeit duldet keinen Störenfried.
\end{hinweis}

## Die ROM-Adresse: viele an einem Draht

Jedes 1-Wire-Gerät trägt eine weltweit eindeutige 64-Bit-*ROM-Kennung*. Darüber kann ein
Master mehrere Geräte am selben Draht einzeln ansprechen (*Match ROM*) oder, bei nur einem
Gerät, die Adressierung überspringen (*Skip ROM*). Es gibt sogar einen raffinierten
*Such-Algorithmus*, mit dem der Master alle Kennungen am Bus herausfindet, obwohl alle
auf demselben Draht antworten --- er nutzt dazu die open-drain-Logik ganz ähnlich der
I²C-Arbitrierung.

\begin{aufgabe}[Eine Temperaturmessung mit dem DS18B20 planen]
Der DS18B20 misst Temperatur auf diesen Befehl hin: Reset/Präsenz, \texttt{Skip ROM}
(\texttt{0xCC}), \texttt{Convert T} (\texttt{0x44}) --- dann \emph{wartet} er, bis die
Wandlung fertig ist. Danach: erneut Reset, \texttt{Skip ROM}, \texttt{Read Scratchpad}
(\texttt{0xBE}), zwei Bytes lesen. Skizzieren Sie die Byte-Folge --- und erklären Sie,
warum man \emph{zwischen} ,,Convert T`` und dem Auslesen warten muss und wie man erkennt,
dass die Wandlung fertig ist.
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
ow_reset();  ow_write_byte(0xCC);  ow_write_byte(0x44);   /* Wandlung starten */
/* ... warten, bis fertig ... */
ow_reset();  ow_write_byte(0xCC);  ow_write_byte(0xBE);
uint8_t lo = ow_read_byte();
uint8_t hi = ow_read_byte();
int16_t roh = ((int16_t)hi << 8) | lo;   /* Temperatur in 1/16 Grad */
\end{verbatim}
Die Wandlung dauert spürbar lang --- beim DS18B20 bis zu 750\,ms bei voller Auflösung.
Liest man zu früh aus, bekommt man den \emph{alten} Wert. Zwei Wege, das Ende zu erkennen:
Entweder man wartet schlicht die maximale Wandlungszeit ab (einfach, aber langsam), oder
man nutzt den eleganteren 1-Wire-Trick: Nach ,,Convert T`` hält der Sensor die Leitung
auf \emph{low}, solange er rechnet, und lässt sie auf \emph{high}, sobald er fertig ist
(\emph{read-time-slot polling}). Der Master liest also wiederholt ein Bit; wird es 1, ist
die Messung fertig. Das spart Zeit, wenn die Wandlung früher endet --- und zeigt noch
einmal, wie 1-Wire \emph{alles} über den einen Draht und die Zeit regelt.
\end{loesung}

Mit 1-Wire haben wir gelernt, ein Protokoll aus GPIO und Mikrosekunden selbst zu bauen.
Vom sparsamsten Bus wenden wir uns nun dem robustesten zu --- einem, der für das Auto und
die Fabrik erfunden wurde und noch dort funktioniert, wo elektrisches Chaos herrscht: dem
CAN-Bus.
