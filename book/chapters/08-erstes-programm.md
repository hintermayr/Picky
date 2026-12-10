# 8 Blink in allen Familien

\epigraph{„Das erste Programm schreibt man nur einmal --- und erinnert sich ein Leben lang.“}{--- Mammut}

Jetzt ist es so weit. Die Werkbank steht, die Toolchains sind gefunden, das Projekt
ist angelegt. In diesem Kapitel bringen wir zum ersten Mal eine LED zum Blinken ---
und zwar nicht auf einer, sondern auf allen drei Beispiel-Familien dieses Buches.
So sehen Sie von Anfang an, was gleich bleibt und was sich ändert, wenn man
denselben Gedanken über 8, 16 und 32 Bit trägt.

## Das eine Programm

Hier ist es noch einmal, das Programm aus dem Prolog --- diesmal nicht als
Verheißung, sondern als Arbeitsgerät:

```c
#include "hal.h"

int main(void)
{
    HAL_PIN_OUTPUT(B, 0);      /* RB0 als Ausgang */
    for (;;) {
        HAL_PIN_TOGGLE(B, 0);  /* Zustand umkehren */
        hal_delay_ms(500);     /* halbe Sekunde warten */
    }
    return 0;
}
```

Das Bemerkenswerte: Dieses `main.c` ist für alle drei Familien *identisch*. Kein
`#ifdef`, kein familienspezifischer Registername, nichts. Die ganze Verschiedenheit
der Hardware steckt unter der HAL, in `HAL_PIN_OUTPUT`, `HAL_PIN_TOGGLE` und
`hal_delay_ms`. Das ist die Portabilität aus Kapitel 4 in Reinform: einmal
gedacht, überall gebaut.

\begin{hinweis}[Ein Bein namens B0]
Dass die LED ausgerechnet an \texttt{RB0} hängt, ist Konvention, nicht Zwang. Die
HAL-Makros nehmen den Portbuchstaben (\texttt{B}) und die Bitnummer (\texttt{0})
getrennt entgegen und setzen daraus intern die richtigen Register zusammen. Hängt
Ihre LED woanders, ändern Sie schlicht die beiden Angaben --- etwa
\texttt{HAL\_PIN\_OUTPUT(D, 0)} für den PIC32 unseres Beispiels, dessen LED an
\texttt{RD0} sitzt.
\end{hinweis}

## Dreimal bauen

Drücken Sie *Build*. Picky setzt die Kette aus Kapitel 6 zusammen --- passend zu
der Familie, die Sie in `.picky/` gewählt haben --- und erzeugt eine `.hex`. Im
Ausgabefenster sehen Sie die rohen Aufrufe vorbeiziehen. Je nach Familie geschieht
Unterschiedliches, obwohl Ihr `main.c` dasselbe blieb:

**8-Bit (PIC16, SDCC).** Die freie Kette übersetzt mit `sdcc -mpic14`, linkt mit
`gplink` und liefert eine `.hex`. Das ist die Familie, mit der wir das allererste
Beispiel dieses Projekts gebaut und im Simulator laufen gesehen haben --- hier ist
alles klein und überschaubar.

**16-Bit (dsPIC, XC16).** Jetzt tritt `xc16-gcc` an, mit `-mcpu=33FJ128MC802`, dem
Linkerskript des Geräts (`-T`) und einer abschließenden Wandlung von `.elf` nach
`.hex` mittels `xc16-bin2hex`. Unter der HAL werden nun 16-Bit-Register
beschrieben, und die LED-Logik spricht `TRISB`/`LATB` des dsPIC an.

**32-Bit (PIC32, XC32).** Hier arbeitet `xc32-gcc` mit `-mprocessor=32MX795F512L`
und dem Device Family Pack (`-mdfp=`). Unter der HAL fallen die Register nun 32 Bit
breit aus, und die Verzögerung stützt sich auf den MIPS-Core-Timer statt auf eine
Zählschleife. Ihr `main.c` merkt davon nichts.

| Familie | Compiler-Aufruf (gekürzt)          | Besonderheit |
|---------|------------------------------------|--------------|
| PIC16   | `sdcc -mpic14 -p16f877a`           | freie Kette, direkt `.hex` |
| dsPIC   | `xc16-gcc -mcpu=33FJ128MC802 -T ...` | Linkerskript nötig, dann `bin2hex` |
| PIC32   | `xc32-gcc -mprocessor=... -mdfp=...`   | Device Family Pack nötig |

\begin{hinweis}[Dieselbe LED, drei Wege ins Silizium]
Halten Sie sich vor Augen, was hier geschieht: \emph{Eine} Quelldatei, \emph{drei}
völlig verschiedene Compiler, drei verschiedene Registerwelten --- und am Ende
dreimal dasselbe Verhalten. Das ist kein Zufall, sondern das Ergebnis sorgfältiger
Abstraktion. Wer das einmal mit eigenen Augen gesehen hat, versteht, warum sich die
Mühe einer HAL lohnt.
\end{hinweis}

## Vom Bauen zum Blinken

Eine `.hex` ist noch kein Licht. Zwei Wege führen weiter, und beide sind in diesem
Buch vorgesehen.

**Der Simulator.** Für die 8-Bit-Welt lässt sich die `.hex` ohne jede Hardware in
*gpsim* laden und ausführen. Man sieht die Register sich ändern, kann Schritt für
Schritt vorgehen und zusehen, wie das Bit in `LATB` kippt. Genau so haben wir das
erste Beispiel dieses Projekts verifiziert, bevor je ein Chip im Spiel war. Für
das Lernen ist das unbezahlbar: Der Simulator lügt nicht und verzeiht Geduld.

**Die echte Hardware.** Hängt ein Programmer am Rechner, überträgt *Flash auf
Gerät* die `.hex` in den Chip. Reset --- und die LED blinkt. Für 16- und 32-Bit
führt dieser Weg über Microchips IPE; Picky ruft es im Hintergrund auf.

\begin{hinweis}[Was in diesem Buch verifiziert ist --- und was nicht]
Ehrlichkeit gehört zum Handwerk. In diesem Projekt ist das 8-Bit-Beispiel
tatsächlich im Simulator \emph{gelaufen}; die 16- und 32-Bit-Beispiele sind bis zur
fertigen \texttt{.hex} \emph{gebaut} und ihr Maschinencode per Disassembler
geprüft, aber nicht auf echter Hardware erprobt. Wo dieses Buch von „verifiziert“
spricht, meint es genau das --- und sagt dazu, auf welcher Stufe. Diese
Unterscheidung werden Sie als eigene Angewohnheit schätzen lernen: Sagen Sie immer,
\emph{wie weit} Sie etwas geprüft haben.
\end{hinweis}

\begin{werkstatt}[Ihr erstes Licht]
Bringen Sie jetzt Ihre erste LED zum Blinken --- im Simulator, wenn keine Hardware
da ist, sonst auf dem Chip:

\begin{enumerate}
  \item \emph{Build} drücken. Entsteht eine \texttt{.hex}? Welche Aufrufe sehen Sie im Log?
  \item Ohne Hardware: Laden Sie die \texttt{.hex} in gpsim und lassen Sie sie laufen.
    Beobachten Sie, wie sich \texttt{LATB} verändert.
  \item Mit Hardware: \emph{Flash auf Gerät}, dann Reset. Blinkt es?
  \item Ändern Sie \texttt{hal\_delay\_ms(500)} auf \texttt{100}. Bauen, flashen ---
    blinkt es jetzt schneller?
\end{enumerate}

Der letzte Punkt ist der wichtigste. In dem Moment, in dem \emph{Sie} die
Blinkfrequenz ändern und die Maschine gehorcht, ist aus dem Lesen ein Können
geworden. Willkommen in der eingebetteten Welt.
\end{werkstatt}

Die LED blinkt. Was im Prolog als kleines Wunder erschien, ist nun ein Handgriff,
den Sie beherrschen. Doch ein guter Handwerker begnügt sich nicht damit, dass es
funktioniert --- er will wissen, *warum*. Im nächsten Kapitel öffnen wir die
`.hex`-Datei und verfolgen, wie aus unseren vier Zeilen C ein Speicherabbild wird,
Byte für Byte.
