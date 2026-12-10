# 89m Daten über den Draht: Byte-Reihenfolge und Verpackung

\epigraph{„Zwei Geräte, die dieselben Bits anders deuten, sind sich einig, dass sie uneinig sind.“}{--- Mammut}

Sobald zwei Geräte Daten austauschen --- über UART, SPI, CAN, Funk ---, müssen sie sich über die
*Verpackung* einig sein: In welcher Reihenfolge kommen die Bytes einer Zahl? Wie liegt eine
Struktur im Speicher? Diese Fragen wirken pedantisch, bis ein 16-Bit-Wert als 256-faches seiner
selbst ankommt. Dieses Kapitel klärt *Endianness*, *Alignment* und das saubere *Serialisieren* ---
und warum man Strukturen nicht einfach roh über den Draht schickt.

## Endianness: welches Byte zuerst?

Eine Zahl, die größer ist als ein Byte, besteht aus mehreren Bytes --- und es gibt zwei
Konventionen, in welcher Reihenfolge sie liegen:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \node at (-1.6,0.9) {Wert \texttt{0x1234}:};
  % big endian
  \node[pickyGray] at (-1.6,0.3) {Big-Endian};
  \draw (0,0) rectangle (1.2,0.6); \node at (0.6,0.3) {\texttt{0x12}};
  \draw (1.2,0) rectangle (2.4,0.6); \node at (1.8,0.3) {\texttt{0x34}};
  \node[pickyGray, font=\scriptsize] at (0.6,-0.3) {Adr.\ n}; \node[pickyGray, font=\scriptsize] at (1.8,-0.3) {n+1};
  % little endian
  \node[pickyGray] at (4.4-1.6,0.3) {Little-Endian};
  \draw (4,0) rectangle (5.2,0.6); \node at (4.6,0.3) {\texttt{0x34}};
  \draw (5.2,0) rectangle (6.4,0.6); \node at (5.8,0.3) {\texttt{0x12}};
  \node[pickyGray, font=\scriptsize] at (4.6,-0.3) {Adr.\ n}; \node[pickyGray, font=\scriptsize] at (5.8,-0.3) {n+1};
\end{tikzpicture}
\caption{Dieselbe Zahl \texttt{0x1234}, zwei Byte-Reihenfolgen: Big-Endian legt das höchstwertige Byte zuerst, Little-Endian das niederwertigste.}
\end{figure}

- **Big-Endian:** das *höchstwertige* Byte zuerst (an der niedrigsten Adresse) --- die ,,natürliche``
  Leserichtung, verbreitet in Netzwerkprotokollen (daher *network byte order*).
- **Little-Endian:** das *niederwertigste* Byte zuerst --- verbreitet in vielen Prozessoren.

Schickt ein Little-Endian-Gerät seine \texttt{0x1234} roh an ein Big-Endian-Gerät, liest dieses
\texttt{0x3412} --- einen völlig anderen Wert. Darum legt jedes Protokoll eine Byte-Reihenfolge
*fest*, und beide Seiten halten sich daran.

## Die Lösung: explizit serialisieren, nie roh kopieren

Der verführerische Fehler ist, eine Struktur einfach byteweise über den Draht zu schicken
(\texttt{memcpy} aus dem \texttt{struct} in den Sendepuffer). Das geht fast immer schief, aus *zwei*
Gründen: der Byte-Reihenfolge (oben) *und* dem *Alignment* --- der Compiler fügt zwischen die Felder
einer Struktur oft unsichtbare *Füllbytes* ein, damit jedes Feld günstig im Speicher liegt. Zwei
verschiedene Compiler (oder Chips) packen dieselbe Struktur unterschiedlich.

Die saubere Lösung ist, jedes Feld *von Hand und explizit* in einer festgelegten Reihenfolge in den
Puffer zu schreiben:

```c
/* uint16_t explizit als Big-Endian in den Puffer schreiben */
void put_u16_be(uint8_t *buf, uint16_t wert) {
    buf[0] = (uint8_t)(wert >> 8);    /* höherwertiges Byte zuerst */
    buf[1] = (uint8_t)(wert & 0xFF);  /* dann das niederwertige    */
}

/* und wieder herauslesen */
uint16_t get_u16_be(const uint8_t *buf) {
    return (uint16_t)((uint16_t)buf[0] << 8) | buf[1];
}
```

Dieser Code ist *unabhängig* von der Endianness und vom Alignment des Chips, auf dem er läuft ---
er definiert die Reihenfolge *selbst*, Byte für Byte. Genau das macht ihn portabel: Dasselbe
Protokoll funktioniert zwischen beliebigen Geräten (Kapitel 34, 71).

\begin{hinweis}[Niemals ein \texttt{struct} roh über den Draht]
Es ist verlockend und sieht sauber aus: \texttt{send(\&meine\_struct, sizeof(meine\_struct))}. Tu es
nicht. Es bricht, sobald die Gegenseite ein anderes Alignment, eine andere Endianness, eine andere
\texttt{int}-Breite oder einen anderen Compiler hat --- und das merkt man erst im Feld, beim
schwersten aller Fehler, dem sporadischen. Serialisiere \emph{immer} Feld für Feld in explizit
festgelegter Reihenfolge und Breite (\texttt{uint16\_t} etc., nie \texttt{int}). Der Mehraufwand von
ein paar Zeilen erspart Tage der Fehlersuche. Dieselbe Disziplin gilt für das Speichern in NVM, wenn
die Daten ein anderes Gerät oder eine andere Firmware-Version lesen soll (Kapitel 83).
\end{hinweis}

\begin{aufgabe}[Der halbierte Messwert]
Ein Gerät A (little-endian) sendet einen \texttt{uint16\_t}-Temperaturwert, indem es die Variable
roh kopiert: \texttt{memcpy(buf, \&temp, 2)}. Gerät B erwartet den Wert big-endian und liest ihn mit
\texttt{wert = (buf[0] << 8) | buf[1]}. A sendet 300 (\texttt{0x012C}). Welchen Wert liest B, und
wie behebt man das Problem richtig?
\end{aufgabe}

\begin{loesung}
\textbf{Was B liest:} A ist little-endian, legt \texttt{0x012C} also als Bytes \texttt{0x2C},
\texttt{0x01} in den Puffer (niederwertiges Byte zuerst). B liest big-endian:
\texttt{(0x2C << 8) | 0x01 = 0x2C01 = 11265}. Statt 300 kommt \textbf{11265} an --- völliger Unsinn,
weil die beiden Seiten die Byte-Reihenfolge verschieden deuten. \textbf{Richtige Behebung:} Nicht
etwa auf B die Bytes ,,zurückdrehen`` (das flickt nur diesen einen Fall und bricht beim nächsten
Feld). Stattdessen definiert das \emph{Protokoll} eine feste Reihenfolge --- sagen wir big-endian ---
und \emph{beide} Seiten halten sich daran: A \emph{serialisiert explizit} mit
\texttt{put\_u16\_be} (höherwertiges Byte zuerst: \texttt{0x01}, \texttt{0x2C}), B liest mit
\texttt{get\_u16\_be} --- und erhält \texttt{(0x01 << 8) | 0x2C = 0x012C = 300}. Der Fehler lag nicht
in B, sondern in A's rohem \texttt{memcpy}, das die Reihenfolge dem Zufall der CPU überließ.
\textbf{Die Lehre:} Rohes Kopieren einer Mehrbyte-Zahl über den Draht ist ein Fehler, auch wenn es
im Labor zwischen zwei gleichen Geräten zufällig klappt --- es bricht, sobald die Gegenseite anders
tickt. Explizite Serialisierung mit festgelegter Reihenfolge und Breite ist die einzige robuste
Lösung.
\end{loesung}

Byte-Reihenfolge und Verpackung sind die Grammatik der Kommunikation. Darauf baut ein echtes,
weitverbreitetes Protokoll auf, das all diese Fäden bündelt: Modbus, das Thema des nächsten
Kapitels.
