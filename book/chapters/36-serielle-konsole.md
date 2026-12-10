# 36 Werkstatt: eine serielle Konsole

\epigraph{„Gib einem Gerät eine Kommandozeile, und du kannst mit ihm reden wie mit einem alten Freund.“}{--- Mammut}

In dieser Werkstatt bauen wir das vielleicht nützlichste Werkzeug der ganzen
Firmware-Entwicklung: eine *serielle Konsole*. Über sie tippt man am PC Kommandos, und
der Chip antwortet --- LEDs schalten, Messwerte abfragen, Einstellungen ändern, alles
im Klartext. Wer einmal eine Konsole in sein Gerät eingebaut hat, will nie wieder ohne
arbeiten: Sie ist Fernbedienung, Prüfstand und Debugger in einem.

## Der Plan

Wir sammeln eingehende Zeichen zeilenweise in einem Puffer, bis der Benutzer *Enter*
drückt. Dann zerlegen wir die Zeile in ein Kommando und werten es aus. Das Ganze bleibt
nicht-blockierend: Zwischen den Zeichen dreht die Hauptschleife frei weiter und könnte
nebenbei ein Lauflicht bedienen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=7mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (rx) {Zeichen empfangen};
  \node[box, right=14mm of rx] (buf) {in Zeilenpuffer};
  \node[box, below=of buf] (enter) {Enter? Zeile fertig};
  \node[box, left=14mm of enter] (parse) {Kommando deuten};
  \node[box, below=of parse] (act) {ausführen + antworten};
  \draw[arr] (rx) -- (buf);
  \draw[arr] (buf) -- (enter);
  \draw[arr] (enter) -- (parse);
  \draw[arr] (parse) -- (act);
  \draw[arr] (act.west) -- ++(-6mm,0) |- (rx.west);
\end{tikzpicture}
\caption{Der Lebenslauf eines Kommandos: Zeichen sammeln, bei Enter deuten, ausführen,
antworten, von vorn.}
\end{figure}

## Das Programm

```c
#include "hal.h"
#include <string.h>

#define LED   B, 0
#define MAXZEILE 24

static char   zeile[MAXZEILE];
static uint8_t len = 0;

static void antwort(const char *s) { hal_uart_puts(s); hal_uart_puts("\r\n"); }

static void fuehre_aus(const char *cmd)
{
    if      (strcmp(cmd, "on")   == 0) { HAL_PIN_WRITE(LED, 1); antwort("ok: LED an"); }
    else if (strcmp(cmd, "off")  == 0) { HAL_PIN_WRITE(LED, 0); antwort("ok: LED aus"); }
    else if (strcmp(cmd, "adc")  == 0) { uart_zahl16(hal_adc_read(0)); antwort(""); }
    else if (strcmp(cmd, "help") == 0) { antwort("on off adc help"); }
    else if (cmd[0] == '\0')           { /* leere Zeile: ignorieren */ }
    else                               { antwort("? unbekannt"); }
}

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    HAL_PIN_OUTPUT(LED);
    antwort("Picky-Konsole. 'help' fuer Kommandos.");

    for (;;) {
        if (!hal_uart_available()) continue;    /* nichts da: weiter */
        char c = (char)hal_uart_read();

        if (c == '\r' || c == '\n') {           /* Enter: Zeile fertig */
            zeile[len] = '\0';                  /* Zeichenkette abschliessen */
            hal_uart_puts("\r\n");
            fuehre_aus(zeile);
            len = 0;                            /* Puffer zuruecksetzen */
        }
        else if (len < MAXZEILE - 1) {          /* Zeichen aufnehmen */
            zeile[len++] = c;
            hal_uart_write((uint8_t)c);         /* Echo: der Tipper sieht sich */
        }
    }
}
```

## Die Beschreibung im Detail

Der *Zeilenpuffer* `zeile` und sein Füllstand `len` sind das Gedächtnis zwischen den
Zeichen. In der Hauptschleife holt `hal_uart_read()` je ein Zeichen --- aber nur, wenn
`hal_uart_available()` eines meldet (Kapitel 23); sonst springt `continue` sofort
zurück, und die Schleife bleibt frei.

Zwei Fälle unterscheidet die Logik. Ist das Zeichen *Enter* (`\r` oder `\n`), ist die
Zeile fertig: `zeile[len] = '\0'` setzt das abschließende Nullbyte (Kapitel 15), das
aus dem Zeichen-Array eine gültige Zeichenkette macht, und `fuehre_aus(zeile)` deutet
sie. Danach `len = 0` --- der Puffer ist wieder leer. Andernfalls nimmt
`zeile[len++] = c` das Zeichen auf, aber nur solange noch Platz ist (`len < MAXZEILE -
1`) --- diese Grenze ist kein Zierrat, sondern der Schutz vor dem Pufferüberlauf aus
Kapitel 15: Ohne sie schriebe ein langer Eingabestrom über das Array-Ende hinaus. Das
`hal_uart_write(c)` ist das *Echo* --- es schickt jedes getippte Zeichen zurück, damit
der Benutzer im Terminal sieht, was er schreibt.

Die Auswertung in `fuehre_aus` ist eine Kette von `strcmp`-Vergleichen aus
`<string.h>`: `strcmp` liefert 0, wenn zwei Zeichenketten gleich sind. Jedes bekannte
Kommando löst seine Aktion aus und antwortet; `adc` liest den Wandler (Kapitel 24) und
sendet den Wert; alles Unbekannte bekommt ein höfliches „? unbekannt“. Dass das Gerät
*immer* antwortet --- auch auf Unsinn --- ist dieselbe Höflichkeit wie im seriellen Menü
aus Kapitel 23: Der Benutzer weiß stets, dass die Konsole lebt.

\begin{hinweis}[Warum nicht alles in einer ISR?]
Man könnte die Zeichen per UART-Interrupt empfangen (Kapitel 22) und in einen
Ringpuffer legen --- für hohe Datenraten ist das sogar nötig, damit kein Zeichen
verloren geht, während die Hauptschleife beschäftigt ist. Das \emph{Deuten} der Zeile
aber gehört nie in die ISR: Es ruft \texttt{strcmp}, sendet Antworten, dauert. Die
Arbeitsteilung bleibt: \emph{ISR sammelt Zeichen, Hauptschleife deutet die Zeile} ---
die goldene Regel aus Kapitel 22.
\end{hinweis}

\begin{werkstatt}[Erweiterung: Ein Kommando mit Argument]
Fügen Sie ein Kommando \texttt{pwm <zahl>} hinzu, das das PWM-Tastverhältnis auf einen
Wert 0…100 setzt (Kapitel 25). Wie trennen Sie Kommando und Argument, und wie wandeln
Sie den Text „75“ in die Zahl 75?
\end{werkstatt}

\begin{loesung}
Man sucht das Leerzeichen, trennt dort, und wandelt den Rest mit einer kleinen
Text-zu-Zahl-Funktion (dem Gegenstück zu \texttt{uart\_zahl} aus Kapitel 23):

\begin{verbatim}
static uint8_t text_zu_zahl(const char *s)
{
    uint16_t n = 0;
    while (*s >= '0' && *s <= '9')      /* Ziffer fuer Ziffer */
        n = n * 10 + (uint16_t)(*s++ - '0');
    return (n > 100) ? 100 : (uint8_t)n; /* auf 0..100 begrenzen */
}
/* in fuehre_aus: */
else if (strncmp(cmd, "pwm ", 4) == 0) {
    hal_pwm_duty_pct(text_zu_zahl(cmd + 4));  /* nach "pwm " zeigt cmd+4 */
    antwort("ok");
}
\end{verbatim}

\textbf{Beschreibung.} \texttt{strncmp(cmd, "pwm ", 4)} prüft nur die ersten vier
Zeichen --- also ob die Zeile mit „pwm “ beginnt. \texttt{cmd + 4} ist dann ein Zeiger
auf das, was danach kommt (Zeigerarithmetik, Kapitel 15): die Zahl als Text.
\texttt{text\_zu\_zahl} baut sie Ziffer für Ziffer auf --- \texttt{*s - '0'} verwandelt
das Zeichen \texttt{'7'} in die Zahl 7 (die Umkehrung von Kapitel 23) --- und begrenzt
das Ergebnis auf 0…100, damit ein Vertipper wie „pwm 999“ die HAL nicht mit einem
unmöglichen Tastverhältnis füttert. Diese \emph{Prüfung der Eingabe} ist der erste
Schritt zu defensiver Firmware, der wir Kapitel 43 widmen.
\end{loesung}

Mit der seriellen Konsole haben wir ein universelles Werkzeug gebaut, das uns durch
alle weiteren Projekte begleitet. Im nächsten Kapitel verbinden wir sie mit einem
echten Sensor und bauen ein kleines Thermometer --- vom rohen ADC-Wert bis zur
lesbaren Temperaturanzeige.
