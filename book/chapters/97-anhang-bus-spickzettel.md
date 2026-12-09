# Anhang H: Spickzettel der Busse

Dieser Anhang stellt die seriellen Busse des Buches nebeneinander --- zum schnellen Nachschlagen,
wenn man vor einem Datenblatt sitzt und sich fragt: *Welcher Bus, wie viele Leitungen, worauf muss
ich achten?* Die ausführliche Behandlung steht in Teil XVI (Kapitel 56--61).

## Auf einen Blick

**UART** (Kapitel 23, 56) --- *asynchron, Punkt-zu-Punkt.*
Zwei Leitungen (TX, RX), kein Takt. Beide Seiten müssen dieselbe *Baudrate* eingestellt haben;
mehr als ~2\,\% Abweichung zerstört die Übertragung. Rahmen: Startbit, 8 Datenbits, optional
Parität, Stoppbit. Typisch für Konsole, GPS, Funkmodule. Fallstrick: TX des einen an RX des anderen
(gekreuzt), gemeinsame Masse nicht vergessen.

**SPI** (Kapitel 26, 57) --- *synchron, schnell, Vollduplex.*
Vier Leitungen (SCLK, MOSI, MISO, CS), ein Master gibt den Takt. Je Slave eine eigene
CS-Leitung. Sehr schnell (MHz). Vier *Modi* aus CPOL (Ruhepegel des Takts) und CPHA (aktive
Flanke) --- Master und Slave müssen denselben Modus nutzen. Typisch für Display, SD-Karte,
Flash, ADC. Fallstrick: falscher Modus liefert verschobene Bits; CS zur rechten Zeit ziehen.

**I²C** (Kapitel 27, 58) --- *synchron, zwei Drähte, viele Teilnehmer.*
Zwei Leitungen (SDA, SCL), *open-drain* mit Pull-up-Widerständen. Jeder Slave hat eine 7-Bit-
*Adresse*. Jeder Zugriff: Start, Adresse+R/W, ACK, Daten mit ACK je Byte, Stopp. Der Master
quittiert beim Lesen das letzte Byte mit *NACK*. Typisch für Sensoren, EEPROM, RTC. Fallstrick:
Pull-ups vergessen (Bus bleibt low/high), Adresskonflikte, fehlendes NACK am Ende.

**1-Wire** (Kapitel 59) --- *ein Draht, zeitkritisch.*
Eine einzige Datenleitung (plus Masse), oft parasitär mitversorgt. Jede Transaktion beginnt mit
einem *Reset-Puls*, auf den die Geräte mit einem *Präsenzpuls* antworten. Bits werden über präzise
*Zeitfenster* (Mikrosekunden) übertragen --- das Timing ist der ganze Protokollkern. Jedes Gerät hat
eine eindeutige 64-Bit-ROM-Kennung. Typisch für Temperatursensoren (DS18B20). Fallstrick: zu
ungenaues Timing, fehlender Pull-up, Präsenzpuls nicht geprüft.

**CAN** (Kapitel 60) --- *robuster Mehrknoten-Bus, nachrichtenbasiert.*
Zwei Leitungen (CAN-H, CAN-L, differenziell) mit Abschlusswiderständen an beiden Enden. Keine
Adressen, sondern *Nachrichten-Identifier*; über den Identifier läuft die *Arbitrierung* (kleinster
Identifier = höchste Priorität, gewinnt verlustfrei). Eingebaute Fehlererkennung und
Wiederholung. Typisch für Fahrzeuge, Industrie, verteilte Steuerungen. Fallstrick: Abschluss-
widerstände fehlen, gleiche Identifier doppelt vergeben, Baudrate der Knoten uneinheitlich.

**I²S** (Kapitel 61) --- *synchroner Audio-Datenstrom.*
Drei Leitungen (Bitclock, Wortclock/LR, Daten), ein stetiger Strom digitaler Audio-Samples.
Keine Adressen, kein Handshake --- reines Takt-und-Daten-Timing. Typisch für Audio-Codecs,
Verstärker, Mikrofone. Fallstrick: Wortclock-Phase (links/rechts vertauscht), Bittiefe/Format
zwischen Sender und Empfänger uneinheitlich.

## Entscheidungshilfe

- *Nur zwei Geräte, mäßig schnell, einfach?* → **UART**.
- *Ein Master, hohe Geschwindigkeit, wenige Slaves, Leitungen egal?* → **SPI**.
- *Viele kleine Bausteine, wenig Leitungen, Geschwindigkeit zweitrangig?* → **I²C**.
- *Ein einziger Draht, einfache Sensoren, Timing beherrschbar?* → **1-Wire**.
- *Mehrere gleichberechtigte Steuergeräte, Störsicherheit, Distanz?* → **CAN**.
- *Digitaler Ton?* → **I²S**.

\begin{hinweis}[Erst den Bus verstehen, dann den Treiber schreiben]
Fast jeder Bus-Fehler, den man im Code sucht, liegt in Wahrheit in einer Grundregel des Busses:
der fehlende Pull-up bei I²C, der falsche SPI-Modus, das zu ungenaue 1-Wire-Timing, der fehlende
Abschlusswiderstand bei CAN. Wer die Grundregel der Tabelle oben kennt, prüft sie zuerst --- mit dem
Logic-Analyzer (Kapitel 89b) ---, bevor er den Treiber zerlegt. Das spart die meiste Zeit.
\end{hinweis}
