# 28 Watchdog, Reset und Stromsparen

\epigraph{„Ein gutes Gerät erholt sich von seinen eigenen Fehlern, bevor jemand sie bemerkt.“}{--- Mammut}

Die Kommunikations-Peripherien beherrschen wir nun. Es bleiben drei Themen aus dem
Grenzbereich zwischen Hardware und Firmware, die ein Spielzeug von einem
ernstzunehmenden Gerät unterscheiden: wie ein Chip sich selbst aus einem Absturz
befreit (der *Watchdog*), wie und warum er neu startet (*Reset*), und wie er mit
Strom haushaltet (*Stromsparen*). Sie sind unspektakulär --- und genau deshalb oft
der Unterschied zwischen einem Gerät, das jahrelang läuft, und einem, das sich
gelegentlich aufhängt.

## Der Watchdog: der Wächter, den man füttern muss

Firmware kann sich aufhängen --- eine Endlosschleife an falscher Stelle, ein
Hardware-Baustein, der nicht antwortet, ein seltener Fehler, der nur alle paar Wochen
zuschlägt. Auf einem Gerät ohne Bediener gibt es dann niemanden, der den Reset-Knopf
drückt. Der *Watchdog-Timer* (WDT) ist die Antwort: ein unabhängiger Zähler, der
stetig hochläuft und den Chip *zurücksetzt*, wenn er je überläuft.

Der Trick: Die Firmware muss den Watchdog regelmäßig *zurücksetzen* („füttern“),
solange sie gesund ist. Hängt sie sich auf, bleibt das Füttern aus, der Watchdog läuft
über, und der Chip startet neu --- und läuft wieder.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (9,0) node[right]{Zeit};
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (0,2.6) node[above]{WDT-Zähler};
  \draw[pickyGray, dashed] (0,2.2) -- (9,2.2) node[right, pickyAccentD]{Überlauf = Reset};
  % Sägezahn: füttern setzt zurück
  \draw[pickyAccent, line width=1pt]
    (0,0) -- (1.6,1.8) -- (1.6,0) -- (3.2,1.8) -- (3.2,0) -- (4.8,1.8) -- (4.8,0)
    -- (6.6,2.2);
  \foreach \x in {1.6,3.2,4.8} \node[pickyAccentD, font=\scriptsize] at (\x,-0.3) {füttern};
  \node[pickyAccentD, font=\scriptsize, anchor=west] at (6.0,2.35) {aufgehängt $\to$ Reset};
\end{tikzpicture}
\caption{Der Watchdog: Jedes „Füttern“ setzt den Zähler zurück. Bleibt es aus (das
Gerät hängt), läuft er über und erzwingt einen Neustart.}
\end{figure}

Das Zurücksetzen ist ein einzelner Maschinenbefehl, den die Compiler als
*Intrinsic* anbieten --- `CLRWDT()` bei SDCC, `ClrWdt()` bei den XC-Compilern (die
Picky-HAL kapselt den Watchdog derzeit nicht, man ruft die Intrinsic also direkt):

```c
for (;;) {
    aufgabe();     /* die eigentliche Arbeit */
    CLRWDT();      /* "ich lebe noch" — Watchdog-Zähler zurücksetzen (SDCC) */
}
```

\begin{hinweis}[Nicht blind füttern]
Der Watchdog hilft nur, wenn man ihn \emph{an der richtigen Stelle} füttert. Setzt man
ihn aus einer Timer-ISR heraus zurück, läuft er auch dann weiter, wenn die
Hauptschleife längst hängt --- der Wächter ist dann blind. Füttere den Watchdog dort,
wo du \emph{beweist}, dass die eigentliche Arbeit vorangeht: in der gesunden
Hauptschleife, nicht nebenbei. Und wähle die Überlaufzeit großzügig genug, dass der
längste normale Arbeitsschritt sie nicht überschreitet --- sonst startet das Gerät
mitten im Betrieb grundlos neu.
\end{hinweis}

## Reset: woher ein Neustart kommt

Ein PIC startet aus mehreren Gründen neu, und es lohnt, sie zu kennen --- denn beim
Start kann man *fragen*, warum man gestartet ist, und entsprechend reagieren:

- **Power-on-Reset (POR)** --- die Versorgung wurde gerade eingeschaltet.
- **Brown-out-Reset (BOR)** --- die Spannung fiel kurz unter eine Schwelle und stieg
  wieder; der Chip startet sicherheitshalber sauber neu.
- **Watchdog-Reset (WDT)** --- der eben besprochene Wächter hat zugeschlagen.
- **externer Reset (MCLR)** --- jemand hat das Reset-Bein gezogen.

Beim Start stehen *Reset-Flags* in einem Statusregister, die verraten, welcher Fall
vorlag. Ein robustes Gerät wertet sie aus: War es ein Watchdog-Reset, könnte man das
protokollieren („hier hängt sich etwas auf“); war es ein Brown-out, ist womöglich die
Versorgung zu schwach.

\begin{hinweis}[Der Brown-out ist heimtückisch]
Eine kurz einbrechende Versorgung --- etwa wenn ein Motor anläuft --- kann einen
Mikrocontroller in einen undefinierten Zustand bringen, ohne ihn ganz abzuschalten:
Register halb beschrieben, Programm an wirrer Stelle. Der \emph{Brown-out-Reset}
erkennt den Spannungseinbruch und erzwingt einen sauberen Neustart, statt den Chip im
Halbtot weiterlaufen zu lassen. In Geräten mit Motoren, Relais oder Funk ist BOR fast
immer eine gute Idee --- einzuschalten über die Config-Bits (Kapitel 9).
\end{hinweis}

## Stromsparen: der Schlaf des Prozessors

Viele eingebettete Geräte laufen mit Batterie und sollen Monate halten. Dann zählt
jeder Mikroampere. Der wichtigste Hebel ist der *Schlafmodus* (engl.\ *sleep*): Der
Prozessor hält an, der Takt steht, der Stromverbrauch fällt auf einen winzigen
Bruchteil --- bis ein Ereignis (ein Interrupt, der Watchdog) ihn weckt.

Das typische Muster eines sparsamen Geräts: aufwachen, schnell die Arbeit tun,
wieder schlafen legen. Statt in der Hauptschleife unablässig zu pollen und dabei
Strom zu verbrennen, schläft der Chip die meiste Zeit und wird nur geweckt, wenn
wirklich etwas zu tun ist.

\begin{werkstatt}[Aufgabe: Ein sparsamer Messknoten]
Entwerfen Sie --- als Ablauf in Worten, nicht als fertigen Code --- die Hauptschleife
eines batteriebetriebenen Sensors, der alle 10 Sekunden einmal misst und den Wert
sendet, dazwischen aber möglichst wenig Strom zieht. Welche Werkzeuge aus diesem und
den letzten Kapiteln setzen Sie ein?
\end{werkstatt}

\begin{loesung}
\textbf{Ablauf:}
\begin{enumerate}
  \item \textbf{Aufwachen} durch ein Weck-Ereignis --- idealerweise ein Watchdog- oder
        Timer-Interrupt, der alle 10 Sekunden feuert.
  \item \textbf{Messen}: ADC einschalten, Kanal lesen (Kapitel 24), ADC wieder aus.
  \item \textbf{Senden}: den Wert per UART (Kapitel 23) oder Funk hinausschicken.
  \item \textbf{Watchdog füttern}, um zu bezeugen, dass alles rund lief.
  \item \textbf{Schlafen legen} --- der Chip hält an, bis das nächste Weck-Ereignis kommt.
\end{enumerate}

\textbf{Begründung.} Der Schlüssel ist, dass der Prozessor die 10 Sekunden
\emph{schläft}, statt sie wachend abzuzählen. In einer \texttt{hal\_delay\_ms(10000)}
liefe der Kern voll weiter und verbrauchte das Hundert- oder Tausendfache. Peripherie
schaltet man nur für den kurzen Moment der Messung ein --- ein ADC, der dauernd läuft,
kostet unnötig Strom. Der Watchdog schützt zusätzlich: Hängt sich der Knoten beim
Messen oder Senden auf, holt ihn der Reset zurück, statt dass er stumm und leer
gesaugt im Feld steht. So verbindet ein sparsamer Messknoten fast alle Themen dieses
Teils --- Timer, ADC, UART, Watchdog und Schlaf --- zu einem stimmigen Ganzen.
\end{loesung}

Ein Gerät, das sich selbst heilt und mit Strom haushaltet, ist fast vollständig. Es
fehlt ein Letztes: die Fähigkeit, sich etwas dauerhaft zu *merken* --- eine
Kalibrierung, einen Zählerstand, eine Einstellung ---, das auch einen Stromausfall
übersteht. Wie ein PIC Daten in seinen nichtflüchtigen Speicher schreibt, zeigt das
letzte Kapitel dieses Teils.
