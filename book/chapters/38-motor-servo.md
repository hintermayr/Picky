# 38 Werkstatt: Motor und Servo

\epigraph{„Einen Motor zu steuern heißt, Energie zu dosieren --- und das kann der Chip nur durch schnelles An und Aus.“}{--- Mammut}

Bisher hat unser Gerät gemessen und gemeldet. Jetzt lassen wir es *handeln*: Wir
steuern einen Gleichstrommotor in Geschwindigkeit und einen Modellbau-Servo im Winkel.
Beide gehorchen der PWM aus Kapitel 25 --- aber auf unterschiedliche Weise, und gerade
der Unterschied ist lehrreich.

## Der Gleichstrommotor: Tempo per Tastverhältnis

Ein Gleichstrommotor dreht umso schneller, je höher die mittlere Spannung an ihm liegt.
Und mittlere Spannung erzeugt man, wie wir wissen, mit PWM: Je breiter der An-Puls,
desto mehr Energie, desto schneller der Motor. Das Tastverhältnis *ist* die
Geschwindigkeit.

\begin{hinweis}[Niemals den Motor direkt ans Bein]
Ein Mikrocontroller-Bein liefert wenige Milliampere --- ein Motor zieht Hundert mal
mehr und erzeugt beim Abschalten gefährliche Spannungsspitzen. \textbf{Zwischen Chip
und Motor gehört immer ein Treiber} (ein Transistor, eine H-Brücke) und eine
Freilaufdiode. Der Chip steuert nur das \emph{Gate} des Treibers mit seinem
PWM-Signal; die Leistung fließt über den Treiber. Verbindet man den Motor direkt, ist
das Bein --- oft der ganze Chip --- schnell zerstört. Diese Hardware-Regel ist so
wichtig wie jede Zeile Code.
\end{hinweis}

Das Steuern selbst ist dann trivial --- es ist die PWM aus Kapitel 25:

```c
hal_pwm_init(20000);        /* 20 kHz: oberhalb des hörbaren Bereichs */
hal_pwm_duty_pct(60);       /* 60 % -> etwa 60 % Tempo */
```

Die hohe Frequenz von 20 kHz ist Absicht: Darunter pfeift der Motor hörbar im
PWM-Takt; oberhalb der Hörgrenze läuft er leise. Die Last --- die Trägheit des Rotors ---
glättet das schnelle An und Aus zu einer gleichmäßigen Drehung.

## Der Servo: Winkel per Pulsbreite

Der Servo tickt anders, und das überrascht viele. Er erwartet ein Signal mit *fester*
Frequenz von 50 Hz --- also eine Periode alle 20 Millisekunden --- und liest aus der
*Breite* des An-Pulses den Zielwinkel:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, yscale=0.6]
  \foreach \y/\lab/\w in {0/{1{,}0 ms $\to$ links}/0.5, 2.6/{1{,}5 ms $\to$ Mitte}/0.75, 5.2/{2{,}0 ms $\to$ rechts}/1.0} {
    \draw[pickyGray, -{Stealth[length=1.6mm]}] (-0.2,\y) -- (8.6,\y);
    \node[anchor=east, pickyAccentD, font=\scriptsize] at (-0.3,\y+0.5) {\lab};
    \draw[pickyAccent, line width=1pt]
      (0,\y) -- (0,\y+1) -- (\w,\y+1) -- (\w,\y) -- (4,\y) -- (4,\y+1) -- (4+\w,\y+1) -- (4+\w,\y) -- (8,\y);
  }
  \node[pickyGray, font=\scriptsize] at (4,-0.6) {Periode: 20 ms (50 Hz), konstant};
\end{tikzpicture}
\caption{Der Servo: Die Periode bleibt 20 ms, nur die Pulsbreite (1–2 ms) bestimmt den
Winkel. Hier zählt die absolute Breite, nicht das Prozent-Tastverhältnis.}
\end{figure}

Rund 1,0 ms Pulsbreite bedeuten den linken Anschlag, 1,5 ms die Mitte, 2,0 ms rechts.
Weil hier die *absolute Breite* zählt und nicht der Prozentanteil an der Periode,
passt die prozentbasierte `hal_pwm_duty_pct` nicht gut: 1,5 ms von 20 ms sind nur 7,5 %
--- und der nutzbare Winkelbereich läge zwischen 5 % und 10 %, viel zu grob aufgelöst.
Der Servo verlangt darum eine eigene kleine Ansteuerung.

## Servo ansteuern --- ohne feine PWM

Wenn die PWM-Auflösung nicht reicht, erzeugt man den Puls von Hand: 50-mal pro Sekunde
ein genau bemessener High-Puls, den Rest Low. Das Muster:

```c
#include "hal.h"
#define SERVO B, 1

/* Winkel 0..180 Grad -> Pulsbreite 1000..2000 us */
static void servo_puls(uint8_t grad)
{
    uint16_t us = 1000u + (uint16_t)((uint32_t)grad * 1000u / 180u);
    HAL_PIN_WRITE(SERVO, 1);
    hal_delay_us(us);               /* High fuer die Pulsbreite */
    HAL_PIN_WRITE(SERVO, 0);
    /* Rest der 20-ms-Periode Low: 20000 - us, grob */
    hal_delay_ms(20);
}

int main(void)
{
    HAL_PIN_OUTPUT(SERVO);
    for (;;) {
        servo_puls(0);    for (uint8_t i=0;i<10;i++) servo_puls(0);
        servo_puls(90);   for (uint8_t i=0;i<10;i++) servo_puls(90);
        servo_puls(180);  for (uint8_t i=0;i<10;i++) servo_puls(180);
    }
}
```

## Die Beschreibung im Detail

`servo_puls` rechnet zuerst den Winkel in eine Pulsbreite um: 0° ergibt 1000 µs, 180°
ergibt 2000 µs, dazwischen linear. Beachten Sie wieder den 32-Bit-Cast --- `grad *
1000` wird bis 180 000 groß und sprengt `uint16_t` (Kapitel 11). Dann zieht
`HAL_PIN_WRITE(SERVO, 1)` das Bein auf High, `hal_delay_us(us)` hält diesen Puls genau
`us` Mikrosekunden, und `HAL_PIN_WRITE(SERVO, 0)` beendet ihn. Die anschließende Pause
füllt (grob) den Rest der 20-ms-Periode.

\begin{hinweis}[Dieses Beispiel blockiert --- bewusst]
Die \texttt{hal\_delay}-Aufrufe halten die Schleife an --- für ein reines Servo-Demo in
Ordnung, aber in einem Gerät, das nebenbei anderes tun soll, ein Problem (Kapitel 20).
Die saubere Lösung erzeugt den Servo-Puls mit einem \emph{Timer-Interrupt}, der alle
20\,ms feuert und die Pulsbreite hardwaregenau abmisst, während die Hauptschleife frei
bleibt. Das ist deutlich aufwendiger --- hier zeigen wir bewusst erst die einfache,
verständliche Variante und benennen ihre Grenze. Genau dieses Abwägen zwischen „einfach
und blockierend“ und „aufwendig und nebenläufig“ ist tägliche Firmware-Praxis.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Servo folgt dem Poti]
Ein Potentiometer am ADC soll den Servo-Winkel stellen: Poti links $\to$ Servo links,
Poti rechts $\to$ Servo rechts. Schreiben Sie die Umrechnung.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
hal_adc_init();
HAL_PIN_OUTPUT(SERVO);
for (;;) {
    uint16_t roh  = hal_adc_read(0);                       /* 0 .. 1023 */
    uint8_t  grad = (uint8_t)((uint32_t)roh * 180u / 1023u); /* 0 .. 180 */
    servo_puls(grad);
}
\end{verbatim}

\textbf{Beschreibung.} Der ADC liefert 0…1023, der Servo will 0…180 Grad. Die
Umrechnung \texttt{roh * 180 / 1023} braucht wieder den 32-Bit-Cast, weil
\texttt{roh * 180} bis $184\,140$ wächst. \texttt{servo\_puls} macht aus dem Winkel die
Pulsbreite. Dreht man das Poti, wandert der ADC-Wert, der Winkel folgt, der Servo
fährt mit. Das ist genau dieselbe Kette wie beim LED-Dimmer in Kapitel 25 --- ADC
hinein, Aktor hinaus, mit Breiten-Sorgfalt dazwischen. Zwei Peripherien, ein sauberer
Datenfluss: So baut man Stück für Stück aus einfachen Gliedern ein echtes Gerät.
\end{loesung}

Der Chip kann nun messen, melden und bewegen. Was einem fertigen Gerät oft noch fehlt,
ist eine eigene Anzeige --- ein Display, das Werte zeigt, ohne dass ein PC angeschlossen
ist. Wie man ein Zeichen-Display über den I²C-Bus aus Kapitel 27 ansteuert, zeigt die
nächste Werkstatt.
