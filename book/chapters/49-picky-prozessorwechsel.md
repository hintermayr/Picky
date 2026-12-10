# 49 Den Prozessor wechseln

\epigraph{„Der beste Code ist der, den du nicht noch einmal schreiben musst, wenn sich die Hardware ändert.“}{--- Mammut}

Hier läuft alles zusammen, was dieses Buch über Portabilität behauptet hat. Ein
Projekt, geschrieben gegen die Picky-HAL, soll auf einem anderen Controller weiter
laufen --- idealerweise, ohne dass Sie den Anwendungscode anfassen. Vom winzigen
PIC16 zum dicken PIC32, ja sogar hinüber zur ARM-Welt der PIC32C. In diesem Kapitel
sehen wir, wie dieser Wechsel abläuft, was Picky dabei tut und wo die Grenzen liegen.

## Das Versprechen und seine Grundlage

Die Grundlage kennen wir aus Kapitel 34: Der Anwendungscode spricht nur die HAL an ---
`hal_uart_init`, `HAL_PIN_TOGGLE`, `hal_adc_read`. Welche Register sich darunter
regen, entscheidet der Präprozessor anhand eines einzigen Schalters, den Picky beim
Bauen setzt: `-DPICKY_FAMILY_PIC16`, `...PIC18`, `...PIC24`, `...DSPIC`, `...PIC32`
oder `...PIC32C`.

Wechselt man die Ziel-MCU, wechselt Picky diesen Schalter. Dieselbe `main.c`, dieselben
HAL-Quellen --- aber ein anderer Zweig jeder `#if`-Weiche wird aktiv, und beim nächsten
Build entsteht Code für den neuen Chip. Das ist der ganze Zauber: nicht Magie zur
Laufzeit, sondern eine Entscheidung zur Übersetzungszeit.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=8mm,
  src/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
              fill=pickyAccent!14, minimum width=30mm, minimum height=9mm, align=center},
  t/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
              fill=codeBg, minimum width=24mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[src] (src) {dieselbe \texttt{main.c} + HAL};
  \node[t, below left=12mm and 6mm of src] (a) {PIC16\\{\scriptsize -D..\_PIC16}};
  \node[t, below=12mm of src] (b) {PIC32\\{\scriptsize -D..\_PIC32}};
  \node[t, below right=12mm and 6mm of src] (c) {PIC32C\\{\scriptsize -D..\_PIC32C}};
  \draw[arr] (src) -- (a);
  \draw[arr] (src) -- (b);
  \draw[arr] (src) -- (c);
\end{tikzpicture}
\caption{Ein Quelltext, drei Ziele --- der Familienschalter beim Bauen entscheidet.}
\end{figure}

## Der Wechsel in der Praxis

Konkret läuft ein Prozessorwechsel mit Picky so ab. Sie rufen *Compiler & Ziel-MCU
wählen* erneut auf und bestimmen den neuen Chip. Picky erkennt, dass sich das Gerät
geändert hat, und erledigt im Hintergrund mehrere Dinge:

1. Es schreibt die neue MCU und den passenden Compiler in `.picky/`.
2. Es stellt bei Bedarf das Flash-Werkzeug um --- für PIC24/dsPIC/PIC32/PIC32C auf
   `ipecmd`.
3. Es legt fehlende Projektdateien (`main.c`, HAL) für das neue Ziel an, falls sie noch
   nicht da sind.
4. **Es leert den Build-Ordner.** Darin lagen die Objektdateien der alten Familie ---
   übersetzt für eine andere Architektur, mit anderen Registern. Blieben sie liegen,
   könnte der Linker alte und neue Welt vermengen. Picky räumt sie weg, damit der erste
   Build nach dem Wechsel sauber von Grund auf neu entsteht.
5. Es stellt einen offenen Konfigurator auf das neue Gerät um.

Danach drücken Sie *Build* --- und dasselbe Programm läuft auf dem neuen Prozessor.

\begin{hinweis}[Warum der Build-Ordner geleert werden muss]
Eine \texttt{.o}-Datei trägt Maschinencode einer \emph{bestimmten} Architektur. Ein
für den PIC16 übersetztes \texttt{hal\_uart.o} ist auf einem PIC32 wertlos --- schlimmer,
es kann den Linker mit widersprüchlichen Symbolen verwirren. Darum ist das Leeren des
Build-Ordners beim Familienwechsel kein Luxus, sondern Notwendigkeit. Wer von Hand
zwischen Zielen wechselt, sollte dasselbe tun: erst aufräumen, dann neu bauen.
\end{hinweis}

## Was portabel bleibt --- und was nicht

So schön das Versprechen ist, es hat Grenzen, und ein ehrliches Buch benennt sie.

**Portabel bleibt** alles, was über die HAL-Schnittstelle läuft: GPIO, Verzögerungen,
UART, SPI, I²C, ADC, Timer, PWM, globale Interrupts. Schreiben Sie Ihre Anwendung
konsequent gegen diese Funktionen, überlebt sie den Wechsel fast unverändert.

**Nicht ohne Weiteres portabel** ist dreierlei:

- **Zahlen statt Namen.** Ein ADC-Kanal `3` sitzt auf verschiedenen Chips an
  verschiedenen Beinen. Die HAL nimmt die Kanalnummer entgegen, aber *welches Bein* das
  ist, hängt vom Gehäuse ab. Nach dem Wechsel kann derselbe Kanal physisch woanders
  liegen.
- **Ressourcengrenzen.** Ein Programm, das den Speicher eines PIC32 füllt, passt nicht
  in einen PIC16. Portabilität des Quelltextes heißt nicht Portabilität des
  Platzbedarfs.
- **Fuses und Takt.** Config-Bits und Taktquellen sind familienspezifisch. Der
  Konfigurator hilft, aber ein Wechsel verlangt, den Takt neu zu bedenken --- ein
  interner 8-MHz-Oszillator des PIC16 hat auf einem PIC32C kein genaues Gegenstück.

\begin{hinweis}[Direkter Registerzugriff ist die Fußangel]
Jede Zeile Anwendungscode, die ein Register direkt anfasst --- \texttt{LATB}, ein
SERCOM, ein PLL-Register ---, ist eine Kette an genau eine Familie. Das ist manchmal
nötig und völlig legitim. Aber wissen Sie dann, dass \emph{diese} Stelle beim Wechsel
Arbeit macht. Die Disziplin, solche Stellen zu kennzeichnen und zu bündeln, ist der
Unterschied zwischen „läuft nach dem Wechsel sofort“ und „sucht man einen Nachmittag“.
\end{hinweis}

## Eine Reise vom PIC16 zum PIC32C

Machen wir die Reise im Kopf. Ein Datenlogger (Kapitel 41) läuft auf einem PIC16: Er
liest über I²C einen Sensor, legt Werte im EEPROM ab und meldet sie über UART. Der
Code spricht nur die HAL an.

Jetzt soll er auf einen PIC32C umziehen --- mehr Speicher, schnellerer Kern, native
32-Bit-Arithmetik. Sie wählen den neuen Chip. Picky stellt auf XC32 und `ipecmd` um,
leert den Build-Ordner, setzt `-DPICKY_FAMILY_PIC32C`. Beim Bauen wählt jede HAL-Quelle
ihren ARM-Zweig: aus `TRISB`/`LATB` wird der PORT-Gruppenzugriff, aus der klassischen
I²C-Maschine wird ein SERCOM im I²C-Modus, aus der Zeitschleife ein SysTick-Zähler
(alles in Kapitel 50). Ihr `main.c` bleibt Wort für Wort gleich.

Was Sie neu bedenken: die Beine (jetzt über den Konfigurator als `PAxx/Funktion`), den
Takt (ARM-PLL statt PIC-Oszillator) und die Fuses des neuen Teils. Die *Logik* des
Loggers --- lesen, puffern, senden --- fassen Sie nicht an. Das ist der Gewinn.

\begin{werkstatt}[Ein Programm, zwei Prozessoren]
Nehmen Sie ein kleines HAL-Programm, das Sie verstehen (die serielle Konsole aus
Kapitel 36 eignet sich gut), und lassen Sie es auf zwei Familien laufen:

\begin{enumerate}
  \item Bauen und im Simulator prüfen für einen 8-Bit-PIC (SDCC/XC8).
  \item \emph{Compiler \& MCU wählen} auf einen PIC24 oder PIC32 ändern.
  \item Beobachten: Picky leert den Build-Ordner und stellt den Compiler um.
  \item Erneut bauen --- \emph{ohne} \texttt{main.c} zu ändern. Übersetzt es?
  \item Falls etwas hakt: Ist es wirklich die Logik, oder nur Takt/Beine/Fuses?
\end{enumerate}

Führen Sie Buch darüber, was Sie anfassen mussten. Fast immer ist es die Peripherie-
Zuordnung, nie die Programmlogik --- und genau das ist die Lektion dieses Kapitels.
\end{werkstatt}

Der Wechsel gelingt, weil die HAL die Familien unter einer Schnittstelle vereint. Am
weitesten entfernt von den klassischen PICs liegt die ARM-Welt der PIC32C --- und
gerade dass auch sie unter dieselbe Fassade passt, ist der strengste Test des
Versprechens. Ihr widmen wir das letzte Kapitel dieses Teils.
