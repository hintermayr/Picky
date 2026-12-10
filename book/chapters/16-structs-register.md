# 16 Structs und Register: Dinge mit Namen

\epigraph{„Ein Register ohne Namen ist eine Telefonnummer ohne Kontakt.“}{--- Mammut}

Zahlen, Bits, Zeiger, Arrays --- uns fehlt ein letztes Werkzeug, um Zusammengehöriges
zu bündeln: die `struct`. Sie fasst mehrere Werte unter einem Dach zusammen und gibt
jedem einen Namen. Für die eingebettete Welt hat sie darüber hinaus eine besondere
Bedeutung, denn mit ihr bilden die Hersteller-Header die Register der Hardware so ab,
dass man einzelne Bits beim Namen nennen kann statt mit Masken zu hantieren.

## Werte unter einem Dach

Eine `struct` gruppiert benannte Felder:

```c
typedef struct {
    uint16_t roh;        /* roher ADC-Wert */
    int16_t  grad_zehntel; /* Temperatur in 1/10 °C */
    uint8_t  gueltig;    /* 1 = frisch gemessen */
} messung_t;

messung_t m;
m.roh = 512;
m.grad_zehntel = 234;    /* 23,4 °C */
```

Der Punkt `.` greift auf ein Feld zu. Statt drei lose Variablen umherzureichen, hat
man nun *ein* Gebilde `m`, das zusammengehört und zusammen durch Funktionen wandern
kann. Das `typedef` davor erspart es, später überall `struct` zu schreiben --- man
sagt einfach `messung_t`.

\begin{hinweis}[Zeiger auf struct: der Pfeil]
Hat man einen Zeiger auf eine \texttt{struct} --- etwa weil eine Funktion sie ändern
soll --- benutzt man statt des Punkts den Pfeil \texttt{->}:
\texttt{void markiere(messung\_t *mp)\{ mp->gueltig = 1; \}}. \texttt{mp->gueltig}
ist nur die bequeme Schreibweise für \texttt{(*mp).gueltig}: „folge dem Zeiger, dann
nimm das Feld“. In Firmware reicht man \texttt{struct}s fast immer per Zeiger herum,
um sie nicht zu kopieren --- der Pfeil ist darum allgegenwärtig.
\end{hinweis}

## Wie Register zu Namen kommen

Nun zur eigentlichen Pointe. Erinnern Sie sich an Kapitel 12: Um ein einzelnes Bit
in einem Register zu setzen, schrieben wir `LATB |= (1 << 0)`. Das funktioniert,
aber es ist nicht gerade sprechend. Die Hersteller-Header bieten eine lesbarere
Form, und sie beruht auf `struct`s --- genauer auf einer Variante namens *Bitfeld*,
bei der man einem Feld seine Bitbreite vorschreibt:

```c
/* so (sinngemäß) definiert der Hersteller-Header das Register LATB: */
typedef union {
    uint8_t LATB;              /* das ganze Byte auf einmal */
    struct {
        unsigned LATB0 : 1;   /* Bit 0, ein einziges Bit */
        unsigned LATB1 : 1;   /* Bit 1 */
        /* ... bis LATB7 */
    };
} LATBbits_t;
```

Dahinter steckt noch eine zweite Idee, die *union*: Sie legt mehrere Sichten auf
*denselben* Speicher. Hier liegt das ganze Byte `LATB` und die acht Einzelbits
`LATB0`…`LATB7` an derselben Adresse --- man kann das Register also wahlweise als
Ganzes oder bitweise ansprechen. Damit wird aus der kryptischen Maske ein Name:

```c
LATBbits.LATB0 = 1;    /* RB0 auf High — lesbar wie eine Zuweisung */
LATB = 0x00;           /* oder das ganze Byte auf einmal           */
```

\begin{hinweis}[Beide Wege sind richtig]
Die benannte Form (\texttt{LATBbits.LATB0 = 1}) ist lesbar, aber an die Familie
gebunden --- die Namen stehen so nur in deren Header. Die rohe Form
(\texttt{LATB |= 1}) ist überall gleich. Die Picky-HAL wählt bewusst die rohe,
portable Form unter der Haube und bietet darüber sprechende Makros an
(\texttt{HAL\_PIN\_TOGGLE(B,0)}) --- das Beste beider Welten: lesbar \emph{und}
familienübergreifend.
\end{hinweis}

## Bitfelder mit Augenmaß

Bitfelder sind elegant, aber nicht umsonst. Die Sprache lässt dem Compiler Freiheit,
wie er Bits anordnet und auffüllt; zwischen Familien und Compilern kann sich das
unterscheiden. Für die *Hardware*-Register ist das kein Problem, weil die Header des
Herstellers genau zu seinem Compiler passen. In *eigenen* Datenstrukturen jedoch ---
etwa um Flags platzsparend zu bündeln --- sollte man Bitfelder mit Bedacht einsetzen
und im Zweifel lieber mit expliziten Masken arbeiten, die man vollständig
kontrolliert.

\begin{hinweis}[struct für Ordnung, Maske für Kontrolle]
Nimm \texttt{struct}s, um zusammengehörige \emph{Daten} zu bündeln (Messwerte,
Zustände, Konfigurationen). Nimm die Bitfeld-Header des Herstellers, wenn du
\emph{ein benanntes Register-Bit} lesbar ansprechen willst. Und nimm rohe Masken
(\texttt{\&}, \texttt{|}, \texttt{\^{}}), wenn du volle Kontrolle und Portabilität
brauchst --- so wie die HAL es tut.
\end{hinweis}

\begin{werkstatt}[Ein Statusregister lesen]
Angenommen, ein Sensor liefert sein Statusbyte, in dem einzelne Bits etwas bedeuten:
Bit 0 = Datum bereit, Bit 1 = Fehler, Bits 4–7 = Fehlercode. Entwerfen Sie zwei
Wege, es auszuwerten:

\begin{enumerate}
  \item Mit \textbf{Masken}: Wie prüfen Sie „Datum bereit“? Wie „Fehler“? Wie
        extrahieren Sie den Fehlercode? (Kapitel 12 hilft.)
  \item Mit einer eigenen \textbf{Bitfeld-struct}: Wie sähe sie aus, und wie läse
        sich die Auswertung dann?
  \item Welche der beiden Formen würden Sie in portablem Code bevorzugen --- und warum?
\end{enumerate}

Beide Wege führen zum Ziel; der Unterschied ist Lesbarkeit gegen Portabilität. Diese
Abwägung bewusst zu treffen --- statt blind einer Gewohnheit zu folgen --- ist ein
Zeichen von Reife im Umgang mit C.
\end{werkstatt}

Wir haben nun das volle Vokabular der Sprache für die Hardware beisammen. Zwei
Begriffe aber sind in den letzten Kapiteln immer wieder gestreift, aber nie
ausgeleuchtet worden: `volatile` --- das Schlüsselwort, ohne das Registerzugriffe
unzuverlässig werden --- und der Präprozessor, der über `#define` und `#if` die
Weichen stellt, bevor der Compiler überhaupt beginnt. Ihnen gehört das nächste
Kapitel.
