# 21 Timer: Zeit, die nebenbei vergeht

\epigraph{„Der Anfänger wartet auf die Zeit. Der Könner lässt sie für sich arbeiten.“}{--- Mammut}

Im letzten Kapitel haben wir mit `hal_delay_ms` gewartet --- und gesehen, dass Warten
die Maschine lähmt. In diesem Kapitel befreien wir uns davon. Ein *Timer* ist ein
Zählwerk in der Hardware, das von selbst im Takt hochzählt, während die CPU etwas
ganz anderes tut. Mit ihm kann Firmware mehrere Dinge scheinbar gleichzeitig
erledigen --- der erste große Schritt von der Spielerei zur ernsthaften Steuerung.

## Was ein Timer tut

Ein Timer ist im Grunde nur ein Register, das die Hardware bei jedem Takt (oder jedem
n-ten Takt) um eins erhöht --- ganz ohne Zutun der CPU. Läuft es über seine Breite
hinaus, beginnt es wieder bei null und setzt ein *Flag* (oder löst einen Interrupt
aus, dazu das nächste Kapitel). Dieses Überlaufen in festen Abständen ist der
Herzschlag, an dem sich Firmware orientiert.

Stellen Sie sich eine Sanduhr vor, die sich selbst umdreht: Sie rinnt durch, meldet
„fertig“, und beginnt von vorn --- während Sie etwas anderes tun und nur gelegentlich
hinsehen, ob sie schon durchgelaufen ist. Genau so benutzt man einen Timer.

## Timer mit der HAL

Die HAL bietet zwei Timer mit einer bewusst einfachen Schnittstelle:

```c
void    hal_timer0_init_ms(uint16_t ms);  /* Timer auf ein Intervall stellen */
uint8_t hal_timer0_expired(void);         /* 1, wenn das Intervall um ist     */
```

`hal_timer0_init_ms(100)` stellt den Timer so ein, dass er alle 100 Millisekunden
„fertig“ meldet. `hal_timer0_expired()` liefert 1, wenn seit dem letzten Mal 100 ms
vergangen sind --- und setzt sich dabei für das nächste Intervall zurück. Der Clou:
Zwischen den Abfragen läuft die Hauptschleife frei weiter. So blinkt eine LED, ohne
dass das Programm je stehenbleibt:

```c
#include "hal.h"
#define LED B, 0

int main(void)
{
    HAL_PIN_OUTPUT(LED);
    hal_timer0_init_ms(250);          /* alle 250 ms ein Takt */

    for (;;) {
        if (hal_timer0_expired()) {   /* ist das Intervall um? */
            HAL_PIN_TOGGLE(LED);      /* ja -> LED umschalten  */
        }
        /* ... hier bleibt Zeit für ALLES andere: Tasten, UART, Sensoren ... */
    }
}
```

Beschreiben wir den Unterschied zum Blink-Programm aus dem Prolog. Dort stand ein
`hal_delay_ms(500)` mitten in der Schleife --- eine halbe Sekunde Taubheit pro Runde.
Hier fragt `hal_timer0_expired()` nur *nach*, ob die Zeit um ist, und kehrt sofort
zurück, wenn nicht. Die Schleife dreht ungebremst weiter und kann in derselben Runde
noch zehn andere Dinge prüfen. Die LED blinkt trotzdem exakt im 250-ms-Takt, denn der
Timer zählt im Hintergrund, unabhängig davon, was die CPU gerade sonst tut.

\begin{hinweis}[Pollen statt blockieren]
Dieses Muster --- in der Hauptschleife regelmäßig \texttt{...\_expired()} abfragen ---
heißt \emph{Pollen} (engl.\ \emph{polling}). Es ist der einfachste Weg zu
nebenläufigem Verhalten: Mehrere Timer, jeder für eine Aufgabe, in einer Schleife
abgefragt. Eine LED blinkt mit Timer 0, ein Sensor wird mit Timer 1 alle 500\,ms
gelesen --- und beides geschieht scheinbar gleichzeitig, obwohl die CPU nur einen
Befehl zur Zeit ausführt. Erst wenn das Pollen zu grob oder zu spät wird, greift man
zu \emph{Interrupts} (nächstes Kapitel).
\end{hinweis}

## Wie aus Millisekunden ein Zählerwert wird

Hinter `hal_timer0_init_ms` steckt eine kleine Rechnung, die zu kennen lohnt. Der
Timer zählt mit einer bekannten Rate --- abgeleitet aus `F_CPU`, geteilt durch einen
wählbaren *Vorteiler* (engl.\ *prescaler*). Um ein Intervall von `ms` Millisekunden
zu erreichen, muss er

$$ \text{Ticks} = \frac{F_{CPU} \;/\; \text{Teiler} \;/\; 4}{1000} \times \text{ms} $$

mal zählen (der Faktor 4 gilt für die 8-Bit-PICs aus Kapitel 20). Weil ein 8-Bit-
oder 16-Bit-Timerregister nur begrenzt weit zählt, wählt die HAL den Vorteiler so,
dass auch lange Intervalle hineinpassen. Diese Arithmetik ist genau die Stelle, an
der auf dem pic14 der berüchtigte SDCC-Codegen-Fehler lauerte (Kapitel 46) --- weshalb
die HAL dort bewusst mit schmalen Ganzzahlen rechnet.

\begin{werkstatt}[Aufgabe: Zwei Takte gleichzeitig]
Eine Status-LED soll mit 1 Hz blinken (alle 500\,ms umschalten), und \emph{gleich-
zeitig} soll alle 2 Sekunden ein Sensorwert gelesen werden --- ohne dass eines das
andere blockiert. Entwerfen Sie die Hauptschleife.

\begin{enumerate}
  \item Welche Timer stellen Sie wie ein?
  \item Wie sieht die Schleife aus, die beide bedient?
  \item Warum wäre die Lösung mit zwei \texttt{hal\_delay\_ms} unmöglich?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Zwei Timer.} Timer 0 für das Blinken (250 ms? nein: 1 Hz = alle 500 ms
umschalten), Timer 1 für den Sensor (2000 ms):

\begin{verbatim}
hal_timer0_init_ms(500);    /* LED-Takt: alle 500 ms umschalten -> 1 Hz */
hal_timer1_init_ms(2000);   /* Sensor-Takt: alle 2 s */
\end{verbatim}

\textbf{2. Die Schleife} fragt beide unabhängig ab:

\begin{verbatim}
for (;;) {
    if (hal_timer0_expired())
        HAL_PIN_TOGGLE(LED);         /* Blink-Aufgabe */
    if (hal_timer1_expired()) {
        uint16_t w = hal_adc_read(0); /* Sensor-Aufgabe */
        verarbeite(w);
    }
}
\end{verbatim}

Jede \texttt{if}-Abfrage kehrt sofort zurück, wenn ihr Intervall noch läuft. So
kommen beide Aufgaben in jeder Runde dran, und keine wartet auf die andere --- die
LED blinkt sauber im Sekundentakt, während der Sensor seinem eigenen 2-Sekunden-Takt
folgt.

\textbf{3. Warum \texttt{delay} scheitert.} Mit zwei \texttt{hal\_delay\_ms} müsste
man sie \emph{hintereinander} ausführen --- während der 2-Sekunden-Pause fürs Sensor-
Intervall stünde das Blinken still, und umgekehrt. Blockierendes Warten kennt nur
\emph{eine} Zeitachse; sobald zwei verschieden schnelle Takte nebeneinander laufen
sollen, führt kein Weg an Timern (oder Interrupts) vorbei. Das ist der Moment, in dem
Firmware erwachsen wird.
\end{loesung}

Timer lassen die Zeit nebenbei laufen --- aber wir müssen sie noch aktiv abfragen.
Manchmal ist selbst das zu langsam oder zu umständlich: Wenn ein Ereignis
*sofort* und *garantiert* behandelt werden muss, egal was die Hauptschleife gerade
tut. Für solche Fälle gibt es ein mächtigeres Werkzeug, das die normale
Ausführung unterbricht --- den Interrupt. Ihm gehört das nächste Kapitel.
