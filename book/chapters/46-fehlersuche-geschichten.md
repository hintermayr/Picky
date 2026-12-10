# 46 Geschichten aus der Fehlersuche

\epigraph{„Ein Bug ist keine Schande. Ein Bug ist eine Frage, die der Chip dir stellt --- und auf die er die Antwort schon kennt.“}{--- Mammut}

Wir sind am Ende der Reise. Sie können messen, steuern, anzeigen, aufzeichnen, prüfen
und aufräumen. Bleibt die eine Fähigkeit, die kein Kapitel allein lehrt und die doch
über Erfolg und Verzweiflung entscheidet: die *Fehlersuche*. Sie ist zur Hälfte Methode
und zur Hälfte Haltung. Dieses letzte Kapitel erzählt vier kleine Geschichten --- jede
ein echter, klassischer PIC-Fehler --- und destilliert daraus eine Methode, die bei jedem
Bug trägt.

## Die Methode: vom Symptom zur Ursache

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (s) {1. Beobachten\\{\scriptsize was genau?}};
  \node[box, right=8mm of s] (h) {2. Vermuten\\{\scriptsize eine Hypothese}};
  \node[box, right=8mm of h] (t) {3. Prüfen\\{\scriptsize ein Experiment}};
  \node[box, below=8mm of h] (f) {4. Eingrenzen\\{\scriptsize halbieren}};
  \draw[arr] (s) -- (h);
  \draw[arr] (h) -- (t);
  \draw[arr] (t.south) -- ++(0,-3mm) -| (f.east);
  \draw[arr] (f.west) -| (s.south);
\end{tikzpicture}
\caption{Die Fehlersuche ist eine Schleife: beobachten, eine Hypothese bilden, sie mit
einem Experiment prüfen, das Problem halbieren --- und von vorn, bis die Ursache feststeht.}
\end{figure}

Das Herz der Methode ist, zu *halbieren*: Teile das Problem in zwei Hälften und finde
heraus, in welcher der Fehler sitzt. So schrumpft selbst ein riesiges Programm in wenigen
Schritten auf die eine fehlerhafte Zeile. Und die eiserne Regel dazu: **Ändere immer nur
eine Sache und beobachte.** Wer drei Dinge gleichzeitig ändert und es läuft, weiß nicht,
welches es war.

## Geschichte 1: Die LED, die nicht blinkte

*Symptom:* Das erste Blinkprogramm lief, aber die LED blieb dunkel --- oder leuchtete
starr. *Hypothese nach Nachdenken:* Vielleicht stimmt der Takt nicht. *Prüfung:* Im
Simulator war die Verzögerung tausendfach zu lang. *Ursache:* `F_CPU` war auf 4 MHz
gesetzt, der Chip lief aber mit dem internen 31-kHz-Oszillator --- weil die
*Konfigurationsbits* den falschen Oszillator wählten (Kapitel 28).

```c
/* Die Verzögerungsmakros rechnen mit F_CPU. Stimmt der reale Takt nicht */
/* mit F_CPU überein, ist JEDE Zeit im Programm falsch -- oft um Faktor 100. */
#pragma config FOSC = INTOSC    /* interner Oszillator -- aber welcher Teiler? */
```

Die Lehre: Bei *jedem* Zeitproblem prüft man zuerst den Takt. Der Oszillator und seine
Konfigurationsbits sind die stille Ursache hinter unzähligen „es läuft zu langsam / zu
schnell / gar nicht“-Rätseln. Ein Programm kann perfekt sein --- wenn der Chip im falschen
Takt läuft, ist alles daneben.

## Geschichte 2: Die Variable, die sich nicht änderte

*Symptom:* Eine Zählvariable, die in einer Interrupt-Routine erhöht wurde, schien in der
Hauptschleife ewig null zu bleiben. *Hypothese:* Der Interrupt feuert nicht. *Prüfung:*
Im Simulator feuerte er sehr wohl --- und die Variable *stieg*. Aber die Hauptschleife sah
es nicht. *Ursache:* Die Variable war nicht `volatile` (Kapitel 17). Der Compiler hatte
ihren Wert in ein Register geladen und las ihn nie wieder aus dem Speicher.

```c
/* Falsch: der Compiler darf annehmen, dass sich zaehler nicht ändert */
uint8_t zaehler = 0;
/* Richtig: volatile zwingt zu jedem Zugriff einen echten Speicherlese */
volatile uint8_t zaehler = 0;
```

Die Lehre: Jede Variable, die zwischen ISR und Hauptprogramm geteilt wird, braucht
`volatile`. Dieser Fehler ist besonders tückisch, weil er *ohne* Optimierung oft
verschwindet und *mit* Optimierung zurückkehrt --- weshalb „bei mir lief es doch“ in der
eingebetteten Welt ein gefährlicher Satz ist.

## Geschichte 3: Der Wert, der plötzlich sprang

*Symptom:* Eine Temperaturanzeige zeigte korrekte Werte --- bis sie bei etwa 65 °C auf
absurde Zahlen sprang. *Hypothese:* Ein Überlauf. *Prüfung:* Die Rechnung `adc * 5000`
überschritt bei großem `adc` den `uint16_t`-Bereich. *Ursache:* Der fehlende 32-Bit-Cast
(Kapitel 11).

```c
uint16_t mv = adc * 5000 / 1023;              /* adc*5000 läuft über! */
uint16_t mv = (uint16_t)((uint32_t)adc * 5000 / 1023);  /* gerettet */
```

Die Lehre: Wenn ein Wert ab einer bestimmten Größe „umkippt“, ist fast immer ein
Zahlenüberlauf im Spiel. Der Sprung geschieht genau dort, wo das Zwischenergebnis die
Typgrenze reißt --- ein Fingerabdruck, an dem man den Überlauf sofort erkennt.

## Geschichte 4: Der Eingang, der spukte

*Symptom:* Ein Taster löste manchmal von allein aus, ohne dass ihn jemand drückte.
*Hypothese:* Störung auf der Leitung. *Prüfung:* Das Bein war als Eingang konfiguriert,
aber nichts zog es auf einen festen Pegel. *Ursache:* Ein *offener Eingang* (Kapitel 19)
--- ein Bein, das weder nach High noch nach Low gezogen wird, fängt wie eine Antenne
jede Störung auf und „liest“ Zufall.

```c
HAL_PIN_INPUT(B, 0);        /* Eingang -- aber schwebend! */
HAL_PIN_PULLUP(B, 0);       /* interner Pull-up: definierter Ruhepegel */
```

Die Lehre: Ein Eingang braucht immer einen definierten Ruhepegel --- einen internen oder
externen Pull-Widerstand. Ein schwebender Eingang ist kein „Aus“, sondern ein Würfel.
Dieser Fehler tarnt sich oft als „sporadische Störung“ und kostet Stunden, weil er sich
nicht zuverlässig wiederholen lässt --- bis man die eine fehlende Zeile findet.

\begin{hinweis}[Der Chip lügt nie]
Alle vier Geschichten teilen eine Moral: Der Chip tat exakt, was man ihm gesagt hatte ---
nur nicht, was man \emph{meinte}. Hardware ist gnadenlos logisch. Darum endet jede
Fehlersuche bei einer Frage an sich selbst, nicht an den Chip: „Was habe ich ihm
tatsächlich gesagt?“ Wer so fragt --- und mit Simulator, Messgerät und halbierender
Methode nachsieht, statt zu raten ---, findet jeden Bug. Es ist nur eine Frage der Zeit
und der Geduld.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Eine Fehlersuche planen]
Ein Gerät sendet über UART nur wirres Zeichen-Kauderwelsch statt lesbarem Text. Der Code
ist korrekt übersetzt und geflasht. Planen Sie die Fehlersuche: Welche Hypothesen stellen
Sie auf, in welcher Reihenfolge prüfen Sie sie, und mit welchem Experiment?
\end{werkstatt}

\begin{loesung}
\textbf{Wirres Kauderwelsch bei korrektem Code deutet fast immer auf eine falsche
Baudrate} --- und die hängt am Takt. Ein geordneter Plan, von der wahrscheinlichsten zur
unwahrscheinlichsten Ursache:

\begin{enumerate}
  \item \textbf{Hypothese Baudrate/Takt (am wahrscheinlichsten).} Lesbarer Text, der zu
        wirren, aber \emph{regelmäßigen} Zeichen wird, ist das klassische Zeichen einer
        Baudraten-Fehlanpassung. \emph{Experiment:} Im Terminal verschiedene Baudraten
        durchprobieren --- wird es bei einer lesbar, lag es an der Rate. Dann prüfen, ob
        \texttt{F\_CPU} dem realen Takt entspricht (Geschichte 1!), denn aus \texttt{F\_CPU}
        berechnet die UART ihren Teiler (Kapitel 23).
  \item \textbf{Hypothese Rahmenformat.} Stimmen Datenbits, Parität, Stoppbits auf beiden
        Seiten? \emph{Experiment:} Terminal auf 8N1 prüfen, im Code den UART-Init
        nachsehen.
  \item \textbf{Hypothese Verdrahtung/Pegel.} TX/RX vertauscht, oder Pegel invertiert?
        \emph{Experiment:} ein einzelnes, bekanntes Zeichen (etwa \texttt{'U'} = 0x55,
        ein sauberes Bitmuster 01010101) senden und mit dem Messgerät die Bitzeiten am
        Pin nachmessen.
\end{enumerate}

\textbf{Der Kern der Methode.} Man beginnt bei der \emph{wahrscheinlichsten} Ursache, prüft
mit \emph{einem} Experiment, und ändert \emph{eine} Sache zur Zeit. „Wirr, aber
regelmäßig“ zeigt auf die Baudrate; „gar nichts“ zeigt eher auf Verdrahtung. Das Symptom
selbst grenzt schon ein --- man muss es nur genau genug ansehen. Und fast immer führt die
Spur, wie in Geschichte 1, am Ende zum Takt. Darum steht der Oszillator ganz oben auf
jeder Verdächtigenliste.
\end{loesung}

Damit schließt sich der Kreis. Sie begannen mit der Geschichte einer Sprache (Kapitel 2)
und enden mit der Kunst, einem schweigenden Chip seine Geheimnisse zu entlocken.
Zwischen diesen Punkten liegt alles, was einen Firmware-Entwickler ausmacht: das
Verständnis der Maschine, die Beherrschung der Sprache, die Sorgfalt des Handwerks und
die Geduld des Suchenden. Mammut hat Sie, so gut er konnte, bis hierher begleitet. Den
Rest des Weges --- und er ist weit und schön --- gehen Sie nun selbst. Die Chips warten.
