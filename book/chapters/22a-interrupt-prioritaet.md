# 22a Prioritäten und Verschachtelung: wer wen unterbrechen darf

\epigraph{„Nicht jedes Ereignis ist gleich wichtig. Ein Programm, das so tut, behandelt den Feueralarm wie den Briefträger.“}{--- Mammut}

Das vorige Kapitel behandelte Interrupts, als käme stets nur einer zur Zeit. In der Wirklichkeit
drängeln sie: Während die ISR eines trägen Ereignisses noch läuft --- sagen wir, ein Tastendruck ---,
trifft ein zeitkritisches ein, etwa der Überstrom-Alarm einer Endstufe. Darf der Alarm warten, bis
die Tasten-ISR fertig ist? Oft nicht. Für solche Fälle kennen die meisten PICs *Prioritäten* und
*Verschachtelung*.

## Zwei Ebenen: hoch und niedrig

Auf dem PIC18 lässt sich jeder Interrupt einer von zwei Ebenen zuordnen: *hohe* oder *niedrige*
Priorität. Eine hochpriore Quelle darf eine laufende niederpriore ISR unterbrechen --- umgekehrt
nicht. So kommt das Dringende sofort dran, das Unwichtige wartet.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[->, pickyGray, thick] (0,0) -- (10.5,0) node[right]{$t$};
  % main
  \draw[pickyGray, very thick] (0,0.2) -- (1.5,0.2);
  \node[below, font=\scriptsize] at (0.75,0.2) {Haupt};
  % low prio ISR starts
  \draw[pickyGray, thin] (1.5,0) -- (1.5,0.6);
  \draw[pickyAccentD, very thick] (1.5,0.6) -- (3.0,0.6);
  \node[above, font=\scriptsize] at (2.2,0.6) {ISR niedrig};
  % high prio preempts
  \draw[pickyGray, thin] (3.0,0) -- (3.0,1.1);
  \draw[red!70!black, very thick] (3.0,1.1) -- (4.6,1.1);
  \node[above, font=\scriptsize, red!70!black] at (3.8,1.1) {ISR hoch (dringend!)};
  \draw[pickyGray, thin] (4.6,0) -- (4.6,1.1);
  % resume low
  \draw[pickyAccentD, very thick] (4.6,0.6) -- (6.0,0.6);
  \node[above, font=\scriptsize] at (5.3,0.6) {niedrig laeuft weiter};
  \draw[pickyGray, thin] (6.0,0) -- (6.0,0.6);
  % back to main
  \draw[pickyGray, very thick] (6.0,0.2) -- (9.5,0.2);
  \node[below, font=\scriptsize] at (7.7,0.2) {Haupt};
\end{tikzpicture}
\caption{Verschachtelung: Die niederpriore ISR wird von der hochprioren unterbrochen und erst danach zu Ende geführt. Die Hauptschleife kommt zuletzt wieder dran.}
\end{figure}

```c
/* PIC18: zweistufige Prioritaet einschalten und zuordnen */
RCONbits.IPEN = 1;            /* Prioritaetssystem aktivieren         */
INTCONbits.GIEH = 1;          /* hohe Ebene global frei               */
INTCONbits.GIEL = 1;          /* niedrige Ebene global frei           */

IPR1bits.TMR2IP = 0;          /* Timer2 -> NIEDRIGE Prioritaet (traege)  */
INTCON2bits.INT0IP = 1;       /* externer Alarm INT0 -> HOHE Prioritaet */
```

Auf den dsPIC/PIC24 geht es feiner: Dort hat jede Quelle eine Prioritätszahl (IPL) von 0 bis 7, und
ein Interrupt läuft nur an, wenn seine Zahl *höher* ist als die der CPU gerade abgearbeiteten Ebene.
Das Prinzip bleibt dasselbe --- nur die Abstufung ist reicher.

\begin{hinweis}[Verschachtelung ist mächtig und gefährlich]
Sobald eine ISR von einer anderen unterbrochen werden kann, gelten geteilte Daten doppelt kritisch:
Der kritische Abschnitt aus Kapitel 52a muss nun auch \emph{zwischen zwei ISRs} greifen, nicht nur
zwischen ISR und Hauptschleife. Zweite Falle: Der Stapel (Kapitel 14a) trägt jetzt im schlimmsten
Fall \emph{mehrere} ISR-Kontexte übereinander --- die hochpriore liegt auf der niederprioren. Wer
den Stack knapp bemisst, riskiert einen Überlauf genau im ungünstigsten Moment. Die Regel bleibt:
Prioritäten \emph{sparsam} einsetzen --- die meiste Firmware kommt mit einer einzigen Ebene aus. Hohe
Priorität verdient nur, was wirklich keine Millisekunde warten darf.
\end{hinweis}

\begin{aufgabe}[Zwei Alarme, eine CPU]
Eine Motorsteuerung hat zwei Interruptquellen: einen 1-ms-Timer, der die PWM-Regelung rechnet
(dauert bis zu 300\,$\mu$s), und einen Überstrom-Komparator, der die Endstufe binnen weniger
Mikrosekunden abschalten muss. \textbf{(a)} Welche Quelle bekommt hohe, welche niedrige Priorität ---
und was passiert ohne Prioritäten, wenn der Überstrom mitten in der Regelrechnung auftritt?
\textbf{(b)} Welche neue Gefahr entsteht durch das Verschachteln, und wie begegnet man ihr?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Der Überstrom-Komparator bekommt \emph{hohe} Priorität, die Regelrechnung
\emph{niedrige}. Begründung: Der Überstrom duldet keinen Aufschub --- wartet er die bis zu 300\,$\mu$s
der Regel-ISR ab, ist die Endstufe womöglich schon zerstört. Ohne Prioritätssystem (nur eine Ebene)
kann ein Interrupt einen laufenden \emph{nicht} unterbrechen: Der Überstrom-Interrupt bliebe
anstehen, bis die Regel-ISR fertig ist --- die entscheidenden Mikrosekunden verstreichen ungenutzt.
Mit hoher Priorität dagegen unterbricht der Komparator die Regelrechnung sofort, schaltet ab und gibt
danach an die Regelung zurück. \textbf{(b)} Neue Gefahr: Teilen sich beide ISRs Daten (etwa ein
Status-Flag oder den Stromsollwert), kann die hochpriore mitten in einem mehrschrittigen Zugriff der
niederprioren zuschlagen --- derselbe zerrissene Zustand wie in Kapitel 52a, nun aber \emph{zwischen
zwei ISRs}. Abhilfe: den gemeinsamen Zugriff auch in der niederprioren ISR kurz gegen die hohe Ebene
sperren (bzw.\ so entwerfen, dass jede ISR nur \emph{eine} wortbreite Variable schreibt). Zusätzlich
den Stack großzügiger bemessen, weil nun zwei ISR-Kontexte übereinanderliegen können. \textbf{Die
Lehre:} Prioritäten lösen ein echtes Problem --- aber jede Verschachtelung, die man einführt,
vergrößert zugleich die Fläche für Datenwettläufe und Stapel\-überläufe. Darum: nur wo nötig.
\end{loesung}

Prioritäten bringen Ordnung in das Gedränge der Ereignisse. Damit ist das Werkzeug der
Zeitbeherrschung vollständig --- und wir können uns den konkreten Kommunikations-Peripherien zuwenden,
die auf genau diesen Mechanismen aufbauen. Den Anfang macht die klassischste und lehrreichste von
allen: die serielle Schnittstelle, der UART --- mit ihr gibt der Chip zum ersten Mal lesbare Worte
von sich.
