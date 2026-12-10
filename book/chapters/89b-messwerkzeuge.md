# 89b Dem Signal zusehen: Oszilloskop und Logic-Analyzer

\epigraph{„Der Debugger zeigt, was die Software denkt. Das Oszilloskop zeigt, was wirklich geschieht.“}{--- Mammut}

Firmware steuert die physische Welt, und irgendwann weicht die physische Welt von dem ab, was der
Code annimmt. Dann hilft kein `printf` mehr --- dann muss man dem Signal selbst zusehen. Zwei
Werkzeuge tun das: das *Oszilloskop* zeigt die Spannung über der Zeit, der *Logic-Analyzer* zeigt
viele digitale Leitungen zugleich. Dieses Kapitel sagt, wann man welches nimmt und wie man damit
Firmware-Fehler findet, die im Code unsichtbar sind.

## Oszilloskop: die Form der Spannung

Ein Oszilloskop zeichnet die *analoge* Spannung an einem Punkt über der Zeit --- es zeigt die
*Form* eines Signals: Flanken, Überschwinger, Rauschen, Pegel. Für Firmware-Entwickler ist es das
Werkzeug, um Dinge zu sehen, die zwischen den Bits liegen:

- Ist die Versorgungsspannung beim Einschalten sauber, oder bricht sie ein?
- Haben die Flanken eines Signals die erwartete Steilheit, oder sind sie ,,verschliffen`` (zu große
  Kapazität, zu schwacher Treiber)?
- Prellt ein Taster wirklich, und wie lange?
- Trifft ein PWM-Signal das erwartete Tastverhältnis?

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(6,0) node[right]{$t$};
  \draw[pickyGray,->] (0,-0.2)--(0,1.6) node[above]{$U$};
  % ideal digital edge (dashed)
  \draw[pickyGray, dashed] (1,0)--(1,1.2)--(3,1.2);
  \node[pickyGray, font=\scriptsize] at (2,1.45) {ideal};
  % real: slow rise + overshoot
  \draw[pickyAccentD, thick] (1,0) .. controls (1.5,0.2) and (1.6,1.5) .. (2.0,1.35)
        .. controls (2.3,1.25) and (2.6,1.2) .. (3,1.2);
  \node[pickyAccentD, font=\scriptsize] at (2.1,0.3) {real: Anstieg + Überschwinger};
\end{tikzpicture}
\caption{Das Oszilloskop zeigt, was kein Debugger sieht: die ideale Flanke (gestrichelt) gegen die reale mit endlicher Anstiegszeit und Überschwinger.}
\end{figure}

\begin{hinweis}[Der Trigger ist der halbe Erfolg]
Die wichtigste Fähigkeit eines Oszilloskops ist der \emph{Trigger}: Er sagt dem Gerät, \emph{wann}
es ein Bild festhalten soll --- etwa ,,bei der steigenden Flanke an Kanal 1`` oder ,,wenn der Pegel
unter 3\,V fällt``. Ohne sauberen Trigger ,,läuft`` das Bild und man sieht Matsch. Mit dem richtigen
Trigger fängt man genau das seltene Ereignis ein --- den einen Spannungseinbruch, den einen
fehlerhaften Impuls. Lernen Sie den Trigger Ihres Geräts, bevor Sie alles andere lernen.
\end{hinweis}

## Logic-Analyzer: viele Bits zugleich, mit Bedeutung

Wo das Oszilloskop die *Form* einer oder zweier Leitungen zeigt, zeigt der *Logic-Analyzer* den
*logischen Pegel* (0/1) vieler Leitungen gleichzeitig --- und, das ist der Clou, er kann *Protokolle
dekodieren*. Hängt man ihn an SDA und SCL, zeigt er nicht nur die Flanken, sondern gleich die
dekodierten I²C-Bytes mit Adresse, ACK und Daten. Für Busfehler (Kapitel 56--61) ist das
unbezahlbar: Man sieht *sofort*, ob der falsche Slave antwortet, ob ein ACK fehlt, ob der SPI-Modus
nicht passt.

\begin{werkstatt}[Welches Werkzeug für welche Frage?]
\textbf{Geht es um die \emph{Form} oder den \emph{Pegel}?} Spannungseinbruch, Rauschen, Flankensteilheit,
analoge Sensorwerte → \textbf{Oszilloskop}. \\
\textbf{Geht es um den \emph{Inhalt} eines digitalen Busses?} Welche Bytes laufen über I²C/SPI/UART,
stimmt das Timing, antwortet der richtige Teilnehmer → \textbf{Logic-Analyzer} mit
Protokoll-Dekoder.\\
Faustregel: Analoges und Einzelflanken → Skop. Digitale Busse und Protokolle → Logic-Analyzer. Für
Firmware-Arbeit ist ein günstiger USB-Logic-Analyzer oft das meistgenutzte Werkzeug überhaupt.
\end{werkstatt}

\begin{aufgabe}[Fehler und Werkzeug zuordnen]
Welches Werkzeug greifen Sie bei welchem Symptom, und warum? (a) Ein I²C-Sensor liefert sporadisch
Mist; Sie vermuten, ein zweiter Teilnehmer stört. (b) Der PIC startet manchmal nicht sauber; Sie
vermuten einen Einbruch der Versorgungsspannung beim Einschalten eines Motors.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Logic-Analyzer} mit I²C-Dekoder. Die Frage ist eine \emph{Inhalts}- und \emph{Timing}-Frage
auf einem digitalen Bus: Welche Adressen, welche ACKs, wer sendet wann? Der Analyzer zeigt die
dekodierten Bytes und macht sofort sichtbar, ob ein zweiter Teilnehmer mit derselben Adresse
antwortet, ob ein ACK fehlt oder ob zwei Master kollidieren. Ein Oszilloskop zeigte hier nur
Flankensalat, den man mühsam von Hand dekodieren müsste. \textbf{(b) Oszilloskop.} Das ist eine
\emph{analoge Form}-Frage: Bricht die Spannung ein, und wie tief/wie lange? Nur das Skop zeigt den
Verlauf der Versorgungsspannung über die Zeit --- mit einem Trigger ,,wenn $U$ unter 3\,V fällt``
fängt man den seltenen Einbruch beim Motoranlauf ein und misst seine Tiefe und Dauer. Daraus folgt
die Abhilfe (größerer Pufferkondensator, getrennte Versorgung, Brownout-Grenze anpassen ---
Kapitel 82). Die Lehre: \emph{Pegel/Inhalt digital} → Logic-Analyzer; \emph{Form/Spannung analog} →
Oszilloskop. Das richtige Werkzeug halbiert die Suchzeit.
\end{loesung}

Werkzeuge zeigen den Fehler. Dass man einen einmal gefundenen Fehler nicht wieder einschleppt und
jede Änderung nachvollziehbar bleibt, sichert ein anderes Werkzeug --- die Versionsverwaltung, von
der das nächste Kapitel handelt.
