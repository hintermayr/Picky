# 37 Werkstatt: ein Thermometer

\epigraph{„Zwischen dem rohen Zahlenwert und einer Temperatur liegt die ganze Kunst der Messtechnik.“}{--- Mammut}

In dieser Werkstatt bauen wir ein kleines Thermometer. Es misst die Spannung eines
Temperatursensors, rechnet sie in Grad Celsius um und meldet sie über die serielle
Konsole aus dem letzten Kapitel. Das Projekt sieht einfach aus --- und lehrt doch die
zentrale Kunst jeder Messtechnik: den Weg vom rohen ADC-Wert zur sinnvollen Größe,
sauber und ohne Gleitkomma.

## Der Sensor und die Rechnung

Ein verbreiteter Sensortyp (etwa der LM35) liefert eine Spannung, die *linear* mit der
Temperatur steigt: 10 Millivolt pro Grad Celsius. 25 °C ergeben also 250 mV, 30 °C
300 mV. Unser Weg ist damit vorgezeichnet:

$$ \text{ADC} \;\longrightarrow\; \text{Millivolt} \;\longrightarrow\; \text{Zehntelgrad} $$

Aus Kapitel 24 kennen wir den ersten Pfeil: `mv = adc * 5000 / 1023` (mit dem
32-Bit-Cast!). Der zweite ist nun leicht --- 10 mV je Grad heißt: Zehntelgrad =
Millivolt. 250 mV sind 25,0 °C, also 250 Zehntelgrad. Die Umrechnung ist, bei diesem
Sensor, die Identität. Wir führen die Temperatur bewusst in *Zehntelgrad* als
`int16_t` --- Festkomma statt `float` (Kapitel 11).

\begin{hinweis}[Warum Zehntelgrad statt float?]
Eine Temperatur von 23{,}4 °C könnte man als \texttt{float} führen --- aber auf einem
8-Bit-PIC kostet Gleitkomma Flash und Zeit (Kapitel 11). Führt man stattdessen die
ganze Zahl 234 (Zehntelgrad), hat man dieselbe Genauigkeit zum Nulltarif: Das Komma
sitzt gedacht an fester Stelle, und beim Ausgeben setzt man es von Hand. Diese
\emph{Festkomma}-Technik ist in der Firmware allgegenwärtig --- Temperaturen, Spannungen,
Prozente, alles rechnet man lieber in kleinen ganzzahligen Einheiten.
\end{hinweis}

## Das Programm

```c
#include "hal.h"
#include <string.h>

/* Zehntelgrad schön ausgeben: 234 -> "23.4" */
static void sende_temp(int16_t zehntel)
{
    if (zehntel < 0) { hal_uart_write('-'); zehntel = (int16_t)-zehntel; }
    uart_zahl16((uint16_t)(zehntel / 10));   /* Vorkommateil */
    hal_uart_write('.');
    hal_uart_write((uint8_t)('0' + (zehntel % 10)));  /* eine Nachkommastelle */
    hal_uart_puts(" C\r\n");
}

static int16_t miss_temperatur(void)
{
    uint16_t summe = 0;
    for (uint8_t i = 0; i < 8; i++)            /* 8 Messungen mitteln */
        summe += hal_adc_read(0);
    uint16_t adc = summe >> 3;                 /* Mittelwert (Kapitel 24) */
    uint16_t mv  = (uint16_t)(((uint32_t)adc * 5000u) / 1023u);
    return (int16_t)mv;                        /* 10 mV/Grad -> mV == Zehntelgrad */
}

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    hal_timer0_init_ms(1000);                  /* einmal pro Sekunde */
    hal_uart_puts("Thermometer bereit.\r\n");

    for (;;) {
        if (hal_timer0_expired()) {
            sende_temp(miss_temperatur());
        }
    }
}
```

## Die Beschreibung im Detail

`miss_temperatur` bündelt den ganzen Messweg. Zuerst mittelt sie acht ADC-Werte, um
das Rauschen zu glätten (Kapitel 24) --- die Summe von acht 10-Bit-Werten bleibt unter
65 535, also genügt `uint16_t`, und `>> 3` teilt durch 8. Dann die Umrechnung in
Millivolt mit dem *unverzichtbaren* 32-Bit-Cast: `adc * 5000` würde als `uint16_t`
überlaufen (Kapitel 11!), darum hebt `(uint32_t)adc` die Multiplikation auf 32 Bit. Weil
der Sensor 10 mV pro Grad liefert, *sind* die Millivolt bereits die Zehntelgrade --- die
Funktion gibt sie als `int16_t` zurück (vorzeichenbehaftet, damit Minusgrade möglich
sind).

`sende_temp` macht aus der Zahl 234 den lesbaren Text „23.4 C“. Ein negatives Vorzeichen
wird zuerst ausgegeben und die Zahl positiv gemacht. Dann die eigentliche Trickserei des
Festkommas: `zehntel / 10` ist der Vorkommateil (23), `zehntel % 10` die eine
Nachkommastelle (4), die als Ziffernzeichen `'0' + 4` gesendet wird (Kapitel 23).
Dazwischen setzt man den Punkt von Hand. So entsteht aus einer einzigen Ganzzahl eine
Kommazahl auf dem Bildschirm --- ganz ohne `float`.

Die Hauptschleife ist dank Timer denkbar schlank (Kapitel 21): einmal pro Sekunde messen
und senden, sonst frei. Man könnte mühelos die serielle Konsole aus Kapitel 36 daneben
betreiben, sodass man per Kommando die Messrate ändert --- die Aufgaben stören einander
nicht.

\begin{werkstatt}[Erweiterung: Min, Max und ein Alarm]
Erweitern Sie das Thermometer:
\begin{enumerate}
  \item Es soll sich die tiefste und höchste je gemessene Temperatur merken.
  \item Übersteigt die Temperatur eine Schwelle (z.\,B.\ 30{,}0 °C), soll eine
        Warn-LED angehen.
  \item Warum braucht es für den Vergleich keinerlei Gleitkomma?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
static int16_t tmin = 32767, tmax = -32768;   /* Startwerte: extrem */
#define WARN   B, 7
#define SCHWELLE  300                          /* 30.0 C in Zehntelgrad */

/* in der Hauptschleife, nach dem Messen: */
int16_t t = miss_temperatur();
if (t < tmin) tmin = t;                        /* neues Minimum? */
if (t > tmax) tmax = t;                        /* neues Maximum? */
HAL_PIN_WRITE(WARN, (t >= SCHWELLE) ? 1 : 0);  /* Alarm-LED */
sende_temp(t);
\end{verbatim}

\textbf{Beschreibung.} \texttt{tmin} startet beim größtmöglichen \texttt{int16\_t}-Wert
und \texttt{tmax} beim kleinsten --- so ersetzt die erste echte Messung beide garantiert.
Die beiden \texttt{if} verschieben die Grenzen, wann immer eine Messung sie
unterschreitet bzw.\ übersteigt. Der Alarm ist ein einziger Vergleich: Weil wir die
Schwelle \emph{ebenfalls} in Zehntelgrad führen (\texttt{SCHWELLE = 300}), vergleichen
wir ganze Zahl mit ganzer Zahl --- kein Gleitkomma nötig, kein Rundungsproblem. Das ist
der stille Vorteil des Festkommas (Punkt 3): Vergleiche, Grenzen und Alarme werden zu
simplen, exakten Ganzzahl-Operationen. Ein Thermostat ist nichts anderes als dieser
eine \texttt{>=}-Vergleich --- und Sie haben ihn gerade gebaut.
\end{loesung}

Vom rohen ADC-Wert zur lesbaren, überwachten Temperatur --- das Thermometer zeigt den
ganzen Bogen der Messtechnik im Kleinen. Als Nächstes wenden wir uns vom Messen zum
Bewegen: Wir steuern einen Motor und einen Servo und lernen, wie PWM aus einem Chip
einen Antrieb macht.
