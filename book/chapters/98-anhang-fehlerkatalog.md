# Anhang I: Katalog der häufigen Firmware-Fehler

Dieser Anhang sammelt die Fehler, die jeden Firmware-Entwickler irgendwann treffen --- geordnet nach
*Symptom*, denn so begegnet man ihnen in Wirklichkeit: Etwas tut nicht, was es soll, und man sucht
die Ursache. Zu jedem Symptom stehen die wahrscheinlichsten Ursachen und der erste Prüfschritt. Als
Ganzes ist dieser Katalog die Quintessenz des Kapitels über die Fehlersuche (Kapitel 46).

## „Das Gerät tut gar nichts.“

- **Konfigurationsbits falsch**, allen voran der *Oszillator* (Kapitel 46, Anhang B). Läuft der Chip
  mit einem anderen Takt als gedacht, stimmt nichts. *Erster Schritt:* Fuses prüfen, am Takt-Pin
  messen, ob überhaupt ein Takt anliegt.
- **Watchdog versehentlich an** und nicht zurückgestellt → das Gerät startet endlos neu
  (Kapitel 28). *Erster Schritt:* Watchdog in den Fuses prüfen; sieht es aus wie ein Dauer-Reset?
- **Reset-Pin schwebend** (kein Pull-up an nMCLR) → zufällige Resets (Kapitel 86). *Erster Schritt:*
  Spannung am Reset-Pin messen.
- **Keine/falsche Versorgung, fehlender Abblockkondensator** (Kapitel 86). *Erster Schritt:* VCC am
  Chip-Pin messen, nicht am Netzteil.

## „Die Zeiten stimmen nicht (zu schnell/zu langsam).“

- **Falscher `F_CPU`-Wert** oder nicht eingeschaltete PLL → jede \texttt{delay}- und Baudraten-
  Rechnung liegt daneben (Kapitel 20, 69). *Erster Schritt:* die tatsächliche Taktfrequenz messen
  (z.\,B.\ ein Rechtecksignal ausgeben und am Oszilloskop nachmessen) und mit \texttt{F\_CPU}
  vergleichen.
- **Vorteiler/Nachladewert des Timers falsch gerechnet** (Kapitel 21). *Erster Schritt:* die
  Tick-Periode mit einem Pin-Toggle sichtbar machen und messen.

## „Die serielle Verbindung liefert Müll.“

- **Baudrate oder Rahmenformat unterschiedlich** auf beiden Seiten (Kapitel 56). *Erster Schritt:*
  beide Baudraten und das 8N1-Format vergleichen; Baudratenfehler durch krummen Takt ausrechnen.
- **TX/RX nicht gekreuzt** oder keine gemeinsame Masse (Anhang H). *Erster Schritt:* Verdrahtung
  gegen den Spickzettel prüfen.

## „Ein Interrupt verhält sich seltsam / Werte springen.“

- **`volatile` vergessen** bei einer Variablen, die von ISR und Hauptprogramm genutzt wird
  (Kapitel 17, 65) → der Optimierer ,,merkt`` sich einen alten Wert. *Erster Schritt:* alle zwischen
  ISR und \texttt{main} geteilten Variablen auf \texttt{volatile} prüfen.
- **Nicht-atomarer Zugriff** auf eine Mehrbyte-Variable, die die ISR ändert (Kapitel 22) → der
  Hauptteil liest halb alte, halb neue Bytes. *Erster Schritt:* beim Lesen kurz die Interrupts
  sperren oder einen Schnappschuss-Mechanismus nutzen.
- **Interrupt-Flag in der ISR nicht gelöscht** → die ISR feuert sofort wieder. *Erster Schritt:*
  Löschen des Flags am ISR-Ende prüfen.

## „Es funktioniert, bis es länger läuft (Absturz nach Stunden).“

- **Zählerüberlauf** (ein \texttt{uint8\_t}/\texttt{uint16\_t}, der zu klein ist) oder
  Zeitstempel-Überlauf (Kapitel 11, 77). *Erster Schritt:* die Bereichsgrenzen gegen die Laufzeit
  rechnen.
- **Stapelüberlauf** durch zu tiefe Verschachtelung oder große lokale Puffer (Kapitel 72). *Erster
  Schritt:* RAM-Belegung und maximale Aufruftiefe prüfen; große Puffer \texttt{static} machen.
- **Pufferindex läuft über** (Ringpuffer ohne saubere Maskierung, Kapitel 52). *Erster Schritt:*
  die Index-Arithmetik und die Puffergröße (Zweierpotenz?) prüfen.

## „Es funktioniert auf meinem Gerät, aber nicht auf allen.“

- **Exemplarstreuung**, nicht kalibriert (Kapitel 87). *Erster Schritt:* mehrere Exemplare
  vergleichen; am Band kalibrieren statt pauschal korrigieren.
- **Verlass auf undefiniertes Verhalten** (uninitialisierte Variable, signed-Überlauf), das ein
  Exemplar/Compiler zufällig ,,richtig`` macht (Kapitel 11, 66). *Erster Schritt:* mit Warnungen auf
  höchster Stufe und einem statischen Prüfer bauen (Kapitel 44).

## „Nach der Optimierung läuft es anders.“

- **Fehlendes `volatile`** auf Hardware-Registern oder Warteflags (Kapitel 65). *Erster Schritt:*
  Warteschleifen auf Flags prüfen.
- **Timing-Annahmen in ,,leeren`` Warteschleifen**, die der Optimierer wegwirft (Kapitel 65).
  *Erster Schritt:* echte Timer statt Zählschleifen verwenden.

\begin{hinweis}[Die Reihenfolge der Verdächtigen]
Wenn ein frisch geflashtes Gerät nichts tut, prüfe \emph{in dieser Reihenfolge}: (1) Versorgung und
Masse, (2) Oszillator-Fuses, (3) Watchdog, (4) Reset-Pin. Diese vier erklären die große Mehrheit der
,,tut gar nichts``-Fälle (Kapitel 46). Erst wenn sie ausgeschlossen sind, lohnt der Blick in den
eigentlichen Programmcode. Diese Disziplin --- vom Einfachen und Häufigen zum Komplexen und Seltenen
--- ist das ganze Geheimnis effizienter Fehlersuche.
\end{hinweis}

Mit diesem Katalog schließt das Buch. Von der ersten Zeile über jede Schnittstelle, jede Familie,
jedes Werkzeug bis zum fertigen Produkt und seinen Fehlern haben wir den Weg genommen. Was bleibt,
ist das Tun --- und die Gewissheit, dass jeder Fehler, der kommt, schon einmal jemandem begegnet ist
und eine Ursache hat, die man finden kann. Genau das macht aus dem Lesenden einen, der Firmware
schreibt. Viel Freude dabei --- von Mammut.
