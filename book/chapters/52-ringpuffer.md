# 52 Der Ringpuffer: Brücke zwischen schnell und langsam

\epigraph{„Zwischen dem, der in Eile ist, und dem, der Zeit hat, steht ein guter Puffer.“}{--- Mammut}

In der Firmware treffen ständig zwei Geschwindigkeiten aufeinander. Ein Interrupt
empfängt ein UART-Zeichen in Mikrosekunden; die Hauptschleife verarbeitet es, wenn sie
dazu kommt. Ein ADC liefert Messwerte im festen Takt; die Auswertung braucht mal länger,
mal kürzer. Zwischen den beiden Welten vermittelt der *Ringpuffer* --- eine der
elegantesten und meistgebrauchten Datenstrukturen der eingebetteten Programmierung.
Dieses Kapitel baut ihn von Grund auf und zeigt die Fallen, die ihn gefährlich machen.

## Die Idee: ein Kreis aus Speicher

Ein Ringpuffer ist ein gewöhnliches Array, dessen Ende man gedanklich mit seinem Anfang
verbindet. Zwei Zeiger laufen darin im Kreis: der *Schreibzeiger* (`head`), wohin das
nächste Element kommt, und der *Lesezeiger* (`tail`), woher das nächste gelesen wird.
Läuft ein Zeiger über das Array-Ende hinaus, springt er per Modulo wieder an den Anfang.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  zelle/.style={draw=pickyGray, minimum size=8mm},
  voll/.style={zelle, fill=pickyAccent!20},
  leer/.style={zelle, fill=codeBg}]
  \foreach \i/\s in {0/leer,1/voll,2/voll,3/voll,4/leer,5/leer,6/leer,7/leer} {
    \node[\s] (c\i) at (\i*8mm,0) {};
  }
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (c1.north) ++(0,6mm) -- node[above]{\scriptsize tail (lesen)} (c1.north);
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (c4.south) ++(0,-6mm) -- node[below]{\scriptsize head (schreiben)} (c4.south);
\end{tikzpicture}
\caption{Drei gefüllte Zellen zwischen \texttt{tail} und \texttt{head}; der Rest ist frei.}
\end{figure}

## Eine schlanke Umsetzung

Hier ein Ringpuffer für Bytes, mit einer bewusst gewählten Zweierpotenz als Größe ---
dazu gleich mehr:

```c
#define RB_SIZE 64u              /* muss Zweierpotenz sein! */
#define RB_MASK (RB_SIZE - 1u)

typedef struct {
    volatile uint8_t head;       /* schreibt der Erzeuger (z.B. ISR) */
    volatile uint8_t tail;       /* liest der Verbraucher */
    uint8_t buf[RB_SIZE];
} ringpuffer_t;

/* true, wenn etwas drinsteht */
static inline uint8_t rb_hat_daten(const ringpuffer_t *r) {
    return r->head != r->tail;
}

/* Element ablegen; gibt 0 zurück, wenn der Puffer voll war */
uint8_t rb_schreiben(ringpuffer_t *r, uint8_t wert) {
    uint8_t next = (r->head + 1u) & RB_MASK;
    if (next == r->tail) {
        return 0;                /* voll -> Wert verwerfen, nicht überschreiben */
    }
    r->buf[r->head] = wert;
    r->head = next;
    return 1;
}

/* Element entnehmen; nur aufrufen, wenn rb_hat_daten() wahr war */
uint8_t rb_lesen(ringpuffer_t *r) {
    uint8_t wert = r->buf[r->tail];
    r->tail = (r->tail + 1u) & RB_MASK;
    return wert;
}
```

Der Trick mit der Zweierpotenz: Das teure Modulo (`%`) wird zu einem billigen
Bit-Und (`& RB_MASK`) --- auf einem 8-Bit-PIC ohne Hardware-Division ein gewaltiger
Unterschied (Kapitel 12). Deshalb lohnt sich die kleine Einschränkung auf 2, 4, 8, 16,
32, 64 \dots~fast immer.

\begin{hinweis}[Eine Zelle bleibt immer leer]
Fällt Ihnen auf, dass \texttt{rb\_schreiben} schon bremst, wenn \emph{eine} Zelle frei
wäre? Das ist Absicht. Mit zwei Zeigern lässt sich „ganz voll“ nicht von „ganz leer“
unterscheiden --- in beiden Fällen gilt \texttt{head == tail}. Die übliche Lösung: Eine
Zelle bleibt stets ungenutzt, dann heißt \texttt{head == tail} eindeutig „leer“. Ein
Puffer der Größe 64 fasst also 63 Elemente. Der Preis einer Zelle für eine eindeutige,
sperrfreie Logik --- ein guter Handel.
\end{hinweis}

## Die gefährliche Stelle: der Interrupt

Ringpuffer glänzen genau dort, wo es brenzlig wird: zwischen einer Interrupt-Routine
(ISR) und der Hauptschleife. Die ISR *schreibt* (sie ist der Erzeuger), die Schleife
*liest* (sie ist der Verbraucher). Wenn --- und nur wenn --- jede Seite ausschließlich
ihren eigenen Zeiger verändert, braucht es dafür *keine* Sperre:

- Die ISR fasst nur `head` an, die Schleife nur `tail`.
- Jede Seite *liest* zwar den fremden Zeiger (zum Voll-/Leer-Test), aber *schreibt* ihn
  nie.

Damit kann sich keine Hälfte ins Gehege der anderen kommen. Dieser Entwurf --- *ein*
Erzeuger, *ein* Verbraucher, getrennte Zeiger --- ist der klassische Single-Producer-
Single-Consumer-Ringpuffer, und er ist das Arbeitspferd der gepufferten UART.

\begin{hinweis}[Warum \texttt{volatile} --- und warum es nicht reicht]
Die Zeiger sind \texttt{volatile}, weil ISR und Hauptschleife sie beide sehen und der
Compiler sonst veraltete Kopien in Registern hielte (Kapitel 17). Aber Vorsicht:
\texttt{volatile} ordnet Zugriffe \emph{nicht} über Bytegrenzen hinweg. Ein
8-Bit-Zeiger wird auf dem PIC in einem Rutsch geschrieben --- gut. Ein 16-Bit-Zeiger auf
einem 8-Bit-Kern dagegen in zwei Schritten; dann \emph{muss} der Lesende die Interrupts
kurz sperren oder der Wert kann halb-aktualisiert gelesen werden. Halten Sie die
Zeiger darum so schmal, dass ein Schreiben atomar ist.
\end{hinweis}

## Gepufferte UART als Anwendung

Setzen wir es zusammen. Eine Empfangs-ISR legt jedes ankommende Zeichen in den Puffer;
die Hauptschleife holt es in Ruhe ab:

```c
static ringpuffer_t rx;

/* in der UART-Empfangs-ISR: */
void uart_rx_isr(void) {
    rb_schreiben(&rx, uart_hardware_byte());  /* fällt ggf. still unter den Tisch */
}

/* in der Hauptschleife: */
void konsole_pflegen(void) {
    while (rb_hat_daten(&rx)) {
        uint8_t c = rb_lesen(&rx);
        befehl_parser(c);                      /* darf nun ruhig dauern */
    }
}
```

Der Gewinn: Die ISR bleibt winzig und schnell --- sie tut nichts als ablegen. Die
eigentliche, womöglich langsame Arbeit (einen Befehl zusammensetzen, antworten)
geschieht in der Schleife, wo Zeit keine Rolle spielt. Genau so trennt man in der
Firmware das *Dringende* vom *Wichtigen*.

\begin{aufgabe}[Füllstand und Überlauf]
Erweitern Sie den Ringpuffer um eine Funktion \texttt{rb\_fuellstand}, die die Zahl der
belegten Elemente zurückgibt --- für beliebige Stellungen von \texttt{head} und
\texttt{tail}, auch über den Wrap hinweg. Überlegen Sie außerdem: Was ist die
\emph{richtige} Reaktion auf einen vollen Empfangspuffer --- das neue Zeichen verwerfen,
das älteste überschreiben, oder dem Sender ein „Stopp“ signalisieren? Nennen Sie je ein
Szenario, in dem jede der drei Antworten die beste ist.
\end{aufgabe}

\begin{loesung}
\textbf{Füllstand:} \texttt{(head - tail) \& RB\_MASK} --- die Maskierung erledigt den
Wrap von selbst, weil die Differenz in der Zweierpotenz-Arithmetik ohnehin „im Kreis“
rechnet. \textbf{Überlauf:} \emph{Verwerfen} ist richtig, wenn jedes Zeichen gleich
wichtig ist und ein Verlust verkraftbar (Telemetrie, Logging). \emph{Ältestes
überschreiben} passt, wenn nur die \emph{neuesten} Daten zählen (ein Live-Messwert, wo
Alt­es wertlos ist). \emph{Flusskontrolle} („Stopp“ an den Sender, per XON/XOFF oder
RTS/CTS) ist richtig, wenn \emph{kein} Byte verloren gehen darf --- etwa bei einem
Dateitransfer. Die Kunst ist, die Frage überhaupt zu stellen: Ein Puffer, dessen
Überlaufverhalten niemand bedacht hat, verliert Daten zum schlechtesten denkbaren
Zeitpunkt.
\end{loesung}

Der Ringpuffer entkoppelt schnelle Erzeuger von ruhigen Verbrauchern --- und er funktioniert nur,
weil wir an einer Stelle stillschweigend angenommen haben, dass ein Schreibzugriff auf die Indizes
*unteilbar* ist. Diese Annahme trägt bei einem schmalen Index, aber sie ist keine
Selbstverständlichkeit: Sobald Interrupt und Hauptprogramm dieselbe Variable anfassen, lauert eine
ganze Klasse tückischer Fehler. Ihnen widmet sich das nächste Kapitel, bevor wir uns wieder dem
Rechnen zuwenden.
