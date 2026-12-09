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

Mit diesen Übungen haben Sie das ganze Spektrum des Buches noch einmal mit den eigenen
Händen durchmessen --- von der Bitmaske bis zur sicherheitskritischen Härtung. Wer sie alle
gelöst hat, liest nicht mehr nur über Firmware; er schreibt sie. Und genau das war von der
ersten LED in der Nacht an das Ziel.
