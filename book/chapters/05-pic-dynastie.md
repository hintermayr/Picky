# 5 Die PIC-Dynastie im Überblick

\epigraph{„Eine Familie erkennt man nicht an der Größe, sondern an der Ähnlichkeit.“}{--- Mammut}

Ein Name wie *PIC* klingt nach einem einzelnen Produkt, doch dahinter steht eine
ganze Dynastie, über mehr als drei Jahrzehnte gewachsen. Wer sie nicht kennt,
verliert sich im Datenblatt-Dschungel; wer ihre Ordnung versteht, findet sich auf
jedem neuen Chip binnen Minuten zurecht. Dieses Kapitel zeichnet die Landkarte.
Es ist das letzte des historischen Teils --- danach greifen wir zum Werkzeug.

## Woher der Name kommt

Die Abkürzung *PIC* stand ursprünglich für *Peripheral Interface Controller*, ein
Baustein, den die Firma General Instrument Ende der 1970er ersann, um einen großen
Prozessor von lästigen Ein-/Ausgabe-Aufgaben zu entlasten. Aus dieser bescheidenen
Rolle --- der kleine Helfer am Rand des großen Systems --- wurde über die Jahre
ein eigenständiger Star. Microchip Technology, 1989 aus der Halbleitersparte
hervorgegangen, machte den PIC zu einem der meistverkauften Mikrocontroller der
Welt. Milliarden Stück stecken heute in Autos, Haushaltsgeräten, Spielzeug,
Medizintechnik --- überall dort, wo etwas leise und zuverlässig *gesteuert* werden
muss.

Der Erfolg hatte einen Grund, der uns schon vertraut ist: Beständigkeit. Microchip
baute nicht alle paar Jahre eine völlig neue Architektur, sondern erweiterte die
bestehende behutsam. Wer einen PIC von 1995 beherrschte, erkannte den von 2015
wieder. Diese Treue zur eigenen Vergangenheit ist für uns ein Geschenk: Was Sie
in diesem Buch lernen, veraltet nicht über Nacht.

## Die vier großen Häuser

Stellen wir uns die Dynastie als vier Häuser vor, geordnet nach der *Wortbreite*
--- jener Zahl aus Kapitel 3, die angibt, wie viele Bit die CPU auf einen Streich
verarbeitet. Die Wortbreite ist der ehrlichste Ordnungsbegriff, denn sie bestimmt
zugleich den Compiler, die Leistungsklasse und das Gefühl beim Programmieren.

\begin{figure}[H]
\centering
\begin{tikzpicture}[
  font=\sffamily,
  house/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
                fill=codeBg, align=center, text width=27mm,
                minimum height=22mm, inner sep=4pt},
  big/.style={house, fill=pickyAccent!14},
  lbl/.style={font=\sffamily\footnotesize\itshape, text=pickyGray}]
  \node[house] (a) {\textbf{PIC10/12/16}\\[2pt]{\footnotesize 8 Bit}\\{\scriptsize SDCC · XC8}};
  \node[house, right=6mm of a] (b) {\textbf{PIC18}\\[2pt]{\footnotesize 8 Bit}\\{\scriptsize SDCC · XC8}};
  \node[house, right=6mm of b] (c) {\textbf{PIC24 / dsPIC}\\[2pt]{\footnotesize 16 Bit}\\{\scriptsize XC16}};
  \node[big, right=6mm of c] (d) {\textbf{PIC32}\\[2pt]{\footnotesize 32 Bit}\\{\scriptsize XC32}};
  \draw[-{Stealth[length=2.6mm]}, draw=pickyGray, line width=0.8pt]
    ([yshift=-3mm]a.south west) -- ([yshift=-3mm]d.south east)
    node[midway, below, lbl] {mehr Breite, mehr Speicher, mehr Tempo $\longrightarrow$};
\end{tikzpicture}
\caption{Die vier Häuser der PIC-Dynastie, geordnet nach Wortbreite.}
\end{figure}

### Das Haus der Kleinen: PIC10, PIC12, PIC16

Hier beginnt alles. Diese 8-Bit-Chips sind die direkten Nachfahren der ersten
PICs: eine schlanke, elegante Architektur mit einem einzigen Akkumulator (dem
*W*-Register), einem kleinen Befehlssatz und einem besonderen Speichermodell, das
wir in Kapitel 30 auseinandernehmen. Ein PIC10 kann mit sechs Beinchen auskommen
und kostet wenige Cent; der PIC16F877A aus unserem Prolog ist der komfortable
Patriarch dieses Hauses --- 40 Beine, mehrere Ports, UART, ADC. Wer das
eingebettete Programmieren von Grund auf begreifen will, lernt es hier, wo die
Maschine so klein ist, dass man jedes Byte noch mit dem Auge überblickt.

Zwei Dialekte des 8-Bit-Befehlssatzes spielen für uns eine Rolle: der klassische
*Mid-Range* (PIC16) und das modernere *Enhanced Mid-Range*. Beide bedient der
freie Compiler SDCC ebenso wie Microchips XC8.

### Das Haus des Komforts: PIC18

Der PIC18 ist, grob gesagt, der erwachsen gewordene 8-Bit-PIC. Noch immer acht Bit
breit, aber mit mehr Speicher, mehr Peripherie, einem erweiterten Befehlssatz und
Bequemlichkeiten, die das Leben leichter machen --- etwa einem echten
Hardware-Stapel und besseren Zeiger-Fähigkeiten, die C-Compiler dankbar nutzen. Wo
der PIC16 für die kleinste Steueraufgabe gedacht ist, zielt der PIC18 auf
anspruchsvollere 8-Bit-Projekte mit viel Ein-/Ausgabe. Auch ihn bedienen SDCC und
XC8.

### Das Haus der Rechner: PIC24 und dsPIC

Mit dem Sprung auf 16 Bit beginnt eine neue Welt. Die PIC24-Familie rechnet mit
doppelt so breiten Zahlen, hat deutlich mehr Speicher und eine modernere, an
C orientierte Architektur. Ihre berühmte Schwester, der *dsPIC*, trägt zusätzlich
einen *Digital Signal Controller* in sich --- Rechenwerke, die Multiplikation und
Akkumulation in einem Takt erledigen, wie man sie für Audioverarbeitung,
Motorregelung und digitale Filter braucht. Das „ds“ steht für *digital signal*.
Hier verlassen wir den freien SDCC: 16-Bit-PICs übersetzt Microchips XC16-Compiler
(auf GCC-Basis), den wir für das dsPIC-Beispiel dieses Projekts eingerichtet haben.

### Das Haus der Boliden: PIC32

Ganz rechts, am Ende der Landkarte, steht der PIC32 --- und er fällt aus der
Reihe, denn in seinem Inneren schlägt kein PIC-Herz mehr, sondern ein
*MIPS*-Kern, eine 32-Bit-Architektur aus einer ganz anderen Linie der
Computergeschichte. Das bedeutet: große Wortbreite, viel Speicher, hohe Takte,
und --- erinnern Sie sich an Kapitel 3 --- die *von-Neumann*-Bauweise statt
Harvard, mit all den Annehmlichkeiten, die daraus folgen. PIC32 ist die Familie
für Netzwerk, USB, Grafik und Rechenlast. Übersetzt wird sie mit XC32, ebenfalls
GCC-basiert; auch dafür haben wir in diesem Projekt ein verifiziertes Beispiel
gebaut.

\begin{hinweis}[Ein PIC, der kein PIC ist]
Der PIC32 trägt den Familiennamen aus Marketinggründen, ist im Kern aber eine
MIPS-CPU. Für uns heißt das: Die \emph{Idee} (Register, GPIO, Timer, Peripherie)
bleibt dieselbe, aber viele Details --- Befehlssatz, Speichermodell, einige
Registernamen --- folgen der MIPS-Welt. Genau deshalb trennt die Picky-HAL die
32-Bit-Familie sauber ab (\texttt{PICKY\_32BIT}), während sie 8- und 16-Bit enger
zusammenfasst.
\end{hinweis}

## Wie man einen konkreten Chip liest

Microchips Teilenummern wirken auf den ersten Blick wie Kauderwelsch ---
`PIC16F877A`, `dsPIC33FJ128MC802`, `PIC32MX795F512L`. Doch sie folgen einer
Logik, und wer sie entschlüsselt, liest aus dem Namen schon die halbe Geschichte.
Nehmen wir den dsPIC unseres Beispiels auseinander:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\ttfamily\small, node distance=0pt]
  \node (n) {dsPIC33FJ128MC802};
  \node[below=9mm of n.west, anchor=west, font=\sffamily\scriptsize, text=pickyGray, align=left]
    {\textbf{dsPIC33} Familie (16-Bit DSC)\quad
     \textbf{FJ} Varianten-Kennung\\
     \textbf{128} 128\,KB Flash\quad
     \textbf{MC} Motor-Control-Peripherie\quad
     \textbf{802} Gehäuse-/Pin-Variante};
  \draw[draw=pickyGray, line width=0.5pt] (n.south) ++(0,-1mm) -- ++(0,-3mm);
\end{tikzpicture}
\caption{Eine Teilenummer ist ein Steckbrief: Familie, Speicher, Peripherie, Gehäuse.}
\end{figure}

Die genauen Regeln unterscheiden sich zwischen den Familien, aber das Muster ist
stabil: Vorn die Familie, dann ein Flash-Hinweis (oft als Zahl in Kilobyte), dann
Buchstaben für besondere Peripherie, zuletzt eine Gehäuse- und Pin-Variante. Das
`F` steht fast immer für *Flash*-Programmspeicher. Mit ein wenig Übung sagt Ihnen
der Name eines PIC, in welcher Liga er spielt, bevor Sie das Datenblatt überhaupt
geöffnet haben.

\begin{werkstatt}[Drei Chips, ein Steckbrief]
Entschlüsseln Sie die drei Beispiel-Chips dieses Buches und tragen Sie ein, was
der Name verrät. Prüfen Sie Ihre Vermutung anschließend am Datenblatt --- das ist
die beste Übung, die es gibt:

\begin{center}
\begin{tabular}{@{}lll@{}}
\toprule
\textbf{Teilenummer} & \textbf{Familie / Breite} & \textbf{Hinweis im Namen} \\
\midrule
PIC16F877A          & 8-Bit Mid-Range  & \texttt{F} = Flash \\
dsPIC33FJ128MC802   & 16-Bit DSC       & \texttt{128} KB, \texttt{MC} = Motor \\
PIC32MX795F512L     & 32-Bit (MIPS)    & \texttt{512} KB, \texttt{L} = 100-Pin \\
\bottomrule
\end{tabular}
\end{center}

Diese drei begleiten uns durch das ganze Buch: der PIC16 als Lehrmeister der
Grundlagen, der dsPIC als Brücke zur 16-Bit-Welt, der PIC32 als Blick auf die
Oberklasse. An ihnen werden wir jede Idee dreimal sehen --- und dabei begreifen,
was gleich bleibt und was sich ändert.
\end{werkstatt}

## Eine Familie, ein Denken

Es ist verlockend, die vier Häuser als vier verschiedene Welten zu sehen, die man
einzeln lernen muss. Dieses Buch vertritt die gegenteilige Überzeugung: Es gibt
*ein* PIC-Denken, und die Familien sind seine Dialekte. In allen vieren gilt:

- Man spricht mit der Hardware über **Register**.
- Ein digitales Bein hat eine **Richtung**, einen **Ausgabewert** und einen
  **Istzustand** (TRIS / LAT / PORT).
- Zeit misst man mit **Timern**, die von einem **Takt** gespeist werden.
- Dieselben **Peripherie-Ideen** --- UART, SPI, I²C, ADC, PWM --- kehren überall
  wieder, nur mit anderen Registernamen und Breiten.

Genau deshalb ist dieses Buch so aufgebaut, wie es ist. Wir lernen die Ideen
einmal gründlich (Teile III und IV), schreiben sie in portablem C mit Hilfe der
HAL, und sehen dann in Teil V, wie sich dasselbe Denken in jeder Familie konkret
ausprägt. Wer die Dynastie als Einheit begreift, muss nicht viermal von vorn
anfangen --- er lernt einmal und übersetzt den Rest.

Damit endet der erste Teil. Wir haben die Sprache, die Maschine und die Familie
kennengelernt --- die *Herkunft*. Jetzt wird es Zeit, die Werkbank einzuräumen.
Im nächsten Kapitel treten die Werkzeuge auf: der Compiler, der Assembler, der
Linker und der Programmer --- die Kette, die aus Ihrem Text eine blinkende LED
macht. Legen wir die Datenblätter beiseite und nehmen die Hände in die Hand.
