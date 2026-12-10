# Anhang F --- Aufgaben und Lösungen

\epigraph{„Man lernt ein Handwerk nicht, indem man darüber liest, sondern indem man die Hände schmutzig macht.“}{--- Mammut}

Jedes Kapitel dieses Buches schloss mit einer Werkstatt oder Aufgabe. Dieser Anhang
versammelt darüber hinaus eine große Sammlung von Übungen, nach Themen geordnet, jede mit
einer ausgearbeiteten Lösung. Arbeiten Sie zuerst selbst --- die Lösung verrät sich erst,
wenn Sie den eigenen Versuch gewagt haben. Die Lösungen sind bewusst ausführlich: Sie
erklären nicht nur *was*, sondern *warum*, denn im Warum liegt das Verständnis.

\begin{hinweis}[Wie man mit diesem Anhang arbeitet]
Decken Sie die Lösung ab und versuchen Sie es ehrlich. Kommen Sie nicht weiter, lesen Sie
nur den ersten Satz der Lösung als Anstoß und versuchen Sie es erneut. Erst wenn es gar
nicht geht, lesen Sie die ganze Lösung --- und schreiben sie dann \emph{aus dem Gedächtnis}
nochmals selbst. Wissen, das durch die eigenen Finger ging, bleibt.
\end{hinweis}

## F.1 Die Sprache C für die Maschine

\begin{aufgabe}[F.1.1 --- Die richtige Breite wählen]
Ein Zähler soll Werte von 0 bis 1000 halten und jede Millisekunde um eins steigen. Ein
Kollege deklariert ihn als \texttt{int}. Was ist daran auf einem 8-Bit-PIC verschwenderisch,
was wäre zu \emph{knapp}, und welcher Typ ist richtig? Was passiert bei Überlauf?
\end{aufgabe}

\begin{loesung}
\texttt{int} ist auf vielen 8-Bit-PICs 16 Bit breit --- das reicht für 1000, ist aber
\emph{signed} und damit unnötig: Ein Zähler wird nie negativ. \texttt{uint8\_t} (0\dots255)
wäre zu \emph{knapp} --- bei 1000 liefe er über. Richtig ist \texttt{uint16\_t}: unsigned,
16 Bit, Bereich 0\dots65535, deckt 1000 bequem ab. Bei Überlauf eines \texttt{unsigned}
rechnet C \emph{modulo}: Nach 65535 kommt wieder 0 --- definiert und vorhersehbar (anders als
beim signed-Überlauf, der \emph{undefined behaviour} ist, Kapitel 11). Die Lehre: Die
schmalste \emph{ausreichende} Breite wählen, unsigned wo kein Minus vorkommt, und den
Überlauf bewusst bedenken.
\end{loesung}

\begin{aufgabe}[F.1.2 --- Eine Bitmaske bauen]
Schreiben Sie einen Ausdruck, der in einer \texttt{uint8\_t}-Variablen \texttt{flags} die
Bits 1 und 4 setzt, Bit 7 löscht und Bit 0 umschaltet --- alles in einer lesbaren Folge,
ohne die übrigen Bits anzutasten.
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
flags |=  (1u << 1) | (1u << 4);   /* Bits 1 und 4 setzen   */
flags &= ~(1u << 7);               /* Bit 7 löschen         */
flags ^=  (1u << 0);               /* Bit 0 umschalten      */
\end{verbatim}
Drei Werkzeuge, drei Aufgaben: \texttt{|=} mit einer Maske \emph{setzt}, \texttt{\&=} mit
der \emph{negierten} Maske \emph{löscht}, \texttt{\textasciicircum=} \emph{kippt}. Das
\texttt{u}-Suffix (\texttt{1u}) macht die Konstante \texttt{unsigned} --- sauberer bei
Schiebeoperationen. Der Schlüssel ist das \texttt{\~} beim Löschen: \texttt{\~(1u<<7)} ist
\texttt{11111111b} mit einer Null an Position 7, und ein Und damit lässt alles stehen außer
Bit 7. So tastet jede Operation \emph{nur} ihre Bits an --- genau die Disziplin, die
Registerarbeit verlangt (Kapitel 12).
\end{loesung}

\begin{aufgabe}[F.1.3 --- Zeiger oder Wert?]
Warum ändert \texttt{void tausche(int a, int b)} die Werte des Aufrufers nicht, und wie
schreibt man eine Funktion, die zwei Variablen \emph{wirklich} vertauscht?
\end{aufgabe}

\begin{loesung}
C übergibt \emph{als Wert} (Kapitel 14a): \texttt{tausche} bekommt \emph{Kopien} von
\texttt{a} und \texttt{b} und vertauscht nur diese --- die Originale bleiben unberührt. Man
braucht die \emph{Adressen}:
\begin{verbatim}
void tausche(int *a, int *b) {
    int t = *a;  *a = *b;  *b = t;
}
/* Aufruf: tausche(&x, &y); */
\end{verbatim}
Über die Zeiger \texttt{a} und \texttt{b} greift die Funktion auf die \emph{Originale} zu.
\texttt{*a} liest/schreibt die Zelle, auf die \texttt{a} zeigt. Das ist das Standardmuster,
um ein Ergebnis ,,nach draußen`` zu geben, wenn der Rückgabewert nicht reicht --- und der
Grund, warum so viele HAL-Funktionen Zeiger entgegennehmen (Kapitel 15a).
\end{loesung}

## F.2 Peripherie und Zeit

\begin{aufgabe}[F.2.1 --- Eine Baudrate rechnen]
Ein PIC läuft mit \texttt{F\_CPU} = 8\,MHz. Die UART nutzt (im einfachen Modus) den Teiler
\texttt{BRG = F\_CPU / (16 × baud) − 1}. Welchen \texttt{BRG}-Wert brauchen Sie für
9600\,Baud, und wie groß ist der tatsächliche Fehler gegenüber der Wunsch-Baudrate?
\end{aufgabe}

\begin{loesung}
\texttt{BRG = 8000000 / (16 × 9600) − 1 = 8000000 / 153600 − 1 = 52{,}08... − 1}. Da
\texttt{BRG} ganzzahlig sein muss, rundet man auf \textbf{51} (oder 52). Mit \texttt{BRG=51}
ergibt sich die reale Baudrate \texttt{8000000 / (16 × (51+1)) = 8000000 / 832 =
9615{,}4\,Baud}. Der Fehler: $(9615{,}4 - 9600)/9600 \approx +0{,}16\,\%$ --- weit unter der
kritischen 2-\%-Grenze (Kapitel 56), also unproblematisch. Die Lehre: Die ganzzahlige
Rundung erzeugt immer einen kleinen Fehler; man rechnet ihn aus und prüft, ob er im
sicheren Bereich bleibt. Krumme Quarze (3{,}6864\,MHz) treffen gängige Baudraten mit
\emph{null} Fehler --- darum sind sie für serielle Kommunikation beliebt.
\end{loesung}

\begin{aufgabe}[F.2.2 --- Einen Timer-Tick wählen]
Ein Timer soll alle 10\,ms einen Tick erzeugen. Der Timerzählt mit \texttt{F\_CPU/4} =
2\,MHz Eingangstakt und hat einen Vorteiler (1, 2, 4, \dots, 256) sowie einen 16-Bit-Zähler.
Welche Kombination aus Vorteiler und Nachladewert trifft 10\,ms, und warum braucht man den
Vorteiler überhaupt?
\end{aufgabe}

\begin{loesung}
In 10\,ms zählt der Timer bei 2\,MHz ohne Vorteiler $2\,000\,000 \times 0{,}01 = 20\,000$
Schritte. Das passt \emph{gerade so} in 16 Bit (max 65535) --- hier reicht sogar Vorteiler
1, und man lädt den Zähler so, dass er nach 20\,000 Schritten überläuft (etwa von
$65536-20000 = 45536$ aufwärts). Bräuchte man ein \emph{langsameres} Tick (z.\,B.\ 1\,s =
2\,000\,000 Schritte), passte das \emph{nicht} in 16 Bit --- dann teilt der \textbf{Vorteiler}
den Eingangstakt vorab: mit Vorteiler 64 wären es nur noch $2\,000\,000/64 \times 1 =
31\,250$ Schritte, die passen. Genau \emph{dafür} ist der Vorteiler da: Er streckt den
Zeitbereich eines zu kurzen Zählers, auf Kosten der Feinauflösung. Die Wahl ist stets ein
Abwägen zwischen Reichweite (großer Vorteiler) und Genauigkeit (kleiner Vorteiler).
\end{loesung}

\begin{aufgabe}[F.2.3 --- Entprellen ohne \texttt{delay}]
Ein Taster prellt: Beim Drücken flackert das Signal einige Millisekunden. Eine naive Lösung
ist \texttt{if (taste) \{ hal\_delay\_ms(20); if (taste) ... \}}. Warum ist das \texttt{delay}
in der Hauptschleife schlecht, und wie entprellt man zeitbasiert ohne zu blockieren?
\end{aufgabe}

\begin{loesung}
Das \texttt{hal\_delay\_ms(20)} \emph{blockiert} die ganze Schleife 20\,ms lang --- in dieser
Zeit reagiert nichts anderes mehr (keine andere Taste, kein Timer, kein UART). In einem
Gerät mit mehreren Aufgaben ist das untragbar. Besser: zeitbasiert mit einem Timer-Tick
(Kapitel 35). Man merkt sich den letzten stabilen Zustand und wann er sich zuletzt änderte:
\begin{verbatim}
if (taste_roh != letzter_roh) { letzter_roh = taste_roh; zeit = jetzt(); }
else if (jetzt() - zeit > 20 /*ms*/ && taste_stabil != taste_roh) {
    taste_stabil = taste_roh;      /* erst nach 20ms Ruhe übernehmen */
}
\end{verbatim}
Der Kniff: Jede Änderung startet eine Uhr neu; erst wenn das Signal \emph{20\,ms lang ruhig}
war, gilt es als echt. Die Schleife dreht derweil frei weiter und kann anderes erledigen.
So entkoppelt man \emph{Zeit messen} vom \emph{Warten} --- das Grundprinzip
nichtblockierender Firmware.
\end{loesung}

## F.3 Schnittstellen und Busse

\begin{aufgabe}[F.3.1 --- SPI-Modus bestimmen]
Ein Datenblatt zeigt: Der Takt ruht auf \emph{high}, und die Daten werden auf der
\emph{fallenden} (ersten aktiven) Flanke übernommen. Welcher SPI-Modus (0--3) ist das, und
welche CPOL/CPHA-Werte gehören dazu?
\end{aufgabe}

\begin{loesung}
Takt ruht high $\Rightarrow$ \textbf{CPOL = 1}. Übernahme auf der \emph{ersten} aktiven
Flanke $\Rightarrow$ \textbf{CPHA = 0}. Das ist \textbf{Modus 2} (die Modi zählen als
$2\cdot\text{CPOL} + \text{CPHA}$, also $2\cdot1+0 = 2$). Wichtig ist die Denkweise: Aus den
zwei Datenblatt-Aussagen ,,Ruhepegel`` und ,,aktive Flanke`` liest man CPOL und CPHA direkt
ab, und daraus folgt der Modus. Stellt man Master und Slave auf verschiedene Modi, tastet
der eine ab, während der andere umschaltet --- man liest dann verschobene oder falsche Bits
(Kapitel 57).
\end{loesung}

\begin{aufgabe}[F.3.2 --- Warum NACK beim letzten I²C-Byte?]
Beim Lesen mehrerer Bytes von einem I²C-Gerät quittiert der Master jedes Byte mit ACK ---
außer dem letzten, das er mit NACK quittiert. Was würde passieren, wenn man auch das letzte
mit ACK quittierte?
\end{aufgabe}

\begin{loesung}
Das ACK/NACK des \emph{Masters} beim Lesen ist seine Botschaft an den \emph{Slave}: ,,ACK =
schick das nächste Byte``, ,,NACK = genug, ich bin fertig``. Quittiert der Master auch das
letzte Byte mit ACK, versteht der Slave: ,,weiter`` --- und bereitet das \emph{nächste} Byte
vor, hält womöglich die Datenleitung. Der folgende STOP des Masters kann dann missglücken
oder der Bus hängt. Das NACK ist also \emph{kein Fehlersignal}, sondern das höfliche
,,Ende`` einer Lesesequenz (Kapitel 58). Darum nimmt \texttt{hal\_i2c\_read} ein
ACK-Argument: Man übergibt 1 für alle Bytes außer dem letzten, 0 für das letzte.
\end{loesung}

\begin{aufgabe}[F.3.3 --- CAN-Priorität im Kollisionsfall]
Zwei Knoten senden gleichzeitig. Knoten X hat den Identifier \texttt{0x120}, Knoten Y den
Identifier \texttt{0x103}. Wer gewinnt die Arbitrierung, ab welchem Bit entscheidet es sich,
und warum merkt der Gewinner nichts von der Kollision?
\end{aufgabe}

\begin{loesung}
Binär: \texttt{0x120 = 001 0010 0000}, \texttt{0x103 = 001 0000 0011} (11 Bit). Von links
(MSB zuerst) sind sie gleich, bis zum Bit, wo X eine \texttt{1} und Y eine \texttt{0} hat ---
das ist das Bit mit Wert \texttt{0x20} (Y hat dort 0, X hat 1). Dort schreibt Y eine
\emph{dominante} 0, X eine \emph{rezessive} 1; die 0 gewinnt (Kapitel 60), X sieht auf dem
Bus eine 0 statt seiner 1 und erkennt: ,,verloren``, und schweigt. \textbf{Y gewinnt},
weil sein Identifier \emph{kleiner} ist (\texttt{0x103 < 0x120}). Der Gewinner Y merkt
nichts, weil \emph{jedes} seiner Bits sich auf dem Bus genau so wiederfindet, wie er es
schrieb --- für ihn sieht die Übertragung völlig normal aus. Das ist der Clou der
CAN-Arbitrierung: verlustfrei, ohne Wiederholung, und die kleinste Zahl (höchste Priorität)
gewinnt stets.
\end{loesung}

\begin{aufgabe}[F.3.4 --- 1-Wire: der Reset-Zeitplan]
Warum beginnt \emph{jede} 1-Wire-Transaktion mit einem Reset-Puls, und was lernt der Master
aus dem Präsenzpuls, der darauf folgt? Was bedeutet es, wenn \emph{kein} Präsenzpuls kommt?
\end{aufgabe}

\begin{loesung}
Der Reset-Puls (Master zieht $\sim$480\,µs low) versetzt alle Geräte am Bus in einen
definierten Anfangszustand --- gleich, was vorher geschah. Der \emph{Präsenzpuls} (ein Gerät
zieht danach selbst kurz low) ist die Antwort ,,ich bin da und bereit``. Sieht der Master
dieses Low, weiß er: mindestens ein Gerät hängt am Draht und hat den Reset verstanden ---
erst dann sendet er Befehle. \emph{Kein} Präsenzpuls (die Leitung bleibt high) heißt: kein
Gerät angeschlossen, Kabelbruch, oder falsche Verdrahtung/Pull-up. Der Reset ist also
zugleich \emph{Synchronisation} und \emph{Anwesenheitsprüfung} --- darum steht er zwingend
am Anfang jeder Transaktion (Kapitel 59). Ein 1-Wire-Treiber, der den Präsenzpuls prüft,
erkennt sofort, ob überhaupt jemand antwortet.
\end{loesung}

## F.4 Unter der Haube: Assembler und Compiler

\begin{aufgabe}[F.4.1 --- Ein Listing vorhersagen]
Was erzeugt ein guter Compiler für \texttt{x = x * 4;} auf einem PIC (ganzzahliges
\texttt{x})? Für \texttt{y = y / 3;}? Warum behandelt er die beiden so unterschiedlich?
\end{aufgabe}

\begin{loesung}
\texttt{x * 4} wird zu \textbf{zwei Links-Schiebebefehlen} (\texttt{x << 2}) --- Multiplikation
mit einer Zweierpotenz ist Stärkereduktion (Kapitel 65), extrem billig. \texttt{y / 3}
dagegen ist \emph{keine} Zweierpotenz: Der Compiler kann nicht schieben und erzeugt entweder
einen echten Divisions-Unterprogrammaufruf (teuer, viele Takte) oder --- bei festem Teiler ---
einen trickreichen ,,Multiplizieren-und-Schieben``-Code mit einer magischen Konstante, der
dieselbe Division ohne echten Divisionsbefehl leistet. Der Unterschied: Zweierpotenzen sind
in Binär ,,gratis`` (nur Schieben), andere Teiler nicht. Die Lehre für heiße Schleifen:
Wenn man den Teiler/Faktor wählen darf, wähle eine Zweierpotenz --- dann rechnet der Chip
fast umsonst.
\end{loesung}

\begin{aufgabe}[F.4.2 --- Das verschwindende \texttt{volatile}]
Ein Programm wartet mit \texttt{while (!(PIR1 \& 0x20));} auf ein UART-Flag. Mit
Optimierung läuft es in eine Endlosschleife, obwohl das Flag längst gesetzt ist. Was ist
die Ursache und die Korrektur?
\end{aufgabe}

\begin{loesung}
Ohne \texttt{volatile} nimmt der Optimierer an, dass sich \texttt{PIR1} \emph{nicht von
selbst ändert} --- also liest er es \emph{einmal} in ein Register, prüft, und dreht dann
ewig mit diesem einen alten Wert (Kapitel 65). Das Flag kippt in der echten Hardware, aber
der Compiler sieht nie wieder nach. Die Korrektur: Das Register muss \texttt{volatile} sein
--- in den Hersteller-Headern ist es das normalerweise, aber wenn man selbst über einen
Zeiger zugreift, muss man es ansagen: \texttt{volatile uint8\_t *pir1 = ...;} Dann liest der
Compiler bei \emph{jedem} Schleifendurchlauf frisch aus dem Register, und die Schleife endet,
sobald das Flag kommt. Das ist der klassischste aller Firmware-Fehler: eine Warteschleife
auf ein Hardware-Flag ohne \texttt{volatile}.
\end{loesung}

## F.5 Programmieren mit Picky

\begin{aufgabe}[F.5.1 --- Prozessorwechsel planen]
Ein fertiges, nur gegen die HAL geschriebenes Projekt soll von einem \texttt{PIC16F877A}
auf einen \texttt{PIC24} umziehen. Welche Schritte nimmt Picky Ihnen ab, und welche \emph{drei}
Dinge müssen \emph{Sie} nach dem Wechsel prüfen, obwohl \texttt{main.c} unverändert bleibt?
\end{aufgabe}

\begin{loesung}
Picky nimmt ab (Kapitel 49): Compiler umstellen (XC16), Flash-Werkzeug auf \texttt{ipecmd}
setzen, den Familienschalter \texttt{-DPICKY\_FAMILY\_PIC24} wählen, den Build-Ordner leeren
(alte 8-Bit-Objekte raus) und einen offenen Konfigurator umstellen. \emph{Sie} prüfen
dreierlei, das \emph{nicht} portabel ist: \textbf{(1) Takt} --- der PIC24 hat andere
Oszillator-/PLL-Optionen; \texttt{F\_CPU} und Fuses neu bedenken. \textbf{(2) Beine} --- ein
ADC-Kanal oder UART-Pin liegt am neuen Gehäuse physisch woanders; über den Konfigurator neu
zuordnen. \textbf{(3) Ressourcen/Register} --- jede Stelle im Code, die \emph{direkt} ein
Register anfasste (nicht über die HAL), ist familiengebunden und muss angepasst werden. Die
\emph{Logik} in \texttt{main.c} bleibt; die \emph{Hardware-Anbindung} ist zu prüfen.
\end{loesung}

\begin{aufgabe}[F.5.2 --- Konfigurator statt Register]
Sie wollen auf einem PIC32C eine UART an bestimmten Beinen einrichten, ohne eine einzige
Registerzeile. Welche Schritte gehen Sie im Hardware-Konfigurator, was entsteht dabei, und
wie findet die HAL Ihre Wahl?
\end{aufgabe}

\begin{loesung}
Im Konfigurator (Kapitel 48): UART aktivieren, einen SERCOM wählen, TX- und RX-Bein in der
Form \texttt{PAxx/Funktion} angeben, Taktquelle/Baudrate setzen, \emph{Erzeugen} drücken.
Dabei entsteht \texttt{picky\_board.h} mit \texttt{\#define}-Zeilen wie
\texttt{PICKY\_UART\_SERCOM 3} und den Bein-Makros. Die HAL findet diese Datei \emph{von
selbst}: In \texttt{hal.h} steht ein \texttt{\#if \_\_has\_include("picky\_board.h")}, das
sie bei Vorhandensein einzieht; Picky legt zudem den Ordner mit den erzeugten Dateien in den
Suchpfad. So überschreiben Ihre \texttt{\#define}s die HAL-Standardwerte, und
\texttt{hal\_uart\_init} spricht beim nächsten Build den gezeichneten SERCOM an den
gezeichneten Beinen an --- ganz ohne Registeradresse in Ihrem Code. Die Brücke von der
Zeichnung zum Code ist die erzeugte Kopfdatei.
\end{loesung}

\begin{aufgabe}[F.5.3 --- Einen Fehler im Simulator stellen]
Eine LED an \texttt{RB0} blinkt nicht. Beschreiben Sie, wie Sie mit Pickys Simulator \&
Debugger systematisch herausfinden, ob der Fehler in der Pin-Richtung, im gesetzten Bit oder
in der Verzögerung liegt --- \emph{ohne} Hardware.
\end{aufgabe}

\begin{loesung}
Vorgehen (Kapitel 50a): \emph{Simulieren \& Debuggen} starten --- Build läuft, gpsim hält am
Anfang an. \textbf{(1) Pin-Richtung:} Haltepunkt nach der Initialisierung; \texttt{TRISB}
ansehen --- ist Bit 0 wirklich \texttt{0} (Ausgang)? Ist es \texttt{1}, blieb der Pin Eingang.
\textbf{(2) Gesetztes Bit:} Haltepunkt in die Schleife; \texttt{LATB}/\texttt{PORTB} nach
dem ,,LED an``-Befehl ansehen --- kippt Bit 0 tatsächlich? Kippt ein \emph{anderes} Bit, ist
die Bitnummer falsch; kippt gar keines, trifft der Schreibzugriff das falsche Register.
\textbf{(3) Verzögerung:} Läuft alles richtig, aber zu schnell, prüft man die Zeitbasis ---
im Simulator kann man den Timer/Takt mitverfolgen und sehen, ob \texttt{hal\_delay\_ms} die
erwartete Zeit verbraucht. So grenzt man den Fehler in drei gezielten Blicken ein, statt zu
raten --- genau dafür ist der Simulator das Labor vor der Hardware.
\end{loesung}

## F.6 Sicherheit und Qualität

\begin{aufgabe}[F.6.1 --- Eine defensive Funktion härten]
Härten Sie \texttt{uint8\_t mittelwert(uint8\_t *werte, uint8\_t n)} gegen Missbrauch:
Was prüfen Sie am Anfang, wie verhindern Sie Überlauf beim Summieren, und warum macht
\texttt{const} den Code sicherer?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
uint8_t mittelwert(const uint8_t *werte, uint8_t n) {
    if (werte == NULL || n == 0U) { return 0U; }   /* Vorbedingungen prüfen */
    uint16_t summe = 0U;                            /* breit genug für 255*255 */
    for (uint8_t i = 0U; i < n; i++) { summe += werte[i]; }
    return (uint8_t)(summe / n);
}
\end{verbatim}
Drei Härtungen: \textbf{(1)} Die Vorbedingungen --- \texttt{NULL}-Zeiger und \texttt{n==0}
(Division durch null!) --- werden am Anfang abgefangen (Kapitel 43). \textbf{(2)} Die Summe
ist \texttt{uint16\_t}, nicht \texttt{uint8\_t}: 255 Werte à 255 ergeben bis zu 65025, das
liefe in 8 Bit über (Kapitel 11). \textbf{(3)} \texttt{const uint8\_t *werte} sagt Compiler
und Leser, dass die Funktion die Eingabe nur \emph{liest}, und lässt jeden versehentlichen
Schreibzugriff als Fehler auffliegen (Kapitel 15a). Defensive Firmware heißt: jeder Eingabe
misstrauen, jeden Zwischenwert auf Überlauf prüfen, Absichten im Typ festschreiben.
\end{loesung}

\begin{aufgabe}[F.6.2 --- MISRA: eine Zeile prüfen]
Beanstanden Sie \texttt{if (x = berechne()) tue\_etwas();} nach dem Geist von MISRA und
schreiben Sie sie sicher um. Welcher klassische Fehler steckt vermutlich dahinter?
\end{aufgabe}

\begin{loesung}
Zwei Beanstandungen: \textbf{(1)} \texttt{x = berechne()} ist eine \emph{Zuweisung} in einer
Bedingung --- fast immer ein Tippfehler für den \emph{Vergleich} \texttt{x == berechne()}
(oder, wenn die Zuweisung gewollt ist, extrem unklar). \textbf{(2)} Das \texttt{if} hat
\emph{keine geschweiften Klammern}. Sicher:
\begin{verbatim}
x = berechne();
if (x != 0)
{
    tue_etwas();
}
\end{verbatim}
Die Zuweisung wird aus der Bedingung herausgezogen (klar sichtbar), der Test wird explizit
(\texttt{!= 0} statt impliziter ,,wahr/falsch``-Umwandlung), und die Klammern verhindern das
berüchtigte Anfüge-Unglück (Kapitel 66). Der klassische Fehler dahinter ist die
Verwechslung von \texttt{=} und \texttt{==} --- einer der ältesten C-Fallstricke, den MISRA
gerade durch das Verbot von Zuweisungen in Bedingungen ausmerzt. (Manche Compiler warnen
auch; MISRA macht daraus eine Regel.)
\end{loesung}

## F.7 Firmware im Großen: Architektur

\begin{aufgabe}[F.7.1 --- Eine blockierende Task retten]
In einem kooperativen Scheduler (Kapitel 67) hält eine Task das ganze Gerät an:
\texttt{void piepsen()\{ ton\_an(); hal\_delay\_ms(200); ton\_aus(); \}}. Schreiben Sie sie
nichtblockierend um, sodass der Ton 200\,ms klingt, die Schleife aber derweil weiterläuft.
Was ist der allgemeine Bauplan jeder solchen Umwandlung?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
void piepsen(void) {
    static enum { AUS, KLINGT } z = AUS;
    static uint16_t start;
    switch (z) {
    case AUS:    /* wird von außen durch ein Ereignis gestartet */ break;
    case KLINGT: if ((uint16_t)(millis() - start) >= 200) { ton_aus(); z = AUS; } break;
    }
}
void piepsen_starten(void) { ton_an(); start = millis(); z = KLINGT; }
\end{verbatim}
Der allgemeine Bauplan ist stets derselbe (Kapitel 67): \textbf{(1)} Den Ablauf in Zustände
zerlegen, \textbf{(2)} jedes \texttt{delay} durch ,,Startzeit merken`` plus ,,bei jedem Aufruf
prüfen, ob die Frist um ist`` ersetzen, \textbf{(3)} den Zustand in \texttt{static}-Variablen
über die Aufrufe retten. So wird aus ,,warten`` ein ,,nachsehen und sofort zurückkehren``. Diese
Umformung ist die Kernkompetenz kooperativer Firmware --- sie verwandelt jede blockierende
Sequenz in einen höflichen Mitbewohner der Schleife.
\end{loesung}

\begin{aufgabe}[F.7.2 --- Lohnt sich DMA?]
Ein SPI-Display bekommt 60-mal pro Sekunde ein Vollbild von 1024 Byte. Ohne DMA schiebt die
CPU jedes Byte einzeln (angenommen 20 Takte pro Byte inklusive Warten auf SPI). Bei 48\,MHz:
welchen Anteil der Rechenzeit frisst das Schieben --- und rechtfertigt das DMA (Kapitel 68)?
\end{aufgabe}

\begin{loesung}
Pro Sekunde: $60 \times 1024 = 61\,440$ Byte, à 20 Takte $= 1\,228\,800$ Takte. Bei 48\,MHz
sind das $1\,228\,800 / 48\,000\,000 \approx 2{,}6\,\%$ --- für sich genommen nicht viel, aber es
\emph{blockiert} die CPU in Schüben: Während der 1024 Byte kann sie nichts anderes tun, und das
60-mal pro Sekunde. Mit DMA richtet die CPU den Transfer einmal ein und ist dann frei; nur ein
Interrupt je Vollbild fällt an. \textbf{Rechtfertigung:} Es sind nicht die 2{,}6\,\%
Durchschnitt, die DMA lohnen, sondern die \emph{Reaktionsfähigkeit}: Ohne DMA hängt eine
zeitkritische Aufgabe (ein Regelkreis, eine Taste) womöglich hinter dem Bildtransfer fest. DMA
lohnt hier klar, weil es die CPU für das Dringende frei hält --- der Durchschnittswert verbirgt
die Schübe.
\end{loesung}

\begin{aufgabe}[F.7.3 --- Der Bootloader-Sprung]
Warum darf ein Bootloader den ,,Firmware-gültig``-Merker erst \emph{nach} erfolgreicher
CRC-Prüfung setzen, und nicht schon beim Empfang des letzten Bytes? Was ginge sonst bei einem
Stromausfall schief (Kapitel 70)?
\end{aufgabe}

\begin{loesung}
Setzte der Bootloader den Merker schon beim Empfang des letzten Bytes, bedeutete ,,gültig``
nur ,,ich habe etwas empfangen`` --- nicht ,,es ist vollständig und unverfälscht``. Fiele der
Strom \emph{während} des Flash-Schreibens aus (das ja Byte für Byte dauert und erst nach dem
Empfang passiert, oder parallel), stünde eine \emph{halbe} Firmware im Flash, aber der Merker
sagte ,,gültig`` --- und beim Neustart spränge der Bootloader in das kaputte Abbild, das
abstürzt. Setzt man den Merker dagegen erst, nachdem die CRC über den \emph{geschriebenen}
Flash stimmt, heißt ,,gültig`` wirklich ,,vollständig und korrekt im Flash``. Jeder Abbruch
davor lässt den Merker ungesetzt, der Bootloader bleibt im Update-Modus, und man wiederholt.
Die Reihenfolge ,,schreiben $\to$ prüfen $\to$ ganz zuletzt für gültig erklären`` ist das
ganze Geheimnis der Ausfallsicherheit (Kapitel 70).
\end{loesung}

\begin{aufgabe}[F.7.4 --- Den richtigen Filter benennen]
Ein Sensor liefert meist saubere Werte, aber ab und zu einen völlig falschen Einzelwert, und
zusätzlich ein leichtes Dauerrauschen. Welche \emph{Kombination} von Filtern (Kapitel 73)
behandelt beide Probleme, und in welcher Reihenfolge wendet man sie an?
\end{aufgabe}

\begin{loesung}
Beide Probleme verlangen \emph{verschiedene} Filter: der vereinzelte Ausreißer einen
\textbf{Medianfilter} (er wirft Extremwerte heraus), das Dauerrauschen einen
\textbf{Mittelwert- oder IIR-Filter} (er glättet). Die \emph{Reihenfolge} ist wichtig:
\textbf{zuerst Median, dann Glättung}. Denn liefe die Glättung zuerst, verteilte sie den
Ausreißer über mehrere Ausgaben, bevor der Median ihn fassen könnte --- der Fehler wäre schon
,,verschmiert``. Der Median \emph{vorn} entfernt den Ausreißer \emph{ganz}, bevor er Schaden
anrichtet; die nachfolgende Glättung sieht dann nur noch das saubere, leicht verrauschte Signal
und mittelt das Rauschen weg. ,,Erst Ausreißer entfernen, dann glätten`` ist die
Standard-Pipeline robuster Sensorverarbeitung.
\end{loesung}

## F.8 Aktoren, Anzeige, Zeit, Bedienung

\begin{aufgabe}[F.8.1 --- PID-Anteile zuordnen]
Ordnen Sie jedem Symptom den fehlenden oder übertriebenen PID-Anteil zu (Kapitel 76): (a) die
Regelgröße bleibt knapp unter dem Sollwert stehen; (b) sie schwingt wild auf und ab; (c) sie
überschießt das Ziel kräftig, bevor sie sich einpendelt.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Bleibt knapp unter dem Soll:} Es fehlt der \textbf{I-Anteil}. Reines P braucht einen
Restfehler, um überhaupt eine Stellgröße zu erzeugen --- das Integral holt diesen Rest weg.
\textbf{(b) Schwingt wild:} zu viel \textbf{P} (oder zu wenig D). Ein zu kräftiger
P-Anteil überkorrigiert ständig und pendelt um das Ziel; etwas \textbf{D} dämpft das.
\textbf{(c) Überschießt:} zu wenig \textbf{D}. Der D-Anteil bremst die Stellgröße, wenn sich das
Ist dem Soll schnell nähert, und verhindert so das Hinausschießen. Merkhilfe: P ist die Kraft, I
die Geduld (holt den Rest), D die Vorsicht (bremst vor dem Ziel). Jedes Symptom verrät, welcher
der drei fehlt oder übertrieben ist --- und das systematische Einstellen (erst P, dann D gegen
Schwingen, dann I gegen Restfehler) folgt genau dieser Zuordnung.
\end{loesung}

\begin{aufgabe}[F.8.2 --- Multiplexing-Mathematik]
Eine 6-stellige Siebensegmentanzeige wird gemultiplext (Kapitel 75); jede Ziffer wird 1\,ms
eingeblendet. Wie hoch ist die Auffrischrate je Ziffer, und wie hell leuchtet jede Ziffer
im Vergleich zu einer dauerhaft bestromten --- und warum?
\end{aufgabe}

\begin{loesung}
Ein Umlauf durch 6 Ziffern dauert $6 \times 1\,\text{ms} = 6\,\text{ms}$, also wird jede Ziffer
$1/0{,}006 \approx 167$-mal pro Sekunde aufgefrischt --- weit über der Flimmergrenze, das Bild
steht. Zur Helligkeit: Jede Ziffer leuchtet nur \emph{ein Sechstel} der Zeit (Tastverhältnis
1:6), ist also im Mittel rund \textbf{sechsmal dunkler} als eine dauerhaft bestromte --- weil
die mittlere Helligkeit einer LED proportional zur eingeschalteten Zeit ist. Will man die
gleiche wahrgenommene Helligkeit, muss man während der Einblendung den \emph{Strom} entsprechend
erhöhen (die LED verträgt kurzzeitig mehr), oder man nimmt die geringere Helligkeit in Kauf.
Das ist der Grundkompromiss des Multiplexings: wenige Beine gegen geringere Helligkeit.
\end{loesung}

\begin{aufgabe}[F.8.3 --- Das Jahr-2038-Problem]
Warum läuft ein 32-Bit-Sekundenzähler seit 1970 im Jahr 2038 über, und welche zwei Auswege gibt
es für ein Gerät, das 30 Jahre lang laufen soll (Kapitel 77)?
\end{aufgabe}

\begin{loesung}
Ein \texttt{uint32\_t} fasst $2^{32} - 1 \approx 4{,}29$ Milliarden. In Sekunden sind das rund
136 Jahre --- gezählt ab 1970 ist der Vorrat um 2106 erschöpft; der \emph{vorzeichenbehaftete}
32-Bit-Zähler (\texttt{int32\_t}), wie ihn klassische Unix-Systeme nutzen, überläuft schon bei
$2^{31}$ Sekunden, also Anfang 2038 --- danach wird die Zeit negativ und springt in die
Vergangenheit. Zwei Auswege: \textbf{(1)} einen \textbf{64-Bit-Zähler} (\texttt{uint64\_t})
verwenden --- er reicht für Milliarden Jahre, kostet aber mehr Speicher und Rechenzeit auf dem
8-Bit-PIC. \textbf{(2)} Einen \textbf{späteren Stichtag} wählen (etwa 2000 statt 1970) und/oder
\texttt{uint32\_t} statt \texttt{int32\_t} nehmen --- das verschiebt den Überlauf weit über die
Gerätelebensdauer hinaus. Für ein 30-Jahre-Gerät ist der 64-Bit-Zähler die sauberste Wahl; wo
der Speicher knapp ist, genügt ein unsigned-Zähler ab einem modernen Stichtag. Die Lehre: Den
Zeitbereich \emph{vor} dem Entwurf gegen die Gerätelebensdauer prüfen --- Überläufe, die
Jahrzehnte entfernt scheinen, kommen bei langlebiger Firmware durchaus an.
\end{loesung}

\begin{aufgabe}[F.8.4 --- Drehgeber-Richtung lesen]
Ein Drehgeber liefert die Quadratursignale A und B (Kapitel 78). Sie werten bei jeder
\emph{steigenden Flanke von A} aus. Wie bestimmen Sie daraus die Drehrichtung, und warum genügt
der Pegel von A allein nicht?
\end{aufgabe}

\begin{loesung}
Bei jeder steigenden Flanke von A liest man den \emph{Pegel von B}: Ist B dann \texttt{low},
dreht der Geber in die eine Richtung; ist B \texttt{high}, in die andere. Der Grund: In
Quadratur eilen A und B einander um 90° voraus --- \emph{welches} vorauseilt, hängt von der
Drehrichtung ab. Zum Zeitpunkt der A-Flanke ist B darum in der einen Richtung gerade schon
umgeschaltet, in der anderen noch nicht --- sein Pegel verrät die Richtung. \textbf{A allein
genügt nicht}, weil A in \emph{beiden} Drehrichtungen dieselben Flanken erzeugt; erst das
\emph{Verhältnis} zu B (wer eilt wem voraus) trägt die Richtungsinformation. Ein einzelnes
Signal kann nur ,,es bewegt sich`` melden, nie ,,wohin`` --- dafür braucht es die zwei versetzten
Spuren der Quadratur. (In der Praxis entprellt man zusätzlich oder nutzt eine Zustandstabelle,
damit das Prellen an den Rasten nicht als Fehlschritte zählt.)
\end{loesung}

\begin{aufgabe}[F.8.5 --- RTOS oder nicht?]
Ein Gerät hat drei Aufgaben: eine LED-Animation (unkritisch), eine UART-Konsole (unkritisch)
und einen Sicherheits-Abschalter, der auf ein Signal \emph{garantiert innerhalb 1\,ms} reagieren
muss, egal was sonst läuft. Braucht es ein RTOS (Kapitel 79) --- und wenn ja/nein, wie setzen Sie
die harte Frist um?
\end{aufgabe}

\begin{loesung}
Man braucht \emph{nicht zwingend} ein ganzes RTOS, aber man braucht \textbf{Präemption} für die
eine harte Aufgabe. Zwei saubere Lösungen: \textbf{(1) Ohne RTOS:} Den Sicherheits-Abschalter in
einen \emph{hochprioren Interrupt} legen (Kapitel 22) --- er unterbricht alles andere und reagiert
in Mikrosekunden, unabhängig davon, was die kooperative Schleife gerade tut. LED und Konsole
laufen kooperativ in der Hauptschleife (Kapitel 67). Das ist die schlankere, meist bessere
Wahl, wenn es nur \emph{eine} harte Aufgabe gibt. \textbf{(2) Mit RTOS:} Den Abschalter als
Task mit \emph{höchster Priorität}, die das RTOS jederzeit vor die anderen zieht. Lohnt, wenn es
\emph{mehrere} konkurrierende harte Aufgaben gäbe. Hier aber ist es nur eine --- also ist der
hochpriore Interrupt die angemessene Antwort, ohne den RAM- und Komplexitätspreis eines RTOS
(Kapitel 79). Die Lehre: ,,Harte Frist`` heißt ,,Präemption nötig``, aber Präemption gibt es
auch billig als Interrupt --- ein ganzes RTOS rechtfertigt erst die \emph{Vielzahl}
konkurrierender harter Fristen.
\end{loesung}

## F.9 Die analoge Wirklichkeit und das Produkt

\begin{aufgabe}[F.9.1 --- Auflösung gegen Rauschen]
Ein 12-Bit-ADC misst an einer 3{,}3-V-Referenz. Wie groß ist ein einzelnes Digit (LSB) in
Millivolt? Das Signal rauscht mit $\pm 3$\,mV. Wie viele der 12 Bit sind unter diesen
Umständen überhaupt \emph{sinnvoll}, und was bringt es, mehrere Messungen zu mitteln
(Kapitel 80)?
\end{aufgabe}

\begin{loesung}
Ein LSB ist $3{,}3\,\text{V} / 2^{12} = 3300\,\text{mV} / 4096 \approx \mathbf{0{,}806\,mV}$.
Das Rauschen von $\pm 3$\,mV ist also fast \emph{vier Digits} breit --- die untersten rund
2\,Bit ,,zappeln`` nur noch mit dem Rauschen und tragen keine echte Information. \emph{Sinnvoll}
sind damit etwa 10 der 12 Bit; die vollen 12 vorzutäuschen wäre Selbstbetrug (Kapitel 80).
\textbf{Mitteln hilft:} Der Mittelwert aus $N$ unabhängigen Messungen senkt das Rauschen um
$\sqrt{N}$ --- 16 Messungen gemittelt halbieren es zweimal (Faktor 4), man gewinnt grob 2\,Bit
effektive Auflösung zurück (,,Oversampling``). Der Preis ist Zeit: 16-fach messen dauert
16-mal so lang, und das Verfahren hilft nur gegen \emph{zufälliges} Rauschen, nicht gegen einen
systematischen Offset. Die Lehre: Die nominelle Bitzahl ist eine Obergrenze; das echte Rauschen
bestimmt, wie viele davon man glauben darf --- und Mitteln kauft Auflösung mit Zeit.
\end{loesung}

\begin{aufgabe}[F.9.2 --- Masseschleife aufspüren]
Ein Gerät misst einen Temperatursensor sauber --- bis der kräftige Motor am selben Board
anläuft, dann springt der Messwert. Welcher Effekt steckt dahinter, und wie entschärft man ihn
durch \emph{Leitungsführung} statt durch Software (Kapitel 81, 82)?
\end{aufgabe}

\begin{loesung}
Der Motorstrom fließt über die gemeinsame Masseleitung und erzeugt an deren Widerstand einen
\emph{Spannungsabfall} --- der ,,Massepunkt`` des Sensors ist dann nicht mehr dasselbe Null wie
der des ADC. Dieser schwankende Offset addiert sich zum Messsignal: eine klassische
\textbf{Masseschleife} bzw. gemeinsame Impedanz (Kapitel 82). Software kann das kaum heilen, weil
der Fehler \emph{vor} dem ADC entsteht. Die Abhilfe liegt im Layout: \textbf{sternförmige Masse}
--- Sensor-Masse und Motor-Masse treffen sich an \emph{einem} Punkt (am Netzteil), sodass der
Motorstrom nicht durch die Sensormasse fließt; \textbf{getrennte Leistungs- und Signalmasse};
kurze, dicke Leistungsleitungen; den Abblockkondensator nah an den Motortreiber. Erst wenn die
Leitungsführung stimmt, hilft zusätzlich eine Mittelung gegen Restrauschen. Die Lehre: Analoge
Fehler bekämpft man dort, wo sie entstehen --- im Kupfer ---, nicht hinterher im Code (Kapitel 81).
\end{loesung}

\begin{aufgabe}[F.9.3 --- Zweipunktkalibrierung rechnen]
Ein Sensor soll linear kalibriert werden. Bei 0\,°C liefert der ADC den Rohwert 512, bei
100\,°C den Rohwert 3600. Stellen Sie die Umrechnung Rohwert\,→\,Temperatur auf, und geben Sie die
Temperatur für den Rohwert 2000 an (Kapitel 83).
\end{aufgabe}

\begin{loesung}
Zwei Punkte legen eine Gerade $T = m \cdot (\text{roh} - r_0) + T_0$ fest. Steigung:
$m = (100 - 0)\,°C / (3600 - 512) = 100 / 3088 \approx 0{,}03239\,°\text{C/Digit}$. Mit dem
Nullpunkt $r_0 = 512$, $T_0 = 0$\,°C wird daraus $T = 0{,}03239 \cdot (\text{roh} - 512)$. Für
roh $= 2000$: $T = 0{,}03239 \cdot (2000 - 512) = 0{,}03239 \cdot 1488 \approx \mathbf{48{,}2\,°C}$.
\textbf{Umsetzung auf dem PIC:} Auf einem Chip ohne FPU rechnet man das in Festkomma (Kapitel 53)
oder speichert $m$ als Bruch (Zähler/Nenner: $100/3088$) und rechnet
$T = (\text{roh} - 512) \cdot 100 / 3088$ ganzzahlig --- erst multiplizieren, dann teilen, mit
breitem Zwischentyp gegen Überlauf. Die zwei Messpunkte und die Geradengleichung sind der ganze
Kern der Zweipunktkalibrierung; die am Band ermittelten $r_0$ und $m$ legt man ins NVM
(Kapitel 83, 87).
\end{loesung}

\begin{aufgabe}[F.9.4 --- Warum beide Sensoren?]
Begründen Sie in eigenen Worten, warum ein Komplementärfilter aus Gyroskop \emph{und}
Beschleunigungssensor eine bessere Lage liefert als jeder Sensor allein, und was die
Mischkonstante (etwa 0{,}98) steuert (Kapitel 84).
\end{aufgabe}

\begin{loesung}
Jeder Sensor ist dort stark, wo der andere schwach ist: Das \textbf{Gyroskop} ist kurzfristig
ruhig und genau, \emph{driftet} aber langsam weg, weil sein kleiner Messfehler aufintegriert
wird. Der \textbf{Beschleunigungssensor} ist langfristig richtig (er ,,fühlt`` die Schwerkraft),
aber kurzfristig verrauscht und durch jede Bewegung gestört. Der Komplementärfilter nimmt vom
Gyro die \emph{schnellen} Änderungen (Hochpass) und vom Accel die \emph{langsame} Korrektur
(Tiefpass): $\text{winkel} = 0{,}98 \cdot (\text{winkel} + \text{gyro}\cdot dt) + 0{,}02 \cdot
\text{accel}$. So bleibt das Ergebnis ruhig \emph{und} driftfrei --- die Stärken beider ohne ihre
Schwächen. Die \textbf{Mischkonstante} steuert, \emph{wie schnell} die Accel-Korrektur die
Gyro-Drift einholt: mehr Accel-Anteil (0{,}95) korrigiert schneller, lässt aber mehr Rauschen und
Bewegungsstörung durch; mehr Gyro-Anteil (0{,}99) ist ruhiger, driftet aber länger. Man stellt sie
nach der Anwendung ein --- das ist die ganze Kunst dieses einfachen, robusten Filters (Kapitel 84).
\end{loesung}

\begin{aufgabe}[F.9.5 --- Speicher für den Stundenzähler]
Ein Betriebsstundenzähler soll jede Minute gesichert werden und das Gerät zehn Jahre überleben.
Ein Kollege will dafür das interne EEPROM nehmen. Rechnen Sie nach, ob das gutgeht, und nennen
Sie die zwei besseren Lösungen (Kapitel 85).
\end{aufgabe}

\begin{loesung}
Zehn Jahre sind $10 \times 365 \times 24 \times 60 \approx 5{,}26$ Millionen Minuten --- also
gut 5 Millionen Schreibvorgänge \emph{auf dieselbe Zelle}, wenn man stur an eine Adresse schreibt.
EEPROM hält aber nur rund 100\,000 bis 1\,000\,000 Zyklen pro Zelle (Kapitel 85) --- die Zelle
wäre nach etwa ein bis zehn Jahren \emph{verschlissen}, je nach Typ oft deutlich zu früh. So geht
es \textbf{nicht} gut. Zwei bessere Lösungen: \textbf{(1) FRAM} --- es verträgt praktisch
unbegrenzt viele Schreibzyklen ($\sim 10^{12}$) und löst das Problem direkt und sorgenfrei.
\textbf{(2) Wear-Leveling im EEPROM/Flash} --- den Wert reihum über viele Adressen schreiben, den
jüngsten per Sequenznummer finden; verteilt man über z.\,B.\ 100 Zellen, sinkt die Last pro Zelle
auf ein Hundertstel und bleibt im sicheren Bereich. Ergänzend: nur schreiben, wenn sich der Wert
\emph{geändert} hat. Die Lehre: Schreibhäufigkeit $\times$ Lebensdauer gegen die Zyklenzahl des
Speichers rechnen, \emph{bevor} man den Baustein wählt --- genau die drei Fragen aus Kapitel 85.
\end{loesung}

\begin{aufgabe}[F.9.6 --- Der Prototyp lügt]
Ihr einziger Prototyp zeigt eine perfekte Messung. Warum ist das noch \emph{kein} Beweis, dass
die Serie funktioniert, und welche eine Maßnahme am Fertigungsband macht aus streuender Hardware
ein einheitliches Produkt (Kapitel 87)?
\end{aufgabe}

\begin{loesung}
Der eine Prototyp ist eine \emph{Stichprobe vom Umfang eins}: Er zeigt, dass das Konzept
grundsätzlich geht, aber nichts über die \textbf{Exemplarstreuung} --- jeder Chip hat einen etwas
anderen Oszillator, ADC-Offset, Referenzspannung, und die Umwelt (Temperatur) kommt hinzu. Der
Prototyp war vielleicht zufällig gut getroffen oder von Hand feinjustiert; die Serie zeigt die
volle Streuung (Kapitel 87). Die entscheidende Maßnahme am Band ist die \textbf{Kalibrierung jedes
einzelnen Geräts} gegen eine bekannte Referenz, wobei die individuellen Korrekturwerte ins NVM
geschrieben werden ( in einen \emph{eigenen}, vom Programm getrennten Bereich, damit ein
Firmware-Update sie nicht zerstört). Die Firmware liest sie beim Start und rechnet die
gerätindividuelle Abweichung heraus --- so wird aus 1000 streuenden Exemplaren eines, das überall
gleich und richtig misst. Die Lehre: Was im Labor exakt war, ist erst durch die Bandkalibrierung
in der ganzen Serie beherrschbar; ,,läuft beim Prototyp`` ist der Anfang, nicht das Ende.
\end{loesung}

## F.10 Werkzeug, Praxis und Protokolle

\begin{aufgabe}[F.10.1 --- Die richtige USB-Klasse]
Ein Gerät soll per USB mit einem PC Konfigurationsbefehle und Messwerte als Text austauschen ---
ohne dass der Anwender einen Treiber installieren muss. Welche USB-Geräteklasse wählen Sie, und
warum ist sie hier die bequemste (Kapitel 89)?
\end{aufgabe}

\begin{loesung}
\textbf{CDC} (\emph{Communications Device Class}). Das Gerät meldet sich als virtueller serieller
Port; am PC erscheint ein gewöhnlicher COM-Port, für den das Betriebssystem \emph{schon} einen
Treiber mitbringt --- der Anwender muss nichts installieren. Die Firmware schreibt und liest dann fast
wie bei der UART (Kapitel 23), nur über USB. Das ist genau das geforderte Profil: Textaustausch,
kein Treiberzwang, einfache API. Andere Klassen passen schlechter: HID (Tastatur/Maus) wäre zum
Befehle-Austauschen umständlich, MSC (Massenspeicher) ist für Dateien, nicht für einen Befehlsstrom.
Den vollständigen USB-Stapel schreibt man dafür \emph{nicht} selbst, sondern nutzt den fertigen
CDC-Stack und füllt nur die Deskriptoren --- die eigentliche Ingenieurleistung ist die \emph{Wahl}
der Klasse, nicht ihre Implementierung (Kapitel 89).
\end{loesung}

\begin{aufgabe}[F.10.2 --- Endianness entwirren]
Gerät A (little-endian) schickt den \texttt{uint16\_t}-Wert 1000 (\texttt{0x03E8}) mit rohem
\texttt{memcpy} über die Leitung; Gerät B liest die zwei Bytes als big-endian. Welchen Wert liest
B, und wie lautet die \emph{dauerhaft} richtige Lösung --- nicht der schnelle Flick (Kapitel 89m)?
\end{aufgabe}

\begin{loesung}
A legt \texttt{0x03E8} little-endian als Bytes \texttt{0xE8}, \texttt{0x03} ab (niederwertiges Byte
zuerst). B liest big-endian: \texttt{(0xE8 << 8) | 0x03 = 0xE803 = 59395}. Statt 1000 kommt
\textbf{59395} an. \textbf{Der falsche Flick} wäre, auf B die Bytes zu tauschen --- das repariert nur
dieses eine Feld und bricht beim nächsten. \textbf{Dauerhaft richtig:} Das \emph{Protokoll} legt eine
feste Byte-Reihenfolge fest (z.\,B.\ big-endian), und \emph{beide} Seiten serialisieren
\emph{explizit} mit Funktionen wie \texttt{put\_u16\_be}/\texttt{get\_u16\_be}, statt Strukturen roh
zu kopieren. Dann ist der Code unabhängig von Endianness, Alignment und \texttt{int}-Breite der
beteiligten Chips --- und funktioniert zwischen beliebigen Geräten. Rohes \texttt{memcpy} über den
Draht ist der eigentliche Fehler, auch wenn es zwischen zwei gleichen Geräten zufällig klappt
(Kapitel 89m).
\end{loesung}

\begin{aufgabe}[F.10.3 --- Warum die inaktive Bank?]
Erklären Sie, warum ein sicheres Fern-Update die neue Firmware \emph{nicht} direkt über die laufende
schreibt, sondern in eine zweite (inaktive) Bank --- und warum eine CRC allein nicht genügt, um
Manipulation auszuschließen (Kapitel 89o).
\end{aufgabe}

\begin{loesung}
\textbf{Zweite Bank:} Schriebe man die neue Firmware direkt über die einzige laufende, bliebe bei
einem Abbruch (Strom weg, Verbindung reißt) eine \emph{halbe} Firmware zurück --- das Gerät wäre tot
und unerreichbar (\emph{gebrickt}). Das A/B-Verfahren schreibt die neue Firmware in die \emph{inaktive}
Bank, \emph{während} die alte weiterläuft, prüft sie vollständig und schaltet \emph{erst ganz zuletzt}
atomar um. Jeder Abbruch davor lässt die alte Bank aktiv; das Gerät lebt und das Update wird
wiederholt. \textbf{CRC genügt nicht gegen Manipulation:} Eine CRC erkennt nur \emph{zufällige}
Übertragungsfehler. Ein Angreifer, der eigene Firmware einschleust, berechnet die passende CRC
einfach dazu --- das Gerät akzeptierte die Fälschung als ,,gültig``. Gegen \emph{Absicht} hilft nur
eine kryptographische \textbf{Signatur}: Der Hersteller signiert mit einem geheimen Schlüssel, das
Gerät prüft mit dem öffentlichen. Ein sicheres Update braucht \emph{beides} --- CRC gegen Zufall,
Signatur gegen Absicht --- und das A/B-Verfahren gegen den Abbruch (Kapitel 89o, 70, 71).
\end{loesung}

\begin{aufgabe}[F.10.4 --- Den Interpreter nicht abstürzen lassen]
Ihr serieller Kommando-Interpreter liest Zeilen in einen Puffer fester Größe. Nennen Sie die
\emph{eine} Codestelle, die verhindert, dass eine überlange Eingabezeile das Gerät zum Absturz
bringt, und erklären Sie, was ohne sie geschähe (Kapitel 89h).
\end{aufgabe}

\begin{loesung}
Die entscheidende Stelle ist die \textbf{Grenzprüfung beim Anhängen jedes Zeichens}:
\texttt{else if (len < sizeof(zeile) - 1) \{ zeile[len++] = c; \}}. Sie schreibt ein neues Zeichen
\emph{nur dann}, wenn im Puffer noch Platz ist (das reservierte letzte Byte bleibt für den
abschließenden \texttt{'\textbackslash 0'}). Überzählige Zeichen einer zu langen Zeile werden
\emph{verworfen}. \textbf{Ohne diese Prüfung} schriebe eine zu lange Eingabe über das Array-Ende
hinaus --- ein Pufferüberlauf, der benachbarte Variablen überschreibt, den Stack verfälscht oder das
Gerät zum Absturz bringt. Da ein Interpreter \emph{ausschließlich} Eingaben von außen verarbeitet
(und die können beliebig lang, leer oder bösartig sein), ist diese Grenzprüfung nicht optional,
sondern die Grundregel defensiver Firmware: nie ungeprüft in einen Puffer schreiben (Kapitel 43,
72, 89h).
\end{loesung}

\begin{aufgabe}[F.10.5 --- Tabelle, Rechnung oder CORDIC?]
Ein Chip ohne Fließkomma-Einheit soll für eine Tonsynthese fortlaufend Sinuswerte liefern und
zusätzlich selten einmal einen Winkel aus zwei Katheten berechnen (Arkustangens). Welche Technik je
Aufgabe, und warum (Kapitel 89i)?
\end{aufgabe}

\begin{loesung}
\textbf{Sinus für die Tonsynthese → Nachschlagetabelle.} Die Tonausgabe braucht bei jedem
Sample-Takt \emph{sofort} und in \emph{konstanter} Zeit einen Wert; eine Sinustabelle (etwa 256
Stützstellen pro Periode) im Flash liefert das mit einem einzigen Lesebefehl, ohne jede
Laufzeitberechnung --- ideal für den schnellen, gleichmäßigen Takt (Kapitel 89i). \textbf{Arkustangens
für den Winkel → CORDIC} (oder zur Not eine kleine Tabelle mit Interpolation). Der Arkustangens aus
zwei Katheten ist aufwendig und kommt nur \emph{selten} vor; CORDIC berechnet ihn allein mit
Schieben und Addieren --- ohne Multiplizierer, ohne Fließkomma und ohne große Tabelle ---, was auf dem
FPU-losen Chip genau passt. Eine volle Tabelle über alle Kathetenkombinationen wäre dagegen riesig.
\textbf{Die Lehre:} Häufig und zeitkritisch bei kleinem, festem Wertebereich → Tabelle; selten und
mit großem Eingaberaum bei knappem Flash → CORDIC. Erst Häufigkeit, Zeitbedarf und Wertebereich
abschätzen, dann die Technik wählen (Kapitel 89i, 53).
\end{loesung}

\begin{aufgabe}[F.10.6 --- Zufall richtig dosieren]
Zwei gleiche Funkknoten sollen nach einer Kollision je eine zufällige Wartezeit würfeln, um nicht
erneut gleichzeitig zu senden. Nach dem Einschalten kollidieren sie aber \emph{immer wieder}, obwohl
beide einen LFSR-Pseudozufallsgenerator nutzen. Was ist der Fehler, und wie behebt man ihn
(Kapitel 89j)?
\end{aufgabe}

\begin{loesung}
Der Fehler liegt im \textbf{Startwert} (\emph{seed}): Beide Knoten starten ihren LFSR mit
\emph{demselben festen} Wert. Ein Pseudozufallsgenerator ist deterministisch --- bei gleichem
Startwert erzeugt er dieselbe Folge. Also würfeln beide Knoten \emph{identische} ,,zufällige``
Wartezeiten und kollidieren weiter. \textbf{Behebung:} Jeden Knoten mit etwas \emph{Verschiedenem}
seeden --- seiner eindeutigen Seriennummer/ID, dem Stand eines frei laufenden Timers im Moment der
ersten Aktivität, oder etwas ADC-Rauschen (Kapitel 89j, 80). Dann erzeugen die LFSRs verschiedene
Folgen, die Wartezeiten unterscheiden sich, und die Kollision löst sich auf. \textbf{Wichtig:} Hier
genügt ein PRNG völlig --- es geht nur um \emph{Verschiedenheit}, nicht um Unvorhersehbarkeit gegen
einen Angreifer; echter Zufall wäre verschwendet. Der häufigste Zufalls-Fehler überhaupt ist nicht
ein schlechter Generator, sondern ein \emph{fehlender oder gleicher Startwert} (Kapitel 89j).
\end{loesung}

## F.11 Datenblatt, Werkzeuge und Speicher

\begin{aufgabe}[F.11.1 --- Die gefährliche Verwechslung im Datenblatt]
Ein Kollege liest im Datenblatt bei den \emph{Absolute Maximum Ratings} eine Versorgungsspannung
von 6{,}5\,V und schließt: ,,Dann können wir das Gerät bequem mit 6\,V betreiben.`` Warum ist das ein
gefährlicher Irrtum, und wo steht der richtige Wert (Kapitel 89l)?
\end{aufgabe}

\begin{loesung}
Die \textbf{Absolute Maximum Ratings} sind \emph{nicht} die erlaubten Betriebswerte, sondern das
\emph{Gegenteil}: die Werte, bei deren Überschreiten der Chip \emph{Schaden} nimmt --- die Klippe,
nicht der Weg. 6{,}5\,V ist also die Grenze, ab der die Zerstörung beginnt, nicht ein empfohlener
Betriebspunkt. Das Gerät dauerhaft mit 6\,V zu betreiben hieße, es ständig \emph{knapp unterhalb der
Zerstörungsgrenze} zu fahren --- jede Spannungsspitze, jede Toleranz, jede Temperaturdrift kann dann
über die Klippe schieben, und die Lebensdauer leidet ohnehin. Der \emph{richtige} Wert steht in den
\textbf{Recommended Operating Conditions}, einem eigenen Abschnitt der Electrical Characteristics:
Dort stünde etwa ,,2{,}0--5{,}5\,V``. Genau in diesem empfohlenen Bereich muss man bleiben, mit
Reserve zu den Absolute Maximum Ratings. \textbf{Die Lehre:} Zwei ähnlich klingende Tabellen mit
völlig gegensätzlicher Bedeutung --- ,,maximal, bevor es kaputtgeht`` gegen ,,empfohlen im Betrieb``.
Wer sie verwechselt, baut Geräte, die im Labor laufen und im Feld sterben (Kapitel 89l).
\end{loesung}

\begin{aufgabe}[F.11.2 --- Der Fehler, der sich versteckt]
Ein Fehler tritt im freien Lauf auf, verschwindet aber \emph{sobald} Sie den Hardware-Debugger
anhängen und im Einzelschritt gehen. Was ist die wahrscheinliche Art des Fehlers, warum verdeckt
ihn der Debugger, und wie suchen Sie ihn trotzdem (Kapitel 89la)?
\end{aufgabe}

\begin{loesung}
Ein Fehler, der im Einzelschritt \emph{verschwindet}, ist fast immer ein \textbf{Timing- oder
Nebenläufigkeitsproblem} --- eine Wettlaufsituation (\emph{race condition}), ein zu knappes
Protokoll-Timing, ein Interrupt, der zur Unzeit kommt. Der Debugger \textbf{verdeckt} ihn, weil das
Einzelschritt-Gehen die \emph{Zeitverhältnisse völlig verändert}: Zwischen zwei Schritten vergehen
Sekunden statt Mikrosekunden, Interrupts und Peripherie laufen relativ dazu ganz anders, und die
enge zeitliche Überschneidung, die den Fehler auslöst, tritt im Zeitlupen-Lauf nie auf.
(Zusätzlich leiht sich der Debug-Modus Ressourcen des Chips, Kapitel 89la --- auch das kann das
Verhalten minimal verschieben.) \textbf{Trotzdem suchen:} Nicht im Einzelschritt, sondern mit
Mitteln, die den Lauf \emph{nicht anhalten} --- einen Ausgangspin an der verdächtigen Stelle setzen
und am \emph{Oszilloskop/Logic-Analyzer} (Kapitel 89b) das reale Timing beobachten; oder Ereignisse
in einen Ringpuffer protokollieren und \emph{nach} dem Fehler auslesen (ein ,,Trace``). So sieht man
das Zusammenspiel in Echtzeit, ohne es durch das Anhalten zu zerstören. \textbf{Die Lehre:}
,,Verschwindet mit Debugger`` ist selbst schon die Diagnose --- es schreit \emph{Timing}. Werkzeuge,
die den Lauf anhalten, sind dann die falschen; man braucht welche, die \emph{zusehen, ohne zu
stören}.
\end{loesung}

\begin{aufgabe}[F.11.3 --- Der Absturz, den das Map-File nicht zeigt]
Das Map-File meldet 70\,\% RAM-Belegung --- reichlich Luft. Trotzdem stürzt das Gerät gelegentlich
ab, und zwar immer dann, wenn eine bestimmte, selten aufgerufene Funktion mit einem lokalen Puffer
\texttt{char zeile[256]} läuft. Was passiert, warum stand das nicht im Map-File, und wie behebt man
es (Kapitel 89lb, 72)?
\end{aufgabe}

\begin{loesung}
\textbf{Was passiert:} Ein \textbf{Stapelüberlauf}. Der lokale Puffer \texttt{char zeile[256]} liegt
\emph{auf dem Stack} und existiert nur, solange die Funktion läuft. Wird sie aufgerufen --- noch dazu
vielleicht aus einer schon tiefen Verschachtelung heraus ---, wächst der Stack schlagartig um 256
Byte. Reicht der verbliebene RAM-Rest dafür nicht, wächst der Stack in den Bereich der festen
Variablen und \emph{überschreibt} sie: Absturz. Dass es nur \emph{gelegentlich} passiert, passt ---
nur bei bestimmter Aufruftiefe reißt es. \textbf{Warum das Map-File es nicht zeigte:} Das Map-File
beziffert nur die \emph{festen} (globalen und \texttt{static}-)Daten --- hier die 70\,\%. Der
\emph{Stack} wächst und schrumpft zur \emph{Laufzeit} und steht \emph{nicht} im Map-File. Die ,,30\,\%
Luft`` sind in Wahrheit der gesamte Platz für den Stack \emph{plus} alle lokalen Puffer --- und 256
Byte sind davon ein großer Brocken. \textbf{Behebung:} den großen Puffer aus dem Stack holen ---
entweder \texttt{static char zeile[256]} (dann liegt er \emph{fest} im RAM, erscheint im Map-File,
wird dort \emph{sichtbar} und wächst nicht mehr spontan), oder ihn verkleinern/vermeiden. Faustregel
(Kapitel 89lb): Was groß ist, gehört ins sichtbare feste RAM, nicht in den unsichtbaren Stack.
\textbf{Die Lehre:} ,,Map-File zeigt Luft`` heißt nur ,,feste Daten passen`` --- der Stack ist der
unsichtbare zweite Mieter desselben RAM, und große lokale Puffer sind seine häufigste
Überlaufursache.
\end{loesung}

\begin{aufgabe}[F.11.4 --- Warum Modbus-Frames verschmelzen]
Ein Modbus-Slave verarbeitet empfangene Frames in einer Funktion, die manchmal mehrere
Millisekunden blockiert (sie schreibt dabei ins EEPROM). Danach häufen sich Fehler: Frames werden
nicht mehr erkannt oder falsch zusammengesetzt. Was ist der Zusammenhang mit der
3{,}5-Zeichen-Regel, und wie behebt man es (Kapitel 89n)?
\end{aufgabe}

\begin{loesung}
Modbus RTU hat \emph{kein} Start-/Endezeichen --- die Frame-Grenzen werden allein durch eine
\textbf{Stille von mindestens 3{,}5 Zeichenzeiten} markiert (Kapitel 89n). Der Empfänger muss also
\emph{fortlaufend} die ankommenden Bytes aufsammeln und bei jedem Byte seinen Timer neu starten;
läuft der Timer ab, gilt der Frame als komplett. \textbf{Der Fehler:} Blockiert die Verarbeitung
(EEPROM-Schreiben) mehrere Millisekunden, \emph{verpasst} der Slave in dieser Zeit ankommende Bytes
oder misst die Pausen falsch --- die 3{,}5-Zeichen-Erkennung reißt. Zwei Frames, zwischen denen die
Pause eigentlich lang genug war, erscheinen ihm als \emph{einer} (verschmolzen), oder Bytes des
nächsten Frames gehen verloren. Die blockierende Verarbeitung zerstört also das \emph{Timing}, von
dem die Frame-Abgrenzung lebt. \textbf{Behebung:} Den Empfang vom Verarbeiten \emph{entkoppeln}. Die
Bytes kommen per Interrupt in einen Ringpuffer (Kapitel 22, 52), und die 3{,}5-Zeichen-Erkennung
läuft unabhängig (Timer-gestützt) weiter --- unberührt davon, was der Hauptteil gerade tut. Die
langsame EEPROM-Verarbeitung findet \emph{nach} dem vollständigen Empfang statt und darf den
weiteren Empfang nicht blockieren (nichtblockierend schreiben oder den nächsten Frame derweil im
Puffer sammeln). \textbf{Die Lehre:} Protokolle, deren Rahmen am \emph{Timing} hängt (wie Modbus
RTU), vertragen keinen blockierenden Code im Empfangspfad --- Empfangen und Verarbeiten müssen
getrennt laufen (Kapitel 89n, 67).
\end{loesung}

\begin{aufgabe}[F.11.5 --- Das vergessene \texttt{const}]
Eine 2\,KB große Textbaustein-Tabelle liegt im Code als \texttt{char meldungen[2048] = \{\ldots\}}.
Auf einem Chip mit 2\,KB RAM meldet der Linker plötzlich, das RAM reiche nicht. Was ist der Fehler,
und warum behebt ein einziges Schlüsselwort ihn vollständig (Kapitel 89lb, 89i, 18)?
\end{aufgabe}

\begin{loesung}
Ohne \texttt{const} behandelt der Compiler \texttt{meldungen} als \emph{veränderliche} Variable ---
und veränderliche Daten müssen ins \textbf{RAM}. Eine 2\,KB-Tabelle belegt damit das \emph{gesamte}
RAM eines 2-KB-Chips, und für alles andere (Stack, übrige Variablen) bleibt nichts --- der Linker
meldet zu Recht Überlauf. Dabei \emph{ändert} sich die Tabelle nie; sie ist in Wahrheit eine
Konstante. \textbf{Die Behebung ist ein einziges Wort:} \texttt{const char meldungen[2048] =
\{\ldots\}}. Mit \texttt{const} (ggf.\ plus dem familienspezifischen Flash-Attribut) legt der
Compiler die Tabelle in den \textbf{Flash} neben dem Programm --- wo auf einem PIC meist reichlich
Platz ist --- und \emph{nicht} ins knappe RAM. Das RAM ist schlagartig wieder frei. \textbf{Warum das
vollständig reicht:} Der Fehler war nie ,,zu wenig Speicher``, sondern ,,richtige Daten im falschen
Speicher``. Eine Nachschlagetabelle, ein fester Text, eine Kennlinie --- alles Konstante gehört in den
Flash, nicht ins RAM (Kapitel 89i, 18). Das \texttt{const} ist hier kein Stildetail, sondern
entscheidet über die Speicherart. \textbf{Die Lehre:} Wenn das RAM überläuft, ist die erste Frage
nicht ,,wie spare ich?``, sondern ,,liegt hier etwas Konstantes versehentlich im RAM?`` --- das
Map-File (Kapitel 89lb) zeigt den Brocken, und oft genügt ein \texttt{const}, um ihn in den Flash zu
verschieben.
\end{loesung}

## F.12 Sprache, Portabilität und Takt

\begin{aufgabe}[F.12.1 --- Eingegebene Zahl härten]
Die schlanke \texttt{str\_to\_u16} aus Kapitel 89ha summiert Ziffern mit
\texttt{wert = wert*10 + ziffer}, ohne Überlaufprüfung. Ein Anwender tippt an der Konsole
,,70000``. Was geschieht, und wie prüfen Sie \emph{vor} der Multiplikation, ob der nächste Schritt
überläuft?
\end{aufgabe}

\begin{loesung}
\textbf{Was geschieht:} 70000 passt nicht in \texttt{uint16\_t} (max 65535). Die Schleife rechnet
stur weiter: Bei der letzten Ziffer läuft \texttt{wert} \emph{modulo} $2^{16}$ um und liefert
stillschweigend 70000 $-$ 65536 $=$ \textbf{4464} --- einen völlig falschen, aber ,,gültig``
aussehenden Wert. Da die Eingabe von außen kommt, ist das ein echtes Risiko (Kapitel 11, 89ha).
\textbf{Prüfung vor der Multiplikation:} Bevor man \texttt{wert = wert*10 + z} rechnet, testet man,
ob das Ergebnis noch in \texttt{uint16\_t} passt:
\begin{verbatim}
if (wert > (65535u - z) / 10u) { /* Überlauf! -> abbrechen/begrenzen */ }
else { wert = wert*10u + z; }
\end{verbatim}
Der Term \texttt{(65535 - z)/10} ist der größte Wert, den \texttt{wert} noch haben darf, damit
\texttt{wert*10 + z} gerade nicht überläuft. So prüft man den Überlauf, \emph{bevor} er passiert ---
nicht danach, denn danach ist die Information schon verloren. \textbf{Die Lehre:} Jede Umwandlung
von Eingaben braucht eine Grenzprüfung; die schlanke Lehrbuchversion ist erst mit dieser Härtung
feldtauglich (Kapitel 43).
\end{loesung}

\begin{aufgabe}[F.12.2 --- Die verschwundene Hälfte]
Dieser Code soll den Mittelwert zweier 8-Bit-Werte bilden: \texttt{uint8\_t m = (a + b) / 2;} mit
\texttt{a = 200}, \texttt{b = 100}. Er liefert das richtige Ergebnis. Nun ändert jemand es zu
\texttt{uint8\_t m = (a + b) >{}> 1;} --- auch richtig. Aber \texttt{uint8\_t s = a + b;} vorher
abzuspeichern und dann \texttt{s/2} zu rechnen, geht schief. Warum (Kapitel 11, Anhang L)?
\end{aufgabe}

\begin{loesung}
Der Schlüssel ist die \textbf{Integer-Promotion}: In \texttt{(a + b)} werden die \texttt{uint8\_t}
zuerst zu \texttt{int} heraufgestuft, die Addition passiert in \texttt{int} (mindestens 16 Bit), und
$200 + 100 = 300$ ist dort \emph{korrekt}. Teilt man dann durch 2 ($= 150$) und weist das Ergebnis
\texttt{uint8\_t m} zu, passt 150 --- alles gut. \textbf{Der Fehler} bei der Zwischenspeicherung:
\texttt{uint8\_t s = a + b;} rechnet zwar auch in \texttt{int} (300), aber die Zuweisung an das
\emph{schmale} \texttt{s} \textbf{verkürzt} 300 auf 8 Bit: $300 - 256 = 44$. Jetzt steht in \texttt{s}
schon der falsche Wert, und \texttt{s/2} liefert 22 statt 150. \textbf{Die Lehre:} Nicht die
Rechnung war falsch, sondern das \emph{Zwischenergebnis im zu schmalen Typ}. Promotion rettet den
Ausdruck nur, solange man das Ergebnis nicht vorzeitig in einen schmalen Typ zwängt. Abhilfe: den
Summentyp breit genug wählen (\texttt{uint16\_t s = a + b;}). Genau diese stille Verkürzung ist einer
der häufigsten C-Fallstricke (Anhang L, Kapitel 11).
\end{loesung}

\begin{aufgabe}[F.12.3 --- Was an diesem Code ist portabel?]
Gegeben ein Ausschnitt: \texttt{HAL\_PIN\_TOGGLE(B, 0);} in einer Schleife, daneben
\texttt{LATBbits.LATB0 = \textasciitilde LATBbits.LATB0;} als ,,Alternative``. Welche der beiden Zeilen
läuft unverändert vom PIC16 bis zum PIC32, welche nicht, und was folgt daraus für den Stil des
ganzen Projekts (Kapitel 34, 90)?
\end{aufgabe}

\begin{loesung}
\textbf{Portabel ist \texttt{HAL\_PIN\_TOGGLE(B, 0)}.} Das Makro gehört zur HAL; darunter löst es
sich je nach gewählter Familie in die jeweils richtigen Register auf (Kapitel 34, 90). Derselbe
Quelltext baut und läuft damit auf PIC16, PIC18, PIC24/dsPIC und PIC32 --- ohne Änderung.
\textbf{Nicht portabel ist \texttt{LATBbits.LATB0 = \textasciitilde LATBbits.LATB0}.} Diese Zeile
greift \emph{direkt} auf ein familienspezifisches Register (\texttt{LATB}) in einer bestimmten
Schreibweise zu. Ein anderer Chip hat den Port womöglich anders benannt, anders adressiert oder die
Bitfeld-Struktur heißt anders --- der Code bricht beim Familienwechsel. \textbf{Was daraus folgt:}
Ein Projekt, das portabel bleiben soll, geht \emph{konsequent} über die HAL und fasst Register
\emph{nie direkt} an (Kapitel 34). Jeder direkte Registerzugriff ist eine ,,Verankerung`` an eine
Familie --- manchmal unvermeidlich für eine Sonderfunktion, aber dann bewusst, dokumentiert und an
einer Stelle gekapselt, nicht verstreut im ganzen Code. So bleibt der Prozessorwechsel (Kapitel 49)
eine Sache von Minuten statt Wochen. \textbf{Die Lehre:} Portabilität ist kein Zufall, sondern eine
Stildisziplin --- alles über die Abstraktionsschicht, direkte Register nur bewusst und gekapselt.
\end{loesung}

\begin{aufgabe}[F.12.4 --- Alle Zeiten sind viermal zu lang]
Ein frisch programmiertes Gerät läuft, aber alles ist \emph{viermal} zu langsam: Eine
\texttt{hal\_delay\_ms(250)} dauert gefühlt eine Sekunde, die UART gibt Müll. \texttt{F\_CPU} im Code
und die Timer-Rechnungen stimmen nachweislich. Wo liegt der Fehler fast sicher (Kapitel 20, 69,
Anhang B)?
\end{aufgabe}

\begin{loesung}
Der Fehler liegt fast sicher im \textbf{Oszillator-Config-Bit}: Der Chip läuft mit einem
\emph{anderen Takt}, als \texttt{F\_CPU} im Code annimmt --- und zwar hier offenbar mit einem Viertel
davon. Typische Ursachen: Die PLL, die \texttt{F\_CPU} voraussetzt, ist in den Fuses \emph{nicht}
eingeschaltet; oder es ist eine Oszillator-Option mit zusätzlichem Vorteiler gewählt; oder der
interne Oszillator läuft auf einer anderen Stufe. Da \emph{jede} Zeit im Programm aus
\texttt{F\_CPU} abgeleitet wird, sind bei einem Vierteltakt \emph{alle} Verzögerungen viermal zu
lang und die reale Baudrate ein Viertel der eingestellten (daher der UART-Müll, Kapitel 56).
\textbf{Dass \texttt{F\_CPU} und die Rechnungen ,,stimmen``, ist gerade die Falle:} Der Code rechnet
korrekt mit dem \emph{angenommenen} Takt --- nur der \emph{echte} Takt ist ein anderer, und den legen
die \emph{Fuses} fest, nicht der Code (Anhang B). \textbf{Behebung:} Oszillator-/PLL-Config-Bits
gegen das Datenblatt prüfen und so setzen, dass der reale Takt dem \texttt{F\_CPU}-Wert entspricht;
zur Kontrolle den Takt an einem Pin ausgeben und messen (Kapitel 20, 46, 89b). \textbf{Die Lehre:}
,,Alle Zeiten um denselben Faktor daneben`` schreit \emph{Takt} --- und der Takt wohnt in den Fuses,
unter dem Programm.
\end{loesung}

## F.13 Rechnen, Bits und Dimensionieren

\begin{aufgabe}[F.13.1 --- Ein gefiltertes PWM dimensionieren]
Ein PWM-Signal mit 1\,kHz soll über ein RC-Tiefpassfilter zu einer möglichst ruhigen Gleichspannung
geglättet werden (Kapitel 25, Anhang H). Sie haben einen 10-k$\Omega$-Widerstand. Welche
Kondensatorgröße ist sinnvoll, und welchen Kompromiss gehen Sie dabei ein?
\end{aufgabe}

\begin{loesung}
Die PWM-Periode ist $T = 1/1000\,\mathrm{Hz} = 1\,\mathrm{ms}$. Für eine ruhige Spannung muss die
Zeitkonstante $\tau = RC$ \emph{deutlich größer} als diese Periode sein, damit der Kondensator die
Schaltflanken ,,wegmittelt`` und nur wenig Restwelligkeit bleibt --- eine Faustregel ist
$\tau \approx 10 \cdot T$ oder mehr, hier also $\tau \approx 10\,\mathrm{ms}$. Mit
$R = 10\,\mathrm{k}\Omega$ folgt $C = \tau / R = 0{,}01\,\mathrm{s} / 10^4\,\Omega = 1\,\mu\mathrm{F}$.
Die Grenzfrequenz läge dann bei $f_\mathrm{g} = 1/(2\pi RC) \approx 16\,\mathrm{Hz}$ --- weit unter
der 1-kHz-PWM, die dadurch stark gedämpft wird (gut). \textbf{Der Kompromiss:} Ein \emph{größeres}
$C$ (bzw.\ $\tau$) glättet besser, macht das Signal aber \emph{träger} --- ändert man das
Tastverhältnis, folgt die Ausgangsspannung erst nach mehreren $\tau$ (hier $\sim$50\,ms bei
$5\tau$). Ein \emph{kleineres} $C$ reagiert schneller, lässt aber mehr Welligkeit durch. Man wählt
$\tau$ so groß wie nötig für die geforderte Ruhe und so klein wie möglich für die geforderte
Reaktionsgeschwindigkeit (Kapitel 25, 81). \textbf{Die Lehre:} ,,Glättung`` und
,,Schnelligkeit`` sind Gegenspieler; die Zeitkonstante ist die eine Stellschraube dazwischen.
\end{loesung}

\begin{aufgabe}[F.13.2 --- Warum der Ringpuffer eine Zweierpotenz-Größe mag]
Ein Ringpuffer (Kapitel 52) führt seinen Schreibindex mit \texttt{index = (index + 1) \% N} im Kreis.
Warum ist es klug, \texttt{N} als Zweierpotenz zu wählen, und wie ersetzt man das \texttt{\%} dann
durch eine schnellere Bitoperation (Anhang G)?
\end{aufgabe}

\begin{loesung}
Die Modulo-Operation \texttt{\%} ist auf kleinen PICs \emph{teuer} --- sie bedeutet eine Division,
und die haben viele 8-Bit-Kerne nicht in Hardware (Kapitel 65). Ist \texttt{N} aber eine
\textbf{Zweierpotenz} (8, 16, 32, 64, \ldots), lässt sich \texttt{index \% N} durch ein billiges
\textbf{Und mit einer Maske} ersetzen: \texttt{index = (index + 1) \& (N - 1)}. Das funktioniert, weil
\texttt{N - 1} bei einer Zweierpotenz genau die unteren Bits als Einsen hat (etwa $N=16 \Rightarrow
N-1 = 15 = \texttt{0b1111}$); das Und schneidet den Index auf diesen Bereich zurück und lässt ihn
sauber von $N-1$ auf 0 überlaufen --- dasselbe Ergebnis wie das Modulo, aber in \emph{einem} Takt
statt einer Division (Anhang G). \textbf{Die Lehre:} Die Wahl der Puffergröße ist kein Zufall --- eine
Zweierpotenz verwandelt die teure Kreis-Arithmetik in eine einzige, schnelle Und-Operation. Darum
haben Ringpuffer in guter Firmware fast immer eine Größe wie 16, 32 oder 64.
\end{loesung}

\begin{aufgabe}[F.13.3 --- Gesetzte Bits zählen]
Sie wollen wissen, wie viele Bits in einem \texttt{uint16\_t} gesetzt sind (etwa um gesetzte Flags zu
zählen). Erklären Sie, warum die Schleife \texttt{for (m = wert; m; m \&= (m-1)) anzahl++;} genau so
oft läuft, wie Bits gesetzt sind --- und was \texttt{m \& (m-1)} in jedem Durchlauf bewirkt (Anhang G).
\end{aufgabe}

\begin{loesung}
Der Kern ist der Ausdruck \texttt{m \& (m - 1)}: Das Subtrahieren von 1 von \texttt{m} kippt das
\emph{unterste gesetzte Bit} auf 0 und alle Nullen darunter auf 1. Das \emph{Und} mit dem
ursprünglichen \texttt{m} löscht damit genau dieses unterste 1-Bit und lässt alle höheren
unangetastet. Jeder Schleifendurchlauf entfernt also \emph{ein} gesetztes Bit und zählt einmal.
\texttt{m} wird mit jedem Schritt um ein 1-Bit ärmer, bis es null ist --- dann endet die Schleife
(die Bedingung \texttt{m} ist dann falsch). Folglich läuft sie \textbf{exakt so oft, wie Bits gesetzt
waren}, nicht etwa 16-mal. \textbf{Der Vorteil:} Bei nur wenigen gesetzten Bits ist das viel
schneller als ein stures Durchprüfen aller 16 Positionen --- ein Byte mit nur zwei gesetzten Bits
kostet nur zwei Durchläufe. \textbf{Die Lehre:} \texttt{m \& (m-1)} ,,löscht das unterste 1-Bit`` ist
einer der mächtigsten Bit-Tricks überhaupt; aus ihm folgen das Bitzählen \emph{und} der Zweierpotenz-
Test (ein Bit gesetzt $\Rightarrow$ danach null, Anhang G). Ein Kommentar daneben ist Pflicht, denn
von selbst liest sich der Trick nicht.
\end{loesung}

## F.14 Festkomma, Watchdog und Messbereich

\begin{aufgabe}[F.14.1 --- Von Fließkomma zu Festkomma]
Ein Chip ohne FPU soll einen ADC-Rohwert (0\dots1023) in eine Temperatur umrechnen:
\texttt{float t = roh * 0.0488f - 20.0f;} (Steigung 0{,}0488\,°C/Digit, Nullpunkt bei $-20$\,°C).
Rechnen Sie das in reine Ganzzahl-Arithmetik um, sodass das Ergebnis in \emph{Zehntelgrad} vorliegt
(Kapitel 53).
\end{aufgabe}

\begin{loesung}
\texttt{float} ist auf einem FPU-losen Chip teuer (Software-Emulation, viel Code, viele Takte,
Kapitel 53). Man rechnet in \emph{Zehntelgrad} als \texttt{int16\_t} und vermeidet Fließkomma ganz.
Der Faktor $0{,}0488\,°\mathrm{C} = 0{,}488$ Zehntelgrad pro Digit --- als Bruch $488/1000$. Also:
\begin{verbatim}
int16_t t_zehntel = (int16_t)((int32_t)roh * 488 / 1000) - 200;
\end{verbatim}
Erst \emph{multiplizieren} (\texttt{roh * 488}, mit \texttt{int32\_t}-Zwischentyp gegen Überlauf ---
$1023 \cdot 488 \approx 499\,000$ passt nicht in 16 Bit!), \emph{dann} durch 1000 teilen; so bleibt
die Genauigkeit erhalten. Das Ergebnis ist in Zehntelgrad: $-200$ steht für $-20{,}0$\,°C, $235$ für
$+23{,}5$\,°C. Zur Ausgabe trennt man Vorkomma (\texttt{t\_zehntel/10}) und Nachkomma
(\texttt{t\_zehntel\%10}) und setzt ein Komma dazwischen (Kapitel 89ha). \textbf{Zwei Lehren:}
\textbf{(1)} Erst multiplizieren, dann dividieren --- umgekehrt verliert die Ganzzahl-Division sofort
alle Nachkommastellen. \textbf{(2)} Den Zwischentyp breit genug wählen (\texttt{int32\_t}), sonst
überläuft das Produkt (Kapitel 11, 53). So rechnet der kleine Chip ohne eine einzige
Fließkomma-Operation --- schneller, kleiner und vorhersehbar.
\end{loesung}

\begin{aufgabe}[F.14.2 --- Den Watchdog richtig füttern]
Ein Watchdog (Kapitel 28) soll das Gerät retten, wenn sich das Programm aufhängt. Ein Kollege ruft
\texttt{CLRWDT()} sicherheitshalber in einem Timer-Interrupt auf, der alle 10\,ms feuert. Warum
untergräbt das den Schutz, und wo gehört das Füttern stattdessen hin?
\end{aufgabe}

\begin{loesung}
Der Watchdog prüft, ob das \emph{Hauptprogramm} noch gesund läuft --- er wird zurückgestellt
(,,gefüttert``), solange der normale Ablauf regelmäßig an der Fütterstelle vorbeikommt. Sitzt das
Füttern in einem \textbf{Timer-Interrupt}, läuft es \emph{unabhängig} vom Hauptprogramm weiter:
Selbst wenn sich die Hauptschleife rettungslos aufgehängt hat (Endlosschleife, verklemmt an einem
Flag), feuert der Timer-Interrupt stur weiter und füttert den Watchdog --- der dann \emph{nie}
auslöst. Der Schutz ist damit \emph{wirkungslos}, das Gerät bleibt hängen, ohne dass der Watchdog
eingreift. \textbf{Wohin das Füttern gehört:} an \emph{genau eine} Stelle im \textbf{Hauptablauf} ---
typisch einmal pro Durchlauf der Hauptschleife, \emph{nachdem} die wichtigen Aufgaben erledigt
wurden. So bezeugt das Füttern: ,,die Hauptschleife ist einmal sauber herumgekommen``. Hängt sie,
bleibt das Füttern aus, der Watchdog läuft ab und setzt den Chip zurück --- genau wie gewollt
(Kapitel 28, 43). \textbf{Die Lehre:} Der Watchdog darf nur von dem gefüttert werden, dessen
Gesundheit er überwachen soll. Ihn aus einem unabhängigen Interrupt zu füttern ist, als unterschriebe
der Nachtwächter die Anwesenheitsliste für den schlafenden Kollegen.
\end{loesung}

\begin{aufgabe}[F.14.3 --- Einen Messbereich an den ADC anpassen]
Ein ADC misst 0\dots3{,}3\,V, Sie wollen aber eine Batteriespannung von 0\dots12\,V messen. Welche
Schaltung brauchen Sie, wie dimensionieren Sie sie, und was muss die Firmware anschließend tun
(Kapitel 81, Anhang H)?
\end{aufgabe}

\begin{loesung}
\textbf{Schaltung: ein Spannungsteiler} aus zwei Widerständen, der die 12\,V auf höchstens 3{,}3\,V
herunterteilt, bevor sie an den ADC-Pin gehen (Kapitel 81). Das Teilerverhältnis muss mindestens
$3{,}3/12 \approx 0{,}275$ sein; mit etwas Reserve wählt man z.\,B.\ ein Verhältnis von $1/4$ (teilt
12\,V auf 3\,V). Nach $U_\mathrm{aus} = U_\mathrm{ein} \cdot R_2/(R_1+R_2) = 1/4$ passt etwa
$R_1 = 30\,\mathrm{k}\Omega$ (oben) und $R_2 = 10\,\mathrm{k}\Omega$ (unten): $10/(30+10) = 1/4$. Bei
voller Batterie (12\,V) liegen dann 3\,V am ADC --- sicher unter 3{,}3\,V. (Die Widerstände nicht zu
klein wählen, sonst fließt unnötig Strom; nicht zu groß, sonst wird die Quelle zu hochohmig für den
ADC, Kapitel 80, 81.) \textbf{Was die Firmware tut:} Sie misst die \emph{geteilte} Spannung und muss
den Teiler \emph{herausrechnen}: Die echte Batteriespannung ist das Vierfache der am Pin gemessenen.
Also $U_\mathrm{batt} = U_\mathrm{gemessen} \cdot 4$, bzw.\ direkt aus dem Rohwert
$U_\mathrm{batt} = \mathrm{roh} \cdot (U_\mathrm{ref}/2^n) \cdot 4$. Am besten in Festkomma (F.14.1).
\textbf{Die Lehre:} Liegt ein Messsignal über dem ADC-Bereich, bringt ein Spannungsteiler es hinein
--- und die Firmware macht die Teilung durch eine Multiplikation wieder rückgängig. Hardware und
Firmware arbeiten hier Hand in Hand; der Teilerfaktor muss in beiden übereinstimmen.
\end{loesung}

## F.15 Interrupts und Zeitverhalten

\begin{aufgabe}[F.15.1 --- Warum die ISR kurz sein muss]
In einem Gerät läuft eine Interrupt-Serviceroutine (ISR), die bei jedem UART-Byte feuert. Jemand
baut dort hinein eine \texttt{hal\_delay\_ms(5)} und eine Berechnung, die zusammen 6\,ms dauert. Bei
hoher Datenrate gehen plötzlich empfangene Bytes verloren. Erklären Sie den Zusammenhang und die
Regel, die hier verletzt wurde (Kapitel 22).
\end{aufgabe}

\begin{loesung}
Eine ISR unterbricht das Hauptprogramm und läuft \emph{bevorzugt} --- und während sie läuft, sind
weitere Interrupts (desselben oder niedrigeren Rangs) oft blockiert oder zumindest verzögert. Dauert
die ISR 6\,ms, kann in dieser Zeit das \emph{nächste} UART-Byte eintreffen, aber nicht bearbeitet
werden; trifft dann ein übernächstes ein, bevor das vorige abgeholt wurde, geht eines verloren (ein
\emph{Overrun}). Bei 9600\,Baud kommt rund alle 1\,ms ein Byte --- in 6\,ms ISR-Laufzeit sind also
mehrere Bytes aufgelaufen und verloren. \textbf{Die verletzte Regel:} \emph{Eine ISR muss so kurz
wie möglich sein} (Kapitel 22). Niemals blockierend warten (\texttt{delay}) und keine langen
Berechnungen in der ISR --- sie soll nur das Nötigste tun: das Byte abholen und in einen Ringpuffer
legen (Kapitel 52), das Flag setzen, fertig. Die eigentliche Verarbeitung (Berechnung, Reaktion)
gehört ins \emph{Hauptprogramm}, das den Ringpuffer in Ruhe leert. \textbf{Die Lehre:} Die ISR ist
ein Blitzbesuch, kein Aufenthalt. Alles, was dauert, verlagert man hinter die ISR --- sonst erstickt
die ISR genau die Ereignisse, die sie bedienen soll.
\end{loesung}

\begin{aufgabe}[F.15.2 --- Die Entprellzeit aus der Messung wählen]
Sie messen am Oszilloskop (Kapitel 89b), dass ein Taster beim Drücken bis zu 4\,ms lang prellt, beim
Loslassen bis zu 7\,ms. Welche Entprellzeit wählen Sie, warum nicht knapper und warum nicht viel
großzügiger (Kapitel 35)?
\end{aufgabe}

\begin{loesung}
Die Entprellzeit muss \emph{länger} sein als das längste gemessene Prellen --- hier 7\,ms (das
Loslassen). Zu knapp (etwa 5\,ms) gewählt, würde das 7-ms-Prellen beim Loslassen noch als mehrere
Ereignisse durchrutschen --- genau der Fehler, den man beseitigen will. Mit etwas Reserve wählt man
also rund \textbf{10\,ms} (manche nehmen 15--20\,ms). \textbf{Warum nicht knapper:} Dann filtert die
Entprellung das reale Prellen nicht zuverlässig weg; ein einzelner Druck erzeugt sporadisch
Mehrfach-Ereignisse. \textbf{Warum nicht viel großzügiger} (etwa 100\,ms): Dann wird die Bedienung
\emph{träge} --- schnelle, bewusste Doppeldrücke oder kurzes Tippen gehen verloren, und der Nutzer
empfindet das Gerät als schwerfällig; bei 100\,ms Entprellzeit sind höchstens rund 10 Tastendrücke
pro Sekunde erkennbar. \textbf{Die Lehre:} Die Entprellzeit liegt im Fenster zwischen ,,länger als
das reale Prellen`` (untere Grenze, aus der Messung) und ,,kürzer als die schnellste gewollte
Bedienung`` (obere Grenze, aus der Ergonomie). Man \emph{misst} das Prellen des konkreten Tasters
(Kapitel 35, 89b) und wählt mit etwas Reserve darüber --- raten führt zu einem Gerät, das entweder
prellt oder sich zäh anfühlt. Genau solche Begründungen (,,7\,ms gemessen am 12.\,März``) gehören als
Kommentar an die Konstante (Kapitel 88).
\end{loesung}

\begin{aufgabe}[F.15.3 --- Der halb gelesene Zähler]
Eine ISR zählt in einer \texttt{volatile uint16\_t ticks} die Millisekunden hoch. Das Hauptprogramm
liest \texttt{uint16\_t jetzt = ticks;} und rechnet damit. Gelegentlich springt \texttt{jetzt} um
Hunderte Werte daneben, obwohl \texttt{ticks} als \texttt{volatile} deklariert ist. Was passiert auf
einem 8-Bit-Chip, und wie behebt man es (Kapitel 22)?
\end{aufgabe}

\begin{loesung}
Auf einem 8-Bit-Chip wird eine 16-Bit-Variable in \emph{zwei} Zugriffen gelesen (erst das eine Byte,
dann das andere). Zwischen diesen beiden Lesebefehlen kann die ISR feuern und \texttt{ticks}
verändern --- das Hauptprogramm liest dann das \emph{untere} Byte aus dem alten Wert und das
\emph{obere} aus dem neuen (oder umgekehrt). Kippt \texttt{ticks} gerade von \texttt{0x00FF} auf
\texttt{0x0100}, liest man womöglich \texttt{0x01FF} oder \texttt{0x0000} --- ein Sprung um Hunderte.
Das ist ein \textbf{nicht-atomarer Zugriff} (Kapitel 22). \textbf{\texttt{volatile} hilft hier
nicht:} Es erzwingt nur, dass \emph{frisch} aus dem Speicher gelesen wird, nicht dass die zwei Bytes
\emph{zusammen} (ununterbrochen) gelesen werden. \textbf{Behebung:} den Lesevorgang \emph{atomar}
machen, indem man die Interrupts für die kurze Dauer sperrt:
\begin{verbatim}
hal_interrupt_global_disable();
uint16_t jetzt = ticks;        /* beide Bytes ohne Unterbrechung */
hal_interrupt_global_enable();
\end{verbatim}
(Alternativ ein Schnappschuss-Muster: zweimal lesen, bis zwei gleiche Werte kommen.) \textbf{Die
Lehre:} \texttt{volatile} und Atomarität sind \emph{zwei verschiedene} Dinge --- das eine sorgt für
Frische, das andere für Unteilbarkeit. Jeder Mehrbyte-Wert, den eine ISR ändert, braucht beim Lesen
im Hauptprogramm \emph{beides} (Kapitel 22, Anhang L).
\end{loesung}

\begin{aufgabe}[F.15.4 --- Welche Aufgabe bekommt den höheren Rang?]
Ein Gerät hat zwei Interruptquellen: einen UART-Empfang (verliert Bytes, wenn er zu spät bedient
wird) und einen 1-Sekunden-Takt für eine Uhr (unkritisch, ob er ein paar Mikrosekunden später
kommt). Welcher bekommt die höhere Priorität, und warum ist die Antwort nicht ,,der wichtigere``
(Kapitel 22)?
\end{aufgabe}

\begin{loesung}
Den höheren Rang bekommt der \textbf{UART-Empfang} --- nicht, weil eine Uhr ,,unwichtiger`` wäre,
sondern weil er die \emph{härtere Zeitvorgabe} hat. Ein UART-Byte muss abgeholt werden, \emph{bevor}
das nächste eintrifft (bei 9600\,Baud rund alle 1\,ms), sonst geht es unwiederbringlich verloren
(ein Overrun). Der Sekundentakt dagegen ist \emph{tolerant}: Kommt seine ISR ein paar Mikrosekunden
oder sogar eine Millisekunde später dran, weil der UART gerade bedient wird, merkt es niemand --- die
Uhr geht trotzdem richtig, solange der Takt im Mittel stimmt. \textbf{Warum nicht ,,der wichtigere``:}
Priorität ordnet man nach \emph{Dringlichkeit} (Frist), nicht nach \emph{Bedeutung}. Die Uhr mag für
die Anwendung sehr wichtig sein --- aber sie \emph{verträgt Verzögerung}, und genau das zählt bei der
Priorität. Gäbe man der tolerant-aber-wichtigen Uhr den Vorrang, könnte ihre (womöglich längere)
ISR den fristgebundenen UART blockieren und Bytes kosten. \textbf{Die Lehre:} Interrupt-Priorität
richtet sich nach der \emph{Enge der Zeitvorgabe}, nicht nach dem gefühlten Rang der Aufgabe --- das
Dringende vor das Wichtige, wenn das Wichtige warten kann (Kapitel 22, 79). Und jede ISR bleibt kurz
(F.15.1), damit auch die niederpriore nicht unnötig lange warten muss.
\end{loesung}

Mit diesen Übungen haben Sie das ganze Spektrum des Buches noch einmal mit den eigenen
Händen durchmessen --- von der Bitmaske über Schnittstellen, Werkzeuge und Produkt bis zu
Protokollen, Diagnose, sicheren Updates und den Fallstricken der Sprache selbst. Wer sie alle gelöst
hat, liest nicht mehr nur über Firmware; er schreibt sie. Und genau das war von der ersten LED in
der Nacht an das Ziel.

Die folgenden Anhänge sind zum Nachschlagen gedacht --- nicht zum Durchlesen, sondern zum
Danebenlegen, während Sie arbeiten: ein Rechenkompendium zu Zahlensystemen und Bitoperationen, eine
Formelsammlung für den Alltag, eine Assembler-Kurzreferenz, ein Spickzettel der Busse und ein
Katalog der häufigsten Firmware-Fehler mit ihren Symptomen.
