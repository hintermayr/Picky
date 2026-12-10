\part{Handwerk und Qualität}

# 43 Defensive Firmware

\epigraph{„Code, der nur im Guten funktioniert, ist eine Schönwetter-Brücke. Eine Brücke baut man für den Sturm.“}{--- Mammut}

Bis hierher haben wir Code geschrieben, der *funktioniert* --- wenn alles gut geht. Jetzt
lernen wir, Code zu schreiben, der auch dann noch würdevoll handelt, wenn es *nicht* gut
geht: wenn ein Sensor klemmt, eine Eingabe unsinnig ist, der Speicher ausgeht oder ein
Wert überläuft. Firmware läuft oft jahrelang ohne Aufsicht, in Geräten, an die niemand
mehr denkt. Defensiv zu programmieren heißt, für diesen stillen Dauerbetrieb zu bauen.

## Die drei Feinde

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=34mm, minimum height=14mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (in) {\textbf{Böse Eingaben}\\{\scriptsize zu groß, zu lang,}\\{\scriptsize unsinnig}};
  \node[box, right=8mm of in] (st) {\textbf{Böse Zustände}\\{\scriptsize Sensor hängt,}\\{\scriptsize Division durch 0}};
  \node[box, right=8mm of st] (ti) {\textbf{Böse Zeit}\\{\scriptsize Überlauf, Hänger,}\\{\scriptsize endloses Warten}};
\end{tikzpicture}
\caption{Die drei Quellen des Unglücks in der Firmware. Defensiver Code rechnet mit
jeder von ihnen --- bevor sie zuschlägt.}
\end{figure}

## Feind 1: Eingaben prüfen

Jede Zahl, die von außen kommt --- über UART, aus dem EEPROM, von einem Sensor --- ist
*verdächtig*, bis sie geprüft ist. Wir sahen es beim Konsolenkommando `pwm 999` (Kapitel
36): Ohne Begrenzung füttert ein Vertipper die Hardware mit Unsinn.

```c
/* Schlecht: vertraut der Eingabe blind */
void helligkeit_setzen(uint8_t prozent) {
    hal_pwm_duty_pct(prozent);          /* prozent = 200? -> Unfug */
}

/* Gut: begrenzt und meldet */
int8_t helligkeit_setzen(uint8_t prozent) {
    if (prozent > 100) return -1;        /* abweisen, nicht raten  */
    hal_pwm_duty_pct(prozent);
    return 0;                            /* 0 = alles in Ordnung   */
}
```

### Die Beschreibung im Detail

Die schlechte Variante reicht `prozent` ungeprüft weiter. Kommt dort 200 an, ist das
Verhalten der PWM bestenfalls undefiniert. Die gute Variante *prüft zuerst* und *gibt
Auskunft*: Sie weist Unsinn mit einem Rückgabewert ab, statt stillschweigend einen
Ersatzwert zu raten. Dieses Muster --- Funktionen geben einen Statuscode zurück, und der
Aufrufer prüft ihn --- zieht sich durch jede robuste Codebasis. Die Konvention „0 heißt
Erfolg, negativ heißt Fehler“ ist uralt und überall verständlich.

\begin{hinweis}[Prüfen am Rand, vertrauen im Kern]
Man prüft Eingaben einmal, an der \emph{Grenze} des Systems --- dort, wo Daten
hereinkommen. Ist ein Wert einmal als gültig erkannt, darf der innere Code ihm
vertrauen und muss nicht überall erneut prüfen. Diese Trennung in eine misstrauische
\emph{Randschicht} und einen vertrauensvollen \emph{Kern} hält den Code sowohl sicher
als auch lesbar. Ein Programm, das überall prüft, ist so schwer zu lesen wie eines, das
nirgends prüft.
\end{hinweis}

## Feind 2: Zustände absichern

Was tut der Code, wenn ein Sensor nicht antwortet? Ein naiver Warteschleifen-Code hängt
*für immer*. Defensiver Code wartet mit einem *Zeitlimit*.

```c
/* Schlecht: hängt ewig, wenn das Flag nie kommt */
while (!sensor_bereit()) { }

/* Gut: gibt nach einer Weile auf */
uint16_t versuche = 0;
while (!sensor_bereit()) {
    if (++versuche > 10000) {
        fehler_melden(FEHLER_SENSOR_TIMEOUT);
        break;                          /* nicht ewig warten */
    }
}
```

### Die Beschreibung im Detail

Die naive Schleife hat eine tödliche Annahme: dass `sensor_bereit()` *irgendwann* wahr
wird. Fällt der Sensor aus, wird es das nie --- und das Gerät friert ein, bis jemand den
Strom zieht. Die defensive Schleife zählt ihre Versuche und *gibt auf*, wenn eine
großzügige Obergrenze überschritten ist. Sie meldet den Fehler und kehrt zurück, statt
das ganze Gerät mit sich in den Abgrund zu reißen. Ein Timeout verwandelt einen
*Totalausfall* in eine *behandelbare Störung* --- der vielleicht wichtigste Reflex
defensiver Firmware.

\begin{hinweis}[Der Watchdog als letztes Netz]
Gegen den Fall, dass der Code \emph{trotz allem} hängt --- in einer Schleife, an die
niemand gedacht hat ---, gibt es den \emph{Watchdog-Timer} (Kapitel 28): einen
Hardware-Zähler, der den Chip zurücksetzt, wenn das Programm ihn nicht regelmäßig
zurückstellt. Man stellt ihn im Hauptprogramm zurück (\texttt{CLRWDT()}); hängt der Code,
bleibt das aus, und der Watchdog startet das Gerät neu. Er ersetzt keine Timeouts --- er
ist das \emph{letzte} Netz unter allen anderen.
\end{hinweis}

## Feind 3: Überlauf und Division

Den dritten Feind kennen wir schon aus Kapitel 11: Zahlen, die über ihren Typ
hinauswachsen, und die Division durch null. Defensiver Code rechnet mit beidem.

```c
uint16_t mittel(const uint16_t *werte, uint8_t n) {
    if (n == 0) return 0;                 /* Division durch 0 abfangen! */
    uint32_t summe = 0;                   /* 32 Bit gegen Überlauf      */
    for (uint8_t i = 0; i < n; i++)
        summe += werte[i];
    return (uint16_t)(summe / n);
}
```

### Die Beschreibung im Detail

Zwei Vorsichtsmaßnahmen in fünf Zeilen. Erstens: `if (n == 0) return 0` --- eine Division
durch null ist auf dem PIC nicht etwa „unendlich“, sondern ein undefiniertes Verhalten,
das zu einem falschen Ergebnis oder einem Absturz führt. Die Prüfung kostet einen
Vergleich und rettet das Gerät. Zweitens: `summe` ist `uint32_t`, obwohl die Werte 16 Bit
sind --- weil ihre *Summe* über 65 535 wachsen kann (Kapitel 11). Der breitere Typ für
die Zwischensumme ist die Standardabwehr gegen den Überlauf. Beides sind keine Tricks,
sondern feste Gewohnheiten, die man sich antrainiert, bis man sie nicht mehr bewusst
trifft.

\begin{werkstatt}[Aufgabe: Einen EEPROM-Wert robust einlesen]
Ein Gerät liest beim Start eine Kalibrierzahl (0…100) aus dem EEPROM. Ein frisches,
nie beschriebenes EEPROM liefert aber \texttt{0xFF}. Schreiben Sie eine Funktion, die
den Wert sicher einliest und bei Unsinn einen vernünftigen Standardwert nimmt.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#define KALIB_ADR     0x10
#define KALIB_DEFAULT 50

static uint8_t kalib_lesen(void)
{
    uint8_t v = nvm_read(KALIB_ADR);      /* Wrapper aus Kapitel 29 */
    if (v > 100) return KALIB_DEFAULT;    /* 0xFF (255) oder Unsinn -> Standard */
    return v;
}
\end{verbatim}

\textbf{Beschreibung.} Der Kern ist die Prüfung \texttt{v > 100}. Ein jungfräuliches
EEPROM liefert \texttt{0xFF} = 255 --- weit außerhalb des erlaubten Bereichs 0…100. Statt
diesen Unsinn als „255\,\% Kalibrierung“ zu verarbeiten, erkennt die Funktion ihn und
weicht auf einen sinnvollen Standardwert aus. Das ist exakt die
Plausibilitätsprüfung, die schon den Datenlogger in Kapitel 41 beim ersten Start
rettete.

\textbf{Warum das zählt:} Ein Gerät muss auch beim allerersten Einschalten --- wenn noch
nie etwas gespeichert wurde --- vernünftig starten. Der häufigste Anfängerfehler ist
anzunehmen, der nichtflüchtige Speicher enthalte schon sinnvolle Werte. Er enthält
beim ersten Mal, was der Hersteller hineingelegt hat: meist lauter Einsen
(\texttt{0xFF}). Wer das bedenkt, baut Geräte, die „einfach laufen“ --- und genau das ist
das Ziel defensiver Firmware.
\end{loesung}

Defensiver Code ist eine Haltung: mit dem Schlimmsten rechnen, Fehler benennen statt
verschweigen, nie ewig warten. Doch selbst der vorsichtigste Code enthält Fehler --- man
muss sie nur finden, bevor es das Gerät im Feld tut. Wie man Code *prüft*, misst und
testet, bevor man ihm vertraut, zeigt das nächste Kapitel.
