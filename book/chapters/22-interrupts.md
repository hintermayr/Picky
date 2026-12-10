# 22 Interrupts: wenn die Maschine aufhorcht

\epigraph{„Ein Interrupt ist das Klopfen an der Tür, das man nicht überhören kann.“}{--- Mammut}

Timer lassen die Zeit nebenbei laufen, aber die Hauptschleife muss sie noch abfragen.
Manchmal ist das nicht gut genug: Ein Ereignis muss *sofort* behandelt werden, egal
was der Prozessor gerade tut. Für solche Fälle gibt es das mächtigste und zugleich
heikelste Werkzeug der eingebetteten Programmierung --- den *Interrupt*. Er
unterbricht den normalen Ablauf, erledigt eine dringende Sache und kehrt zurück, als
wäre nichts geschehen.

## Das Prinzip der Unterbrechung

Stellen Sie sich vor, Sie lesen ein Buch (die Hauptschleife), und es klingelt an der
Tür (ein Ereignis in der Hardware). Sie merken sich die Zeile, stehen auf, öffnen,
erledigen die Sache und setzen sich genau an der gemerkten Zeile wieder hin. Niemand
muss ständig zur Tür schauen --- das Klingeln meldet sich von selbst.

Genau das tut ein Interrupt. Löst ein Ereignis ihn aus --- ein Timer läuft über, ein
Byte kommt per UART an, ein Bein wechselt den Pegel ---, dann unterbricht die CPU ihre
aktuelle Arbeit, merkt sich, wo sie war, springt zu einer besonderen Funktion (der
*Interrupt-Service-Routine*, kurz ISR), führt sie aus und kehrt danach exakt an die
unterbrochene Stelle zurück.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily, node distance=6mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=8mm, align=center},
  isr/.style={box, fill=pickyAccent!14},
  arr/.style={-{Stealth[length=2.4mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (m1) {Hauptschleife \dots};
  \node[isr, right=24mm of m1] (isr) {ISR};
  \node[box, below=10mm of m1] (m2) {\dots\ Hauptschleife};
  \draw[arr] (m1.east) -- node[above,font=\scriptsize\itshape,text=pickyGray]{Ereignis!} (isr.west);
  \draw[arr] (isr.south) |- node[right,pos=0.25,font=\scriptsize\itshape,text=pickyGray]{Rückkehr} (m2.east);
  \draw[arr] (m1) -- (m2);
\end{tikzpicture}
\caption{Der Interrupt: Ereignis unterbricht die Hauptschleife, ISR läuft, dann geht es weiter.}
\end{figure}

## Interrupts freigeben

Interrupts sind nach Reset abgeschaltet --- man muss sie bewusst freigeben. Die HAL
bietet dafür den globalen Schalter:

```c
hal_interrupt_global_enable();    /* Interrupts zulassen */
hal_interrupt_global_disable();   /* Interrupts sperren  */
```

Zusätzlich muss man die *einzelne* Quelle freigeben (etwa den Timer-Überlauf) --- das
geschieht in deren Peripherie-Registern. Und man schreibt die ISR selbst, eine
Funktion, die der Compiler an die richtige Vektoradresse bindet (Kapitel 9). Die genaue
Schreibweise unterscheidet sich zwischen den Familien; die Picky-HAL und der
Konfigurator nehmen einem die familienspezifische Zeremonie weitgehend ab.

## Die goldene Regel: ISRs sind kurz

Eine ISR hält die ganze übrige Welt an. Solange sie läuft, ruht die Hauptschleife,
und andere Interrupts müssen warten. Darum gilt eine eherne Regel: *Eine ISR ist so
kurz wie irgend möglich.* Sie erledigt das Allernötigste --- ein Flag setzen, ein Byte
in einen Puffer legen --- und überlässt die eigentliche Arbeit der Hauptschleife.

```c
volatile uint8_t tick = 0;      /* von der ISR gesetzt, von main gelesen */

/* ISR (sinngemäß) — wird beim Timer-Überlauf aufgerufen: */
void timer_isr(void)
{
    tick = 1;                   /* nur ein Flag setzen, sonst nichts */
}

int main(void)
{
    /* ... Timer + Interrupt einrichten, global freigeben ... */
    for (;;) {
        if (tick) {             /* die ISR hat getickt */
            tick = 0;
            HAL_PIN_TOGGLE(LED);/* die eigentliche Arbeit: in der Hauptschleife */
        }
    }
}
```

Beachten Sie das `volatile` vor `tick` --- hier ist es *lebenswichtig*. `tick` wird
von der ISR geändert, die der Compiler im normalen Programmfluss nicht sieht. Ohne
`volatile` dürfte er annehmen, `tick` ändere sich in der Schleife nie, und das `if
(tick)` niemals betreten --- genau die Falle aus Kapitel 17. Jede Variable, die
zwischen ISR und Hauptprogramm vermittelt, *muss* `volatile` sein.

\begin{hinweis}[Gemeinsame Daten: die Wettlauf-Falle]
Greifen ISR und Hauptschleife auf dieselbe \emph{mehrbyteige} Variable zu (etwa einen
16-Bit-Zähler auf einem 8-Bit-PIC), kann die ISR mitten hineinplatzen, während das
Hauptprogramm erst die eine Hälfte gelesen hat --- und liefert einen
zusammengestückelten Unsinn. Das nennt man eine \emph{Race Condition}. Abhilfe: den
Zugriff kurz schützen, indem man Interrupts für die wenigen Zeilen sperrt
(\texttt{hal\_interrupt\_global\_disable()} \dots\ \texttt{...\_enable()}) --- einen
\emph{kritischen Abschnitt} bilden. Sparsam, aber an den richtigen Stellen.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Tasten-Interrupt statt Pollen]
In Kapitel 19 haben wir eine Taste in der Hauptschleife \emph{gepollt}. Jetzt soll ein
Tastendruck per Interrupt sofort gemeldet werden. Überlegen Sie:

\begin{enumerate}
  \item Welche Variable vermittelt zwischen ISR und Hauptschleife --- und welcher
        Qualifizierer ist zwingend?
  \item Was gehört in die ISR, was in die Hauptschleife?
  \item Warum ist es \emph{keine} gute Idee, die LED direkt in der ISR umzuschalten
        und dort auch noch zu entprellen?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Die Brücke.} Ein Flag, zwingend \texttt{volatile}:

\begin{verbatim}
volatile uint8_t taste_ereignis = 0;
\end{verbatim}

\textbf{2. Aufteilung.} Die ISR tut nur das Minimum --- merken, dass gedrückt wurde:

\begin{verbatim}
void pin_isr(void)       /* beim Pegelwechsel an der Taste */
{
    taste_ereignis = 1;  /* Flag setzen, Interrupt-Flag der Quelle löschen */
}
\end{verbatim}

Die Hauptschleife erledigt die eigentliche Arbeit:

\begin{verbatim}
for (;;) {
    if (taste_ereignis) {
        taste_ereignis = 0;
        HAL_PIN_TOGGLE(LED);   /* Reaktion im Hauptprogramm */
    }
}
\end{verbatim}

\textbf{3. Warum nicht alles in der ISR?} Erstens die goldene Regel: Eine ISR muss
kurz sein --- schaltet man dort die LED und \emph{wartet} zur Entprellung, blockiert
man alle anderen Interrupts mit. Zweitens prellt die Taste, und Entprellen heißt
\emph{Zeit vergehen lassen} --- das gehört niemals in eine ISR, sondern, mit einem
Timer gelöst, in die Hauptschleife (Kapitel 35). Die ISR meldet nur das rohe
Ereignis; die Deutung (war das ein echter Druck?) geschieht in Ruhe draußen. Diese
Arbeitsteilung --- \emph{ISR meldet, Hauptschleife entscheidet} --- ist das Herzstück
sauberer, interrupt-getriebener Firmware.
\end{loesung}

Mit Interrupts haben wir das letzte allgemeine Werkzeug der Zeitbeherrschung in der
Hand --- fast. Bisher taten wir, als käme immer nur ein Ereignis zur Zeit. Was aber, wenn
ein *dringendes* Ereignis eintrifft, während die ISR eines *unwichtigen* noch läuft? Wer
darf wen unterbrechen? Dieser Frage --- den Prioritäten und der Verschachtelung --- widmet
sich das nächste Kapitel, bevor wir zu den konkreten Peripherien übergehen.
