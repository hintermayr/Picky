# Anhang C: Glossar

Die wichtigsten Begriffe des Buches, kurz erklärt und mit dem Kapitel, in dem sie zu
Hause sind.

**ADC** (Analog-Digital-Wandler) --- die Peripherie, die eine Spannung in eine Zahl
verwandelt (Kapitel 24).

**Baudrate** --- die Geschwindigkeit der seriellen Übertragung in Bit pro Sekunde; Sender
und Empfänger müssen sie gleich einstellen (Kapitel 23).

**Bit-Maske** --- eine Zahl, die mit UND/ODER einzelne Bits einer anderen gezielt
abfragt oder setzt (Kapitel 12).

**Compiler** --- das Programm, das C-Quelltext in Maschinencode für den Chip übersetzt;
bei Picky SDCC, XC8, XC16 oder XC32 (Kapitel 6, 9).

**Config-Bits / Fuses** --- einmal gesetzte Schalter für Grundverhalten wie Oszillator und
Watchdog (Anhang B, Kapitel 28).

**Entprellen** --- das Herausfiltern des kurzen Prellens mechanischer Taster, damit ein
Druck als ein Ereignis zählt (Kapitel 35).

**Festkomma** --- das Rechnen mit ganzen Zahlen in einer gedachten festen Einheit (etwa
Zehntelgrad) statt mit teurem `float` (Kapitel 11, 37).

**Flash** --- der nichtflüchtige Programmspeicher des Chips; behält den Inhalt ohne Strom
(Kapitel 18, 29).

**GPIO** (General Purpose Input/Output) --- die frei programmierbaren digitalen Beine des
Chips (Kapitel 19).

**HAL** (Hardware Abstraction Layer) --- die Schicht, die familienspezifische Register
hinter einheitlichen Funktionen verbirgt (Kapitel 34, Anhang A).

**Harvard-Architektur** --- die Trennung von Programm- und Datenspeicher, typisch für PIC
(Kapitel 18).

**Interrupt** --- ein Hardware-Ereignis, das den normalen Programmfluss unterbricht und
eine Sonderroutine (ISR) aufruft (Kapitel 22).

**I²C** --- ein serieller Zwei-Draht-Bus für mehrere Bausteine mit Adressen (Kapitel 27).

**ISR** (Interrupt Service Routine) --- die kurze Funktion, die ein Interrupt auslöst; sie
muss schnell sein und geteilte Variablen `volatile` behandeln (Kapitel 17, 22).

**NVM** (Non-Volatile Memory) --- Sammelbegriff für Speicher, der ohne Strom erhalten
bleibt: EEPROM und Flash (Kapitel 29).

**Oszillator** --- die Taktquelle des Chips; ihre Frequenz (`F_CPU`) bestimmt jede Zeit im
Programm (Kapitel 20, 46).

**PWM** (Pulsweitenmodulation) --- ein schnell geschaltetes Signal, dessen Tastverhältnis
eine mittlere Leistung einstellt (Kapitel 25, 38).

**Register** --- eine besondere Speicherstelle (SFR), über die man die Peripherie steuert;
in C als Variable sichtbar (Kapitel 16).

**Ringpuffer** --- ein Array mit im Kreis laufendem Schreibindex, das die jüngsten N Werte
bei festem Speicher hält (Kapitel 41).

**Scheduler** --- der kleine Verteiler, der mehrere Aufgaben in ihrem je eigenen Takt
aufruft, ohne Betriebssystem (Kapitel 40, 42).

**SFR** (Special Function Register) --- siehe Register.

**SPI** --- ein schneller serieller Bus mit getrennten Sende-, Empfangs- und Taktleitungen
(Kapitel 26).

**Tastverhältnis** (engl. *duty cycle*) --- der Anteil der An-Zeit an einer PWM-Periode, in
Prozent (Kapitel 25).

**Timer** --- ein Hardware-Zähler, der Zeit misst, ohne die Hauptschleife zu blockieren
(Kapitel 21).

**UART** --- die klassische asynchrone serielle Schnittstelle zum PC (Kapitel 23).

**Überlauf** --- das „Umkippen“ einer Zahl, die über ihren Typbereich hinauswächst; mit
breiteren Typen und Casts zu vermeiden (Kapitel 11, 46).

**volatile** --- das Schlüsselwort, das dem Compiler verbietet, Zugriffe auf eine Variable
wegzuoptimieren; Pflicht für Register und ISR-geteilte Variablen (Kapitel 17).

**Watchdog** --- ein Hardware-Zähler, der den Chip zurücksetzt, wenn das Programm ihn nicht
regelmäßig zurückstellt --- das letzte Netz gegen Hänger (Kapitel 28, 43).
