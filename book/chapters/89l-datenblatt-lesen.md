\part{Aus der Praxis}

# 89l Das Datenblatt lesen

\epigraph{„Das Datenblatt ist langweilig, lang und entscheidend. Wer es überspringt, bezahlt mit Tagen der Fehlersuche.“}{--- Mammut}

Jede ernsthafte Firmware-Arbeit beginnt mit einem Dokument, das niemand gern liest: dem
*Datenblatt*. Für einen Mikrocontroller hat es oft mehrere hundert Seiten, für einen Sensor ein
paar Dutzend. Es ist keine Lektüre für den Abend, sondern ein *Nachschlagewerk* --- und wer weiß,
*wie* man es benutzt, findet in Minuten, was andere im Code tagelang raten. Dieses Kapitel ist eine
Anleitung zum gezielten Lesen.

## Die Anatomie eines Datenblatts

Datenblätter folgen fast immer demselben Aufbau. Wer die Teile kennt, springt sofort zum
richtigen:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=3.5mm]
  \tikzstyle{d}=[draw, rounded corners, align=center, minimum width=42mm, minimum height=7mm, fill=codeBg]
  \node[d] (feat) {\textbf{Features} --- schneller Überblick};
  \node[d, below=of feat] (pin) {\textbf{Pinout \& Pin-Tabelle} --- welches Bein was kann};
  \node[d, below=of pin] (func) {\textbf{Funktionsbeschreibung} --- wie die Peripherie denkt};
  \node[d, below=of func] (reg) {\textbf{Registerkarten} --- jedes Bit, jede Adresse};
  \node[d, below=of reg] (elec) {\textbf{Electrical Characteristics} --- Grenzen \& Timing};
  \draw[pickyGray,->] (feat)--(pin); \draw[pickyGray,->] (pin)--(func);
  \draw[pickyGray,->] (func)--(reg); \draw[pickyGray,->] (reg)--(elec);
\end{tikzpicture}
\caption{Der typische Aufbau eines Datenblatts. Für die Firmware zählen vor allem die Register- und die Electrical-Characteristics-Abschnitte.}
\end{figure}

- **Features / Übersicht:** die erste Seite, ein Verkaufsprospekt --- gut für den ersten Eindruck,
  nicht für Details.
- **Pinout und Pin-Tabelle:** welches physische Bein welche Funktionen tragen kann (ein Pin hat
  meist mehrere). Hier klärt sich, ob der gewünschte UART-Pin überhaupt an der gewünschten Stelle
  liegt (Kapitel 86).
- **Funktionsbeschreibung:** die *Prosa* zu jeder Peripherie --- wie der Timer zählt, wie der ADC
  auslöst. Das liest man *einmal* ganz, wenn man eine Peripherie neu benutzt.
- **Registerkarten:** die genaue Bedeutung *jedes Bits* in *jedem Register*, mit Adresse. Das ist
  das Herz für den Treiber-Code --- hier schlägt man *beim Schreiben* jeder Registerzeile nach.
- **Electrical Characteristics:** die *Grenzen* --- maximale Spannungen, Ströme, Temperaturen --- und
  die *Timing-Diagramme*. Hier entscheidet sich, ob die Hardware das Vorhaben überhaupt aushält.

## Zwei Abschnitte, die über Erfolg entscheiden

Zwei Teile werden am häufigsten übersprungen und rächen sich am bittersten.

**Die Registerkarten** liest man nicht von vorn bis hinten, sondern *punktgenau*: Will man den ADC
einrichten, sucht man dessen Kontrollregister, liest Bit für Bit, was es bewirkt, und setzt im Code
*genau* diese Bits. Jedes ,,reserved``-Bit lässt man, wie das Datenblatt es vorschreibt (meist 0).
Rät man hier statt nachzuschlagen, bekommt man die unerklärlichsten Fehler.

**Die Timing-Diagramme** in den Electrical Characteristics sagen, *wie schnell* etwas darf: wie
lange ein Reset-Puls mindestens dauern muss, wie viele Nanosekunden ein Signal vor der Taktflanke
stabil sein muss (*setup time*), wie lange danach (*hold time*). Für selbstgetimte Protokolle
(1-Wire, bit-banging) sind sie das Gesetz (Kapitel 59).

\begin{hinweis}[Absolute Maximum Ratings sind keine Betriebswerte]
Ganz vorn in den Electrical Characteristics stehen die \emph{Absolute Maximum Ratings}. Ein
verbreiteter, teurer Irrtum ist, das seien die erlaubten Betriebswerte. Sie sind das \emph{Gegenteil}:
die Werte, bei deren Überschreiten der Chip \emph{Schaden} nimmt --- die Klippe, nicht der Weg. Der
\emph{sichere Betriebsbereich} (\emph{Recommended Operating Conditions}) liegt deutlich darunter. Wer
ein Gerät nahe den Absolute Maximum Ratings betreibt, lebt gefährlich. Firmware, die Ausgänge oder
Ströme steuert, muss im \emph{empfohlenen} Bereich bleiben, nicht am Maximum.
\end{hinweis}

\begin{aufgabe}[Die richtige Stelle finden]
Zu welchem Abschnitt des Datenblatts schlagen Sie jeweils auf? (a) Sie wollen wissen, ob Pin RC6 den
UART-Sender tragen kann. (b) Ihr I²C-Sensor antwortet nicht; Sie wollen prüfen, ob Sie das
Konfigurationsregister richtig gesetzt haben. (c) Sie fragen sich, ob ein GPIO-Pin eine LED mit
15\,mA direkt treiben darf.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Pinout / Pin-Tabelle.} Dort steht je Bein, welche alternativen Funktionen es tragen kann
--- also ob die UART-TX-Funktion auf RC6 gelegt werden kann oder ob sie an einem anderen Pin liegt.
Das ist eine reine ,,welches Bein kann was``-Frage (Kapitel 86). \textbf{(b) Registerkarten} (des
Sensors bzw. der I²C-Peripherie). Antwortet der Sensor nicht, prüft man Bit für Bit, ob das
Konfigurationsregister die richtigen Werte trägt --- und ob man die richtige \emph{Adresse} und das
richtige \emph{Register} anspricht. Die Funktionsbeschreibung daneben erklärt, was die Bits
bedeuten (Kapitel 58). \textbf{(c) Electrical Characteristics.} Ob ein Pin 15\,mA treiben darf,
ist eine elektrische Grenze: Dort stehen der maximale Ausgangsstrom \emph{pro Pin} \emph{und} die
Summengrenze über alle Pins (oft wird letztere übersehen!). Liegt die LED darüber, braucht sie einen
Transistor (Kapitel 76). \textbf{Die Lehre:} Jede Frage hat ihren Abschnitt --- Pin-Fähigkeit →
Pinout, Bit-Bedeutung → Register, physikalische Grenze → Electrical Characteristics. Das Datenblatt
beantwortet fast jede Firmware-Frage \emph{sofort}, wenn man weiß, wo man schaut. Raten ist immer der
langsamere Weg.
\end{loesung}

Das Datenblatt sagt, was der Chip kann. Was er im eigenen Aufbau wirklich *tut*, verrät es nicht ---
das zeigt erst das Werkzeug am laufenden Gerät. Wie man der Firmware beim Arbeiten zusieht und wo
der Simulator endet und die echte Hardware beginnt, klärt das nächste Kapitel.
