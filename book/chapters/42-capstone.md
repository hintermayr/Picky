# 42 Abschlussprojekt: die Wetterstation

\epigraph{„Ein großes Gerät ist nichts als viele kleine, die einander nicht im Weg stehen.“}{--- Mammut}

Jetzt fügen wir zusammen, was in Teil VI entstanden ist. Die *Wetterstation* misst
Temperatur und Helligkeit, zeigt sie auf dem Display an, meldet sie über die serielle
Konsole, zeichnet den Verlauf im EEPROM auf --- und all das gleichzeitig, koordiniert vom
Scheduler. Kein einzelner Baustein ist neu; neu ist, wie sie als *System*
zusammenspielen. Genau das ist die Kunst der Firmware: nicht die einzelne Zeile, sondern
die Architektur.

## Die Architektur

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  core/.style={draw=pickyAccent, line width=0.9pt, rounded corners=3pt, fill=pickyAccent!14,
               minimum width=34mm, minimum height=10mm, align=center, font=\sffamily\bfseries},
  mod/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=26mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.7pt, draw=pickyGray}]
  \node[core] (sch) {Scheduler\\(Kap. 40)};
  \node[mod, above left=9mm and 10mm of sch] (temp) {Temperatur\\(Kap. 37)};
  \node[mod, above=9mm of sch] (licht) {Helligkeit\\(ADC, Kap. 24)};
  \node[mod, above right=9mm and 10mm of sch] (log) {Logger\\(Kap. 41)};
  \node[mod, below left=9mm and 10mm of sch] (lcd) {Display\\(Kap. 39)};
  \node[mod, below=9mm of sch] (uart) {Konsole\\(Kap. 36)};
  \foreach \n in {temp,licht,log,lcd,uart} \draw[arr] (sch) -- (\n);
\end{tikzpicture}
\caption{Der Scheduler im Zentrum ruft fünf unabhängige Aufgaben in ihrem je eigenen
Takt auf. Jede ist für sich eine Werkstatt aus Teil VI.}
\end{figure}

Das Prinzip ist das aus Kapitel 40: eine Tabelle von Aufgaben, jede mit ihrem Intervall.
Keine Aufgabe weiß von den anderen; sie teilen sich nur die gemeinsamen Peripherien und
einen kleinen gemeinsamen Datenbereich.

## Der gemeinsame Zustand

Damit die Aufgaben Werte austauschen, ohne sich zu kennen, legen wir einen schlanken
*gemeinsamen Zustand* an --- ein paar Variablen, die die messenden Aufgaben füllen und
die anzeigenden lesen.

```c
#include "hal.h"

/* Von mehreren Aufgaben benutzt -> volatile, denn auch die ISR-getaktete */
/* Zeitbasis und verschiedene Aufgaben greifen darauf zu (Kapitel 17).    */
typedef struct {
    int16_t  temp_zehntel;   /* Temperatur in 1/10 °C (Kapitel 37) */
    uint16_t licht_roh;      /* Helligkeit, roher ADC-Wert         */
    uint8_t  neu;            /* Flag: seit der letzten Anzeige neu? */
} messung_t;

static volatile messung_t mess;
```

### Die Beschreibung im Detail

Der `messung_t`-Verbund ist das Bindeglied zwischen den Aufgaben. Die Messaufgaben
schreiben hinein, die Anzeige- und Logaufgaben lesen heraus --- niemand ruft den anderen
direkt auf. Dieses Muster, *Kommunikation über gemeinsame Daten statt über direkte
Aufrufe*, hält die Aufgaben entkoppelt: Man kann jede einzeln ändern, testen oder
abschalten, ohne die anderen anzufassen.

Das `volatile` ist hier kein Zierrat (Kapitel 17): Weil die Zeitbasis in einer ISR
hochzählt und mehrere Aufgaben auf `mess` zugreifen, darf der Compiler Zugriffe nicht
wegoptimieren oder umordnen. Das `neu`-Flag ist ein kleiner, aber feiner Trick: Die
Messaufgabe setzt es, die Anzeigeaufgabe löscht es, nachdem sie aktualisiert hat --- so
zeichnet das Display nur neu, wenn es wirklich etwas Neues gibt, und spart sonst Arbeit.

## Die Aufgaben und ihr Plan

```c
static void mess_temp(void)
{
    mess.temp_zehntel = miss_temperatur();   /* aus Kapitel 37 */
    mess.neu = 1;
}
static void mess_licht(void)
{
    mess.licht_roh = hal_adc_read(1);        /* zweiter ADC-Kanal */
    mess.neu = 1;
}
static void zeige(void)
{
    if (!mess.neu) return;                    /* nichts Neues -> nichts tun */
    mess.neu = 0;
    lcd_cursor(0, 0);
    lcd_print("T=");
    /* temp_zehntel formatiert ausgeben (Kapitel 37/39) ...               */
}
static void logge(void)      { logger_push(mess.temp_zehntel); }   /* Kapitel 41 */
static void konsole(void)    { konsole_tick(); }                   /* Kapitel 36 */

static aufgabe_t plan[] = {
    { mess_temp,  1000, 0 },   /* jede Sekunde       */
    { mess_licht, 1000, 0 },   /* jede Sekunde       */
    { zeige,       250, 0 },   /* viermal je Sekunde */
    { logge,     60000, 0 },   /* jede Minute        */
    { konsole,      10, 0 },   /* sehr oft: Tasten   */
};
#define N (sizeof(plan)/sizeof(plan[0]))

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    lcd_init();                 /* Kapitel 39 */
    /* Zeitbasis-Timer-ISR einrichten, die ms_jetzt hochzählt (Kapitel 40) */
    hal_interrupt_global_enable();
    for (;;) scheduler(plan, N);   /* der Scheduler aus Kapitel 40 */
}
```

### Die Beschreibung im Detail

Jede Aufgabe ist winzig und kehrt sofort zurück --- die eiserne Regel des kooperativen
Schedulers (Kapitel 40). `mess_temp` und `mess_licht` schreiben ihren Wert in `mess` und
setzen das `neu`-Flag. `zeige` prüft dieses Flag und tut nur dann etwas: So läuft das
langsame Display nicht viermal je Sekunde unnötig. `logge` schiebt den Temperaturwert in
den Datenlogger aus Kapitel 41 --- einmal pro Minute, denn EEPROM-Schreibzyklen sind
kostbar (Kapitel 29). `konsole` ruft die nicht-blockierende Kommandoauswertung aus
Kapitel 36 sehr oft auf, damit Tastendrücke flüssig ankommen.

Die unterschiedlichen Intervalle im `plan[]` sind der ganze Entwurf des Geräts in sechs
Zahlen: Was oft geschehen muss (Tasten: alle 10 ms), was selten genügt (Logging: alle
60 000 ms). Der Scheduler macht aus diesen Zahlen ein Gerät, das alles scheinbar
gleichzeitig tut --- auf einem einzigen Kern, ohne Betriebssystem, in ein paar hundert
Byte RAM.

\begin{hinweis}[So wächst ein echtes Produkt]
Diese Wetterstation ist im Kern fertige Firmware-Architektur: ein Scheduler, entkoppelte
Aufgaben, gemeinsamer Zustand, bewusste Intervalle. Ein kommerzielles Gerät fügt vor
allem \emph{mehr davon} hinzu --- mehr Sensoren, Fehlerbehandlung, ein Menü, vielleicht
Funk. Aber das Skelett bleibt dieses. Wer es einmal selbst gebaut hat, liest fremde
Firmware mit anderen Augen: Er sucht nicht mehr nach der einen cleveren Zeile, sondern
nach der Architektur --- und findet sie.
\end{hinweis}

\begin{werkstatt}[Abschlussaufgabe: Die Station erweitern]
Bauen Sie die Wetterstation in drei Schritten aus:
\begin{enumerate}
  \item Ein Konsolenkommando \texttt{dump}, das die letzten 16 geloggten Werte ausgibt.
  \item Eine Warn-LED, die blinkt, wenn die Temperatur eine einstellbare Schwelle
        überschreitet --- die Schwelle per Konsolenkommando \texttt{set <wert>} änderbar.
  \item Überlegen Sie: Welche Aufgabe darf \emph{nie} blockieren, und warum brächte ein
        \texttt{hal\_delay\_ms(500)} in \texttt{zeige} das ganze Gerät ins Stocken?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. \texttt{dump}.} In \texttt{fuehre\_aus} (Kapitel 36) ein Zweig mehr, der den
Ringpuffer des Loggers (Kapitel 41) von jung nach alt ausgibt:

\begin{verbatim}
else if (strcmp(cmd, "dump") == 0) {
    for (uint8_t i = 0; i < ring.anzahl; i++) {
        uart_zahl16(ring_get(&ring, i));
        hal_uart_puts("\r\n");
    }
}
\end{verbatim}

\textbf{2. Schwelle und Warn-LED.} Eine globale Schwelle, ein \texttt{set}-Kommando
(wie \texttt{pwm <zahl>} aus Kapitel 36) und eine Scheduler-Aufgabe, die blinkt:

\begin{verbatim}
static int16_t schwelle = 300;         /* 30.0 °C, per Konsole änderbar */
else if (strncmp(cmd, "set ", 4) == 0)
    schwelle = (int16_t)text_zu_zahl(cmd + 4);

static void warnen(void) {             /* als Aufgabe, Intervall 200 ms */
    if (mess.temp_zehntel >= schwelle) HAL_PIN_TOGGLE(B, 7);  /* blinkt  */
    else                               HAL_PIN_WRITE(B, 7, 0); /* aus    */
}
\end{verbatim}

\textbf{3. Warum \texttt{zeige} nie blockieren darf.} Der Scheduler ist
\emph{kooperativ} (Kapitel 40): Er ruft eine Aufgabe und wartet, bis sie zurückkehrt.
Ein \texttt{hal\_delay\_ms(500)} in \texttt{zeige} hielte den Scheduler eine halbe
Sekunde fest --- in dieser Zeit liefe \emph{keine} andere Aufgabe: keine Messung, keine
Konsole, kein Blinken. Die Tasten würden hängen, die Warn-LED stünde still. Deshalb
baut man Verzögerungen nie mit \texttt{delay}, sondern über die Intervalle des
Schedulers: Statt „warte 500 ms und tu dann X“ heißt es „führe X als Aufgabe mit
Intervall 500 ms“. Das ist der Unterschied zwischen einem Spielzeug und einem Gerät,
das man ernst nehmen kann --- und der rote Faden durch ganz Teil VI.
\end{loesung}

Damit ist die Werkstatt-Reise zu Ende: vom einzelnen blinkenden Bein (Kapitel 35) bis
zur vollständigen, nebenläufigen Wetterstation. Sie können jetzt messen, melden,
bewegen, anzeigen, aufzeichnen und koordinieren. Was bleibt, ist die Reife: aus Code,
der *funktioniert*, Code zu machen, dem man *vertraut*. Diesem Schritt widmet sich der
letzte Teil des Buches --- defensive Firmware, Tests, Stil und die Kunst der Fehlersuche.
