# 26 SPI: der schnelle Draht zwischen Chips

\epigraph{„Vier Drähte, ein Takt, kein Gerede --- SPI ist die Autobahn unter den Bussen.“}{--- Mammut}

Bisher sprach unser Chip mit dem Menschen (UART) und maß die Welt (ADC). Jetzt lernt
er, mit *anderen Chips* zu reden --- mit Speichern, Sensoren, Displays, Funkmodulen.
Der erste und schnellste dieser Bus-Standards ist das *SPI*, das *Serial Peripheral
Interface*. Es ist einfach, schnell und in unzähligen Bausteinen zu Hause.

## Vier Leitungen, ein Herr

SPI kennt einen *Herrn* (engl.\ *controller*, früher *master*) --- meist unseren
Mikrocontroller --- und einen oder mehrere *Diener* (engl.\ *peripheral*, früher
*slave*). Der Herr gibt den Takt vor; alle Übertragung geschieht in seinem Rhythmus.
Vier Leitungen bilden den Bus:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=22mm,
  chip/.style={draw=pickyAccent, line width=0.9pt, rounded corners=3pt,
               fill=pickyAccent!12, minimum width=26mm, minimum height=20mm, align=center},
  lab/.style={font=\sffamily\scriptsize, text=pickyGray}]
  \node[chip] (m) {\textbf{Herr}\\{\scriptsize (MCU)}};
  \node[chip, right=34mm of m] (s) {\textbf{Diener}\\{\scriptsize (Sensor)}};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] (m.east |- 0,0.6) ++(0,0) -- ++(34mm,0)
      node[lab, midway, above]{SCK (Takt)};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] ([yshift=2mm]m.east) -- ([yshift=2mm]s.west)
      node[lab, midway, above]{MOSI (Herr $\to$ Diener)};
  \draw[{Stealth[length=2mm]}-, pickyAccentD, line width=0.8pt] ([yshift=-3mm]m.east) -- ([yshift=-3mm]s.west)
      node[lab, midway, below]{MISO (Diener $\to$ Herr)};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] ([yshift=-7mm]m.east) -- ([yshift=-7mm]s.west)
      node[lab, midway, below]{SS (Auswahl)};
\end{tikzpicture}
\caption{Der SPI-Bus: Takt (SCK), zwei Datenleitungen (MOSI/MISO) und eine Auswahl
(SS). Der Herr taktet, der Diener gehorcht.}
\end{figure}

- **SCK** --- der Takt, vom Herrn erzeugt. Jeder Puls schiebt ein Bit.
- **MOSI** --- *Master Out, Slave In*: Daten vom Herrn zum Diener.
- **MISO** --- *Master In, Slave Out*: Daten vom Diener zum Herrn.
- **SS** --- *Slave Select*: Der Herr zieht diese Leitung auf Low, um „du bist jetzt
  gemeint“ zu sagen. Mehrere Diener bekommen je ein eigenes SS.

Das Elegante: SPI ist ein *Ringtausch*. Mit jedem Taktpuls schiebt der Herr ein Bit
hinaus (MOSI) und zieht gleichzeitig eines herein (MISO). Senden und Empfangen sind
*dasselbe* Ereignis --- bei jedem Byte, das man sendet, bekommt man eines zurück.

## SPI mit der HAL

Daher hat die HAL auch nur *eine* Übertragungsfunktion:

```c
void    hal_spi_init(hal_spi_mode_t mode);  /* HAL_SPI_MASTER oder _SLAVE */
uint8_t hal_spi_transfer(uint8_t data);     /* sendet data, liefert das empfangene Byte */
```

Ein Register in einem SPI-Sensor lesen --- das typische Muster:

```c
#include "hal.h"
#define CS  B, 2          /* Chip-Select (SS) an RB2 */

uint8_t sensor_register(uint8_t adr)
{
    HAL_PIN_WRITE(CS, 0);               /* Diener auswählen (SS auf Low) */
    hal_spi_transfer(adr | 0x80);       /* Adresse senden (Bit 7 = "lesen") */
    uint8_t wert = hal_spi_transfer(0); /* Dummy senden, Antwort einlesen */
    HAL_PIN_WRITE(CS, 1);               /* Auswahl aufheben (SS auf High) */
    return wert;
}
```

Beschreiben wir den Ablauf genau. Zuerst zieht `HAL_PIN_WRITE(CS, 0)` die
Auswahlleitung auf Low --- erst jetzt hört der Diener zu. Das SS steuern wir hier als
gewöhnliches GPIO-Bein, denn welches Bein der Diener bekommt, entscheidet die
Verdrahtung. Dann senden wir die Registeradresse; das gesetzte Bit 7 (`| 0x80`) ist
bei vielen Sensoren die Konvention für „ich will lesen“. Der zweite
`hal_spi_transfer(0)` sieht aus wie Senden, dient aber dem *Empfangen*: Wir schieben
ein belangloses Null-Byte hinaus, nur um die acht Taktpulse zu erzeugen, unter denen
der Diener seine Antwort auf MISO hereinschiebt. Dieses Byte ist der Rückgabewert.
Zuletzt gibt `HAL_PIN_WRITE(CS, 1)` den Bus wieder frei.

\begin{hinweis}[Senden ist Empfangen]
Der häufigste Denkfehler bei SPI: „Ich will nur \emph{lesen}, warum muss ich etwas
senden?“ Weil der Herr den Takt erzeugt und der Diener nur \emph{im} Takt antworten
kann. Ohne gesendetes Byte gibt es keine Taktpulse --- und ohne Taktpulse keine
Antwort. Man sendet also ein Dummy-Byte, \emph{um} empfangen zu können. Umgekehrt
ignoriert man beim reinen Senden einfach das zurückgelieferte Byte.
\end{hinweis}

## Takt-Feinheiten: Mode 0 bis 3

SPI hat eine Tücke: Herr und Diener müssen sich einig sein, bei welcher *Taktflanke*
ein Bit gilt und ob der Takt im Ruhezustand hoch oder tief liegt. Diese zwei
Entscheidungen ergeben vier *Modi* (Mode 0 bis 3). Steht der Diener auf Mode 0 und
der Herr auf Mode 3, kommt nur Unsinn an. Das Datenblatt des Dieners sagt, welcher
Modus gilt; die HAL und der Konfigurator stellen ihn passend ein.

\begin{werkstatt}[Aufgabe: Ein Byte in ein SPI-EEPROM schreiben]
Ein kleines SPI-EEPROM erwartet zum Schreiben: erst ein Kommando-Byte
\texttt{0x02} (``write''), dann zwei Adressbytes (high, low), dann das Datenbyte ---
alles bei aktivem SS. Schreiben Sie die Funktion
\texttt{eeprom\_write(uint16\_t adr, uint8\_t wert)}.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#define CS  B, 2

void eeprom_write(uint16_t adr, uint8_t wert)
{
    HAL_PIN_WRITE(CS, 0);                    /* Baustein auswählen */
    hal_spi_transfer(0x02);                  /* Kommando: schreiben */
    hal_spi_transfer((uint8_t)(adr >> 8));   /* Adresse, oberes Byte */
    hal_spi_transfer((uint8_t)(adr & 0xFF)); /* Adresse, unteres Byte */
    hal_spi_transfer(wert);                  /* das Datenbyte */
    HAL_PIN_WRITE(CS, 1);                    /* Auswahl aufheben -> Schreibvorgang startet */
}
\end{verbatim}

\textbf{Beschreibung.} Die ganze Übertragung steht zwischen \texttt{CS}-Low und
\texttt{CS}-High --- bei SPI markiert das Aufheben der Auswahl oft das Ende eines
Kommandos und löst beim EEPROM den eigentlichen Schreibvorgang aus. Die 16-Bit-Adresse
zerlegen wir in zwei Bytes: \texttt{adr >> 8} schiebt das obere Byte nach unten
(Kapitel 12), \texttt{adr \& 0xFF} maskiert das untere heraus. Die Casts
\texttt{(uint8\_t)} machen klar, dass wir je genau ein Byte senden. Die Rückgabewerte
der \texttt{transfer}-Aufrufe ignorieren wir hier --- wir \emph{schreiben} ja nur.
Eine echte EEPROM-Routine würde vorher noch ein ``write enable''-Kommando senden und
danach auf das Ende des Schreibens warten; das Muster aber --- \emph{auswählen,
Kommando und Daten takten, abwählen} --- ist bei allen SPI-Bausteinen dasselbe.
\end{loesung}

SPI ist schnell, aber verschwenderisch mit Leitungen: Jeder Diener braucht sein
eigenes SS, und es fließen vier Drähte. Wo Beine knapp sind und Tempo zweitrangig,
gibt es einen sparsameren Bus, der mit nur \emph{zwei} Leitungen für beliebig viele
Teilnehmer auskommt --- das I²C. Ihm gehört das nächste Kapitel.
