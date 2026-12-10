# 3 Von Bits und Bausteinen: was ein Microcontroller ist

\epigraph{„Ein Computer ist eine Maschine, die darauf wartet, missverstanden zu werden.“}{--- Mammut, an einem langen Abend}

Im letzten Kapitel haben wir eine Sprache geboren werden sehen. Jetzt müssen wir
jene Maschine kennenlernen, die sie sprechen soll. Denn so elegant ein C-Programm
auch sein mag --- es bleibt ein Hirngespinst, bis es auf etwas läuft. Und das
„etwas“, um das es in diesem Buch geht, ist kein Rechenzentrum und kein Laptop.
Es ist ein Krümel.

Legen wir den PIC16F877A aus dem Prolog noch einmal unter die Lupe, diesmal nicht
als Wunder, sondern als Gerät. Was *ist* das Ding eigentlich, über das wir die
nächsten siebenhundert Seiten reden werden? Die ehrliche Antwort lautet: ein
vollständiger Computer, geschrumpft auf die Größe eines Fingernagels und verkauft
zum Preis einer Tasse Kaffee. Aber diese Antwort erklärt nichts. Nehmen wir uns
die Zeit, sie zu zerlegen.

## Der Computer und der Controller

Es gibt einen Unterschied zwischen einem *Mikroprozessor* und einem
*Mikrocontroller*, und er ist wichtiger, als er klingt. Der Prozessor in Ihrem
Laptop --- ein Stück Silizium mit Milliarden Transistoren --- kann rechnen, und
sonst nichts. Er braucht Gesellschaft: Speicherbausteine, einen Chipsatz,
Grafik, Datenträger, ein Netzteil, ein ganzes Mainboard voller Helfer. Der
Prozessor ist das Gehirn, aber er ist ein Gehirn im Glas, abhängig von einem
Dutzend Organe ringsum.

Ein Mikrocontroller ist das Gegenteil dieser Arbeitsteilung. Er packt alles, was
ein kleiner Computer zum Leben braucht, in *ein einziges Gehäuse*: den Rechenkern,
den Programmspeicher, den Arbeitsspeicher, einen Taktgeber und --- das ist der
entscheidende Teil --- die Fähigkeit, mit der physischen Welt zu sprechen. Beine,
die Spannung ausgeben oder messen. Zähler, die Zeit abmessen. Wandler, die eine
analoge Spannung in eine Zahl verwandeln. Ein Mikrocontroller ist kein Gehirn im
Glas; er ist ein ganzer kleiner Organismus, der allein auf einem Tisch liegen und
etwas tun kann.

\begin{hinweis}[Die Faustregel]
Prozessor: rechnet, braucht Hilfe für alles andere. Controller: rechnet
\emph{und} fühlt \emph{und} handelt, allein. Ein PIC ist ein Controller. Deshalb
genügt im Prolog eine LED und ein Widerstand --- der Rest steckt schon im Chip.
\end{hinweis}

Dieser Unterschied prägt alles, was folgt. Weil ein Controller allein in der Welt
steht, ohne Betriebssystem, ohne schützende Schicht zwischen Ihrem Programm und
der nackten Hardware, tragen Sie als Programmierer eine Verantwortung, die ein
App-Entwickler nie kennenlernt. Es gibt niemanden, der hinter Ihnen aufräumt.
Vergessen Sie, ein Bein als Ausgang zu schalten, bleibt es dunkel. Zählen Sie die
Takte falsch, läuft Ihre Uhr falsch. Die Maschine tut *exakt*, was Sie gesagt
haben --- nicht, was Sie gemeint haben. Das ist die Strenge, von der im Prolog die
Rede war, und sie ist zugleich die Freiheit: Nichts steht zwischen Ihnen und dem
Silizium.

## Die Anatomie eines PIC

Öffnen wir das Gehäuse --- im Geiste --- und sehen nach, was drin ist. Jeder
PIC, vom Acht-Bein-Winzling bis zum 32-Bit-Boliden, besteht aus denselben
Grundorganen. Die Größen ändern sich, die Namen der Register ändern sich, aber
der Bauplan bleibt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  node distance=5mm and 9mm,
  core/.style={draw=pickyAccent, line width=1pt, rounded corners=3pt,
               fill=pickyAccent!12, minimum height=13mm, minimum width=24mm,
               align=center, font=\sffamily\small\bfseries},
  blk/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt,
              fill=codeBg, minimum height=11mm, minimum width=24mm,
              align=center, font=\sffamily\footnotesize},
  bus/.style={-{Stealth[length=2.6mm]}, line width=0.9pt, draw=pickyGray},
  lbl/.style={font=\sffamily\scriptsize\itshape, text=pickyGray}]

  \node[core] (cpu) {CPU\\{\scriptsize Rechenkern}};
  \node[blk, above left=of cpu]  (flash) {Flash\\{\scriptsize Programm}};
  \node[blk, below left=of cpu]  (ram)   {RAM\\{\scriptsize Variablen}};
  \node[blk, above right=of cpu] (clk)   {Takt\\{\scriptsize Oszillator}};
  \node[blk, right=16mm of cpu]  (gpio)  {GPIO\\{\scriptsize Beinchen}};
  \node[blk, below right=of cpu] (periph){Peripherie\\{\scriptsize UART, ADC\dots}};

  \draw[bus] (flash) -- (cpu);
  \draw[bus] (ram)   -- (cpu);
  \draw[bus] (clk)   -- (cpu);
  \draw[bus] (cpu)   -- (gpio);
  \draw[bus] (cpu)   -- (periph);
  \draw[bus] (cpu.east) to[bend left=12] (periph.north);
\end{tikzpicture}
\caption{Die Organe eines Mikrocontrollers. Der Rechenkern in der Mitte, umgeben
von Speicher, Takt und den Sinnen zur Außenwelt.}
\end{figure}

**Der Rechenkern (CPU).** Das Herz. Er holt Befehle aus dem Programmspeicher,
dekodiert sie und führt sie aus --- einen nach dem anderen, in stoischer
Reihenfolge. Ein 8-Bit-PIC rechnet mit Zahlen von acht Bit Breite, also 0 bis
255 in einem Rutsch; ein PIC32 verarbeitet 32 Bit auf einmal. Diese Zahl, die
*Wortbreite*, bestimmt, wie viel der Kern mit einem einzigen Handgriff bewegen
kann, und sie zieht sich als roter Faden durch das ganze Buch.

**Der Programmspeicher (Flash).** Hier wohnt Ihr Programm, in Form jener
Maschinenbefehle, zu denen der Compiler Ihren C-Text übersetzt hat. Flash ist
*nichtflüchtig*: Er behält seinen Inhalt, auch wenn der Strom weg ist --- deshalb
blinkt die LED beim nächsten Einschalten wieder, ohne dass jemand das Programm
neu lädt. Ein kleiner PIC hat vielleicht 2 Kilobyte Flash, ein großer mehrere
Hundert.

**Der Arbeitsspeicher (RAM).** Das Kurzzeitgedächtnis. Hier liegen Ihre
Variablen, während das Programm läuft. RAM ist *flüchtig*: Beim Abschalten ist
alles vergessen. Und er ist knapp --- oft lächerlich knapp. Wo ein PC in Gigabyte
rechnet, hat ein kleiner PIC vielleicht 256 Byte. Nicht Megabyte. *Byte.* Dieser
Mangel ist kein Versehen, sondern eine Lebensbedingung der eingebetteten Welt,
und er wird Ihr Denken über Code für immer verändern.

**Der Taktgeber (Oszillator).** Der Herzschlag. Ein Quarz oder ein interner
Schwingkreis gibt den Takt vor, in dem die CPU arbeitet --- Millionen Mal pro
Sekunde. Jeder Befehl kostet eine bestimmte Zahl von Takten; daraus ergibt sich,
wie lange `hal_delay_ms(500)` wirklich dauert. Wer die Zeit beherrschen will,
muss den Takt verstehen, und ein ganzes späteres Kapitel ist ihm gewidmet.

**Die Peripherie.** Die Sinnesorgane und Hände. Das sind die Schaltwerke, die
den PIC vom reinen Rechner zum Controller machen: digitale Ein- und Ausgänge
(GPIO), serielle Schnittstellen (UART, SPI, I²C), Analog-Digital-Wandler (ADC),
Zähler und Zeitgeber (Timer), Pulsweitenmodulatoren (PWM). Jedes dieser Werke ist
ein kleiner Spezialist, und Teil IV dieses Buches wird sie der Reihe nach
ausführlich vorstellen --- mitsamt dem HAL-Code, der sie zähmt.

## Alles ist eine Zahl: das Register

Jetzt kommen wir zum Kern des Ganzen, zu der einen Idee, die man verstanden haben
muss, um Mikrocontroller zu programmieren. Sie lautet: *Mit der Hardware spricht
man über Register, und ein Register ist nichts als eine Speicherzelle mit einer
Nebenwirkung.*

Erinnern Sie sich an `HAL_PIN_OUTPUT(B, 0)` aus dem Prolog. Hinter dieser freund-
lichen Fassade verbirgt sich nichts Geheimnisvolleres, als dass ein bestimmtes
Bit in einer bestimmten Speicherzelle auf 0 gesetzt wird. Diese Zelle heißt beim
PIC `TRISB` --- das *Tri-State*-Register des Ports B. Jedes ihrer acht Bits
entscheidet über eines der acht Beinchen von Port B: Eine `1` macht das Bein zum
Eingang (es *hört zu*), eine `0` zum Ausgang (es *spricht*). „TRIS“ von
Tri-State, und die Eselsbrücke, die jeder PIC-Programmierer kennt, lautet:

\begin{hinweis}[{1 = Input, 0 = Output}]
Merkhilfe: Die \textbf{1} sieht aus wie ein \textbf{I} (Input), die \textbf{0}
wie ein \textbf{O} (Output). Ein gesetztes TRIS-Bit macht ein Eingang, ein
gelöschtes einen Ausgang. Diese eine Verwechslung hat mehr Anfänger-LEDs dunkel
gelassen als jeder Wackelkontakt.
\end{hinweis}

Das Verblüffende daran: Für die CPU sieht `TRISB` aus wie ganz gewöhnlicher
Speicher. Sie schreibt eine Zahl hinein, genau wie in eine Variable. Aber diese
Speicherzelle ist nicht aus Vergesslichkeit gemacht, sondern mit Drähten
verbunden, die ins Silizium führen und dort reale Schalter umlegen. Schreiben Sie
eine 0 in das unterste Bit von `TRISB`, so kippt im Chip ein Transistor, und das
Beinchen RB0 wird physisch zum Ausgang. *Das* ist die ganze Magie: Speicher, der
etwas tut.

Betrachten wir das Blink-Programm noch einmal, aber diesmal ohne die HAL, nackt
bis aufs Register --- so, wie man es 1998 geschrieben hätte:

```c
#include <xc.h>

int main(void)
{
    TRISB = 0x00;          /* alle acht Bits 0: Port B komplett Ausgang */
    for (;;) {
        LATB = 0x01;       /* RB0 auf High: LED an  */
        __delay_ms(500);
        LATB = 0x00;       /* RB0 auf Low:  LED aus */
        __delay_ms(500);
    }
}
```

Drei Register treten hier auf, und sie sind die drei Gesichter jedes digitalen
Beinchens, die Sie für den Rest Ihres Lebens auseinanderhalten werden:

- `TRISB` --- die *Richtung*: Hört das Bein zu oder spricht es?
- `LATB` --- der *Riegel* (Latch): Welchen Pegel gibt ein Ausgang aus?
- `PORTB` --- der *Istzustand*: Welcher Pegel liegt tatsächlich am Bein an?

Der feine, aber folgenreiche Unterschied zwischen `LATB` (was ich ausgeben
*will*) und `PORTB` (was wirklich *anliegt*) hat schon ganze Nachmittage
gekostet; wir kommen im GPIO-Kapitel ausführlich darauf zurück. Fürs Erste
genügt das Bild: Programmieren eines Mikrocontrollers heißt, die richtigen Zahlen
in die richtigen Speicherzellen zu schreiben, zur richtigen Zeit. Alles andere
--- Schleifen, Funktionen, Zeiger --- ist nur das Drumherum, das uns hilft, genau
das elegant und wiederholbar zu tun.

\begin{hinweis}[Warum es die HAL gibt]
Der nackte Code oben funktioniert --- aber nur auf dieser einen Familie. Ein
PIC32 kennt kein \texttt{LATB} mit acht Bit, sondern ein 32-Bit-\texttt{LATB} und
dazu Hilfsregister wie \texttt{LATBSET}. Ein dsPIC nennt das Richtungsbit
\texttt{\_TRISB0}. Damit \texttt{HAL\_PIN\_OUTPUT(B,0)} auf \emph{allen} Familien
dasselbe meint, versteckt die Picky-HAL diese Dialekte. Was sie genau tut, sehen
wir in Kapitel 34 --- hier zählt nur: unter jeder HAL-Zeile steckt am Ende ein
Registerzugriff wie dieser.
\end{hinweis}

## Harvard gegen von Neumann: zwei Speicher, ein Chip

Ein Detail der PIC-Architektur verdient früh Beachtung, weil es erklärt, warum
sich manches auf diesen Chips eigenartig anfühlt. Die meisten großen Rechner
folgen der *von-Neumann-Architektur*: Programm und Daten liegen im selben
Speicher, auf demselben Datenbus. Ihr Laptop lädt ein Programm von der Platte in
den RAM und führt es von dort aus; Code und Daten sind aus demselben Stoff.

Die kleinen PICs --- die 8- und 16-Bit-Familien --- folgen stattdessen der
*Harvard-Architektur*: Programmspeicher und Datenspeicher sind *physisch
getrennt*, mit eigenen Bussen. Der Code liegt im Flash und bleibt dort; die CPU
holt Befehle über den einen Bus und Daten über den anderen, gleichzeitig. Das
macht den Chip schnell und vorhersagbar --- aber es hat eine Konsequenz, die
Einsteiger regelmäßig stolpern lässt:

\begin{hinweis}[Die Harvard-Falle]
Auf einem 8-Bit-PIC liegt eine konstante Zeichenkette wie
\texttt{"Hallo"} im \emph{Programmspeicher}, nicht im RAM. Ein gewöhnlicher
\texttt{char*}-Zeiger zeigt aber in den \emph{Datenspeicher}. Die beiden Welten
sind getrennt; ein Zeiger der einen kann die andere nicht lesen. Darum brauchen
ältere PIC-Compiler besondere Schlüsselwörter (\texttt{const},
\texttt{\_\_rom}, \texttt{PROGMEM}-Verwandte), um auf Konstanten im Flash
zuzugreifen. Die 32-Bit-PICs sind von-Neumann und kennen dieses Problem nicht ---
einer von vielen Gründen, warum sie sich „normaler“ anfühlen.
\end{hinweis}

Wir werden dieser Trennung ein eigenes Kapitel widmen (Kapitel 18), denn sie
erklärt eine Reihe sonst rätselhafter Fehlermeldungen und ist einer der Orte, an
denen die eingebettete Welt sich spürbar von der Welt der großen Rechner
unterscheidet. Fürs Erste merken Sie sich nur: Auf den kleinen PICs sind Programm
und Daten zwei getrennte Länder mit getrennten Straßen.

## Vom Winzling zum Boliden: ein erster Blick auf die Familien

Microchip verkauft nicht *einen* PIC, sondern eine ganze Dynastie, über
Jahrzehnte gewachsen. Teil V dieses Buches wird jede Familie einzeln und
gründlich porträtieren; hier soll nur die Landkarte entstehen, damit Sie wissen,
wovon die Rede ist, wenn im Folgenden ein Name fällt.

| Familie        | Wortbreite | Typischer Einsatz                        | Compiler |
|----------------|:----------:|------------------------------------------|----------|
| PIC10/12/16    | 8 Bit      | Winzige Steueraufgaben, Cent-Artikel     | SDCC, XC8 |
| PIC18          | 8 Bit      | Komfortablere 8-Bit-Projekte, viel I/O   | SDCC, XC8 |
| PIC24 / dsPIC  | 16 Bit     | Signalverarbeitung, Motorsteuerung       | XC16 |
| PIC32          | 32 Bit     | Netzwerk, USB, Grafik, Rechenlast        | XC32 |

Lesen Sie diese Tabelle als Reise, nicht als Liste. Links der Winzling mit acht
Beinchen, der in einer Zahnbürste einen Motor taktet und ein paar Cent kostet.
Rechts der 32-Bit-Bolide mit Ethernet und USB, der ein kleines Linux-loses
Betriebssystem tragen kann. Dazwischen ein stetiger Zuwachs an Breite, Speicher
und Geschwindigkeit --- und ein stetiger Wechsel des Compilers, von SDCC und XC8
über XC16 bis XC32.

Und doch, und das ist die Pointe dieses ganzen Buches: Sie alle sprechen im Kern
*dieselbe* Sprache. Sie alle schreiben Zahlen in Register. Sie alle haben GPIO,
Timer, serielle Schnittstellen. Wer gelernt hat, wie man auf einem PIC16 ein
Bein schaltet und einen Timer zählen lässt, hat das Denken gelernt, das auch den
PIC32 zähmt --- es ändern sich nur die Namen und die Breiten. Genau diese
gemeinsame Idee herauszuschälen und zugleich die Dialektunterschiede ehrlich zu
benennen, ist die Aufgabe, der wir uns verschrieben haben.

\begin{werkstatt}[Kopfkino: Ihren Chip ausmessen]
Noch bevor Sie den ersten eigenen Code schreiben, lohnt eine kleine Übung am
Datenblatt --- das Handwerkszeug jedes Firmware-Entwicklers. Suchen Sie das
Datenblatt eines PIC, der Sie reizt (etwa des PIC16F877A aus dem Prolog), und
beantworten Sie für sich:

\begin{enumerate}
  \item Wie viel \textbf{Flash} (Programmspeicher) hat er --- in Worten oder Byte?
  \item Wie viel \textbf{RAM} (Datenspeicher) steht Ihren Variablen zur Verfügung?
  \item Wie viele \textbf{Beinchen} sind GPIO, und wie heißen die Ports (A, B, C\dots)?
  \item Welche \textbf{Peripherie} ist an Bord --- UART? ADC? Wie viele Timer?
  \item Mit welchem maximalen \textbf{Takt} darf er laufen?
\end{enumerate}

Sie werden diese fünf Zahlen für jedes Projekt brauchen. Wer sie für seinen Chip
auswendig kennt, programmiert mit Bodenhaftung --- und weiß sofort, ob eine Idee
überhaupt in den Speicher passt. Im nächsten Kapitel sehen wir, warum
ausgerechnet C die Sprache ist, mit der man diese kargen Ressourcen am besten
beherrscht.
\end{werkstatt}

Damit ist die Bühne gebaut. Wir kennen jetzt die Maschine in ihren Grundzügen:
einen vollständigen kleinen Computer, der allein in der Welt steht, der über
Register mit ihr spricht, dem der Speicher knapp und die Zeit kostbar ist. Im
nächsten Kapitel kehren wir zu unserer Sprache zurück und fragen, warum
ausgerechnet das betagte, schonungslose C auf diesen winzigen Maschinen bis heute
regiert --- und warum es das vermutlich auch weiter tun wird.
