# 15a Zeiger in der Praxis: Adressen beherrschen

\epigraph{„Ein Zeiger ist kein Wert --- er ist ein Weg zu einem Wert. Verwechsle beide nie.“}{--- Mammut}

Zeiger sind das Schlüsselwerkzeug der systemnahen Programmierung und zugleich die
häufigste Quelle rätselhafter Fehler. Kapitel 15 hat die Grundlagen gelegt: Ein Zeiger
hält eine *Adresse*. In diesem Kapitel machen wir daraus Handwerk --- wir sprechen
Hardware über Zeiger an, rechnen mit ihnen, reichen Funktionen herum und lernen, wo sie
beißen. Nirgends zahlt sich Verständnis so unmittelbar aus wie hier.

## Die Idee in einem Bild

Ein Zeiger ist eine Variable, deren Inhalt eine *Adresse* ist. Der Stern `*` folgt
dieser Adresse zum eigentlichen Wert (*dereferenzieren*), das Kaufmanns-Und `&` liefert
umgekehrt die Adresse einer Variablen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  zelle/.style={draw=pickyGray, minimum width=16mm, minimum height=9mm},
  adr/.style={pickyGray, font=\scriptsize}]
  \node[zelle, fill=codeBg] (p) at (0,0) {\texttt{0x1F4}};
  \node[adr, above=0.5mm of p] {\texttt{p} (Zeiger)};
  \node[adr, below=0.5mm of p] {\scriptsize liegt auf 0x100};
  \node[zelle, fill=pickyAccent!14] (v) at (5,0) {\texttt{42}};
  \node[adr, above=0.5mm of v] {\texttt{wert}};
  \node[adr, below=0.5mm of v] {\scriptsize liegt auf 0x1F4};
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.9pt]
    (p.east) to[bend left=18] node[above, pickyAccentD, font=\scriptsize]{\texttt{*p} folgt hierher} (v.west);
\end{tikzpicture}
\caption{\texttt{p} enthält die Adresse \texttt{0x1F4}; dort liegt \texttt{wert = 42}. \texttt{*p} liest die 42, \texttt{p} selbst ist die 0x1F4.}
\end{figure}

Diese Doppeldeutigkeit --- der Zeiger *ist* eine Adresse, *zeigt aber auf* einen Wert ---
ist die ganze Quelle der Verwirrung. Trainieren Sie den Reflex: `p` ist der Weg, `*p`
ist das Ziel. Wer die beiden sauber trennt, hat Zeiger halb verstanden.

## Zeiger auf Register: Hardware als Variable

Hier zeigt sich die Macht in der eingebetteten Welt. Ein Hardware-Register *ist* eine
Speicherzelle an einer festen Adresse. Ein Zeiger auf genau diese Adresse macht das
Register zu einer gewöhnlichen Variablen --- genau so greifen die Hersteller-Header und
die HAL auf Hardware zu:

```c
/* Angenommen, das Port-Latch LATB liegt auf Adresse 0x0F81 (gerätespezifisch). */
volatile uint8_t *latb = (volatile uint8_t *)0x0F81;

*latb |= (1u << 0);   /* Bit 0 setzen -- schreibt direkt ins Register */
```

Zwei Dinge sind entscheidend. Die Umwandlung `(volatile uint8_t *)0x0F81` sagt: „Behandle
die Zahl 0x0F81 als Adresse eines Bytes.“ Und das `volatile` (Kapitel 17) verbietet dem
Compiler, den Zugriff wegzuoptimieren --- unverzichtbar, weil sich ein Register von außen
ändern kann. Ohne Zeiger wäre Hardware unerreichbar; mit ihnen wird sie zur Variablen.

\begin{hinweis}[Die drei Schreibweisen desselben Zugriffs]
\texttt{LATB}, \texttt{(*latb)} und \texttt{LATBbits.LATB0} meinen oft dieselbe Zelle.
Der Name \texttt{LATB} aus dem Hersteller-Header \emph{ist} im Kern genau so ein auf eine
feste Adresse gesetzter \texttt{volatile}-Zugriff, nur hinter einem Makro versteckt. Wer
das durchschaut, versteht, warum \texttt{LATB |= 1} und der Zeigerzugriff identisch sind
--- und warum \texttt{volatile} dort nie fehlen darf.
\end{hinweis}

## Zeigerarithmetik: Schritte in Elementgrößen

Addiert man zu einem Zeiger eine Zahl, springt er *nicht* um so viele Bytes, sondern um
so viele *Elemente*. `p + 1` zeigt auf das nächste Element des Typs, auf den `p` deutet
--- bei `uint16_t *` also zwei Bytes weiter, bei `uint32_t *` vier. Der Compiler rechnet
die Elementgröße stillschweigend ein:

```c
uint16_t messwerte[4] = {10, 20, 30, 40};
uint16_t *p = messwerte;   /* zeigt auf messwerte[0] */

uint16_t a = *p;           /* 10            */
uint16_t b = *(p + 2);     /* 30 -- zwei Elemente weiter, nicht zwei Bytes */
p++;                       /* p zeigt nun auf messwerte[1] */
```

Darum sind `messwerte[i]` und `*(messwerte + i)` in C exakt dasselbe --- die
Array-Klammer ist nur bequeme Schreibweise für Zeigerarithmetik. Ein Array „zerfällt“
beim Gebrauch zu einem Zeiger auf sein erstes Element; diese Nähe von Array und Zeiger
ist ein Kernstück von C.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize,
  zc/.style={draw=pickyGray, minimum width=14mm, minimum height=9mm, fill=codeBg}]
  \foreach \i/\v in {0/10,1/20,2/30,3/40} {
    \node[zc] (e\i) at (\i*14mm,0) {\texttt{\v}};
    \node[pickyGray, font=\scriptsize, below=0.5mm of e\i] {\texttt{[\i]}};
  }
  \draw[-{Stealth[length=2mm]}, pickyAccentD, line width=0.8pt] (e0.north) ++(0,6mm) -- node[above,pickyAccentD,font=\scriptsize]{\texttt{p}} (e0.north);
  \draw[-{Stealth[length=2mm]}, pickyAccent, line width=0.8pt] (e2.north) ++(0,6mm) -- node[above,pickyAccent,font=\scriptsize]{\texttt{p+2}} (e2.north);
\end{tikzpicture}
\caption{\texttt{p+2} springt zwei \emph{Elemente} weiter --- der Compiler kennt die Elementgröße und rechnet sie ein.}
\end{figure}

## Funktionszeiger: Verhalten herumreichen

Ein Zeiger kann nicht nur auf Daten deuten, sondern auch auf *Code* --- auf den Anfang
einer Funktion. Mit einem *Funktionszeiger* reicht man Verhalten als Wert herum: die
Grundlage von *Rückrufen* (englisch *callbacks*) und von Tabellen, die je nach Lage eine
andere Funktion aufrufen.

```c
typedef void (*handler_t)(uint8_t);   /* Zeiger auf: Funktion(uint8_t)->void */

void bei_taste(uint8_t code)  { /* ... */ }
void bei_timer(uint8_t code)  { /* ... */ }

/* Eine Tabelle aus Verhalten -- statt einer langen switch-Kette: */
handler_t tabelle[2] = { bei_taste, bei_timer };

void ereignis(uint8_t quelle, uint8_t code) {
    tabelle[quelle](code);            /* ruft die passende Funktion auf */
}
```

Statt einer wachsenden `switch`-Anweisung wählt eine Tabelle das Verhalten über einen
Index aus --- schnell, kompakt und erweiterbar. In der Firmware begegnet das als
Interrupt-Vektortabelle, als Zustandsautomat (Kapitel 51) oder als Treiber-Schnittstelle.

\begin{hinweis}[Funktionszeiger im Flash der Kleinen]
Auf den Harvard-PICs (Kapitel 18) liegt Code im \emph{Programmspeicher}, Daten im RAM
--- getrennte Welten. Ein Funktionszeiger zeigt darum in den Programmspeicher, ein
Datenzeiger ins RAM; sie sind \emph{nicht} austauschbar. Der Compiler hält das
auseinander, aber es erklärt, warum man auf kleinen PICs einen Datenzeiger nicht einfach
auf Code richten kann --- die Adressräume sind physisch verschieden.
\end{hinweis}

## Wo Zeiger beißen

Dieselbe Macht, die Hardware erreichbar macht, richtet Schaden an, wenn man sie
falsch führt. Die drei klassischen Fehler:

- **Der Nullzeiger.** Ein Zeiger, der auf nichts deutet, trägt den Wert `NULL`. `*NULL`
  zu lesen oder zu schreiben ist ein Fehler --- auf einem PC ein Absturz, auf einem PIC
  oft ein stiller Schreibzugriff auf Adresse 0, wo ein wichtiges Register liegen kann.
  *Prüfen Sie Zeiger, bevor Sie ihnen folgen.*
- **Der wilde Zeiger.** Ein Zeiger, der nie auf etwas Gültiges gesetzt wurde oder auf
  bereits freigegebenen Speicher deutet (*dangling*). Ihm zu folgen liest oder
  überschreibt fremde Daten --- der klassische, schwer findbare Firmware-Bug.
- **Der Rand des Feldes.** Zeigerarithmetik kennt keine Grenzen: `p + 100` auf einem
  Feld der Länge 4 zeigt irgendwohin. C prüft das nicht. Über den Rand zu schreiben
  verdirbt stillschweigend Nachbardaten.

\begin{hinweis}[\texttt{const} als Selbstschutz]
Will eine Funktion über einen Zeiger nur \emph{lesen}, schreibt man
\texttt{const}: \texttt{void drucke(const char *s)}. Das sagt dem Compiler --- und jedem
Leser ---, dass \texttt{s} nicht verändert wird, und lässt ihn jeden versehentlichen
Schreibzugriff als Fehler melden. \texttt{const} kostet nichts zur Laufzeit und fängt
eine ganze Klasse von Fehlern zur Übersetzungszeit ab. In guter Firmware ist jeder
Nur-Lese-Zeiger ein \texttt{const}-Zeiger.
\end{hinweis}

\begin{aufgabe}[Einen Puffer per Zeiger füllen]
Schreiben Sie \texttt{uint8\_t hex\_ausgeben(char *ziel, uint8\_t wert)}, das den Wert
als zwei Hex-Ziffern in \texttt{ziel} schreibt (etwa \texttt{"3F"}) und die Zahl der
geschriebenen Zeichen zurückgibt. Nutzen Sie reine Zeigerarithmetik, kein \texttt{printf}.
Was muss der Aufrufer über \texttt{ziel} garantieren --- und warum ist \emph{das} die
gefährlichste Stelle der ganzen Funktion?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
uint8_t hex_ausgeben(char *ziel, uint8_t wert) {
    const char *ziffern = "0123456789ABCDEF";
    *ziel++ = ziffern[(wert >> 4) & 0x0F];   /* obere Nibble  */
    *ziel++ = ziffern[wert & 0x0F];          /* untere Nibble */
    return 2;
}
\end{verbatim}
\texttt{*ziel++} schreibt und rückt den Zeiger weiter --- Zeigerarithmetik in Reinform.
Der Aufrufer muss garantieren, dass \texttt{ziel} auf \emph{mindestens zwei} (besser
drei, mit Platz für ein abschließendes \texttt{'\textbackslash 0'}) beschreibbare Bytes
zeigt. Genau das ist die gefährlichste Stelle: Die Funktion \emph{kann es nicht prüfen}.
Ein zu kurzer Puffer führt zu einem Schreibzugriff über den Rand --- und C sagt kein Wort.
Darum dokumentiert man bei jeder solchen Funktion die verlangte Puffergröße, und darum
reicht erfahrene Firmware die Größe oft als zusätzliches Argument mit
(\texttt{hex\_ausgeben(char *ziel, size\_t platz, ...)}), um den Rand selbst zu
bewachen. Der Zeiger gibt Macht; die Grenze zu kennen ist die Pflicht, die mit ihr kommt.
\end{loesung}

Mit Zeigern beherrschen wir Adressen --- Daten *und* Code. Eine Frage bleibt offen: Wie
fasst man mehrere zusammengehörige Register oder Werte zu *einem* Gebilde? Wie legt man
eine ganze Registergruppe als benannte Struktur über eine Adresse? Das ist die Aufgabe
des `struct`, dem das nächste Kapitel gewidmet ist --- und dort treffen Zeiger und
Strukturen zusammen, um die Hardware am lesbarsten zu beschreiben.
