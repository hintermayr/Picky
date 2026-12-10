# 2 Die Geburt von C

\epigraph{„C ist eine Sprache, die nicht entworfen, sondern gewachsen ist.“}{--- sinngemäß Dennis Ritchie}

Jede Sprache hat einen Geburtsort, und der Geburtsort von C ist ein
Großraumbüro der Bell Telephone Laboratories in Murray Hill, New Jersey, in den
letzten Jahren der 1960er. Dort arbeiteten einige der klügsten Köpfe ihrer Zeit
an einem ehrgeizigen Projekt namens *Multics* --- einem Betriebssystem, das
Rechenzeit so selbstverständlich liefern sollte wie das Elektrizitätswerk den
Strom. Multics war visionär, überladen und zu spät. 1969 zog Bell Labs die
Reißleine und stieg aus. Die Ingenieure, die daran gearbeitet hatten, standen
plötzlich ohne großes Projekt da --- und mit dem brennenden Wunsch, es besser zu
machen, aber kleiner.

Einer von ihnen war Ken Thompson. Er fand im Keller eine wenig genutzte
Maschine, eine DEC PDP-7, ein Gerät mit gerade einmal ein paar tausend Wörtern
Speicher und einem runden Bildröhrenschirm. Eigentlich wollte Thompson nur ein
Spiel weiterbetreiben, das er geschrieben hatte: *Space Travel*, eine Simulation
des Sonnensystems. Aber um das Spiel bequem laufen zu lassen, brauchte es ein
Dateisystem, einen Editor, einen Umgang mit Prozessen --- kurz: ein
Betriebssystem. Und so entstand, fast nebenbei, aus dem Wunsch, ruhig spielen zu
können, das System, das die Welt verändern sollte. Ein Kollege, Brian Kernighan,
schlug den Namen vor: *Unix* --- ein augenzwinkerndes Wortspiel gegen das
übergroße Multics.

## Eine Sprache für ein Betriebssystem

Unix war anfangs in Assembler geschrieben, der Sprache der nackten
Maschinenbefehle. Assembler ist mächtig, aber unbarmherzig: Jede Zeile gilt nur
für genau einen Prozessortyp, und wer das System auf eine neue Maschine bringen
will, schreibt alles neu. Thompson wollte eine höhere Sprache, eine, die ihm das
mühsame Buchführen über Register und Adressen abnahm, ohne ihm die Kontrolle zu
entreißen.

Er griff zu einer Sprache, die aus England kam: *BCPL*, geschaffen 1967 von
Martin Richards, selbst eine Vereinfachung des noch älteren *CPL*. BCPL war
schlank und wusste nur von einem einzigen Datentyp --- dem Maschinenwort. Für die
enge PDP-7 war selbst BCPL noch zu groß, also schnitzte Thompson sich daraus eine
eigene, abgespeckte Variante und nannte sie schlicht *B*. B kannte, wie sein
Vorfahr, nur ein einziges Ding: das Wort. Keine Zeichen, keine Ganzzahlen
verschiedener Breite, keine Gleitkommazahlen --- nur Wörter.

Das ging gut, solange alle Maschinen ihre Wörter gleich behandelten. Doch 1970
bekam das Team eine neue Maschine, die DEC PDP-11, und mit ihr ein Problem. Die
PDP-11 adressierte *Bytes*, nicht nur Wörter; sie unterschied zwischen einem
einzelnen Zeichen und einer größeren Zahl. B, das stur alles als ein Wort ansah,
passte nicht mehr zur Hardware. Die Sprache musste lernen, dass die Welt aus
Dingen verschiedener Größe besteht.

## Ritchies Werk

Diese Aufgabe fiel Dennis Ritchie zu, einem stillen, präzisen Denker. Zwischen
1971 und 1973 erweiterte er B Schritt für Schritt: Er gab der Sprache
*Typen* --- `char` für ein einzelnes Byte, `int` für eine Ganzzahl in
Maschinenbreite, später `float` und `double` für Gleitkommazahlen. Er fügte
`struct` hinzu, um zusammengehörige Daten zu bündeln. Aus dem einen Wort von B
wurde ein ganzes Vokabular der Datengrößen. Irgendwann war aus B etwas Neues
geworden, und man brauchte einen Namen. Der nächste Buchstabe im Alphabet lag
nahe --- manche sagen, der nächste nach BCPL. So oder so: Die Sprache hieß von nun
an *C*.

![Der Stammbaum: von CPL über BCPL und B zu C und seinen Normen.](diagrams/out/02-c-stammbaum.png){height=18.5cm}

Der eigentliche Triumph kam 1973. Thompson und Ritchie wagten etwas, das vorher
als unmöglich galt: Sie schrieben den Kern von Unix selbst in C neu. Ein
Betriebssystem in einer höheren Sprache! Die Skeptiker fürchteten, es werde zu
langsam und zu groß. Es war weder das eine noch das andere. Und es hatte eine
Eigenschaft, die alles veränderte: Man konnte es *portieren*. Wollte man Unix auf
eine neue Maschine bringen, musste man nur den Compiler anpassen und eine
Handvoll maschinennaher Teile --- der Rest, in C geschrieben, zog einfach um. Ein
Betriebssystem war nicht länger an ein Stück Blech gefesselt. Diese Idee, so
selbstverständlich sie uns heute erscheint, war eine Revolution.

## Das Buch mit dem weißen Umschlag

1978 erschien ein schmales Buch mit weißem Umschlag: *The C Programming
Language*, geschrieben von Brian Kernighan und Dennis Ritchie. Generationen von
Programmierern kennen es nur unter zwei Buchstaben: *K&R*. Es war weniger ein
Handbuch als ein Vorbild --- knapp, klar, mit Beispielen, die man auswendig
lernte. Sein allererstes Programm gab bloß einen Gruß aus:

```c
#include <stdio.h>

int main(void)
{
    printf("hello, world\n");
    return 0;
}
```

Dieses `hello, world` ist seitdem der rituelle erste Satz, den man in jeder neuen
Sprache und auf jeder neuen Maschine spricht. Wir werden in diesem Buch ein
eigenes Ritual pflegen --- nicht `hello, world` auf einem Bildschirm, sondern eine
blinkende Leuchtdiode an einem Beinchen. Aber der Geist ist derselbe: das kleinste
mögliche Programm, das beweist, dass die ganze Kette funktioniert.

K&R beschrieb die Sprache so genau, dass die Beschreibung selbst zur Norm wurde.
Man sprach von *K&R-C*. Doch eine Beschreibung in einem Buch ist kein Gesetz, und
mit der Zeit begannen die vielen Compiler-Hersteller, die Sprache jeweils ein
wenig anders auszulegen. C drohte in Dialekte zu zerfallen.

## Vom Hausbrauch zur Norm

Damit C nicht am eigenen Erfolg zerbrach, setzte sich 1983 ein Komitee des
amerikanischen Normungsinstituts ANSI zusammen. Sechs Jahre später, 1989, stand
die erste offizielle Norm: *ANSI C*, auch *C89* genannt. Ein Jahr darauf
übernahm die internationale Organisation ISO den Text praktisch unverändert als
*C90*. Von nun an gab es ein verbindliches Dokument, auf das sich Programmierer
und Compilerbauer berufen konnten. C war erwachsen geworden.

Die Norm blieb nicht stehen. Sie atmete im Takt der Jahrzehnte:

\begin{hinweis}[Die Stationen der C-Norm]
\textbf{C89/C90} --- die erste Norm; Funktionsprototypen, \lstinline|void|,
Standardbibliothek. \quad
\textbf{C99} --- \lstinline|//|-Kommentare, \lstinline|inline|, Variablen
mittendrin, \lstinline|long long|, der Header \lstinline|<stdint.h>| mit
Typen fester Breite (\lstinline|uint8_t| \& Co.) und \lstinline|<stdbool.h>|.
\quad
\textbf{C11} --- Threads, atomare Operationen, \lstinline|_Static_assert|,
anonyme Strukturen. \quad
\textbf{C17} --- eine Pflege-Ausgabe, die Unklarheiten glättet. \quad
\textbf{C23} --- \lstinline|bool| und \lstinline|true|/\lstinline|false| als
Schlüsselwörter, \lstinline|nullptr|, binäre Literale wie \lstinline|0b1010|,
\lstinline|_BitInt|.
\end{hinweis}

Für dieses Buch ist besonders *C99* ein Wendepunkt. Mit `<stdint.h>` erhielt die
Sprache endlich, was die eingebettete Welt am dringendsten brauchte: Typen, deren
Breite in Bits garantiert ist. Ein `uint8_t` ist auf jeder Maschine genau acht
Bit breit --- auf dem winzigen PIC16 ebenso wie auf dem 32-bittigen PIC32. Wer
Firmware schreibt, muss die Breite seiner Zahlen auf das Bit genau kennen, denn
ein Register ist nun einmal genau acht oder sechzehn oder zweiunddreißig Bit
breit, nicht „ungefähr so groß wie eine Ganzzahl“. Sie werden `uint8_t` und seine
Geschwister auf fast jeder Seite dieses Buches wiedersehen.

## Wie C zur Maschine im Chip fand

C war geboren, um große Rechner zu zähmen. Wie kam es auf einen Vier-Euro-Chip mit
ein paar Kilobyte Speicher? Der Weg führt über eine Eigenschaft, die C von Anfang
an hatte: Es ist *nah an der Maschine, aber nicht an einer bestimmten*. C macht
wenige Annahmen. Es verlangt keinen großen Laufzeitunterbau, keinen
Müllsammler, keine schwergewichtige Bibliothek. Ein C-Programm kann, wenn es sein
muss, mit fast nichts auskommen --- und genau „fast nichts“ ist alles, was ein
Mikrocontroller zu bieten hat.

In den 1990ern und 2000ern schrieben also Menschen Compiler, die C nicht für
PDP-11 oder PC übersetzten, sondern für die kargen Befehlssätze kleiner
Mikrocontroller. Für die PIC-Welt entstanden mehrere: der freie *SDCC* (Small
Device C Compiler), der die 8-Bit-PICs bedient, und die hauseigenen Compiler von
Microchip --- *XC8* für die 8-Bit-Familien, *XC16* für die 16-Bit-PIC24 und
dsPIC, *XC32* für den 32-Bit-PIC32 mit seinem MIPS-Kern. Jeder von ihnen nimmt
dasselbe, von K&R und ANSI geprägte C und gießt es in die Maschinenbefehle seiner
Zielfamilie. Dieselbe Sprache, fünf sehr verschiedene Siliziumwelten.

Genau hier beginnt die Spannung, von der dieses Buch lebt. C verspricht
Portabilität --- „schreib einmal, übersetze überall“. Die Hardware aber ist
störrisch verschieden: Ein PIC16 hat kein `LAT`-Register, ein PIC32 adressiert
seine Peripherie an ganz anderen Stellen, ein dsPIC rechnet in sechzehn Bit, wo
ein Baseline-Teil in acht zählt. Die Kunst der portablen Firmware besteht darin,
das Gemeinsame herauszuarbeiten und das Verschiedene sauber zu kapseln. Die
*HAL* --- die Hardware-Abstraktionsschicht --- die wir in diesem Buch Stück für
Stück aufbauen, ist nichts anderes als dieser Kompromiss, in Code gegossen.

## Was wir aus der Geschichte mitnehmen

Drei Dinge sollten Sie aus diesem Kapitel behalten, wenn Sie sonst nichts
behalten. Erstens: C entstand, um ein Betriebssystem *portabel* zu machen ---
Portabilität ist keine Zutat, sondern der Kern seiner Seele. Zweitens: C verbirgt
die Kosten nicht. Was Sie schreiben, bezahlt die Maschine; diese Ehrlichkeit ist
Ihr wichtigstes Werkzeug beim Debuggen. Drittens: Die Sprache ist genormt, aber
lebendig --- und für die eingebettete Welt war die Ankunft fester Bitbreiten mit
C99 der entscheidende Moment.

Damit haben wir das Fundament. Wir wissen, woher die Sprache kommt und warum sie
sich für kleine Maschinen eignet. Im nächsten Kapitel wenden wir uns der anderen
Hälfte der Geschichte zu: Was ist eigentlich dieses Ding, das wir programmieren
wollen? Was unterscheidet einen Mikrocontroller von dem Rechner, auf dem Sie diese
Zeilen vielleicht gerade lesen? Wir öffnen den Chip und sehen nach, was darin
wohnt.
