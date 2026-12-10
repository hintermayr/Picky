# 34 Portabel schreiben: die Picky-HAL

\epigraph{„Eine gute Abstraktion verschweigt nicht, was darunter geschieht --- sie ordnet es nur.“}{--- Mammut}

Durch das ganze Buch zog sich eine Behauptung: Dasselbe C läuft auf allen Familien,
nur die Register unterscheiden sich. Die *Hardware-Abstraktionsschicht* --- die
Picky-HAL --- macht diese Behauptung wahr. Als Krönung des fünften Teils öffnen wir
sie und sehen nach, wie sie gebaut ist. Denn eine HAL zu *benutzen* ist leicht; sie zu
*verstehen* macht einen zum besseren Firmware-Entwickler.

## Das Problem, das die HAL löst

Wir haben in Teil V gesehen: Ein GPIO-Bein heißt überall `TRISx`/`LATx`/`PORTx` --- aber
auf dem PIC16 ist es 8 Bit breit, auf dem dsPIC 16 Bit mit Einzelbits wie `_TRISB0`,
auf dem PIC32 32 Bit mit Helfern wie `LATxSET`. Schriebe man Anwendungscode direkt
gegen diese Register, wäre er an eine Familie gekettet. Die HAL legt eine *einheitliche
Fassade* darüber: oben sprechende, familienübergreifende Funktionen und Makros, unten
--- hinter `#if`-Weichen --- der jeweils richtige Registerzugriff.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  layer/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
                minimum width=66mm, minimum height=10mm, align=center},
  app/.style={layer, fill=pickyAccent!14},
  hal/.style={layer, fill=codeBg},
  hw/.style={layer, fill=white}]
  \node[app] (app) {\textbf{Ihr Programm} \;:\; \texttt{HAL\_PIN\_TOGGLE(B,0)}};
  \node[hal, below=of app] (hal) {\textbf{Picky-HAL} \;:\; \texttt{\#if}-Weiche je Familie};
  \node[hw, below=of hal, xshift=-22mm, minimum width=20mm] (a) {PIC16\\{\scriptsize LATB}};
  \node[hw, below=of hal, minimum width=20mm] (b) {dsPIC\\{\scriptsize LATB (16)}};
  \node[hw, below=of hal, xshift=22mm, minimum width=20mm] (c) {PIC32\\{\scriptsize LATB (32)}};
  \draw[-{Stealth[length=2mm]}, pickyGray] (app) -- (hal);
  \draw[-{Stealth[length=2mm]}, pickyGray] (hal) -- (a);
  \draw[-{Stealth[length=2mm]}, pickyGray] (hal) -- (b);
  \draw[-{Stealth[length=2mm]}, pickyGray] (hal) -- (c);
\end{tikzpicture}
\caption{Die HAL als Zwischenschicht: eine Fassade oben, drei Registerwelten unten.}
\end{figure}

## Die drei Familiengruppen

Die HAL fasst die Familien in drei Gruppen zusammen, nach Wortbreite --- genau der
Ordnung aus Kapitel 5. In der zentralen Kopfdatei `hal.h` geschieht das mit dem
Präprozessor (Kapitel 17):

```c
#if   defined(PICKY_FAMILY_PIC32) || defined(PICKY_FAMILY_PIC32C)
  #define PICKY_32BIT 1
#elif defined(PICKY_FAMILY_PIC24) || defined(PICKY_FAMILY_DSPIC)
  #define PICKY_16BIT 1
#else
  #define PICKY_8BIT  1
#endif
```

Welches `PICKY_FAMILY_*` gilt, gibt Picky beim Bauen über `-D` vor (Kapitel 6). Daraus
leitet die HAL die Gruppe ab, und jede Peripherie-Quelle (`hal_uart.c`, `hal_adc.c`
\dots) hat je einen Zweig pro Gruppe. So trägt *eine* Quelldatei den Code für drei
Welten, und der Präprozessor wählt beim Bauen genau einen aus --- die anderen
verschwinden, bevor der Compiler sie sieht.

## GPIO als Lehrstück

Am klarsten sieht man das Prinzip am GPIO. Die HAL definiert das Umschalten eines Beins
als Makro, das den Portbuchstaben per *Token-Verkettung* (`##`) in den Registernamen
einbaut:

```c
#define HAL_PIN_TOGGLE(p, b)  (HAL_WREG(p) ^= (1u << (b)))
```

Das `HAL_WREG(p)` löst sich je nach Familie auf: Auf den meisten PICs ist es `LAT##p`
(also `LATB`, wenn `p` gleich `B` ist), auf ganz alten Mid-Range-Chips ohne Latch-
Register `PORT##p`. Der Rest ist der Kipp-Handgriff aus Kapitel 12 --- ein XOR mit einer
Maske. Was wie Zauberei aussieht (`HAL_PIN_TOGGLE(B, 0)` funktioniert überall), ist in
Wahrheit nur sorgfältige Textarbeit des Präprozessors plus ein `#if` für die
Registerbreite.

\begin{hinweis}[Warum Makros statt Funktionen?]
GPIO-Makros statt Funktionen sind Absicht: Ein Makro wird zur Übersetzungszeit zum
nackten Registerzugriff aufgelöst --- auf dem PIC16 also zu einem einzigen
\texttt{BSF}/\texttt{BCF}/\texttt{BTG}-Befehl (Kapitel 30), ohne den Aufwand eines
Funktionsaufrufs (Stapel, Rücksprung, Kapitel 14). Für die zeitkritischsten,
häufigsten Handgriffe wählt die HAL darum Makros. Für größere Operationen (UART, ADC
\dots) nimmt sie echte Funktionen, deren Aufruf-Aufwand gegenüber der Arbeit nicht
ins Gewicht fällt.
\end{hinweis}

## Nur laden, was der Chip hat

Ein feines Detail: Nicht jeder Chip hat jede Peripherie. Ein winziger PIC ohne I²C-Modul
soll gar nicht erst versuchen, `hal_i2c.c` zu übersetzen. Darum wählt Picky die
HAL-Quelldateien passend zum Gerät aus --- den Kern immer, und je ein Modul pro
Peripherie, die das Gerät laut seiner Beschreibung besitzt. So bleibt der Build
schlank und bricht nicht an Registern, die es auf diesem Chip gar nicht gibt.

\begin{werkstatt}[Aufgabe: Eine HAL-Funktion gedanklich portieren]
Angenommen, Sie sollen der HAL eine Funktion \texttt{hal\_pin\_drive\_strong(p, b)}
hinzufügen, die (wo unterstützt) den Ausgangstreiber eines Beins auf hohen Strom
stellt. Überlegen Sie:

\begin{enumerate}
  \item Wo in der HAL gehört sie hin --- Makro oder Funktion, welche Datei?
  \item Wie strukturieren Sie den familienabhängigen Teil?
  \item Was tun Sie für eine Familie, die das Merkmal gar nicht kennt?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Einordnung.} Da das Register je Familie völlig anders heißt (und manche gar
keines haben), ist eine \emph{Funktion} mit \texttt{\#if}-Zweigen sauberer als ein
Makro --- etwa in \texttt{hal\_core.c} oder einem neuen \texttt{hal\_gpio.c}, deklariert
in \texttt{hal.h}.

\textbf{2. Struktur.} Derselbe Aufbau wie bei den bestehenden Modulen --- ein Zweig pro
Familiengruppe:

\begin{verbatim}
void hal_pin_drive_strong(...) {
#if   defined(PICKY_32BIT)
    /* PIC32: das passende Treiberstärke-Register setzen */
#elif defined(PICKY_16BIT)
    /* dsPIC/PIC24: dort heißt es anders ... */
#else
    /* 8-Bit: viele kennen es nicht -> siehe Punkt 3 */
#endif
}
\end{verbatim}

\textbf{3. Nicht unterstützt.} Für eine Familie ohne dieses Merkmal macht man die
Funktion zu einem bewussten \emph{Nichts} --- genau wie die HAL es bei
\texttt{HAL\_PIN\_PULLUP} auf Chips ohne interne Pull-ups tut
(\texttt{((void)0)}). So bleibt der Anwendungscode portabel: Er darf die Funktion
überall aufrufen; wo das Merkmal fehlt, geschieht eben nichts, statt dass der Build
bricht. Diese Haltung --- \emph{eine einheitliche Schnittstelle, auch wenn darunter mal
nichts passiert} --- ist das Geheimnis jeder guten HAL. Sie verspricht dem Anwender
ein verlässliches Vokabular und trägt die Unterschiede der Hardware im Verborgenen.
\end{loesung}

Damit endet der fünfte Teil. Wir kennen nun jede Familie von innen und verstehen, wie
die HAL sie zu einem portablen Ganzen fügt. Die Theorie ist vollständig --- Zeit, sie
anzuwenden. Im sechsten Teil bauen wir richtige Projekte: Werkstätten, in denen alles
Gelernte zusammenfließt. Wir beginnen mit einem Klassiker, der GPIO, Timer und sauberes
Entprellen vereint --- dem Lauflicht mit Taster.
