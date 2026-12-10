# 41 Werkstatt: ein Datenlogger

\epigraph{„Ein Messwert, der niemand überdauert, ist ein Flüstern im Wind. Ein aufgezeichneter Messwert ist ein Zeuge.“}{--- Mammut}

Bisher waren unsere Messwerte flüchtig: gemessen, gemeldet, vergessen. In dieser
Werkstatt bauen wir ein Gerät, das sich erinnert. Ein *Datenlogger* nimmt in festen
Abständen eine Messung, schreibt sie in einen Ringpuffer und sichert sie dauerhaft im
EEPROM --- so übersteht die Aufzeichnung sogar einen Stromausfall. Das Projekt
versammelt fast alles, was wir gelernt haben: ADC, Timer, nichtflüchtigen Speicher,
saubere Datenstrukturen und einen Hauch Zustandslogik.

## Der Plan: messen, puffern, sichern

Drei Schichten arbeiten zusammen. Ein Timer taktet die Messung. Ein *Ringpuffer* im
RAM hält die jüngsten Werte für schnellen Zugriff. Und in gewissen Abständen wandert
ein Wert ins EEPROM (Kapitel 29), damit nichts verloren geht.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=9mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=26mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (t) {Timer\\(1 s)};
  \node[box, right=12mm of t] (adc) {ADC\\messen};
  \node[box, right=12mm of adc] (ring) {Ringpuffer\\(RAM)};
  \node[box, below=10mm of ring] (eep) {EEPROM\\sichern};
  \draw[arr] (t) -- (adc);
  \draw[arr] (adc) -- (ring);
  \draw[arr] (ring) -- node[right, font=\scriptsize]{alle N} (eep);
\end{tikzpicture}
\caption{Der Datenfluss: Der Timer löst die Messung aus, der Wert geht in den
Ringpuffer, und jeder N-te Wert wird dauerhaft ins EEPROM geschrieben.}
\end{figure}

## Der Ringpuffer

Ein Ringpuffer ist ein Array mit zwei Zeigern --- einem Schreibindex, der im Kreis läuft.
Ist er am Ende angelangt, beginnt er wieder vorn und überschreibt den ältesten Wert. So
hält er immer die *jüngsten* N Messungen, bei konstantem Speicherbedarf.

```c
#include "hal.h"

#define RINGGROESSE 16

typedef struct {
    uint16_t werte[RINGGROESSE];  /* die Messwerte            */
    uint8_t  schreib;             /* wohin das nächste kommt   */
    uint8_t  anzahl;              /* wie viele gültig sind     */
} ring_t;

static void ring_push(ring_t *r, uint16_t wert)
{
    r->werte[r->schreib] = wert;                 /* ablegen            */
    r->schreib = (uint8_t)((r->schreib + 1) % RINGGROESSE); /* weiter, im Kreis */
    if (r->anzahl < RINGGROESSE) r->anzahl++;    /* bis voll: mitzählen */
}

/* i = 0 ist der jüngste Wert, i = 1 der davor, ... */
static uint16_t ring_get(const ring_t *r, uint8_t i)
{
    uint8_t idx = (uint8_t)((r->schreib + RINGGROESSE - 1 - i) % RINGGROESSE);
    return r->werte[idx];
}
```

### Die Beschreibung im Detail

Der Ring ist eine `struct` mit dem Array `werte` und zwei kleinen Verwaltungszahlen
(Kapitel 16). `schreib` zeigt auf den nächsten freien Platz; `anzahl` merkt sich, wie
viele Werte schon gültig sind (wichtig, solange der Ring noch nicht einmal voll
umgelaufen ist).

`ring_push` ist das Herzstück. Es legt den Wert an der Schreibposition ab und rückt den
Index mit `(schreib + 1) % RINGGROESSE` eins weiter. Dieser *Modulo-Trick* ist der ganze
Zauber des Rings: Erreicht `schreib` den Wert 16, liefert `16 % 16` wieder 0 --- der
Index springt zurück an den Anfang und überschreibt den ältesten Eintrag. So braucht der
Puffer nie mehr als seine 16 Plätze, egal wie lange das Gerät läuft.

`ring_get(r, 0)` liefert den jüngsten Wert, `ring_get(r, 1)` den davor und so fort. Die
Rechnung `schreib + RINGGROESSE - 1 - i` geht vom Schreibzeiger rückwärts; das `+
RINGGROESSE` davor verhindert, dass die Zahl negativ wird, bevor der Modulo greift ---
dieselbe Vorsicht wie bei jeder Ringarithmetik.

\begin{hinweis}[Warum Modulo und nicht \texttt{if}?]
Man könnte statt \texttt{\% RINGGROESSE} auch schreiben: \texttt{if (schreib ==
RINGGROESSE) schreib = 0}. Beides ist korrekt. Ist \texttt{RINGGROESSE} aber eine
Zweierpotenz (16 = $2^4$), macht der Compiler aus \texttt{\% 16} eine simple
Bit-Maskierung (\texttt{\& 15}) --- blitzschnell, ohne teure Division. Darum wählt man
Ringgrößen gern als Zweierpotenz. Das ist dieselbe Bit-Denkweise wie in Kapitel 12: Wer
die Hardware kennt, wählt die Zahlen so, dass dem Chip die Arbeit leicht fällt.
\end{hinweis}

## Das Zusammenspiel

Zum Sichern nutzen wir die beiden NVM-Wrapper aus Kapitel 29 --- `nvm_write(adresse,
wert)` und `nvm_read(adresse)` ---, die den familienspezifischen Entsperr-Tanz hinter
einem bequemen „EEPROM als langsames Array“ verbergen.

```c
static ring_t ring;
#define EE_BASIS   0x00     /* EEPROM-Startadresse der Aufzeichnung */
#define SICHER_ALLE 4       /* jeden 4. Wert dauerhaft sichern      */

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    hal_timer0_init_ms(1000);
    uint8_t zaehler = 0;
    uint8_t ee_pos = EE_BASIS;

    for (;;) {
        if (!hal_timer0_expired()) continue;   /* nur im Sekundentakt */

        uint16_t roh = hal_adc_read(0);
        ring_push(&ring, roh);                  /* in den RAM-Ring       */

        if (++zaehler >= SICHER_ALLE) {         /* jeden 4. ins EEPROM   */
            zaehler = 0;
            nvm_write(ee_pos,     (uint8_t)(roh >> 8));  /* High-Byte */
            nvm_write(ee_pos + 1, (uint8_t)(roh & 0xFF)); /* Low-Byte */
            ee_pos = (uint8_t)(ee_pos + 2);     /* zwei Bytes je Wert     */
        }

        uart_zahl16(ring_get(&ring, 0));        /* jüngsten Wert melden  */
        hal_uart_puts("\r\n");
    }
}
```

### Die Beschreibung im Detail

Die Hauptschleife ist wieder timergetaktet (Kapitel 21): `continue` springt sofort
zurück, solange die Sekunde nicht um ist --- die Schleife bleibt frei. Jede Sekunde wird
gemessen und der Rohwert in den Ring geschoben.

Die Sicherung ins EEPROM geschieht *nicht* bei jeder Messung, sondern nur bei jeder
vierten (`SICHER_ALLE`). Das ist Absicht: EEPROM-Zellen vertragen nur eine begrenzte Zahl
von Schreibzyklen (Kapitel 29), und jeder Schreibvorgang dauert Millisekunden. Seltener
zu sichern schont die Zellen und spart Zeit. Ein 16-Bit-Wert passt nicht in ein
EEPROM-Byte, also zerlegen wir ihn: `roh >> 8` ist das High-Byte, `roh & 0xFF` das
Low-Byte (Kapitel 12) --- zwei Bytes, nacheinander geschrieben, der Adresszeiger `ee_pos`
rückt um zwei weiter.

So entsteht ein Gerät mit *Gedächtnis auf zwei Ebenen*: der schnelle RAM-Ring für die
jüngste Vergangenheit und das langsame, aber beständige EEPROM für die dauerhafte Spur.

\begin{werkstatt}[Aufgabe: Mittelwert und Wiederanlauf]
Erweitern Sie den Logger:
\begin{enumerate}
  \item Geben Sie zusätzlich den gleitenden Mittelwert der letzten 8 Werte aus.
  \item Nach einem Reset soll das Gerät am richtigen EEPROM-Platz weiterschreiben,
        statt die alte Aufzeichnung zu überschreiben.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Gleitender Mittelwert.} Dank \texttt{ring\_get} ist das direkt:

\begin{verbatim}
static uint16_t ring_mittel8(const ring_t *r)
{
    uint8_t n = (r->anzahl < 8) ? r->anzahl : 8;   /* so viele wie da sind */
    if (n == 0) return 0;
    uint32_t summe = 0;
    for (uint8_t i = 0; i < n; i++)
        summe += ring_get(r, i);                   /* die n jüngsten        */
    return (uint16_t)(summe / n);
}
\end{verbatim}

Der 32-Bit-\texttt{summe} ist Pflicht: acht 10-Bit-Werte ergeben bis 8184, das passt
zwar noch in 16 Bit --- aber mit größeren Ringen oder 12-Bit-ADCs nicht mehr, und der
32-Bit-Typ kostet bei einer einmaligen Summe fast nichts. \texttt{n} berücksichtigt,
dass am Anfang noch keine acht Werte vorliegen (Kapitel 11).

\textbf{2. Wiederanlauf.} Man speichert die Schreibposition selbst im EEPROM --- an einem
festen Platz außerhalb des Datenbereichs --- und liest sie beim Start zurück:

\begin{verbatim}
#define EE_POS_SPEICHER 0xF0    /* ein reservierter EEPROM-Platz */

/* beim Start, vor der Schleife: */
ee_pos = nvm_read(EE_POS_SPEICHER);
if (ee_pos < EE_BASIS || ee_pos > 0xE0) ee_pos = EE_BASIS;  /* Plausibilität */

/* nach jedem EEPROM-Schreiben: */
nvm_write(EE_POS_SPEICHER, ee_pos);
\end{verbatim}

\textbf{Der Kerngedanke.} Ein nichtflüchtiger Speicher behält seinen Inhalt über den
Reset --- aber nur, wenn man auch *weiß*, wo man war. Darum legt man den Zustand (hier:
den Schreibzeiger) selbst mit ins EEPROM. Die Plausibilitätsprüfung fängt den allerersten
Start ab, wenn das EEPROM noch Zufallswerte (oft \texttt{0xFF}) enthält --- ein wichtiger
Reflex, zu dem uns Kapitel 43 noch mehr sagen wird. Mit diesen zwei Ergänzungen wird aus
dem Logger ein Gerät, das man ein- und ausschalten kann, ohne seine Geschichte zu
verlieren: genau das, was einen echten Datenlogger ausmacht.
\end{loesung}

Der Logger ist ein großer Schritt: Zum ersten Mal überdauert unsere Arbeit die
Betriebsspannung. Damit sind wir bereit für das Abschlussprojekt dieses Teils --- eine
kleine, aber vollständige Wetterstation, die alle Bausteine zu einem Ganzen fügt.
