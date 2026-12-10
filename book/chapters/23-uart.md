# 23 UART: der Chip lernt sprechen

\epigraph{„Die erste vollständige Nachricht, die ein Chip sendet, vergisst man nie.“}{--- Mammut}

Bisher hat unser Mikrocontroller nur mit Licht geantwortet. Jetzt bringen wir ihm
echte Worte bei. Der *UART* --- der *Universal Asynchronous Receiver/Transmitter* --- 
ist die klassischste serielle Schnittstelle, und für den Entwickler ist sie
unschätzbar: Über sie schickt der Chip Text an den PC, und sie ist das wichtigste
Werkzeug, um einem Programm beim Denken zuzusehen, wenn kein Debugger zur Hand ist.

## Wie zwei Drähte zu Worten werden

„Seriell“ heißt: Die Bits eines Bytes werden nacheinander über *eine* Leitung
geschoben, Bit für Bit, statt alle acht gleichzeitig. „Asynchron“ heißt: Es gibt
keine gemeinsame Taktleitung --- Sender und Empfänger müssen sich vorher auf eine
*Geschwindigkeit* einigen, die *Baudrate* (Bits pro Sekunde, etwa 9600 oder 115200).
Beide zählen dann die Bitdauer selbst ab. Genau deshalb braucht UART eine genaue
Zeitbasis (Kapitel 20): Weichen die Uhren von Sender und Empfänger zu weit ab,
zerfällt die Nachricht in Müll.

Zwei Drähte genügen: *TX* (der Chip sendet) und *RX* (der Chip empfängt), über Kreuz
verbunden --- TX des einen an RX des anderen.

\begin{hinweis}[Baudrate muss auf beiden Seiten gleich sein]
Die häufigste UART-Panne: Chip sendet mit 9600 Baud, das Terminal am PC steht auf
115200 --- Ergebnis sind wirre Zeichen. Zweithäufigste: Der Chip läuft mit dem
internen RC-Oszillator, dessen Ungenauigkeit (Kapitel 20) die Baudrate so weit
verzieht, dass nichts mehr passt. Für zuverlässiges UART gilt: gleiche Baudrate auf
beiden Seiten \emph{und} ein Quarz als Taktquelle.
\end{hinweis}

## UART mit der HAL

Die HAL macht das Senden und Empfangen zu einer Sache weniger Zeilen:

```c
void    hal_uart_init(uint32_t baud);   /* Schnittstelle starten */
void    hal_uart_write(uint8_t c);      /* ein Byte senden       */
void    hal_uart_puts(const char *s);   /* eine Zeichenkette senden */
uint8_t hal_uart_available(void);       /* 1, wenn ein Byte da ist  */
uint8_t hal_uart_read(void);            /* ein Byte lesen (wartet)  */
```

Ein vollständiges Echo-Programm --- der Chip gibt zurück, was er empfängt, und begrüßt
beim Start:

```c
#include "hal.h"

int main(void)
{
    hal_uart_init(9600);
    hal_uart_puts("Picky UART bereit.\r\n");

    for (;;) {
        if (hal_uart_available()) {   /* ist ein Byte angekommen? */
            uint8_t c = hal_uart_read();
            hal_uart_write(c);        /* genau dieses Byte zurücksenden */
        }
    }
}
```

Beschreiben wir den Ablauf. `hal_uart_init(9600)` richtet die Schnittstelle auf 9600
Baud ein --- intern rechnet die HAL aus `F_CPU` und der gewünschten Baudrate den
passenden Teilerwert für das Baudratenregister aus. `hal_uart_puts` sendet die
Begrüßung Zeichen für Zeichen bis zum abschließenden Nullbyte (Kapitel 15); das
`\r\n` erzeugt einen Zeilenumbruch, den die meisten Terminals erwarten. In der
Schleife fragt `hal_uart_available()` nach, ob die Hardware ein Byte empfangen hat;
nur dann liest `hal_uart_read()` es --- sonst würde diese Funktion *blockieren* und auf
ein Byte warten. Das empfangene Byte geht mit `hal_uart_write` sofort zurück: ein
Echo.

\begin{hinweis}[\texttt{available()} vor \texttt{read()}]
\texttt{hal\_uart\_read()} ist \emph{blockierend}: Ist kein Byte da, wartet es, bis
eines kommt --- und die Hauptschleife steht so lange still. Darum fragt man in einer
reaktiven Schleife immer erst \texttt{hal\_uart\_available()} und liest nur, wenn
wirklich etwas anliegt. So bleibt die Schleife frei für andere Aufgaben. Für größere
Datenmengen nutzt man einen interrupt-gefüllten Empfangspuffer (Kapitel 22) --- das
baut die Werkstatt in Kapitel 36 aus.
\end{hinweis}

## Zahlen senden, nicht nur Text

Oft will man keinen festen Text senden, sondern einen *Wert* --- etwa einen Messwert.
Dazu muss man die Zahl erst in ihre Ziffern-Zeichen verwandeln. Das Prinzip zeigt
diese kleine Funktion, die eine Zahl 0…255 als Dezimaltext sendet:

```c
void uart_zahl(uint8_t n)
{
    char buf[4];              /* max. "255" + Nullbyte */
    uint8_t i = 0;
    if (n == 0) { hal_uart_write('0'); return; }
    while (n > 0) {           /* Ziffern von hinten sammeln */
        buf[i++] = '0' + (n % 10);   /* letzte Ziffer als Zeichen */
        n /= 10;                     /* Rest abschneiden */
    }
    while (i > 0) {           /* in umgekehrter Reihenfolge senden */
        hal_uart_write(buf[--i]);
    }
}
```

Der Kern ist `'0' + (n % 10)`: Die ASCII-Zeichen der Ziffern liegen lückenlos
hintereinander, also ist das Zeichen für die Ziffer 7 schlicht `'0' + 7`. `n % 10`
liefert die letzte Ziffer, `n /= 10` schneidet sie ab --- so sammelt man die Ziffern
von hinten und sendet sie dann rückwärts, damit sie richtig herum erscheinen.

\begin{werkstatt}[Aufgabe: Ein serielles Menü]
Der Chip soll auf einzelne Tastendrücke im Terminal reagieren: \texttt{'1'} schaltet
eine LED an, \texttt{'0'} aus, \texttt{'?'} sendet einen Hilfetext. Entwerfen Sie die
Hauptschleife.
\end{werkstatt}

\begin{loesung}
Ein \texttt{switch} über das empfangene Byte genügt --- eine winzige Zustandslogik:

\begin{verbatim}
hal_uart_init(9600);
hal_uart_puts("1=an 0=aus ?=hilfe\r\n");
HAL_PIN_OUTPUT(LED);
for (;;) {
    if (!hal_uart_available()) continue;   /* nichts da -> weiter */
    uint8_t c = hal_uart_read();
    switch (c) {
        case '1': HAL_PIN_WRITE(LED, 1);
                  hal_uart_puts("LED an\r\n");  break;
        case '0': HAL_PIN_WRITE(LED, 0);
                  hal_uart_puts("LED aus\r\n"); break;
        case '?': hal_uart_puts("1=an 0=aus ?=hilfe\r\n"); break;
        default:  hal_uart_puts("?\r\n");       break;
    }
}
\end{verbatim}

\textbf{Beschreibung.} \texttt{if (!hal\_uart\_available()) continue;} hält die
Schleife reaktiv: Ohne empfangenes Byte springt sie sofort an den Anfang zurück und
könnte dort andere Aufgaben erledigen. Kommt ein Byte, verzweigt der \texttt{switch}
(Kapitel 13) nach dem Zeichen. Der \texttt{default}-Zweig fängt alles Unerwartete ab
und gibt ein Fragezeichen zurück --- eine kleine, aber wichtige Höflichkeit: Das Gerät
antwortet \emph{immer}, sodass der Benutzer weiß, dass es lebt. Dieses „serielle
Menü“ ist das Grundgerüst der seriellen Konsole, die wir in Kapitel 36 zu einem
vollwertigen Kommando-Interpreter ausbauen.
\end{loesung}

Der Chip spricht und hört nun. Doch bisher kennt er die Welt nur digital --- an oder
aus, 0 oder 1. Die Wirklichkeit ist analog: Temperaturen, Spannungen, Helligkeiten
bewegen sich stufenlos. Um sie zu erfassen, braucht der Chip ein besonderes Organ,
das Analoges in Zahlen verwandelt --- den Analog-Digital-Wandler. Ihm gehört das
nächste Kapitel.
