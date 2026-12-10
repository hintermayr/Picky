\part{Werkstätten: Projekte von Anfang bis Ende}

# 35 Werkstatt: Lauflicht mit Entprellung

\epigraph{„Das erste richtige Projekt ist das, bei dem zum ersten Mal mehrere Dinge zugleich stimmen müssen.“}{--- Mammut}

Der sechste Teil ist die Werkstatt. Hier fließt alles Gelernte in richtige Projekte
zusammen. Wir beginnen mit einem Klassiker, der GPIO, Timer und sauberes Entprellen
vereint: ein *Lauflicht*, dessen Richtung ein Taster umschaltet. Klein genug, um es
ganz zu überblicken --- groß genug, um zu zeigen, wie nebenläufige Aufgaben ohne
Blockieren zusammenspielen.

## Das Ziel

Acht LEDs an Port B. Eine davon leuchtet und wandert im Takt weiter --- ein
Lauflicht. Ein Taster an RA0 kehrt bei jedem *sauberen* Druck die Laufrichtung um. Die
beiden Aufgaben --- Licht wandern lassen und Taster überwachen --- dürfen sich nicht
gegenseitig blockieren. Also: Timer statt `delay`, Flankenerkennung mit Entprellung
statt naivem Pollen.

## Die Entprellung verstehen

Erinnern wir uns an Kapitel 19: Ein mechanischer Taster *prellt*. Beim Drücken
schließt und öffnet der Kontakt in wenigen Millisekunden mehrfach, bevor er ruht. Wer
roh auf die Flanke reagiert, zählt einen Druck als viele.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, yscale=0.8]
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (9,0) node[right]{Zeit};
  \node[anchor=east, pickyGray] at (-0.1,1) {Pegel};
  % prellendes Signal
  \draw[pickyAccent, line width=1pt]
    (0,1) -- (2,1) -- (2,0) -- (2.3,0) -- (2.3,1) -- (2.5,1) -- (2.5,0)
    -- (2.8,0) -- (2.8,1) -- (3.0,1) -- (3.0,0) -- (7,0) -- (7,1) -- (9,1);
  \draw[pickyGray, dashed] (2,-0.3) -- (2,1.3);
  \draw[pickyGray, dashed] (3.0,-0.3) -- (3.0,1.3);
  \node[pickyAccentD, font=\scriptsize, anchor=south] at (2.5,1.3) {Prellen};
  \node[pickyGray, font=\scriptsize, anchor=north] at (5,-0.1) {stabil gedrückt};
\end{tikzpicture}
\caption{Ein prellender Taster: Beim Drücken zappelt der Pegel, bevor er ruht. Die
Entprellung wartet, bis Ruhe eingekehrt ist.}
\end{figure}

Die einfachste robuste Entprellung: Reagiere auf eine Flanke, und *ignoriere* dann für
eine kurze Sperrzeit (etwa 20 ms) jede weitere --- lange genug, dass das Prellen
vorbei ist. Das lässt sich ohne Blockieren mit einem Zeitstempel lösen.

## Das vollständige Programm

```c
#include "hal.h"

#define LED_PORT  B           /* acht LEDs an Port B */
#define TASTE     A, 0        /* Taster an RA0, gegen Masse */
#define ENTPRELL_MS 20

int main(void)
{
    /* --- Einrichten --- */
    TRISB = 0x00;             /* Port B komplett Ausgang */
    HAL_PIN_INPUT(TASTE);
    HAL_PIN_PULLUP(TASTE);
    hal_timer0_init_ms(120);  /* Lauflicht-Takt: alle 120 ms weiterrücken */

    uint8_t pos = 0;          /* welche LED leuchtet (0..7) */
    int8_t  richtung = 1;     /* +1 = aufwärts, -1 = abwärts */
    uint8_t taste_vorher = 1; /* Taster war los */
    uint16_t sperre = 0;      /* Entprell-Sperre, in Timer-Ticks */

    HAL_WREG(LED_PORT) = (1u << pos);

    /* --- Hauptschleife --- */
    for (;;) {
        /* Aufgabe 1: Lauflicht weiterrücken */
        if (hal_timer0_expired()) {
            pos = (uint8_t)((pos + richtung) & 7u);   /* 0..7, wickelt um */
            HAL_WREG(LED_PORT) = (1u << pos);         /* nur diese LED an */
            if (sperre > 0) sperre--;                 /* Sperre herunterzählen */
        }

        /* Aufgabe 2: Taster entprellt auswerten */
        uint8_t taste_jetzt = HAL_PIN_READ(TASTE);
        if (taste_vorher == 1 && taste_jetzt == 0 && sperre == 0) {
            richtung = (int8_t)-richtung;   /* Richtung umkehren */
            sperre = ENTPRELL_MS / 120 + 1; /* kurz sperren (grob) */
        }
        taste_vorher = taste_jetzt;
    }
}
```

## Die Beschreibung, Zeile für Zeile

Im Einrichtungsteil macht `TRISB = 0x00` alle acht Beine von Port B zu Ausgängen auf
einmal (Kapitel 19) --- für die LEDs. Der Taster wird Eingang mit Pull-up. Der Timer 0
wird auf 120 ms gestellt: das Tempo, in dem das Licht weiterrückt.

Die Zustandsvariablen tragen das Gedächtnis des Programms: `pos` sagt, welche LED
leuchtet; `richtung` ist +1 oder −1; `taste_vorher` merkt den letzten Tasterzustand für
die Flankenerkennung (Kapitel 19); `sperre` ist der Entprell-Zähler.

In der Hauptschleife stehen zwei unabhängige Aufgaben nebeneinander, keine blockiert
die andere (Kapitel 21). **Aufgabe 1** läuft nur, wenn der Timer abgelaufen ist: Sie
rückt `pos` um `richtung` weiter. Das `& 7u` ist der Clou --- es hält `pos` im Bereich
0…7 und lässt es sauber umwickeln (von 7 zurück auf 0, von 0 auf 7), weil 8 eine
Zweierpotenz ist (Kapitel 12). Dann leuchtet mit `(1u << pos)` genau die neue LED.
**Aufgabe 2** liest in *jeder* Runde den Taster und prüft auf die fallende Flanke ---
aber nur, wenn die Entprell-Sperre abgelaufen ist (`sperre == 0`). Beim echten Druck
kehrt sie die Richtung um und setzt die Sperre neu.

\begin{hinweis}[Warum die Sperre in Timer-Ticks zählt]
Wir koppeln die Entprell-Sperre bewusst an den Timer-Takt, nicht an ein
\texttt{hal\_delay\_ms}. So bleibt die Schleife jederzeit reaktiv: Statt zu
\emph{warten}, zählen wir die Sperre bei jedem Timer-Tick herunter. Das ist dieselbe
Idee wie in Kapitel 21 --- Zeit vergeht nebenbei, die Schleife dreht frei. Für eine
feinere Entprellung nähme man einen eigenen schnellen Timer; hier genügt die grobe
Kopplung an den Lauflicht-Takt.
\end{hinweis}

\begin{werkstatt}[Erweiterung: Geschwindigkeit per zweitem Taster]
Bauen Sie das Programm aus und lösen Sie es anschließend:
\begin{enumerate}
  \item Ein zweiter Taster an RA1 soll das Lauflicht schneller/langsamer machen.
  \item Wie ändern Sie den Timer zur Laufzeit --- und wie entprellen Sie den zweiten
        Taster, ohne den Code zu verdoppeln?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
Der Schlüssel ist, die Taster-Auswertung in eine \emph{Funktion} zu ziehen (Kapitel
14), statt sie zu kopieren:

\begin{verbatim}
uint8_t flanke(uint8_t jetzt, uint8_t *vorher, uint16_t *sperre)
{
    uint8_t treffer = (*vorher == 1 && jetzt == 0 && *sperre == 0);
    if (treffer) *sperre = ENTPRELL_TICKS;
    *vorher = jetzt;
    return treffer;
}
\end{verbatim}

Diese Funktion kapselt Flankenerkennung \emph{und} Entprellung und nimmt ihren
Zustand per Zeiger entgegen (Kapitel 15), sodass jeder Taster seinen eigenen behält.
In der Hauptschleife ruft man sie zweimal auf --- einmal je Taster. Für die
Geschwindigkeit hält man eine Variable \texttt{tempo\_ms} und ruft bei einem Druck des
zweiten Tasters erneut \texttt{hal\_timer0\_init\_ms(tempo\_ms)} mit verändertem Wert.
So wächst das Programm um ein Merkmal, ohne dass sich Code wiederholt --- genau die
Ordnung, die Funktionen stiften (Kapitel 14). Das ist der Moment, in dem aus
Herumprobieren \emph{Konstruktion} wird.
\end{loesung}

Das Lauflicht vereint GPIO, Timer und Entprellung zu einem ersten echten System.
Als Nächstes geben wir dem Gerät eine Stimme und ein Ohr zum PC: Wir bauen eine
serielle Konsole mit einem kleinen Kommando-Interpreter --- das Werkzeug, mit dem man
später jedes Projekt steuert und beobachtet.
