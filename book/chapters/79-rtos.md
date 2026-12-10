# 79 Wenn ein RTOS sich lohnt

\epigraph{„Ein Betriebssystem ist eine Wette: dass die Ordnung, die es schenkt, mehr wert ist als die Einfachheit, die es nimmt.“}{--- Mammut}

Durch das ganze Buch lief die Firmware *bare metal* --- ohne Betriebssystem, in einer
kooperativen Schleife (Kapitel 67). Für die allermeisten Geräte ist das genau richtig:
einfach, durchschaubar, sparsam. Doch es gibt einen Punkt, an dem ein Projekt so groß und
seine Zeitanforderungen so streng werden, dass ein echtes *Echtzeit-Betriebssystem* (RTOS) sich
lohnt. Dieses Kapitel zeigt, was ein RTOS bietet, was es kostet --- und wie man ehrlich
entscheidet, ob man eines braucht.

## Was ein RTOS bietet: echte Tasks

Der kooperative Scheduler verlangt, dass jede Task *freiwillig* und *schnell* zurückkehrt
(Kapitel 67). Ein RTOS kehrt das um: Es gibt *präemptives Multitasking*. Jede Task ist eine
eigene Endlosschleife mit eigenem Stapel, und ein Timer-Interrupt *unterbricht* sie, um einer
anderen den Kern zu geben --- auch mitten im Code, auch während sie ,,wartet``.

```c
/* eine RTOS-Task darf blockieren -- das RTOS schaltet derweil um */
void sensor_task(void *arg) {
    for (;;) {
        uint16_t wert = sensor_lesen();
        queue_senden(mess_queue, &wert);
        rtos_delay(100);        /* 100 ms "schlafen" -- gibt den Kern frei! */
    }
}
```

Das `rtos_delay(100)` sieht aus wie das verbotene `hal_delay_ms` --- ist aber grundverschieden:
Es *blockiert nur diese Task*; das RTOS nutzt die 100\,ms, um *andere* Tasks laufen zu lassen.
Das ist der große Gewinn: Man schreibt jede Task *geradlinig und blockierend*, als wäre sie
allein auf der Maschine, und das RTOS verwebt sie zu scheinbarer Gleichzeitigkeit.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.6]
  \draw[pickyGray,->] (0,0)--(8.5,0) node[right]{Zeit};
  \foreach \y/\n/\c in {2.4/A/pickyAccentD, 1.2/B/pickyAccent, 0/C/pickyGray} {
    \node[\c] at (-0.5,\y+0.3) {\n};
  }
  % Task A Bloecke
  \draw[pickyAccentD, line width=5pt] (0,2.7)--(1,2.7) (3,2.7)--(3.8,2.7) (6,2.7)--(6.7,2.7);
  \draw[pickyAccent,  line width=5pt] (1,1.5)--(2.2,1.5) (3.8,1.5)--(4.6,1.5) (6.7,1.5)--(7.4,1.5);
  \draw[pickyGray,    line width=5pt] (2.2,0.3)--(3,0.3) (4.6,0.3)--(6,0.3) (7.4,0.3)--(8.2,0.3);
  \node[pickyGray, font=\scriptsize] at (4,-0.7) {der Scheduler teilt die Zeit zwischen den Tasks auf};
\end{tikzpicture}
\caption{Präemptives Scheduling: Das RTOS schaltet im Takt (oder bei Blockieren) zwischen Tasks um --- jede glaubt, sie liefe allein.}
\end{figure}

## Die Werkzeuge: Queues, Semaphore, Mutexe

Weil Tasks nun *jederzeit* unterbrochen werden können, braucht es Werkzeuge, damit sie sich
nicht ins Gehege kommen --- die ein RTOS mitliefert:

- **Queue (Warteschlange):** der sichere Weg, Daten *zwischen* Tasks zu reichen. Eine Task legt
  ab, eine andere holt; das RTOS sorgt für die Absicherung (es ist ein geschützter Ringpuffer,
  Kapitel 52).
- **Semaphor:** signalisiert ein Ereignis von einer Task (oder ISR) an eine andere --- ,,ein
  Messwert ist da``, ,,die Taste wurde gedrückt``. Die wartende Task *schläft*, bis das Signal
  kommt.
- **Mutex:** schützt eine geteilte Ressource (etwa einen SPI-Bus), sodass immer nur *eine* Task
  sie benutzt. Wer ihn hält, hat exklusiven Zugriff; andere warten.

\begin{hinweis}[Das Preisschild des RTOS]
Ein RTOS ist nicht gratis. Es kostet \textbf{RAM} (jede Task braucht einen eigenen Stapel ---
auf einem PIC mit wenigen hundert Byte RAM oft untragbar), \textbf{Flash} (der Kern selbst
belegt Platz), \textbf{Rechenzeit} (das Umschalten kostet Takte) und --- am teuersten ---
\textbf{Komplexität}: Präemption bringt \emph{Wettlaufsituationen} (\emph{race conditions}) und
\emph{Verklemmungen} (\emph{deadlocks}), die man bare metal gar nicht haben kann. Man tauscht die
Einfachheit der kooperativen Schleife gegen die Mächtigkeit echter Tasks --- und muss dafür eine
ganze Klasse neuer, subtiler Fehler beherrschen.
\end{hinweis}

## Braucht Ihr Gerät ein RTOS?

Die ehrliche Antwort lautet für die meisten PIC-Projekte: *nein*. Ein RTOS lohnt, wenn mehrere
Dinge zusammenkommen:

- **Viele, unabhängige Aufgaben** mit *eigenen* Zeitanforderungen, die sich kooperativ nur
  schwer verweben lassen.
- **Harte Echtzeit:** Eine Aufgabe *muss* innerhalb einer festen Frist reagieren, auch wenn eine
  andere gerade lange rechnet --- das kann nur Präemption garantieren.
- **Genug Ressourcen:** ein größerer PIC (PIC24/dsPIC/PIC32) mit Kilobytes RAM. Auf einem
  PIC16 ist ein RTOS fast immer fehl am Platz.

Trifft das nicht zu, ist die kooperative Schleife mit zustandsbasierten Tasks (Kapitel 67) die
klügere Wahl: weniger Speicher, keine Race-Conditions, leicht zu testen (Kapitel 74). Das
bekannteste RTOS für Mikrocontroller ist *FreeRTOS*, das auch auf PIC24/dsPIC/PIC32 läuft; wer
es einsetzt, sollte es bewusst tun, nicht aus Gewohnheit.

\begin{hinweis}[Erst kooperativ, dann RTOS --- fast nie umgekehrt]
Ein guter Weg: Beginnen Sie \emph{kooperativ}. Zerlegen Sie das Gerät in zustandsbasierte Tasks
in einer Schleife (Kapitel 67). Stoßen Sie an eine echte Grenze --- eine harte Frist, die sich
nicht einhalten lässt, weil eine andere Task zu lange läuft ---, \emph{dann} ist der Moment für
ein RTOS gekommen, und Sie wissen genau, \emph{warum}. Umgekehrt --- mit einem RTOS beginnen,
weil es ,,professioneller`` klingt --- handelt man sich Komplexität ein, die das Projekt oft gar
nicht braucht. Die einfachste Lösung, die die Aufgabe erfüllt, ist die beste.
\end{hinweis}

\begin{aufgabe}[Kooperativ oder RTOS?]
Beurteilen Sie drei Geräte: (a) eine Wetterstation, die alle 10\,s misst, stündlich sendet und
ein Display aktualisiert; (b) eine Motorsteuerung, die alle 50\,µs einen Regelkreis bedienen
\emph{muss}, während sie nebenbei über CAN kommuniziert; (c) ein batteriebetriebener
Türsensor, der fast immer schläft. Welches rechtfertigt ein RTOS, welches nicht --- und warum?
\end{aufgabe}

\begin{loesung}
\textbf{(a) Wetterstation: kooperativ.} Alle Aufgaben sind \emph{langsam} und unkritisch
(Sekunden, Stunden); nichts hat eine harte Mikrosekunden-Frist. Eine kooperative Schleife mit
zeitgesteuerten Tasks (Kapitel 67) erledigt das mühelos --- ein RTOS wäre überdimensioniert und
verschwendete RAM. \textbf{(b) Motorsteuerung: RTOS (oder Interrupt-basiert).} Hier gibt es eine
\emph{harte Echtzeit}-Anforderung: Der 50-µs-Regelkreis darf \emph{nicht} warten, bis die
CAN-Kommunikation fertig ist. Das verlangt Präemption --- entweder ein RTOS, das den Regelkreis
als hochpriore Task führt, oder (oft die bessere Wahl bei \emph{einer} harten Aufgabe) den
Regelkreis in einem hochprioren \emph{Timer-Interrupt} und den Rest kooperativ. \textbf{(c)
Türsensor: kooperativ, minimal.} Er schläft fast immer (Kapitel 55) und tut beim Aufwachen eine
einzige Sache --- ein RTOS wäre hier geradezu absurd, es kostete nur Strom und Speicher für
nichts. Die Lehre: Ein RTOS rechtfertigt sich allein durch \emph{harte, konkurrierende
Echtzeit} bei \emph{ausreichenden Ressourcen} --- und selbst dann ist ein gut gesetzter Interrupt
oft die schlankere Antwort. ,,Viele Aufgaben`` allein genügt nicht; es muss ,,viele Aufgaben, die
sich kooperativ nicht verweben lassen`` sein.
\end{loesung}

Mit der Frage nach dem RTOS haben wir die Architektur der Firmware bis an ihre Grenze bedacht
--- von der schlichten Schleife bis zum präemptiven Kern. Damit schließt der Teil über Firmware
im Großen. Was bleibt, ist, das Gelernte in die Hände zu nehmen: Der folgende Anhang erweitert
die Aufgabensammlung um die Themen dieses und der vorangegangenen Teile.
