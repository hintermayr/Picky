# 17 volatile und der Präprozessor

\epigraph{„Der Compiler ist klug. Manchmal zu klug für sein eigenes Wohl.“}{--- Mammut}

Zwei Dinge sind in den letzten Kapiteln immer wieder aufgetaucht, aber nie erklärt
worden. Das eine ist `volatile`, ein kleines Schlüsselwort mit großer Wirkung, ohne
das Registerzugriffe heimtückisch unzuverlässig werden. Das andere ist der
Präprozessor, der über `#define` und `#if` die Weichen stellt, noch bevor der
Compiler die erste Zeile übersetzt. Beide gehören zum Fundament jeder Firmware.

## Wenn der Compiler zu klug wird

Ein moderner Compiler *optimiert*: Er formt Ihren Code um, damit er schneller läuft
und weniger Platz braucht --- solange sich das beobachtbare Verhalten nicht ändert.
Meistens ist das ein Segen. Bei Hardware-Registern kann es zum Fluch werden. Sehen
Sie diese Schleife, die auf ein Statusbit wartet:

```c
while ((ADCON0 & (1 << GO)) != 0) {
    /* warte, bis die Wandlung fertig ist (GO-Bit wird von der Hardware gelöscht) */
}
```

Der Compiler denkt: „`ADCON0` wird in der Schleife nirgends geändert --- also lese ich
es einmal und spare mir die Wiederholung.“ Er liest den Wert ein einziges Mal, und
wenn das GO-Bit da noch gesetzt war, dreht die Schleife *ewig*. Die Hardware hat das
Bit längst gelöscht --- aber der Compiler schaut nicht mehr hin. Aus seiner Sicht ist
das korrekt; er weiß nichts von der Hardware, die das Register hinter seinem Rücken
ändert.

\begin{hinweis}[volatile: „schau wirklich jedes Mal hin“]
Das Schlüsselwort \texttt{volatile} sagt dem Compiler: „Diese Speicherzelle kann
sich jederzeit von außen ändern --- lies sie bei \emph{jedem} Zugriff neu und
optimiere nichts weg.“ Alle Hardware-Register sind in den Hersteller-Headern als
\texttt{volatile} deklariert, darum funktioniert das obige Warten in der Praxis.
Aber: Jede \emph{eigene} Variable, die ein Interrupt ändert (Kapitel 22), müssen
\emph{Sie} selbst \texttt{volatile} machen --- sonst lauert genau dieselbe Falle.
\end{hinweis}

Das ist einer der häufigsten und verwirrendsten Fehler der eingebetteten
Programmierung: Ein Programm läuft ohne Optimierung einwandfrei und versagt, sobald
man die Optimierung einschaltet --- weil irgendwo ein `volatile` fehlt. Wer das
Muster einmal kennt, erkennt es wieder.

```c
volatile uint8_t taste_gedrueckt = 0;   /* von einem Interrupt gesetzt */
```

## Der Präprozessor: Textarbeit vor dem Compiler

Bevor der Compiler auch nur eine Zeile C versteht, läuft der *Präprozessor* über den
Text und bearbeitet alle Zeilen, die mit `#` beginnen. Er rechnet nicht, er versteht
keine Typen --- er schiebt nur Text. Aber dieser schlichte Mechanismus ist mächtig.

**`#define` --- Namen für Werte.** Statt magische Zahlen im Code zu verstreuen, gibt
man ihnen einen Namen:

```c
#define LED_BIT   0
#define F_CPU     4000000UL
```

Überall, wo `LED_BIT` steht, setzt der Präprozessor `0` ein --- vor dem Compiler. Der
Gewinn ist Lesbarkeit und Wartbarkeit: Ändert sich das LED-Bein, ändert man eine
Zeile.

**Makros --- Namen für kleine Textstücke.** Ein `#define` kann auch Parameter haben:

```c
#define SET_BIT(reg, n)   ((reg) |= (1 << (n)))
SET_BIT(LATB, 0);          /* wird zu: ((LATB) |= (1 << (0))); */
```

Genau so sind die `HAL_PIN_*`-Makros gebaut. Beachten Sie die vielen Klammern ---
sie sind kein Zierrat, sondern Notwehr: Weil der Präprozessor blind Text einsetzt,
schützen die Klammern vor bösen Überraschungen, wenn jemand `SET_BIT(reg, a+1)`
schreibt.

**`#if` / `#ifdef` --- Weichen stellen.** Der Präprozessor kann ganze Codeblöcke
ein- oder ausblenden, je nachdem, was definiert ist:

```c
#if defined(PICKY_FAMILY_PIC32)
    /* 32-Bit-Weg: TRISx/LATx als 32-Bit-Register */
#elif defined(PICKY_FAMILY_DSPIC)
    /* 16-Bit-Weg */
#else
    /* 8-Bit-Weg */
#endif
```

Das ist das Rückgrat der portablen HAL. Beim Bauen gibt Picky über
`-DPICKY_FAMILY_...` vor, welche Familie gilt (Kapitel 6), und der Präprozessor
wählt genau den passenden Zweig aus --- der Rest verschwindet, bevor der Compiler ihn
sieht. So trägt *eine* Quelldatei den Code für drei Welten in sich, ohne dass je
zwei davon gleichzeitig übersetzt würden.

\begin{hinweis}[Der Präprozessor rechnet nicht --- er ersetzt]
Die häufigste Makro-Falle: \texttt{\#define HALF 1/2} ist nicht 0{,}5, sondern der
\emph{Text} „1/2“, der stur eingesetzt wird --- mit allen Vorrang-Überraschungen.
Und \texttt{\#define QUAD(x) x*x} macht aus \texttt{QUAD(1+1)} das Textstück
\texttt{1+1*1+1} = 3, nicht 4. Darum: Makro-Argumente und das Ganze immer klammern,
oder --- oft besser --- eine echte \texttt{static inline}-Funktion nehmen, die der
Compiler versteht statt nur ersetzt.
\end{hinweis}

\begin{werkstatt}[Die Optimierungs-Falle nachstellen]
Ein lehrreiches Experiment, wenn Sie eine Toolchain zur Hand haben:

\begin{enumerate}
  \item Schreiben Sie eine globale Variable \texttt{uint8\_t flag = 0;} (ohne
        \texttt{volatile}) und eine Schleife \texttt{while (flag == 0) \{ \}}.
  \item Bauen Sie ohne Optimierung (\texttt{-O0}) und mit (\texttt{-O1} oder höher).
        Betrachten Sie das Disassembly der Schleife --- wird \texttt{flag} bei \texttt{-O1}
        nur einmal gelesen?
  \item Setzen Sie \texttt{volatile} davor und vergleichen Sie erneut.
\end{enumerate}

Dieses Experiment --- dasselbe Programm, einmal optimiert tot, einmal mit
\texttt{volatile} lebendig --- hat schon manchem Entwickler die Augen geöffnet.
Besser, Sie erleben es im Labor als nachts im Feld.
\end{werkstatt}

Mit `volatile` und dem Präprozessor haben wir die letzten Sprachmittel beisammen,
die Firmware von gewöhnlichem C unterscheiden. Es bleibt ein letztes Kapitel des
dritten Teils --- eines, das eine Eigenheit vertieft, die uns schon mehrfach
begegnet ist und die das Denken über Speicher auf den kleinen PICs prägt: die
Trennung von Programm und Daten, die Harvard-Architektur.
