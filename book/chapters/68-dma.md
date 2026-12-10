# 68 DMA: Daten bewegen, ohne die CPU zu bemühen

\epigraph{„Der beste Arbeiter ist der, der die Arbeit erledigt, während du an etwas anderes denkst.“}{--- Mammut}

Jede Übertragung, die wir bisher sahen, ging durch die CPU: Sie las ein Byte aus einem
Register und schrieb es in den Speicher, Byte für Byte. Bei einem schnellen Datenstrom ---
Audio (Kapitel 61), ein ADC bei hoher Rate, ein voller UART-Puffer --- erstickt die CPU an
dieser Fleißarbeit. Die Lösung heißt *DMA*, *Direct Memory Access*: ein eigenes Werk im
Chip, das Daten *selbsttätig* zwischen Speicher und Peripherie schaufelt, während die CPU
etwas Sinnvolleres tut. Viele größere PICs (PIC24/dsPIC, PIC32) haben DMA-Kanäle; dieses
Kapitel erklärt, wie sie das Gerät schneller und sparsamer machen.

## Das Problem: die CPU als Lastträger

Stellen Sie sich einen ADC vor, der 10\,000-mal pro Sekunde einen Wert liefert. Ohne DMA
muss die CPU 10\,000-mal pro Sekunde aufwachen (per Interrupt), das Ergebnisregister lesen,
in ein Array schreiben und den Index weiterzählen. Jeder dieser Vorgänge kostet Takte und,
schlimmer, *Kontextwechsel* --- das Retten und Wiederherstellen von Registern bei jedem
Interrupt. Bei hohen Raten frisst allein diese Buchhaltung den Großteil der Rechenzeit.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=22mm, minimum height=9mm, align=center},
  cpu/.style={draw=pickyAccentD, line width=1pt, rounded corners=2pt, fill=pickyAccent!14,
            minimum width=22mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  % ohne DMA
  \node[b] (p1) {ADC};
  \node[cpu, right=16mm of p1] (c1) {CPU};
  \node[b, right=16mm of c1] (m1) {RAM};
  \draw[arr] (p1)--(c1); \draw[arr] (c1)--(m1);
  \node[pickyGray, font=\scriptsize, below=1mm of c1] {jedes Byte durch die CPU};
  % mit DMA
  \node[b, below=16mm of p1] (p2) {ADC};
  \node[b, right=16mm of p2] (d2) {DMA};
  \node[b, right=16mm of d2] (m2) {RAM};
  \node[cpu, above=7mm of d2] (c2) {CPU \scriptsize(frei)};
  \draw[arr] (p2)--(d2); \draw[arr] (d2)--(m2);
  \draw[arr, pickyGray, dashed] (c2) -- node[right,pickyGray,font=\scriptsize]{nur einrichten} (d2);
  \node[pickyGray, font=\scriptsize, below=1mm of d2] {DMA bewegt, CPU rechnet};
\end{tikzpicture}
\caption{Ohne DMA (oben) fließt jedes Byte durch die CPU. Mit DMA (unten) richtet die CPU den Transfer einmal ein und ist dann frei.}
\end{figure}

## Die Idee: ein Kopierwerk mit Adresszählern

Ein DMA-Kanal ist im Kern ein kleines Kopierwerk mit drei Angaben: *woher* (Quelladresse),
*wohin* (Zieladresse) und *wie viel* (Anzahl). Dazu kommt ein *Auslöser* (*trigger*): das
Ereignis, bei dem der DMA *ein* Element bewegt --- etwa ,,ADC-Wandlung fertig`` oder
,,UART-Senderegister frei``. Einmal eingerichtet, läuft der Kanal selbsttätig:

1. Der Auslöser feuert (der ADC ist fertig).
2. Der DMA liest ein Element von der Quelle, schreibt es ans Ziel.
3. Er rückt (je nach Einstellung) die Zieladresse weiter und zählt die Anzahl herunter.
4. Ist die Anzahl null, meldet er ,,Block fertig`` per Interrupt --- *ein* Interrupt für den
   ganzen Block, nicht einer pro Element.

So wird aus 10\,000 CPU-Interrupts pro Sekunde *einer* pro vollem Puffer. Die CPU richtet
den Transfer einmal ein und wird erst wieder gestört, wenn ein ganzer Block da ist.

\begin{hinweis}[Quelle und Ziel: fest oder wandernd]
Ein feines, wichtiges Detail: Bei jedem Element kann der DMA die Adresse \emph{weiterrücken}
oder \emph{festhalten}. Beim Lesen aus einem ADC-Ergebnisregister bleibt die \emph{Quelle}
fest (immer dasselbe Register), das \emph{Ziel} wandert (fülle das Array). Beim Senden aus
einem Puffer über UART ist es umgekehrt: Quelle wandert, Ziel (das UART-Register) ist fest.
Diese ,,fest/wandernd``-Einstellung je Seite ist das Herz der DMA-Konfiguration --- verwechselt
man sie, überschreibt der DMA immer dieselbe Zelle oder liest Müll.
\end{hinweis}

## Doppelpufferung: der Strom reißt nie

Für kontinuierliche Ströme (Audio, Dauer-Messung) kombiniert man DMA mit *zwei* Puffern ---
dem *Ping-Pong*-Muster aus Kapitel 61: Der DMA füllt (oder leert) Puffer A, meldet ,,fertig``
und schaltet selbsttätig auf Puffer B um. Während der DMA nun B bearbeitet, hat die CPU in
Ruhe Zeit, A auszuwerten (oder neu zu füllen). Beim nächsten ,,fertig`` tauschen die Rollen.
So entsteht ein lückenloser Strom, bei dem die CPU stets *einen Puffer Vorsprung* hat --- sie
arbeitet nie an denselben Daten wie der DMA, also braucht es keine Sperren.

\begin{hinweis}[Die Falle: der Cache und die veralteten Daten]
Auf den großen PIC32 mit \emph{Cache} lauert eine Tücke: Der DMA schreibt direkt ins RAM,
aber die CPU sieht womöglich noch eine \emph{alte Kopie} im Cache --- oder umgekehrt. Nach
einem DMA-Empfang muss man den Cache-Bereich für ungültig erklären (\emph{invalidate}), vor
einem DMA-Versand ihn zurückschreiben (\emph{flush}). Vergisst man das, liest die CPU
veraltete Daten, und der Fehler ist teuflisch sporadisch. Die kleinen PICs ohne Cache kennen
dieses Problem nicht; wer auf die Großen umzieht (Kapitel 49), muss es bedenken.
\end{hinweis}

## Wann DMA sich lohnt --- und wann nicht

DMA ist kein Selbstzweck. Es kostet Einrichtung und Verständnis. Die Faustregel:

- **Lohnt sich** bei *schnellen, regelmäßigen* Datenströmen: Audio, Hochraten-ADC,
  große SPI-Transfers (ein Display-Vollbild), Dauer-UART.
- **Lohnt sich nicht** bei *seltenen, kleinen* Übertragungen: ein Byte hin und wieder, ein
  Register alle paar Sekunden. Hier ist der Einrichtungsaufwand größer als der Gewinn, und
  ein schlichter Interrupt oder gar Polling ist klarer.

\begin{aufgabe}[Die CPU-Last abschätzen]
Ein ADC liefert 44\,100 Werte/s. Ohne DMA kostet jeder Wert einen Interrupt von geschätzt
40 CPU-Takten (Kontextwechsel + Lesen + Speichern). Der Kern läuft mit 40\,MHz. Welchen
Anteil seiner Rechenzeit frisst allein das Einsammeln ohne DMA? Mit DMA und einem Puffer von
441 Werten fällt nur noch ein Interrupt je Puffer an (gleiche 40 Takte) --- wie viel bleibt
dann übrig? Was sagt das über den Nutzen von DMA bei Audio?
\end{aufgabe}

\begin{loesung}
\textbf{Ohne DMA:} $44\,100 \times 40 = 1\,764\,000$ Takte/s nur fürs Einsammeln. Bei
40\,MHz sind das $1\,764\,000 / 40\,000\,000 \approx 4{,}4\,\%$ der Rechenzeit --- allein für
Buchhaltung, bevor \emph{ein} Wert verarbeitet wurde. Klingt wenig, ist aber viel, wenn
noch Filter, UART und Bedienung dazukommen, und es wächst linear mit der Rate.
\textbf{Mit DMA:} Ein Interrupt je 441-Werte-Puffer, also $44\,100/441 = 100$ Interrupts/s
$\times 40 = 4000$ Takte/s $= 0{,}01\,\%$. Die CPU-Last fürs Einsammeln sinkt um den Faktor
441 --- praktisch auf null. Das sagt über Audio: \emph{ohne} DMA verliert man einen spürbaren
Teil des Kerns nur ans Abholen, und bei höheren Raten (mehrere Kanäle, 96\,kHz) wird es
untragbar. DMA ist bei kontinuierlichen Strömen darum nicht Luxus, sondern Voraussetzung ---
es verwandelt eine permanente Last in ein gelegentliches Antippen.
\end{loesung}

Der DMA nimmt der CPU das stumpfe Bewegen von Daten ab. Doch all diese Werke --- CPU, DMA,
Peripherie --- laufen nur, wenn sie den richtigen Takt bekommen. Woher der kommt, wie man ihn
vervielfacht und verteilt, und warum ein falsch eingestellter Taktbaum das häufigste
Inbetriebnahme-Rätsel ist, klärt das nächste Kapitel.
