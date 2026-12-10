# 50a Simulieren und Debuggen mit Picky

\epigraph{„Ein Fehler, den du siehst, ist schon halb behoben. Ein Debugger macht das Unsichtbare sichtbar.“}{--- Mammut}

Jede bisherige Werkstatt endete mit ,,bauen und laufen lassen``. Doch was tut man, wenn
es *nicht* läuft --- wenn die LED stumm bleibt, der Wert falsch ist, das Programm an
unerklärlicher Stelle hängt? Dann hilft kein Raten, sondern *Hinsehen*. Picky bringt dafür
einen eingebauten *Simulator* und *Debugger* mit: Man lässt das Programm am Rechner laufen,
hält es an, geht Schritt für Schritt vorwärts und betrachtet jedes Register und jede
Variable. Dieses Kapitel führt Schritt für Schritt durch dieses mächtigste Werkzeug der
Werkbank.

## Simulator und Debugger --- der Unterschied

Zwei Begriffe, die oft verschwimmen:

- Ein **Simulator** *führt Ihr Programm aus, ohne echte Hardware*. Picky nutzt dafür
  *gpsim*, der einen 8-Bit-PIC im Rechner nachbildet --- mit Registern, Speicher, Zeit und
  sogar simulierten Ein-/Ausgängen. Sie brauchen keinen Chip, kein Kabel, keinen
  Programmer.
- Ein **Debugger** *steuert* diese Ausführung: anhalten, Schritt für Schritt gehen,
  Haltepunkte setzen, in Variablen und Register hineinschauen. Picky verbindet den
  Debugger von VS Code mit gpsim, sodass Sie im vertrauten Debug-Fenster arbeiten --- mit
  Ihrem C-Quelltext, nicht mit Assembler.

\begin{hinweis}[Erst simulieren, dann flashen]
Die Reihenfolge ist Methode, nicht Bequemlichkeit. Im Simulator ist jeder Durchlauf
sekundenschnell, jeder Zustand sichtbar, und nichts geht kaputt. Auf echter Hardware
kostet jeder Versuch einen Flash-Vorgang, und der Fehler versteckt sich hinter
undurchsichtigem Verhalten. Wer erst im Simulator klärt, \emph{dass} die Logik stimmt,
und dann flasht, um die \emph{Verdrahtung} zu prüfen, spart Stunden. Der Simulator ist das
Labor, die Hardware die Bühne.
\end{hinweis}

## Schritt für Schritt: eine Debug-Sitzung

Gehen wir eine vollständige Sitzung durch, so wie man sie täglich führt.

**Schritt 1 --- Projekt bereit machen.** Öffnen Sie ein 8-Bit-Projekt (etwa für den
`PIC16F877A`). Stellen Sie über *Compiler & Ziel-MCU wählen* sicher, dass ein von gpsim
unterstützter Chip gewählt ist --- nur 8-Bit-PICs (PIC10/12/16/18) lassen sich simulieren.

**Schritt 2 --- Simulation starten.** Drücken Sie in der Picky-Seitenleiste auf
*Simulieren \& Debuggen*. Picky tut nun zweierlei in einem Zug: Es *baut* das Projekt
frisch (der Debugger braucht die eben erzeugte Datei mit den Debug-Symbolen) und *startet*
dann gpsim unter der Kontrolle des VS-Code-Debuggers. Scheitert der Build, bricht Picky ab
und zeigt den Fehler --- es wird nie ein veralteter Stand simuliert.

**Schritt 3 --- Am Anfang anhalten.** Standardmäßig hält der Debugger *beim Eintritt* an
--- die erste Zeile Ihres Programms ist markiert, die Maschine steht. Nichts ist passiert,
alles ist bereit. Sie sehen oben die Steuerleiste: Fortsetzen, Überspringen, Hineinspringen,
Herausspringen, Neustart, Stopp.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  btn/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=24mm, minimum height=8mm, align=center}]
  \node[btn] (c)  {\textbf{Fortsetzen}\\{\scriptsize bis Haltepunkt}};
  \node[btn, right=of c]  (o)  {\textbf{Überspringen}\\{\scriptsize Zeile, ohne rein}};
  \node[btn, right=of o]  (i)  {\textbf{Hineinspringen}\\{\scriptsize in die Funktion}};
  \node[btn, right=of i]  (u)  {\textbf{Heraus}\\{\scriptsize Funktion fertig}};
\end{tikzpicture}
\caption{Die vier Grundbefehle jedes Debuggers --- mit ihnen bewegt man sich durch das angehaltene Programm.}
\end{figure}

**Schritt 4 --- Einen Haltepunkt setzen.** Klicken Sie links neben eine Zeilennummer ---
ein roter Punkt erscheint, ein *Haltepunkt* (englisch *breakpoint*). Drücken Sie
*Fortsetzen*: Das Programm läuft bis genau zu dieser Zeile und hält dort an. So überspringt
man das Uninteressante und landet direkt an der verdächtigen Stelle.

**Schritt 5 --- Schritt für Schritt gehen.** Mit *Überspringen* führen Sie die aktuelle
Zeile aus und halten bei der nächsten --- ein Funktionsaufruf wird dabei als *ein* Schritt
abgehandelt. Mit *Hineinspringen* steigen Sie *in* eine aufgerufene Funktion hinab, um ihr
zuzusehen. So verfolgt man den Ablauf genau dorthin, wo er schiefgeht.

**Schritt 6 --- Variablen und Register ansehen.** Links zeigt der Debugger die *Variablen*
im aktuellen Gültigkeitsbereich mit ihren Werten. Fahren Sie im Code über einen
Variablennamen, erscheint sein Wert als kleine Blase. Besonders wertvoll in der Firmware:
Sie sehen auch die *Hardware-Register* --- `PORTB`, `TRISB`, die SFRs --- und damit, was der
Chip gerade ,,an seinen Beinen`` tut.

\begin{hinweis}[Der Blick, der tausend \texttt{printf} erspart]
Anfänger streuen \texttt{hal\_uart\_puts("hier!")} durch den Code, um zu sehen, wo das
Programm läuft. Das geht, ist aber mühsam und verändert das Timing. Der Debugger zeigt
Ihnen \emph{denselben} Zustand, ohne eine Zeile zu ändern: Halten Sie an, sehen Sie nach,
gehen Sie weiter. Gerade bei einem falschen \emph{Wert} ist das unschlagbar --- Sie sehen
nicht nur, \emph{dass} er falsch ist, sondern \emph{ab welcher Zeile} er es wird.
\end{hinweis}

## Register und Beine beobachten

Das Besondere eines PIC-Simulators gegenüber einem gewöhnlichen Programm-Debugger: Er
kennt die *Hardware*. gpsim simuliert die Register, und viele Peripherien dazu. Sie können

- den Wert eines *Ausgangsregisters* (`LATB`/`PORTB`) beobachten und so prüfen, ob Ihr
  Code das richtige Bit kippt --- ohne eine LED,
- *Stimuli* an Eingänge legen, also simulieren, dass ein Taster gedrückt wird, und sehen,
  wie das Programm reagiert,
- die *Takte und Timer* mitlaufen lassen und die Zeit im Simulator vor- und
  zurückverfolgen.

So findet man Fehler, die auf der echten Hardware fast unsichtbar wären --- etwa ein
Programm, das das richtige Bit setzt, aber im falschen Port, oder einen Timer, der nie
abläuft, weil ein Vorteiler falsch steht.

## Die größeren Familien: der GDB-Weg

gpsim simuliert nur 8-Bit-PICs. Was, wenn Ihr Ziel ein PIC24, dsPIC oder PIC32 ist? Dann
führt der Weg über *GDB*, den GNU-Debugger, der mit XC16/XC32 kommt --- entweder gegen einen
Simulator dieser Werkzeuge oder gegen echte Hardware über einen Debugger-Programmer
(PICkit 4/5, ICD 4/5, Kapitel 47). Das *Prinzip* ist dasselbe: anhalten, Schritt gehen,
Variablen und Register ansehen. Nur die Maschinerie darunter unterscheidet sich. Drückt man
*Simulieren \& Debuggen* auf einem 16-/32-Bit-Ziel, weist Picky freundlich auf diesen Weg
hin, statt einen untauglichen Simulator zu starten.

\begin{werkstatt}[Einen eingebauten Fehler jagen]
Bauen Sie sich bewusst einen Fehler, um das Werkzeug zu üben. Nehmen Sie das Blink und
vertippen Sie sich absichtlich: Setzen Sie den Ausgang auf \texttt{TRISB} statt
\texttt{LATB}, oder kippen Sie das falsche Bit. Dann:

\begin{enumerate}
  \item \emph{Simulieren \& Debuggen} drücken --- hält es am Anfang an?
  \item Haltepunkt in die Schleife setzen, \emph{Fortsetzen}.
  \item Nach jedem Durchlauf \texttt{PORTB} und \texttt{LATB} im Variablen-/Registerfenster
        ansehen --- ändert sich, was sich ändern sollte?
  \item Den Moment finden, in dem der Zustand \emph{nicht} dem entspricht, was Sie erwarten.
        \emph{Das} ist die Fehlerzeile.
\end{enumerate}

Wer gelernt hat, einen selbst gebauten Fehler so zu stellen, findet auch den echten ---
nicht durch Glück, sondern durch Hinsehen.
\end{werkstatt}

Mit dem Simulator und dem Debugger ist die Picky-Werkbank vollständig: wählen, bauen,
prüfen, flashen --- und, wenn es klemmt, hineinsehen. Damit schließt der achte Teil. Im
nächsten vertiefen wir Techniken, die über die einzelne Peripherie hinausgehen --- die
Bausteine, aus denen ernsthafte Firmware entsteht.
