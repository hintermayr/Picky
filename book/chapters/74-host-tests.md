# 74 Firmware auf dem PC testen

\epigraph{„Prüfe die Logik dort, wo das Prüfen leicht ist --- nicht dort, wo der Fehler teuer wird.“}{--- Mammut}

Firmware zu testen gilt als mühsam: Man flasht, beobachtet LEDs, rät. Doch ein großer Teil
jeder Firmware ist gar nicht hardwareabhängig --- ein Entprellalgorithmus, ein Zustandsautomat,
eine CRC-Berechnung, ein Ringpuffer, ein Filter. Diese *Logik* lässt sich auf dem PC testen,
schnell und automatisch, lange bevor ein Chip ins Spiel kommt. Dieses Kapitel zeigt, wie man
Firmware so baut, dass ihr Kern auf dem Entwicklungsrechner prüfbar wird --- die vielleicht
wirkungsvollste Qualitätsmaßnahme überhaupt.

## Die Idee: Logik von Hardware trennen

Der Schlüssel ist eine saubere Trennung (die uns durch das ganze Buch begleitet hat): Der
*Algorithmus* weiß nichts von Registern; er bekommt Werte herein und gibt Werte heraus. Nur
eine dünne Schicht darum herum spricht die Hardware an. Genau diese Trennung macht die
Picky-HAL vor (Kapitel 34) --- und sie ist zugleich die Voraussetzung fürs Testen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  core/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt, fill=pickyAccent!14,
               minimum width=30mm, minimum height=10mm, align=center},
  hw/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt, fill=codeBg,
             minimum width=26mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt}]
  \node[core] (c) {\textbf{Logik}\\{\scriptsize Automat, CRC, Filter}};
  \node[hw, above right=4mm and 14mm of c] (real) {echte HAL\\{\scriptsize auf dem PIC}};
  \node[hw, below right=4mm and 14mm of c] (mock) {Test-HAL\\{\scriptsize auf dem PC}};
  \draw[arr] (c) -- (real);
  \draw[arr] (c) -- (mock);
  \node[pickyGray, font=\scriptsize, right=1mm of real] {Produktion};
  \node[pickyGray, font=\scriptsize, right=1mm of mock] {Test};
\end{tikzpicture}
\caption{Dieselbe Logik läuft gegen die echte HAL (auf dem Chip) oder gegen eine Test-HAL (auf dem PC) --- so wird der Kern prüfbar.}
\end{figure}

## Ein erster Test, ganz ohne Hardware

Nehmen wir die CRC-Funktion aus Kapitel 71. Sie ist reine Logik --- Bytes rein, Prüfwert raus.
Ein Test dafür ist ein gewöhnliches C-Programm, das man auf dem PC übersetzt und ausführt:

```c
/* test_crc.c -- auf dem PC mit gcc übersetzen und laufen lassen */
#include <assert.h>
#include <stdio.h>
#include "crc.h"            /* dieselbe crc16() wie in der Firmware */

int main(void) {
    /* Bekannter Prüfwert für "123456789" mit CRC-16/CCITT-FALSE: 0x29B1 */
    const uint8_t daten[] = "123456789";
    uint16_t c = crc16(daten, 9);
    assert(c == 0x29B1);              /* bricht ab, wenn falsch */

    /* Leere Eingabe: der Startwert bleibt */
    assert(crc16(daten, 0) == 0xFFFF);

    printf("Alle CRC-Tests bestanden.\n");
    return 0;
}
```

`assert` prüft eine Bedingung und bricht mit einer Meldung ab, wenn sie falsch ist. Übersetzt
man `test_crc.c` zusammen mit `crc.c` auf dem PC (`gcc crc.c test_crc.c -o test && ./test`),
läuft die *exakt dieselbe* CRC-Funktion wie auf dem Chip --- nur eben in Sekunden geprüft,
automatisch, immer wieder. Findet man einen Fehler, behebt man ihn hier, nicht auf dem
fahrenden Gerät.

\begin{hinweis}[Dieselbe Quelle, zwei Welten]
Das Entscheidende: Es ist \emph{dieselbe} \texttt{crc.c}, die auf dem PIC läuft --- nicht eine
Kopie, nicht eine Nachbildung. Deshalb beweist der PC-Test etwas über die \emph{echte}
Firmware. Das funktioniert, weil die Funktion \emph{portabel} ist: nur \texttt{uint}-Typen,
kein Register, keine Hardware. Je mehr Ihrer Firmware so geschrieben ist --- portable Logik,
von der Hardware getrennt ---, desto größer der Anteil, den Sie auf dem PC absichern können,
bevor Sie je flashen.
\end{hinweis}

## Die Hardware vortäuschen: Mocking der HAL

Was ist mit Logik, die *doch* die HAL benutzt --- ein Zustandsautomat, der `HAL_PIN_READ`
abfragt? Hier hilft *Mocking* (das Vortäuschen): Für den Test ersetzt man die HAL durch eine
*Test-Version*, die keine echte Hardware anspricht, sondern Werte liefert, die der Test
vorgibt, und festhält, was die Logik geschrieben hat.

```c
/* test_hal.c -- eine Attrappe der HAL für den PC-Test */
static uint8_t pin_eingang;      /* der Test setzt das */
static uint8_t pin_ausgang;      /* der Test prüft das */

uint8_t hal_pin_read_mock(void)  { return pin_eingang; }
void    hal_pin_write_mock(uint8_t v) { pin_ausgang = v; }

/* im Test: */
pin_eingang = 1;                 /* "Taster gedrückt" vortäuschen */
entprell_schritt();              /* die echte Logik laufen lassen */
/* ... mehrfach aufrufen, Zeit vortäuschen ... */
assert(pin_ausgang == 1);        /* hat die Logik richtig reagiert? */
```

So prüft man selbst hardwarenahe Logik auf dem PC: Man *spielt* der Logik Eingänge vor und
*liest* ihre Ausgänge ab, ohne einen einzigen echten Pin. Besonders Zustandsautomaten
(Kapitel 51) lassen sich so erschöpfend testen --- man schickt ihnen jede mögliche
Ereignisfolge und prüft, dass sie stets im richtigen Zustand landen.

## Testen als Gewohnheit

Der Gewinn wächst mit der Gewohnheit. Ein kleiner Satz von Tests, der bei jeder Änderung läuft
(von Hand oder automatisch in einer CI-Pipeline, Kapitel 54), fängt Fehler in dem Moment, in
dem man sie einbaut --- nicht Wochen später im Feld. Gerade die *Regression* (ein alter, längst
behobener Fehler kehrt zurück, weil eine neue Änderung ihn wieder aufreißt) wird so unmöglich:
Der Test, der ihn einst fand, findet ihn wieder.

\begin{aufgabe}[Einen Ringpuffer testen]
Entwerfen Sie die Testfälle für den Ringpuffer aus Kapitel 52 --- was alles muss ein guter
Test abdecken, damit Sie dem Puffer wirklich trauen? Nennen Sie mindestens vier Fälle und
begründen Sie, warum gerade die \emph{Randfälle} die wichtigsten sind.
\end{aufgabe}

\begin{loesung}
Mindestens vier Fälle: \textbf{(1) Leerer Puffer:} \texttt{rb\_hat\_daten} muss falsch
melden; Lesen darf nicht aufgerufen werden. \textbf{(2) Ein Element rein, eins raus:} das
Gelesene gleicht dem Geschriebenen. \textbf{(3) Voller Puffer:} nach \texttt{RB\_SIZE-1}
Elementen muss \texttt{rb\_schreiben} 0 (voll) zurückgeben und das Element \emph{nicht}
annehmen --- prüfen, dass nichts überschrieben wird. \textbf{(4) Der Umlauf (wrap):} genug
schreiben und lesen, dass \texttt{head}/\texttt{tail} über das Array-Ende springen, und
prüfen, dass die Reihenfolge stimmt --- \emph{hier} sitzen die meisten Ringpuffer-Fehler.
Weitere: abwechselnd schreiben/lesen über viele Runden; Füllstand prüfen. Die \textbf{Randfälle}
(leer, voll, Umlauf) sind die wichtigsten, weil der ,,normale`` Fall (ein bisschen rein, ein
bisschen raus) fast immer funktioniert --- Fehler verstecken sich an den \emph{Grenzen}: die
Zelle, die immer leer bleibt (Kapitel 52), der Überlauf des Index, der Übergang voll/leer. Ein
Test, der nur den Normalfall prüft, gibt falsche Sicherheit; einer, der die Ränder quält,
findet die echten Bugs. Darum zielt gutes Testen immer zuerst auf die Grenzen.
\end{loesung}

Mit Host-Tests sichern wir den Kern der Firmware, bevor Hardware ins Spiel kommt. Firmware
aber lebt nicht nur aus Logik --- sie *zeigt* etwas, dem Menschen gegenüber. Wie man Displays
ansteuert, von der einfachen Ziffernanzeige bis zum Grafik-LCD, nimmt sich das nächste Kapitel
vor.
