# 69a Wenn der Takt versagt: Start-up und Fail-Safe Clock Monitor

\epigraph{„Der Takt ist der Herzschlag. Ein Herz, das zögerlich anspringt oder stehen bleibt, ist kein Detail --- es ist das Ende.“}{--- Mammut}

Der Taktbaum des vorigen Kapitels setzte etwas Stillschweigendes voraus: dass der Takt *da* ist ---
sauber, sofort und für immer. In der Wirklichkeit stimmt beides nicht. Ein Quarz braucht Zeit zum
Anschwingen, manchmal viele Millisekunden, und er kann *ausfallen* --- durch einen Haarriss, eine
kalte Lötstelle, eine abgerissene Leitung. Fällt der Takt, friert die CPU mitten im Befehl ein:
kein Absturz, keine Meldung, einfach Stillstand. In einem Spielzeug ist das ärgerlich, in einer
Motorsteuerung gefährlich. Moderne PICs bieten zwei Mechanismen dagegen, und beide sind es wert,
verstanden zu werden.

## Start-up: erst laufen, dann umschalten

Ein externer Quarz ist genau, schwingt aber *träge* an. Würde der Chip auf ihn warten, stünde er
beim Einschalten erst einmal lahm. Die Antwort heißt **Two-Speed Start-up**: Der Chip startet sofort
auf seinem schnellen internen RC-Oszillator (INTOSC) und führt bereits Code aus, während der Quarz
im Hintergrund hochfährt. Ist dieser stabil, schaltet die Hardware (oder der Code) nahtlos um.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[->, pickyGray, thick] (0,0) -- (10.5,0) node[right]{$t$};
  % phase 1: INTOSC
  \draw[pickyAccentD, very thick] (0,0.9) -- (3.2,0.9);
  \node[above, font=\scriptsize] at (1.6,0.9) {läuft auf INTOSC};
  % crystal ramp
  \draw[pickyGray, dashed] (0,0.3) .. controls (2,0.3) and (2.8,1.4) .. (3.2,1.4);
  \node[below, font=\scriptsize, pickyGray] at (1.6,0.25) {Quarz schwingt an};
  % switch
  \draw[pickyGray, thin] (3.2,0) -- (3.2,1.6);
  \node[above, align=center, font=\scriptsize] at (5.3,0.9) {umschalten, sobald stabil};
  \draw[pickyAccentD, very thick] (3.2,1.4) -- (7.2,1.4);
  \node[above, font=\scriptsize] at (5.6,1.4) {läuft auf Quarz};
  % failure
  \draw[red!70!black, thick] (7.2,1.4) -- (7.7,1.4);
  \draw[red!70!black, thick, decorate, decoration={zigzag, segment length=3pt, amplitude=2pt}] (7.7,1.4) -- (8.3,1.4);
  \node[above, font=\scriptsize, red!70!black] at (7.9,1.5) {Ausfall};
  \draw[->, pickyAccentD, very thick] (8.3,1.4) -- (8.4,0.9) -- (10.2,0.9);
  \node[above, align=center, font=\scriptsize] at (9.3,0.9) {FSCM fängt auf\\ INTOSC zurück};
\end{tikzpicture}
\caption{Oben der Takt über die Zeit: Start auf dem internen Oszillator, Umschalten auf den stabilen Quarz, und --- bei dessen Ausfall --- der automatische Rückfall durch den Fail-Safe Clock Monitor.}
\end{figure}

## Fail-Safe Clock Monitor: der Wächter im Betrieb

Der **Fail-Safe Clock Monitor** (FSCM) überwacht den externen Takt *im laufenden Betrieb*. Bleibt er
aus, schaltet die Hardware selbsttätig auf den internen Oszillator zurück --- der Chip läuft weiter,
wenn auch ungenauer --- und löst einen *Clock-Fail-Interrupt* aus. Dieser Interrupt ist die Chance
der Firmware, in einen sicheren Zustand zu gehen, bevor etwas Schlimmeres passiert:

```c
/* FSCM wird ueber ein Config-Bit (z. B. FCMEN) eingeschaltet. */

void __interrupt() isr(void) {
    if (PIR2bits.OSCFIF) {          /* Oszillator-Ausfall erkannt */
        motor_sofort_aus();         /* ZUERST in den sicheren Zustand  */
        fehler_merken(FEHLER_TAKT); /* Ursache fuer spaeter festhalten */
        PIR2bits.OSCFIF = 0;        /* Flag quittieren                 */
        /* Lauft nun auf INTOSC weiter -- Timing ist ungenau,          */
        /* also keine zeitkritische Regelung mehr, nur noch sichern.   */
    }
    /* ... andere Interruptquellen ... */
}
```

Entscheidend ist die Reihenfolge: **erst** die Aktoren in den sicheren Zustand (Motor aus, Heizung
aus, Ventil zu), **dann** die Ursache festhalten. Denn ab dem Ausfall läuft alles auf dem ungenauen
internen Oszillator --- jede Zeitbasis, jede PWM-Frequenz, jede Baudrate stimmt nicht mehr. Nur noch
retten, nicht mehr regeln.

\begin{hinweis}[Drei Bausteine, nicht einer]
Der FSCM ist eine Versicherung, keine Garantie. Er erkennt einen \emph{völlig} ausgefallenen Takt
zuverlässig, aber nicht jede Teilstörung (einen Quarz, der auf der falschen Oberwelle schwingt, etwa).
Robuste Firmware stützt sich daher auf \emph{drei} Bausteine: \textbf{(1)} Two-Speed Start-up gegen
den trägen Anlauf, \textbf{(2)} den FSCM gegen den Ausfall im Betrieb, \textbf{(3)} den Watchdog
(Kapitel 28) als letzte Instanz --- er schlägt selbst dann zu, wenn eine Störung den FSCM umgeht und
die Firmware trotzdem hängt. Alle drei werden teils über \emph{Config-Bits} scharf geschaltet
(Anhang B), nicht nur per Code --- ein vergessenes \texttt{FCMEN}-Bit lässt den Wächter stumm.
\end{hinweis}

\begin{aufgabe}[Der gerissene Quarz]
Eine Motorsteuerung erzeugt ihre PWM aus einem 20-MHz-Quarz. Im Dauerbetrieb bekommt der Quarz durch
Vibration einen Haarriss und fällt aus. \textbf{(a)} Was geschieht ohne jede Vorkehrung?
\textbf{(b)} Was ändert ein aktiver FSCM --- und warum darf die PWM-Regelung danach \emph{nicht}
einfach weiterlaufen? \textbf{(c)} Warum ist der Watchdog trotz FSCM noch sinnvoll?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Ohne Vorkehrung bleibt die CPU stehen, sobald der Takt weg ist --- mitten im Befehl. Die
PWM-Hardware behält dann ihren letzten Zustand bei: Je nach Moment kann ein Schaltausgang
\emph{dauerhaft eingeschaltet} festhängen, der Motor also mit vollem Tastverhältnis weiterlaufen oder
eine Halbbrücke durchbrennen. Niemand schaltet mehr ab, weil der Prozessor tot ist. \textbf{(b)} Mit
aktivem FSCM fällt der Chip automatisch auf den internen Oszillator zurück und läuft weiter; der
Clock-Fail-Interrupt gibt der Firmware die Gelegenheit, die Endstufe \emph{aktiv} abzuschalten. Die
Regelung darf danach nicht weiterlaufen, weil die Zeitbasis nun der ungenaue interne RC-Oszillator
ist: Die PWM-Frequenz und alle Totzeiten stimmen nicht mehr, und eine Motorregelung mit falscher
Zeitbasis ist schlimmer als gar keine. Richtig ist, in einen definierten sicheren Zustand zu gehen
(Endstufe aus, Fehler melden) und auf Eingriff/Neustart zu warten. \textbf{(c)} Der FSCM erkennt den
\emph{vollständigen} Ausfall; es gibt aber Störungen, die er nicht sauber fängt (z.\,B.\ ein Quarz,
der sporadisch auf einer Oberwelle schwingt, oder ein hängender Interrupt nach dem Rückfall). Der
Watchdog ist die vom Takt-Thema unabhängige letzte Instanz: Läuft die Hauptschleife nicht mehr sauber
durch, setzt er den Chip zurück --- ganz gleich, warum. \textbf{Die Lehre:} Sicherheit entsteht aus
\emph{geschichteten} Vorkehrungen, nicht aus einem einzelnen Mechanismus.
\end{loesung}

Ein Gerät, das zuverlässig anschwingt und sich gegen einen sterbenden Takt wappnet, steht auf
festem Grund. Nun soll es sich auch *erneuern* können --- neue Firmware aufnehmen, im Feld, ohne
Programmer. Wie ein Bootloader das möglich macht und worauf man dabei achten muss, zeigt das nächste
Kapitel.
