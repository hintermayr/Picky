# 75 Displays: dem Gerät ein Gesicht geben

\epigraph{„Was der Chip denkt, bleibt verborgen --- bis ein Display es ausspricht.“}{--- Mammut}

Ein Gerät, das nur blinkt, ist stumm. Sobald es Zahlen, Text oder Bilder zeigen soll, braucht
es ein *Display* --- und davon gibt es eine ganze Welt, von der einzelnen Siebensegmentziffer
bis zum farbigen Grafik-LCD. Kapitel 39 hat ein Display benutzt; hier ordnen wir die
Techniken und zeigen, wie man sie ansteuert. Denn jedes Display stellt dieselben zwei Fragen:
*Wie kommen die Daten hinein, und wie wird daraus Licht?*

## Die Familie der Anzeigen

Displays unterscheiden sich in Auflösung, Farbe und Anschluss. Vier Stufen begegnen einem am
häufigsten:

- **LED und Siebensegment** --- einzelne Leuchten oder Ziffern aus sieben Segmenten. Angesteuert
  direkt über GPIO oder einen Treiberbaustein. Für Zahlen und Statuslämpchen.
- **Zeichen-LCD** --- die klassischen 16×2- oder 20×4-Module mit dem HD44780-Controller. Sie
  verstehen Text-Befehle (,,schreibe `H` an Position 3``) über wenige Leitungen.
- **Grafik-LCD, monochrom** --- Punktmatrizen (etwa 128×64), bei denen man einzelne Pixel
  setzt. Angesteuert meist über SPI (Kapitel 57).
- **Farb-TFT** --- volle Grafik mit tausenden Farben, über SPI oder einen parallelen Bus; für
  anspruchsvolle Oberflächen, aber datenhungrig (ein Vollbild sind viele Kilobyte).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=3mm,
  d/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=30mm, minimum height=8mm, align=left}]
  \node[d] (a) {\textbf{7-Segment} \hfill {\scriptsize GPIO · Ziffern}};
  \node[d, below=of a] (b) {\textbf{Zeichen-LCD} \hfill {\scriptsize HD44780 · Text}};
  \node[d, below=of b] (c) {\textbf{Grafik mono} \hfill {\scriptsize SPI · Pixel}};
  \node[d, below=of c] (e) {\textbf{Farb-TFT} \hfill {\scriptsize SPI/parallel · Bilder}};
  \draw[-{Stealth[length=1.6mm]}, pickyGray] (a.east) ++(2mm,0) -- ++(0,-20mm) node[midway,right,pickyGray,font=\scriptsize]{mehr Daten, mehr Können};
\end{tikzpicture}
\caption{Vier Stufen der Anzeige: von der einzelnen Ziffer zum Farbbild --- je mächtiger, desto mehr Daten wollen bewegt sein.}
\end{figure}

## Multiplexing: viele Ziffern, wenige Beine

Eine vierstellige Siebensegmentanzeige hätte eigentlich $4 \times 7 = 28$ Segmente --- zu viele
für die knappen GPIOs. Der Trick heißt *Multiplexing*: Man verbindet die *gleichnamigen*
Segmente aller Ziffern (alle ,,oben``, alle ,,oben rechts`` \dots) und schaltet die Ziffern
*einzeln nacheinander* ein. Zu jedem Zeitpunkt leuchtet nur *eine* Ziffer --- aber so schnell
reihum (hunderte Mal pro Sekunde), dass das Auge alle vier gleichzeitig sieht.

\begin{hinweis}[Das Auge ist langsam --- nutzen Sie es]
Multiplexing funktioniert nur, weil das Auge träge ist: Wechselt man die Ziffern schneller als
etwa 50-mal pro Sekunde, verschmilzt das Flackern zum stehenden Bild (dasselbe Prinzip wie
beim Film). Wird die Wechselrate zu niedrig, sieht man es flimmern. Die Firmware muss also
\emph{zuverlässig schnell genug} durch die Ziffern schalten --- eine klassische Aufgabe für
einen Timer-Interrupt (Kapitel 22), der im festen Takt die nächste Ziffer aufblendet, während
die Hauptschleife rechnet.
\end{hinweis}

## Der Rahmenpuffer: ein Bild im Speicher

Bei Grafik-Displays arbeitet man mit einem *Rahmenpuffer* (englisch *framebuffer*): einem
Stück RAM, das das Bild Pixel für Pixel abbildet. Man zeichnet *in den Puffer* (Linien,
Text, Formen) und schiebt ihn dann als Ganzes zum Display. Für ein 128×64-Monochrom-Display
sind das $128 \times 64 / 8 = 1024$ Byte --- je ein Bit pro Pixel. Ein Pixel zu setzen heißt,
das richtige Bit im Puffer zu setzen:

```c
static uint8_t fb[128 * 64 / 8];   /* 1 KB Rahmenpuffer, 1 Bit/Pixel */

void pixel_setzen(uint8_t x, uint8_t y, uint8_t an) {
    uint16_t idx = x + (y / 8) * 128;   /* Byte, in dem das Pixel liegt */
    uint8_t  bit = 1u << (y & 7);       /* welches Bit im Byte          */
    if (an) { fb[idx] |=  bit; }
    else    { fb[idx] &= ~bit; }
}
```

Alles Zeichnen --- Linien, Buchstaben, Symbole --- baut auf diesem einen `pixel_setzen` auf. Ist
das Bild fertig, überträgt man den ganzen Puffer über SPI zum Display (ideal per DMA, Kapitel
68, denn 1024 Byte wollen zügig hinaus). So trennt man das *Zeichnen* (im RAM, schnell) vom
*Anzeigen* (über den Bus, gebündelt).

\begin{hinweis}[RAM ist die Grenze]
Der Rahmenpuffer ist oft der größte RAM-Verbraucher eines kleinen Geräts. 1\,KB für ein
Monochrom-Display passt auf viele PICs; ein Farb-TFT mit 320×240 Pixeln und 16 Bit Farbe
bräuchte $320 \times 240 \times 2 = 150$\,KB --- mehr, als die meisten PICs an RAM haben. Darum
zeichnet man auf farbigen Displays oft \emph{ohne} vollen Rahmenpuffer: direkt ins Display,
Bereich für Bereich, oder mit einem kleinen Teilpuffer. Die Wahl ,,voller Rahmenpuffer oder
direkt zeichnen`` hängt schlicht am verfügbaren RAM --- und ist eine der ersten Entscheidungen
bei einem Grafikprojekt.
\end{hinweis}

\begin{aufgabe}[Eine Ziffernanzeige planen]
Sie steuern eine vierstellige Siebensegmentanzeige per Multiplexing. Pro Durchlauf blenden Sie
eine Ziffer 2\,ms lang ein. (a) Wie oft pro Sekunde wird jede einzelne Ziffer aufgefrischt,
und liegt das über der Flimmergrenze? (b) Eine Ziffer erscheint merklich dunkler als die
anderen --- woran liegt das vermutlich beim Multiplexing, und wie gleicht man es aus?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} Ein voller Umlauf durch alle vier Ziffern dauert $4 \times 2\,\text{ms} =
8\,\text{ms}$. Jede Ziffer wird also $1 / 0{,}008 = 125$-mal pro Sekunde aufgefrischt --- klar
über der Flimmergrenze von $\sim$50\,Hz, das Bild steht ruhig. \textbf{(b)} Beim Multiplexing
leuchtet jede Ziffer nur \emph{ein Viertel} der Zeit --- ihre mittlere Helligkeit hängt davon
ab, wie viele Segmente an sind und ob alle Ziffern gleich lang eingeblendet werden. Eine
dunklere Ziffer deutet meist darauf, dass sie \emph{kürzer} eingeblendet wird (ungleiche
Zeiten) oder dass mehr Segmente gleichzeitig leuchten und den Strom pro Segment drücken.
Ausgleich: exakt gleiche Einblendzeiten je Ziffer sicherstellen (ein sauberer Timer-Takt), und
den Vorwiderstand/Strom so wählen, dass auch die ,,volle`` Ziffer (alle Segmente an) hell genug
bleibt. Die Lehre: Multiplexing erkauft wenige Beine mit \emph{geringerer} Helligkeit
(Tastverhältnis 1:4) und verlangt \emph{gleichmäßiges} Timing --- ungleiche Einblendung sieht man
sofort als Helligkeitsunterschied.
\end{loesung}

Mit Displays gibt das Gerät dem Menschen Antwort. Die andere Richtung --- dass es die Welt
*bewegt* --- gehört den Aktoren: Motoren, Ventilen, Servos. Wie man sie ansteuert und mit einem
Regler sauber führt, zeigt das nächste Kapitel.
