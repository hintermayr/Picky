\part{Peripherie beherrschen}

# 19 GPIO: die Hände und Ohren des Chips

\epigraph{„Alles beginnt mit einem Bein, das man hoch- und runterschalten kann.“}{--- Mammut}

Der vierte Teil beginnt, und mit ihm verlassen wir die reine Sprache und wenden uns
der Peripherie zu --- den Schaltwerken, die den PIC vom Rechner zum *Controller*
machen. Wir beginnen beim Einfachsten und Wichtigsten: dem *GPIO*, den digitalen
Ein- und Ausgängen. Jede LED, jede Taste, jedes Relais hängt an einem GPIO-Bein.
Wer GPIO beherrscht, hat die Hände und Ohren des Chips in der Gewalt.

## Die drei Register eines Beins

Erinnern wir uns an Kapitel 3: Jedes digitale Bein hat drei Gesichter, und sie
tragen bei den PICs einheitliche Namen.

| Register | Rolle | Frage, die es beantwortet |
|----------|-------|---------------------------|
| `TRISx`  | Richtung | Ist das Bein Eingang oder Ausgang? |
| `LATx`   | Ausgabe-Riegel | Welchen Pegel gibt ein Ausgang aus? |
| `PORTx`  | Istzustand | Welcher Pegel liegt wirklich an? |

Das `x` steht für den Portbuchstaben (A, B, C …). Und die goldene Regel aus Kapitel
3: Im Richtungsregister bedeutet eine **1** *Input* (das I), eine **0** *Output*
(das O). Die Picky-HAL verbirgt diese Register hinter sprechenden Makros, aber
darunter geschieht genau das.

## GPIO mit der HAL

So sieht der tägliche Umgang aus. Jedes Makro nimmt den Portbuchstaben und die
Bitnummer getrennt entgegen:

```c
#include "hal.h"

#define LED   B, 0      /* LED an RB0 */
#define TASTE B, 1      /* Taster an RB1 gegen Masse */

int main(void)
{
    HAL_PIN_OUTPUT(LED);     /* RB0 wird Ausgang */
    HAL_PIN_INPUT(TASTE);    /* RB1 wird Eingang */
    HAL_PIN_PULLUP(TASTE);   /* internen Pull-up an (wo unterstützt) */

    for (;;) {
        if (HAL_PIN_READ(TASTE) == 0) {   /* Taste gedrückt (gegen Masse) */
            HAL_PIN_WRITE(LED, 1);        /* LED an */
        } else {
            HAL_PIN_WRITE(LED, 0);        /* LED aus */
        }
    }
}
```

Beschreiben wir das Zeile für Zeile. `#define LED B, 0` ist ein Kniff: Es bündelt
Portbuchstabe und Bit zu einem Namen, den die Makros wieder in ihre zwei Argumente
zerlegen --- so steht die Hardware-Zuordnung an *einer* Stelle. `HAL_PIN_OUTPUT(LED)`
löscht intern das TRIS-Bit (Ausgang), `HAL_PIN_INPUT(TASTE)` setzt es (Eingang).
`HAL_PIN_PULLUP` schaltet einen internen Hochziehwiderstand zu --- dazu gleich mehr.
In der Schleife liest `HAL_PIN_READ(TASTE)` den Istzustand von `PORTB`, Bit 1: eine
gedrückte Taste gegen Masse liefert 0. `HAL_PIN_WRITE(LED, 1)` schreibt über `LATB`.

\begin{hinweis}[LAT schreiben, PORT lesen]
Man \emph{schreibt} Ausgänge über \texttt{LATx} und \emph{liest} Eingänge über
\texttt{PORTx}. Warum nicht beides über PORT? Weil das Zurücklesen von PORT bei einem
Ausgang den \emph{tatsächlichen} Pegel am Bein liefert --- der unter Last (etwa einer
schwachen LED) kurz vom gewollten abweichen kann. Das führt zum berüchtigten
\emph{Read-Modify-Write}-Problem: \texttt{PORTB |= ...} liest den echten Pegel, nicht
den gewollten, und kann ein Nachbarbit verfälschen. Die HAL-Makros schreiben darum
über LAT. Merke: \textbf{LAT schreiben, PORT lesen.}
\end{hinweis}

## Der Pull-up: warum ein Eingang einen Widerstand braucht

Ein Eingang, an dem nichts hängt, ist *schwebend* (engl.\ *floating*) --- er fängt
Störungen auf und liefert zufällige Werte. Ein Taster gegen Masse hilft da nicht
allein: Ist er offen, hängt der Eingang in der Luft. Die Lösung ist ein
*Pull-up-Widerstand*, der den Eingang bei offenem Taster sanft auf High zieht;
drückt man, zieht der Taster ihn gegen Masse auf Low. Viele PICs haben solche
Widerstände eingebaut, zuschaltbar per Register --- genau das tut `HAL_PIN_PULLUP`.

\begin{hinweis}[Nicht jeder Pin kann alles]
Manche Beine können keinen internen Pull-up, manche sind nach Reset als
\emph{analoge} Eingänge geschaltet und müssen erst digital gemacht werden (ein eigenes
Register, oft \texttt{ANSEL} oder \texttt{AD1PCFG}), bevor \texttt{PORT} sinnvolle
digitale Werte liefert. Das ist eine klassische Anfänger-Falle: Ein Bein „liest
nichts“, weil es noch im Analogmodus steht. Die HAL und der Konfigurator kümmern sich
darum; das Datenblatt des Chips sagt, welches Bein was kann.
\end{hinweis}

\begin{werkstatt}[Aufgabe: Ein Taster schaltet die LED um]
Bisher leuchtet die LED nur, \emph{solange} die Taste gedrückt ist. Schreiben Sie
stattdessen einen \emph{Umschalter} (Toggle): Jeder Druck kehrt den LED-Zustand um ---
einmal drücken an, noch einmal aus. Überlegen Sie:

\begin{enumerate}
  \item Warum reicht \texttt{if (taste gedrückt) LED umschalten} in der schnellen
        Hauptschleife \emph{nicht}?
  \item Wie erkennt man den \emph{Moment} des Drückens (die fallende Flanke) statt
        des gedrückten Zustands?
  \item Schreiben Sie die Hauptschleife.
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Das Problem.} Die Hauptschleife dreht tausende Male pro Sekunde. Prüfte
man nur „ist die Taste gedrückt?“, würde die LED, solange der Finger auf der Taste
liegt, hunderte Male pro Sekunde umgeschaltet --- sie flackerte, und beim Loslassen
bliebe der Zustand zufällig. Man will nicht den \emph{Zustand}, sondern das
\emph{Ereignis} des Drückens.

\textbf{2. Flankenerkennung.} Man merkt sich den vorigen Zustand und reagiert nur,
wenn er von „los“ (1) auf „gedrückt“ (0) \emph{wechselt} --- die fallende Flanke:

\textbf{3. Die Schleife:}

\begin{verbatim}
uint8_t vorher = 1;                 /* Taste war zuletzt los */
for (;;) {
    uint8_t jetzt = HAL_PIN_READ(TASTE);
    if (vorher == 1 && jetzt == 0)  /* fallende Flanke: eben gedrückt */
        HAL_PIN_TOGGLE(LED);        /* LED umschalten */
    vorher = jetzt;                 /* Zustand für nächste Runde merken */
    hal_delay_ms(20);               /* grobe Entprellung (siehe unten) */
}
\end{verbatim}

\textbf{Warum das \texttt{hal\_delay\_ms(20)}?} Mechanische Taster \emph{prellen}:
Beim Drücken schließt und öffnet der Kontakt mikrosekundenschnell mehrfach, bevor er
ruht. Ohne Gegenmaßnahme erkennt die Flankenlogik mehrere Drücke statt einem. Die
kurze Pause überbrückt das Prellen grob. Eine saubere, nicht-blockierende
Entprellung bauen wir in der Werkstatt von Kapitel 35 --- hier genügt das Prinzip:
\emph{Flanke statt Zustand, und Prellen bedenken.}
\end{loesung}

GPIO ist die Grundlage, auf der alles Weitere ruht. Doch sobald wir mehr tun wollen
als nur auf Tasten zu reagieren --- sobald wir in festen Abständen handeln, Frequenzen
erzeugen oder messen wollen --- brauchen wir ein Gespür für die *Zeit*. Und Zeit
entsteht im Mikrocontroller aus dem Takt. Ihm widmet sich das nächste Kapitel.
