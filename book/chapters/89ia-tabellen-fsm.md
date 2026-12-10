# 89ia Tabellengetriebene Zustandsautomaten

\epigraph{„Ein Zustandsautomat in Code ist eine Treppe aus if. Ein Zustandsautomat in einer Tabelle ist eine Landkarte.“}{--- Mammut}

Zustandsautomaten (Kapitel 51) sind das Rückgrat nichtblockierender Firmware --- ein Verhalten in
benannte *Zustände* und *Übergänge* zerlegt. Der übliche Weg, sie zu schreiben, ist eine
`switch`-Anweisung je Zustand. Das ist für kleine Automaten gut, wird aber bei vielen Zuständen
unübersichtlich. Dieses Kapitel zeigt die elegantere Variante: den Automaten als *Tabelle* --- eine
direkte Anwendung des Nachschlagetabellen-Prinzips aus dem vorigen Kapitel auf das *Verhalten*
selbst.

## Von der switch-Treppe zur Tabelle

Ein Zustandsautomat ist im Kern eine Regel: *In Zustand Z, bei Ereignis E, gehe nach Zustand Z' und
tue A.* Als `switch` geschrieben, verteilt sich diese Regel auf viele Fälle; als *Tabelle* steht sie
an einem Ort --- eine Zeile je Übergang:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \tikzstyle{st}=[draw, circle, minimum size=11mm, fill=codeBg]
  \node[st] (idle) {RUHE};
  \node[st, right=22mm of idle] (run) {LÄUFT};
  \draw[->, pickyAccentD, thick] (idle) to[bend left=25] node[above, font=\scriptsize]{Start / Motor an} (run);
  \draw[->, pickyGray, thick] (run) to[bend left=25] node[below, font=\scriptsize]{Stop / Motor aus} (idle);
  \draw[->, pickyGray] (run) to[loop above] node[above, font=\scriptsize]{Tick / regeln} (run);
\end{tikzpicture}
\caption{Ein kleiner Automat als Diagramm: Kreise sind Zustände, Pfeile Übergänge mit »Ereignis / Aktion«. Genau diese Pfeile werden zu Tabellenzeilen.}
\end{figure}

Jeder Pfeil im Diagramm wird zu einer Tabellenzeile. Das ist der Clou: Das *Diagramm*, das man
ohnehin zeichnet, übersetzt sich fast eins zu eins in die Tabelle.

## Der Automat als Daten

```c
typedef enum { RUHE, LAEUFT, N_ZUSTAENDE } zustand_t;
typedef enum { EV_START, EV_STOP, EV_TICK, N_EVENTS } event_t;

typedef struct {
    zustand_t folge;        /* Zielzustand                 */
    void (*aktion)(void);   /* beim Übergang auszuführen    */
} uebergang_t;

/* Die ganze Logik in EINER Tabelle: [Zustand][Ereignis] */
static const uebergang_t tabelle[N_ZUSTAENDE][N_EVENTS] = {
    /*            EV_START              EV_STOP             EV_TICK            */
    [RUHE]   = { {LAEUFT, motor_an},   {RUHE,   NULL},     {RUHE,   NULL}     },
    [LAEUFT] = { {LAEUFT, NULL},       {RUHE,   motor_aus},{LAEUFT, regeln}   },
};

static zustand_t z = RUHE;

/* Ein Ereignis verarbeiten: Tabelle nachschlagen, Aktion, Zustand wechseln */
void fsm_ereignis(event_t ev) {
    const uebergang_t *u = &tabelle[z][ev];
    if (u->aktion) { u->aktion(); }   /* Aktion ausführen, falls vorhanden */
    z = u->folge;                     /* in den Zielzustand wechseln       */
}
```

Die *gesamte* Logik steht in `tabelle[][]` --- jede Zelle sagt, wohin man geht und was man tut. Die
Verarbeitungsfunktion `fsm_ereignis` ist winzig und *ändert sich nie*, egal wie komplex der Automat
wird: Sie schlägt nur `[Zustand][Ereignis]` nach, führt die Aktion aus und wechselt den Zustand.

\begin{hinweis}[Wann Tabelle, wann switch?]
Die Tabelle glänzt bei \emph{vielen} Zuständen und Ereignissen: Sie hält die Logik an einem Ort,
macht Lücken sichtbar (eine leere Zelle fällt auf) und trennt das \emph{Was} (die Daten in der
Tabelle) sauber vom \emph{Wie} (die eine Verarbeitungsfunktion). Für einen \emph{kleinen} Automaten
mit zwei, drei Zuständen ist ein \texttt{switch} dagegen oft lesbarer und braucht kein Gerüst aus
Structs und Funktionszeigern. Die Faustregel: wenige Zustände → \texttt{switch}; viele, oder ein
Automat, der oft wächst → Tabelle. Beide beschreiben dasselbe Diagramm (Kapitel 51) --- nur die
Darstellung im Code unterscheidet sich.
\end{hinweis}

\begin{aufgabe}[Einen Übergang ergänzen]
Der Automat oben soll einen dritten Zustand \texttt{FEHLER} bekommen: Aus \texttt{LAEUFT} führt ein
neues Ereignis \texttt{EV\_UEBERSTROM} nach \texttt{FEHLER} (Aktion \texttt{not\_aus}); in
\texttt{FEHLER} bringt nur \texttt{EV\_START} wieder nach \texttt{RUHE} (Aktion \texttt{reset}), alle
anderen Ereignisse bleiben in \texttt{FEHLER}. Welche Änderungen an \emph{Tabelle} und \emph{Code}
sind nötig --- und warum ist das bei der Tabellenform so übersichtlich?
\end{aufgabe}

\begin{loesung}
\textbf{Änderungen:} \textbf{(1)} Den Zustand und das Ereignis in die \texttt{enum}s aufnehmen:
\texttt{FEHLER} zu \texttt{zustand\_t}, \texttt{EV\_UEBERSTROM} zu \texttt{event\_t} (jeweils vor dem
abschließenden \texttt{N\_...}, damit die Zählmarke stimmt). \textbf{(2)} Die Tabelle erweitern --- sie
hat nun \texttt{N\_ZUSTAENDE} $\times$ \texttt{N\_EVENTS} Zellen. Man ergänzt die Spalte
\texttt{EV\_UEBERSTROM} für alle Zustände (in \texttt{LAEUFT}: \texttt{\{FEHLER, not\_aus\}}; sonst
meist Verbleib im eigenen Zustand) und eine neue Zeile \texttt{[FEHLER]}, in der nur
\texttt{EV\_START} nach \texttt{\{RUHE, reset\}} führt und alle übrigen \texttt{\{FEHLER, NULL\}}
sind. \textbf{(3) Am Code \texttt{fsm\_ereignis} ändert sich \emph{nichts}} --- genau das ist der
Gewinn. \textbf{Warum so übersichtlich:} Die gesamte Erweiterung ist \emph{Daten}, keine neue
Programmlogik. Man liest das Zustandsdiagramm und trägt die neuen Pfeile als Zeilen/Spalten ein; die
Verarbeitungsfunktion bleibt unberührt. Eine vergessene Reaktion fällt sofort auf, weil die Zelle
dann leer (bzw.\ offensichtlich falsch) ist --- bei einer \texttt{switch}-Treppe müsste man jeden
\texttt{case} durchsuchen und könnte einen Fall leicht übersehen. \textbf{Die Lehre:} Die
Tabellenform verwandelt ,,Verhalten ändern`` in ,,Daten ändern`` --- sicherer, lokaler und direkt aus
dem Diagramm ablesbar. Genau dafür lohnt das anfängliche Gerüst aus Struct und Funktionszeiger-
Tabelle (Kapitel 51, 89i).
\end{loesung}

Tabellen können also sogar Verhalten steuern. Bisher ging es um Werte, die *feststehen* --- berechnet
oder nachgeschlagen. Manchmal aber braucht man das genaue Gegenteil: einen Wert, der *nicht*
vorhersehbar ist. Woher ein Mikrocontroller Zufall nimmt, klärt das nächste Kapitel.
