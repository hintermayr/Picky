\appendix

# Anhang A: Die HAL-Referenz

Dieser Anhang listet die vollständige Picky-HAL (*Hardware Abstraction Layer*), so wie
sie in `hal/include/hal.h` definiert ist. Jede Funktion ist über alle Familien hinweg
gleich benutzbar; die familienspezifischen Register liegen darunter verborgen (Kapitel
34). Die Pin-Makros nehmen Port und Bit als zwei Argumente, etwa `HAL_PIN_OUTPUT(B, 0)`.

## Digitale Ein- und Ausgabe (GPIO)

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\textbf{Makro} & \textbf{Wirkung} \\
\hline
\texttt{HAL\_PIN\_OUTPUT(P, b)} & Bein als Ausgang schalten \\
\texttt{HAL\_PIN\_INPUT(P, b)}  & Bein als Eingang schalten \\
\texttt{HAL\_PIN\_ANALOG(P, b)} & Bein als Analogeingang (für den ADC) \\
\texttt{HAL\_PIN\_PULLUP(P, b)} & internen Pull-up-Widerstand aktivieren \\
\texttt{HAL\_PIN\_WRITE(P, b, v)} & Ausgang auf 0 oder 1 setzen \\
\texttt{HAL\_PIN\_READ(P, b)}   & Eingangspegel lesen (0 oder 1) \\
\texttt{HAL\_PIN\_TOGGLE(P, b)} & Ausgang umschalten \\
\hline
\end{tabular}
\end{center}

## Zeit

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_delay\_ms(n)} & blockierend n Millisekunden warten \\
\texttt{hal\_delay\_us(n)} & blockierend n Mikrosekunden warten \\
\texttt{hal\_timer0\_init\_ms(n)} & Timer 0 auf n-ms-Intervall stellen \\
\texttt{hal\_timer0\_expired()} & wahr, wenn das Intervall um ist (setzt zurück) \\
\texttt{hal\_timer1\_init\_ms(n)} & wie oben, zweiter Timer \\
\texttt{hal\_timer1\_expired()} & wie oben \\
\hline
\end{tabular}
\end{center}

Die Verzögerungen rechnen mit `F_CPU`: Stimmt dieser Wert nicht mit dem realen Takt
überein, ist jede Zeit falsch (Kapitel 20, 46).

## Serielle Schnittstelle (UART)

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_uart\_init(baud)} & UART mit der Baudrate starten \\
\texttt{hal\_uart\_write(b)}   & ein Byte senden \\
\texttt{hal\_uart\_puts(s)}    & eine Zeichenkette senden \\
\texttt{hal\_uart\_available()} & wahr, wenn ein Byte empfangen wurde \\
\texttt{hal\_uart\_read()}     & das empfangene Byte abholen \\
\hline
\end{tabular}
\end{center}

## Analog-Digital-Wandler (ADC)

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_adc\_init()}   & den Wandler einschalten \\
\texttt{hal\_adc\_read(k)}  & Kanal k wandeln, Rohwert (meist 0…1023) \\
\hline
\end{tabular}
\end{center}

## PWM

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_pwm\_init(hz)}      & PWM mit der Frequenz hz starten \\
\texttt{hal\_pwm\_duty\_pct(p)}  & Tastverhältnis auf p Prozent (0…100) \\
\hline
\end{tabular}
\end{center}

## SPI und I²C

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_spi\_init(hz)}       & SPI-Master mit Taktfrequenz starten \\
\texttt{hal\_spi\_transfer(b)}    & ein Byte senden und gleichzeitig empfangen \\
\texttt{hal\_i2c\_init(hz)}       & I²C-Master starten \\
\texttt{hal\_i2c\_start(adr)}     & Startbedingung mit Adressbyte \\
\texttt{hal\_i2c\_write(b)}       & ein Byte senden \\
\texttt{hal\_i2c\_read(ack)}      & ein Byte empfangen (ack = 1: weiterlesen) \\
\texttt{hal\_i2c\_stop()}         & Stoppbedingung \\
\hline
\end{tabular}
\end{center}

## Interrupts

\begin{center}\small
\begin{tabular}{@{}lp{7.2cm}@{}}
\hline
\texttt{hal\_interrupt\_global\_enable()}  & Interrupts global freigeben \\
\texttt{hal\_interrupt\_global\_disable()} & Interrupts global sperren \\
\hline
\end{tabular}
\end{center}

## Die HAL in Aktion --- ein Mini-Programm

Die einzelnen Funktionen fügen sich zu kompletten Programmen, die *über alle Familien gleich*
aussehen. Das folgende Beispiel liest einen Analogwert, meldet ihn über UART und lässt eine LED im
Takt blinken --- ohne eine einzige familienspezifische Registerzeile:

```c
#include "hal.h"

int main(void) {
    HAL_PIN_OUTPUT(B, 0);          /* LED an RB0                       */
    HAL_PIN_ANALOG(A, 0);          /* RA0 als Analogeingang            */
    hal_adc_init();
    hal_uart_init(9600);
    hal_timer0_init_ms(500);       /* 500-ms-Takt für das Blinken      */

    for (;;) {
        if (hal_timer0_expired()) {         /* alle 500 ms:            */
            HAL_PIN_TOGGLE(B, 0);           /* LED umschalten          */
            uint16_t roh = hal_adc_read(0); /* Kanal 0 wandeln         */
            hal_uart_puts("ADC=");
            uart_zahl16(roh);               /* eigener Helfer (Kap. 23)*/
            hal_uart_puts("\r\n");
        }
        /* Schleife dreht frei weiter -- nichts blockiert (Kap. 35)    */
    }
}
```

Lesen Sie, wie die dokumentierten Funktionen zusammenspielen: Die Initialisierung oben stellt Pins,
ADC, UART und Timer ein; die Schleife prüft *nichtblockierend* den Timer (Kapitel 35) und erledigt
beim Ablauf ihre drei Aufgaben. Genau dieses Programm läuft --- nach Wahl der Familie und der Pins im
Konfigurator (Kapitel 48) --- vom PIC16 bis zum PIC32, ohne eine Zeile zu ändern. Das ist der ganze
Sinn einer HAL (Kapitel 34).

\begin{hinweis}[Was die HAL bewusst nicht hat]
Die HAL deckt die gängigen Peripherien ab, nicht jede Sonderfunktion. Für EEPROM/NVM
(Kapitel 29, 41) schreibt man die zwei kleinen Wrapper \texttt{nvm\_read}/\texttt{nvm\_write}
selbst, weil die Abläufe je Familie zu verschieden sind; den Watchdog stellt man direkt
mit der Intrinsic \texttt{CLRWDT()} zurück (Kapitel 28, 43). Auch Hilfsfunktionen wie
\texttt{uart\_zahl16} (eine Zahl als Text senden, Kapitel 23) gehören dem Anwendercode,
nicht der HAL --- sie bauen auf \texttt{hal\_uart\_write} auf.
\end{hinweis}

\begin{hinweis}[Reifegrad --- ehrlich benannt]
GPIO, Zeit und UART sind über alle Familien gründlich erprobt. ADC, Timer, PWM, SPI und
I²C sind register-abgesicherte, aber nicht auf jeder Hardware getestete Startpunkte ---
auf 8-Bit im Simulator geprüft, auf 16-/32-Bit per Disassembly. Bevor Sie sie in ein
ernsthaftes Gerät übernehmen, prüfen Sie das jeweilige Modul gegen das Datenblatt Ihres
Chips. Das ist keine Schwäche, sondern Ehrlichkeit: Eine HAL ist ein Anfang, kein
Versprechen.
\end{hinweis}
