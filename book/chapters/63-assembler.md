\part{Unter der Haube: Assembler und Compiler}

# 63 Assembler: die nackte Maschine

\epigraph{„Wer einmal in Assembler gedacht hat, schreibt für immer besseres C.“}{--- Mammut}

Dieses Buch hat C gefeiert, weil es nah an der Maschine steht. Jetzt gehen wir den
letzten Schritt und berühren die Maschine selbst: *Assembler*, die symbolische Form der
rohen Maschinenbefehle. Nicht, weil Sie Firmware darin schreiben sollten --- das tut man
heute selten --- sondern weil das Verständnis des Assemblers alles Darüberliegende
erhellt. Wer sieht, wie wenige, einfache Schritte die CPU wirklich tut, versteht endlich,
*warum* C sich verhält, wie es sich verhält. Wir nehmen den Mid-Range-PIC (PIC16) als
Lehrbeispiel, weil seine Einfachheit hier zur Tugend wird.

## Eine Maschine mit einem Eimer: das W-Register

Der Mid-Range-PIC ist radikal einfach. Sein Herz ist ein *einziges* Arbeitsregister, das
*W* (*working register*) --- ein einzelner 8-Bit-Eimer, durch den fast alle Daten müssen.
Rechnen heißt hier: etwas nach W holen, mit W etwas tun, W wieder wegräumen. Daneben gibt
es die *File-Register* --- der gesamte RAM und alle Hardware-Register, einheitlich als
nummerierte Speicherzellen angesprochen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  r/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=18mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[r, fill=pickyAccent!16] (w) {\textbf{W}\\{\scriptsize 8 Bit}};
  \node[r, right=24mm of w] (alu) {ALU\\{\scriptsize rechnet}};
  \node[r, below=12mm of alu] (f) {File-Register\\{\scriptsize RAM + SFRs}};
  \draw[arr] (w) -- (alu);
  \draw[arr] (f) -- (alu);
  \draw[arr] (alu) to[bend left=30] node[above,pickyGray,font=\scriptsize]{Ergebnis} (w);
  \draw[arr] (alu.east) to[out=0,in=0] node[right,pickyGray,font=\scriptsize]{oder zurück ins File} (f.east);
\end{tikzpicture}
\caption{Der Mid-Range-Datenfluss: Werte fließen über W und die File-Register durch die ALU --- ein Eimer, viele Zellen.}
\end{figure}

Das erklärt eine Eigenheit vieler PIC-Befehle: Sie haben ein *Zielbit* `d`, das sagt,
*wohin* das Ergebnis geht --- zurück ins W (`,w`) oder in die File-Zelle (`,f`). Dieselbe
Addition kann also W füllen oder die Speicherzelle aktualisieren, je nach einem einzigen
Bit im Befehl.

## Der Befehlssatz: wenige, aber genug

Der Mid-Range-PIC kennt nur *35 Befehle* --- ein winziger Vorrat, mit dem sich dennoch
alles bauen lässt. Sie zerfallen in wenige Gruppen:

- **Bewegen:** `movlw k` (lade die Konstante *k* nach W), `movwf f` (schreibe W in
  File *f*), `movf f,d` (bewege File *f* nach W oder zurück).
- **Rechnen/Logik:** `addwf`, `subwf`, `andwf`, `iorwf`, `xorwf`, dazu `incf`, `decf`.
- **Bits:** `bsf f,b` (setze Bit *b* in *f*), `bcf f,b` (lösche es) --- die Grundlage
  jeder GPIO-Arbeit.
- **Verzweigen:** `btfss`/`btfsc` (teste ein Bit, überspringe den nächsten Befehl, wenn
  gesetzt/gelöscht), `goto`, `call`/`return`.

\begin{hinweis}[Verzweigen durch Überspringen]
Der Mid-Range-PIC hat kein ,,springe, wenn gleich`` wie größere CPUs. Stattdessen prüft
\texttt{btfss}/\texttt{btfsc} ein einzelnes Bit und \emph{überspringt den nächsten
Befehl}, je nachdem. Eine Verzweigung baut man darum aus ,,teste Bit, überspringe ein
\texttt{goto}``. Genau diese Winzigkeit des Befehlssatzes ist der Grund, warum ein
\texttt{if} in C auf dem PIC16 in mehrere Maschinenbefehle zerfällt --- und warum eine
Bitabfrage dort besonders billig ist: Sie \emph{ist} schon ein einzelner Maschinenbefehl.
\end{hinweis}

## Blink in Assembler

Nichts macht es greifbarer als das vertraute Blink --- diesmal ohne C, in reinem
Mid-Range-Assembler (gpasm/MPASM-Syntax, schematisch):

```asm
        #include <p16f877a.inc>

        ORG     0x0000          ; Reset-Vektor: hier startet der Chip
        goto    START

START:
        bcf     STATUS, RP1
        bsf     STATUS, RP0     ; Bank 1 wählen (TRIS liegt dort)
        bcf     TRISB, 0        ; RB0 als Ausgang (0 = Ausgang)
        bcf     STATUS, RP0     ; zurück zu Bank 0

SCHLEIFE:
        bsf     PORTB, 0        ; LED an  (Bit 0 setzen)
        call    WARTE
        bcf     PORTB, 0        ; LED aus (Bit 0 löschen)
        call    WARTE
        goto    SCHLEIFE        ; ewig wiederholen

WARTE:                          ; grobe Zählschleife als Verzögerung
        movlw   0xFF
        movwf   0x20            ; Zähler in eine freie RAM-Zelle
WARTE_L:
        decfsz  0x20, f         ; zähle runter, überspringe goto bei 0
        goto    WARTE_L
        return

        END
```

Lesen Sie es als das, was die CPU buchstäblich tut: ein Bit setzen (`bsf PORTB,0` --- die
LED an), eine Zählschleife als Verzögerung, ein Bit löschen, wieder warten, und per `goto`
von vorn. Das `bsf PORTB,0` ist exakt der *eine* Maschinenbefehl, von dem Kapitel 4
sprach --- hier sehen Sie ihn in freier Wildbahn. Das ganze Programm ist nichts als eine
Handvoll solcher Elementarschritte.

\begin{hinweis}[Bankumschaltung: die Plage des Mid-Range]
Fällt Ihnen das \texttt{bsf STATUS, RP0} auf? Der Mid-Range-PIC adressiert nur einen
kleinen File-Bereich direkt und teilt den Speicher in \emph{Bänke}, die man umschalten
muss --- \texttt{TRISB} liegt in einer anderen Bank als \texttt{PORTB}. Diese
Bankumschalterei ist eine ewige Fehlerquelle der Assembler-Programmierung und einer der
Gründe, warum man froh ist, dass der C-Compiler sie einem abnimmt. Wer einmal eine Stunde
einen Fehler gesucht hat, der nur eine vergessene Bankumschaltung war, schätzt C umso mehr.
\end{hinweis}

## Wann Assembler heute noch sinnvoll ist

Firmware schreibt man heute in C. Doch ein paar Nischen bleiben, in denen Assembler zählt:

- **Zeitkritische Kerne:** eine Verzögerung auf den Takt genau, eine Interrupt-Routine,
  die in wenigen Zyklen fertig sein muss --- dort zählt man Takte, und das geht nur in
  Assembler exakt.
- **Startcode:** die allerersten Befehle nach dem Reset, bevor die C-Laufzeitumgebung
  steht (Stapel einrichten, Variablen nullsetzen), sind oft Assembler.
- **Verstehen und Debuggen:** Wenn ein Compiler etwas Unerwartetes erzeugt, liest man
  das Assembler-Listing (Kapitel 64) --- und muss es verstehen können.

\begin{aufgabe}[Assembler lesen lernen]
Übersetzen Sie gedanklich diese drei C-Zeilen in Mid-Range-Assembler, nur mit den oben
gezeigten Befehlen: \texttt{PORTB = 0;} dann \texttt{if (PORTA \& 1) PORTB = 0xFF;}.
Wie viele Maschinenbefehle werden es ungefähr, und welcher Teil kostet die meisten ---
die Zuweisung oder die Abfrage? Was sagt Ihnen das über die wahren Kosten eines
scheinbar harmlosen \texttt{if}?
\end{aufgabe}

\begin{loesung}
\texttt{PORTB = 0;} ist \texttt{clrf PORTB} --- \emph{ein} Befehl. Die Abfrage
\texttt{if (PORTA \& 1) PORTB = 0xFF;} braucht mehr: das Bit testen und bei Bedarf
überspringen (\texttt{btfss PORTA, 0}), ein \texttt{goto} über den Rumpf hinweg, und der
Rumpf selbst (\texttt{movlw 0xFF} / \texttt{movwf PORTB}). Also grob:
\begin{verbatim}
        clrf    PORTB          ; PORTB = 0
        btfss   PORTA, 0       ; wenn Bit 0 gesetzt, überspringe das goto
        goto    WEITER         ; sonst Rumpf überspringen
        movlw   0xFF
        movwf   PORTB          ; PORTB = 0xFF
WEITER:
\end{verbatim}
Die \emph{Abfrage} kostet mehr Befehle als die Zuweisung --- obwohl sie im C-Quelltext
harmloser aussieht. Die Lehre: Kontrollfluss (Verzweigungen, Sprünge) ist auf kleinen
Maschinen nicht gratis; jedes \texttt{if} wird zu Test-plus-Sprung. Das heißt nicht, dass
man \texttt{if} meidet --- es heißt, dass man in heißen Schleifen weiß, wo die Takte
hingehen, und eine Abfrage dort bewusst setzt. Genau dieses Gefühl für die Kosten ist das
Geschenk, das ein Blick in den Assembler dem C-Programmierer macht.
\end{loesung}

Wir haben die nackte Maschine gesehen --- einen Eimer, ein paar Zellen, 35 Befehle. Die
nächste Frage drängt sich auf: Wie kommt der Compiler von unserem bequemen C zu genau
diesen Befehlen? Dem Weg von der C-Zeile zum Assembler, Schritt für Schritt und sehr
genau, ist das nächste Kapitel gewidmet.
