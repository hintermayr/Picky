# 57 SPI im Detail: vier Drähte, volle Fahrt

\epigraph{„Ein gemeinsamer Takt macht aus zwei Fremden ein eingespieltes Paar.“}{--- Mammut}

Wo die UART ohne Takt auskommen muss und darum auf exakte Uhren angewiesen ist, geht SPI
den umgekehrten Weg: Der Master *sendet den Takt mit*. Das macht SPI einfach, schnell und
genügsam --- und zum Lieblingsbus für Displays, Speicher, Sensoren und Funkmodule.
Kapitel 26 hat SPI benutzt; hier sehen wir die vier Drähte, die vier Modi und die
Stolpersteine der Mehrfach-Beschaltung.

## Die vier Leitungen

SPI (*Serial Peripheral Interface*) braucht im Kern vier Signale:

- **SCK** --- der Takt, immer vom Master erzeugt. Jede Taktflanke schiebt ein Bit.
- **MOSI** --- *Master Out, Slave In*: Daten vom Master zum Slave.
- **MISO** --- *Master In, Slave Out*: Daten vom Slave zum Master.
- **CS** (oder SS) --- *Chip Select*: wählt den Slave aus, meist *low-aktiv*.

Das Elegante: MOSI und MISO laufen *gleichzeitig*. Mit jeder Taktflanke schiebt der
Master ein Bit hinaus *und* liest eines herein --- Senden und Empfangen in einem. SPI ist
von Natur aus *voll-duplex*.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=10mm,
  chip/.style={draw=pickyAccent, line width=0.9pt, rounded corners=3pt, fill=codeBg,
               minimum width=24mm, minimum height=18mm, align=center},
  sig/.style={pickyGray}]
  \node[chip] (m) {\textbf{Master}\\{\scriptsize (PIC)}};
  \node[chip, right=34mm of m] (s) {\textbf{Slave}\\{\scriptsize (Sensor)}};
  \draw[-{Stealth[length=1.6mm]}, pickyAccentD] (m.north east) ++(0,-2mm) -- node[above,sig]{SCK} ++(34mm,0);
  \draw[-{Stealth[length=1.6mm]}, pickyAccentD] (m.east) -- node[above,sig]{MOSI} ++(34mm,0);
  \draw[{Stealth[length=1.6mm]}-, pickyAccent] (m.south east) ++(0,2mm) -- node[below,sig]{MISO} ++(34mm,0);
  \draw[-{Stealth[length=1.6mm]}, pickyGray] (m.south east) ++(0,-1mm) -- node[below,sig]{\textoverline{CS}} ++(34mm,0);
\end{tikzpicture}
\caption{Die vier SPI-Leitungen. Der Master treibt SCK, MOSI und \textoverline{CS}; der Slave antwortet auf MISO --- alles gleichzeitig.}
\end{figure}

## Die vier Modi: CPOL und CPHA

Der häufigste SPI-Stolperstein ist der *Modus*. Zwei Bits legen fest, *wann* genau ein
Bit gültig ist:

- **CPOL** (*clock polarity*) --- ruht der Takt auf *low* (CPOL=0) oder auf *high*
  (CPOL=1)?
- **CPHA** (*clock phase*) --- wird das Bit auf der *ersten* Flanke übernommen (CPHA=0)
  oder auf der *zweiten* (CPHA=1)?

Vier Kombinationen ergeben die *Modi 0 bis 3*. Master und Slave müssen denselben Modus
verwenden --- sonst tastet der eine ab, wenn der andere gerade umschaltet, und man liest
Unsinn.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.7]
  \def\hi{1} \def\lo{0}
  % SCK Modus 0: ruht low, Abtastung auf steigender Flanke
  \node[pickyGray] at (-0.9,0.5) {SCK};
  \draw[pickyAccentD, line width=1pt]
    (0,\lo)--(0.5,\lo)--(0.5,\hi)--(1,\hi)--(1,\lo)--(1.5,\lo)--(1.5,\hi)--(2,\hi)--(2,\lo)
    --(2.5,\lo)--(2.5,\hi)--(3,\hi)--(3,\lo)--(3.5,\lo)--(3.5,\hi)--(4,\hi)--(4,\lo)--(4.3,\lo);
  % MOSI Datenbits
  \node[pickyGray] at (-0.9,-1.3) {MOSI};
  \draw[pickyAccent, line width=1pt]
    (0,-1.8)--(0,-0.8)--(1,-0.8)--(1,-1.8)--(2,-1.8)--(2,-0.8)--(3,-0.8)--(3,-1.8)--(4,-1.8);
  \node[pickyAccent] at (0.5,-0.55){1}; \node[pickyAccent] at (1.5,-2.05){0};
  \node[pickyAccent] at (2.5,-0.55){1}; \node[pickyAccent] at (3.5,-2.05){0};
  % Abtastpfeile an steigenden Flanken
  \foreach \x in {0.5,1.5,2.5,3.5}
    \draw[-{Stealth[length=1.4mm]}, pickyGray] (\x,-2.4)--(\x,-1.9);
  \node[pickyGray] at (6.0,-2.6) {\scriptsize $\uparrow$ Abtastung (Modus 0: steigende Flanke)};
\end{tikzpicture}
\caption{SPI-Modus 0: Takt ruht low, jedes Bit wird auf der steigenden Flanke übernommen. MOSI muss \emph{vor} der Flanke stabil liegen.}
\end{figure}

\begin{hinweis}[Der Modus steht im Datenblatt --- immer nachschlagen]
Welchen Modus ein Slave verlangt, steht in seinem Datenblatt, oft als ,,SPI Mode 0`` oder
über ein Timing-Diagramm mit CPOL/CPHA. Rät man falsch, zeigt sich das tückisch: Manche
falsche Modi liefern \emph{fast} richtige Daten (nur um ein Bit verschoben), andere nur
Müll. Beim ersten Kontakt mit einem neuen Baustein ist der Modus das Erste, was man prüft
--- noch vor der Taktrate.
\end{hinweis}

## Mehrere Slaves: ein CS je Teilnehmer

SCK, MOSI und MISO teilen sich *alle* Slaves an einem Bus. Was einen bestimmten Slave
anspricht, ist allein sein *CS*. Darum bekommt jeder Slave seine *eigene* CS-Leitung von
einem eigenen GPIO des Masters:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize,
  chip/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
               minimum width=18mm, minimum height=9mm, align=center}]
  \node[chip, minimum height=22mm] (m) at (0,0) {\textbf{Master}};
  \node[chip] (s1) at (4.2,1.3) {Slave A};
  \node[chip] (s2) at (4.2,-0.1) {Slave B};
  \node[chip] (s3) at (4.2,-1.5) {Slave C};
  % gemeinsamer Bus (SCK/MOSI/MISO) als senkrechte Sammelschiene
  \draw[pickyGray, line width=0.8pt] (1.6,1.6) -- (1.6,-1.8);
  \draw[pickyGray] (m.east) ++(0,0.6) -- (1.6,0.6);
  \draw[pickyGray] (1.6,1.3) -- (s1.west);
  \draw[pickyGray] (1.6,-0.1) -- (s2.west);
  \draw[pickyGray] (1.6,-1.5) -- (s3.west);
  \node[pickyGray, font=\scriptsize] at (2.0,2.0) {SCK/MOSI/MISO (gemeinsam)};
  % getrennte CS vom Master zu jedem Slave
  \draw[-{Stealth[length=1.4mm]}, pickyAccentD] (m.east)++(0,-0.3) to[out=-20,in=200] (s1.south);
  \draw[-{Stealth[length=1.4mm]}, pickyAccentD] (m.east)++(0,-0.6) to[out=-20,in=200] (s2.south);
  \draw[-{Stealth[length=1.4mm]}, pickyAccentD] (m.east)++(0,-0.9) to[out=-20,in=200] (s3.south);
  \node[pickyAccentD, font=\scriptsize] at (2.6,-2.2) {je eigene \textoverline{CS}};
\end{tikzpicture}
\caption{Drei Slaves teilen Takt und Daten; jeder hat seine eigene \textoverline{CS}. Der Master zieht genau eine \textoverline{CS} auf low --- und nur dieser Slave hört zu.}
\end{figure}

Der Ablauf einer Übertragung ist damit stets derselbe: CS des Ziels auf *low* ziehen,
die Bytes takten (senden/empfangen zugleich), CS wieder auf *high*. Solange CS high ist,
hält der Slave seine MISO-Leitung hochohmig (*tri-state*) und stört die anderen nicht ---
genau das erlaubt den gemeinsamen Bus.

\begin{hinweis}[CS ist Firmware-Sache, nicht Hardware-Magie]
Anders als bei I²C gibt es in SPI \emph{keine} Adressierung im Protokoll --- die Auswahl
geschieht rein über die CS-Leitungen, und die schaltet \emph{Ihre Firmware} als
gewöhnliche GPIOs. Vergisst man, CS vor der Übertragung zu ziehen oder danach wieder
loszulassen, schweigt der Slave oder zwei Slaves reden gleichzeitig auf MISO. Das
bewusste Einrahmen jeder Übertragung mit CS-low \dots CS-high ist Disziplin, die die HAL
dem Anwender überlässt.
\end{hinweis}

## Warum SPI so schnell ist

SPI kennt keine Adressierung, keine Bestätigung, keine Rahmenbits --- nur nackte Bits im
Takt des Masters. Diese Schlichtheit macht es schnell: Taktraten von vielen Megahertz
sind üblich, zehnfach schneller als typisches I²C. Der Preis sind die vielen Leitungen
(vier plus je eine CS) und das Fehlen jeder Fehlerprüfung --- SPI *vertraut* der kurzen,
sauberen Verbindung. Für ein Display oder einen Flash-Speicher auf derselben Platine ist
das genau richtig.

\begin{aufgabe}[Einen SPI-Flash auslesen]
Ein SPI-Flash-Speicher liefert auf das Kommando \texttt{0x9F} (,,Read ID``) drei
Antwortbytes: Hersteller, Typ, Kapazität. Skizzieren Sie den Ablauf mit der HAL
(\texttt{hal\_spi\_transfer}): Wann ziehen Sie CS, welche Bytes senden Sie, wie lesen Sie
die Antwort --- und warum senden Sie zum \emph{Lesen} der drei Antwortbytes trotzdem
etwas (nämlich \texttt{0x00})?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
cs_low();
hal_spi_transfer(0x9F);            /* Kommando senden; Antwort hier egal */
uint8_t hersteller = hal_spi_transfer(0x00);  /* Dummy senden, Antwort lesen */
uint8_t typ        = hal_spi_transfer(0x00);
uint8_t kapazitaet = hal_spi_transfer(0x00);
cs_high();
\end{verbatim}
Der Schlüssel ist die Doppelnatur von \texttt{hal\_spi\_transfer}: Jeder Aufruf schiebt
\emph{gleichzeitig} ein Byte hinaus und liest eines herein (voll-duplex). Um die drei
Antwortbytes zu \emph{lesen}, muss der Master trotzdem den Takt erzeugen --- und Takt
erzeugen heißt in SPI, Bits auf MOSI schieben. Also sendet man ,,Füllbytes`` (\texttt{0x00},
der Slave ignoriert sie), nur um den Takt zu treiben, und erntet dabei auf MISO die
Antwort. ,,Zum Lesen muss man senden`` --- dieser scheinbar paradoxe Satz ist das Herz
von SPI. CS umschließt die ganze Transaktion: einmal low davor, einmal high danach, nie
dazwischen.
\end{loesung}

SPI ist schnell, weil es schlicht ist --- es kauft Tempo mit Leitungen. Der nächste Bus
kehrt den Handel um: I²C spart Leitungen und kauft das mit Protokoll. Zwei Drähte für
beliebig viele Teilnehmer --- sehen wir nach, wie das geht.
