# 18 Speicher und Harvard: zwei getrennte Welten

\epigraph{„Auf dem PIC wohnen Code und Daten in verschiedenen Häusern --- und die Post wird nicht automatisch weitergeleitet.“}{--- Mammut}

Zum Abschluss des dritten Teils vertiefen wir eine Eigenheit, die uns schon mehrfach
begegnet ist und die das Denken über Speicher auf den kleinen PICs tief prägt: die
*Harvard-Architektur*, die Programm und Daten physisch trennt. Wer sie versteht,
begreift eine ganze Klasse sonst rätselhafter Fehlermeldungen --- und schreibt Code,
der die knappen Ressourcen klug nutzt.

## Zwei Speicher, zwei Busse

Erinnern wir uns an Kapitel 3: Die 8- und 16-Bit-PICs folgen der
*Harvard-Architektur*. Programmspeicher (Flash) und Datenspeicher (RAM) sind nicht
nur logisch, sondern *physisch* getrennt --- jeder mit eigenem Bus. Die CPU holt
Befehle über den einen und Daten über den anderen, sogar gleichzeitig. Das macht
den Chip schnell und vorhersagbar. Aber es hat eine Konsequenz: Ein Zeiger, der in
den RAM deutet, kann den Flash nicht lesen, und umgekehrt. Es sind zwei getrennte
Adresswelten, die sich zufällig in Zahlen ähneln.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily, node distance=10mm,
  mem/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt,
              fill=codeBg, minimum width=34mm, minimum height=16mm, align=center},
  cpu/.style={draw=pickyAccent, line width=1pt, rounded corners=3pt,
              fill=pickyAccent!14, minimum width=22mm, minimum height=16mm, align=center,
              font=\sffamily\bfseries},
  arr/.style={{Stealth[length=2.4mm]}-{Stealth[length=2.4mm]}, line width=0.9pt, draw=pickyGray}]
  \node[cpu] (cpu) {CPU};
  \node[mem, left=16mm of cpu]  (flash) {Flash\\{\scriptsize Programm + Konstanten}};
  \node[mem, right=16mm of cpu] (ram)   {RAM\\{\scriptsize Variablen}};
  \draw[arr] (flash) -- node[above,font=\scriptsize\itshape,text=pickyGray]{Befehls-Bus} (cpu);
  \draw[arr] (cpu)   -- node[above,font=\scriptsize\itshape,text=pickyGray]{Daten-Bus} (ram);
\end{tikzpicture}
\caption{Harvard: getrennte Busse für Programm und Daten. Zwei Welten, ein Prozessor.}
\end{figure}

## Die Harvard-Falle in der Praxis

Die Trennung schlägt am häufigsten bei konstanten Zeichenketten zu. Betrachten wir
ein scheinbar harmloses Stück Code, das einen Text über UART senden will:

```c
const char *gruss = "Hallo, Welt!";   /* Text liegt im FLASH */

void sende(const char *s)
{
    while (*s) {            /* solange nicht das Nullbyte erreicht ist */
        uart_byte(*s);     /* ein Zeichen senden */
        s++;               /* zum nächsten Zeichen weiterrücken */
    }
}
```

Beschreiben wir das im Detail. `const char *gruss = "Hallo, Welt!"` legt die
Zeichenkette als Konstante ab --- und auf einem 8-Bit-PIC landet sie im *Flash*, denn
sie ändert sich nie und RAM ist zu kostbar. Der Zeiger `gruss` hingegen ist eine
gewöhnliche Variable und deutet mit einer *Daten*-Adresse auf diesen Flash-Ort. In
`sende` dereferenziert `*s` diese Adresse --- aber über den *Daten*-Bus, der in den
RAM führt, nicht in den Flash. Auf einem klassischen 8-Bit-PIC liest man damit *nicht*
den Gruß, sondern irgendein zufälliges RAM-Byte. Das Programm übersetzt ohne Fehler,
gibt aber Müll aus.

\begin{hinweis}[Warum das auf dem PC nie passiert]
Ein PC (und der PIC32) folgt der \emph{von-Neumann}-Architektur: Code und Daten
teilen sich \emph{einen} Adressraum und \emph{einen} Bus. Dort zeigt ein Zeiger
überallhin, egal ob auf Code oder Daten --- die Falle existiert gar nicht. Deshalb
fühlt sich ein von PC-C herübergebrachtes Programm auf dem PIC32 „normal“ an und auf
dem PIC16 plötzlich tückisch. Es ist nicht die Sprache, die sich ändert, sondern die
Architektur darunter.
\end{hinweis}

## Wie Compiler die Kluft überbrücken

Die Compiler kennen das Problem und bieten Auswege --- nur eben unterschiedliche:

- **SDCC (pic14/pic16):** Konstanten im Flash markiert man mit Schlüsselwörtern wie
  `__code`; es gibt besondere Zugriffsfunktionen, um sie zu lesen. Oft genügt es
  auch, `const`-Daten so anzulegen, dass der Compiler den richtigen Zugriff selbst
  erzeugt.
- **XC8:** historisch mit `const` und besonderen Qualifizierern; neuere Versionen
  verbergen vieles und legen `const` sinnvoll ab.
- **XC16 (PIC24/dsPIC):** 16-Bit-PICs haben einen Mechanismus (*Program Space
  Visibility*), der einen Ausschnitt des Flash in den Datenraum einblendet, sodass
  normale Zeiger auf Konstanten funktionieren.
- **XC32 (PIC32):** von Neumann --- keine Sonderbehandlung nötig.

Für portablen Code ist das ein Ärgernis. Die saubere Lösung ist, solche Details in
die HAL zu sperren: eine Funktion `hal_print(const char *s)`, die intern für jede
Familie den richtigen Zugriff wählt, sodass der Anwendungscode nichts davon merkt.
Genau diese Kapselung ist der tiefere Grund, warum sich die Mühe einer HAL lohnt.

## RAM sparen: const gehört ins Flash

Die Trennung hat auch eine erfreuliche Seite. Große, unveränderliche Tabellen ---
etwa eine Kennlinie zum Umrechnen von ADC-Werten, oder die Bitmuster für eine
Sieben-Segment-Anzeige --- gehören ins Flash, nicht in den knappen RAM. Das Wörtchen
`const` ist dafür der Schlüssel:

```c
/* 10 Stützstellen einer Kennlinie — im Flash, kostet keinen RAM */
const uint16_t kennlinie[10] = {
    0, 112, 227, 345, 468, 597, 733, 878, 1004, 1023
};
```

Ohne `const` legte der Compiler diese 20 Byte in den RAM --- auf einem Chip mit 256
Byte RAM eine spürbare Verschwendung. Mit `const` wandern sie ins Flash, wo ohnehin
mehr Platz ist, und der RAM bleibt für das frei, was sich wirklich ändert. Auf den
8-Bit-PICs muss man dann allerdings den oben beschriebenen Flash-Lesezugriff
beachten --- ein Kompromiss, den die HAL einem abnimmt.

\begin{werkstatt}[Aufgabe: Eine Nachschlagetabelle anlegen]
Sie wollen rohe ADC-Werte (0…255) in Prozent (0…100) umrechnen, aber ohne Division
zur Laufzeit --- die ist auf kleinen PICs teuer. Entwerfen Sie:

\begin{enumerate}
  \item Eine Nachschlagetabelle, die zu jedem der 256 möglichen ADC-Werte den
        Prozentwert enthält. Wo soll sie liegen --- RAM oder Flash? Welcher Typ?
  \item Die Funktion \texttt{uint8\_t prozent(uint8\_t adc)}, die den Wert
        \emph{nachschlägt} statt zu rechnen.
  \item Wie viel RAM spart die richtige Platzierung, und warum ist die
        Tabellen-Variante auf einem 8-Bit-PIC oft schneller als \texttt{adc*100/255}?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Tabelle.} 256 Prozentwerte, jeder zwischen 0 und 100 --- das passt in je
ein \texttt{uint8\_t}. Als \texttt{const} gehört die Tabelle ins Flash, denn sie
ändert sich nie:

\begin{verbatim}
const uint8_t adc_prozent[256] = {
    0, 0, 1, 1, 2, ...  /* vorberechnet: round(i*100/255) */
};
\end{verbatim}

\textbf{2. Funktion.} Das Nachschlagen ist ein einziger Array-Zugriff:

\begin{verbatim}
uint8_t prozent(uint8_t adc)
{
    return adc_prozent[adc];   /* ein Flash-Lesezugriff, keine Division */
}
\end{verbatim}

Weil \texttt{adc} nur 0…255 sein kann und die Tabelle 256 Einträge hat, kann der
Index nie über den Rand laufen --- die Breite des Typs garantiert die Sicherheit
(Kapitel 11 \& 15). Auf einem 8-Bit-PIC spräche man den Flash-Zugriff je nach
Compiler über \texttt{const}/\texttt{\_\_code} an; die HAL kann das kapseln.

\textbf{3. Abwägung.} Die Tabelle kostet 256 Byte \emph{Flash} und \emph{null} Byte
RAM --- entscheidend auf einem Chip mit 256 Byte RAM. Der Ausdruck
\texttt{adc*100/255} bräuchte zur Laufzeit eine Multiplikation \emph{und} eine
Division; die 8-Bit-PICs haben keine Hardware-Division, der Compiler müsste sie in
eine lange Befehlsfolge auflösen. Der Tabellen-Zugriff ist dagegen in wenigen Takten
erledigt. Das ist ein klassischer \emph{Zeit-gegen-Platz-Tausch}: Wir opfern
Flash-Speicher, um Rechenzeit (und RAM) zu sparen --- in der Firmware oft genau die
richtige Richtung.
\end{loesung}

Damit endet der dritte Teil. Wir beherrschen nun die Sprache C für die Maschine ---
von den Typen über Bits, Kontrollfluss, Funktionen, Zeiger und `struct`s bis zu
`volatile`, dem Präprozessor und der Harvard-Trennung. Das Vokabular ist vollständig.
Im vierten Teil wenden wir es endlich auf die Peripherie an: Wir lernen, die
Sinnesorgane und Hände des Mikrocontrollers zu beherrschen --- angefangen bei den
digitalen Ein- und Ausgängen, dem GPIO.
