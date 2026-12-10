# 24 ADC: die analoge Welt in Zahlen

\epigraph{„Die Wirklichkeit kennt kein An und Aus --- nur Mehr und Weniger.“}{--- Mammut}

Bisher war unsere Welt digital: ein Bein hoch oder runter, ein Bit null oder eins.
Die Wirklichkeit aber ist analog. Eine Temperatur ist nicht an oder aus, sie ist
23,4 Grad; eine Spannung gleitet stufenlos. Um solche Größen zu erfassen, braucht der
Mikrocontroller ein besonderes Organ: den *Analog-Digital-Wandler* (ADC). Er misst
eine Spannung und verwandelt sie in eine Zahl --- und öffnet damit dem Chip die Tür
zur physischen Welt.

## Von der Spannung zur Zahl

Ein ADC vergleicht die zu messende Spannung mit einer *Referenzspannung* und drückt
das Verhältnis als ganze Zahl aus. Die Feinheit der Umsetzung bestimmt die
*Auflösung*: Ein 10-Bit-ADC, wie ihn viele PICs haben, teilt den Bereich in
$2^{10} = 1024$ Stufen (0 bis 1023). Liegt die Referenz bei 5 Volt, so entspricht

$$ \text{Spannung} = \frac{\text{ADC-Wert}}{1023} \times 5\,\text{V} $$

Ein ADC-Wert von 0 bedeutet 0 Volt, 1023 bedeutet volle 5 Volt, und 512 ungefähr die
Hälfte, also 2,5 Volt. Jede Stufe ist rund 4,9 Millivolt breit --- feiner kann dieser
ADC nicht unterscheiden.

\begin{hinweis}[Die Referenz ist das Maß aller Dinge]
Der ADC misst nicht absolut, sondern \emph{relativ zur Referenz}. Schwankt die
Referenzspannung (etwa weil sie an der schwankenden Versorgung hängt), wandern alle
Messwerte mit. Für genaue Messungen nimmt man eine stabile Referenz. Die HAL nutzt
standardmäßig die Versorgungsspannung als Referenz --- bequem, aber nur so genau wie
die Versorgung selbst.
\end{hinweis}

## ADC mit der HAL

Die HAL macht das Messen zu zwei Aufrufen:

```c
void     hal_adc_init(void);              /* Wandler einschalten */
uint16_t hal_adc_read(uint8_t channel);   /* einen Kanal messen  */
```

Ein PIC hat mehrere ADC-*Kanäle*, jeder an ein bestimmtes Bein geführt. `hal_adc_read(0)`
misst Kanal 0 (oft Bein AN0). Ein Programm, das eine Spannung misst und über UART
meldet:

```c
#include "hal.h"

int main(void)
{
    hal_uart_init(9600);
    hal_adc_init();
    hal_timer0_init_ms(1000);        /* einmal pro Sekunde messen */

    for (;;) {
        if (hal_timer0_expired()) {
            uint16_t roh = hal_adc_read(0);   /* 0 … 1023 */
            /* in Millivolt umrechnen: (roh * 5000) / 1023 */
            uint16_t mv = (uint16_t)(((uint32_t)roh * 5000u) / 1023u);
            uart_zahl16(mv);
            hal_uart_puts(" mV\r\n");
        }
    }
}
```

Der entscheidende Trick steckt in der Umrechnung. `roh * 5000` kann bis
$1023 \times 5000 = 5\,115\,000$ werden --- weit über die 65 535, die ein `uint16_t`
fasst (Kapitel 11!). Darum hebt der Cast `(uint32_t)roh` die Rechnung auf 32 Bit,
*bevor* multipliziert wird; erst nach der Division durch 1023 passt das Ergebnis
wieder in 16 Bit. Wer diesen Cast vergisst, bekommt durch einen stillen Überlauf
völlig falsche Millivolt --- ohne jede Fehlermeldung. Es ist genau die Breiten-Falle
aus Kapitel 11, hier in freier Wildbahn.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  % Achsen
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (6.4,0) node[right]{Zeit / Spannung};
  \draw[-{Stealth[length=2mm]}, pickyGray] (0,0) -- (0,3.4) node[above]{ADC-Wert};
  % analoge Rampe
  \draw[pickyAccentD, line width=1pt] (0,0) -- (6,3);
  % Quantisierungs-Treppe
  \draw[pickyAccent, line width=1.1pt]
    (0,0) -- (1,0) -- (1,0.5) -- (2,0.5) -- (2,1) -- (3,1) -- (3,1.5)
    -- (4,1.5) -- (4,2) -- (5,2) -- (5,2.5) -- (6,2.5);
  \node[pickyAccentD, anchor=west] at (3.1,3.05) {analoge Spannung};
  \node[pickyAccent, anchor=west] at (4.1,2.15) {digitale Stufen};
  \foreach \y/\l in {0.5/1,1/2,1.5/3,2/4,2.5/5} {
    \draw[pickyGray, dashed, line width=0.3pt] (0,\y) -- (0.06,\y);
  }
\end{tikzpicture}
\caption{Quantisierung: Der ADC presst die stufenlose Spannung in diskrete Stufen.
Jede Treppenstufe ist eine ganze Zahl; dazwischen kann er nicht unterscheiden.}
\end{figure}

\begin{hinweis}[{Analoges Bein, digitaler Modus}]
Erinnern Sie sich an die GPIO-Falle (Kapitel 19): Nach Reset sind manche Beine im
\emph{analogen} Modus, andere im digitalen. Für den ADC muss das Messbein
\emph{analog} bleiben (oder analog geschaltet werden) --- für einen digitalen Eingang
am selben Port muss es \emph{digital} sein. Verwechselt man das, misst der ADC Unsinn
oder der Digitaleingang liest nichts. Der Konfigurator setzt das passend; von Hand
ist es das Register \texttt{ANSEL}/\texttt{AD1PCFG}.
\end{hinweis}

## Rauschen und Mittelwert

Reale Messungen *rauschen*: Zwei schnell hintereinander gemessene Werte unterscheiden
sich oft um ein paar Stufen, auch wenn sich die Spannung gar nicht geändert hat. Die
einfachste Gegenmaßnahme ist der *gleitende Mittelwert* --- mehrere Messungen mitteln,
um das Zittern herauszurechnen.

\begin{werkstatt}[Aufgabe: Acht Messungen mitteln]
Schreiben Sie eine Funktion \texttt{uint16\_t adc\_mittel(uint8\_t kanal)}, die acht
Messungen desselben Kanals nimmt und ihren Mittelwert liefert. Achten Sie besonders
auf die Typbreite der Summe.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
uint16_t adc_mittel(uint8_t kanal)
{
    uint16_t summe = 0;              /* 8 x max. 1023 = 8184 < 65535: ok */
    for (uint8_t i = 0; i < 8; i++)
        summe += hal_adc_read(kanal);
    return summe >> 3;              /* durch 8 teilen = 3 Bit schieben */
}
\end{verbatim}

\textbf{Beschreibung.} Die Summe von acht 10-Bit-Werten ist höchstens
$8 \times 1023 = 8184$ --- das passt noch bequem in \texttt{uint16\_t} (bis 65 535),
also brauchen wir hier \emph{kein} \texttt{uint32\_t}. Hätten wir \emph{tausend}
Werte gemittelt, sähe es anders aus (Kapitel 11). Das Teilen durch 8 schreiben wir
als \texttt{>> 3} (Kapitel 12): ein Rechtsschub um drei Bit ist dasselbe wie die
Division durch $2^3 = 8$ und auf kleinen PICs deutlich billiger als eine echte
Division. Weil 8 eine Zweierpotenz ist, geht das glatt auf --- bei einer krummen
Anzahl müsste man wirklich dividieren. Der Mittelwert glättet das Rauschen: Je mehr
Messungen, desto ruhiger der Wert, aber desto träger die Reaktion --- ein weiterer
Zeit-gegen-Qualität-Tausch.
\end{loesung}

Der Chip kann nun die analoge Welt \emph{lesen}. Im nächsten Kapitel lernt er, auch
analog zu \emph{wirken} --- nicht durch eine echte veränderliche Spannung, sondern
durch einen eleganten Trick, der mit schnellem An und Aus den Eindruck von Dazwischen
erzeugt: die Pulsweitenmodulation.
