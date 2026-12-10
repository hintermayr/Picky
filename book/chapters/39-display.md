# 39 Werkstatt: ein Display ansteuern

\epigraph{„Ein Gerät mit eigener Anzeige braucht keinen Zeugen mehr --- es spricht für sich.“}{--- Mammut}

Bisher sprach unser Gerät nur zum PC. Jetzt geben wir ihm ein eigenes Gesicht: ein
Zeichen-Display, das Werte anzeigt, ganz ohne angeschlossenen Rechner. Wir nehmen das
klassische HD44780-Textdisplay, angebunden über einen I²C-Portexpander --- so brauchen
wir nur die zwei Leitungen aus Kapitel 27. Das Projekt zeigt, wie man aus den
HAL-Bausteinen einen *Treiber* für einen fremden Baustein baut.

## Das Prinzip: Kommandos und Daten

Ein HD44780-Display versteht zwei Arten von Bytes: *Kommandos* (Display löschen, Cursor
setzen) und *Daten* (die anzuzeigenden Zeichen). Ein Steuerbit unterscheidet sie. Über
den I²C-Expander schickt man jedes Byte, begleitet von ein paar Steuerleitungen, die
der Expander für uns schaltet. Die Einzelheiten des Expanders variieren --- das *Muster*
aber ist lehrreich und überall ähnlich: Man baut aus kleinen Sende-Funktionen Schicht
um Schicht einen bequemen Treiber.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=42mm, minimum height=8mm, align=center},
  top/.style={box, fill=pickyAccent!14},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[top] (app) {\texttt{lcd\_print("23.4 C")}};
  \node[box, below=of app] (char) {\texttt{lcd\_zeichen(c)} — ein Zeichen};
  \node[box, below=of char] (byte) {\texttt{lcd\_sende(byte, modus)}};
  \node[box, below=of byte] (i2c) {\texttt{hal\_i2c\_*} — Bus};
  \draw[arr] (app) -- (char);
  \draw[arr] (char) -- (byte);
  \draw[arr] (byte) -- (i2c);
\end{tikzpicture}
\caption{Ein Treiber in Schichten: oben bequem (\texttt{lcd\_print}), unten der nackte
I²C-Bus. Jede Schicht benutzt nur die darunter.}
\end{figure}

## Der Treiber in Schichten

```c
#include "hal.h"
#define LCD_ADR 0x27           /* I2C-Adresse des Portexpanders */

/* unterste Schicht: ein Byte an das Display, modus = 0 Kommando / 1 Daten */
static void lcd_sende(uint8_t wert, uint8_t modus)
{
    hal_i2c_start((LCD_ADR << 1) | 0);
    hal_i2c_write(modus ? 0x01 : 0x00);   /* Steuerbit: Daten oder Kommando */
    hal_i2c_write(wert);                   /* das eigentliche Byte           */
    hal_i2c_stop();
    hal_delay_us(50);                      /* Display braucht kurz Zeit      */
}

/* mittlere Schicht: ein Zeichen anzeigen */
static void lcd_zeichen(char c) { lcd_sende((uint8_t)c, 1); }

/* obere Schicht: eine ganze Zeichenkette */
static void lcd_print(const char *s) { while (*s) lcd_zeichen(*s++); }

static void lcd_init(void)
{
    hal_i2c_init(100000);
    hal_delay_ms(50);
    lcd_sende(0x38, 0);   /* 8-Bit, 2 Zeilen, 5x8 */
    lcd_sende(0x0C, 0);   /* Display an, Cursor aus */
    lcd_sende(0x01, 0);   /* löschen */
    hal_delay_ms(2);
    lcd_sende(0x06, 0);   /* Cursor rückt nach rechts */
}

int main(void)
{
    lcd_init();
    lcd_print("Picky LCD");
    for (;;) { }
}
```

## Die Beschreibung im Detail

Das Herz ist die Schichtung (Kapitel 14 und 34). `lcd_sende` ist die *unterste* Schicht:
Sie spricht den I²C-Bus direkt (Kapitel 27) --- Start mit Schreibadresse, ein Steuerbyte,
das Kommando/Daten unterscheidet, dann das Nutzbyte, Stopp, und eine winzige Pause, weil
das Display ein paar Mikrosekunden zum Verdauen braucht. Darüber liegt `lcd_zeichen`, das
nichts weiter tut, als `lcd_sende` mit Modus „Daten“ aufzurufen. Und ganz oben `lcd_print`,
das eine Zeichenkette Zeichen für Zeichen durchläuft, bis zum Nullbyte (Kapitel 15), und
jedes an `lcd_zeichen` reicht.

Diese Schichtung ist kein Selbstzweck. Jede Ebene benutzt nur die darunter und verbirgt
deren Mühsal: Wer `lcd_print("Hallo")` schreibt, denkt nicht an I²C-Startbedingungen. Es
ist genau das Prinzip der HAL (Kapitel 34), hier im Kleinen für einen einzelnen
Baustein --- und es ist die Art, wie man jeden fremden Chip zähmt: unten die rohen
Bus-Zugriffe, oben ein bequemes Vokabular.

`lcd_init` schickt die Initialisierungs-Kommandos in der vom Datenblatt vorgeschriebenen
Reihenfolge --- solche festen Sequenzen sind bei Displays üblich und stehen immer im
Datenblatt des Bausteins.

\begin{hinweis}[Jeder Treiber beginnt im Datenblatt]
Die Zahlen \texttt{0x38}, \texttt{0x0C}, \texttt{0x01} wirken willkürlich --- sie stehen
so im Datenblatt des HD44780. Einen Treiber zu schreiben heißt immer: das Datenblatt
des Bausteins lesen, seine Kommandos und Zeitvorgaben heraussuchen und in Code gießen.
Die \emph{Struktur} (Schichten, Bus-Zugriffe) ist überall gleich; die \emph{Zahlen}
sind für jeden Baustein eigen. Darum ist das Datenblatt-Lesen (die Werkstatt aus
Kapitel 3!) eine Kernkompetenz --- kein Treiber entsteht ohne es.
\end{hinweis}

\begin{werkstatt}[Erweiterung: Cursor setzen und die Temperatur anzeigen]
Verbinden Sie das Display mit dem Thermometer aus Kapitel 37:
\begin{enumerate}
  \item Schreiben Sie \texttt{lcd\_cursor(zeile, spalte)}, das den Schreibort setzt.
  \item Zeigen Sie die Temperatur in der ersten Zeile, aktualisiert jede Sekunde.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Cursor.} Das HD44780 setzt den Schreibort per Kommando \texttt{0x80 +
Adresse}; Zeile 0 beginnt bei 0x00, Zeile 1 bei 0x40:

\begin{verbatim}
static void lcd_cursor(uint8_t zeile, uint8_t spalte)
{
    uint8_t adr = (zeile == 0 ? 0x00 : 0x40) + spalte;
    lcd_sende(0x80 | adr, 0);   /* Set-DDRAM-Address-Kommando */
}
\end{verbatim}

\textbf{2. Anzeige.} Man nutzt \texttt{sende\_temp} aus Kapitel 37 --- nur gibt man die
Ziffern nun ans Display statt an den UART. Am saubersten baut man den Text erst in einem
kleinen Puffer zusammen und ruft dann \texttt{lcd\_print}:

\begin{verbatim}
hal_timer0_init_ms(1000);
for (;;) {
    if (hal_timer0_expired()) {
        int16_t t = miss_temperatur();   /* aus Kapitel 37 */
        lcd_cursor(0, 0);
        lcd_print("Temp: ");
        /* t als "23.4 C" ausgeben -- dieselbe Festkomma-Logik wie in Kap. 37, */
        /* nur mit lcd_zeichen statt hal_uart_write */
    }
}
\end{verbatim}

\textbf{Der Kerngedanke:} Die \emph{Logik} der Temperaturausgabe (Vorkommateil, Punkt,
Nachkommastelle) ist dieselbe wie in Kapitel 37 --- nur das \emph{Ausgabeziel} wechselt
von UART zu Display. Hätten wir die Ausgabe von Anfang an über eine austauschbare
„ein Zeichen senden“-Funktion geführt, müssten wir jetzt nur diese tauschen. Das ist
der tiefere Wert von Schichten und Funktionen: Man ändert \emph{wohin}, nicht \emph{wie}.
Hier zahlt sich die Ordnung aus Kapitel 14 ein zweites Mal aus.
\end{loesung}

Mit Anzeige, Antrieb und Sensorik ist unser Gerät fast vollständig. Was fehlt, ist eine
Methode, die vielen Aufgaben --- blinken, messen, anzeigen, auf Tasten hören --- sauber
nebeneinander laufen zu lassen, wenn es mehr werden als eine Handvoll. Dafür braucht es
einen einfachen *Scheduler*. Ihm widmet sich das nächste Kapitel.
