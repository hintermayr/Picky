\part{Firmware im Großen: Architektur und Praxis}

# 67 Viele Aufgaben, ein Kern: der kooperative Scheduler

\epigraph{„Ein guter Plan lässt jeden zur rechten Zeit dran kommen --- ohne Aufseher.“}{--- Mammut}

Bisher tat unsere Firmware meist *eine* Sache in der Hauptschleife. Echte Geräte jonglieren
viele: eine LED blinken, einen Sensor lesen, eine Konsole bedienen, einen Taster entprellen
--- alles scheinbar gleichzeitig, auf einem Kern, der immer nur eines tun kann. Die Antwort
der eingebetteten Welt ist meist *nicht* ein Betriebssystem, sondern ein winziger,
durchschaubarer *kooperativer Scheduler*. Dieses Kapitel baut einen von Grund auf und zeigt,
warum er für die meisten Geräte die richtige Wahl ist.

## Das Problem: Nebenläufigkeit ohne Parallelität

Ein PIC-Kern führt zu jeder Zeit genau *einen* Befehl aus. ,,Gleichzeitig`` ist eine
Illusion, die entsteht, wenn er schnell genug zwischen Aufgaben wechselt. Es gibt zwei Wege,
diesen Wechsel zu organisieren:

- **Präemptiv** (ein echtes RTOS): Ein Timer-Interrupt unterbricht eine Aufgabe mitten im
  Lauf und schaltet auf eine andere um. Mächtig, aber komplex --- jede Aufgabe braucht
  eigenen Stapel, geteilte Daten müssen gesperrt werden, Fehler sind schwer zu finden.
- **Kooperativ**: Jede Aufgabe läuft *bis sie freiwillig zurückkehrt* und überlässt dann
  der nächsten den Kern. Kein Unterbrechen mitten im Code, kein eigener Stapel je Aufgabe,
  keine Sperren. Einfach, überschaubar, für die meisten Geräte völlig ausreichend.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  t/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=22mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt}]
  \node[t] (a) {Task A\\{\scriptsize LED}};
  \node[t, right=of a] (b) {Task B\\{\scriptsize Sensor}};
  \node[t, right=of b] (c) {Task C\\{\scriptsize Konsole}};
  \draw[arr] (a) -- node[above,pickyGray,font=\scriptsize]{fertig} (b);
  \draw[arr] (b) -- node[above,pickyGray,font=\scriptsize]{fertig} (c);
  \draw[arr] (c.south) to[out=-90,in=-90] node[below,pickyGray,font=\scriptsize]{von vorn} (a.south);
\end{tikzpicture}
\caption{Kooperativer Reigen: Jede Task tut ihr kurzes Stück und gibt ab --- die Schleife reiht sie endlos aneinander.}
\end{figure}

\begin{hinweis}[Die goldene Regel kooperativer Tasks]
Jede Task muss \emph{kurz} sein und \emph{schnell zurückkehren} --- sie darf \emph{nie}
blockieren (kein \texttt{hal\_delay\_ms(500)} mitten in einer Task!). Denn solange eine
Task läuft, kommt keine andere dran. Eine Task, die wartet, legt das ganze Gerät lahm. Das
ist der Preis der Einfachheit: Der Scheduler kann niemanden unterbrechen, also muss jeder
von sich aus höflich sein. Darum zerlegt man Warten in ,,bin ich schon dran?`` --- eine
Prüfung, die sofort zurückkehrt, statt zu blockieren.
\end{hinweis}

## Ein zeitgesteuerter Scheduler

Der nützlichste kooperative Scheduler ist *zeitgesteuert*: Jede Task soll in einem festen
Intervall laufen (die LED alle 500\,ms, der Sensor alle 100\,ms, die Konsole so oft wie
möglich). Man beschreibt jede Task durch ihre Funktion, ihr Intervall und den Zeitpunkt
ihres nächsten Laufs:

```c
typedef struct {
    void (*fn)(void);     /* was die Task tut            */
    uint16_t intervall;   /* in ms; 0 = jeden Durchlauf  */
    uint16_t naechster;   /* Zeitpunkt des nächsten Laufs */
} task_t;

static task_t tasks[] = {
    { led_task,     500, 0 },
    { sensor_task,  100, 0 },
    { konsole_task,   0, 0 },   /* so oft wie möglich */
};
#define N_TASKS (sizeof(tasks)/sizeof(tasks[0]))

void scheduler_lauf(void) {
    uint16_t jetzt = millis();           /* ms seit Start (aus einem Timer) */
    for (uint8_t i = 0; i < N_TASKS; i++) {
        if (tasks[i].intervall == 0 ||
            (uint16_t)(jetzt - tasks[i].naechster) < 0x8000) {
            tasks[i].fn();                            /* Task ausführen      */
            tasks[i].naechster = jetzt + tasks[i].intervall;  /* nächsten planen */
        }
    }
}

int main(void) {
    hardware_init();
    for (;;) { scheduler_lauf(); }   /* der ganze Betrieb */
}
```

Die Hauptschleife ruft nur noch `scheduler_lauf`. Der Scheduler prüft für jede Task, ob
ihre Zeit gekommen ist, führt sie bei Bedarf aus und plant den nächsten Lauf. Eine neue
Aufgabe hinzuzufügen heißt: eine Zeile in die Tabelle schreiben. So wächst das Gerät, ohne
dass die Struktur zerfällt.

\begin{hinweis}[Der Zeitvergleich mit dem Überlauf-Trick]
Beachten Sie \texttt{(uint16\_t)(jetzt - naechster) < 0x8000}. Dieser Vergleich bleibt
\emph{auch dann korrekt, wenn der Millisekundenzähler überläuft} (nach 65{,}5\,s bei
16\,Bit). Die vorzeichenlose Differenz ,,wickelt sich`` sauber um den Überlauf (Kapitel 11),
und das obere Bit (\texttt{< 0x8000}) unterscheidet ,,schon fällig`` von ,,noch nicht``. Ein
naiver Vergleich \texttt{jetzt >= naechster} würde beim Überlauf eine Task entweder
auslassen oder dauernd feuern. Dieser kleine Trick ist der Unterschied zwischen einem
Scheduler, der ewig läuft, und einem, der minütlich stolpert.
\end{hinweis}

## Zustandsautomaten als Tasks

Was, wenn eine Task doch einen mehrstufigen Ablauf hat --- etwa ,,CS ziehen, warten, Byte
senden, CS lösen``? Sie darf nicht warten. Die Lösung verbindet zwei Muster dieses Buches:
Jede Task ist ein *Zustandsautomat* (Kapitel 51). Sie merkt sich in einer statischen
Variablen, *wo* sie steht, tut bei jedem Aufruf *einen Schritt* und kehrt sofort zurück:

```c
void sensor_task(void) {
    static enum { RUHE, GESTARTET, WARTE } zustand = RUHE;
    switch (zustand) {
    case RUHE:      messung_starten();  zustand = GESTARTET; break;
    case GESTARTET: if (messung_laeuft()) break; zustand = WARTE; break;
    case WARTE:     wert = messung_lesen(); zustand = RUHE;  break;
    }
}
```

Statt zu *warten*, bis die Messung fertig ist, *prüft* die Task bei jedem Aufruf und kehrt
zurück, wenn es noch nicht so weit ist. So teilt sie den Kern mit allen anderen, obwohl ihr
Ablauf über viele Durchläufe reicht. Dieses ,,Automat-als-Task`` ist das Arbeitspferd
nichtblockierender Firmware.

\begin{aufgabe}[Blockierend in nichtblockierend verwandeln]
Diese Task blockiert: \texttt{void blink()\{ led\_an(); hal\_delay\_ms(500); led\_aus();
hal\_delay\_ms(500); \}}. Schreiben Sie sie so um, dass sie in einem kooperativen Scheduler
läuft --- also bei jedem Aufruf sofort zurückkehrt und trotzdem alle 500\,ms umschaltet.
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
void blink(void) {
    static uint16_t letzter = 0;
    static uint8_t  an = 0;
    uint16_t jetzt = millis();
    if ((uint16_t)(jetzt - letzter) >= 500) {
        letzter = jetzt;
        an = !an;
        if (an) { led_an(); } else { led_aus(); }
    }
    /* kehrt sofort zurück -- kein delay! */
}
\end{verbatim}
Der Trick ist der Ersatz des \texttt{delay} durch einen \emph{Zeitvergleich mit
statischem Merker}: Die Task schaut bei jedem Aufruf nach, ob seit dem letzten Umschalten
500\,ms vergangen sind, und kehrt sonst sofort zurück. \texttt{static} bewahrt den Zustand
über die Aufrufe hinweg (die Variablen leben weiter, obwohl die Funktion endet). So blinkt
die LED exakt wie vorher, aber die Task blockiert nie --- die anderen Tasks laufen
dazwischen ungestört. Diese Umwandlung ,,\texttt{delay} $\to$ Zeitvergleich + statischer
Zustand`` ist \emph{die} Kernkompetenz für kooperative Firmware; wer sie beherrscht, baut
Geräte, die hundert Dinge scheinbar gleichzeitig tun.
\end{loesung}

Mit dem kooperativen Scheduler haben wir viele Aufgaben auf einen Kern gebracht --- durch
Höflichkeit statt Gewalt. Manchmal aber ist der Kern einfach zu langsam oder zu beschäftigt,
um einen Datenstrom zu bedienen. Dann hilft ein stiller Helfer, der Daten bewegt, ohne die
CPU auch nur zu fragen: der DMA. Ihm gilt das nächste Kapitel.
