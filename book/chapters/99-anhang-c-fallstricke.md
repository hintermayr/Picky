# Anhang L: Spickzettel der C-Fallstricke

Die Sprache C gibt dem Programmierer viel Freiheit --- und damit viele Gelegenheiten, sich selbst
ein Bein zu stellen. Dieser Anhang sammelt die Fallstricke, die in der Firmware am häufigsten
zuschlagen, jeden mit dem Problem, einem Beispiel und der Abhilfe. Sie sind über das ganze Buch
verstreut erklärt; hier stehen sie gebündelt zum Nachschlagen (vor allem Kapitel 11, 12, 17, 66).

## Ganzzahl-Fallen

**Vorzeichenbehafteter Überlauf ist undefiniert.** Läuft ein `signed int` über seinen Bereich
hinaus, ist das Ergebnis in C *undefiniert* (der Compiler darf alles tun) --- beim `unsigned`
dagegen rechnet C sauber modulo. Darum für Zähler, Register und Bitarbeit *immer* `unsigned` nehmen.

```c
int8_t  a = 127; a++;   /* UNDEFINIERT (nicht garantiert -128)       */
uint8_t b = 255; b++;   /* definiert: wird 0 (modulo 256)            */
```

**Stille Verkürzung bei der Zuweisung.** Ein breiter Wert in einen schmaleren Typ geschrieben
verliert die oberen Bits --- ohne Warnung, wenn man nicht aufpasst.

```c
uint16_t gross = 300;
uint8_t  klein = gross;   /* klein ist 44 (300 - 256), nicht 300!    */
```

**Integer-Promotion ändert Zwischentypen.** In Ausdrücken werden schmale Typen (`uint8_t`) erst zu
`int` *heraufgestuft*, bevor gerechnet wird. Das überrascht bei Multiplikation und Schieben:

```c
uint8_t x = 200, y = 200;
uint16_t p = x * y;       /* x,y werden zu int -> 40000 passt (gut)  */
uint8_t  q = x * y;       /* 40000 dann auf uint8_t gekürzt -> Murks */
```

Faustregel: Das *Ergebnis* in einen Typ legen, der breit genug ist, und bei Bedarf explizit casten
(`(uint16_t)x * y`), damit der Zwischenwert nicht überläuft.

**Division durch null und Modulo durch null** stürzen ab oder liefern Unsinn --- immer den Teiler
vorher gegen null prüfen (Kapitel 43).

## Vergleich und Logik

**`=` statt `==` in einer Bedingung.** Eine Zuweisung in der Bedingung ist fast immer ein Tippfehler
für den Vergleich --- und der Compiler nimmt sie klaglos hin (MISRA verbietet sie, Kapitel 66).

```c
if (status = READY) { … }   /* ZUWEISUNG, immer wahr (wenn != 0)!   */
if (status == READY) { … }  /* gemeint: Vergleich                   */
```

**Vorzeichen-Vergleich `unsigned < 0`.** Ein `unsigned` ist nie negativ --- ein `while (i >= 0)` mit
`unsigned i` läuft *endlos*, weil `i` nach 0 zu einer riesigen Zahl umkippt statt negativ zu werden.

**Fließkomma auf Gleichheit vergleichen.** `if (x == 0.1f)` geht fast immer schief, weil 0,1 im
Binärformat nicht exakt darstellbar ist. Man vergleicht mit einer kleinen Toleranz --- oder besser:
rechnet in Festkomma (Kapitel 53).

## Zeiger und Speicher

**Uninitialisierte Variable / wilder Zeiger.** Eine lokale Variable hat ohne Zuweisung einen
*zufälligen* Wert; ein Zeiger darauf zeigt irgendwohin. Immer initialisieren.

**Puffer ohne Grenzprüfung.** In ein Array über sein Ende hinaus zu schreiben (klassisch beim
Einlesen von Eingaben) überschreibt Nachbardaten --- der Pufferüberlauf, die Mutter vieler Abstürze
(Kapitel 43, 72, 89h). *Vor* dem Schreiben die Grenze prüfen.

**Zeiger auf lokale Variable zurückgeben.** Eine lokale Variable existiert nur, solange die Funktion
läuft; ein Zeiger darauf ist nach der Rückkehr ungültig.

```c
char *name(void) { char buf[8] = "PIC"; return buf; } /* FALSCH: buf ist weg */
```

## Das `volatile`-Kapitel

**`volatile` vergessen.** Eine Variable, die von einer ISR \emph{und} vom Hauptprogramm genutzt wird,
oder ein Hardware-Register, muss `volatile` sein --- sonst ,,merkt`` sich der Optimierer einen alten
Wert und sieht die Änderung nie (Kapitel 17, 65). Der klassischste aller Firmware-Fehler:

```c
uint8_t flag;                       /* ISR setzt flag */
while (!flag) { }                   /* ohne volatile evtl. Endlosschleife */
volatile uint8_t flag;              /* richtig */
```

**`volatile` allein macht nicht atomar.** Ein `volatile uint16_t`, den die ISR ändert, kann der
Hauptteil *halb alt, halb neu* lesen (zwei Byte-Zugriffe). Für Mehrbyte-Werte beim Lesen kurz die
Interrupts sperren oder einen Schnappschuss nehmen (Kapitel 22).

## Präprozessor

**Makro-Argumente ohne Klammern.** Ein Makro ersetzt Text, nicht Werte --- fehlende Klammern führen
zu falscher Rechenreihenfolge:

```c
#define QUAD(x)  x*x
QUAD(1+2)   /* wird zu 1+2*1+2 = 5, nicht 9!                         */
#define QUAD(x) ((x)*(x))   /* richtig: jede Einsetzung geklammert   */
```

\begin{hinweis}[Der Compiler ist dein erster Prüfer]
Fast jeder dieser Fallstricke wird von einem Compiler mit \emph{eingeschalteten Warnungen}
(\texttt{-Wall -Wextra}) oder einem statischen Prüfer gemeldet, bevor er Schaden anrichtet
(Kapitel 44, 66). Wer Warnungen ignoriert oder leise stellt, verzichtet auf den billigsten
Fehlerfinder, den es gibt. Behandeln Sie Warnungen als Fehler --- dann fängt die Maschine die
meisten dieser Fallen, ehe sie im Feld zuschlagen.
\end{hinweis}

Mit diesem Spickzettel schließt das Buch. Von der ersten blinkenden LED über jede Schnittstelle,
jede Familie, jedes Werkzeug bis zum fertigen Produkt und seinen Fallstricken haben wir den ganzen
Weg genommen. Was bleibt, ist das Tun --- und die Gewissheit, dass jeder Fehler, der kommt, schon
einmal jemandem begegnet ist und eine Ursache hat, die man finden kann. Genau das macht aus dem
Lesenden einen, der Firmware schreibt. Viel Freude dabei --- von Mammut.
