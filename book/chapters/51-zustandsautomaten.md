\part{Fortgeschrittene Firmware-Techniken}

# 51 Zustandsautomaten: Ordnung im Ablauf

\epigraph{„Ein Programm, das nicht weiß, in welchem Zustand es ist, weiß gar nichts.“}{--- Mammut}

Bis hierher haben unsere Programme meist geradeaus gearbeitet: einlesen, rechnen,
ausgeben, wiederholen. Doch echte Geräte verhalten sich *situationsabhängig*. Ein
Türöffner reagiert anders, je nachdem, ob er verriegelt, entriegelt oder im Fehler
ist. Ein Messgerät zeigt mal Rohwerte, mal Mittelwerte, mal ein Menü. Diese „Je
nachdem“-Logik sauber zu fassen ist die Aufgabe des *endlichen Zustandsautomaten* ---
auf Englisch *finite state machine*, kurz FSM. Er ist das vielleicht wichtigste
Entwurfsmuster der Firmware, und dieses Kapitel macht ihn zu Ihrem Werkzeug.

## Warum Automaten statt Flaggen

Der naive Weg, situationsabhängiges Verhalten zu bauen, ist ein Gestrüpp von
Wahrheitswerten: `ist_verriegelt`, `taste_war_gedrueckt`, `fehler_aktiv` --- und dann
`if`-Ketten, die all diese Flaggen abfragen. Das funktioniert für zwei, drei Fälle und
wird danach zum Albtraum. Jede neue Bedingung verdoppelt die Zahl der Kombinationen,
von denen die meisten gar nicht vorkommen dürfen, aber trotzdem bedacht werden müssen.

Ein Zustandsautomat kehrt den Gedanken um: Statt vieler unabhängiger Flaggen gibt es
*einen* Zustand, der immer genau einen von endlich vielen Werten annimmt. Übergänge
zwischen Zuständen geschehen nur auf bestimmte *Ereignisse* hin. Damit ist zu jeder
Zeit glasklar, wo das Programm steht und was als Nächstes passieren darf.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=22mm,
  zu/.style={draw=pickyAccentD, line width=0.9pt, circle, fill=pickyAccent!12,
             minimum size=15mm, align=center, inner sep=1pt},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[zu] (idle) {Ruhe};
  \node[zu, right=of idle] (run) {Lauf};
  \node[zu, below=16mm of run] (err) {Fehler};
  \draw[arr] (idle) to[bend left=15] node[above]{Start} (run);
  \draw[arr] (run) to[bend left=15] node[below]{Stop} (idle);
  \draw[arr] (run) -- node[right]{Störung} (err);
  \draw[arr] (err) to[bend left=20] node[left]{Reset} (idle);
\end{tikzpicture}
\caption{Ein kleiner Automat: drei Zustände, vier erlaubte Übergänge --- mehr gibt es nicht.}
\end{figure}

## Der Automat in C

In C baut man einen Zustandsautomaten mit einer Aufzählung für die Zustände und einer
`switch`-Anweisung, die je Zustand entscheidet. Nehmen wir den Türöffner:

```c
typedef enum { S_VERRIEGELT, S_ENTRIEGELT, S_FEHLER } zustand_t;
typedef enum { E_KEINS, E_KARTE_OK, E_TASTE, E_TIMEOUT, E_STOERUNG } ereignis_t;

static zustand_t zustand = S_VERRIEGELT;

void tuer_schritt(ereignis_t e) {
    switch (zustand) {
    case S_VERRIEGELT:
        if (e == E_KARTE_OK) {           /* gültige Karte -> auf */
            relais_oeffnen();
            zustand = S_ENTRIEGELT;
        } else if (e == E_STOERUNG) {
            zustand = S_FEHLER;
        }
        break;

    case S_ENTRIEGELT:
        if (e == E_TIMEOUT || e == E_TASTE) {  /* Zeit um oder Taste -> zu */
            relais_schliessen();
            zustand = S_VERRIEGELT;
        } else if (e == E_STOERUNG) {
            zustand = S_FEHLER;
        }
        break;

    case S_FEHLER:
        if (e == E_TASTE) {              /* nur bewusster Reset bringt zurück */
            zustand = S_VERRIEGELT;
        }
        break;
    }
}
```

Lesen Sie die Struktur wie eine Tabelle: Zeilen sind Zustände, in jeder Zeile steht,
welche Ereignisse etwas bewirken und wohin sie führen. Alles, was *nicht* dasteht,
geschieht bewusst nicht --- der Automat ignoriert es. Das ist seine Stärke: Er macht
das Erlaubte sichtbar und das Verbotene unmöglich.

\begin{hinweis}[Trennen Sie Ereignisse von der Maschine]
Beachten Sie, dass \texttt{tuer\_schritt} die Hardware nicht \emph{abfragt}, sondern
ein fertiges Ereignis \emph{entgegennimmt}. Woher das Ereignis kommt --- ein gedrückter
Taster, ein abgelaufener Timer, eine empfangene Karte --- ist nicht seine Sorge. Diese
Trennung (Ereignisse erzeugen \emph{außen}, Zustand ändern \emph{innen}) macht den
Automaten testbar: Man kann ihm Ereignisfolgen vorspielen, ganz ohne Hardware.
\end{hinweis}

## Der Takt des Automaten

Wer treibt den Automaten an? In einer Firmware ohne Betriebssystem tut das die
Hauptschleife. Sie sammelt Ereignisse und ruft den Schritt auf:

```c
int main(void) {
    hardware_init();
    for (;;) {
        ereignis_t e = ereignis_holen();   /* Taster, Timer, UART ... */
        tuer_schritt(e);
        wachhund_bedienen();               /* Kapitel 28 */
    }
}
```

`ereignis_holen` ist die Brücke zur Außenwelt: Es liest Taster (entprellt, Kapitel 35),
prüft abgelaufene Timer (Kapitel 21) und gibt das höchstpriore Ereignis zurück --- oder
`E_KEINS`, wenn nichts anliegt. Der Automat bekommt so in jedem Durchlauf genau eine
klar benannte Nachricht und reagiert darauf.

## Mealy oder Moore --- wo die Aktion sitzt

Die Lehrbücher unterscheiden zwei Bauarten. Beim *Moore*-Automaten hängt die Ausgabe
nur vom Zustand ab (beim Betreten eines Zustands geschieht etwas). Beim *Mealy*-Automaten
hängt sie vom Zustand *und* vom Ereignis ab (die Aktion sitzt am Übergang). In der
Praxis mischt man beides pragmatisch. Wichtig ist nur die Disziplin: Jede Aktion gehört
an eine klar benannte Stelle --- entweder „beim Eintritt in Zustand X“ oder „beim
Übergang auf Ereignis Y“ --- und nirgendwo sonst. So bleibt nachvollziehbar, *warum*
das Relais gerade klickte.

\begin{aufgabe}[Einen Automaten entwerfen]
Entwerfen Sie den Zustandsautomaten für eine Ampel mit Fußgängertaster: Grün für
Autos (Standard), auf Tastendruck nach einer Wartezeit Gelb, dann Rot für Autos /
Grün für Fußgänger, dann zurück. Zeichnen Sie das Zustandsdiagramm (Zustände als
Kreise, Übergänge als Pfeile mit Ereignis) und benennen Sie für jeden Übergang das
auslösende Ereignis. Welche Ereignisse braucht der Automat, und woher kommen sie?
\end{aufgabe}

\begin{loesung}
Vier Zustände genügen: \texttt{AUTO\_GRUEN}, \texttt{AUTO\_GELB},
\texttt{FUSS\_GRUEN}, \texttt{AUTO\_GELBROT} (das kurze Rot-Gelb vor Grün). Ereignisse:
\texttt{E\_TASTE} (Fußgänger drückt) und \texttt{E\_TIMEOUT} (ein Timer läuft ab). Der
Tastendruck wirkt nur in \texttt{AUTO\_GRUEN} --- er merkt sich einen Wunsch und startet
den Timer; alle weiteren Übergänge laufen auf \texttt{E\_TIMEOUT}. Die Ereignisse
kommen aus genau zwei Quellen: dem entprellten Taster (Kapitel 35) und einem
HAL-Timer (\texttt{hal\_timer0\_expired}, Kapitel 21). Der springende Punkt: Der
Tastendruck \emph{während} der Fußgängerphase wird schlicht ignoriert, weil im
Zustandsdiagramm dafür kein Übergang existiert --- kein Sonderfall, keine Flagge,
einfach kein Pfeil.
\end{loesung}

Der Zustandsautomat gibt dem Ablauf Ordnung. Doch er lebt von Ereignissen, die
rechtzeitig und verlustfrei bei ihm ankommen --- gerade wenn sie schneller eintreffen,
als die Schleife sie verarbeitet. Dafür braucht es einen Puffer, der zwischen schnellem
Erzeuger und ruhigem Verbraucher vermittelt. Ihm, dem Ringpuffer, gilt das nächste
Kapitel.
