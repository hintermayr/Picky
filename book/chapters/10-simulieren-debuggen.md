# 10 Simulieren und Debuggen: gpsim und gdb

\epigraph{„Ein Programm, das man nicht beobachten kann, versteht man nicht --- man hofft nur.“}{--- Mammut}

Code, der auf Anhieb läuft, ist die Ausnahme, nicht die Regel. Früher oder später
tut ein Programm nicht, was es soll, und dann scheidet sich die Spreu vom Weizen:
Der Anfänger starrt auf den Quelltext und rät, der Könner *beobachtet die Maschine*.
Dieses Kapitel, das letzte des Werkzeug-Teils, stattet Sie mit genau dieser
Fähigkeit aus --- zwei Wege, einem Programm bei der Arbeit zuzusehen und es
anzuhalten, wo es strauchelt.

## Zwei Wege, die Maschine zu beobachten

Es gibt grundsätzlich zwei Arten, einem Mikrocontroller-Programm zuzusehen:

- **Simulation.** Ein Programm auf dem PC spielt den Chip nach --- es führt die
  Maschinenbefehle in Software aus und zeigt jedes Register. Kein echter Chip, kein
  Kabel, keine Hardware nötig. Für die 8-Bit-PICs leistet das *gpsim*.
- **On-Chip-Debugging.** Ein echter Chip läuft, und ein Debugger spricht über eine
  Debug-Schnittstelle mit ihm, hält ihn an, liest Speicher. Für die 16- und
  32-Bit-PICs übernimmt das ein *GDB* (der GNU-Debugger), wie er den XC-Toolchains
  beiliegt --- `xc16-gdb`, `xc32-gdb`.

Beide Wege erlauben dasselbe Grundhandwerk: *Haltepunkte* setzen, *schrittweise*
ausführen, *Variablen und Register inspizieren*. Nur die Bühne unterscheidet sich ---
hier simuliert, dort echtes Silizium.

\begin{hinweis}[Warum zuerst simulieren?]
Der Simulator hat einen unschätzbaren Vorteil fürs Lernen: Er ist \emph{geduldig
und ehrlich}. Nichts wackelt, kein Kabel bricht, keine Spannung fehlt. Was der
Simulator zeigt, folgt zwingend aus Ihrem Programm --- Fehler liegen dann im Code,
nicht in der Verdrahtung. Deshalb haben wir das erste Beispiel dieses Projekts
bewusst in gpsim verifiziert, bevor je Hardware ins Spiel kam.
\end{hinweis}

## Haltepunkte: die Maschine anhalten

Das wichtigste Werkzeug des Debuggers ist der *Haltepunkt* (Breakpoint). Sie
markieren eine Zeile, und sobald die Ausführung sie erreicht, friert die Maschine
ein. Jetzt können Sie in Ruhe nachsehen: Welchen Wert hat diese Variable? Was steht
in jenem Register? Ist das Programm überhaupt hier angekommen?

Setzen wir in Gedanken einen Haltepunkt in unser Blink-Programm:

```c
int main(void)
{
    HAL_PIN_OUTPUT(B, 0);
    for (;;) {
        HAL_PIN_TOGGLE(B, 0);   /* <-- Haltepunkt hier */
        hal_delay_ms(500);
    }
}
```

Lässt man das Programm laufen, hält es beim ersten Erreichen dieser Zeile. Nun
betrachtet man `LATB`: Vor dem Toggle steht dort vielleicht `0x00`. Ein Schritt
weiter --- und das unterste Bit ist gesetzt, `0x01`. Noch einmal laufen lassen bis
zum nächsten Halt, wieder ein Schritt: zurück auf `0x00`. Sie *sehen* das Bit
kippen. Was im Prolog ein Wunder war, wird hier zur beobachtbaren Tatsache.

\begin{hinweis}[Die drei Schritt-Arten]
Fast jeder Debugger kennt drei Weisen, voranzugehen, und man sollte sie
auseinanderhalten:
\begin{itemize}
  \item \textbf{Step Over} --- führe die aktuelle Zeile aus, auch wenn sie eine
    Funktion aufruft, und halte danach. Die Funktion läuft, aber du steigst nicht hinein.
  \item \textbf{Step Into} --- springe \emph{in} die aufgerufene Funktion hinein,
    um auch sie Zeile für Zeile zu verfolgen.
  \item \textbf{Step Out} --- führe den Rest der aktuellen Funktion aus und halte
    bei der Rückkehr zum Aufrufer.
\end{itemize}
Mit diesen drei bewegt man sich gezielt durch ein Programm --- mal überfliegend,
mal tief hinabsteigend.
\end{hinweis}

## Register beobachten: der Blick ins Innere

Beim Mikrocontroller-Debugging schaut man nicht nur auf Variablen, sondern vor
allem auf *Register* --- denn dort spielt sich, wie wir wissen, die Kommunikation
mit der Hardware ab. Ein guter Debugger zeigt die *Special Function Registers* (SFR)
mit Namen an: `TRISB`, `LATB`, `PORTB`, die Timer-Register, die Statusbits.

Gerade hier zahlt sich das Beobachten aus. Angenommen, die LED bleibt dunkel. Statt
zu raten, setzt man einen Haltepunkt nach `HAL_PIN_OUTPUT(B, 0)` und sieht nach:
Steht in `TRISB` wirklich eine 0 im untersten Bit (Ausgang)? Wenn dort eine 1 steht,
ist das Bein noch Eingang --- und man hat den Fehler gefunden, ohne eine einzige
Zeile zu raten. Dieses systematische „Nachsehen statt Raten“ ist der Kern allen
Debuggens.

\begin{hinweis}[Debuggen ist eine Haltung, kein Werkzeug]
Die Werkzeuge --- gpsim, gdb --- sind nur Mittel. Die eigentliche Kunst ist eine
Denkweise: eine \emph{Vermutung} bilden („das Bein ist noch Eingang“), sie
\emph{überprüfbar} machen (Haltepunkt, Register ansehen) und sie dann
\emph{bestätigen oder verwerfen}. Wer so vorgeht, löst auch Fehler, die er noch nie
gesehen hat. Wer stattdessen rät und ändert, bis es zufällig geht, baut auf Sand.
\end{hinweis}

## Debuggen in Picky

Picky verbindet beide Welten mit der vertrauten Debug-Oberfläche von VS Code. Für
8-Bit-Projekte startet es im Hintergrund gpsim und übersetzt dessen Ausgaben in
Haltepunkte und Register-Ansichten; der Simulator bleibt dabei austauschbar an
einer Stelle gebündelt, sodass man ihn leicht anpassen kann. Für 16-/32-Bit spricht
Picky über GDB mit dem Ziel. In beiden Fällen setzen Sie Haltepunkte durch einen
Klick an den Zeilenrand, so wie Sie es von jedem anderen Debugging kennen --- nur
dass darunter ein PIC steckt.

\begin{werkstatt}[Das Bit kippen sehen]
Beobachten Sie Ihr Blink-Programm beim Arbeiten:

\begin{enumerate}
  \item Setzen Sie einen Haltepunkt auf die \texttt{HAL\_PIN\_TOGGLE}-Zeile.
  \item Starten Sie das Debuggen (im Simulator, wenn keine Hardware da ist).
  \item Sehen Sie sich \texttt{LATB} an, bevor die Zeile ausgeführt wird. Welcher Wert?
  \item Führen Sie die Zeile aus (ein Schritt). Wie hat sich \texttt{LATB} geändert?
  \item Lassen Sie laufen bis zum nächsten Halt und wiederholen Sie. Sehen Sie das
        Bit zwischen 0 und 1 pendeln?
\end{enumerate}

Wenn Sie dieses Pendeln einmal mit eigenen Augen im Register gesehen haben, ist das
Blinken endgültig entzaubert --- und Sie besitzen das wichtigste Werkzeug der
Firmware-Entwicklung: die Fähigkeit, der Maschine beim Denken zuzusehen.
\end{werkstatt}

Damit endet der zweite Teil. Wir haben die Werkbank eingerichtet, die Kette
durchschritten, das Abbild gelesen und gelernt, die Maschine zu beobachten. Das
Handwerkszeug liegt bereit. Im dritten Teil wenden wir uns der Sprache selbst zu ---
nicht als abstrakte Grammatik, sondern als Werkzeug für genau diese kleine,
strenge, ehrliche Maschine. Wir beginnen dort, wo alles beginnt: bei den Typen und
den Bits.
