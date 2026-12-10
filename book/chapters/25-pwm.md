# 25 PWM: analog wirken mit digitalen Mitteln

\epigraph{„Schnell genug blinken sieht aus wie Leuchten.“}{--- Mammut}

Im letzten Kapitel hat der Chip die analoge Welt gelesen. Jetzt lernt er, analog zu
*wirken* --- einen Motor halb so schnell drehen zu lassen, eine LED zu dimmen, einen
Servo zu stellen. Das Verblüffende: Er kann an seinen Beinen nur voll an oder voll
aus ausgeben, nichts dazwischen. Der Trick, der daraus ein stufenloses „Dazwischen“
macht, heißt *Pulsweitenmodulation* (PWM) --- und er ist so einfach wie genial.

## Das Prinzip: schnell an und aus

Schaltet man ein Bein sehr schnell an und aus, so zählt für die Last nicht mehr der
Momentanwert, sondern der *Durchschnitt*. Ist das Bein die Hälfte der Zeit an, kommt
im Mittel die halbe Spannung an --- die LED leuchtet halb hell, der Motor dreht halb
so schnell. Den Anteil der An-Zeit an der Gesamtperiode nennt man *Tastverhältnis*
(engl.\ *duty cycle*), angegeben in Prozent.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, yscale=0.7]
  \foreach \y/\lab/\on in {0/{25\,\%}/0.5, 3/{50\,\%}/1.0, 6/{75\,\%}/1.5} {
    \draw[pickyGray, -{Stealth[length=1.8mm]}] (-0.2,\y) -- (8.4,\y);
    \node[anchor=east, pickyAccentD] at (-0.3,\y+0.5) {\lab};
    \foreach \p in {0,2,4,6} {
      \draw[pickyAccent, line width=1pt]
        (\p,\y) -- (\p,\y+1) -- (\p+\on,\y+1) -- (\p+\on,\y) -- (\p+2,\y);
    }
  }
  \draw[pickyGray, dashed] (0,-0.4) -- (0,7.2);
  \draw[pickyGray, dashed] (2,-0.4) -- (2,7.2);
  \node[anchor=north, pickyGray] at (1,-0.4) {eine Periode};
\end{tikzpicture}
\caption{Pulsweitenmodulation: gleiche Periode, verschiedene An-Anteile. Je breiter
der Puls, desto höher die mittlere Leistung --- oben 25\,\%, Mitte 50\,\%, unten 75\,\%.}
\end{figure}

Zwei Größen beschreiben ein PWM-Signal: die *Frequenz* (wie oft pro Sekunde eine
Periode durchläuft) und das *Tastverhältnis* (wie breit der An-Puls innerhalb der
Periode ist). Die Frequenz muss hoch genug sein, damit die Last das Flackern nicht
mehr „sieht“ --- bei einer LED reichen ein paar hundert Hertz, ein Motor braucht oft
mehr, ein Servo verlangt genau 50 Hz mit sehr schmalen Pulsen.

## PWM mit der HAL

Die HAL trennt die beiden Größen sauber:

```c
void hal_pwm_init(uint32_t freq);     /* Frequenz festlegen, PWM starten */
void hal_pwm_duty_pct(uint8_t pct);    /* Tastverhältnis 0 … 100 % setzen */
```

Eine LED, die sanft heller und dunkler atmet:

```c
#include "hal.h"

int main(void)
{
    hal_pwm_init(1000);               /* 1 kHz — weit über der Flimmergrenze */

    for (;;) {
        for (uint8_t p = 0; p <= 100; p++) {   /* aufhellen */
            hal_pwm_duty_pct(p);
            hal_delay_ms(10);
        }
        for (uint8_t p = 100; p > 0; p--) {    /* abdunkeln */
            hal_pwm_duty_pct(p);
            hal_delay_ms(10);
        }
    }
}
```

Beschreiben wir den Ablauf. `hal_pwm_init(1000)` stellt die PWM-Hardware auf 1
Kilohertz --- weit schneller, als das Auge folgen kann, sodass die LED gleichmäßig
leuchtet statt zu flackern. Die erste innere Schleife erhöht das Tastverhältnis Schritt
für Schritt von 0 auf 100 %; bei 10 ms pro Schritt dauert das Aufhellen rund eine
Sekunde. Die zweite Schleife senkt es wieder. Das Ergebnis ist das vertraute
„Atmen“ einer LED. Beachten Sie die zweite Schleifenbedingung `p > 0` statt `p >= 0`:
Weil `p` ein `uint8_t` ist, würde `p >= 0` nie falsch und die Schleife liefe ewig ---
genau die Vorzeichen-Falle aus Kapitel 11.

\begin{hinweis}[Hinter \texttt{duty\_pct} steckt die 16-Bit-Regel]
Intern rechnet die HAL das Prozent-Tastverhältnis in einen Vergleichswert für das
PWM-Register um. Auf dem pic14 war genau diese Rechnung die Quelle des berüchtigten
SDCC-Codegen-Fehlers (Kapitel 46) --- eine 32-Bit-Division unmittelbar vor
SFR-Bitzugriffen. Darum rechnet \texttt{hal\_pwm\_duty\_pct} dort bewusst in reiner
16-Bit-Arithmetik. Ein schönes Beispiel dafür, wie Hardware-Eigenheiten bis in die
Wahl des Zahlentyps durchschlagen.
\end{hinweis}

## Der Servo: PWM mit Bedeutung

Ein Modellbau-*Servo* ist ein hübsches Sonderbeispiel. Er erwartet eine feste
Frequenz von 50 Hz (also eine Periode alle 20 Millisekunden), und die *Breite* des
Pulses --- nicht sein Prozentsatz an der Periode --- bestimmt den Winkel: etwa 1 ms für
den linken Anschlag, 1,5 ms für die Mitte, 2 ms für rechts. Hier interessiert also
die absolute Pulsbreite, nicht das Tastverhältnis in Prozent --- ein Grund, warum die
Werkstatt in Kapitel 38 den Servo gesondert behandelt.

\begin{werkstatt}[Aufgabe: LED-Helligkeit per Poti]
Verbinden Sie den ADC aus Kapitel 24 mit der PWM: Ein Potentiometer an einem
ADC-Kanal soll die Helligkeit einer LED stufenlos steuern. Entwerfen Sie die
Hauptschleife --- und achten Sie auf die Umrechnung des 10-Bit-ADC-Werts in ein
Prozent-Tastverhältnis.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
hal_adc_init();
hal_pwm_init(1000);
for (;;) {
    uint16_t roh = hal_adc_read(0);         /* 0 … 1023 */
    uint8_t  pct = (uint8_t)((uint32_t)roh * 100u / 1023u);
    hal_pwm_duty_pct(pct);                   /* Helligkeit folgt dem Poti */
}
\end{verbatim}

\textbf{Beschreibung.} Der ADC liefert 0…1023, die PWM will 0…100. Die Umrechnung
ist \texttt{roh * 100 / 1023} --- aber \texttt{roh * 100} wird bis
$1023 \times 100 = 102\,300$ groß und sprengt \texttt{uint16\_t} (Kapitel 11!). Darum
der Cast \texttt{(uint32\_t)roh}, der die Multiplikation auf 32 Bit hebt; nach der
Division durch 1023 passt das Ergebnis (0…100) wieder in \texttt{uint8\_t}. Dreht man
das Poti, wandert der ADC-Wert, das Tastverhältnis folgt, und die LED wird stufenlos
heller oder dunkler. Hier greifen gleich drei frühere Kapitel ineinander: der ADC
(24), die Breiten-Sorgfalt (11) und die PWM dieses Kapitels --- ein erstes kleines
System aus mehreren Peripherien. Genau solche Verknüpfungen sind das Handwerk der
Firmware.
\end{loesung}

Der Chip kann nun analog messen und analog wirken. Was ihm noch fehlt, ist das
Gespräch mit anderen Bausteinen --- mit Sensoren, Speichern, Displays, die nicht über
einfache Beine, sondern über eigene Bus-Protokolle angebunden sind. Den Anfang macht
der schnellste und einfachste dieser Busse: das SPI. Ihm gehört das nächste Kapitel.
