# 81 Die analoge Signalkette: verstärken, filtern, schützen

\epigraph{„Ein guter Sensor und ein guter ADC nützen nichts, wenn dazwischen Pfusch liegt.“}{--- Mammut}

Zwischen dem Sensor und dem ADC (Kapitel 80) liegt selten ein nackter Draht. Fast immer braucht
das rohe Sensorsignal eine *Aufbereitung*: Es ist zu schwach und muss verstärkt werden, trägt
Störungen und muss gefiltert werden, oder es gefährdet den empfindlichen Eingang und muss
geschützt werden. Diese *analoge Signalkette* entscheidet mit darüber, ob die Firmware saubere
Daten bekommt. Firmware-Entwickler müssen sie nicht selbst entwerfen --- aber verstehen, sonst
suchen sie Fehler in der Software, die in der Hardware sitzen.

## Verstärken: kleine Signale groß machen

Viele Sensoren liefern winzige Spannungen --- ein Thermoelement einige Millivolt, eine Wägezelle
noch weniger. Ein ADC mit 3,3\,V Bereich würde davon nur die untersten Zählstufen nutzen; die
Auflösung läge brach. Ein *Verstärker* (meist ein Operationsverstärker) hebt das Signal auf den
vollen ADC-Bereich an --- so wird aus wenigen Millivolt ein Signal, das die 4096 Stufen des ADC
ausnutzt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=7mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt}]
  \node[b] (s) {Sensor\\{\scriptsize mV}};
  \node[b, right=of s] (v) {Verstärker\\{\scriptsize $\times$ G}};
  \node[b, right=of v] (f) {Filter\\{\scriptsize Tiefpass}};
  \node[b, right=of f] (p) {Schutz\\{\scriptsize Dioden}};
  \node[b, right=of p] (adc) {ADC};
  \draw[arr] (s)--(v); \draw[arr] (v)--(f); \draw[arr] (f)--(p); \draw[arr] (p)--(adc);
\end{tikzpicture}
\caption{Eine typische Signalkette: verstärken (Pegel), filtern (Störungen weg), schützen (Eingang sichern), dann wandeln.}
\end{figure}

\begin{hinweis}[Verstärken heißt auch: Rauschen mitverstärken]
Ein Verstärker macht das Signal größer --- aber auch jede Störung, die \emph{vor} ihm
eingefangen wurde. Darum verstärkt man so früh wie möglich, nah am Sensor, bevor lange Leitungen
Störungen aufsammeln. Und man wählt die Verstärkung so, dass das größte erwartete Signal gerade
den ADC-Bereich füllt --- nicht mehr, sonst \emph{übersteuert} es (wird oben abgeschnitten), und
nicht viel weniger, sonst bleibt Auflösung ungenutzt. Die richtige Verstärkung ist eine
Gratwanderung zwischen ,,zu klein`` (Auflösung verschenkt) und ,,zu groß`` (Übersteuern).
\end{hinweis}

## Filtern: Störungen vor der Wandlung entfernen

Ein *analoger Tiefpass* --- im einfachsten Fall ein Widerstand und ein Kondensator (ein
*RC-Glied*) --- vor dem ADC entfernt hochfrequente Störungen, bevor sie gewandelt werden. Das
ist nicht dasselbe wie der *digitale* Filter aus Kapitel 73, sondern seine Ergänzung: Der
analoge Filter sitzt *vor* dem ADC und bekämpft, was der digitale danach nicht mehr reparieren
kann.

\begin{hinweis}[Der Anti-Aliasing-Filter: unverzichtbar]
Es gibt einen Filter, den man \emph{nicht} weglassen darf: den \emph{Anti-Aliasing-Filter}. Ein
ADC tastet in festem Takt ab. Enthält das Signal Frequenzen, die \emph{höher} sind als die halbe
Abtastrate, erscheinen sie nach der Wandlung als \emph{falsche, tiefe} Frequenzen --- sie
,,klappen`` in den Nutzbereich (\emph{Aliasing}), und kein digitaler Filter kann sie wieder
heraustrennen, weil sie nun untrennbar im Signal stecken. Ein analoger Tiefpass \emph{vor} dem
ADC, der diese zu hohen Frequenzen entfernt, bevor abgetastet wird, ist darum bei jeder
ernsthaften Signalerfassung Pflicht. Aliasing ist der heimtückischste Analogfehler: Das Signal
sieht plausibel aus, ist aber Unsinn.
\end{hinweis}

## Schützen: den Eingang am Leben halten

Ein Mikrocontroller-Eingang ist empfindlich: Er verträgt nur Spannungen zwischen Masse und
Versorgung (oft 0 bis 3,3\,V), und schon eine kurze Überspannung --- eine statische Entladung, ein
Spannungsspitze von einem Motor, ein falsch angeschlossenes Kabel --- kann ihn zerstören. Darum
schützt man Eingänge, die mit der Außenwelt verbunden sind:

- **Klemmdioden** leiten Spannungen, die über die Versorgung oder unter Masse gehen, ab, bevor
  sie den Pin erreichen.
- **Ein Serienwiderstand** begrenzt den Strom im Fehlerfall.
- **Ein TVS-Baustein** (eine Schutzdiode) fängt kurze Hochspannungsspitzen ab.

\begin{hinweis}[Jeder Draht nach draußen ist eine Antenne --- und ein Einfallstor]
Jede Leitung, die das Gerät verlässt, fängt Störungen ein und kann Überspannung hereintragen.
Interne Signale zwischen zwei Chips auf derselben Platine brauchen selten Schutz; alles, was
über einen Stecker, ein langes Kabel oder nach außen geht, braucht ihn fast immer. Die Regel:
Schütze jeden Eingang, den eine \emph{menschliche Hand oder ein langes Kabel} erreichen kann.
Ein zerstörter Eingang durch eine statische Entladung ist einer der ärgerlichsten Felddefekte
--- und fast immer durch ein paar Cent Schutzbeschaltung vermeidbar.
\end{hinweis}

\begin{aufgabe}[Eine Signalkette für ein Thermoelement entwerfen]
Ein Thermoelement liefert etwa 40\,µV pro Grad, bei bis zu 1000\,°C also höchstens 40\,mV. Sie
wollen das mit einem 12-Bit-ADC (3,3\,V Bereich) auf etwa 1\,°C genau messen. (a) Welche
Verstärkung brauchen Sie, um den ADC-Bereich auszunutzen? (b) Warum ist ein Tiefpassfilter hier
besonders wichtig? (c) Welche Störung bekämpft man bei Thermoelementen typischerweise, und mit
welcher Abtast-/Filterstrategie?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} 40\,mV sollen auf 3,3\,V angehoben werden: Verstärkung $G = 3{,}3\,\text{V} /
0{,}04\,\text{V} \approx 82$. Dann entspricht der volle ADC-Bereich 1000\,°C, und eine Zählstufe
ist $1000 / 4096 \approx 0{,}24\,\text{°C}$ --- fein genug für 1\,°C. \textbf{(b)} Das Signal ist
nach der Verstärkung immer noch klein und die Verstärkung hoch ($\times 82$) --- jede eingefangene
Störung wird 82-fach mitverstärkt. Ein Tiefpass entfernt diese Störungen, bevor sie den ADC
erreichen; ohne ihn ersäuft das langsame Temperatursignal im Rauschen. \textbf{(c)} Die
typische Störung ist die \textbf{Netzbrummstörung} (50\,Hz bzw.\ 60\,Hz) aus der Umgebung, die
lange Thermoelement-Leitungen einfangen. Strategie: einen Tiefpass, der 50/60\,Hz stark dämpft,
plus --- sehr wirksam --- über \emph{genau eine Netzperiode} (20\,ms bei 50\,Hz) mitteln: Dann
heben sich die positiven und negativen Halbwellen der Brummstörung exakt auf. Diese Kombination
aus analogem Tiefpass und periodensynchroner Mittelung ist das klassische Rezept für saubere
Thermoelement-Messung --- und zeigt, wie analoge und digitale Signalkette (Kapitel 73, 80)
zusammenspielen.
\end{loesung}

Die Signalkette bringt saubere Analogwerte in den Chip. Doch selbst die beste Kette versagt,
wenn die Platine sie nicht trägt --- wenn Störungen über Masseschleifen und Einstreuung
hereinkommen. Diesem oft unterschätzten Thema, der elektromagnetischen Verträglichkeit, widmet
sich das nächste Kapitel.
