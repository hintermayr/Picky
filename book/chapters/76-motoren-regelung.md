# 76 Motoren und Regelung: die Welt bewegen

\epigraph{„Ein Ausgang, der nur schaltet, ist ein Schalter. Ein Ausgang, der regelt, ist ein Ingenieur.“}{--- Mammut}

Firmware, die nur misst und anzeigt, bleibt Beobachter. Sobald sie *etwas bewegt* --- einen
Motor dreht, ein Ventil stellt, eine Heizung führt ---, wird sie zum Akteur. Kapitel 25 und 38
haben PWM und Motoren gestreift; hier vertiefen wir das Bewegen: die Treiber, die einen Motor
überhaupt drehen lassen, die Motorarten, und --- das Herzstück --- den *Regler*, der nicht nur
stellt, sondern das Ergebnis misst und nachführt.

## Der Treiber: warum der Pin den Motor nicht direkt dreht

Ein GPIO-Pin liefert wenige Milliampere bei 3,3\,V --- ein Motor will Ampere bei vielleicht
12\,V. Dazwischen gehört ein *Treiber*: ein Transistor oder eine *H-Brücke*, die das schwache
Steuersignal des Chips in den starken Strom des Motors übersetzt. Die H-Brücke kann zudem die
*Richtung* umkehren, indem sie die Spannung am Motor umpolt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % H-Bruecke schematisch
  \draw[pickyGray, line width=0.8pt] (0,0) rectangle (3,2.4);
  \node[draw=pickyAccent, circle, fill=pickyAccent!14, minimum size=9mm] (m) at (1.5,1.2) {M};
  \foreach \x/\y in {0/0,3/0,0/2.4,3/2.4} {
    \node[draw=pickyAccentD, fill=white, minimum size=4mm] at (\x,\y) {};
  }
  \node[pickyGray, font=\scriptsize] at (1.5,2.8) {+V oben};
  \node[pickyGray, font=\scriptsize] at (1.5,-0.4) {Masse unten};
  \node[pickyGray, font=\scriptsize, right=5mm of m] {4 Schalter};
  \node[pickyAccentD, font=\scriptsize, align=left] at (6.3,1.2) {diagonal schalten\\$\to$ Drehrichtung};
\end{tikzpicture}
\caption{Die H-Brücke: vier Schalter um den Motor. Schließt man das eine diagonale Paar, dreht er vorwärts, das andere rückwärts.}
\end{figure}

\begin{hinweis}[Niemals beide Schalter einer Seite gleichzeitig]
Die tödliche Falle der H-Brücke: Schaltet man \emph{oben und unten derselben Seite}
gleichzeitig ein, verbindet man \texttt{+V} direkt mit Masse --- ein Kurzschluss, der die
Treiber in Rauch aufgehen lässt (\emph{shoot-through}). Die Firmware muss das \emph{sicher}
ausschließen, oft mit einer kurzen \emph{Totzeit} (\emph{dead time}) beim Umschalten: erst
beide aus, kurz warten, dann die andere Diagonale ein. Viele Motor-PWM-Module (etwa im dsPIC)
erzeugen diese Totzeit in Hardware --- ein Grund, warum es für Motoren eigene PWM-Einheiten
gibt.
\end{hinweis}

## Die Motorarten in Kürze

- **Gleichstrommotor (DC):** dreht, solange Spannung anliegt; Drehzahl über PWM (Kapitel 25),
  Richtung über die H-Brücke. Einfach, aber ohne Rückmeldung ,,blind``.
- **Servo:** ein kleiner Motor mit eingebauter Regelung, der eine *Position* anfährt,
  vorgegeben durch die *Pulsbreite* eines PWM-Signals (typisch 1--2\,ms Puls alle 20\,ms).
- **Schrittmotor:** dreht in festen *Schritten*, indem man seine Spulen in einer festen Folge
  bestromt. Erlaubt präzise Positionierung ohne Sensor, solange man keine Schritte verliert.

## Vom Stellen zum Regeln: der Regelkreis

Einen Motor einfach mit fester PWM anzusteuern ist *Steuern* (englisch *open loop*): Man gibt
etwas vor und hofft. Lastwechsel, Reibung, Batteriespannung --- alles verfälscht das Ergebnis.
*Regeln* (englisch *closed loop*) schließt den Kreis: Man *misst* das Ergebnis (die Drehzahl,
die Position, die Temperatur), vergleicht es mit dem *Sollwert* und korrigiert die Stellgröße,
bis die Abweichung verschwindet.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=9mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=18mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt},
  sum/.style={draw=pickyAccentD, circle, line width=0.9pt, minimum size=6mm}]
  \node (soll) {Soll};
  \node[sum, right=8mm of soll] (s) {$-$};
  \node[b, right=9mm of s] (reg) {Regler\\{\scriptsize PID}};
  \node[b, right=9mm of reg] (mot) {Motor};
  \node (ist) [right=9mm of mot] {Ist};
  \draw[arr] (soll)--(s); \draw[arr] (s)-- node[above,pickyGray,font=\scriptsize]{Fehler} (reg);
  \draw[arr] (reg)-- node[above,pickyGray,font=\scriptsize]{Stellgröße} (mot); \draw[arr] (mot)--(ist);
  \draw[arr] (mot.south) to[out=-90,in=-90] node[below,pickyGray,font=\scriptsize]{Messung (Rückführung)} (s.south);
\end{tikzpicture}
\caption{Der Regelkreis: Der Regler bildet aus Soll minus Ist (dem Fehler) die Stellgröße; die Messung des Ergebnisses schließt den Kreis.}
\end{figure}

## Der PID-Regler

Der verbreitetste Regler ist der *PID-Regler* --- benannt nach seinen drei Anteilen, die
zusammen aus dem Fehler die Stellgröße bilden:

- **P (proportional):** reagiert auf den *aktuellen* Fehler --- je größer die Abweichung, desto
  kräftiger die Korrektur. Allein bleibt oft ein kleiner Restfehler.
- **I (integral):** summiert den Fehler über die *Zeit* --- so arbeitet der Regler auch kleine,
  hartnäckige Restfehler weg, bis die Abweichung wirklich null ist.
- **D (differential):** reagiert auf die *Änderung* des Fehlers --- es dämpft, bremst
  Überschwingen, wenn sich das Ist dem Soll schnell nähert.

```c
/* ein schlichter PID-Schritt (Festkomma-tauglich) */
static int32_t integral = 0, fehler_alt = 0;

int32_t pid_schritt(int32_t soll, int32_t ist) {
    int32_t fehler = soll - ist;
    integral += fehler;                         /* I: Fehler aufsummieren   */
    int32_t ableitung = fehler - fehler_alt;    /* D: Änderung              */
    fehler_alt = fehler;
    return (KP * fehler + KI * integral + KD * ableitung) >> SKAL;  /* gewichtete Summe */
}
```

Die drei Gewichte `KP`, `KI`, `KD` bestimmen das Verhalten --- sie *einzustellen* (zu
*tunen*) ist die eigentliche Kunst. Zu viel P schwingt, zu viel I pendelt träge, zu viel D
macht nervös.

\begin{hinweis}[Der Integral-Windup --- die klassische PID-Falle]
Die häufigste PID-Falle: Kann der Motor dem Sollwert eine Weile nicht folgen (er ist am
Anschlag, blockiert, oder die PWM ist schon bei 100\,\%), summiert der I-Anteil immer weiter
--- der \texttt{integral}-Wert läuft davon (\emph{windup}). Löst sich die Blockade, ist das
Integral riesig und treibt den Motor weit über das Ziel, bis es sich mühsam wieder abbaut.
Gegenmittel: das Integral \emph{begrenzen} (\emph{clamping}) oder nicht weitersummieren, solange
die Stellgröße im Anschlag ist. Ein PID ohne Windup-Schutz funktioniert im Labor und versagt im
Feld --- genau dann, wenn die Last einmal zu groß wird.
\end{hinweis}

\begin{aufgabe}[Einen Temperaturregler auslegen]
Sie regeln eine Heizung auf 60\,°C. Mit reinem P-Regler bleibt die Temperatur bei 57\,°C
stehen und erreicht nie ganz 60. Welcher Anteil fehlt, und warum? Mit P und I zusammen
überschwingt sie auf 65\,°C, bevor sie sich einpendelt --- welcher Anteil zähmt das, und was
tun Sie gegen den Windup, wenn die Heizung beim Aufheizen minutenlang voll läuft?
\end{aufgabe}

\begin{loesung}
\textbf{Der Restfehler} (57 statt 60): Dem reinen P-Regler fehlt der \textbf{I-Anteil}. P
bildet seine Stellgröße \emph{proportional} zum Fehler --- aber um die Heizung überhaupt am
Laufen zu halten, braucht es eine Stellgröße \emph{ungleich null}, und die gibt es bei P nur,
solange ein Fehler bleibt. Also pendelt sich ein kleiner Dauerfehler ein (\emph{bleibende
Regelabweichung}). Der I-Anteil summiert diesen Rest über die Zeit auf und schiebt die
Stellgröße so lange nach, bis der Fehler wirklich null ist --- er holt die letzten 3\,°C.
\textbf{Das Überschwingen} (65 statt 60): Das zähmt der \textbf{D-Anteil}. Er sieht, dass die
Temperatur \emph{schnell steigt}, und bremst die Stellgröße schon \emph{bevor} der Sollwert
erreicht ist --- so läuft sie nicht mit Schwung darüber hinaus. \textbf{Gegen Windup} beim
langen Aufheizen: Das Integral begrenzen (clamping) oder einfrieren, solange die Heizung am
Anschlag (100\,\%) ist --- sonst summiert es sich während der Minuten voller Last riesig auf und
kocht die Temperatur weit über 60, bevor es sich abbaut. Mit P (Grundkraft), I (Restfehler
weg), D (Überschwingen bremsen) und Windup-Schutz (für den Anschlag) ist der Regler
praxistauglich --- jeder Anteil hat seine klare Aufgabe.
\end{loesung}

Mit Reglern führt die Firmware die physische Welt --- Motoren, Heizungen, Positionen. Ein
anderes Grundbedürfnis vieler Geräte ist das Wissen um die *Zeit*: nicht nur Verzögerungen,
sondern Datum und Uhrzeit über Jahre. Der Echtzeituhr und der Zeitrechnung gilt das nächste
Kapitel.
