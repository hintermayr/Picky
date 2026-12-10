\part{Herkunft: Geschichte und Grundlagen}

# 1 Prolog: Eine LED in der Nacht

\epigraph{„Am Anfang war das Register, und das Register war leer.“}{--- aus einem Datenblatt, frei zitiert}

Stellen Sie sich einen Tisch vor. Es ist spät, die Fenster sind schwarz, und auf
dem Tisch liegt, zwischen einer Rolle Entlötlitze und einem Stapel ausgedruckter
Datenblätter, ein winziges Stück Kunststoff mit vierzig Beinchen. Ein
PIC16F877A. Vier Euro das Stück, wenn man zehn davon kauft. In seinem Inneren,
auf einer Siliziumfläche kleiner als dieser Buchstabe *O*, warten ein paar
tausend Transistoren darauf, dass ihnen jemand sagt, was sie tun sollen.

Noch tun sie nichts. Der Chip ist mit einer Stromquelle verbunden, eine
Leuchtdiode hängt an einem seiner Beinchen, und doch bleibt sie dunkel. Das ist
der Normalzustand von Silizium: Es wartet. Ein Mikrocontroller ohne Programm ist
wie ein Orchester ohne Partitur --- alle Musiker sind da, die Instrumente sind
gestimmt, aber niemand spielt.

Was dann geschieht, ist der Grund, warum es dieses Buch gibt. Jemand schreibt ein
paar Zeilen Text --- nicht mehr als ein kurzer Absatz --- und schickt sie durch
eine Kette von Werkzeugen, bis aus dem Text eine Folge von Zahlen wird, und aus
den Zahlen ein Muster elektrischer Ladung im Flash-Speicher des Chips. Man drückt
auf *Reset*. Und die Leuchtdiode beginnt zu blinken.

Einmal pro Sekunde. An, aus, an, aus.

Es ist das banalste Programm der Welt, und es ist ein kleines Wunder. Denn in
diesem Moment hat ein Mensch einem Stück Materie seinen Willen aufgeprägt. Kein
Mensch rührt den Schalter; der Chip tut es, Millionen Male, unermüdlich, exakt im
Takt, lange nachdem der Programmierer schlafen gegangen ist. Jeder, der je dieses
erste Blinken gesehen hat, erinnert sich daran. Es ist der Funke, aus dem alles
andere wird: der Thermostat, der Herzschrittmacher, die Waschmaschine, der
Satellit.

## Die vier Zeilen, die alles enthalten

Lassen Sie uns nicht so tun, als gäbe es ein Geheimnis. Hier ist das Programm,
das die Leuchtdiode blinken lässt. Verstehen müssen Sie es jetzt noch nicht ---
betrachten Sie es wie die erste Seite eines Romans, dessen Figuren Sie später gut
kennenlernen werden.

```c
#include "hal.h"

int main(void)
{
    HAL_PIN_OUTPUT(B, 0);          /* Beinchen RB0 wird zum Ausgang */
    for (;;) {                      /* für immer: */
        HAL_PIN_TOGGLE(B, 0);      /*   den Zustand von RB0 umkehren */
        hal_delay_ms(500);         /*   eine halbe Sekunde warten */
    }
    return 0;                        /* wird nie erreicht */
}
```

Vier Zeilen Handlung, eingefasst in das Gerüst, das jedes C-Programm trägt. Die
erste sagt dem Chip, dass ein bestimmtes Beinchen --- in der Sprache der Hardware
*RB0* --- Strom abgeben soll, statt ihn zu messen. Dann beginnt eine Schleife, die
niemals endet: Kehre den Zustand des Beinchens um, warte eine halbe Sekunde, und
von vorn. An, aus, an, aus. Mehr ist es nicht.

Und doch steckt in diesen Zeilen die ganze Reise dieses Buches. Da ist das Wort
`for`, das aus einer Sprache stammt, die vor einem halben Jahrhundert erfunden
wurde. Da ist `HAL_PIN_OUTPUT`, das sich auflöst in das Beschreiben eines
*Registers* --- jener geheimnisvollen Speicherzellen, über die ein Prozessor mit
der Außenwelt spricht. Da ist `hal_delay_ms`, hinter dem sich die Frage verbirgt,
wie schnell dieser Chip eigentlich denkt und wie er die Zeit zählt. Jede dieser
Fragen führt tiefer, und wir werden ihnen allen nachgehen.

## Der Weg vom Text zur Tat

Bevor die Leuchtdiode blinken kann, muss der Text eine Verwandlung durchlaufen.
Kein Prozessor versteht `for` oder `hal_delay_ms`; er versteht nur Zahlen ---
*Maschinenbefehle*. Die Kette von Werkzeugen, die aus lesbarem C diese Zahlen
macht, ist der heimliche Hauptdarsteller der ersten Kapitel.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  node distance=8mm and 12mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
              fill=codeBg, minimum height=10mm, minimum width=20mm,
              align=center, font=\sffamily\small},
  lbl/.style={font=\sffamily\footnotesize\itshape, text=pickyGray},
  arr/.style={-{Stealth[length=3mm]}, line width=0.9pt, draw=pickyGray}]
  \node[box] (src)  {\texttt{main.c}\\{\footnotesize Quelltext}};
  \node[box, right=of src]  (cc)   {Compiler};
  \node[box, right=of cc]   (link) {Linker};
  \node[box, right=of link] (hex)  {\texttt{.hex}\\{\footnotesize Abbild}};
  \node[box, right=of hex]  (chip) {Chip};
  \draw[arr] (src)  -- (cc);
  \draw[arr] (cc)   -- (link);
  \draw[arr] (link) -- (hex);
  \draw[arr] (hex)  -- node[lbl, above]{brennen} (chip);
  \node[lbl, below=1mm of cc] {übersetzt};
  \node[lbl, below=1mm of link] {verknüpft};
\end{tikzpicture}
\caption{Die Reise eines Programms: aus Text wird Maschine.}
\end{figure}

Der *Compiler* liest den menschenlesbaren Text und übersetzt jede Übersetzungs-
einheit in Maschinenbefehle. Der *Linker* fügt die Teile zusammen und legt fest,
an welcher Adresse im Speicher jedes Stück zu liegen kommt. Heraus fällt eine
Datei im Intel-HEX-Format --- eine schlichte Textdatei voller Hexadezimalzahlen,
die genau beschreibt, welches Byte an welche Flash-Adresse gehört. Ein
*Programmer* schließlich schiebt diese Bytes in den Chip. Reset. Licht.

In den kommenden Kapiteln werden wir jeden dieser Schritte auseinandernehmen ---
nicht aus Pedanterie, sondern weil die besten Firmware-Entwickler jene sind, die
wissen, was unter ihren Händen geschieht. Wer versteht, wie aus `for (;;)` eine
Sprungadresse wird, der debuggt nicht im Dunkeln.

## Warum ausgerechnet C, warum ausgerechnet PIC?

Man könnte Mikrocontroller in vielen Sprachen programmieren, und man tut es auch.
Aber keine hat sich so hartnäckig gehalten wie C. Sie ist alt genug, um auf jeder
noch so kleinen Maschine zu laufen, und knapp genug, um dem Programmierer nichts
zu verheimlichen. C lügt nicht über die Kosten. Wenn Sie ein Byte bewegen, bewegt
die Maschine ein Byte. Diese Ehrlichkeit hat einen Preis --- C ist auch
schonungslos mit dem, der nicht aufpasst --- und einen unschätzbaren Wert: Sie
können jederzeit begreifen, was wirklich passiert.

Und die PICs? Sie sind die Arbeitstiere der eingebetteten Welt. Microchip hat
über Jahrzehnte eine Dynastie von Familien gebaut, vom Acht-Beinchen-Winzling für
wenige Cent bis zum 32-Bit-Boliden mit Ethernet und USB. Sie alle sprechen, mit
kleinen Dialektunterschieden, dieselbe Sprache des Registers. Wer eine Familie
versteht, versteht die Idee hinter allen --- und genau diese Idee will dieses Buch
vermitteln.

Es ist also beschlossen. Die Leuchtdiode hat geblinkt, der Vorhang ist offen.
Bevor wir aber lernen, wie man die Maschine zum Sprechen bringt, sollten wir uns
anhören, woher ihre Sprache kommt. Dafür müssen wir ein halbes Jahrhundert zurück
--- in ein Großraumbüro in New Jersey, in dem zwei Männer ein Betriebssystem
schreiben wollten und dafür erst eine Sprache erfinden mussten.
