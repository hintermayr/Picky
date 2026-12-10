# 84 Sensorfusion: aus vielen Messungen eine Wahrheit

\epigraph{„Ein Zeuge irrt, zwei widersprechen sich, viele ergeben ein Bild. So auch Sensoren.“}{--- Mammut}

Manche Größen kann kein einzelner Sensor zuverlässig liefern. Die Neigung eines Geräts im Raum,
seine Bewegung, seine Richtung --- jeder dafür verfügbare Sensor hat eine Schwäche, die ein
anderer ausgleicht. *Sensorfusion* verschmilzt mehrere Messungen zu einer Aussage, die besser
ist als jede einzelne. Das klingt nach höherer Mathematik --- und kann es sein ---, aber die
wichtigsten Verfahren sind auf einem Mikrocontroller gut machbar. Dieses Kapitel zeigt das
Prinzip am klassischen Beispiel der Lagebestimmung.

## Das Problem: jeder Sensor hat seine Schwäche

Nehmen wir die Neigung eines Geräts. Zwei Sensoren können dazu beitragen:

- Ein **Beschleunigungssensor** misst die Erdbeschleunigung und ,,fühlt`` damit, wo unten ist ---
  *langfristig* genau, aber er wird durch jede Bewegung (jede zusätzliche Beschleunigung) kurz
  verfälscht und rauscht.
- Ein **Drehratensensor** (*Gyroskop*) misst, wie schnell sich das Gerät *dreht* ---
  *kurzfristig* präzise und ruhig, aber sein Wert muss aufintegriert werden, und dabei summiert
  sich ein winziger Messfehler zu einer stetig wachsenden *Drift* auf.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(6,0) node[right]{Zeit};
  \draw[pickyGray,->] (0,-1.2)--(0,1.4) node[above]{Winkelfehler};
  % Accel: rauscht um 0
  \draw[pickyAccent, line width=0.6pt]
    (0,0.1)--(0.5,0.5)--(1,-0.2)--(1.5,0.4)--(2,-0.3)--(2.5,0.3)--(3,-0.1)--(3.5,0.4)--(4,-0.2)--(4.5,0.3)--(5,0.0)--(5.5,0.2);
  \node[pickyAccent, font=\scriptsize] at (4.6,0.7) {Accel: rauscht};
  % Gyro: driftet weg
  \draw[pickyAccentD, line width=1pt] (0,0)--(5.5,1.1);
  \node[pickyAccentD, font=\scriptsize] at (4.3,1.25) {Gyro: driftet};
  % Fusion: nahe 0
  \draw[pickyGray, line width=1pt, dashed] (0,0)--(5.5,0.05);
  \node[pickyGray, font=\scriptsize] at (3,-0.4) {Fusion: ruhig \emph{und} stabil};
\end{tikzpicture}
\caption{Der Beschleunigungssensor rauscht um den wahren Wert, das Gyroskop driftet langsam weg. Die Fusion vereint ihre Stärken.}
\end{figure}

Jeder allein taugt nicht: Der Beschleunigungssensor ist langfristig richtig, aber kurzfristig
unruhig; das Gyroskop ist kurzfristig ruhig, aber langfristig falsch. Die Fusion nimmt von jedem
das Gute.

## Der Komplementärfilter: einfach und wirksam

Das einfachste Fusionsverfahren ist der *Komplementärfilter*. Die Idee in einem Satz: Nimm das
Gyroskop für die *schnellen* Änderungen (Hochpass) und den Beschleunigungssensor für die
*langsame* Korrektur (Tiefpass), und mische beide in festem Verhältnis.

```c
/* Komplementärfilter für den Neigungswinkel, dt = Zeitschritt in Sekunden */
static float winkel = 0.0f;   /* auf Chips mit FPU; sonst Festkomma (Kap. 53) */

float fusion_schritt(float gyro_rate, float accel_winkel, float dt) {
    /* 98% Gyro-Integration + 2% Accel-Korrektur */
    winkel = 0.98f * (winkel + gyro_rate * dt) + 0.02f * accel_winkel;
    return winkel;
}
```

Lesen Sie die eine Zeile: `winkel + gyro_rate * dt` setzt die Gyro-Drehung fort (schnell, ruhig);
der Faktor `0.98` lässt diesen Teil dominieren. Die `0.02 * accel_winkel` zieht das Ergebnis
*langsam* zum Beschleunigungs-Winkel hin und *korrigiert damit die Drift* des Gyroskops. So
bekommt man einen Winkel, der *ruhig* ist (vom Gyro) und *nicht wegdriftet* (vom Accel) --- die
Stärken beider, ohne ihre Schwächen.

\begin{hinweis}[Die Mischkonstante ist eine Zeitkonstante]
Das Verhältnis 98:2 ist keine Willkür, sondern bestimmt, \emph{wie schnell} die Accel-Korrektur
die Gyro-Drift einholt. Mehr Accel-Anteil (etwa 95:5) korrigiert die Drift schneller, lässt aber
mehr vom Accel-Rauschen und von Bewegungsstörungen durch; mehr Gyro-Anteil (99:1) ist ruhiger,
driftet aber länger. Man wählt die Mischung nach der Anwendung: Ein ruhig stehendes Gerät darf
mehr Gyro-Anteil haben, ein stark bewegtes braucht mehr Accel-Korrektur. Diese eine Konstante
einzustellen ist die ganze Kunst des Komplementärfilters.
\end{hinweis}

## Wenn es genauer sein muss: der Kalman-Filter

Der Komplementärfilter ist die 80-Prozent-Lösung. Wo es auf das Letzte ankommt --- Drohnen,
Navigation ---, nimmt man den *Kalman-Filter*. Er tut im Kern dasselbe (Vorhersage aus dem
schnellen Sensor, Korrektur aus dem langsamen), aber er gewichtet beide *optimal* und *dynamisch*
anhand ihrer geschätzten Unsicherheiten, statt mit einer festen Konstante. Der Preis ist
erheblich mehr Rechenaufwand (Matrizenrechnung) und Komplexität.

\begin{hinweis}[Erst der Komplementärfilter, dann vielleicht Kalman]
Für die allermeisten Mikrocontroller-Anwendungen genügt der Komplementärfilter völlig --- er ist
billig, verständlich und robust. Der Kalman-Filter ist mächtiger, aber auch schwerer richtig zu
parametrieren (seine Rausch-Annahmen falsch zu setzen macht ihn \emph{schlechter} als den
simplen Filter) und teurer zu rechnen. Beginnen Sie mit dem Komplementärfilter; greifen Sie zum
Kalman erst, wenn Sie \emph{nachweisen} können, dass der einfache nicht reicht. Die einfachste
Lösung, die die Aufgabe erfüllt, gewinnt --- auch hier.
\end{hinweis}

\begin{aufgabe}[Driftende Lage retten]
Ein Gerät bestimmt seinen Neigungswinkel allein aus dem Gyroskop, durch Integration der
Drehrate. Nach einer Minute Stillstand zeigt es 5\,° Neigung an, obwohl es flach liegt. Was ist
passiert, warum hilft ein Beschleunigungssensor, und warum darf man \emph{nicht} einfach den
Beschleunigungssensor \emph{allein} nehmen?
\end{aufgabe}

\begin{loesung}
\textbf{Was passiert:} Das Gyroskop misst die Drehrate mit einem winzigen, konstanten Fehler
(einem \emph{Bias}). Die Integration summiert diesen Fehler über die Zeit auf --- nach einer
Minute sind daraus 5\,° \emph{Drift} geworden, obwohl sich nichts bewegt hat. Das ist die
prinzipielle Schwäche jedes integrierten Signals: Der Fehler wächst unbegrenzt.
\textbf{Warum der Beschleunigungssensor hilft:} Er misst die Richtung der Schwerkraft \emph{absolut}
--- er ,,weiß`` langfristig, wo unten ist, und driftet nicht. Mischt man ihn (Komplementärfilter)
langsam hinzu, zieht er den integrierten Gyro-Winkel immer wieder zur Wahrheit zurück und hält die
Drift auf null. \textbf{Warum nicht der Accel allein:} Der Beschleunigungssensor misst
\emph{jede} Beschleunigung, nicht nur die Schwerkraft --- sobald sich das Gerät bewegt, verfälscht
die Bewegungsbeschleunigung den Winkel, und er rauscht ohnehin. Allein genommen wäre er bei jeder
Erschütterung unbrauchbar. Darum \emph{beide}: Das Gyro liefert die ruhigen, schnellen
Änderungen, der Accel die langsame, driftfreie Korrektur. Genau diese Komplementarität --- der eine
gut, wo der andere schwach ist --- ist der Grund, warum Fusion mehr ist als die Summe ihrer Teile.
\end{loesung}

Sensorfusion verwandelt mehrere unvollkommene Messungen in eine verlässliche Aussage. All diese
Daten --- Messwerte, Kalibrierungen, Lagen --- wollen oft dauerhaft gespeichert sein. Welche
Speichertechnologien ein Mikrocontroller dafür hat und wann man welche nimmt, klärt das nächste
Kapitel.
