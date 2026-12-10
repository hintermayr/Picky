# 82 EMV und Signalintegrität: wenn es nur fast funktioniert

\epigraph{„Das tückischste Gerät ist das, das meistens läuft. Der Fehler, der nur manchmal kommt, wohnt oft in der Masse.“}{--- Mammut}

Manche Fehler stehen nicht im Code und nicht im Schaltplan --- sie wohnen in der *physischen
Wirklichkeit* der Platine: in Masseschleifen, in eingekoppeltem Rauschen, in Leitungen, die sich
wie Antennen benehmen. Das Gerät läuft auf dem Labortisch tadellos und spinnt im Feld, sobald ein
Motor anläuft oder ein Handy funkt. Dieses Thema --- *elektromagnetische Verträglichkeit* (EMV)
und *Signalintegrität* --- ist kein Firmware-Thema im engeren Sinn, und doch kostet es
Firmware-Entwickler mehr Nächte als jeder Zeigerfehler. Darum muss man es wenigstens *kennen*.

## Das Problem: der Chip lebt nicht im Vakuum

In der Theorie fließt Strom durch definierte Leitungen und Masse ist überall 0\,V. In der
Wirklichkeit hat jede Leitung Widerstand und wirkt als Antenne, jede schnelle Flanke strahlt
Störungen ab, und ,,Masse`` ist kein einziger Punkt, sondern ein Netz, in dem Ströme kleine
Spannungsunterschiede erzeugen. Ein digitaler Chip mit scharfen Flanken ist dabei zugleich
*Störer* (er strahlt) und *Opfer* (er wird gestört).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=8mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=9mm, align=center}]
  \node[b] (mcu) {MCU};
  \node[b, right=22mm of mcu] (mot) {Motor};
  \draw[pickyGray, line width=0.8pt] (mcu.east) -- (mot.west);
  \draw[decorate, decoration={coil, segment length=2mm, amplitude=1.3mm}, pickyAccentD]
    (0.3,-1) -- (3.0,-1);
  \node[pickyAccentD, font=\scriptsize] at (1.65,-1.5) {Störung koppelt über die gemeinsame Masse};
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (mot.south) to[out=-90,in=0] (3.0,-1);
\end{tikzpicture}
\caption{Der Motor stört über die \emph{gemeinsame} Masseleitung in die MCU --- ein klassischer Kopplungsweg, den kein Schaltplan zeigt.}
\end{figure}

## Entkopplung: der Kondensator am Chip

Die erste und wichtigste Maßnahme: der *Entkopplungskondensator* (auch *Abblockkondensator*).
Direkt an den Versorgungspins jedes Chips sitzt ein kleiner Kondensator (typisch 100\,nF), der
als lokaler Energiespeicher dient. Wenn der Chip in einem Augenblick viel Strom zieht (eine
Flanke schaltet), liefert ihn der nahe Kondensator --- statt dass der Strom durch die lange,
widerstands- und induktivitätsbehaftete Versorgungsleitung geholt werden muss, was dort einen
Spannungseinbruch erzeugte.

\begin{hinweis}[Der 100-nF-Kondensator, den man nie vergessen darf]
Je ein 100-nF-Kondensator \emph{direkt} an den Versorgungspins jedes Chips --- so nah wie
möglich --- ist die wirksamste und billigste EMV-Maßnahme überhaupt. Fehlt er, bricht die
Versorgung bei jeder Lastspitze kurz ein, und der Chip tut Unerklärliches: sporadische Resets,
verschluckte Bits, Abstürze unter Last. Viele ,,Firmware``-Fehler, die niemand findet, sind in
Wahrheit fehlende oder zu weit entfernte Abblockkondensatoren. Wenn ein Gerät sich rätselhaft
verhält, \emph{besonders unter Last}, ist die Stromversorgung der erste Verdächtige --- noch vor
dem Code.
\end{hinweis}

## Masseführung: der heimliche Hauptschuldige

,,Masse`` ist der am meisten unterschätzte Teil jeder Schaltung. Fließt der große Strom eines
Motors durch dieselbe Masseleitung, an der auch ein empfindlicher Sensor hängt, erzeugt er dort
kleine Spannungsschwankungen --- und der Sensor misst sie als Störung mit (*Masseschleife*,
*ground bounce*). Die Gegenmittel sind handwerklich:

- **Sternmasse** --- alle Massen laufen an *einem* Punkt zusammen, statt in einer Kette, sodass
  der Motorstrom nicht durch die Sensormasse fließt.
- **Getrennte Masseflächen** für laute (Leistung) und leise (Analog) Bereiche, an einem Punkt
  verbunden.
- **Kurze, breite Masseleitungen** mit wenig Widerstand und Induktivität.

\begin{hinweis}[Analog und digital: getrennt denken]
Ein wiederkehrendes Muster: Der analoge ADC-Teil (Kapitel 80) und der laute digitale/Leistungs-
teil sollten ihre eigene, saubere Masse haben, die sich nur an \emph{einem} Punkt (nahe der
Versorgung) treffen. Sonst ,,hört`` der empfindliche ADC jede digitale Flanke und jeden
Motorstrom in seiner Masse mit --- und die schönste Signalkette aus Kapitel 81 nützt nichts. Die
Trennung von analoger und digitaler Masse ist eine der wichtigsten Layout-Entscheidungen; die
Firmware kann einen schlechten Masseplan nicht reparieren.
\end{hinweis}

## Was die Firmware beitragen kann

EMV ist überwiegend ein Hardware- und Layout-Thema --- aber die Firmware ist nicht machtlos:

- **Langsamere Flanken.** Manche PICs erlauben, die *Slew Rate* (Flankensteilheit) der Ausgänge
  zu drosseln. Langsamere Flanken strahlen weniger. Wo kein hohes Tempo nötig ist, hilft das.
- **Nicht alles gleichzeitig schalten.** Schaltet die Firmware viele Ausgänge *im selben Takt*,
  summieren sich die Störungen. Ein leichtes Versetzen entzerrt sie.
- **Software-Entstörung.** Eine CRC (Kapitel 71) auf Datenleitungen, Mehrfachmessung beim ADC
  (Kapitel 80), Plausibilitätsprüfungen (Kapitel 43) fangen *Folgen* von Störungen ab, auch wenn
  sie die Ursache nicht beseitigen.

\begin{aufgabe}[Einen ,,Geisterfehler`` einkreisen]
Ein Gerät läuft auf dem Tisch perfekt. Im Einsatz --- an eine Maschine montiert, neben einem
Schütz --- stürzt es gelegentlich ab, immer dann, wenn das Schütz schaltet. Code und Schaltplan
sehen fehlerfrei aus. Nennen Sie die drei wahrscheinlichsten physischen Ursachen und je eine
Gegenmaßnahme --- und warum sucht man den Fehler hier zuletzt in der Firmware?
\end{aufgabe}

\begin{loesung}
Das Muster ,,Absturz genau beim Schalten eines Schützes`` schreit nach einer \emph{Störkopplung},
nicht nach einem Softwarefehler. Drei wahrscheinliche Ursachen: \textbf{(1) Versorgungseinbruch}
--- das Schütz zieht beim Schalten einen Stromstoß, der die Versorgung der MCU kurz einbrechen
lässt und sie resettet. Gegenmittel: kräftigere Abblockung, getrennte Versorgung, ein größerer
Pufferkondensator. \textbf{(2) Eingekoppelte Spannungsspitze} --- die Schütz-Spule erzeugt beim
Abschalten eine hohe Induktionsspannung, die über Leitungen oder Masse in die MCU koppelt.
Gegenmittel: eine \emph{Freilaufdiode} (bzw.\ ein RC-Glied) über der Spule, die die Spitze
erstickt --- die klassische, oft vergessene Maßnahme. \textbf{(3) Masseschleife} --- der
Schaltstrom fließt durch eine gemeinsame Masse und stört. Gegenmittel: saubere Sternmasse,
getrennte Massen. \textbf{Warum zuletzt die Firmware?} Weil das Symptom \emph{zeitlich an ein
physisches Ereignis gekoppelt} ist (das Schütz), nicht an einen Programmzustand --- Software
stürzt nicht ,,weil nebenan etwas schaltet`` ab, es sei denn über den Umweg einer physischen
Störung. Wer hier tagelang den Code durchsucht, sucht am falschen Ort; die Freilaufdiode über der
Spule löst solche Fälle öfter als jede Codeänderung. Die Lehre: Ein Fehler, der mit einem
\emph{elektrischen Ereignis in der Umgebung} korreliert, ist bis zum Beweis des Gegenteils ein
EMV-Problem.
\end{loesung}

Mit EMV und Masseführung haben wir die physische Wirklichkeit berührt, in der Firmware läuft.
Diese Wirklichkeit liefert ihre Daten über Sensoren --- und die sind selten so einfach, wie ihr
Datenblatt verspricht. Wie man einen Sensor von seiner Kennlinie bis zur Kalibrierung wirklich
versteht, zeigt das nächste Kapitel.
