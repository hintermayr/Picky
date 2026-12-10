# 15 Zeiger und Arrays: Adressen und Reihen

\epigraph{„Ein Zeiger ist keine Zahl, die man hat --- sondern ein Ort, den man meint.“}{--- Mammut}

Nun also der Zeiger --- für viele das dunkle Herz von C, in Wahrheit aber eine der
klarsten Ideen der Sprache, sobald man sie einmal richtig sieht. Ein Zeiger ist
eine Variable, die nicht einen Wert *enthält*, sondern auf einen Ort *zeigt*, an dem
ein Wert liegt: eine Adresse im Speicher. Ohne Zeiger gäbe es weder
Registerzugriffe noch Puffer noch die HAL. Nehmen wir ihm die Angst.

## Adresse und Inhalt

Jede Variable wohnt an einer Adresse im Speicher. Zwei Operatoren vermitteln
zwischen der Variablen und ihrer Adresse:

```c
uint8_t wert = 42;       /* eine Variable mit dem Inhalt 42 */
uint8_t *p   = &wert;    /* p zeigt auf wert (&  = "Adresse von") */

uint8_t x = *p;          /* x = 42   (*  = "Inhalt an der Adresse") */
*p = 99;                 /* wert ist jetzt 99 — über den Zeiger geändert */
```

Lesen Sie die Symbole als Worte: `&wert` heißt „die Adresse von `wert`“, `*p` heißt
„der Inhalt an der Adresse, auf die `p` zeigt“. Der Stern `*` hat also zwei Rollen:
in der Deklaration `uint8_t *p` kennzeichnet er `p` *als* Zeiger; im Ausdruck `*p`
*folgt* er dem Zeiger zu seinem Inhalt (man sagt: er *dereferenziert*).

\begin{hinweis}[Das Bild vom Postfach]
Stellen Sie sich den Speicher als eine Wand voller nummerierter Postfächer vor. Eine
Variable ist der \emph{Inhalt} eines Fachs; ihre Adresse ist die \emph{Nummer} des
Fachs. Ein Zeiger ist ein Zettel, auf dem eine Fachnummer steht. \texttt{\&} liest
die Nummer ab, \texttt{*} geht zum Fach mit dieser Nummer und schaut hinein. Mehr
Magie ist nicht dabei.
\end{hinweis}

## Wozu das gut ist

Zeiger lösen drei Probleme, die ohne sie unlösbar wären:

- **Funktionen, die ändern.** Im letzten Kapitel sahen wir: Werte wandern als Kopie.
  Will eine Funktion das Original des Aufrufers ändern, bekommt sie dessen Adresse
  und schreibt über `*p`. So kann `lies_sensor(&ergebnis)` ein Resultat beim
  Aufrufer hinterlegen.
- **Große Dinge nicht kopieren.** Ein Puffer von hundert Bytes als Kopie zu
  übergeben wäre Verschwendung. Man reicht stattdessen seine Adresse --- vier Bytes
  oder weniger --- und arbeitet darüber.
- **Hardware ansprechen.** Ein Register liegt an einer festen Adresse. Ein Zeiger
  auf genau diese Adresse macht das Register zu einer gewöhnlichen Variablen. Genau
  so sind die Register-Namen der Hersteller-Header definiert.

## Arrays: Werte in Reih und Glied

Ein *Array* ist eine Reihe gleichartiger Werte, lückenlos hintereinander im
Speicher:

```c
uint8_t messwerte[4] = { 10, 20, 30, 40 };
uint8_t dritter = messwerte[2];   /* 30 — gezählt wird ab 0! */
```

Die Zählung beginnt bei **0**: Das erste Element ist `messwerte[0]`, das letzte bei
vier Elementen `messwerte[3]`. Diese Null-Zählung ist die häufigste Stolperstelle
überhaupt --- und sie hängt eng mit den Zeigern zusammen, denn in C sind Array und
Zeiger enge Verwandte: Der Name `messwerte` steht fast überall für die *Adresse des
ersten Elements*. `messwerte[2]` ist in Wahrheit „gehe zur Startadresse, rücke zwei
Elemente weiter, schau hinein“ --- Zeigerarithmetik mit freundlicher Schreibweise.

\begin{hinweis}[Der Rand ist heilig --- und ungeschützt]
C prüft \textbf{nicht}, ob ein Index im gültigen Bereich liegt. \texttt{messwerte[7]}
bei einem Array der Länge 4 liest (oder überschreibt!) fremden Speicher --- ohne
Fehlermeldung, mit unvorhersehbaren Folgen. Dieser \emph{Pufferüberlauf} ist eine
der gefährlichsten Fehlerquellen in C. Die Abhilfe ist Disziplin: Schleifen immer
mit \texttt{i < laenge} begrenzen, nie mit \texttt{i <= laenge}, und die Länge als
benannte Konstante führen.
\end{hinweis}

## Zeichenketten sind Arrays

Ein Text in C ist nichts Besonderes, sondern ein Array von Zeichen, abgeschlossen
durch ein unsichtbares Nullbyte (`'\0'`):

```c
char gruss[] = "Hallo";   /* 6 Byte: 'H','a','l','l','o','\0' */
```

Das abschließende Nullbyte markiert das Ende; viele Funktionen (etwa beim Senden
über UART) laufen Zeichen für Zeichen, bis sie es erreichen. Vergisst man es ---
etwa beim Zusammenbauen von Texten in einem Puffer ---, liest die Maschine munter
über das Ende hinaus, bis sie irgendwo zufällig eine Null findet. Auch hier gilt:
Der Rand ist ungeschützt, Sorgfalt ist alles.

\begin{hinweis}[Harvard-Erinnerung]
Auf den 8-Bit-PICs liegt eine konstante Zeichenkette wie \texttt{"Hallo"} im
\emph{Programmspeicher}, getrennt vom RAM (Kapitel 3). Ein gewöhnlicher
\texttt{char*} zeigt aber in den RAM. Ältere Compiler brauchen darum besondere
Angaben (\texttt{const}, \texttt{\_\_rom}), um solche Texte zu lesen. Die 32-Bit-PICs
(von Neumann) kennen dieses Problem nicht. Kapitel 18 vertieft das.
\end{hinweis}

\begin{werkstatt}[Einen Mittelwert bilden]
Schreiben Sie --- erst auf Papier --- eine Funktion, die den Mittelwert eines Arrays
von ADC-Messwerten bildet:

\begin{enumerate}
  \item Welche Parameter braucht sie? (Tipp: einen Zeiger auf die Werte \emph{und}
        deren Anzahl --- denn das Array „kennt“ seine Länge nicht selbst.)
  \item Welchen Typ braucht die Summe? Bei 1000 Werten à 0…1023 reicht
        \texttt{uint16\_t} nicht (Kapitel 11!).
  \item Wie durchläuft die Schleife das Array, ohne über den Rand zu laufen?
  \item Was gibt die Funktion zurück, wenn die Anzahl 0 ist? (Teilen durch null
        vermeiden!)
\end{enumerate}

Dass ein Array seine eigene Länge nicht kennt und man sie stets mitführen muss, ist
eine der grundlegenden Wahrheiten von C --- und die Quelle vieler Fehler, wenn man
sie vergisst. Wer diese Funktion sauber schreibt, hat Zeiger, Arrays und Breiten in
einem Griff vereint.
\end{werkstatt}

Zeiger und Arrays geben uns die Mittel, Daten zu adressieren und zu reihen. Es fehlt
noch ein Baustein, um Zusammengehöriges zu bündeln --- und um die Register der
Hardware mit Namen statt mit Bitmasken anzusprechen: die `struct`. Ihr, und der
eleganten Art, wie die Hersteller-Header damit die Register abbilden, widmet sich das
nächste Kapitel.
