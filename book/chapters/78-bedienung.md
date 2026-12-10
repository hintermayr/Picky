# 78 Bedienung: Taster, Drehgeber, Menüs

\epigraph{„Ein gutes Bedienteil verzeiht die zittrige Hand und errät die Absicht.“}{--- Mammut}

Ein Display spricht zum Menschen; nun soll der Mensch zum Gerät sprechen. Die Eingabe wirkt
simpel --- ein Taster ist doch nur ein Schalter? --- und ist voller Tücken: Taster prellen,
Drehgeber liefern rätselhafte Signale, und aus einzelnen Knöpfen ein verständliches Menü zu
bauen verlangt Struktur. Kapitel 35 hat das Entprellen eingeführt; hier fügen wir die
Bausteine der Bedienung zusammen, vom einzelnen Tastendruck bis zur navigierbaren Oberfläche.

## Der Taster: mehr als an und aus

Ein einzelner Taster trägt mehr Information, als es scheint. Firmware unterscheidet oft:

- **Kurzer Druck** --- die Grundaktion.
- **Langer Druck** (*gehalten*) --- eine zweite Funktion, ohne einen zweiten Knopf.
- **Doppeldruck** --- eine dritte, wie der Doppelklick der Maus.
- **Loslassen** --- manchmal selbst ein Ereignis (etwa ,,Taste gedrückt halten zum Scrollen``).

Man gewinnt diese Ereignisse, indem man den *entprellten* Tasterzustand (Kapitel 35) über die
Zeit beobachtet: Wie lange war er gedrückt? Kam ein zweiter Druck kurz nach dem ersten? Das ist
wieder ein *Zustandsautomat* (Kapitel 51), gespeist aus dem stabilen Signal und einem Zeitmaß.

\begin{hinweis}[Erst entprellen, dann deuten --- nie umgekehrt]
Die Reihenfolge ist Gesetz: Zuerst macht man aus dem \emph{prellenden} Rohsignal ein
\emph{stabiles} (Kapitel 35), und \emph{erst dann} deutet man kurz/lang/doppelt. Wer auf dem
rohen, flackernden Signal nach einem ,,Doppeldruck`` sucht, findet lauter Phantom-Doppeldrücke
im Prellen jedes einzelnen Drucks. Die saubere Kette ist: Rohsignal $\to$ Entprellen $\to$
stabiler Zustand $\to$ Gestenerkennung. Jede Stufe setzt auf dem sauberen Ergebnis der
vorigen auf.
\end{hinweis}

## Der Drehgeber: zwei Signale, eine Richtung

Ein *Drehgeber* (englisch *rotary encoder*) --- der Drehknopf vieler Geräte --- liefert beim
Drehen nicht einen Pegel, sondern *zwei* versetzte Signale (A und B), in *Quadratur*. Aus der
*Reihenfolge*, in der A und B schalten, liest man die *Richtung*: Eilt A dem B voraus, dreht
man im einen Sinn, sonst im anderen.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.7]
  \def\hi{1} \def\lo{0}
  \node[pickyGray] at (-0.7,0.5) {A};
  \draw[pickyAccentD, line width=1pt]
    (0,\lo)--(0.5,\lo)--(0.5,\hi)--(1.5,\hi)--(1.5,\lo)--(2.5,\lo)--(2.5,\hi)--(3.5,\hi)--(3.5,\lo)--(4,\lo);
  \node[pickyGray] at (-0.7,-1.5) {B};
  \draw[pickyAccent, line width=1pt]
    (0,\lo-2)--(1,\lo-2)--(1,\hi-2)--(2,\hi-2)--(2,\lo-2)--(3,\lo-2)--(3,\hi-2)--(4,\hi-2);
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (0.5,1.6)--(0.5,1.05);
  \node[pickyGray, font=\scriptsize] at (1.6,1.9) {A eilt B voraus $\to$ eine Richtung};
\end{tikzpicture}
\caption{Quadratur: Zwei um 90° versetzte Signale. Welches zuerst schaltet, verrät die Drehrichtung --- die Pegel allein genügen nicht.}
\end{figure}

Praktisch liest man den Drehgeber am besten in einem *Interrupt-on-change* (Kapitel 22) oder in
einem schnellen Timer-Tick: Bei jeder Flanke von A prüft man den Pegel von B und zählt einen
virtuellen Zähler hoch oder runter. So wird aus dem Drehen eine Zahl --- die Lautstärke, der
Menüeintrag, der Sollwert.

\begin{hinweis}[Prellen trifft auch Drehgeber]
Auch mechanische Drehgeber \emph{prellen} an jeder Raste --- und ein verprellter Schritt zählt
leicht doppelt oder in die falsche Richtung, sodass der Wert beim Drehen ,,zittert``. Abhilfe:
die Signale ebenfalls entprellen (ein kleiner RC-Filter in Hardware oder eine kurze
Zeitsperre in Software) oder eine \emph{Zustandstabelle} verwenden, die nur \emph{gültige}
Quadratur-Übergänge als Schritt wertet und das Prellen als ungültige Übergänge verwirft.
Letzteres ist die robuste Standardlösung für Dreh­geber.
\end{hinweis}

## Vom Knopf zum Menü

Einzelne Eingaben werden erst zur *Bedienung*, wenn eine Struktur sie ordnet: ein *Menü*. Auch
das ist ein Zustandsautomat --- der aktuelle *Bildschirm* ist der Zustand, die Eingaben
(hoch, runter, auswählen, zurück) sind die Ereignisse, die zwischen Bildschirmen wechseln.
Eine saubere Umsetzung beschreibt das Menü als *Daten*, nicht als verschachtelte `if`-Ketten:
eine Tabelle von Einträgen, jeder mit Text, einer Aktion und einem Verweis auf das Untermenü.

```c
typedef struct menu_eintrag {
    const char *text;
    void (*aktion)(void);              /* was "Auswählen" tut (oder NULL) */
    const struct menu_eintrag *unter;  /* Untermenü (oder NULL)           */
} menu_eintrag_t;
```

So wird das Menü zu einer *Datenstruktur*, die man erweitert, indem man Zeilen hinzufügt --- nicht
Code, den man umbaut. Die Navigation (Cursor bewegen, hineingehen, zurück) ist derselbe kleine
Automat für *jedes* Menü. Das ist dieselbe Philosophie wie beim Scheduler (Kapitel 67) und beim
Konfigurator (Kapitel 48): Verhalten als Tabelle, nicht als Geflecht.

\begin{aufgabe}[Lang- und Kurzdruck trennen]
Entwerfen Sie den Zustandsautomaten, der aus einem \emph{entprellten} Tastersignal die drei
Ereignisse ,,kurzer Druck``, ,,langer Druck`` und ,,losgelassen`` erzeugt. Welche Zustände und
welches Zeitmaß brauchen Sie --- und wann genau feuert ,,kurz`` gegenüber ,,lang``?
\end{aufgabe}

\begin{loesung}
Drei Zustände genügen: \texttt{FREI}, \texttt{GEDRÜCKT}, \texttt{LANG\_GEMELDET}. Ein Zeitmaß:
die Haltedauer (aus einem Timer, Kapitel 21), plus eine Schwelle, etwa 600\,ms. Ablauf:
\textbf{FREI} $\to$ bei Druckbeginn nach \texttt{GEDRÜCKT}, Startzeit merken. In
\textbf{GEDRÜCKT}: Wird \emph{losgelassen}, bevor 600\,ms um sind, feuert ,,\textbf{kurzer
Druck}`` (und ,,losgelassen``), zurück nach FREI. Vergehen 600\,ms, \emph{ohne} dass losgelassen
wurde, feuert ,,\textbf{langer Druck}`` \emph{sofort} (nicht erst beim Loslassen!) und man geht
nach \texttt{LANG\_GEMELDET}, um ihn nicht zu wiederholen. In \textbf{LANG\_GEMELDET}: beim
Loslassen nur ,,losgelassen``, zurück nach FREI. Der feine Punkt: ,,kurz`` entscheidet sich
\emph{beim Loslassen} (man weiß erst dann, dass es kurz war), ,,lang`` dagegen \emph{beim
Erreichen der Schwelle} (man soll die lange Aktion spüren, während man noch hält, nicht erst
beim Loslassen). Genau diese Trennung --- kurz am Ende, lang in der Mitte --- macht die Bedienung
natürlich. Und sie funktioniert nur auf dem \emph{entprellten} Signal, sonst zählt das Prellen
als mehrfaches Drücken.
\end{loesung}

Mit Taster, Drehgeber und Menü gibt das Gerät dem Menschen eine Hand zum Steuern. All diese
Bausteine --- Anzeige, Eingabe, Regelung, Kommunikation --- laufen bisher in einer kooperativen
Schleife (Kapitel 67). Manchmal aber wird ein System so groß, dass ein echtes Betriebssystem
sich lohnt. Wann das der Fall ist und was ein RTOS bietet, klärt das nächste Kapitel.
