# 20 Takt und Zeit: der Herzschlag der Maschine

\epigraph{„Zeit ist für den Prozessor nichts als das Zählen von Takten.“}{--- Mammut}

Im letzten Kapitel haben wir Beine geschaltet. Jetzt lernen wir, *wann* zu schalten
--- und dafür müssen wir verstehen, wie ein Mikrocontroller überhaupt Zeit erlebt.
Die Antwort ist ernüchternd einfach und zugleich der Schlüssel zu allem Weiteren: Er
erlebt sie gar nicht. Er zählt nur Takte. Alles, was nach Zeit aussieht --- eine
halbe Sekunde warten, eine Frequenz erzeugen, eine Baudrate treffen ---, ist in
Wahrheit Takte zählen.

## Der Oszillator gibt den Takt vor

Im Inneren jedes PIC schwingt ein *Oszillator* und erzeugt einen gleichmäßigen Puls
--- Millionen Mal pro Sekunde. Diese Frequenz heißt Systemtakt, und wir nennen sie im
ganzen Buch `F_CPU`. Sie kann aus verschiedenen Quellen stammen:

- einem **internen** RC-Oszillator (bequem, kein Bauteil nötig, aber ungenau),
- einem externen **Quarz** (präzise, für UART und Timing wichtig),
- einem externen **Takt** von einem anderen Baustein.

Welche Quelle gilt, legt man in den *Config-Bits* fest (Kapitel 9) --- jener
Einstellung, die *vor* dem ersten Befehl greift. Ein falsch gewählter Oszillator ist
die häufigste Ursache dafür, dass ein fehlerfreies Programm scheinbar tot bleibt
oder viel zu schnell/langsam läuft.

\begin{hinweis}[F\_CPU muss stimmen --- überall]
Der Wert \texttt{F\_CPU} ist kein Vorschlag, sondern eine \emph{Zusage}: „Der Chip
läuft wirklich mit dieser Frequenz.“ Picky reicht ihn beim Bauen als
\texttt{-DF\_CPU=...} an den Code weiter (Kapitel 6). Stimmt die Zusage nicht mit den
Config-Bits überein --- sagt der Code 4\,MHz, läuft der Chip aber mit 8 ---, dann sind
\emph{alle} Zeiten doppelt so lang oder kurz: Verzögerungen, Baudraten, Timer. Die
erste Frage bei jedem Timing-Problem lautet darum: Stimmt \texttt{F\_CPU} mit der
Realität überein?
\end{hinweis}

## Vom Takt zur Instruktion

Nicht jeder Takt ist ein Befehl. Auf den klassischen 8-Bit-PICs braucht ein
Instruktionszyklus *vier* Oszillatortakte; die Befehlsrate ist also `F_CPU / 4`. Bei
4 MHz Oszillator führt der Chip somit eine Million einfache Befehle pro Sekunde aus
--- und ein Befehl dauert eine Mikrosekunde. Diese Rechnung ist die Grundlage jeder
takt-genauen Verzögerung.

Auf den 16- und 32-Bit-Familien ist das Verhältnis oft anders (näher an einem Befehl
pro Takt), und es gibt zusätzliche Teiler für die Peripherie (den *Peripheriebus*,
PBCLK). Die Picky-HAL nimmt für die PIC32-Familie standardmäßig an, dass der
Peripherietakt gleich `F_CPU` ist, und lässt sich über `PICKY_PBCLK` anpassen ---
eine Vereinfachung, die man kennen sollte.

## Warten mit der HAL

Die einfachste Form, Zeit zu nutzen, ist zu warten. Die HAL bietet dafür zwei
Funktionen:

```c
hal_delay_ms(500);   /* 500 Millisekunden warten */
hal_delay_us(10);    /* 10 Mikrosekunden warten  */
```

Wie funktioniert so ein `hal_delay_ms`? Im Kern zählt es Takte: Es dreht eine leere
Schleife so oft, wie es bei der bekannten `F_CPU` braucht, um die gewünschte Zeit zu
verstreichen. Auf dem PIC32 nutzt die HAL dafür den *Core-Timer*, einen Zähler, der
mit halbem Systemtakt läuft. In jedem Fall gilt: Die Genauigkeit steht und fällt mit
`F_CPU`.

\begin{hinweis}[Busy-Waiting: einfach, aber teuer]
\texttt{hal\_delay\_ms} ist \emph{blockierend} (engl.\ \emph{busy-waiting}): Die CPU
tut nichts anderes, als zu zählen, bis die Zeit um ist. Für ein Blinklicht ist das
in Ordnung. Für ein Gerät, das nebenbei auf Tasten, UART und Sensoren reagieren
soll, ist es Gift --- jede Sekunde Warten ist eine Sekunde Taubheit. Die Lösung sind
\emph{Timer}, die im Hintergrund zählen, während die Hauptschleife weiterdreht. Genau
dorthin führt das nächste Kapitel.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Eine LED mit präziser Frequenz]
Eine LED soll mit genau 2 Hz blinken (zweimal pro Sekunde an/aus, also 4 Zustands-
wechsel pro Sekunde). Beantworten Sie:

\begin{enumerate}
  \item Wie lange dauert ein Zustand (an bzw.\ aus), und welchen
        \texttt{hal\_delay\_ms}-Wert ergibt das?
  \item Der Chip laufe mit internem Oszillator, dessen reale Frequenz um 5\,\%
        daneben liegt. Wie weit weicht die Blinkfrequenz ab --- und was folgt daraus
        für Anwendungen, die es genau brauchen (etwa UART)?
  \item Schreiben Sie die Hauptschleife.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Dauer.} 2 Hz heißt: eine volle Periode (an + aus) dauert
$1/2\,\text{Hz} = 0{,}5\,\text{s} = 500\,\text{ms}$. Davon die Hälfte an, die Hälfte
aus --- also je 250 ms:

\begin{verbatim}
for (;;) {
    HAL_PIN_TOGGLE(LED);
    hal_delay_ms(250);     /* 4 Umschaltungen/s = 2 Hz Blinkfrequenz */
}
\end{verbatim}

Jedes \texttt{TOGGLE} kehrt den Zustand um; viermal pro Sekunde umschalten ergibt
zwei vollständige An-Aus-Zyklen, also 2 Hz.

\textbf{2. Der 5-\%-Fehler.} Läuft der Oszillator 5\,\% zu schnell, verstreicht die
gezählte Zeit entsprechend kürzer: Die 250-ms-Pause dauert real nur rund 238 ms, die
Blinkfrequenz steigt auf etwa 2{,}1 Hz. Für ein Blinklicht völlig egal --- das Auge
merkt es nicht. \emph{Für UART aber ist es fatal:} Dort müssen Sender und Empfänger
die Bitdauer auf wenige Prozent genau teilen, sonst zerfällt die Übertragung in
Müll. Deshalb verlangt zuverlässige serielle Kommunikation einen \emph{Quarz} statt
des internen RC-Oszillators. Diese Unterscheidung --- „grobe Zeit tut's intern,
präzise Zeit braucht Quarz“ --- ist eine der wichtigsten Faustregeln der
Praxis.
\end{loesung}

Wir können nun warten --- aber Warten lähmt. Der nächste Schritt ist, die Zeit
*nebenbei* laufen zu lassen, während die Hauptschleife ihre Arbeit tut. Dafür gibt es
eigene Zählwerke in der Hardware: die Timer. Sie sind das Thema des nächsten
Kapitels und der Schlüssel zu Firmware, die mehrere Dinge scheinbar gleichzeitig
tut.
