# 55 Stromsparen: Schlafen, Wecken, Haushalten

\epigraph{„Der sparsamste Befehl ist der, den die Maschine gar nicht erst ausführt.“}{--- Mammut}

Ein Gerät am Netz darf verschwenderisch sein; ein Gerät an der Batterie darf es nie.
Zwischen „hält drei Tage“ und „hält drei Jahre“ liegt oft nur die Firmware --- genauer:
wie geschickt sie den Prozessor schlafen legt, wenn nichts zu tun ist. Kapitel 28 hat
Reset und Watchdog gestreift; dieses Kapitel widmet sich ganz dem Strom: den
Schlafzuständen, dem Aufwecken und den kleinen Entscheidungen, die zusammen über die
Lebensdauer entscheiden.

## Wo der Strom bleibt

Ein laufender Mikrocontroller verbraucht Strom aus drei Quellen: dem *aktiven* Kern
(jeder Takt kostet), den *eingeschalteten Peripherien* (ein ADC, ein UART, ein Timer
ziehen auch im Leerlauf) und den *Leckströmen* des Siliziums (winzig, aber immer da).
Stromsparen heißt, jede dieser Quellen so weit zu drosseln, wie die Aufgabe es erlaubt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \draw[->, pickyGray] (0,0) -- (8.6,0) node[right]{\scriptsize Zeit};
  \draw[->, pickyGray] (0,0) -- (0,2.4) node[above]{\scriptsize Strom};
  % aktiv-Spitzen und Schlaftäler
  \draw[pickyAccentD, line width=1pt]
    (0,0.2) -- (0.5,0.2) -- (0.5,2.0) -- (1.2,2.0) -- (1.2,0.2) --
    (3.6,0.2) -- (3.6,2.0) -- (4.3,2.0) -- (4.3,0.2) --
    (6.7,0.2) -- (6.7,2.0) -- (7.4,2.0) -- (7.4,0.2) -- (8.4,0.2);
  \node[pickyAccentD, font=\scriptsize] at (0.85,2.3) {aktiv};
  \node[pickyGray, font=\scriptsize] at (2.4,0.5) {Schlaf};
  \draw[decorate, decoration={brace, amplitude=3pt}, pickyGray] (1.3,0.0) -- (3.5,0.0);
\end{tikzpicture}
\caption{Das Ideal: kurze aktive Spitzen, lange Schlaftäler. Der Mittelwert --- und damit die Batterie --- bestimmt das Tal, nicht die Spitze.}
\end{figure}

Die Lehre dieses Bildes: Nicht die Höhe der aktiven Spitze entscheidet über die
Batterie, sondern wie viel Zeit das Gerät im Tal verbringt. Ein Prozessor, der 1\,\%
der Zeit arbeitet und 99\,\% schläft, hält den mittleren Verbrauch nahe am Schlafstrom.

## Die Schlafzustände

Fast jeder PIC kennt mehrere Ruhezustände, grob in zwei Familien:

- **Idle / Leerlauf** --- der Kern hält an, die Peripherie läuft weiter. Ein Timer oder
  UART kann weiterzählen und den Kern wieder wecken. Mäßige Ersparnis, schnelles
  Aufwachen.
- **Sleep / Tiefschlaf** --- auch der Takt steht größtenteils still. Nur noch wenige
  Quellen (ein externer Pin, der Watchdog, manchmal ein getrennt getakteter Timer)
  können wecken. Größte Ersparnis, aber das Aufwachen kostet etwas Zeit, bis der
  Oszillator wieder stabil läuft.

Die HAL kapselt den Übergang hinter einer schlichten Idee: „schlafe, bis etwas
geschieht“. In der Hauptschleife sieht das so aus:

```c
for (;;) {
    ereignis_t e = ereignis_holen();
    if (e == E_KEINS) {
        mcu_schlafen();        /* Kern anhalten -> wartet auf Interrupt */
    } else {
        tuer_schritt(e);       /* Arbeit erledigen */
    }
}
```

Der Kern legt sich schlafen, *sobald nichts anliegt*, und ein Interrupt weckt ihn, wenn
wieder etwas zu tun ist. Das ist das Herz jeder stromsparenden Firmware: nicht „busy
wait“ in einer Warteschleife, die Takte verbrennt, sondern *schlafen* bis zum Ereignis.

\begin{hinweis}[Der Unterschied macht Faktor 100]
Eine Leerschleife \texttt{while(!taste)\{\}} und ein \texttt{mcu\_schlafen()} tun
scheinbar dasselbe --- warten auf den Taster. Beim Strom trennen sie Welten: Die
Leerschleife hält den Kern voll getaktet (Milliampere), der Schlaf senkt ihn auf
Mikroampere. Faktor hundert oder mehr. Auf einer Knopfzelle ist das der Unterschied
zwischen Wochen und Jahren. \emph{Warten Sie nie aktiv, wenn Sie schlafen können.}
\end{hinweis}

## Aufwachen: wer darf wecken?

Der heikle Teil ist das Wecken. Legt sich der Kern schlafen, muss *vorher* feststehen,
welche Quelle ihn zurückholt --- sonst schläft das Gerät für immer. Übliche Wecker sind:

- ein **Pegelwechsel an einem Pin** (Interrupt-on-change) --- der Taster, der Sensor, der
  „Aufwach“-Draht;
- ein **periodischer Timer**, der aus einem auch im Schlaf laufenden Taktzweig gespeist
  wird (etwa ein 32-kHz-Uhrenquarz);
- der **Watchdog**, der nach einer festen Zeit sowieso weckt (Kapitel 28) --- praktisch
  für „wach alle acht Sekunden kurz auf, miss, schlaf weiter“.

\begin{hinweis}[Die Falle der halb abgeschalteten Peripherie]
Vor dem Schlafen lohnt ein Blick auf die eingeschalteten Module. Ein vergessener,
weiterlaufender ADC oder eine aktive UART-Baudratenerzeugung kann im Schlaf mehr ziehen
als der ganze schlafende Kern --- und macht die Ersparnis zunichte. Schalten Sie ab, was
im Schlaf nicht gebraucht wird, und achten Sie auf \emph{offene Eingänge}: Ein Pin ohne
Pull-up, der zwischen high und low „schwimmt“, treibt die Eingangsstufe in einen
Zustand, der Dauerstrom zieht. Jeder ungenutzte Pin gehört definiert --- Ausgang oder
Pull-up.
\end{hinweis}

## Takt drosseln statt abschalten

Nicht immer darf der Kern ganz schlafen --- manchmal muss er rechnen, nur eben langsam.
Dann hilft, den *Takt zu drosseln*: Ein PIC, der mit 1\,MHz statt 16\,MHz läuft,
verbraucht grob ein Sechzehntel der dynamischen Leistung. Für eine Aufgabe, die ohnehin
auf einen langsamen Sensor wartet, ist ein langsamer Takt oft die bessere Wahl als ein
schneller mit vielen Schlafpausen. Die Kunst ist, den Takt zur Last passend zu wählen ---
und das kann sich sogar zur Laufzeit ändern: schnell beim Rechnen, langsam beim Warten.

\begin{aufgabe}[Das Energiebudget eines Sensorknotens]
Ein Funksensor soll mit einer Knopfzelle (angenommen 220\,mAh) ein Jahr halten. Er
schläft die meiste Zeit und wacht einmal pro Minute auf, um 50\,ms lang zu messen und zu
senden. Nehmen Sie an: Schlafstrom 3\,µA, aktiver Strom 12\,mA. Reicht die Batterie?
Rechnen Sie den mittleren Strom aus und schätzen Sie die Lebensdauer. Was dominiert ---
und an welcher Stellschraube würden Sie zuerst drehen?
\end{aufgabe}

\begin{loesung}
Pro Minute: 50\,ms aktiv, 59{,}95\,s Schlaf. Mittlerer aktiver Anteil:
$12\,\text{mA} \cdot (0{,}05 / 60) \approx 10\,\text{µA}$. Dazu der Schlafstrom 3\,µA.
Macht grob \textbf{13\,µA} im Mittel. Lebensdauer:
$220\,\text{mAh} / 0{,}013\,\text{mA} \approx 17\,000$ Stunden $\approx 1{,}9$ Jahre ---
reicht also, mit Reserve. Dominiert wird der Verbrauch hier vom \emph{aktiven} Anteil
(10 von 13\,µA), nicht vom Schlaf. Die wirksamste Stellschraube ist darum nicht ein noch
tieferer Schlaf, sondern eine \emph{kürzere Wachzeit}: Sendet der Knoten in 20\,ms statt
50\,ms, sinkt der aktive Anteil auf 4\,µA und die Lebensdauer steigt deutlich. Die
Lehre: Erst rechnen, dann optimieren --- sonst feilt man am Falschen.
\end{loesung}

Damit schließt der neunte Teil über die Bausteine ernsthafter Firmware. Wir haben
Ordnung (Automaten), Entkopplung (Puffer), sparsames Rechnen (Festkomma), das Bauen
(die Kette) und sparsamen Strom behandelt. Im nächsten Teil wenden wir uns dem zu, was
die Außenwelt mit dem Chip verbindet --- den Schnittstellen und Bussen --- und sehen sie
diesmal nicht nur benutzt, sondern bis auf die Signalflanke genau erklärt.
