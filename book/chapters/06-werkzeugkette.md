\part{Das Handwerkszeug}

# 6 Die Werkzeugkette: vom Text zur Maschine

\epigraph{„Ein Handwerker ist nur so gut wie sein Verständnis seiner Werkzeuge.“}{--- Mammut}

Im Prolog haben wir die Reise eines Programms in einem Satz zusammengefasst: Aus
Text wird Maschine. Jetzt, zu Beginn des zweiten Teils, nehmen wir uns die Zeit,
diese Reise Station für Station zu begehen. Denn die Kette von Werkzeugen, die aus
`main.c` eine blinkende LED macht, ist kein undurchdringlicher Automatismus,
sondern eine Folge klar umrissener Schritte --- und wer sie versteht, debuggt nicht
im Dunkeln, wenn einmal etwas klemmt.

## Die vier Verwandlungen

Zwischen Ihrem Quelltext und dem laufenden Chip liegen vier Verwandlungen. Jede
hat ihren eigenen Spezialisten, jede ihr eigenes Zwischenprodukt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  node distance=6mm and 10mm, font=\sffamily,
  stage/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
               fill=pickyAccent!12, minimum height=11mm, minimum width=22mm,
               align=center, font=\sffamily\small\bfseries},
  art/.style={draw=pickyGray, line width=0.6pt, rounded corners=2pt,
              fill=codeBg, minimum height=9mm, minimum width=18mm,
              align=center, font=\ttfamily\footnotesize},
  arr/.style={-{Stealth[length=2.6mm]}, line width=0.9pt, draw=pickyGray}]
  \node[art] (c)    {main.c};
  \node[stage, right=of c]    (pp)  {Präprozessor};
  \node[stage, right=of pp]   (cc)  {Compiler};
  \node[stage, right=of cc]   (as)  {Assembler};
  \node[stage, right=of as]   (ld)  {Linker};
  \node[art, right=of ld]    (hex) {.hex};
  \draw[arr] (c)  -- (pp);
  \draw[arr] (pp) -- node[above,font=\scriptsize\itshape,text=pickyGray]{.i} (cc);
  \draw[arr] (cc) -- node[above,font=\scriptsize\itshape,text=pickyGray]{.s} (as);
  \draw[arr] (as) -- node[above,font=\scriptsize\itshape,text=pickyGray]{.o} (ld);
  \draw[arr] (ld) -- (hex);
\end{tikzpicture}
\caption{Die Werkzeugkette: vier Verwandlungen, drei Zwischenprodukte.}
\end{figure}

**Der Präprozessor** ist der Bühnenarbeiter, der vor der eigentlichen Vorstellung
aufräumt. Er bearbeitet alle Zeilen, die mit `#` beginnen: Er fügt mit `#include`
fremde Dateien ein, ersetzt mit `#define` Namen durch Werte, und wählt mit
`#if`/`#endif` aus, welche Teile des Codes überhaupt übersetzt werden. Genau hier
entscheidet sich, ob `PICKY_8BIT` oder `PICKY_32BIT` gilt --- die HAL schaltet mit
solchen Weichen zwischen den Familien um. Heraus kommt reiner C-Text ohne ein
einziges `#` mehr, oft mit der Endung `.i`.

**Der Compiler** ist der Übersetzer im engeren Sinn und der anspruchsvollste Teil
der Kette. Er liest den vorbereiteten C-Text, versteht seine Grammatik, prüft die
Typen und erzeugt --- für genau Ihren Prozessortyp --- Assemblercode: eine für
Menschen noch lesbare Form der Maschinenbefehle. Hier entscheidet sich die
Qualität des Ergebnisses: Ein guter Compiler findet, dass `LATB |= 1` eine einzige
Bit-Set-Instruktion verdient, wo ein naiver drei bräuchte.

**Der Assembler** übersetzt den Assemblercode in echte Maschinenbefehle ---
Zahlen, die der Prozessor direkt versteht. Aus `BSF LATB, 0` wird ein konkretes
Bitmuster. Das Ergebnis heißt *Objektdatei* (`.o` oder `.obj`): Maschinencode, aber
noch nicht fertig, denn an dieser Stelle fehlen noch die endgültigen Adressen.

**Der Linker** schließlich fügt alle Objektdateien zu einem Ganzen zusammen. Er
legt fest, an welcher Adresse im Flash jede Funktion und jede Konstante landet,
löst Querverweise auf (welche Funktion ruft welche?) und bindet die nötigen
Bibliotheksteile ein. Das Resultat ist ein vollständiges Speicherabbild, meist im
*Intel-HEX*-Format (`.hex`) --- jene schlichte Textdatei aus dem Prolog, die genau
sagt, welches Byte an welche Adresse gehört.

\begin{hinweis}[Warum die Trennung?]
Man könnte all das in einem Schritt tun --- und für kleine Projekte \emph{fühlt}
es sich auch so an, weil ein einziger Aufruf die ganze Kette durchläuft. Die
Trennung hat aber einen Zweck: Ändern Sie nur eine von zehn \texttt{.c}-Dateien,
muss nur \emph{diese} neu übersetzt werden; der Linker setzt den Rest aus den
vorhandenen \texttt{.o}-Dateien neu zusammen. Bei großen Projekten spart das viel
Zeit --- das Prinzip hinter \texttt{make} und jedem Build-System.
\end{hinweis}

## Der fünfte Schritt: brennen

Die `.hex`-Datei liegt auf Ihrer Festplatte --- aber der Chip weiß noch nichts
davon. Es braucht einen letzten, körperlichen Schritt: das *Brennen* oder
*Flashen*. Ein Gerät namens *Programmer* --- bei Microchip etwa ein PICkit oder ein
ICD, bei der freien Welt ein pk2cmd-kompatibles Werkzeug --- schiebt die Bytes der
`.hex`-Datei über ein paar Drähte in den Flash-Speicher des Chips. Danach, und
erst danach, kann man *Reset* drücken, und das Programm läuft.

Picky kennt diesen Schritt als eigenes Kommando (*Flash auf Gerät*) und ruft im
Hintergrund das passende Werkzeug auf --- pk2cmd für ältere PICs, Microchips IPE
(`ipecmd`) für die neueren Familien. Welches, das hängt vom Chip ab, und die
Extension wählt es für Sie.

## Zwei Welten der Compiler: frei und von Microchip

Für die PIC-Welt gibt es nicht *einen* Compiler, sondern zwei Lager, und beide
haben wir in diesem Projekt eingerichtet. Es lohnt, ihre Rollen zu kennen.

Da ist zum einen die **freie Welt**: der *Small Device C Compiler* (SDCC), ein
quelloffenes Gemeinschaftswerk, das die 8-Bit-PICs (PIC14/PIC16) übersetzt,
flankiert von den *gputils* (Assembler und Linker) und dem Simulator *gpsim*. Diese
Kette läuft auf jedem System, kostet nichts und lässt sich bis ins Innerste
betrachten --- ideal zum Lernen. Mit ihr haben wir das erste Blink-Beispiel dieses
Buches gebaut und im Simulator laufen sehen.

Da ist zum anderen **Microchips eigene Welt**: die *XC*-Compiler. `XC8` für die
8-Bit-Familien, `XC16` für PIC24/dsPIC, `XC32` für PIC32. Sie sind der offizielle,
vom Hersteller gepflegte Weg, decken *alle* Familien ab und kennen jede
Chip-Eigenheit. XC16 und XC32 beruhen auf dem GCC und bringen dessen Werkzeuge mit
(`xc16-gcc`, `xc16-bin2hex` und Verwandte). Für die 16- und 32-Bit-Welt führt an
ihnen kein Weg vorbei; mit XC16 haben wir den dsPIC, mit XC32 den PIC32 unseres
Projekts übersetzt.

| Familie       | Freie Kette        | Microchip-Kette |
|---------------|--------------------|-----------------|
| PIC10/12/16   | SDCC + gputils     | XC8 |
| PIC18         | SDCC + gputils     | XC8 |
| PIC24 / dsPIC | ---                | XC16 |
| PIC32         | ---                | XC32 |

\begin{hinweis}[Picky spricht beide]
Die Picky-Extension abstrahiert diese Vielfalt. Sie wählen im Konfigurator einen
\emph{Compiler} und eine \emph{Ziel-MCU}; Picky stellt daraufhin die richtige
Kette zusammen --- die passenden Aufrufe, Flags und Linker-Skripte. So schreiben Sie
dasselbe C und lassen die Extension entscheiden, welcher Übersetzer es in die Hand
nimmt. Was dabei im Verborgenen an Flags und Linker-Skripten nötig ist (etwa das
\texttt{-T}-Linkerskript bei XC16 oder das Device-Family-Pack bei XC32), haben wir
beim Einrichten der Beispiele mühsam herausgefunden --- Sie bekommen es geschenkt.
\end{hinweis}

## Ein Blick auf die nackten Aufrufe

Damit die Kette kein Geheimnis bleibt, hier die rohen Kommandos einmal
ausgeschrieben --- so, wie Picky sie im Hintergrund zusammensetzt. Zuerst die freie
8-Bit-Kette für einen PIC16:

```bash
# 1) Compilieren + assemblieren in einem Aufruf
sdcc -mpic14 -p16f877a -c main.c -o main.o
# 2) Linken zu einer .hex
gplink -o blink.hex main.o
```

Und dieselbe Idee für den dsPIC mit XC16 --- man erkennt die GCC-Herkunft an den
Flags:

```bash
# Compilieren + linken zur .elf, dann in .hex wandeln
xc16-gcc -mcpu=33FJ128MC802 -T p33FJ128MC802.gld main.c -o blink.elf
xc16-bin2hex blink.elf -omf=elf
```

Betrachten Sie diese Zeilen nicht als etwas, das Sie auswendig lernen müssen ---
dafür gibt es Picky. Betrachten Sie sie als Blick hinter die Kulissen. Jedes Flag
hat einen Sinn: `-mpic14` wählt die Architektur, `-p16f877a` den genauen Chip,
`-mcpu=` bei XC16 dasselbe, `-T` benennt das Linker-Skript mit dem Speicherplan
des Chips. Wenn später einmal eine Fehlermeldung auftaucht, werden Sie froh sein,
diese Teile wiederzuerkennen.

\begin{werkstatt}[Die Kette sichtbar machen]
Wenn Sie bereits ein Picky-Projekt gebaut haben, öffnen Sie das Ausgabefenster
(\emph{Picky}) nach einem \emph{Build}. Dort stehen die tatsächlichen Aufrufe, Zeile
für Zeile. Suchen Sie darin:

\begin{enumerate}
  \item den Aufruf des \textbf{Compilers} --- welcher ist es, welche \texttt{-m}-Flags?
  \item den Aufruf des \textbf{Linkers} --- welche Dateien fügt er zusammen?
  \item den Namen der erzeugten \textbf{.hex}-Datei.
\end{enumerate}

Wer diese drei Zeilen im Log wiederfindet, hat die abstrakte Kette aus diesem
Kapitel mit eigenen Augen gesehen --- und wird eine Fehlermeldung künftig der
richtigen Station zuordnen können.
\end{werkstatt}

Damit kennen wir die Werkbank. Wir wissen, welche Werkzeuge es gibt, was jedes
tut und in welcher Reihenfolge sie greifen. Im nächsten Kapitel richten wir diese
Werkbank praktisch ein --- wir installieren die Toolchains, konfigurieren die
Picky-Extension und machen den ersten eigenen Build startklar.
