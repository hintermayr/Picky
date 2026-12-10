# 48 Der Hardware-Konfigurator

\epigraph{„Zeichne erst die Verdrahtung, dann schreib den Code --- nicht umgekehrt.“}{--- Mammut}

Jede Peripherie dieses Buches begann mit derselben Fleißarbeit: ein paar Register
setzen, einen Takt freischalten, Beine zuordnen. Das ist lehrreich, wenn man es
*einmal* von Hand macht --- und mühsam, wenn man es bei jedem Projekt wiederholt.
Microchip hat dafür den *MPLAB Code Configurator* (MCC): eine grafische Oberfläche,
die Pins und Peripherie zuweist und daraus Initialisierungscode erzeugt. Pickys
*Hardware-Konfigurator* folgt demselben Gedanken --- schlanker, offen und ohne
Datenbank im Verborgenen.

## Was der Konfigurator ist --- und was nicht

Seien wir ehrlich über den Anspruch. Der Konfigurator ist **kein** registergenauer
Klon des MCC; einen solchen für Tausende Geräte nachzubauen wäre eine eigene
Lebensaufgabe. Was er leistet, ist das, was man im Alltag am häufigsten braucht:

- die **grafische Zuordnung** von Pins und Peripherie --- welcher SERCOM, welche Beine,
  welche Funktion;
- die Wahl von **Taktquelle und Taktfrequenz**;
- das Setzen der wichtigsten **Config-Bits** (Fuses);
- und daraus die **Erzeugung** einer lesbaren Kopfdatei, die Ihre `main.c` und die HAL
  automatisch mitnehmen.

Das deckt den Löwenanteil ab. Für exotische Register bleibt der direkte Zugriff ---
und den haben Sie nach diesem Buch ohnehin gelernt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
              fill=codeBg, minimum width=34mm, minimum height=10mm, align=center},
  gen/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
              fill=pickyAccent!14, minimum width=34mm, minimum height=10mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[box] (ui) {Konfigurator-Oberfläche\\{\scriptsize Takt · Pins · Peripherie}};
  \node[gen, below=of ui] (hdr) {\texttt{picky\_board.h}\\{\scriptsize erzeugte Makros}};
  \node[box, below left=10mm and -6mm of hdr] (hal) {HAL\\{\scriptsize liest die Makros}};
  \node[box, below right=10mm and -6mm of hdr] (main) {\texttt{main.c}\\{\scriptsize Ihr Programm}};
  \draw[arr] (ui) -- node[right,pickyGray]{\scriptsize erzeugt} (hdr);
  \draw[arr] (hdr) -- (hal);
  \draw[arr] (hdr) -- (main);
\end{tikzpicture}
\caption{Der Konfigurator erzeugt \texttt{picky\_board.h}; HAL und Programm nehmen sie automatisch auf.}
\end{figure}

## Die vorgewählte MCU

Ein kleines, aber wichtiges Detail zuerst: Der Konfigurator öffnet sich bereits auf
*dem* Controller, den Sie im Projekt gewählt haben. Wer zuvor `PIC16F877A` eingestellt
hat, findet genau diesen Chip vorausgewählt --- nicht irgendeinen Standardwert. Ändert
sich die Projekt-MCU, während der Konfigurator offen ist, stellt er sich selbsttätig
um. So beschreiben Sie immer die Hardware, auf der Sie wirklich bauen.

Das klingt selbstverständlich, ist es aber nicht: Es verlangt, dass der Konfigurator
die Projekt-Konfiguration *beobachtet* und auf Änderungen lauscht. Genau das tut er ---
und spart Ihnen den klassischen Fehler, versehentlich die Beine des falschen Chips zu
verdrahten.

## Takt und Config-Bits

Der erste Reiter gilt dem Takt. Sie wählen die Quelle (interner Oszillator, Quarz, PLL)
und die Frequenz. Daraus ergibt sich das `F_CPU`, auf das sich alle Zeitfunktionen der
HAL beziehen (Kapitel 20) --- `hal_delay_ms` rechnet mit genau diesem Wert.

Gleich daneben liegen die *Config-Bits*. Das sind die Fuses aus Kapitel 28: Watchdog
an oder aus, Brown-out-Schwelle, Schutz des Low-Voltage-Programming-Beins. Der
Konfigurator schreibt sie als `#pragma config`-Zeilen (bei XC8/XC16/XC32) bzw. als die
passende SDCC-Form. Ein falsch gesetztes Fuse ist einer der häufigsten Gründe, warum
ein frisch geflashter Chip „tot“ wirkt --- hier sehen Sie sie an einer Stelle und
können sie bewusst setzen.

\begin{hinweis}[Das gefährlichste Bit]
Auf vielen PICs schaltet ein einziges Fuse den Takt von einem externen Quarz auf den
internen Oszillator oder umgekehrt. Steht es falsch, läuft der Chip mit einer anderen
Frequenz als gedacht --- oder gar nicht, wenn kein Quarz angeschlossen ist. Der
Konfigurator macht diese Wahl sichtbar; prüfen Sie sie als Erstes, wenn ein Neustart
sich seltsam verhält.
\end{hinweis}

## Pins und Peripherie zuordnen

Das Herzstück ist die Pin-Zuordnung. Für jede Peripherie, die Sie aktivieren ---
UART, SPI, I²C, PWM ---, legen Sie fest, *welche Beine* sie benutzt und, wo nötig,
*welche Instanz* des Moduls. Auf den klassischen PICs ist die Zuordnung oft fest
verdrahtet; auf den moderneren Teilen (und besonders auf den PIC32C mit ihren
SERCOM-Blöcken) ist sie frei wählbar --- ein und derselbe SERCOM kann UART, SPI oder
I²C sein, an unterschiedlichen Beinen.

Für die PIC32C bietet der Konfigurator darum eigene Felder: die SERCOM-Nummer und die
Beine in der sprechenden Form `PA04/D` --- Port A, Bein 4, Peripheriefunktion D. Das
spiegelt genau die Denkweise der ARM-Welt wider, die wir in Kapitel 50 öffnen.

## Die erzeugte `picky_board.h`

Wenn Sie *Erzeugen* drücken, schreibt der Konfigurator eine Kopfdatei --- bei den
PIC32C heißt sie `picky_board.h` --- mit lauter `#define`-Zeilen. Für eine UART auf
SERCOM 3 etwa so (verkürzt):

```c
/* von Pickys Konfigurator erzeugt -- nicht von Hand ändern */
#define PICKY_UART_SERCOM    3
#define PICKY_UART_TX_GROUP  0   /* Port A */
#define PICKY_UART_TX_PIN    4
#define PICKY_UART_TX_FUNC   3   /* Funktion D */
#define PICKY_UART_RX_GROUP  0
#define PICKY_UART_RX_PIN    5
#define PICKY_UART_RX_FUNC   3
```

Diese Makros sind genau die, auf die `hal_uart.c` wartet. Die HAL hat für jeden Wert
einen Standard; die erzeugte Datei überschreibt ihn mit Ihrer Wahl. So entsteht die
Brücke zwischen Zeichnung und Code, ohne dass Sie eine einzige Registeradresse tippen.

## Wie HAL und Programm die Datei finden

Der letzte Kniff ist die automatische Einbindung. Ganz oben in `hal.h` steht:

```c
#if defined(__has_include)
#  if __has_include("picky_board.h")
#    include "picky_board.h"
#  endif
#endif
```

`__has_include` ist ein Präprozessor-Test (Kapitel 17): Gibt es die Datei, wird sie
eingezogen; gibt es sie nicht, geschieht nichts, und die HAL nimmt ihre Standardwerte.
Picky sorgt außerdem dafür, dass der Ordner mit den erzeugten Dateien im Suchpfad
liegt. Ergebnis: Sie erzeugen `picky_board.h`, drücken *Build* --- und Ihre
Peripherie läuft an den gezeichneten Beinen, ohne dass `main.c` auch nur eine Zeile
davon weiß.

\begin{hinweis}[Erzeugtes nicht von Hand ändern]
Behandeln Sie \texttt{picky\_board.h} wie ein Compilat: Sie \emph{erzeugen} es neu,
Sie \emph{bearbeiten} es nicht. Wer von Hand hineinschreibt, verliert seine Änderung
beim nächsten \emph{Erzeugen} --- und, schlimmer, verliert die Gewissheit, dass
Zeichnung und Code übereinstimmen. Brauchen Sie etwas, das der Konfigurator nicht
kann, setzen Sie es bewusst in \texttt{main.c}, klar getrennt vom Erzeugten.
\end{hinweis}

\begin{werkstatt}[Eine UART zeichnen statt tippen]
Legen Sie ein PIC32C-Projekt an (etwa einen \texttt{PIC32CM}; siehe Kapitel 50) und
richten Sie eine UART \emph{ohne} eine einzige Registerzeile ein:

\begin{enumerate}
  \item Öffnen Sie den Konfigurator; prüfen Sie, dass Ihr Chip vorgewählt ist.
  \item Aktivieren Sie die UART, wählen Sie einen SERCOM und zwei Beine (z.\,B.\ \texttt{PA04/D} für TX, \texttt{PA05/D} für RX).
  \item Drücken Sie \emph{Erzeugen} und sehen Sie sich \texttt{picky\_board.h} an --- erkennen Sie die Makros wieder?
  \item Schreiben Sie in \texttt{main.c} nur \texttt{hal\_uart\_init(9600); hal\_uart\_puts("Hallo");} und bauen Sie.
\end{enumerate}

Das Ziel: zu erleben, dass die gezeichnete Zuordnung ohne weiteres Zutun im Build
ankommt. In Kapitel 50 sehen wir nach, was dabei auf der ARM-Seite tatsächlich
geschieht.
\end{werkstatt}

Der Konfigurator nimmt uns die Verdrahtungsarbeit ab und erzeugt Code, der zur
gewählten MCU passt. Doch was geschieht, wenn sich diese MCU *ändert* --- wenn aus dem
PIC16 ein PIC32 wird? Genau das ist das Versprechen der portablen HAL, und ihm widmet
sich das nächste Kapitel.
