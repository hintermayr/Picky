# 89k Analog ausgeben: DAC und Komparator

\epigraph{„Der ADC bringt die Welt in den Chip. Der DAC und der Komparator bringen den Chip zurück in die Welt.“}{--- Mammut}

Das Buch hat ausführlich gezeigt, wie der Mikrocontroller analoge Werte *einliest* (ADC,
Kapitel 24, 80). Der umgekehrte Weg kommt seltener vor und ist darum weniger bekannt: einen
analogen Wert *ausgeben* (DAC) und zwei analoge Spannungen *vergleichen* (Komparator). Beide sind
kleine, oft übersehene Peripherien, die manches Problem elegant lösen. Dieses Kapitel stellt sie vor
und grenzt sie gegen die bekannten Werkzeuge ab.

## Der DAC: eine echte analoge Spannung

Ein *Digital-Analog-Wandler* (DAC) tut das Gegenteil des ADC: Aus einem digitalen Wert erzeugt er
eine *echte, stufig einstellbare Gleichspannung* am Pin. Wo PWM (Kapitel 25) nur *schaltet* und
erst ein Tiefpassfilter einen Mittelwert daraus macht, liefert der DAC die Spannung *direkt* ---
ruhig, ohne Schaltfrequenz, sofort.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % PWM: square wave + averaged line
  \node[pickyGray, font=\scriptsize] at (1.3,1.9) {PWM + Filter};
  \draw[pickyGray, thick] (0,0)--(0,1)--(0.4,1)--(0.4,0)--(0.8,0)--(0.8,1)--(1.2,1)--(1.2,0)--(1.6,0)--(1.6,1)--(2.0,1)--(2.0,0)--(2.4,0);
  \draw[pickyAccentD, thick, dashed] (0,0.55)--(2.4,0.55);
  % DAC: stepped line rising
  \node[pickyGray, font=\scriptsize] at (5.0,1.9) {DAC};
  \draw[pickyAccentD, thick] (3.6,0.1)--(4.0,0.1)--(4.0,0.4)--(4.4,0.4)--(4.4,0.75)--(4.8,0.75)--(4.8,1.1)--(5.2,1.1)--(5.2,1.4)--(5.6,1.4)--(5.6,1.0)--(6.0,1.0);
\end{tikzpicture}
\caption{PWM schaltet und braucht ein Filter, um im Mittel eine Spannung zu ergeben (gestrichelt); der DAC stellt die Spannung direkt in Stufen ein.}
\end{figure}

Wofür nimmt man ihn? Für langsam veränderliche *Referenz-* oder *Steuerspannungen*: die
Schwelle eines Komparators einstellen, einen Verstärker vorspannen, einen Sollwert als Spannung an
eine analoge Schaltung geben, einfache Wellenformen oder Töne erzeugen. Der DAC der kleinen PICs hat
meist eine bescheidene Auflösung (5 bis 10 Bit) --- für Referenzspannungen genügt das, für
hochwertiges Audio nicht.

\begin{hinweis}[DAC oder gefiltertes PWM?]
Oft stehen beide zur Wahl. \textbf{DAC:} ruhige Spannung ohne Schaltfrequenz, sofort stabil, aber
begrenzte Auflösung und Ausgangsstrom, und nicht jeder Chip hat einen. \textbf{Gefiltertes PWM:}
auf fast jedem Chip verfügbar, feine Auflösung über das Tastverhältnis, aber es braucht ein
RC-Filter, hat eine Einschwingzeit und eine Restwelligkeit (Kapitel 25). Faustregel: Braucht man
\emph{eine ruhige Referenzspannung sofort} und hat einen DAC → DAC. Braucht man \emph{feine
Auflösung} oder hat keinen DAC → gefiltertes PWM. Für eine sich schnell ändernde, saubere
Signalform ist ein externer DAC-Baustein (über SPI/I\textsuperscript{2}S) die bessere Wahl.
\end{hinweis}

## Der Komparator: schneller als jeder ADC-Vergleich

Ein *analoger Komparator* vergleicht zwei Spannungen und liefert *ein* digitales Bit: Ist Eingang A
größer als Eingang B? Das klingt wie ein ADC mit anschließendem \texttt{if} --- aber der Komparator
tut es in *Hardware*, in Nanosekunden, *ohne* die CPU und *ohne* die Wandlungszeit eines ADC. Er
kann sein Ergebnis sogar direkt an einen Pin legen oder einen Interrupt auslösen.

Das macht ihn unschlagbar für *schnelle Schwellwert-Reaktionen*: eine Überstromabschaltung, die in
Mikrosekunden greifen muss; ein Nulldurchgangsdetektor für die Netzspannung; ein Wächter, der Alarm
schlägt, sobald eine Spannung eine Grenze überschreitet --- alles, während die CPU schläft oder
anderes tut.

\begin{aufgabe}[ADC, Komparator oder DAC?]
Wählen Sie für drei Aufgaben die passende analoge Peripherie und begründen Sie: (a) eine
Schutzschaltung muss den Motor \emph{binnen weniger Mikrosekunden} abschalten, wenn der Strom
(als Spannung über einem Messwiderstand) eine Grenze übersteigt; (b) die Firmware soll die
Batteriespannung regelmäßig als Zahl in Volt anzeigen; (c) die Firmware soll eine einstellbare
Referenzspannung erzeugen, gegen die eine externe analoge Schaltung vergleicht.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Komparator.} Die Anforderung ,,binnen weniger Mikrosekunden`` schließt den ADC aus: Eine
ADC-Wandlung plus Software-Vergleich dauert zu lange und bindet die CPU. Der Komparator vergleicht
die Strom-Spannung in Hardware mit einer Schwelle und kann die Abschaltung \emph{ohne} die CPU
auslösen (direkt an einen Pin oder per Interrupt) --- genau die geforderte Blitzreaktion. Die Schwelle
kann man übrigens mit einem \emph{DAC} einstellbar machen. \textbf{(b) ADC.} Hier braucht man einen
\emph{Zahlenwert} (Volt zum Anzeigen), nicht nur ein Ja/Nein, und es eilt nicht --- der ADC
digitalisiert die Batteriespannung, die Firmware rechnet sie in Volt um (Kapitel 24, 80). Komparator
(nur ein Bit) und DAC (gibt aus, liest nicht) passen nicht. \textbf{(c) DAC.} Es soll eine
\emph{analoge Spannung ausgegeben} werden, die eine externe Schaltung als Referenz nutzt --- das ist
die Kernaufgabe des DAC. Ein ADC liest nur ein; gefiltertes PWM ginge als Alternative, wenn kein DAC
da ist oder feinere Auflösung nötig wäre. \textbf{Die Lehre:} Die drei analogen Peripherien decken
drei Richtungen ab --- \emph{einlesen als Zahl} (ADC), \emph{schnell vergleichen als Bit}
(Komparator), \emph{ausgeben als Spannung} (DAC). Die Frage ,,brauche ich einen Wert, eine
Entscheidung oder eine Ausgabe --- und wie eilig?`` führt direkt zur richtigen.
\end{loesung}

Damit ist der Werkzeugkasten gefüllt: vom Kommando-Interpreter über Tabellen und Zufall bis zur
analogen Ausgabe. Mehr noch als einzelne Techniken zählt die Haltung, die sie verbindet --- die
einfachste Lösung wählen, die die Aufgabe erfüllt, jeder Eingabe misstrauen, und messen statt
glauben. Ein letzter Teil wendet diese Haltung auf vier Dinge an, die in keiner Firmware-Praxis
fehlen: das Datenblatt zu lesen, Daten über den Draht zu verpacken, ein echtes Feldbus-Protokoll zu
sprechen und Geräte sicher aus der Ferne zu aktualisieren.
