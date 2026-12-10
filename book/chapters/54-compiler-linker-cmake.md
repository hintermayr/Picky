# 54 Die Werkzeugkette im Detail: Compiler, Linker, CMake

\epigraph{„Wer nur den Knopf kennt, ist dem Werkzeug ausgeliefert. Wer die Kette kennt, beherrscht es.“}{--- Mammut}

In Kapitel 6 haben wir die Werkzeugkette im Überblick kennengelernt und in Kapitel 9
zugesehen, wie aus C eine `.hex` wird. Picky drückt diese Kette auf einen Knopf
zusammen --- komfortabel, aber auch ein wenig undurchsichtig. In diesem Kapitel öffnen
wir die Kette Glied für Glied: Was tut der Compiler in seinen Phasen? Was genau fügt
der Linker zusammen? Und wie organisiert man größere Projekte mit einem Build-System
wie *CMake*? Wer das versteht, liest Fehlermeldungen nicht mehr als Orakel, sondern als
Wegweiser.

## Vom Quelltext zur Maschine: die vier Phasen

Was man lässig „den Compiler“ nennt, ist in Wahrheit eine Staffel von vier Läufern, die
den Quelltext von Hand zu Hand reichen. Jeder tut genau eine Sache und übergibt das
Ergebnis an den nächsten.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  ph/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt,
             fill=codeBg, minimum width=26mm, minimum height=10mm, align=center},
  art/.style={pickyGray, font=\sffamily\scriptsize, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[ph] (pp)  {Präprozessor};
  \node[ph, right=14mm of pp]  (cc)  {Compiler};
  \node[ph, right=14mm of cc]  (as)  {Assembler};
  \node[ph, right=14mm of as]  (ld)  {Linker};
  \draw[arr] (pp) -- node[above,art]{\texttt{.i}} (cc);
  \draw[arr] (cc) -- node[above,art]{\texttt{.s}} (as);
  \draw[arr] (as) -- node[above,art]{\texttt{.o}} (ld);
  \node[art, left=2mm of pp]  {\texttt{.c}};
  \node[art, right=2mm of ld] {\texttt{.hex}};
  \node[below=1mm of pp, art] {Text\\einsetzen};
  \node[below=1mm of cc, art] {C $\to$\\Assembler};
  \node[below=1mm of as, art] {Assembler $\to$\\Objektcode};
  \node[below=1mm of ld, art] {Teile\\zusammenfügen};
\end{tikzpicture}
\caption{Die vier Phasen: Präprozessor, Compiler, Assembler, Linker --- jede mit ihrem Zwischenprodukt.}
\end{figure}

**1. Der Präprozessor** ist ein reiner Textbearbeiter (Kapitel 17). Er setzt
`#include`-Dateien ein, ersetzt `#define`-Makros und streicht die Zweige von
`#if`/`#endif`, die nicht gelten --- genau hier wirkt Pickys `-DPICKY_FAMILY_*`. Heraus
kommt eine einzige, aufgeblähte Übersetzungseinheit (`.i`), in der kein `#` mehr steht.

**2. Der eigentliche Compiler** übersetzt diese C-Einheit in Assembler (`.s`) für die
Zielarchitektur. Hier geschieht die Kunst: Variablen werden Registern und
Speicherplätzen zugeordnet, Schleifen in Sprünge aufgelöst, Ausdrücke optimiert. Das
Ergebnis ist menschenlesbarer Assembler --- die Instruktionen, die Kapitel 9 zeigt.

**3. Der Assembler** macht aus dem Assembler-Text echten *Objektcode* (`.o`): die
binären Opcodes der Maschine, aber noch mit „Leerstellen“ für Adressen, die erst der
Linker kennt.

**4. Der Linker** fügt alle `.o`-Dateien plus Bibliotheken zusammen, füllt die
Leerstellen mit echten Adressen und schreibt das Ergebnis in das `.hex`-Format, das der
Programmer auf den Chip brennt.

\begin{hinweis}[Jede Phase einzeln sehen]
Sie können jede Phase anhalten und das Zwischenprodukt betrachten --- unschätzbar beim
Fehlersuchen. Mit XC8 etwa (sinngemäß auch bei SDCC/GCC):
\begin{verbatim}
xc8-cc -E  main.c     # nur Präprozessor  -> zeigt .i (eingesetzter Text)
xc8-cc -S  main.c     # bis Compiler      -> zeigt .s (Assembler)
xc8-cc -c  main.c     # bis Assembler     -> erzeugt .o (Objektcode)
\end{verbatim}
Wer einmal gesehen hat, was \texttt{-E} aus seinen Makros macht, versteht einen ganzen
Typ von Fehlern danach sofort.
\end{hinweis}

## Übersetzungseinheiten und das Trennungsprinzip

Ein wichtiger Begriff: die *Übersetzungseinheit*. Jede `.c`-Datei wird für sich allein
übersetzt --- der Compiler sieht beim Bearbeiten von `uart.c` nichts von `main.c`. Was er
über fremde Funktionen wissen muss, erfährt er allein aus den *Deklarationen* in den
Kopfdateien (`.h`). Daraus folgt die goldene Regel der C-Projektstruktur:

- Die **Kopfdatei** (`uart.h`) sagt, *was* es gibt: Funktions-Deklarationen, Typen,
  Makros --- das Versprechen an die Außenwelt.
- Die **Quelldatei** (`uart.c`) sagt, *wie* es gemacht wird: die Definitionen --- für
  niemanden sonst sichtbar.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  c/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=20mm, minimum height=8mm, align=center},
  o/.style={draw=pickyGray, line width=0.8pt, rounded corners=2pt, fill=white,
            minimum width=16mm, minimum height=8mm, align=center},
  bin/.style={draw=pickyAccentD, line width=1pt, rounded corners=2pt, fill=pickyAccent!14,
            minimum width=20mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[c] (m) {\texttt{main.c}};
  \node[c, below=of m] (u) {\texttt{uart.c}};
  \node[c, below=of u] (a) {\texttt{hal\_*.c}};
  \node[o, right=14mm of m] (mo) {\texttt{main.o}};
  \node[o, right=14mm of u] (uo) {\texttt{uart.o}};
  \node[o, right=14mm of a] (ao) {\texttt{hal.o}};
  \node[bin, right=16mm of uo] (hex) {\texttt{firmware}\\\texttt{.hex}};
  \draw[arr] (m) -- node[above,pickyGray,font=\scriptsize]{cc} (mo);
  \draw[arr] (u) -- (uo);
  \draw[arr] (a) -- (ao);
  \draw[arr] (mo) -- (hex);
  \draw[arr] (uo) -- node[above,pickyGray,font=\scriptsize]{ld} (hex);
  \draw[arr] (ao) -- (hex);
\end{tikzpicture}
\caption{Getrennt übersetzen, gemeinsam linken: Jede \texttt{.c} wird eigenständig zu \texttt{.o}, der Linker fügt alles zusammen.}
\end{figure}

Dieses Trennungsprinzip hat einen handfesten Vorteil: Ändert man nur `uart.c`, muss auch
nur `uart.c` neu übersetzt werden; die übrigen `.o` bleiben gültig. Genau diese Ersparnis
automatisiert ein Build-System --- dazu gleich.

## Was der Linker wirklich tut

Der Linker ist der am meisten unterschätzte Teil der Kette. Drei Aufgaben erfüllt er:

1. **Symbole auflösen.** Ruft `main.o` die Funktion `hal_uart_init` auf, steht dort nur
   ein Platzhalter. Der Linker sucht die Definition in `hal.o`, trägt die echte Adresse
   ein und verknüpft so Aufruf und Ziel. Fehlt die Definition, kommt der berüchtigte
   Fehler *undefined reference* --- das Versprechen aus der `.h` wurde nie eingelöst.
2. **Abschnitte platzieren.** Jedes `.o` bringt *Sektionen* mit: `.text` (Code), `.data`
   (vorbelegte Variablen), `.bss` (mit Null startende Variablen), `.rodata`
   (Konstanten). Der Linker legt fest, an welche *physische Adresse* im Flash bzw. RAM
   jede Sektion kommt.
3. **Dem Speicherplan folgen.** *Wohin* was darf, steht im *Linkerskript* --- einer Datei,
   die den Speicher des Chips beschreibt: hier das Flash, dort das RAM, dort der
   Reset-Vektor.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  % Flash
  \node[draw=pickyAccentD, minimum width=34mm, minimum height=7mm, fill=pickyAccent!18, align=center] (rv) at (0,3.5) {Reset-Vektor \scriptsize(0x0000)};
  \node[draw=pickyAccent, minimum width=34mm, minimum height=16mm, fill=codeBg, align=center] (txt) at (0,1.9) {\texttt{.text}\\\scriptsize Programmcode};
  \node[draw=pickyAccent, minimum width=34mm, minimum height=8mm, fill=codeBg, align=center] (ro) at (0,0.3) {\texttt{.rodata}\\\scriptsize Konstanten};
  \node[pickyGray, font=\scriptsize, below=1mm of ro] {FLASH (nichtflüchtig)};
  % RAM
  \node[draw=pickyGray, minimum width=34mm, minimum height=9mm, fill=white, align=center] (data) at (5,2.8) {\texttt{.data}\\\scriptsize vorbelegte Var.};
  \node[draw=pickyGray, minimum width=34mm, minimum height=9mm, fill=white, align=center] (bss) at (5,1.7) {\texttt{.bss}\\\scriptsize Null-Variablen};
  \node[draw=pickyGray, minimum width=34mm, minimum height=9mm, fill=white, align=center] (stk) at (5,0.5) {Stack \scriptsize(wächst abwärts)};
  \node[pickyGray, font=\scriptsize, below=1mm of stk] {RAM (flüchtig)};
\end{tikzpicture}
\caption{Der Speicherplan: Code und Konstanten im Flash, Variablen und Stack im RAM --- der Linker ordnet alles seinem Platz zu.}
\end{figure}

\begin{hinweis}[Die beiden klassischen Linker-Stolpersteine]
Zwei Fehler begegnen jedem PIC-Entwickler. \textbf{XC16} wendet das Geräte-Linkerskript
(\texttt{.gld}) nicht immer von selbst an --- fehlt es, bleiben \texttt{\_TRISB} und
Verwandte unaufgelöst; Picky übergibt es mit \texttt{-T} (Kapitel 7). \textbf{XC32}
verlangt ein Device Family Pack via \texttt{-mdfp=}, sonst kennt der Linker den Chip
nicht. Beide Male ist die Ursache dieselbe: Der Linker weiß nicht, \emph{wie der Chip
aussieht}, solange ihm das Skript fehlt.
\end{hinweis}

## Der Aufruf von Hand --- und warum man ihn automatisiert

Baut man ein kleines Projekt von Hand, sieht der Aufruf etwa so aus (hier schematisch
mit einem GCC-artigen Compiler):

```sh
# 1) jede Quelle einzeln zu Objektcode
cc -c -Os -Wall -I include  src/main.c     -o build/main.o
cc -c -Os -Wall -I include  src/uart.c     -o build/uart.o
cc -c -Os -Wall -I include  src/hal_core.c -o build/hal_core.o

# 2) alles zusammenlinken, Speicherplan anwenden
cc -T device.ld  build/main.o build/uart.o build/hal_core.o  -o build/firmware.elf

# 3) ins Brennformat wandeln
objcopy -O ihex build/firmware.elf build/firmware.hex
```

Das ist bei drei Dateien machbar und bei dreißig die Hölle: Man vergisst eine Datei,
übersetzt unnötig alles neu, verheddert sich in den Schaltern. Genau dafür gibt es
*Build-Systeme* --- Programme, die wissen, *was* neu gebaut werden muss, und die Aufrufe
selbst erzeugen. Picky übernimmt diese Rolle über VS-Code-*Tasks*: Es setzt die
Schalter für das gewählte Ziel und ruft die Kette auf. Für größere oder
plattformübergreifende Projekte greift man zu einem ausgewachsenen Build-System --- am
weitesten verbreitet ist heute *CMake*.

## CMake: ein Build-System für größere Projekte

CMake beschreibt *nicht* die Aufrufe selbst, sondern das Projekt auf höherer Ebene:
welche Quellen es gibt, welche Abhängigkeiten, welche Schalter. Daraus *erzeugt* CMake
dann die konkreten Build-Dateien (etwa für `make` oder `ninja`). Man beschreibt einmal
das *Was*, CMake kümmert sich um das *Wie*.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  box/.style={draw=pickyAccent, line width=0.8pt, rounded corners=3pt, fill=codeBg,
              minimum width=30mm, minimum height=9mm, align=center},
  gen/.style={draw=pickyAccentD, line width=1pt, rounded corners=3pt, fill=pickyAccent!14,
              minimum width=30mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[box] (cml) {\texttt{CMakeLists.txt}\\\scriptsize Beschreibung};
  \node[gen, right=16mm of cml] (ninja) {\texttt{ninja}/\texttt{make}\\\scriptsize erzeugte Regeln};
  \node[box, right=16mm of ninja] (out) {\texttt{.hex}\\\scriptsize Firmware};
  \draw[arr] (cml) -- node[above,pickyGray,font=\scriptsize]{cmake} (ninja);
  \draw[arr] (ninja) -- node[above,pickyGray,font=\scriptsize]{build} (out);
\end{tikzpicture}
\caption{CMake erzeugt aus einer Beschreibung die konkreten Build-Regeln --- man pflegt das Projekt, nicht die Aufrufe.}
\end{figure}

Eine kleine `CMakeLists.txt` für ein Embedded-C-Projekt sieht im Kern so aus:

```cmake
cmake_minimum_required(VERSION 3.20)

# Wir bauen nicht für den PC -> Cross-Compile. Die Toolchain-Datei
# benennt den Ziel-Compiler (z.B. xc16-gcc) und das Ziel-System.
project(meine_firmware C ASM)

# Alle Quellen des Projekts
add_executable(firmware
    src/main.c
    src/uart.c
    src/hal_core.c
)

# Wo liegen die Kopfdateien?
target_include_directories(firmware PRIVATE include lib/picky-hal/include)

# Gemeinsame Schalter: optimieren, warnen, Familie wählen
target_compile_options(firmware PRIVATE -Os -Wall -Wextra -DPICKY_FAMILY_PIC24)

# Speicherplan dem Linker übergeben
target_link_options(firmware PRIVATE -T ${CMAKE_SOURCE_DIR}/device.gld)

# Nach dem Linken aus der .elf eine .hex machen
add_custom_command(TARGET firmware POST_BUILD
    COMMAND ${CMAKE_OBJCOPY} -O ihex $<TARGET_FILE:firmware> firmware.hex
    COMMENT "Erzeuge firmware.hex")
```

Lesen Sie es von oben: Erst der Projektname und die Sprachen, dann die Quellen, dann
Suchpfade und Schalter (man erkennt das vertraute `-DPICKY_FAMILY_*` aus Kapitel 34
wieder!), schließlich das Linkerskript und der Schritt zur `.hex`. Gebaut wird dann
immer gleich, egal auf welchem Betriebssystem:

```sh
cmake -S . -B build -G Ninja \
      -DCMAKE_TOOLCHAIN_FILE=cmake/pic24-toolchain.cmake
cmake --build build
```

\begin{hinweis}[Cross-Compile: die Toolchain-Datei]
Der Knackpunkt beim Embedded-CMake ist die \emph{Toolchain-Datei}. Normalerweise baut
CMake für den Rechner, auf dem es läuft --- wir aber bauen für einen PIC. Die
Toolchain-Datei stellt das um: Sie setzt \texttt{CMAKE\_SYSTEM\_NAME} auf
\texttt{Generic}, benennt den Ziel-Compiler (\texttt{CMAKE\_C\_COMPILER}) und sagt
CMake, \emph{nicht} zu versuchen, ein lauffähiges PC-Programm zu erzeugen (sonst
scheitert der Compiler-Test, weil ein PIC-Binärprogramm auf dem PC nicht startet). Das
ist die eine Hürde, an der fast jeder beim ersten Mal hängenbleibt --- und die
Picky-Tasks einem gerade abnehmen.
\end{hinweis}

\begin{hinweis}[Picky oder CMake --- wann was?]
Picky fährt die Kette über VS-Code-Tasks und ist ideal fürs Lernen und für
überschaubare Projekte: null Konfiguration, richtige Schalter, sofort startklar. CMake
lohnt, wenn ein Projekt \emph{groß} wird (viele Module, Tests, mehrere Zielchips aus
einer Quelle), wenn es \emph{auf mehreren Rechnern} identisch bauen muss oder in eine
\emph{CI-Pipeline} soll. Beides schließt sich nicht aus: Die hier gezeigte
\texttt{CMakeLists.txt} ruft dieselben Compiler mit denselben Schaltern auf, die auch
Picky setzt --- nur eben von einem portablen Build-System beschrieben.
\end{hinweis}

\begin{aufgabe}[Die Kette von Hand nachvollziehen]
Nehmen Sie ein Zwei-Dateien-Projekt (\texttt{main.c} ruft eine Funktion aus
\texttt{hilf.c}). Bauen Sie es \emph{ohne} Picky, Phase für Phase: (1) beide Dateien mit
\texttt{-c} zu \texttt{.o}, (2) zusammenlinken, (3) betrachten. Dann entfernen Sie
absichtlich \texttt{hilf.o} aus dem Link-Aufruf. Welche Fehlermeldung kommt, aus welcher
Phase, und was sagt sie wörtlich über das fehlende Symbol?
\end{aufgabe}

\begin{loesung}
Ohne \texttt{hilf.o} meldet der \emph{Linker} (nicht der Compiler!) etwas wie
\texttt{undefined reference to `hilf\_funktion'}. Das ist lehrreich: Der Compiler war
zufrieden, weil die \emph{Deklaration} in der \texttt{.h} das Versprechen gab; erst der
Linker stellt fest, dass die \emph{Definition} nirgends im Link-Aufruf auftaucht. Genau
daran erkennt man die Phase eines Fehlers: „unbekannter Typ/Bezeichner“ kommt vom
Compiler (eine einzelne Übersetzungseinheit war unvollständig), „undefined reference“
und „multiple definition“ kommen vom Linker (das Zusammenfügen misslang). Wer die Phase
am Wortlaut erkennt, sucht an der richtigen Stelle --- und spart sich die halbe Arbeit.
\end{loesung}

Wir haben die Werkzeugkette vom einzelnen Textersatz bis zum portablen Build-System
durchmessen. Ein Fehler ist uns jetzt kein Orakel mehr, sondern verrät seine Phase.
Vom Bauen wenden wir uns im nächsten Kapitel wieder der laufenden Maschine zu --- und
einer Frage, die über jedes batteriebetriebene Gerät entscheidet: dem sparsamen Umgang
mit dem Strom.
