# 64 Wie der Compiler C in Assembler übersetzt

\epigraph{„Der Compiler ist kein Zauberer. Er ist ein sehr gewissenhafter Übersetzer --- und man kann ihm über die Schulter sehen.“}{--- Mammut}

Im letzten Kapitel haben wir die nackten Maschinenbefehle kennengelernt. Jetzt schlagen
wir die Brücke, die den ganzen Komfort dieses Buches erst möglich macht: Wie wird aus
einer C-Zeile eine Folge von Maschinenbefehlen? Wir sehen dem Compiler sehr genau über die
Schulter --- Konstrukt für Konstrukt --- und übersetzen jedes von Hand mit, wie er es tut.
Danach lesen Sie ein Assembler-Listing nicht mehr als Geheimschrift, sondern als die
wörtliche Übersetzung Ihres eigenen Codes.

## Das Listing: der Compiler zeigt seine Arbeit

Jeder PIC-Compiler kann sein Ergebnis als *Assembler-Listing* ausgeben --- Ihr C neben dem
erzeugten Assembler. Mit XC8 etwa über einen Schalter, bei SDCC entsteht eine `.asm`-Datei.
Das Listing ist das wichtigste Werkzeug dieses Kapitels: Es ist die Wahrheit darüber, was
die Maschine wirklich tut. Wann immer Sie unsicher sind, ob eine C-Formulierung effizient
ist --- sehen Sie nach.

\begin{hinweis}[Die goldene Gewohnheit]
Schauen Sie sich einmal das Listing \emph{einer} Ihrer Funktionen an. Nicht um zu
optimieren, sondern um zu \emph{sehen}. Fast jeder, der das zum ersten Mal tut, erlebt
dieselbe doppelte Überraschung: wie \emph{wenige} Befehle aus einer vertrauten Zeile
werden --- und wie \emph{geschickt} der Compiler manches löst, auf das man selbst nie
gekommen wäre. Diese eine Gewohnheit macht aus einem C-Programmierer einen
Firmware-Ingenieur.
\end{hinweis}

## Zuweisung und Konstante

Beginnen wir ganz einfach. Die C-Zeile `PORTB = 0x55;` muss die Konstante `0x55` in das
Register `PORTB` schreiben. Der Mid-Range-PIC kann aber keine Konstante *direkt* in eine
File-Zelle schreiben --- sie muss den Umweg über W nehmen (Kapitel 63):

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm]
  \node[align=left, font=\ttfamily\small] (c) {PORTB = 0x55;};
  \node[pickyGray, right=14mm of c] (arr) {$\longrightarrow$};
  \node[align=left, font=\ttfamily\small, right=14mm of arr] (a)
    {movlw 0x55\\movwf PORTB};
  \node[pickyGray, font=\scriptsize, below=1mm of c] {eine C-Zeile};
  \node[pickyGray, font=\scriptsize, below=1mm of a] {zwei Maschinenbefehle};
\end{tikzpicture}
\caption{Eine Zuweisung zerfällt in ,,Konstante nach W`` und ,,W nach Register`` --- der Eimer W liegt dazwischen.}
\end{figure}

Schon hier sieht man das Prinzip: C verbirgt den Eimer W, der Compiler fügt ihn ein. Eine
*Zuweisung von null* kann der Compiler sogar in einen einzigen Befehl fassen (`clrf
PORTB`), weil es dafür einen Spezialbefehl gibt --- ein erstes Beispiel dafür, dass der
Compiler die passendste Befehlsfolge wählt, nicht die naheliegendste.

## Arithmetik: `a = b + c`

Eine Addition zweier Variablen folgt dem Eimer-Muster: ein Operand nach W holen, den
anderen dazuaddieren, das Ergebnis wegräumen. Angenommen `a`, `b`, `c` liegen in
File-Zellen:

```asm
; a = b + c;
        movf    b, w        ; W = b   (b in den Eimer)
        addwf   c, w        ; W = W + c = b + c
        movwf   a           ; a = W
```

Drei Befehle. Beachten Sie das `,w` bei `addwf c,w`: Das Zielbit (Kapitel 63) lenkt das
Ergebnis nach W statt in `c` --- so bleibt `c` unverändert. Hätte der Compiler `addwf c,f`
erzeugt, wäre `c` überschrieben worden. An solchen Feinheiten erkennt man, wie genau der
Compiler mitdenkt.

\begin{hinweis}[Warum 16-Bit-Rechnen auf dem PIC16 teuer ist]
Was geschieht bei \texttt{uint16\_t} auf einem 8-Bit-PIC? Der Eimer W ist nur 8 Bit breit
--- also muss der Compiler jede 16-Bit-Operation in \emph{zwei} 8-Bit-Schritte zerlegen:
erst die unteren acht Bit addieren, dann die oberen \emph{mit Übertrag}. Aus einer
Addition werden so vier, fünf Befehle statt drei. Genau das meinte Kapitel 11, als es riet,
die schmalste ausreichende Breite zu wählen: Jedes überflüssige Byte Breite kostet auf den
Kleinen echte Befehle in \emph{jeder} Rechnung.
\end{hinweis}

## Die Verzweigung: `if`

Ein `if` gibt es in Maschinensprache nicht direkt --- es wird aus *Bit testen* und
*überspringen* gebaut (Kapitel 63). Die C-Zeile `if (PORTA & 1) PORTB = 0xFF;` übersetzt
der Compiler sinngemäß:

```asm
; if (PORTA & 1) ...
        btfss   PORTA, 0    ; teste Bit 0; überspringe nächsten Befehl, wenn gesetzt
        goto    ENDE_IF     ; (Bit war 0) -> Rumpf überspringen
        movlw   0xFF        ; Rumpf:
        movwf   PORTB       ;   PORTB = 0xFF
ENDE_IF:
```

Die Logik ist auf den Kopf gestellt: Der Compiler testet *auf das Gegenteil* der Bedingung
und springt dann über den Rumpf hinweg. Das ist das übliche Muster --- ,,prüfe, ob der Fall
*nicht* eintritt, und überspringe dann``. Daran sieht man, warum eine einfache Bitabfrage
(`if (PORTA & 1)`) besonders günstig ist: Sie trifft genau den `btfss`-Befehl. Eine
Abfrage wie `if (x > 10)` ist teurer, weil erst ein Vergleich (eine Subtraktion) die Flags
setzen muss.

## Die Schleife: `for`

Eine Zählschleife verbindet Zuweisung, Vergleich und Rücksprung. Betrachten wir eine
Abwärtsschleife, die der Compiler besonders gern erzeugt, weil sie auf null prüfen kann:

```asm
; for (i = 10; i != 0; i--) { ... }
        movlw   10
        movwf   i           ; i = 10
SCHLEIFE:
        ; ... Rumpf ...
        decfsz  i, f        ; i--; überspringe goto, wenn i jetzt 0
        goto    SCHLEIFE
```

Der Befehl `decfsz` (*decrement, skip if zero*) vereint Herunterzählen *und* den Test auf
null in *einem* Befehl --- genau darum ist eine *Abwärts*-Zählschleife auf dem PIC oft
günstiger als eine aufwärts zählende, die einen eigenen Vergleich bräuchte. Ein guter
Compiler erkennt das und dreht die Schleife, wenn die Richtung egal ist. Hier sehen Sie,
wie Hardware-Eigenheiten in die Übersetzung durchschlagen.

\begin{hinweis}[Darum ist \texttt{while(1)} nur ein \texttt{goto}]
Die Endlosschleife \texttt{for(;;)} oder \texttt{while(1)}, das Herz jeder Firmware
(Kapitel 8), wird zu einem einzigen \texttt{goto} auf sich selbst --- kein Vergleich, keine
Bedingung, nichts. Der Compiler \emph{sieht}, dass die Bedingung immer wahr ist, und lässt
den Test ganz weg. Das ist das billigste denkbare Konstrukt und der Grund, warum die
Hauptschleife praktisch nichts kostet außer dem, was in ihr steht.
\end{hinweis}

## Der Funktionsaufruf

Ein Aufruf `warte();` wird zu `call WARTE` --- und das `return` am Ende der Funktion zu
`return`. Dazwischen liegt die Arbeit, die Kapitel 14a beschrieb: Der `call` legt die
Rücksprungadresse auf den Hardware-Stapel, `return` holt sie zurück. Argumente und
Rückgabewert reicht der Compiler je nach Aufrufkonvention über W und feste Speicherzellen
--- auf dem Mid-Range meist über *feste* Plätze (nicht über einen RAM-Stapel), was Kapitel
14a als Overlay-Modell erklärt hat. Im Listing sehen Sie all das offen: wohin die
Argumente wandern, wo der Rückgabewert landet.

## Array-Zugriff

`messwerte[i]` ist in C bequem --- in Maschinensprache ist es *Adressrechnung* (Kapitel
15a). Der Compiler nimmt die Basisadresse des Arrays, addiert `i` (mal der Elementgröße)
und greift über einen *indirekten* Zugriff zu. Auf dem Mid-Range geschieht das über ein
besonderes Registerpaar (`FSR`/`INDF`): `FSR` bekommt die gerechnete Adresse, ein Zugriff
auf `INDF` liest/schreibt dann *die Zelle, auf die FSR zeigt*. So wird aus der eckigen
Klammer eine kleine Rechnung plus ein indirekter Zugriff --- genau die Zeigerarithmetik,
die Kapitel 15a als ,,Array ist Zeiger`` beschrieb, hier in Befehlen.

\begin{aufgabe}[Zwei Formulierungen, ein Listing]
Schreiben Sie zwei C-Funktionen, die dasselbe tun --- ein Bit in \texttt{PORTB} setzen ---
einmal als \texttt{PORTB |= (1<<3);} und einmal als \texttt{PORTBbits.RB3 = 1;}. Sagen Sie
\emph{vor} dem Nachsehen voraus, welche weniger Maschinenbefehle erzeugt, und begründen
Sie. Dann denken Sie an \texttt{bsf} aus Kapitel 63 --- ändert das Ihre Vorhersage?
\end{aufgabe}

\begin{loesung}
Die Überraschung: Beide erzeugen fast sicher \emph{denselben} einen Befehl ---
\texttt{bsf PORTB, 3}. Der naive Gedanke ,,\texttt{PORTB |= (1<<3)} ist lesen, verodern,
zurückschreiben --- also drei Befehle`` stimmt für einen allgemeinen Prozessor, aber der
PIC hat mit \texttt{bsf} einen \emph{dedizierten Bit-Setz-Befehl}. Ein guter Compiler
\emph{erkennt} das Muster ,,setze genau ein Bit`` und bildet es auf \texttt{bsf} ab --- egal,
ob Sie es als Oder-Maske oder als benanntes Bitfeld geschrieben haben. Die Lehre ist
doppelt: Erstens sind die beiden Schreibweisen zur Laufzeit identisch, also wählen Sie die
\emph{lesbarere}. Zweitens --- und wichtiger --- bestätigt gerade dieser Fall die goldene
Gewohnheit: Hätten Sie geraten, läge die Hälfte daneben; das Listing sagt die Wahrheit. Nur
Vorsicht, wenn \texttt{PORTB} über eine Bankgrenze oder als \texttt{volatile} mit
Nebenwirkung liegt --- dann kann der Compiler das Lesen-Ändern-Schreiben doch ausschreiben,
und man sieht es, indem man nachschaut.
\end{loesung}

Wir haben jedes Grundkonstrukt von C in Maschinenbefehle übersetzt und dabei gesehen, dass
der Compiler oft *klüger* ist, als man denkt --- er wählt Spezialbefehle, dreht Schleifen,
fasst Muster zusammen. Diese Klugheit hat einen Namen: *Optimierung*. Wie ein optimierender
Compiler arbeitet und warum er manchmal genau das Richtige und manchmal Verblüffendes tut,
klärt das nächste Kapitel.
