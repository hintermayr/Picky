# 89hb Von Sekunden zum Datum: Kalenderrechnung

\epigraph{„Die Uhr zählt stur Sekunden. Dass daraus ein Dienstag im März wird, ist reine Rechenkunst.“}{--- Mammut}

Eine Echtzeituhr (Kapitel 77) zählt oft nur eins: die Sekunden seit einem festen Startzeitpunkt
(der *Epoche*). Das ist sparsam und eindeutig --- aber ein Mensch will ,,10.\ Dezember 2026,
14:30 Uhr`` sehen, kein Sekundenungetüm. Die Umrechnung von einem Sekundenzähler in Jahr, Monat,
Tag, Stunde ist eine kleine, lehrreiche Rechenaufgabe, die ganz ohne Fließkomma auskommt. Dieses
Kapitel führt sie durch.

## Der einfache Teil: Uhrzeit aus Sekunden

Die Uhrzeit ist reines Teilen mit Rest. Aus dem Sekundenzähler holt man Sekunde, Minute und Stunde
mit `%` und `/` heraus, und den vollen Tagesindex durch Division durch die Sekunden eines Tages:

```c
uint32_t sek = rtc_sekunden();          /* Sekunden seit der Epoche */
uint8_t  s = sek % 60u;                 /* Sekunde 0..59            */
uint8_t  m = (sek / 60u) % 60u;         /* Minute  0..59            */
uint8_t  h = (sek / 3600u) % 24u;       /* Stunde  0..23            */
uint32_t tage = sek / 86400u;           /* volle Tage seit Epoche   */
```

86400 ist die Zahl der Sekunden eines Tages ($24 \cdot 60 \cdot 60$). Bis hierher ist alles eine
Folge von Divisionen und Resten --- genau die Mechanik aus dem vorigen Kapitel, nur mit anderen
Teilern.

## Der harte Teil: das Datum aus dem Tagesindex

Vom *Tagesindex* (wie viele Tage seit der Epoche) zum Kalenderdatum zu kommen, ist kniffliger, denn
Monate sind *unterschiedlich lang* und es gibt *Schaltjahre*. Man zählt die Tage Jahr für Jahr ab,
dann Monat für Monat:

```c
/* tage = volle Tage seit 1.1.2000; liefert Jahr, Monat (1..12), Tag (1..31) */
void tage_zu_datum(uint32_t tage, uint16_t *jahr, uint8_t *monat, uint8_t *tag) {
    uint16_t j = 2000;
    for (;;) {                               /* ganze Jahre abziehen */
        uint16_t jahrestage = schaltjahr(j) ? 366u : 365u;
        if (tage < jahrestage) { break; }
        tage -= jahrestage;  j++;
    }
    static const uint8_t ml[12] = {31,28,31,30,31,30,31,31,30,31,30,31};
    uint8_t mo = 0;
    for (;;) {                               /* ganze Monate abziehen */
        uint8_t mt = ml[mo];
        if (mo == 1 && schaltjahr(j)) { mt = 29u; }   /* Februar im Schaltjahr */
        if (tage < mt) { break; }
        tage -= mt;  mo++;
    }
    *jahr = j;  *monat = (uint8_t)(mo + 1u);  *tag = (uint8_t)(tage + 1u);
}
```

Die Monatslängen stehen in einer kleinen *Nachschlagetabelle* `ml[]` (das nächste Kapitel widmet
sich diesem Werkzeug ausführlich) --- der Februar bekommt im Schaltjahr seinen 29.\ Tag als
Sonderfall. Die Schaltjahr-Regel selbst ist berüchtigt:

```c
/* Schaltjahr: durch 4 teilbar, aber nicht durch 100 -- außer durch 400 */
bool schaltjahr(uint16_t j) {
    return (j % 4u == 0u && j % 100u != 0u) || (j % 400u == 0u);
}
```

\begin{hinweis}[Die Schaltjahr-Regel vollständig anwenden]
Der häufigste Datumsfehler ist die \emph{halbe} Schaltjahrregel: nur ,,durch 4 teilbar`` zu prüfen.
Das stimmt meistens --- aber nicht an Jahrhundertwenden: 1900 war \emph{kein} Schaltjahr (durch 100,
nicht durch 400), 2000 \emph{war} eins (durch 400). Die vollständige Regel lautet: durch 4 ja, aber
nicht durch 100, es sei denn auch durch 400. Wer die Ausnahme wegläßt, liegt ab dem nächsten
,,durch-100-aber-nicht-400``-Jahr (2100) um einen Tag daneben --- ein Fehler, der heute eingebaut und
erst in Jahrzehnten entdeckt wird. Bei langlebiger Firmware (Kapitel 87) lohnt die vollständige
Regel immer.
\end{hinweis}

\begin{aufgabe}[Den Wochentag bestimmen]
Der Sekundenzähler zählt ab Mitternacht des 1.\ Januar 2000. Dieser Tag war ein \emph{Samstag}. Wie
bestimmen Sie aus dem Tagesindex (volle Tage seit dem 1.1.2000) den Wochentag --- und warum ist das
viel einfacher als das Datum?
\end{aufgabe}

\begin{loesung}
Der Wochentag ist eine reine \textbf{Modulo-7-Rechnung} und braucht \emph{keine} Jahr-/Monat-Schleife.
Die Wochentage wiederholen sich stur alle 7 Tage --- unabhängig von Monatslängen und Schaltjahren.
Da Tag 0 (der 1.1.2000) ein Samstag war, gilt:
\begin{verbatim}
/* 0=Samstag, 1=Sonntag, 2=Montag, ... 6=Freitag */
uint8_t wochentag = (uint8_t)((tage + 0u) % 7u);   /* +0, weil Tag 0 = Samstag */
\end{verbatim}
Will man die übliche Zählung (0 = Montag), verschiebt man den Offset entsprechend: Der 1.1.2000 war
Samstag, also $(tage + 5) \bmod 7$ für ,,0 = Montag``. \textbf{Warum so viel einfacher als das
Datum:} Der Wochentagszyklus ist \emph{völlig gleichmäßig} --- jede Woche hat sieben Tage, immer,
ohne Ausnahme. Das Datum dagegen kämpft mit \emph{ungleichen} Monatslängen und der Schaltjahr-
Ausnahme, weshalb es die Schleifen und die Sonderfall-Behandlung braucht. Die Modulo-Rechnung fängt
die Gleichmäßigkeit in \emph{einer} Operation. \textbf{Die Lehre:} Wo ein Zyklus wirklich regelmäßig
ist (Sekunden, Minuten, Wochentage), genügt \texttt{\%}; erst die \emph{Unregelmäßigkeit} von Monaten
und Jahren erzwingt den aufwendigeren Weg. Man prüft also zuerst, ob die gesuchte Größe gleichmäßig
zyklisch ist --- dann ist die Rechnung trivial.
\end{loesung}

Die Kalenderrechnung stützte sich schon auf eine kleine Tabelle der Monatslängen. Dieses Werkzeug ---
vorberechnete Werte ablesen statt sie auszurechnen --- ist so mächtig, dass das nächste Kapitel ihm
ganz gewidmet ist.
