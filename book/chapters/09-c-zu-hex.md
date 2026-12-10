# 9 Wie aus C eine .hex wird

\epigraph{„Wer das Abbild lesen kann, dem hält die Maschine keine Geheimnisse mehr vor.“}{--- Mammut}

Die LED blinkt --- aber wir wollen mehr als Funktion, wir wollen Verständnis. In
diesem Kapitel öffnen wir die `.hex`-Datei, die am Ende der Werkzeugkette steht, und
sehen nach, was wirklich im Flash des Chips landet. Es ist einer jener Momente, in
denen die Abstraktion durchsichtig wird und man dem Silizium beim Denken zusieht.

## Die .hex-Datei ist Text

Die erste Überraschung für viele: Eine `.hex`-Datei ist keine geheimnisvolle
Binärdatei, sondern schlichter, lesbarer Text im *Intel-HEX*-Format. Öffnet man sie
in einem Editor, sieht man Zeilen wie diese:

```text
:100000000A288A011F28831686018312850100308D
:0A0010008D000730831686018312FE
:00000001FF
```

Jede Zeile ist ein *Record* und folgt einem festen Bauplan. Nehmen wir die erste
auseinander:

- `:` --- jede Zeile beginnt damit.
- `10` --- die Anzahl der Datenbytes dieser Zeile, hexadezimal: 0x10 = 16 Bytes.
- `0000` --- die Zieladresse, an die diese Bytes gehören.
- `00` --- der Record-Typ: 00 heißt „Daten“.
- dann die eigentlichen Datenbytes --- hier die Maschinenbefehle.
- `8D` am Ende --- eine Prüfsumme über die ganze Zeile.

Die letzte Zeile `:00000001FF` ist der *End-of-File*-Record: null Datenbytes,
Typ 01, Ende. So weiß der Programmer, dass das Abbild vollständig ist.

\begin{hinweis}[Adresse plus Inhalt --- mehr ist es nicht]
Der ganze Zweck des HEX-Formats lässt sich in einem Satz sagen: Es ordnet jedem
Byte eine Adresse zu. „Schreibe dieses Byte an jene Flash-Adresse.“ Ein Programmer
tut nichts anderes, als diese Zuordnung Zeile für Zeile auszuführen. Die Prüfsumme
sorgt dafür, dass unterwegs nichts verrutscht.
\end{hinweis}

## Das Speicherbild eines PIC

Wohin genau die Bytes gehen, bestimmt der *Speicherplan* des Chips --- und den
kennt der Linker aus dem Linkerskript. Ein kleiner PIC hat nicht einfach „Speicher“,
sondern mehrere klar getrennte Bereiche, jeder mit fester Adresse und fester
Aufgabe.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=0pt]
  \def\w{42mm}
  \node[draw=pickyAccent, fill=pickyAccent!14, line width=0.7pt,
        minimum width=\w, minimum height=8mm, align=center] (v)
        {\textbf{Reset-Vektor} \; (Adr.\ 0x0000)};
  \node[draw=pickyAccent, fill=codeBg, line width=0.7pt,
        minimum width=\w, minimum height=8mm, align=center, below=0pt of v] (iv)
        {Interrupt-Vektor \; (0x0004)};
  \node[draw=pickyAccent, fill=codeBg, line width=0.7pt,
        minimum width=\w, minimum height=20mm, align=center, below=0pt of iv] (prog)
        {Programmcode\\{\scriptsize (Ihre Funktionen)}};
  \node[draw=pickyAccent, fill=codeBg, line width=0.7pt,
        minimum width=\w, minimum height=9mm, align=center, below=0pt of prog] (cfg)
        {Config-Bits \& Konstanten};
  \node[right=4mm of v, font=\scriptsize\itshape, text=pickyGray]
        {$\leftarrow$ hier startet die CPU nach Reset};
\end{tikzpicture}
\caption{Grobes Flash-Speicherbild eines 8-Bit-PIC. Ganz oben beginnt die Reise.}
\end{figure}

**Der Reset-Vektor** liegt an Adresse 0x0000. Nach jedem Reset --- beim Einschalten,
nach dem Watchdog, nach einem Druck auf die Reset-Taste --- beginnt die CPU hier,
bei der allerersten Instruktion. Darum steht dort meist ein Sprung in Ihren
Startcode. Der Reset-Vektor ist der Anfang aller Dinge; ohne ihn wüsste der Chip
nicht, wo er zu lesen beginnen soll.

**Der Interrupt-Vektor** (bei den 8-Bit-PICs an 0x0004) ist die Adresse, zu der die
CPU springt, wenn ein Ereignis sie unterbricht --- davon handelt ein eigenes
Kapitel. **Der Programmcode** folgt darunter: Ihre Funktionen, vom Linker fein
säuberlich hintereinander gelegt. Und die **Config-Bits** schließlich sind ein
besonderer Speicherort, an dem grundlegende Weichen stehen: Taktquelle, Watchdog,
Schutzmechanismen. Von ihnen hängt ab, ob der Chip überhaupt so läuft, wie Sie es
erwarten.

\begin{hinweis}[Config-Bits: die Weichen vor dem ersten Befehl]
Die Config-Bits werden mit dem Programm zusammen gebrannt, aber sie sind kein
„Code“ im üblichen Sinn --- sie stellen die Maschine ein, \emph{bevor} die erste
Instruktion läuft. Ein falsch gesetztes Config-Bit (etwa eine falsche Taktquelle)
lässt selbst ein fehlerfreies Programm tot erscheinen. Picky verwaltet diese Bits
im Konfigurator; Anhang B listet die wichtigsten.
\end{hinweis}

## Vom C-Ausdruck zur Instruktion

Verfolgen wir ein einzelnes Stück C bis in die `.hex`. Nehmen wir die Herzzeile
unseres Blink-Programms, das Umkehren des Ausgangs:

```c
LATB ^= (1 << 0);   /* Bit 0 von LATB kippen */
```

Der Compiler erkennt: Hier wird ein einzelnes Bit in einem Register invertiert.
Für diese häufige Aufgabe hat der PIC einen maßgeschneiderten Befehl, und ein guter
Compiler nutzt ihn:

```text
BTG  LATB, 0        ; Bit-Toggle: kippe Bit 0 von LATB  (ein Befehl, ein Takt)
```

Dieser eine Assemblerbefehl wird vom Assembler zu einem Bitmuster --- einer Zahl ---,
und genau diese Zahl taucht als ein paar Hex-Ziffern in einer Daten-Zeile der
`.hex` auf. Eine Zeile C, ein Assemblerbefehl, ein paar Hex-Ziffern, ein Takt
Silizium. So eng, wie Kapitel 4 es versprochen hat, liegt in C die Absicht an der
Ausführung.

\begin{werkstatt}[Das Abbild selbst lesen]
Bauen Sie Ihr Blink-Projekt und öffnen Sie die erzeugte \texttt{.hex} in einem
Texteditor. Suchen Sie:

\begin{enumerate}
  \item Die \textbf{erste Datenzeile} --- welche Zieladresse steht dort? (Oft 0x0000:
        der Reset-Vektor.)
  \item Den \textbf{End-of-File}-Record \texttt{:00000001FF} am Schluss.
  \item Zählen Sie die Datenzeilen. Ein winziges Blink-Programm belegt nur wenige ---
        sehen Sie, wie sparsam es ist?
\end{enumerate}

Wer mag, erzeugt zusätzlich ein \emph{Listing} oder \emph{Disassembly} (die
Toolchains bieten das) und sieht nebeneinander: C-Zeile, Assemblerbefehl,
Hex-Code. Genau diese Gegenüberstellung haben wir benutzt, um die 16- und
32-Bit-Beispiele dieses Projekts zu verifizieren.
\end{werkstatt}

Damit ist das Geheimnis der `.hex` gelüftet. Sie ist kein Zauber, sondern eine
ordentliche Liste von Adressen und Bytes, erzeugt von einem Linker, der den
Speicherplan des Chips kennt. Wir haben nun die ganze Kette durchschritten --- vom
C-Text über Compiler, Assembler und Linker bis zum Abbild und zum Reset-Vektor, an
dem die CPU erwacht. Es fehlt noch ein letztes Werkzeug des zweiten Teils: die
Fähigkeit, einem laufenden Programm bei der Arbeit zuzusehen und es anzuhalten, wenn
es strauchelt. Im nächsten Kapitel treten Simulator und Debugger auf.
