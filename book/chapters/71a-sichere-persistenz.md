# 71a Einstellungen, die den Stromausfall überleben

\epigraph{„Der gefährlichste Moment im Leben einer Einstellung ist der, in dem man sie aufschreibt.“}{--- Mammut}

Kapitel 29 klärte, *wie oft* man ins EEPROM schreiben darf, ohne es zu verschleißen. Dieses Kapitel
klärt die heiklere Frage: Was, wenn genau *während* des Schreibens der Strom ausfällt? Ein
Schreibvorgang ist nicht unteilbar --- ein mehrere Byte großer Einstellungsblock wird Byte für Byte
abgelegt. Reißt die Versorgung in der Mitte ab, bleibt ein *halb geschriebener*, in sich widersprüch\-licher
Datensatz zurück. Beim nächsten Start liest das Gerät diesen Mischmasch als gültige Einstellung ---
und verhält sich bestenfalls merkwürdig, schlimmstenfalls gefährlich. Mit zwei Zutaten --- einer
Prüfsumme (Kapitel 71) und einem zweiten Speicherplatz --- wird das Ablegen stromausfallsicher.

## Zutat 1: Gültigkeit beweisen

Man legt den Einstellungsblock nie nackt ab, sondern umgibt ihn mit Markern, an denen man seine
*Unversehrtheit* erkennt:

```c
typedef struct {
    uint16_t magic;      /* feste Kennung, z. B. 0xCAFE -- "hier liegt ein Block" */
    uint16_t seq;        /* Sequenznummer: welcher Block ist der juengere?        */
    config_t daten;      /* die eigentlichen Einstellungen                        */
    uint16_t crc;        /* CRC ueber magic..daten (Kapitel 71)                   */
} eintrag_t;
```

Beim Lesen prüft man `magic` und rechnet die CRC nach. Stimmt sie nicht, war der Schreibvorgang
unvollständig --- der Datensatz ist *ungültig* und wird verworfen. Allein das verhindert schon, dass
halbe Daten als echt durchgehen. Doch wenn der einzige Block ungültig ist, stünde man ohne
Einstellungen da. Darum die zweite Zutat.

## Zutat 2: Nie die letzte gute Kopie überschreiben

Man hält *zwei* Speicherplätze, A und B, und schreibt immer in den *gerade inaktiven*. Erst wenn der
neue Block vollständig und mit gültiger CRC steht, ist er durch seine höhere Sequenznummer der neue
„Gewinner“. Ein Stromausfall mitten im Schreiben beschädigt dann nur den inaktiven Platz --- der alte,
gültige bleibt unangetastet.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \node[draw, fill=codeBg, minimum width=30mm, minimum height=10mm, align=center] (a) {Slot A\\ seq=7, CRC ok};
  \node[draw, fill=pickyAccentD!15, minimum width=30mm, minimum height=10mm, align=center, right=14mm of a] (b) {Slot B\\ seq=6, CRC ok};
  \node[below=4mm of a, align=center, font=\scriptsize] {aktueller Gewinner\\ (hoechste gueltige seq)};
  \node[below=4mm of b, align=center, font=\scriptsize] {Ziel des naechsten\\ Schreibens (seq=8)};
  \draw[->, pickyAccentD, thick] (a.north) to[bend left=30] node[above, font=\scriptsize]{schreibe hierhin} (b.north);
  \node[below=16mm of $(a)!0.5!(b)$, align=center, font=\scriptsize, text width=68mm]
    {Ausfall beim Schreiben von B $\rightarrow$ B ungueltig, aber A (seq=7) bleibt heil.\\
     Erst wenn B mit seq=8 und gueltiger CRC steht, uebernimmt B.};
\end{tikzpicture}
\caption{A/B-Verfahren (Ping-Pong): Geschrieben wird stets in den inaktiven Platz. Der jeweils jüngste \emph{gültige} Block gewinnt, sodass immer mindestens eine heile Kopie existiert.}
\end{figure}

```c
/* Lesen: den juengsten GUELTIGEN der beiden Blocke waehlen */
const eintrag_t *aktiver_block(void) {
    const eintrag_t *a = lese_slot(SLOT_A);
    const eintrag_t *b = lese_slot(SLOT_B);
    bool a_ok = a->magic == 0xCAFE && crc16(a) == a->crc;
    bool b_ok = b->magic == 0xCAFE && crc16(b) == b->crc;
    if (a_ok && b_ok) return (int16_t)(a->seq - b->seq) > 0 ? a : b; /* juengerer */
    if (a_ok) return a;
    if (b_ok) return b;
    return NULL;   /* beide kaputt -> Werkseinstellungen laden */
}
```

Die Sequenznummern vergleicht man mit vorzeichenbehafteter Differenz, damit auch der Überlauf
($65535 \rightarrow 0$) richtig als „B ist jünger“ erkannt wird.

\begin{hinweis}[Die goldene Regel und die Flash-Falle]
Die eine Regel, aus der alles folgt: \textbf{Lösche oder überschreibe niemals die einzige gültige
Kopie, bevor die neue vollständig und geprüft steht.} Bei \emph{Flash} (statt EEPROM) kommt eine
Tücke hinzu: Flash wird \emph{seitenweise} gelöscht, und ein Stromausfall \emph{während des Löschens}
hinterlässt eine halb gelöschte Seite. Genau dagegen schützt das A/B-Verfahren --- liegen A und B in
verschiedenen Seiten, trifft ein Löschfehler immer nur die inaktive. Für Werte, die sich sehr oft
ändern, lässt sich das A/B-Muster zu einem \emph{Ringpuffer} über viele Slots erweitern (Kapitel 85):
dasselbe Prinzip, mehr Plätze, längere Lebensdauer.
\end{hinweis}

\begin{aufgabe}[Das Gerät, das beim Speichern starb]
Ein Durchflussmesser legt seinen Kalibrierfaktor an einer festen EEPROM-Adresse ab und überschreibt
ihn bei jeder Neukalibrierung *an Ort und Stelle*. Nach einem Stromausfall während einer Kalibrierung
zeigt das Gerät beim nächsten Start völlig abwegige Werte und lässt sich nicht mehr bedienen.
\textbf{(a)} Was ist passiert? \textbf{(b)} Entwirf die Speicherung neu, sodass ein Ausfall zu
*keinem* Zeitpunkt zum Totalverlust führt. \textbf{(c)} Was soll das Gerät tun, wenn *beide* Kopien
ungültig sind?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Der Ausfall traf das Schreiben mitten in den Kalibrierfaktor: An der festen Adresse
steht nun ein halb alter, halb neuer --- also sinnloser --- Wert. Da es keine Gültigkeitsprüfung gibt,
liest das Gerät diesen Müll als echten Faktor und rechnet damit; da es keine zweite Kopie gibt, ist
der gute alte Wert unwiederbringlich überschrieben. \textbf{(b)} Zwei Slots A und B, jeder mit
\texttt{magic}, \texttt{seq}, Faktor und CRC. Beim Kalibrieren schreibt man in den inaktiven Slot
(Daten, erhöhte Sequenznummer, dann die CRC) und rührt den aktiven nicht an. Beim Start wählt man den
jüngsten Slot mit gültiger CRC. Ein Ausfall während des Schreibens beschädigt nur den inaktiven Slot;
der alte Faktor bleibt vollständig erhalten und wird einfach weiterverwendet --- der Nutzer verliert
höchstens die \emph{eine} nicht abgeschlossene Kalibrierung, nie das Gerät. \textbf{(c)} Sind beide
Kopien ungültig (etwa beim allerersten Start oder nach einem seltenen Doppelfehler), lädt das Gerät
einen definierten \emph{Werks-Default} und meldet „nicht kalibriert“, statt mit Zufallswerten zu
arbeiten. \textbf{Die Lehre:} Persistenz ist nicht „den Wert hinschreiben“, sondern „jederzeit einen
gültigen Wert garantieren können“ --- und das heißt: prüfen (CRC), doppeln (A/B) und die letzte gute
Kopie heilig halten.
\end{loesung}

Damit sind die Daten gesichert --- auf dem Draht wie im Ruhezustand. Innerhalb des Chips bleibt eine
verwandte Frage der Disziplin: Wie verwaltet man den knappen Arbeitsspeicher im Betrieb, wenn man ---
wie in sicherer Firmware geboten --- kein `malloc` benutzen darf? Dem statischen Speicher und den
Pool-Mustern gilt das nächste Kapitel.
