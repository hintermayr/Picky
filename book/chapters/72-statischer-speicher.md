# 72 Speicher ohne `malloc`: Pools und feste Puffer

\epigraph{„Im Kleinen ist jeder Byte gezählt --- und jeder, der sich heimlich nimmt, wird zum Verräter.“}{--- Mammut}

Auf dem großen Rechner fordert man Speicher an, wenn man ihn braucht (`malloc`), und gibt ihn
zurück, wenn man fertig ist (`free`). In der Firmware tut man das fast nie --- und
sicherheitskritische Normen verbieten es sogar (Kapitel 66). Warum? Und wie kommt man ohne
aus? Dieses Kapitel erklärt, warum dynamischer Speicher auf kleinen Maschinen gefährlich ist,
und zeigt die Muster, mit denen man ihn ersetzt: feste Puffer und *Pools*.

## Warum `malloc` in der Firmware gemieden wird

Dynamische Speicherverwaltung bringt drei Probleme, die auf einem PC harmlos, auf einem PIC
aber gravierend sind:

- **Fragmentierung.** Nach vielen `malloc`/`free` zerfällt der freie Speicher in kleine,
  verstreute Lücken. Irgendwann ist *insgesamt* genug frei, aber kein *zusammenhängendes*
  Stück groß genug --- und `malloc` scheitert, obwohl ,,Platz da ist``. In einem Gerät, das
  jahrelang laufen soll, ist das eine tickende Bombe.
- **Unvorhersehbare Zeit.** Ein `malloc` kann mal schnell, mal langsam sein, je nach Zustand
  des Speichers. In Echtzeit-Firmware, wo ein Vorgang in fester Zeit fertig sein muss, ist
  diese Unvorhersehbarkeit untragbar.
- **Stiller Ausfall.** Was tut das Programm, wenn `malloc` null zurückgibt (kein Speicher
  mehr)? Zu oft: nichts Gutes. Auf einem Gerät ohne Nutzer, der neu starten kann, ist ein
  Speicher-Engpass fatal.

\begin{hinweis}[Der heimliche \texttt{malloc}]
Vorsicht: Manche Bibliotheksfunktionen rufen \texttt{malloc} \emph{im Verborgenen} ---
\texttt{sprintf} mit bestimmten Formaten, manche String-Funktionen, Teile der
Standardbibliothek. Auf kleinen PICs zieht schon ihr Einbinden eine Heap-Verwaltung in den
knappen Speicher. Darum meiden erfahrene Firmware-Entwickler nicht nur das \emph{eigene}
\texttt{malloc}, sondern auch die Funktionen, die es heimlich mitbringen. Pickys HAL und die
sparsamen Muster dieses Buches kommen bewusst ohne aus.
\end{hinweis}

## Der Ausweg: alles statisch

Die Grundhaltung der Firmware: *Aller Speicher wird beim Übersetzen fest vergeben.* Jeder
Puffer, jedes Array hat eine feste, zur Übersetzungszeit bekannte Größe. Dann steht schon vor
dem ersten Start fest, dass alles in den Speicher passt --- es gibt keine Überraschung zur
Laufzeit.

```c
/* statt: char *puffer = malloc(64);  ... free(puffer); */
static uint8_t puffer[64];   /* fest, immer da, keine Verwaltung nötig */
```

Das wirkt einschränkend, ist aber befreiend: Was zur Übersetzungszeit passt, passt immer. Der
Linker (Kapitel 54) sagt einem sofort, wenn der Speicher nicht reicht --- und nicht erst das
Gerät im Feld. Diese *Vorhersagbarkeit* ist der ganze Gewinn.

## Der Pool: feste Verwaltung gleicher Stücke

Manchmal braucht man doch ,,dynamisch`` wirkende Zuteilung --- etwa: bis zu acht Nachrichten
gleichzeitig in Bearbeitung, jede gleich groß. Dafür gibt es den *Pool* (auch *fixed-block
allocator*): ein festes Array gleich großer Blöcke plus eine Liste, welche frei sind. Man
,,holt`` einen Block und ,,gibt ihn zurück`` --- aber alles aus einem festen Vorrat, ohne
Fragmentierung.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize,
  frei/.style={draw=pickyGray, minimum width=14mm, minimum height=10mm, fill=codeBg},
  belegt/.style={draw=pickyAccentD, line width=0.9pt, minimum width=14mm, minimum height=10mm, fill=pickyAccent!18}]
  \foreach \i/\s/\t in {0/belegt/belegt,1/frei/frei,2/belegt/belegt,3/frei/frei,4/frei/frei} {
    \node[\s] (b\i) at (\i*14mm,0) {\t};
    \node[pickyGray, font=\scriptsize, below=0.5mm of b\i] {\texttt{[\i]}};
  }
  \node[pickyGray, font=\scriptsize, above=2mm of b2] {fester Vorrat gleich großer Blöcke};
\end{tikzpicture}
\caption{Ein Pool: ein festes Array gleich großer Blöcke. ,,Holen`` markiert einen freien als belegt, ,,Zurückgeben`` macht ihn wieder frei --- ohne Fragmentierung, in fester Zeit.}
\end{figure}

```c
#define POOL_N 8
static uint8_t  bloecke[POOL_N][32];   /* 8 Blöcke à 32 Byte */
static uint8_t  belegt[POOL_N];        /* 0 = frei, 1 = belegt */

uint8_t *pool_hole(void) {
    for (uint8_t i = 0; i < POOL_N; i++) {
        if (!belegt[i]) { belegt[i] = 1; return bloecke[i]; }
    }
    return NULL;                        /* alle belegt -> ehrlich melden */
}

void pool_gib_zurueck(uint8_t *p) {
    for (uint8_t i = 0; i < POOL_N; i++) {
        if (bloecke[i] == p) { belegt[i] = 0; return; }
    }
}
```

Dieser Pool hat alle Vorteile von `malloc` *ohne* seine Gefahren: Alle Blöcke sind gleich
groß, also *keine Fragmentierung*; Holen und Zurückgeben sind kurze, *zeitlich vorhersehbare*
Schleifen; und der maximale Verbrauch steht fest (acht Blöcke, nie mehr). Gibt `pool_hole`
null zurück, weiß man *sofort* beim Entwurf, dass acht gleichzeitige Nachrichten das Limit
sind --- und kann die Zahl bewusst wählen.

\begin{hinweis}[Pool-Größe ist eine Entwurfsentscheidung]
Die Zahl der Blöcke (\texttt{POOL\_N}) ist keine Nebensache, sondern eine bewusste
Obergrenze: ,,So viele gleichzeitige Vorgänge lasse ich zu.`` Sie zwingt zum Nachdenken über
den \emph{schlimmsten Fall} --- wie viele Nachrichten können wirklich gleichzeitig offen
sein? --- und macht ihn \emph{sichtbar} und \emph{beschränkt}. Genau diese Beschränkung, die
\texttt{malloc} verschleiert, ist in der Firmware ein Vorteil: Ein Gerät, dessen Grenzen
feststehen, verhält sich auch unter Last vorhersehbar.
\end{hinweis}

\begin{aufgabe}[Ringpuffer oder Pool?]
Sie empfangen über UART Nachrichten variabler Länge und wollen sie zur späteren Verarbeitung
zwischenspeichern. Wann ist ein \emph{Ringpuffer} (Kapitel 52) das richtige Werkzeug, wann
ein \emph{Pool}? Entwerfen Sie die Kombination für den Fall ,,bis zu 4 Nachrichten gleichzeitig
in Bearbeitung, jede bis 64 Byte``.
\end{aufgabe}

\begin{loesung}
Ein \textbf{Ringpuffer} passt für einen \emph{Strom} von Bytes oder gleichartigen Elementen,
die in \emph{Reihenfolge} abgearbeitet werden (erst rein, erst raus) --- ideal für den rohen
UART-Empfang. Ein \textbf{Pool} passt, wenn man mehrere \emph{Objekte} gleichzeitig halten und
in \emph{beliebiger} Reihenfolge freigeben will --- ideal für ,,mehrere Nachrichten in
Bearbeitung``. Die Kombination für den genannten Fall: Ein \emph{Ringpuffer} nimmt die rohen
Bytes von der UART-ISR entgegen (entkoppelt schnell/langsam). Die Hauptschleife zieht daraus
komplette Nachrichten, \emph{holt} für jede einen 64-Byte-Block aus einem \emph{Pool} mit
\texttt{POOL\_N = 4}, kopiert die Nachricht hinein und reiht den Block in eine
Bearbeitungsliste. Ist eine Nachricht fertig verarbeitet, \emph{gibt} sie ihren Block
\emph{zurück}. So trägt der Ringpuffer den \emph{Fluss}, der Pool die \emph{gleichzeitige
Haltung} --- und beide zusammen kommen völlig ohne \texttt{malloc} aus, mit fest bekanntem
Maximalverbrauch ($64 \times 4$ Byte plus Ringpuffer). Das ist das Standardgerüst
ernsthafter Kommunikations-Firmware.
\end{loesung}

Mit statischem Speicher und Pools halten wir den Verbrauch unter Kontrolle --- vorhersehbar
und beschränkt. Eine andere Kernkompetenz ernsthafter Firmware ist das *Rechnen mit Signalen*:
Messwerte glätten, filtern, von Rauschen befreien. Den digitalen Filtern, die das leisten,
widmet sich das nächste Kapitel.
