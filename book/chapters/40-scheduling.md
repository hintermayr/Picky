# 40 Werkstatt: ein kleiner Scheduler

\epigraph{„Wenn die Aufgaben mehr werden als die Finger an einer Hand, braucht die Hauptschleife einen Plan.“}{--- Mammut}

In den letzten Werkstätten liefen zwei, drei Aufgaben nebeneinander --- blinken, messen,
anzeigen. Das ging noch von Hand, mit ein paar Timer-Abfragen in der Hauptschleife.
Werden es mehr, wird die Schleife unübersichtlich. In dieser Werkstatt bauen wir
Ordnung hinein: einen winzigen *kooperativen Scheduler*, der mehrere Aufgaben in festen
Intervallen aufruft --- ohne Betriebssystem, in wenigen Zeilen.

## Die Idee: eine Tabelle von Aufgaben

Statt für jede Aufgabe von Hand einen Timer abzufragen, führen wir eine *Tabelle*: Jede
Aufgabe ist eine Funktion plus ihr Intervall plus der Zeitpunkt, wann sie wieder dran
ist. Der Scheduler läuft die Tabelle durch und ruft jede Aufgabe auf, deren Zeit
gekommen ist. Das ist *kooperativ*: Jede Aufgabe läuft kurz und gibt die Kontrolle
freiwillig zurück --- niemand wird unterbrochen (anders als bei Interrupts).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=3mm,
  row/.style={draw=pickyAccent, line width=0.6pt, fill=codeBg,
              minimum width=58mm, minimum height=7mm, align=left},
  head/.style={row, fill=pickyAccent!14, font=\sffamily\bfseries}]
  \node[head] (h) {Funktion\hfill Intervall\hfill naechster Lauf};
  \node[row, below=0pt of h] (r1) {blinke()\hfill 500 ms\hfill t=1500};
  \node[row, below=0pt of r1] (r2) {miss()\hfill 1000 ms\hfill t=2000};
  \node[row, below=0pt of r2] (r3) {anzeige()\hfill 250 ms\hfill t=1250};
\end{tikzpicture}
\caption{Die Aufgaben-Tabelle: Funktion, Intervall und der nächste fällige Zeitpunkt.
Der Scheduler ruft auf, wessen Zeit gekommen ist.}
\end{figure}

## Der Scheduler

Er braucht eine Zeitbasis: einen frei laufenden Millisekunden-Zähler, den ein
Timer-Interrupt hochzählt. Dann ist der Rest einfach.

```c
#include "hal.h"

volatile uint32_t ms_jetzt = 0;      /* von der Timer-ISR hochgezählt */

typedef void (*aufgabe_fn)(void);    /* Zeiger auf eine Aufgaben-Funktion */

typedef struct {
    aufgabe_fn fn;        /* was zu tun ist          */
    uint16_t   intervall; /* alle wie viele ms       */
    uint32_t   faellig;   /* wann das nächste Mal     */
} aufgabe_t;

static void blinke(void)  { HAL_PIN_TOGGLE(B, 0); }
static void messen(void)  { /* ADC lesen ... */ }
static void anzeige(void) { /* Display aktualisieren ... */ }

static aufgabe_t plan[] = {
    { blinke,  500, 0 },
    { messen, 1000, 0 },
    { anzeige, 250, 0 },
};
#define N_AUFGABEN (sizeof(plan) / sizeof(plan[0]))

static void scheduler(void)
{
    for (uint8_t i = 0; i < N_AUFGABEN; i++) {
        if ((int32_t)(ms_jetzt - plan[i].faellig) >= 0) {   /* Zeit gekommen? */
            plan[i].faellig = ms_jetzt + plan[i].intervall; /* nächsten Termin setzen */
            plan[i].fn();                                   /* Aufgabe ausführen */
        }
    }
}

int main(void)
{
    HAL_PIN_OUTPUT(B, 0);
    /* ... Timer-ISR einrichten, die ms_jetzt jede Millisekunde erhöht ... */
    hal_interrupt_global_enable();
    for (;;) {
        scheduler();     /* die Hauptschleife tut nur noch das */
    }
}
```

## Die Beschreibung im Detail

Der Kern ist der *Funktionszeiger* `aufgabe_fn`. Die Zeile `typedef void
(*aufgabe_fn)(void)` definiert einen Typ: „Zeiger auf eine Funktion, die nichts nimmt
und nichts zurückgibt“. Damit kann eine `struct` eine Funktion *speichern* wie einen
Wert --- das ist der Schlüssel, der die Tabelle möglich macht. Jeder Eintrag `aufgabe_t`
hält drei Dinge: *was* zu tun ist (`fn`), *wie oft* (`intervall`) und *wann als
Nächstes* (`faellig`).

Das Array `plan[]` ist die Tabelle, und `N_AUFGABEN` berechnet ihre Länge mit dem
klassischen Idiom `sizeof(plan) / sizeof(plan[0])` --- Gesamtgröße geteilt durch die
Größe eines Eintrags. So muss man die Zahl der Aufgaben nirgends von Hand pflegen; fügt
man eine Zeile hinzu, stimmt alles automatisch.

Der `scheduler` läuft die Tabelle durch und prüft für jede Aufgabe, ob ihre Zeit
gekommen ist. Beachten Sie den Vergleich `(int32_t)(ms_jetzt - plan[i].faellig) >= 0` ---
das ist die *überlaufsichere* Zeitrechnung aus Kapitel 11! Weil `ms_jetzt`
irgendwann über seine 32 Bit hinausläuft, darf man nicht `ms_jetzt >= faellig`
schreiben; die *Differenz*, als vorzeichenbehaftete Zahl gelesen, bleibt dagegen auch
über den Überlauf hinweg korrekt. Ist die Zeit da, setzt der Scheduler den nächsten
Termin und ruft die Funktion über ihren Zeiger auf.

\begin{hinweis}[Kooperativ heißt: jede Aufgabe muss kurz sein]
Dieser Scheduler unterbricht nichts --- er ruft eine Aufgabe auf und wartet, bis sie
\emph{von selbst} zurückkehrt. Blockiert eine Aufgabe (ein \texttt{hal\_delay\_ms},
eine Endlosschleife), stehen \emph{alle} anderen still. Die eiserne Regel lautet
darum: Jede Aufgabe tut ihr bisschen und kehrt sofort zurück --- wie die ISRs aus
Kapitel 22, nur im Hauptprogramm. Wer das durchhält, bekommt mit zwanzig Zeilen ein
System, das ein Dutzend Dinge scheinbar gleichzeitig tut.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Eine Aufgabe zur Laufzeit abschalten]
Erweitern Sie den Scheduler so, dass man einzelne Aufgaben an- und abschalten kann
(etwa die Anzeige, um Strom zu sparen), ohne sie aus der Tabelle zu löschen.
\end{werkstatt}

\begin{loesung}
Man gibt jedem Eintrag ein \texttt{aktiv}-Flag und prüft es im Scheduler:

\begin{verbatim}
typedef struct {
    aufgabe_fn fn;
    uint16_t   intervall;
    uint32_t   faellig;
    uint8_t    aktiv;        /* 1 = läuft, 0 = ruht */
} aufgabe_t;

/* im scheduler, vor der Zeitprüfung: */
if (!plan[i].aktiv) continue;    /* ruhende Aufgabe überspringen */
\end{verbatim}

Zum Abschalten setzt man \texttt{plan[i].aktiv = 0}, zum Einschalten 1 (und am besten
\texttt{faellig = ms\_jetzt + intervall}, damit sie nicht sofort nachholt).

\textbf{Warum das elegant ist:} Die Aufgabe bleibt in der Tabelle, mit ihrem Intervall
und ihrem Code --- nur ihr \emph{Zustand} ändert sich. Man könnte über die serielle
Konsole aus Kapitel 36 ein Kommando \texttt{display off} einführen, das genau dieses
Flag umlegt. So wächst das Gerät zu einem steuerbaren System: Aufgaben, die man zur
Laufzeit zu- und abschaltet, eine Konsole zum Bedienen, ein Scheduler, der alles im
Takt hält. Das ist, im Kleinen, die Architektur, nach der auch große eingebettete
Systeme gebaut sind.
\end{loesung}

Mit dem Scheduler haben wir das organisatorische Rückgrat für Geräte mit vielen
Aufgaben. Als vorletzte Werkstatt bauen wir ein Gerät, das Daten nicht nur verarbeitet,
sondern über die Zeit *sammelt* und bewahrt --- einen Datenlogger. Er vereint ADC,
Zeit, nichtflüchtigen Speicher und saubere Datenhaltung.
