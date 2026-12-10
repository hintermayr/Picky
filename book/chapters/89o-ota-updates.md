# 89o Firmware aus der Ferne erneuern --- sicher

\epigraph{„Ein Update, das schiefgeht, verwandelt ein Gerät in einen Briefbeschwerer. Ein Update, das manipuliert wird, verwandelt es in eine Waffe.“}{--- Mammut}

Geräte im Feld brauchen irgendwann neue Firmware --- einen Fehler beheben, eine Funktion
nachrüsten. Steht das Gerät beim Kunden oder gar an einem Mast auf dem Feld, muss das *aus der
Ferne* geschehen (*over the air*, OTA, oder über eine Leitung). Das ist der riskanteste Vorgang
überhaupt: Geht etwas schief, ist das Gerät unerreichbar kaputt; wird der Vorgang manipuliert, läuft
plötzlich fremde Firmware. Dieses letzte Kapitel führt die Fäden des ganzen Buches zusammen ---
Bootloader, CRC, Kryptographie, sichere Zustände --- zu einem verantwortbaren Update.

## Zwei Gefahren, zwei Schutzmaßnahmen

Ein Fern-Update muss gegen *zwei* grundverschiedene Gefahren gewappnet sein:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm]
  \tikzstyle{g}=[draw, rounded corners, align=center, minimum width=34mm, minimum height=11mm, fill=codeBg]
  \node[g] (abbruch) {\textbf{Abbruch}\\(Strom weg mittendrin)};
  \node[g, right=14mm of abbruch] (angriff) {\textbf{Manipulation}\\(fremde Firmware)};
  \node[below=4mm of abbruch, align=center, font=\scriptsize, text=pickyAccentD] {→ A/B + Rückfall};
  \node[below=4mm of angriff, align=center, font=\scriptsize, text=pickyAccentD] {→ Signatur prüfen};
\end{tikzpicture}
\caption{Die zwei Gefahren jedes Fern-Updates und ihre Gegenmittel: gegen den Abbruch ein Rückfall-Mechanismus, gegen die Manipulation die Signaturprüfung.}
\end{figure}

**Gefahr 1 --- der Abbruch.** Fällt mitten im Schreiben der Strom aus oder reißt die Verbindung,
steht eine *halbe* Firmware im Speicher. Startet das Gerät damit, ist es tot und unerreichbar
(*gebrickt*). **Gefahr 2 --- die Manipulation.** Kann jemand eigene Firmware einschleusen,
übernimmt er das Gerät vollständig. Beide Gefahren verlangen je eine eigene, nicht verhandelbare
Schutzmaßnahme.

## Schutz gegen den Abbruch: A/B und Rückfall

Die bewährte Lösung ist das *A/B-Verfahren* (oder *Dual-Bank*): Das Gerät hat Platz für *zwei*
Firmware-Abbilder. Die neue Firmware wird in die *inaktive* Bank geschrieben, *während* die alte
weiterläuft. Erst wenn das neue Abbild *vollständig* geschrieben und seine CRC *geprüft* ist
(Kapitel 70, 71), schaltet das Gerät beim nächsten Start auf die neue Bank um. Geht beim Schreiben
etwas schief, bleibt die *alte* Bank unberührt und das Gerät weiter funktionsfähig --- es fällt
einfach auf sie zurück.

\begin{hinweis}[Die Reihenfolge rettet das Gerät]
Das A/B-Verfahren wirkt nur bei \emph{strenger Reihenfolge}: erst die inaktive Bank \emph{vollständig}
beschreiben, dann ihre CRC über den \emph{geschriebenen} Speicher prüfen, dann die Signatur prüfen
(siehe unten), und \emph{ganz zuletzt} --- in einem einzigen, atomaren Schritt --- den
,,aktive Bank``-Zeiger umsetzen. Jeder Abbruch \emph{vor} diesem letzten Schritt lässt die alte Bank
aktiv; das Gerät startet wie bisher und das Update wird einfach wiederholt. Das ist dieselbe
,,schreiben → prüfen → zuletzt für gültig erklären``-Disziplin wie beim Bootloader (Kapitel 70) ---
hier entscheidet sie über Leben und Tod des Geräts.
\end{hinweis}

## Schutz gegen Manipulation: Signaturen

Gegen eingeschleuste Firmware hilft nur *Kryptographie*. Der Hersteller *signiert* jedes
Firmware-Abbild mit einem *geheimen* Schlüssel; das Gerät trägt den zugehörigen *öffentlichen*
Schlüssel und *prüft* vor dem Umschalten die Signatur. Nur Firmware, die mit dem echten
Hersteller-Schlüssel signiert wurde, wird akzeptiert --- ein Angreifer ohne den geheimen Schlüssel
kann kein gültiges Abbild erzeugen.

Wichtig ist der Unterschied zur CRC: Eine *CRC* schützt gegen *zufällige* Übertragungsfehler, aber
*nicht* gegen Manipulation --- ein Angreifer berechnet die CRC seiner gefälschten Firmware einfach
mit. Eine *Signatur* schützt gegen Manipulation, weil sie den geheimen Schlüssel erfordert. Ein
sicheres Update braucht *beides*: CRC gegen Zufall, Signatur gegen Absicht (Kapitel 71, 89d).

\begin{aufgabe}[Das Update-Konzept prüfen]
Ein Kollege schlägt vor: ,,Wir laden die neue Firmware über Modbus ins Gerät, überschreiben damit
direkt die laufende Firmware und prüfen am Ende eine CRC. Das reicht.`` Nennen Sie die zwei
schweren Mängel dieses Vorschlags und wie man sie behebt.
\end{aufgabe}

\begin{loesung}
\textbf{Mangel 1: Er überschreibt die laufende Firmware direkt.} Fällt mitten im Schreiben der Strom
aus oder reißt die Verbindung, ist die einzige Firmware des Geräts halb überschrieben --- das Gerät
ist \emph{tot und unerreichbar}, ohne Rückweg. \emph{Behebung:} das \textbf{A/B-Verfahren} --- die
neue Firmware in eine \emph{inaktive} Bank schreiben, während die alte läuft, und erst nach
vollständiger, geprüfter Übertragung auf die neue Bank umschalten. Bei jedem Abbruch bleibt die alte
Bank aktiv und das Gerät lebt. \textbf{Mangel 2: Eine CRC ist \emph{kein} Schutz gegen
Manipulation.} Die CRC fängt nur \emph{zufällige} Übertragungsfehler ab; ein Angreifer, der eigene
Firmware einschleust, rechnet die passende CRC einfach dazu --- das Gerät würde die Fremd-Firmware als
,,gültig`` akzeptieren und ausführen, der Angreifer hätte es übernommen. \emph{Behebung:} eine
\textbf{kryptographische Signatur} --- der Hersteller signiert das Abbild mit seinem geheimen
Schlüssel, das Gerät prüft die Signatur mit dem öffentlichen Schlüssel und akzeptiert nur echt
signierte Firmware. \textbf{Zusammen:} Das Gerät schreibt die neue Firmware in die inaktive Bank,
prüft \emph{CRC} (fehlerfrei übertragen?) \emph{und Signatur} (vom echten Hersteller?), und schaltet
erst dann um. CRC gegen Zufall, Signatur gegen Absicht, A/B gegen den Abbruch --- erst alle drei
machen ein Fern-Update verantwortbar. Der Vorschlag ,,überschreiben und CRC`` wäre im Feld ein
doppeltes Risiko: gebrickte Geräte \emph{und} eine offene Tür für Angreifer.
\end{loesung}

Damit schließt sich der Bogen, der mit der ersten blinkenden LED begann: von einem einzelnen
geschalteten Bit bis zu einem Gerät, das sich selbst aus der Ferne sicher erneuert. Dazwischen lag
die ganze Kunst der eingebetteten C-Programmierung --- die Sprache, die Register, die Schnittstellen,
die Familien, das Handwerk, die Werkzeuge, das Produkt. Was bleibt, ist, es zu tun. Die Anhänge
begleiten Sie dabei als Nachschlagewerk. Viel Freude an jeder Firmware, die Sie schreiben werden.

\begin{flushright}
--- Mammut
\end{flushright}
