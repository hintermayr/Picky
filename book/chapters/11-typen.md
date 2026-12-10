\part{Die Sprache C für die Maschine}

# 11 Typen: wie viel Platz eine Zahl braucht

\epigraph{„Auf dem PC fragt niemand, wie groß eine Zahl ist. Auf dem PIC fragt man nichts anderes.“}{--- Mammut}

Mit diesem Kapitel beginnt der dritte Teil, und mit ihm wenden wir uns der Sprache
C selbst zu --- nicht als abstrakte Grammatik aus einem Lehrbuch, sondern als
Werkzeug für genau die kleine, strenge Maschine, die wir kennengelernt haben. Und
wo fängt man an, wenn man über eine Maschine mit 256 Byte RAM spricht? Bei der
Frage, wie viel Platz eine einzige Zahl verbraucht.

## Die Ehrlichkeit der festen Breite

Auf einem großen Rechner ist ein `int` einfach „eine Zahl“, und man denkt nicht
weiter darüber nach. Auf dem Mikrocontroller ist das ein Luxus, den man sich nicht
leisten kann. Hier zählt jedes Byte, und darum muss man genau wissen: Wie breit ist
diese Zahl? Belegt sie ein Byte oder vier? Reicht ihr Wertebereich, oder läuft sie
über?

C bietet die klassischen Typen `char`, `short`, `int`, `long` --- aber ihre Größe
ist nicht festgelegt, sondern hängt von der Maschine ab. Auf einem PIC16 ist ein
`int` 16 Bit breit, auf einem PIC32 32 Bit. Diese Unschärfe ist für portable
Firmware ein Ärgernis. Deshalb benutzt man in der eingebetteten Welt fast immer die
Typen mit *fester Breite* aus `<stdint.h>`:

```c
#include <stdint.h>

uint8_t  byte;     /* 0 … 255                  — genau 1 Byte */
int8_t   sbyte;    /* -128 … 127               — genau 1 Byte */
uint16_t wort;     /* 0 … 65 535               — genau 2 Byte */
int16_t  swort;    /* -32 768 … 32 767         — genau 2 Byte */
uint32_t gross;    /* 0 … rund 4,3 Milliarden  — genau 4 Byte */
```

Lesen Sie die Namen wörtlich: `u` für *unsigned* (ohne Vorzeichen, nur
nichtnegative Werte), die Zahl für die Bitbreite, `_t` für *type*. Ein `uint8_t`
ist eine vorzeichenlose Zahl mit acht Bit --- nicht mehr, nicht weniger, auf jeder
Maschine gleich. Genau diese Verlässlichkeit braucht man, wenn ein Register acht
Bit hat und man es mit einer Variablen spiegeln will.

\begin{hinweis}[Die Faustregel der eingebetteten Welt]
Benutze \texttt{uint8\_t} / \texttt{uint16\_t} / \texttt{uint32\_t} statt
\texttt{int}, wann immer die Breite zählt --- und auf dem Mikrocontroller zählt sie
fast immer. Nimm den \emph{kleinsten} Typ, der den Wertebereich sicher fasst: Ein
Zähler bis 200 ist ein \texttt{uint8\_t}, kein \texttt{int}. Das spart RAM und,
auf den 8-Bit-PICs, auch Rechenzeit --- denn eine 8-Bit-Addition ist dort ein
Befehl, eine 16-Bit-Addition schon mehrere.
\end{hinweis}

## Vorzeichen: der teuerste Tippfehler

Die Unterscheidung zwischen *signed* (mit Vorzeichen) und *unsigned* (ohne) ist auf
kleinen Maschinen eine ständige Fehlerquelle. Ein `uint8_t` zählt von 0 bis 255;
zieht man von 0 eins ab, landet man nicht bei -1, sondern --- durch Überlauf ---
bei 255. Das ist kein Fehler der Sprache, sondern definiertes Verhalten; aber wer
es nicht bedenkt, baut Schleifen, die niemals enden:

```c
/* FALLE: zählt nie unter 0 — die Schleife läuft ewig */
for (uint8_t i = 10; i >= 0; i--) {
    /* ... bei i == 0 macht i-- daraus 255, nie < 0 */
}
```

Eine vorzeichenlose Variable ist *immer* ≥ 0 --- die Bedingung `i >= 0` ist stets
wahr. Solche Fallen lauern überall dort, wo man rückwärts zählt oder Differenzen
bildet. Die Abhilfe ist Bewusstsein: Überlege bei jeder Variablen, ob sie negativ
werden können muss. Wenn ja, nimm einen `int`-Typ; wenn nein, einen `uint`-Typ ---
aber dann zähle nicht unter null.

## Der Überlauf ist kein Unfall, sondern Physik

Auf einer Maschine mit fester Wortbreite ist der Überlauf unvermeidlich --- er ist
die Art, wie endlicher Speicher mit unendlichen Zahlen umgeht. Ein `uint8_t` bei
255, um eins erhöht, springt auf 0. Das nennt man *Wrap-around*, und man kann es
sich wie den Kilometerzähler eines alten Autos vorstellen, der nach 999 999 wieder
bei null beginnt.

Dieses Verhalten ist nicht nur eine Gefahr, sondern oft ein Werkzeug. Timer und
Zähler in der Hardware tun genau dasselbe, und gut geschriebene Firmware nutzt den
Überlauf bewusst --- etwa um die Differenz zweier Zeitstempel zu berechnen, auch
wenn der Zähler zwischendurch übergelaufen ist:

```c
uint16_t start = jetzt();
/* ... etwas Zeit vergeht, der Zähler läuft eventuell über ... */
uint16_t verstrichen = jetzt() - start;   /* korrekt, trotz Überlauf */
```

Weil beide Werte vorzeichenlos sind und gleich breit, liefert die Subtraktion auch
dann die richtige Differenz, wenn `jetzt()` zwischenzeitlich über die Breite
hinausgelaufen ist. Das ist eine der eleganten Wahrheiten der eingebetteten
Programmierung --- und sie funktioniert nur, weil C ehrlich mit der festen Breite
umgeht.

\begin{hinweis}[Breiten nie mischen, ohne nachzudenken]
Wenn du einen \texttt{uint8\_t} mit einem \texttt{uint16\_t} verrechnest, zieht C
den schmaleren auf die breitere Form hoch (\emph{integer promotion}). Meist ist das
gut, manchmal überraschend --- etwa wenn ein Zwischenergebnis breiter wird als
gedacht und ein Überlauf \emph{nicht} eintritt, den man eingeplant hatte. Im Zweifel
die gewünschte Breite durch einen \texttt{(uint8\_t)}-Cast erzwingen und das
Ergebnis prüfen.
\end{hinweis}

## Gleitkomma: der Luxus, den man selten braucht

Was ist mit Kommazahlen --- `float` und `double`? Sie existieren in C, und die
XC-Compiler unterstützen sie auch auf den kleinen PICs. Aber sie haben ihren Preis:
Ein 8-Bit-PIC hat keine Gleitkomma-Recheneinheit, also muss der Compiler jede
Multiplikation zweier `float` in eine ganze Folge von Ganzzahl-Operationen
übersetzen. Das kostet Flash (für die Rechenroutinen) und viel Zeit.

Die Kunst der eingebetteten Programmierung besteht oft darin, Gleitkomma zu
*vermeiden*. Statt Temperaturen in `float`-Grad zu rechnen, speichert man
Zehntelgrad als `int16_t` (also 23,4 °C als die Zahl 234). Statt Prozente als
`0.75` zu führen, nimmt man den Wert 75 und teilt am Ende durch 100. Diese
*Festkomma*-Technik --- Ganzzahlen mit gedachtem Komma --- liefert oft genau die
Genauigkeit, die man braucht, zu einem Bruchteil der Kosten.

\begin{werkstatt}[Die richtige Breite wählen]
Überlegen Sie für jede dieser Größen, welcher Typ am sparsamsten passt --- und
warum. Schreiben Sie Wertebereich und Byte-Zahl dazu:

\begin{enumerate}
  \item Ein Pin-Zustand (0 oder 1).
  \item Ein Zähler für Tastendrücke, höchstens ein paar hundert.
  \item Ein Zeitstempel in Millisekunden, der über Stunden läuft.
  \item Eine Temperatur in Zehntelgrad, von -40{,}0 bis +125{,}0 °C.
  \item Die Summe von eintausend Messwerten à 0…1023 (ADC).
\end{enumerate}

Der letzte Punkt ist eine Falle: 1000 × 1023 ist über eine Million --- das passt
nicht in \texttt{uint16\_t} (max.\ 65 535), sondern verlangt \texttt{uint32\_t}.
Wer hier die Breite zu knapp wählt, bekommt einen stillen Überlauf und ein falsches
Ergebnis, ohne jede Fehlermeldung. Genau solche Überlegungen trennen robuste
Firmware von solcher, die „meistens“ läuft.
\end{werkstatt}

Damit haben wir das Fundament jeder Berechnung gelegt: das Wissen, wie viel Platz
eine Zahl braucht und wie sie sich an den Rändern verhält. Im nächsten Kapitel
nehmen wir diese Zahlen auseinander --- bis auf die einzelnen Bits, denn auf dem
Mikrocontroller ist das Bit nicht die kleinste Nebensache, sondern die eigentliche
Währung.
