# Anhang E: Weiterführendes

Dieses Buch ist ein Anfang, kein Ende. Wer tiefer graben will, findet hier die Pfade ---
bewusst knapp, denn die beste Quelle über einen Chip ist und bleibt sein Datenblatt.

## Das Datenblatt: die erste und letzte Quelle

Jeder PIC hat ein *Datenblatt* (engl. *datasheet*), oft mehrere hundert Seiten, und einen
knapperen *Family Reference Manual* für die Peripherie-Details. Dort stehen die wahren
Registernamen, die Config-Bits, die Zeitvorgaben, die Pin-Belegung. Jede Werkstatt dieses
Buches begann im Datenblatt (Kapitel 3, 39). Man liest es nicht von vorn bis hinten,
sondern schlägt gezielt nach: das Kapitel zur Peripherie, die man gerade braucht. Diese
Fähigkeit --- ein Datenblatt *benutzen* zu können --- trennt den Bastler vom Entwickler.
Die Datenblätter aller hier behandelten Chips stehen bei Microchip kostenlos bereit.

## Die Sprache C selbst

- **Kernighan \& Ritchie, „The C Programming Language“** --- das klassische, schlanke Buch
  der Spracherfinder (Kapitel 2). Alt, aber in seiner Klarheit bis heute unübertroffen.
- **Der C-Standard** (C99/C11/C17) --- die letzte Instanz bei Zweifeln, was die Sprache
  garantiert. Für den Alltag genügt ein gutes Referenzwerk; für Grenzfälle (Überlauf,
  undefiniertes Verhalten, Kapitel 11) lohnt der Blick in die Norm.

## Die Werkzeuge

- **SDCC** (Small Device C Compiler) --- der freie Compiler für die 8-Bit-PICs, mit
  ausführlichem Handbuch. Freie Software, auch für Experimente ohne Lizenzkosten.
- **gputils** (gpasm, gplink) und **gpsim** --- freier Assembler/Linker und Simulator für
  die 8-Bit-Welt, das Rückgrat von Picks Simulation (Kapitel 10).
- **Microchip XC8 / XC16 / XC32** und **MPLAB X** --- die herstellereigenen Compiler und
  die Gerätedatenbank, aus der Picky seine über 2400 Controller bezieht (Anhang A,
  Kapitel 6). Die frei nutzbaren XC-Varianten genügen für alles in diesem Buch.

## Und dann?

Der nächste Schritt ist kein Buch, sondern eine Platine. Suchen Sie sich ein kleines,
reales Vorhaben --- eine Lampe, die auf Helligkeit reagiert; ein Thermometer mit Display;
ein Datenlogger für die Zimmerpflanze --- und bauen Sie es zu Ende, mit allem Verdruss und
aller Freude, die dazugehören. Nichts lehrt so gründlich wie ein eigenes Gerät, das
zuerst nicht will und am Ende doch tut, was man sich ausgedacht hat.

\begin{hinweis}[Mammuts letzter Rat]
Bleiben Sie neugierig und bleiben Sie ehrlich --- gegen den Chip und gegen sich selbst.
Der Chip lügt nie (Kapitel 46); er tut, was Sie ihm sagen. Ihre Aufgabe ist, immer
genauer zu verstehen, was Sie ihm eigentlich sagen. Dieses Verstehen hat kein Ende, und
das ist das Schöne daran. Viel Freude auf dem Weg --- die Chips warten auf Sie.
\end{hinweis}
