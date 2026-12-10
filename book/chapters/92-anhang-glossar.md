# Anhang C: Glossar

Die wichtigsten Begriffe des Buches, kurz erklärt und mit dem Kapitel, in dem sie zu
Hause sind. Das Glossar ist zum Nachschlagen gedacht --- wo ein Begriff beim Lesen unklar
bleibt, findet sich hier die knappe Erklärung und der Verweis auf die ausführliche Behandlung.

**1-Wire** --- ein Bus, der mit einer einzigen Datenleitung auskommt; das Timing präziser
Zeitfenster trägt die Bits, jede Transaktion beginnt mit Reset- und Präsenzpuls (Kapitel 59).

**A/B-Verfahren** (Dual-Bank) --- zwei Speicherplätze für Firmware, damit ein Update in die
inaktive Bank geschrieben werden kann, während die alte läuft; schützt gegen gebrickte Geräte
(Kapitel 89o). Dasselbe Prinzip (Ping-Pong) schützt auch gespeicherte Einstellungen gegen einen
Stromausfall mitten im Schreiben (Kapitel 71a).

**ADC** (Analog-Digital-Wandler) --- die Peripherie, die eine Spannung in eine Zahl
verwandelt (Kapitel 24, 80).

**Alignment** --- die Ausrichtung von Datenfeldern im Speicher; der Compiler fügt oft unsichtbare
Füllbytes ein, weshalb man Strukturen nie roh über den Draht schickt (Kapitel 89m).

**Arbitrierung** --- das verlustfreie Aushandeln, wer auf einem CAN-Bus senden darf; der kleinste
Identifier (höchste Priorität) gewinnt (Kapitel 60).

**Baudrate** --- die Geschwindigkeit der seriellen Übertragung in Bit pro Sekunde; Sender
und Empfänger müssen sie gleich einstellen (Kapitel 23, 56).

**Bit-Banging** --- ein Protokoll allein durch getimtes Schalten von GPIO-Pins nachbilden, wenn
keine Hardware-Peripherie dafür da ist (Kapitel 59).

**Bit-Maske** --- eine Zahl, die mit UND/ODER einzelne Bits einer anderen gezielt
abfragt oder setzt (Kapitel 12).

**BLE** (Bluetooth Low Energy) --- eine sparsame Funktechnik kurzer Reichweite, gemacht für
Batteriegeräte, die mit dem Handy sprechen (Kapitel 89a).

**Bootloader** --- ein kleines Programm, das neue Firmware entgegennimmt und in den Flash schreibt,
ohne externes Programmiergerät (Kapitel 70).

**CAN** --- ein robuster, nachrichtenbasierter Mehrknoten-Bus mit Arbitrierung und eingebauter
Fehlererkennung, verbreitet in Fahrzeug und Industrie (Kapitel 60).

**CDC** (Communications Device Class) --- die USB-Klasse, die sich am PC als virtueller serieller
Port meldet --- ohne Treiberinstallation (Kapitel 89).

**Compiler** --- das Programm, das C-Quelltext in Maschinencode für den Chip übersetzt;
bei Picky SDCC, XC8, XC16 oder XC32 (Kapitel 6, 9, 54).

**Config-Bits / Fuses** --- einmal gesetzte Schalter für Grundverhalten wie Oszillator und
Watchdog (Anhang B, Kapitel 28).

**CORDIC** --- ein Verfahren, das trigonometrische Funktionen nur mit Schieben und Addieren
berechnet --- ohne Multiplizierer und ohne große Tabelle (Kapitel 89i).

**CRC** (zyklische Redundanzprüfung) --- eine Prüfsumme, die zufällige Übertragungsfehler erkennt;
schützt aber nicht gegen Manipulation (Kapitel 71).

**DAC** (Digital-Analog-Wandler) --- die Peripherie, die aus einer Zahl eine echte, einstellbare
Gleichspannung am Pin erzeugt (Kapitel 89k).

**DMA** (Direct Memory Access) --- ein Baustein, der Daten ohne die CPU zwischen Speicher und
Peripherie schaufelt und sie so für Dringendes frei hält (Kapitel 68).

**EMV** (elektromagnetische Verträglichkeit) --- die Eigenschaft, andere nicht zu stören und selbst
störfest zu sein; halb Hardware, halb defensive Firmware (Kapitel 82, 89d).

**Endianness** --- die Reihenfolge der Bytes einer Mehrbyte-Zahl im Speicher: Big-Endian (höchstes
Byte zuerst) oder Little-Endian (Kapitel 89m).

**Entprellen** --- das Herausfiltern des kurzen Prellens mechanischer Taster, damit ein
Druck als ein Ereignis zählt (Kapitel 35).

**Entropie** --- echte, physikalisch gewonnene Unvorhersehbarkeit; nötig für Schlüssel und
Kennungen, wo Pseudozufall nicht genügt (Kapitel 89j).

**Fail-Safe Clock Monitor** (FSCM) --- eine Hardware-Überwachung, die bei Ausfall des externen Takts
selbsttätig auf den internen Oszillator umschaltet und einen Clock-Fail-Interrupt auslöst
(Kapitel 69a).

**Festkomma** --- das Rechnen mit ganzen Zahlen in einer gedachten festen Einheit (etwa
Zehntelgrad) statt mit teurem `float` (Kapitel 11, 53).

**Flash** --- der nichtflüchtige Programmspeicher des Chips; viel Platz, aber nur blockweise
löschbar (Kapitel 18, 29, 85).

**FRAM** --- nichtflüchtiger Speicher, der sich wie RAM beschreiben lässt: byteweise, schnell und
praktisch unbegrenzt oft (Kapitel 85).

**GPIO** (General Purpose Input/Output) --- die frei programmierbaren digitalen Beine des
Chips (Kapitel 19).

**HAL** (Hardware Abstraction Layer) --- die Schicht, die familienspezifische Register
hinter einheitlichen Funktionen verbirgt (Kapitel 34, Anhang A).

**Harvard-Architektur** --- die Trennung von Programm- und Datenspeicher, typisch für PIC
(Kapitel 18).

**I²C** --- ein serieller Zwei-Draht-Bus (open-drain) für mehrere Bausteine mit Adressen
(Kapitel 27, 58).

**I²S** --- ein synchroner Bus für digitale Audio-Datenströme (Bitclock, Wortclock, Daten)
(Kapitel 61).

**Interrupt** --- ein Hardware-Ereignis, das den normalen Programmfluss unterbricht und
eine Sonderroutine (ISR) aufruft (Kapitel 22).

**Interrupt-Priorität** --- die Einstufung von Interruptquellen in Ebenen, sodass ein dringendes
Ereignis die laufende ISR eines unwichtigeren unterbrechen darf (Verschachtelung) (Kapitel 22a).

**ISR** (Interrupt Service Routine) --- die kurze Funktion, die ein Interrupt auslöst; sie
muss schnell sein und geteilte Variablen `volatile` behandeln (Kapitel 17, 22).

**Kalibrierung** --- das Korrigieren der individuellen Abweichung eines Sensors/Geräts gegen eine
bekannte Referenz, Korrekturwerte im NVM (Kapitel 83, 87).

**Kennlinie** --- der Zusammenhang zwischen physikalischer Größe und Messwert eines Sensors, oft
nichtlinear und per Tabelle interpoliert (Kapitel 83).

**Kritischer Abschnitt** --- ein kurzer Codeteil, für dessen Dauer Interrupts gesperrt werden, damit
ein mehrschrittiger Zugriff auf geteilte Daten unteilbar bleibt (Kapitel 52a).

**Komparator** --- eine Peripherie, die zwei Spannungen vergleicht und in Hardware ein Bit liefert
--- schneller als jeder ADC-Vergleich (Kapitel 89k).

**Komplementärfilter** --- ein einfaches Fusionsverfahren, das die schnellen Werte des einen und
die driftfreien des anderen Sensors in festem Verhältnis mischt (Kapitel 84).

**LFSR** (linear rückgekoppeltes Schieberegister) --- ein winziger Pseudozufallsgenerator aus
Schieben und XOR, verwandt mit der CRC (Kapitel 89j, 71).

**LoRa** --- eine Funktechnik sehr großer Reichweite bei winziger Datenrate und geringem Strom, für
wenige Byte über Kilometer (Kapitel 89a).

**Nachschlagetabelle** (LUT) --- vorab berechnete Werte im Flash, die zur Laufzeit nur noch
abgelesen werden: Rechenzeit gegen Speicher getauscht (Kapitel 89i).

**MISRA** --- ein Regelwerk für sicheres C, das riskante Konstrukte verbietet; in der funktionalen
Sicherheit oft Pflicht (Kapitel 66, 89d).

**Modbus** --- ein schlichtes, industriell allgegenwärtiges serielles Master-Slave-Protokoll mit
Adresse, Funktionscode, Daten und CRC (Kapitel 89n).

**NVM** (Non-Volatile Memory) --- Sammelbegriff für Speicher, der ohne Strom erhalten
bleibt: EEPROM, FRAM und Flash (Kapitel 29, 85).

**Open-Drain** --- eine Ausgangsart, die nur nach Masse ziehen kann; der High-Pegel kommt vom
Pull-up. Grundlage von I²C (Kapitel 58).

**Oszillator** --- die Taktquelle des Chips; ihre Frequenz (`F_CPU`) bestimmt jede Zeit im
Programm (Kapitel 20, 46, 69).

**OTA** (Over the Air) --- das Erneuern der Firmware aus der Ferne; braucht A/B-Verfahren und
Signaturprüfung, um sicher zu sein (Kapitel 89o).

**PID-Regler** --- ein Regler aus Proportional-, Integral- und Differentialanteil; P ist die Kraft,
I die Geduld, D die Vorsicht (Kapitel 76).

**PRNG** (Pseudozufallsgenerator) --- eine Formel, die aus einem Startwert eine zufällig
*aussehende*, aber berechenbare Folge erzeugt (Kapitel 89j).

**Pull-up / Pull-down** --- ein Widerstand, der eine Leitung in Ruhe auf High bzw. Low zieht; nötig
bei open-drain, Reset-Pin und offenen Eingängen (Kapitel 58, 86).

**Peripheral Pin Select** (PPS) --- die Technik neuerer PICs, Peripheriesignale frei auf umlegbare
Pins zu führen; Eingänge werden an der Peripherie, Ausgänge am Pin zugeordnet (Kapitel 33a).

**PWM** (Pulsweitenmodulation) --- ein schnell geschaltetes Signal, dessen Tastverhältnis
eine mittlere Leistung einstellt (Kapitel 25, 76).

**Quadratur** --- die zwei um 90° versetzten Signale eines Drehgebers; ihr Verhältnis verrät die
Drehrichtung (Kapitel 78).

**Register** --- eine besondere Speicherstelle (SFR), über die man die Peripherie steuert;
in C als Variable sichtbar (Kapitel 16).

**Ringpuffer** --- ein Array mit im Kreis laufendem Schreibindex, das die jüngsten N Werte
bei festem Speicher hält (Kapitel 41, 52).

**RTOS** (Echtzeitbetriebssystem) --- ein kleines Betriebssystem, das Tasks präemptiv nach
Priorität verteilt; nötig erst bei mehreren harten Fristen (Kapitel 79).

**Scheduler** --- der kleine Verteiler, der mehrere Aufgaben in ihrem je eigenen Takt
aufruft, ohne Betriebssystem (Kapitel 40, 67).

**Sensorfusion** --- das Verschmelzen mehrerer unvollkommener Sensoren zu einer verlässlicheren
Aussage als jeder einzelne (Kapitel 84).

**Serialisieren** --- Daten explizit, Feld für Feld in festgelegter Reihenfolge und Breite in einen
Puffer schreiben, statt Strukturen roh zu kopieren (Kapitel 89m).

**Setup-/Hold-Zeit** --- wie lange ein Signal vor bzw. nach einer Taktflanke stabil sein muss; steht
in den Timing-Diagrammen des Datenblatts (Kapitel 89l).

**SFR** (Special Function Register) --- siehe Register.

**Signatur** (kryptographisch) --- der Nachweis, dass Firmware vom echten Hersteller stammt; schützt
gegen Manipulation, anders als eine CRC (Kapitel 89o).

**SPI** --- ein schneller serieller Bus mit getrennten Sende-, Empfangs- und Taktleitungen und
vier Modi aus CPOL/CPHA (Kapitel 26, 57).

**Taktbaum** --- der Weg des Takts von der Quelle über PLL und Teiler zu CPU und Peripherie
(Kapitel 69).

**Tastverhältnis** (engl. *duty cycle*) --- der Anteil der An-Zeit an einer PWM-Periode, in
Prozent (Kapitel 25).

**Timer** --- ein Hardware-Zähler, der Zeit misst, ohne die Hauptschleife zu blockieren
(Kapitel 21).

**Two-Speed Start-up** --- der Start auf dem schnellen internen Oszillator, während der träge externe
Quarz anschwingt, mit nahtlosem Umschalten danach (Kapitel 69a).

**TRNG** (echter Zufallsgenerator) --- eine Hardware-Rauschquelle, die echte Zufallsbytes liefert
--- die sauberste Entropiequelle, wenn vorhanden (Kapitel 89j).

**UART** --- die klassische asynchrone serielle Schnittstelle zum PC (Kapitel 23, 56).

**Überlauf** --- das „Umkippen“ einer Zahl, die über ihren Typbereich hinauswächst; mit
breiteren Typen und Casts zu vermeiden (Kapitel 11, 46).

**USB** --- ein host-zentrierter, aufzählender Bus; der PIC ist meist das Device und meldet sich
über eine Klasse wie CDC (Kapitel 89).

**Verschachtelung** (von Interrupts) --- der Fall, dass eine höherpriore ISR eine laufende
niederpriore unterbricht; erfordert besondere Vorsicht bei geteilten Daten und beim Stapel
(Kapitel 22a).

**volatile** --- das Schlüsselwort, das dem Compiler verbietet, Zugriffe auf eine Variable
wegzuoptimieren; Pflicht für Register und ISR-geteilte Variablen (Kapitel 17, 65).

**Watchdog** --- ein Hardware-Zähler, der den Chip zurücksetzt, wenn das Programm ihn nicht
regelmäßig zurückstellt --- das letzte Netz gegen Hänger (Kapitel 28, 43).

**Wear-Leveling** --- das reihum Verteilen von Schreibvorgängen über viele Speicherzellen, damit
keine einzelne vorzeitig verschleißt (Kapitel 85).

**Zerrissener Zugriff** (Tearing) --- ein mehrschrittig gelesener oder geschriebener Wert, den ein
dazwischenfunkender Interrupt verfälscht, sodass er zu keinem Zeitpunkt gültig war (Kapitel 52a).

**Zustandsautomat** --- ein Entwurf, der ein Verhalten in benannte Zustände und Übergänge zerlegt;
das Rückgrat nichtblockierender Firmware (Kapitel 51, 67).
