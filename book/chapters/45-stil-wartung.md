# 45 Stil und Wartbarkeit

\epigraph{„Code wird einmal geschrieben und hundertmal gelesen. Schreibe für die hundert Leser, nicht für den einen Schreiber.“}{--- Mammut}

Ein Programm hat zwei Leben. Im ersten schreibt man es. Im zweiten, viel längeren, liest
man es wieder --- um einen Fehler zu suchen, eine Funktion zu ergänzen, zu verstehen, was
das eigene Ich vor einem Jahr sich dabei dachte. Guter Stil ist kein Schönheitssinn, es
ist Rücksicht auf diese Leser. In diesem Kapitel sammeln wir die Gewohnheiten, die Code
lesbar und wartbar halten --- gerade in der Firmware, wo ein Gerät oft ein Jahrzehnt lebt.

## Namen, die sprechen

```c
/* Schlecht: Was ist x? Was ist 50? */
if (x > 50) { p(1); }

/* Gut: der Code liest sich wie ein Satz */
#define TEMP_WARNSCHWELLE_ZEHNTEL  500   /* 50.0 °C */
if (temperatur_zehntel > TEMP_WARNSCHWELLE_ZEHNTEL) {
    warn_led_setzen(1);
}
```

### Die Beschreibung im Detail

Beide Fassungen tun dasselbe. Die erste zwingt jeden Leser zum Rätselraten: Was misst
`x`? Warum 50? Was macht `p`? Die zweite *erklärt sich selbst*. `temperatur_zehntel`
sagt, was es ist und in welcher Einheit; `TEMP_WARNSCHWELLE_ZEHNTEL` gibt der Zahl 500
einen Namen und einen Zweck; `warn_led_setzen(1)` sagt, was geschieht. Nichts davon
macht das Programm größer oder langsamer --- der Präprozessor ersetzt die Konstante, der
Compiler bettet die Funktion vielleicht sogar ein. Es kostet nichts und schenkt
Verständlichkeit. Das ist der beste Tausch der Programmierung.

\begin{hinweis}[Magische Zahlen sind geliehene Zeit]
Eine nackte Zahl mitten im Code --- eine „magische Zahl“ --- ist ein Versprechen an die
Zukunft, das man selten hält: „Ich weiß schon, was 50 bedeutet.“ In sechs Monaten weiß
man es nicht mehr. Schlimmer: Taucht dieselbe 50 an drei Stellen auf und ändert sich die
Schwelle, ändert man zwei davon und übersieht die dritte --- der klassische Wartungsfehler.
Ein benanntes \texttt{\#define} an \emph{einer} Stelle macht daraus eine einzige Wahrheit.
\end{hinweis}

## Funktionen, die eine Sache tun

Eine gute Funktion tut *eine* Sache und trägt einen Namen, der diese Sache nennt. Wird
eine Funktion zu lang oder braucht ihr Name ein „und“, ist das das Signal, sie zu teilen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  big/.style={draw=pickyGray, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=22mm, align=center},
  sm/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=pickyAccent!12,
             minimum width=30mm, minimum height=6mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.9pt, draw=pickyGray}]
  \node[big] (a) {\texttt{alles\_machen()}\\{\scriptsize messen \& rechnen}\\{\scriptsize \& anzeigen \& senden}};
  \node[right=16mm of a] (anchor) {};
  \node[sm, above=1mm of anchor] (s1) {\texttt{messen()}};
  \node[sm, below=1mm of s1] (s2) {\texttt{umrechnen()}};
  \node[sm, below=1mm of s2] (s3) {\texttt{anzeigen()}};
  \node[sm, below=1mm of s3] (s4) {\texttt{senden()}};
  \draw[arr] (a) -- (s1);
  \node[font=\scriptsize, pickyAccentD] at ($(a)!0.5!(s1)+(0,-1.6)$) {teilen};
\end{tikzpicture}
\caption{Eine große Funktion, die „alles macht“, zerfällt in kleine, die je eine Sache
tun. Jede ist für sich verständlich, testbar und wiederverwendbar.}
\end{figure}

Diese Zerlegung ist mehr als Kosmetik. Kleine Funktionen kann man einzeln testen
(Kapitel 44), einzeln verstehen und an anderer Stelle wiederverwenden. Die Wetterstation
aus Kapitel 42 lebt von genau diesem Prinzip: lauter kleine Aufgaben, jede mit einem
klaren Namen und einer klaren Pflicht.

## Kommentare, die das Warum erklären

```c
/* Schlecht: sagt, was der Code ohnehin sagt */
i = i + 1;    /* i um eins erhöhen */

/* Gut: sagt, warum -- was der Code nicht sagen kann */
/* +1, weil der Sensor ab Kanal 1 zählt, nicht ab 0 (Datenblatt S. 14) */
kanal = wahl + 1;
```

### Die Beschreibung im Detail

Der erste Kommentar ist wertlos --- er wiederholt, was jeder lesen kann. Der zweite ist
Gold: Er erklärt das *Warum*, das aus dem Code allein nie hervorginge, und verweist sogar
auf die Quelle (das Datenblatt). Die Regel: **Der Code sagt, was geschieht; der Kommentar
sagt, warum.** Gute Kommentare erklären Absichten, Fallstricke, Verweise auf Datenblätter
und die Gründe für unerwartete Entscheidungen --- nie die bloße Mechanik, die ohnehin
dasteht.

\begin{hinweis}[Der beste Kommentar ist ein guter Name]
Oft ist der Drang, etwas zu kommentieren, in Wahrheit das Signal, besser zu
\emph{benennen}. Statt \texttt{x /* Schwelle */} schreibt man \texttt{schwelle}. Statt
einen kryptischen Block zu kommentieren, zieht man ihn in eine Funktion mit sprechendem
Namen. Code, der sich durch Namen selbst erklärt, altert besser als Code, der auf
Kommentare angewiesen ist --- denn Kommentare veralten still, wenn der Code sich ändert
und sie vergessen werden; ein Funktionsname tut das seltener.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Code aufräumen]
Vor Ihnen liegt echter, funktionierender, aber hässlicher Code. Schreiben Sie ihn so
um, dass ein Fremder ihn in zehn Sekunden versteht --- ohne sein Verhalten zu ändern.

\begin{verbatim}
void f(void){uint8_t a=hal_adc_read(0);if(a>128){HAL_PIN_WRITE(B,0,1);}
else{HAL_PIN_WRITE(B,0,0);}}
\end{verbatim}
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#define LICHTSENSOR_KANAL   0
#define LAMPE               B, 0
#define DUNKEL_SCHWELLE     128   /* ADC-Rohwert: darunter gilt es als dunkel */

/* Schaltet die Lampe ein, wenn es dunkler als die Schwelle ist. */
void lampe_nach_helligkeit(void)
{
    uint8_t helligkeit = hal_adc_read(LICHTSENSOR_KANAL);
    uint8_t ist_dunkel = (helligkeit > DUNKEL_SCHWELLE);
    HAL_PIN_WRITE(LAMPE, ist_dunkel);
}
\end{verbatim}

\textbf{Was sich änderte --- und was nicht.} Das \emph{Verhalten} ist identisch: derselbe
Kanal, dieselbe Schwelle, dasselbe Schalten. Geändert hat sich nur die \emph{Lesbarkeit}.
Der Funktionsname sagt jetzt, was sie tut. Die drei \texttt{\#define} geben den nackten
Zahlen und Pins Namen und Zweck. Die Zwischenvariablen \texttt{helligkeit} und
\texttt{ist\_dunkel} machen aus einer verschachtelten Bedingung einen lesbaren Satz, und
das direkte \texttt{HAL\_PIN\_WRITE(LAMPE, ist\_dunkel)} spart das \texttt{if/else} ganz
(ein Wahrheitswert \emph{ist} schon 0 oder 1).

\textbf{Die Lehre.} Aufräumen heißt nicht umbauen. Kein Byte mehr Flash, keine Mikrosekunde
langsamer --- und doch ein völlig anderer Code für den, der ihn in einem Jahr liest. Diese
Art von Fleiß zahlt sich jedes Mal aus, wenn jemand (oft man selbst) zurückkommt. Guter
Stil ist Mitgefühl mit dem künftigen Leser.
\end{loesung}

Sprechende Namen, kleine Funktionen, Kommentare für das Warum --- das sind die
Gewohnheiten, die Code über Jahre lebendig halten. Und doch: Irgendwann, trotz allem,
tut ein Gerät nicht, was es soll. Dann beginnt die vielleicht lehrreichste Tätigkeit des
ganzen Handwerks --- die Fehlersuche. Ihr, und den Geschichten, die sie schreibt, gehört
das letzte Kapitel.
