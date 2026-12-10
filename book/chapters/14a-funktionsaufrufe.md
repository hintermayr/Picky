# 14a Funktionsaufrufe: was auf dem Stapel geschieht

\epigraph{„Jeder Aufruf ist ein Versprechen: Ich komme zurück, und zwar genau hierher.“}{--- Mammut}

Im vorigen Kapitel haben wir Funktionen geschrieben und benutzt. Jetzt sehen wir unter
die Haube: *Was genau* tut die Maschine, wenn `a()` die Funktion `b()` aufruft? Wie
findet sie zurück? Wo liegen die Parameter, wo die lokalen Variablen? Die Antwort heißt
*Stapel* --- und wer sie versteht, begreift Rekursion, Stapelüberlauf und die
Besonderheiten kleiner PICs auf einen Schlag.

## Der Aufruf als Versprechen

Ein Funktionsaufruf ist mehr als ein Sprung. Ein `goto` (Kapitel 13a) springt und
bleibt; ein Aufruf springt *mit Rückfahrkarte*. Dafür muss die Maschine beim Aufruf
dreierlei regeln:

1. **Argumente übergeben** --- die Werte, mit denen die gerufene Funktion rechnet.
2. **Rücksprungadresse merken** --- *wohin* nach dem Ende zurückzukehren ist.
3. **Platz für Lokales schaffen** --- Raum für die Variablen der gerufenen Funktion.

Nach dem `return` wird alles rückgängig gemacht: Der Rückgabewert wird übergeben, der
lokale Platz freigegeben, und die gemerkte Adresse führt zurück an die Aufrufstelle.
Das Werkzeug für dieses geordnete Hin und Zurück ist der *Stapel*.

## Der Stapel: zuletzt hinein, zuerst heraus

Der Stapel (englisch *stack*) ist ein Speicherbereich, der wie ein Stapel Teller
funktioniert: Man legt oben auf (*push*) und nimmt oben weg (*pop*) --- zuletzt
Abgelegtes zuerst entnommen. Jeder Funktionsaufruf legt einen *Stapelrahmen* (englisch
*stack frame*) oben auf: ein kleines Paket mit Rücksprungadresse, Argumenten und
lokalen Variablen. Kehrt die Funktion zurück, wird ihr Rahmen wieder abgeräumt.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  fr/.style={draw=pickyAccent, line width=0.8pt, minimum width=42mm, align=center},
  hd/.style={fill=pickyAccent!16}, bd/.style={fill=codeBg}]
  \node[fr, hd, minimum height=6mm] (m)  at (0,4.2) {Rahmen \texttt{main()}};
  \node[fr, bd, minimum height=7mm] (ma) at (0,3.5) {\scriptsize lokale Var. von \texttt{main}};
  \node[fr, hd, minimum height=6mm] (a)  at (0,2.7) {Rahmen \texttt{a()}};
  \node[fr, bd, minimum height=7mm] (aa) at (0,2.0) {\scriptsize Rücksprung + lokale Var.};
  \node[fr, hd, minimum height=6mm] (b)  at (0,1.2) {Rahmen \texttt{b()} \;(oben)};
  \node[fr, bd, minimum height=7mm] (ba) at (0,0.5) {\scriptsize Rücksprung + lokale Var.};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (3.0,0.5) -- node[right, pickyAccentD, font=\scriptsize]{Stapelzeiger (SP)} (2.4,0.5);
  \draw[-{Stealth[length=2mm]}, pickyGray] (-2.8,0.2) -- node[left,pickyGray,font=\scriptsize]{wächst}(-2.8,1.4);
\end{tikzpicture}
\caption{Drei Rahmen übereinander: \texttt{main} rief \texttt{a}, \texttt{a} rief \texttt{b}. Der Stapelzeiger zeigt auf das oberste Paket.}
\end{figure}

Diese *Zuletzt-hinein-zuerst-heraus*-Ordnung ist genau das, was verschachtelte Aufrufe
brauchen: `b` kehrt vor `a` zurück, `a` vor `main` --- die umgekehrte Reihenfolge des
Aufrufens. Der Stapel bildet die Aufrufkette als physische Türme ab.

## Wert oder Verweis --- was wirklich übergeben wird

C übergibt Argumente stets *als Wert* (englisch *call by value*): Die gerufene Funktion
bekommt eine *Kopie*. Ändert sie ihren Parameter, bleibt das Original beim Aufrufer
unberührt:

```c
void verdopple(int x) { x = x * 2; }   /* ändert nur die Kopie */

int a = 5;
verdopple(a);                          /* a ist danach immer noch 5 */
```

Will man das Original ändern, übergibt man einen *Zeiger* darauf --- die Adresse statt
des Werts (Kapitel 15 und 15a):

```c
void verdopple_ptr(int *x) { *x = *x * 2; }

int a = 5;
verdopple_ptr(&a);                     /* a ist danach 10 */
```

Hier wird zwar wieder ein Wert kopiert --- aber dieser Wert *ist* die Adresse von `a`.
Über sie greift die Funktion auf das Original zu. „Call by reference“ gibt es in C
streng genommen nicht; es ist immer „call by value“, nur manchmal mit einer Adresse
als Wert.

\begin{hinweis}[Große \texttt{struct}s nicht kopieren]
Weil Argumente kopiert werden, kostet die Übergabe eines großen \texttt{struct} echtes
Kopieren --- Byte für Byte auf den Stapel. Auf einem PIC mit wenig RAM ist das teuer und
füllt den knappen Stapel. Darum übergibt man größere Strukturen fast immer \emph{per
Zeiger} (\texttt{const struct sensor *s}, wenn man sie nur liest). Das kopiert nur die
schmale Adresse, nicht den ganzen Datenblock --- ein Reflex guter Firmware.
\end{hinweis}

## Der Stapel auf kleinen PICs: eine Enge

Jetzt wird es PIC-spezifisch, und es ist wichtig. Die großen PICs (PIC24, PIC32) haben
einen Stapel im RAM, wie oben gezeichnet --- geräumig, mit Platz für tiefe Aufrufketten
und Rekursion. Die *kleinen* PICs (die Mid-Range PIC10/12/16, Kapitel 30) haben
stattdessen einen *Hardware-Stapel* mit nur wenigen Plätzen --- oft acht --- nur für die
Rücksprungadressen. Das hat Folgen:

- **Begrenzte Aufruftiefe.** Ruft `a` `b` `c` ... über mehr Ebenen, als der Hardware-
  Stapel Plätze hat, läuft er über --- und die Rückkehr landet im Nirgendwo. Ein
  tückischer, sporadischer Absturz.
- **Rekursion ist heikel.** Eine Funktion, die sich selbst (auch indirekt) aufruft,
  frisst mit jeder Ebene einen Stapelplatz. Auf kleinen PICs meidet man Rekursion
  darum meist ganz oder begrenzt ihre Tiefe streng.
- **Lokale Variablen liegen oft nicht auf dem Stapel**, sondern bekommen feste
  Plätze --- der Compiler analysiert, welche Funktionen nie gleichzeitig aktiv sind,
  und lässt sie sich Speicher teilen (*static overlay*). Das spart RAM, verbietet aber
  echte Rekursion erst recht.

\begin{hinweis}[Warum SDCC bei Rekursion murrt]
Übersetzt man rekursiven C-Code für einen Mid-Range-PIC, warnt SDCC womöglich oder
erzeugt fehlerhaften Code --- nicht aus Bosheit, sondern weil das Overlay-Modell
annimmt, eine Funktion sei nie gleichzeitig zweimal aktiv. Rekursion bricht diese
Annahme. Die Lehre: Auf den Kleinen denkt man den Aufrufbaum \emph{flach} --- Schleifen
statt Rekursion, begrenzte Tiefe, bewusste Aufrufketten.
\end{hinweis}

\begin{aufgabe}[Die Aufruftiefe im Kopf durchspielen]
Eine Funktion \texttt{tiefe(n)} ruft sich selbst mit \texttt{n-1} auf, bis \texttt{n}
null ist. Zeichnen Sie die Stapelrahmen für \texttt{tiefe(3)} von oben nach unten ---
wie viele Rahmen liegen \emph{gleichzeitig} auf dem Stapel, bevor der erste zurückkehrt?
Warum ist dieselbe Funktion auf einem PIC32 harmlos und auf einem PIC16 brandgefährlich?
Und wie schreiben Sie dieselbe Berechnung ohne Rekursion?
\end{aufgabe}

\begin{loesung}
Bei \texttt{tiefe(3)} liegen \emph{vier} Rahmen gleichzeitig (für $n=3,2,1,0$), bevor
der unterste (\texttt{n==0}) zurückkehrt und die Türme nacheinander abgeräumt werden.
Auf dem PIC32 ist das nichts --- sein RAM-Stapel trägt tausende Rahmen. Auf dem PIC16
mit acht Hardware-Plätzen ist schon eine Tiefe von wenigen Dutzend tödlich, und mit
anderem Code \emph{darüber} viel früher. Die rekursionsfreie Form ist eine schlichte
\textbf{Schleife}: \texttt{for (; n > 0; n--) \{ ... \}} --- ein Rahmen, egal wie groß
\texttt{n}. Genau diese Umwandlung von Rekursion in Iteration ist auf kleinen Maschinen
Pflicht, nicht Kür: Sie tauscht einen wachsenden Stapel gegen eine feste Variable.
\end{loesung}

Wir haben gesehen, dass hinter jedem Aufruf ein Stapel arbeitet und dass Adressen die
Brücke sind, über die Funktionen fremde Daten erreichen. Diese Adressen --- die Zeiger ---
sind so zentral und so missverstanden, dass ihnen das nächste Kapitel ganz praktisch
gewidmet ist.
