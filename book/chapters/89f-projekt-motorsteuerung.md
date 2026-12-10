# 89f Projekt 2: Eine geregelte Motorsteuerung mit CAN

\epigraph{„Ein Regelkreis verzeiht keine Nachlässigkeit beim Timing: Er rechnet mit der Zeit selbst.“}{--- Mammut}

Das zweite Projekt stellt die *Echtzeit* in den Mittelpunkt. Ein Gleichstrommotor soll auf eine
vorgegebene Drehzahl geregelt werden, der Sollwert kommt über einen CAN-Bus von einer übergeordneten
Steuerung, und die Istdrehzahl liefert ein Drehgeber. Hier zählt, dass der Regler *pünktlich*
rechnet und die Hardware *sicher* bleibt --- ein Motor ist kräftig genug, Schaden anzurichten.

## Schritt 1: Anforderungen

- Regelt die Drehzahl eines DC-Motors auf einen Sollwert (0--3000\,U/min).
- Empfängt den Sollwert über CAN (Kapitel 60), sendet die Istdrehzahl periodisch zurück.
- Der Regler rechnet mit *festem*, genauem Takt (z.\,B.\ alle 10\,ms).
- Geht bei Fehlern (CAN-Ausfall, Überstrom, Geber defekt) in einen *sicheren Zustand*: Motor aus.

Die letzte Zeile ist die wichtigste --- sie macht aus einer Spielerei ein verantwortbares Gerät.

## Schritt 2: Die Architektur

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=7mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=19mm, minimum height=9mm, fill=codeBg]
  \node[bx] (can) {CAN\\Sollwert};
  \node[bx, right=10mm of can] (pid) {PID-Regler\\(alle 10\,ms)};
  \node[bx, right=10mm of pid] (pwm) {PWM →\\H-Brücke};
  \node[bx, below=8mm of pwm] (motor) {Motor};
  \node[bx, below=8mm of pid] (geber) {Drehgeber\\(Ist)};
  \draw[->, pickyGray] (can) -- node[above, font=\scriptsize]{soll} (pid);
  \draw[->, pickyGray] (pid) -- node[above, font=\scriptsize]{stell} (pwm);
  \draw[->, pickyGray] (pwm) -- (motor);
  \draw[->, pickyGray] (motor) -- node[right, font=\scriptsize]{dreht} (geber);
  \draw[->, pickyAccentD] (geber) -- node[below, font=\scriptsize]{ist} (pid);
\end{tikzpicture}
\caption{Der geschlossene Regelkreis: Sollwert von CAN, Istwert vom Geber, der PID-Regler stellt über PWM und H-Brücke den Motor.}
\end{figure}

Der Kern ist ein *geschlossener Regelkreis* (Kapitel 76): Der PID-Regler vergleicht Soll- und
Istdrehzahl und stellt über ein PWM-Signal (Kapitel 25) und eine H-Brücke den Motor. Die
Istdrehzahl zählt ein Drehgeber (Kapitel 78) über die Zeit.

## Schritt 3: Das Timing --- der Regler gehört in den Timer-Interrupt

Ein PID-Regler rechnet mit der Zeit: Der I-Anteil summiert über $dt$, der D-Anteil leitet nach $dt$
ab (Kapitel 76). Stimmt $dt$ nicht --- weil der Regler mal nach 8, mal nach 15\,ms läuft ---, wird die
Regelung unruhig oder instabil. Darum rechnet er *nicht* in der Hauptschleife, sondern in einem
*Timer-Interrupt* mit festem 10-ms-Takt:

```c
/* Timer-ISR, exakt alle 10 ms (dt = 0.01 s, konstant) */
void __interrupt() regler_tick(void) {
    if (timer_flag()) {
        uint16_t ist = geber_drehzahl();      /* Istdrehzahl messen */
        int16_t stell = pid_rechne(soll, ist);/* ein PID-Schritt, festes dt */
        pwm_setze(begrenze(stell));            /* Stellgröße an die H-Brücke */
        timer_flag_loeschen();
    }
}
```

Weil der Timer den Interrupt *hardwaregenau* auslöst, ist $dt$ exakt konstant --- die Grundlage jeder
guten Regelung. Die Hauptschleife bleibt frei für das Langsame: CAN-Nachrichten verarbeiten, Status
senden, Fehler überwachen.

\begin{hinweis}[Der sichere Zustand ist nicht verhandelbar]
,,Motor aus bei Fehler`` klingt selbstverständlich, verlangt aber Sorgfalt: Was, wenn der CAN-Bus
verstummt (Kabel ab)? Dann darf der Motor \emph{nicht} ewig mit dem letzten Sollwert weiterlaufen.
Lösung: ein \emph{Totmann-Timer} --- kommt länger als, sagen wir, 200\,ms kein gültiger
CAN-Sollwert, stellt die Firmware den Motor ab. Ebenso bei unplausibler Geberdrehzahl oder
Überstrom. Der sichere Zustand wird \emph{aktiv} überwacht und angesteuert, nicht gehofft. Das ist
der Unterschied zwischen einem Gerät und einem Risiko (Kapitel 43, 89d).
\end{hinweis}

## Schritt 4: Testen am Grenzfall

Reglertests leben von den Grenzfällen: Sprungantwort (Sollwert springt von 0 auf 2000 --- wie schnell
und mit wie viel Überschwingen folgt der Motor?), Laststoß (Motor abbremsen --- fängt der Regler die
Drehzahl wieder ein?), und die Fehlerfälle (CAN-Kabel ziehen --- geht der Motor binnen 200\,ms aus?).
Erst wenn die *sicheren Zustände* zuverlässig greifen, ist das Gerät verantwortbar.

\begin{aufgabe}[Der Regler schwingt]
Nach einem Sollwertsprung pendelt die Drehzahl kräftig über und unter den Sollwert, bevor sie sich
beruhigt --- manchmal gar nicht. Zusätzlich fällt auf: Der Regler rechnet mal alle 10, mal alle 14\,ms,
weil er doch in der Hauptschleife hinter dem CAN-Empfang läuft. Was sind die zwei Probleme und ihre
Behebung?
\end{aufgabe}

\begin{loesung}
\textbf{Problem 1 (Ursache des Schwingens, Teil A): schwankendes $dt$.} Weil der Regler in der
Hauptschleife hinter dem CAN-Empfang läuft, ist sein Zeitschritt nicht konstant --- mal 10, mal
14\,ms. Der PID rechnet I- und D-Anteil aber \emph{mit} $dt$; schwankt es, schwanken die
Reglerbeiträge, und die Regelung wird unruhig bis instabil. \emph{Behebung:} den Reglerschritt in
einen \textbf{Timer-Interrupt} mit festem Takt verlegen (wie oben), sodass $dt$ hardwaregenau
konstant ist. Der CAN-Empfang bleibt in der Hauptschleife und darf den Regeltakt nicht mehr
verzögern. \textbf{Problem 2 (Teil B des Schwingens): Reglerabstimmung.} Selbst bei konstantem $dt$
deutet kräftiges Überschwingen auf \emph{zu viel P} und/oder \emph{zu wenig D} hin (Kapitel 76):
Der P-Anteil überkorrigiert, der fehlende D-Anteil bremst nicht vor dem Ziel. \emph{Behebung:} nach
der Methode aus Kapitel 76 abstimmen --- erst P so weit erhöhen, bis es gerade schwingt, dann mit D
das Schwingen dämpfen, zuletzt I gegen den Restfehler. \textbf{Reihenfolge:} \emph{zuerst} das feste
$dt$ herstellen (sonst stimmt jede Abstimmung nur zufällig), \emph{dann} abstimmen. Die Lehre:
Ein Regelkreis ist nur so gut wie sein Takt --- unregelmäßiges Timing macht die beste Abstimmung
zunichte.
\end{loesung}

Nach Speicher und Echtzeit widmet sich das dritte Projekt dem Strom: ein Sensorknoten, der aus einer
Knopfzelle jahrelang funkt.
