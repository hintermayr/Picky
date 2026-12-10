# 50 Die ARM-Welt: PIC32C und Cortex-M

\epigraph{„Ein neuer Kern spricht eine neue Sprache --- aber die Grammatik des Handwerks bleibt.“}{--- Mammut}

Die PIC32C tragen den vertrauten PIC-Namen, doch unter der Haube schlägt ein fremdes
Herz: ein ARM Cortex-M statt des hauseigenen PIC- oder MIPS-Kerns. Ihre Register
stammen aus der SAM-Welt, die Microchip mit der Übernahme von Atmel erbte ---
PORT-Gruppen statt `TRIS`, SERCOM-Blöcke statt fester UART/SPI/I²C-Module, ein
GCLK-Baum statt einfacher Oszillatorbits. Dass Pickys HAL auch diese Welt unter ihre
Fassade zieht, ist ihr Meisterstück. In diesem Kapitel öffnen wir es.

## Warum die PIC32C anders sind

Ein Cortex-M ist ein Standardkern, den viele Hersteller lizenzieren. Das bringt
Werkzeuge und Wissen aus der ganzen ARM-Welt mit --- und eine Peripherie-Landschaft,
die mit den klassischen PICs wenig gemein hat. Drei Unterschiede prägen die
HAL-Arbeit:

- **PORT-Gruppen.** Beine sind in Gruppen (A, B, C, D) organisiert, jede mit
  Registern wie `DIRSET`/`DIRCLR` (Richtung), `OUTSET`/`OUTCLR`/`OUTTGL` (Pegel) und
  `PINCFG` (Eigenschaften). Statt ein Bit in `TRIS` zu setzen, *schreibt* man in
  `DIRSET` --- das Schreiben einer 1 setzt, Nullen bleiben unangetastet. Das erspart
  das Lesen-Ändern-Schreiben und ist von Natur aus atomar.
- **SERCOM.** Ein SERCOM ist ein Mehrzweckblock, der per Konfiguration zu USART, SPI
  oder I²C wird --- dieselbe Hardware, drei Gesichter. Welche Beine er benutzt, ist
  frei wählbar (die *Pad*-Zuordnung über `RXPO`/`TXPO`, `DOPO`/`DIPO`).
- **Taktbaum (GCLK + MCLK).** Bevor eine Peripherie arbeitet, muss sie zweierlei
  bekommen: einen Peripherietakt über den Generic Clock Controller (`GCLK`, per
  `PCHCTRL`) und die Freischaltung ihres Bustakts (`MCLK`, per `APBxMASK`). Vergisst
  man eines, bleibt das Modul stumm --- einer der häufigsten Anfängerfehler auf
  Cortex-M.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=7mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
            fill=codeBg, minimum width=30mm, minimum height=8mm, align=center},
  s/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt,
            fill=pickyAccent!14, minimum width=30mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[b] (gclk) {GCLK \;:\; Peripherietakt};
  \node[b, right=10mm of gclk] (mclk) {MCLK \;:\; Bustakt frei};
  \node[s, below=10mm of $(gclk)!0.5!(mclk)$] (ser) {SERCOM};
  \node[b, below=8mm of ser] (fn) {USART \,/\, SPI \,/\, I\textsuperscript{2}C};
  \draw[arr] (gclk) -- (ser);
  \draw[arr] (mclk) -- (ser);
  \draw[arr] (ser) -- node[right,pickyGray]{\scriptsize CTRLA.MODE} (fn);
\end{tikzpicture}
\caption{Ein SERCOM braucht zwei Takte und wird per \texttt{CTRLA.MODE} zu UART, SPI oder I²C.}
\end{figure}

## GPIO: von TRIS zu DIRSET

Die HAL verbirgt diesen Unterschied hinter demselben Vokabular. Intern aber wählt sie
für die PIC32C einen eigenen Zweig (`PICKY_ARM`), der auf die PORT-Gruppen zugreift:

```c
#if defined(PICKY_ARM)
  #define HAL_GRP(p)         (PORT_REGS->GROUP[HAL_GRP_##p])
  #define HAL_PIN_OUTPUT(p,b) (HAL_GRP(p).PORT_DIRSET = (1u << (b)))
  #define HAL_PIN_INPUT(p,b)  (HAL_GRP(p).PORT_DIRCLR = (1u << (b)))
  #define HAL_PIN_TOGGLE(p,b) (HAL_GRP(p).PORT_OUTTGL = (1u << (b)))
#else
  /* klassisch: TRIS/LAT wie in Teil V */
#endif
```

Für Ihr Programm bleibt `HAL_PIN_TOGGLE(A, 4)` dasselbe wie eh und je. Darunter wird
daraus ein Schreibzugriff auf `OUTTGL` der Gruppe A --- ein Beispiel dafür, wie eine
gute Abstraktion zwei völlig verschiedene Registerwelten zu einem Satz macht.

## Der SERCOM als UART

Am SERCOM sieht man die Denkweise am klarsten. Um ihn als UART zu betreiben, tut die
HAL der Reihe nach:

1. **Takt freischalten** --- den SERCOM im `MCLK`-Busmaskenregister aktivieren und ihm
   über `GCLK->PCHCTRL` einen Generator zuweisen.
2. **Beine verbinden** --- die Pad-Zuordnung (`RXPO`/`TXPO`) setzen und die Beine über
   den Pinmux auf die SERCOM-Funktion legen.
3. **Modus wählen** --- in `CTRLA` den Modus „USART mit interner Taktquelle“ setzen,
   dazu Datenreihenfolge und Abtastung.
4. **Baudrate rechnen** --- der SERCOM nutzt einen 16-fach überabtasteten Wert:
   $\mathrm{BAUD} = 65536 \cdot (1 - 16 \cdot \mathrm{baud} / F_{\mathrm{CPU}})$.
5. **Freigeben** --- `CTRLB` mit Sende- und Empfangsfreigabe, dann `ENABLE` --- und
   jeweils auf `SYNCBUSY` warten, denn der SERCOM übernimmt manche Register erst nach
   einer Taktsynchronisation.

Welcher SERCOM und welche Beine es sind, kommt aus der `picky_board.h` des
Konfigurators (Kapitel 48). Die HAL setzt den Registernamen per Token-Verkettung
zusammen --- `SERCOM3_REGS`, die passende MCLK-Maske, die GCLK-Kennung --- und arbeitet
so mit dem Modul, das Sie gezeichnet haben.

\begin{hinweis}[SYNCBUSY: Geduld mit dem Takt]
Viele Cortex-M-Peripherien laufen in einer eigenen Taktdomäne. Schreibt man ein
Register, braucht die Übernahme ein paar Takte, und ein \texttt{SYNCBUSY}-Bit zeigt an,
dass sie noch läuft. Wer nicht darauf wartet und sofort weiterschreibt, überschreibt
den halb übernommenen Wert --- ein tückischer, sporadischer Fehler. Pickys HAL wartet an
den richtigen Stellen; schreiben Sie je eigenen Register-Code, denken Sie daran.
\end{hinweis}

## Zeit, ADC, Timer, PWM auf ARM

Dieselbe Übersetzungsarbeit leistet die HAL für die übrigen Module:

- **Verzögerungen** laufen über den `SysTick` --- einen 24-Bit-Zähler, den jeder
  Cortex-M besitzt. `hal_delay_ms` lädt ihn und wartet, bis er durchgelaufen ist, statt
  wie auf dem PIC eine gezählte Leerschleife zu drehen.
- **ADC** nutzt das SAM-ADC: Takt über MCLK/GCLK, 12-Bit-Auflösung, Referenz und
  Vorteiler gesetzt, Kanal gewählt, Wandlung gestartet, auf `RESRDY` gewartet, Ergebnis
  gelesen --- hinter demselben `hal_adc_read(kanal)` wie überall.
- **Timer** laufen über einen `TC`-Block im Vergleichsmodus (MFRQ), Vorteiler und
  Vergleichswert bestimmen die Periode.
- **PWM** nutzt denselben `TC` im MPWM-Modus: ein Vergleichswert für die Periode, einer
  für das Tastverhältnis, die Ausgabe an ein wählbares Bein (`WO`).
- **Interrupts** schalten über die Cortex-M-Standardbefehle `__enable_irq()` /
  `__disable_irq()`.

Die Botschaft ist stets dieselbe: Oben das unveränderte HAL-Vokabular, unten der
ARM-spezifische Weg. Wer die Kapitel 19--27 verstanden hat, kennt das *Was*; dieser
Zweig liefert das ARM-*Wie*.

## Bauen für PIC32C: das verschachtelte DFP

Eine Besonderheit beim Übersetzen verdient Erwähnung, weil sie sonst Stunden kostet.
XC32 braucht für die PIC32C ein Device Family Pack --- wie für alle PIC32. Für die
PIC32C aber ist es *verschachtelt* bis zur genauen Untervariante. Statt eines schlichten
Paketnamens verlangt der Compiler einen Pfad in der Art

```text
-mdfp=<Paket>/<Version>/<Untervariante>
```

also etwa die JH-Reihe in einer bestimmten Version bis hinab zum konkreten Baustein.
Picky findet dieses verschachtelte DFP automatisch und setzt den Schalter für Sie --- Sie
müssen den Pfad nicht von Hand zusammensuchen. Zu *wissen*, dass es ihn gibt, hilft nur,
wenn eine Meldung einmal „target not recognized“ sagt: Dann stimmt die DFP-Zuordnung
nicht, und ein Blick in den Toolchain-Status (Kapitel 7) zeigt, was Picky gefunden hat.

\begin{hinweis}[PIC32C ist nicht PIC32MX]
Verwechseln Sie die beiden nicht: Der klassische \texttt{PIC32MX}/\texttt{MZ} trägt
einen \emph{MIPS}-Kern, der \texttt{PIC32C} einen \emph{ARM Cortex-M}. Die HAL führt
beide unter \texttt{PICKY\_32BIT}, trennt sie aber über \texttt{PICKY\_ARM}: Nur der
PIC32C nimmt den ARM-Zweig, der MIPS-PIC32 bleibt bei seinem eigenen Weg (etwa dem
MIPS-Zyklenzähler für Verzögerungen). Ein für MIPS gedachter Registerzugriff auf einem
ARM --- oder umgekehrt --- ist ein klassischer, gut versteckter Fehler.
\end{hinweis}

\begin{werkstatt}[Die LED auf einem Cortex-M blinken lassen]
Schließen Sie den Kreis zum Prolog --- aber auf ARM:

\begin{enumerate}
  \item Legen Sie ein Projekt für einen \texttt{PIC32CM} an (XC32 wird gewählt).
  \item Schreiben Sie das vertraute Blink: \texttt{HAL\_PIN\_OUTPUT}, in der Schleife
        \texttt{HAL\_PIN\_TOGGLE} und \texttt{hal\_delay\_ms(500)}.
  \item Bauen Sie. Picky setzt \texttt{-DPICKY\_FAMILY\_PIC32C} und das verschachtelte DFP.
  \item Überlegen Sie: Welche Register setzt \texttt{HAL\_PIN\_TOGGLE} jetzt --- und
        warum musste \texttt{hal\_delay\_ms} dafür auf den SysTick umziehen?
\end{enumerate}

Wenn dieselben vier Zeilen, die im Prolog einen PIC16 blinken ließen, nun einen
Cortex-M blinken lassen, haben Sie das Versprechen der portablen HAL mit eigenen
Augen gesehen.
\end{werkstatt}

Damit haben wir den Bogen vom ersten Blink im Prolog bis zur ARM-Firmware gespannt,
erzeugt aus demselben Quelltext. Picky ist kein Kasten, der die Maschine verbirgt; es ist
eine geordnete Werkbank, die sie sichtbar lässt. Ein Werkzeug dieser Werkbank haben wir
bisher nur gestreift und verdient ein eigenes Kapitel, denn es ist das mächtigste von
allen, wenn ein Programm sich rätselhaft verhält: der eingebaute Simulator und Debugger.
Mit ihm schließen wir den achten Teil.
