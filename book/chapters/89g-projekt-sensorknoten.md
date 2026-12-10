# 89g Projekt 3: Ein funkender Sensorknoten für Jahre

\epigraph{„Jedes Mikroampere, das man im Schlaf verschwendet, bezahlt man mit Wochen Batterielaufzeit.“}{--- Mammut}

Das dritte Projekt treibt die Sparsamkeit auf die Spitze. Ein kleiner Sensorknoten misst
Temperatur und Luftfeuchte, funkt den Wert alle zehn Minuten per BLE (Kapitel 89a) und soll
*zwei Jahre* aus einer einzigen Knopfzelle laufen. Hier entscheidet nicht die Rechenleistung,
sondern die *Energiebilanz* --- und die ist zu neunundneunzig Prozent eine Frage dessen, was das
Gerät im Schlaf tut.

## Schritt 1: Die Energiebilanz als erste Anforderung

Bei einem Batteriegerät ist die Rechnung die eigentliche Spezifikation. Eine kleine Knopfzelle
liefert grob 220\,mAh. Zwei Jahre sind rund 17\,500 Stunden. Der *durchschnittliche* Strom darf
also höchstens etwa $220\,\text{mAh} / 17\,500\,\text{h} \approx 12{,}6\,\mu\text{A}$ betragen. Das
ist winzig --- und es zwingt uns, jedes Mikroampere zu verfolgen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \draw[pickyGray,->] (0,0)--(7,0) node[right]{$t$};
  \draw[pickyGray,->] (0,0)--(0,1.8) node[above]{$I$};
  % long sleep baseline with short tall spikes
  \draw[pickyAccentD, thick] (0,0.1)--(2.6,0.1);
  \draw[pickyAccentD, thick] (2.6,0.1)--(2.6,1.4)--(2.9,1.4)--(2.9,0.1);
  \draw[pickyAccentD, thick] (2.9,0.1)--(5.5,0.1);
  \draw[pickyAccentD, thick] (5.5,0.1)--(5.5,1.4)--(5.8,1.4)--(5.8,0.1);
  \draw[pickyAccentD, thick] (5.8,0.1)--(7,0.1);
  \node[pickyGray, font=\scriptsize] at (1.3,0.35) {Schlaf: $\sim$1\,\textmu A};
  \node[pickyAccentD, font=\scriptsize, align=center] at (2.75,1.65) {wach +\\funken};
\end{tikzpicture}
\caption{Die Stromkurve eines Sensorknotens: lange, flache Schlafphasen, unterbrochen von kurzen, hohen Spitzen beim Messen und Funken. Der Mittelwert entscheidet die Laufzeit.}
\end{figure}

Der durchschnittliche Strom ist die *Fläche* unter dieser Kurve: lange Schlafphasen bei einem
Mikroampere, selten unterbrochen von kurzen, kräftigen Spitzen beim Messen und Funken. Zwei Hebel
gibt es --- die Spitzen *kürzer* machen und die Grundlinie *tiefer* legen.

## Schritt 2: Die Spitzen kurz halten

Das Funken ist der mit Abstand hungrigste Vorgang. Also funkt der Knoten so *selten* und so *kurz*
wie möglich: Er misst, schaltet das Funkmodul nur für den Bruchteil einer Sekunde ein, sendet den
winzigen Messwert, schaltet es wieder aus. Alles, was die Wachzeit verlängert --- unnötige Rechnerei,
Warten mit laufendem Takt, ein langsamer Sensor, der bei vollem Verbrauch ,,aufwärmt`` ---, kostet
direkt Batterie. Die Kunst ist, jede Wachphase auf das Nötigste zu stauchen.

## Schritt 3: Die Grundlinie tief legen

Zwischen den Spitzen zählt jedes Mikroampere der *Grundlinie*. Hier wirkt alles aus Kapitel 55:
tiefster Schlafmodus (RAM gehalten, Takt aus, nur die Weckuhr läuft); alle Peripherie abgeschaltet;
jeder Pin definiert, damit kein schwebender Eingang Querstrom zieht; keine LED, die ,,nur kurz``
leuchtet. Geweckt wird der Knoten von einem extrem sparsamen Timer/RTC-Alarm.

\begin{hinweis}[Die Grundlinie dominiert die Bilanz]
Es ist verlockend, nur die Funkspitzen zu optimieren --- aber bei zehn Minuten Schlaf je Messung ist
die \emph{Grundlinie} das Entscheidende: Verbraucht der Knoten im Schlaf 10\,\textmu A statt 1\,\textmu A,
ist die Batterie \emph{zehnmal} schneller leer, ganz gleich, wie kurz die Funkspitzen sind. Darum
gilt: zuerst die Grundlinie auf das physikalische Minimum des Chips drücken (mit dem Amperemeter
nachmessen, nicht glauben!), dann die Spitzen kürzen. Ein einziger vergessener Pull-up oder ein
Sensor, der nicht in den Standby geht, ruiniert die ganze Zwei-Jahre-Rechnung.
\end{hinweis}

## Schritt 4: Messen statt glauben

Energiebilanzen rechnet man vorab, aber man *glaubt* ihnen erst nach der Messung. Mit einem genauen
Strommessgerät (für die Mikroampere der Grundlinie *und* die Milliampere-Spitzen braucht es
Dynamik) misst man beide Anteile und rechnet den Durchschnitt aus. Erst diese Messung sagt, ob die
zwei Jahre halten --- oder wo das Leck sitzt.

\begin{aufgabe}[Die Zwei-Jahre-Rechnung aufstellen]
Der Knoten schläft bei 1{,}5\,\textmu A. Alle 10 Minuten ist er für 0{,}5\,s wach und zieht dabei im
Mittel 8\,mA (Messen + Funken). Die Zelle hat 220\,mAh. Reicht das für zwei Jahre? Rechnen Sie den
durchschnittlichen Strom aus und nennen Sie den dominierenden Anteil.
\end{aufgabe}

\begin{loesung}
\textbf{Wach-Anteil:} In jeder Stunde ist der Knoten $6 \times 0{,}5\,\text{s} = 3\,\text{s}$ wach
(6 Messungen pro Stunde). Als Bruchteil einer Stunde (3600\,s): $3/3600 \approx 0{,}083\,\%$. Der
mittlere Beitrag der Wachphasen: $8\,\text{mA} \times 0{,}083\,\% \approx 6{,}7\,\mu\text{A}$.
\textbf{Schlaf-Anteil:} rund $1{,}5\,\mu\text{A}$ fast die ganze Zeit. \textbf{Durchschnitt:}
$6{,}7 + 1{,}5 \approx \mathbf{8{,}2}\,\mu\text{A}$. \textbf{Laufzeit:} $220\,\text{mAh} / 8{,}2\,\mu\text{A}
= 220\,000\,\mu\text{Ah} / 8{,}2\,\mu\text{A} \approx 26\,800\,\text{h} \approx \mathbf{3{,}1\,Jahre}$.
\textbf{Das reicht} für zwei Jahre, sogar mit Reserve (die man braucht: Die Zelle altert, die
Selbstentladung kommt hinzu, Kälte senkt die Kapazität). \textbf{Dominierender Anteil:} hier die
\emph{Wachphasen} (6{,}7 von 8{,}2\,\textmu A) --- weil der Schlaf schon vorbildlich tief ist. Würde der
Schlaf dagegen 15\,\textmu A ziehen (schlampig optimiert), stiege der Durchschnitt auf über 21\,\textmu A
und die Laufzeit fiele unter 1{,}2 Jahre --- die Zwei-Jahre-Anforderung wäre gerissen. Die Lehre:
Erst rechnen, welcher Anteil dominiert, \emph{dann} dort optimieren; und immer mit Reserve rechnen,
weil die reale Batterie weniger hergibt als das Datenblatt verspricht (Kapitel 55).
\end{loesung}

Drei Projekte, drei Schwerpunkte: Speicher, Echtzeit, Energie. Gemeinsam ist ihnen der Weg ---
Anforderungen zuerst, Bausteine danach, Timing und sichere Zustände bewusst, und am Ende das
Messen statt des Glaubens. Mehr Handwerk braucht es nicht; es nur \emph{anzuwenden}, ist alles.
In den Projekten tauchten immer wieder dieselben kleinen Techniken auf --- ein Kommando
einlesen, einen Wert ohne Fließkomma berechnen, einen Analogwert ausgeben. Der letzte Teil
sammelt diese wiederkehrenden Handgriffe, bevor die Anhänge zum Nachschlagen übernehmen.
