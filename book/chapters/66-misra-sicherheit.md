\part{Sicherheit und Normen}

# 66 Sicherheitskritische Firmware und MISRA C

\epigraph{„Wenn ein Fehler jemanden verletzen kann, ist Eleganz zweitrangig und Beweisbarkeit alles.“}{--- Mammut}

Bisher ging es darum, dass Firmware *funktioniert*. Jetzt geht es um mehr: dass sie
*nicht versagen darf*. In einem Airbag-Steuergerät, einer Infusionspumpe, einer
Bremssteuerung ist ein Softwarefehler nicht ein Ärgernis, sondern eine Gefahr für Leben.
Für solche Systeme gelten eigene Regeln --- allen voran die Kodierrichtlinie *MISRA C*. Dieses
Kapitel zeigt, wie man C schreibt, wenn das Programm beweisbar sicher sein muss, und warum
gerade die scharfen Kanten von C (Kapitel 4) dann gezähmt werden.

## Was ,,sicherheitskritisch`` bedeutet

Ein System heißt *sicherheitskritisch*, wenn sein Versagen zu Verletzung, Tod oder großem
Schaden führen kann. Für solche Systeme gibt es Normen, die den gesamten
Entwicklungsprozess regeln:

- **IEC 61508** --- der allgemeine ,,Mutterstandard`` funktionaler Sicherheit, mit den
  *Safety Integrity Levels* SIL\,1 bis SIL\,4.
- **ISO 26262** --- die Ausprägung fürs Automobil, mit den *ASIL*-Stufen A bis D.
- **IEC 62304** --- für medizinische Gerätesoftware.
- **DO-178C** --- für Luftfahrt.

Diesen Normen ist eines gemeinsam: Sie verlangen nicht nur, dass die Software *richtig
ist*, sondern dass man *nachweisen* kann, dass sie richtig ist --- durch Anforderungen,
Rückverfolgbarkeit, Tests, Analysen und eingeschränkte, überprüfbare Kodierstile. Genau
hier setzt MISRA an.

\begin{hinweis}[Beweisbarkeit schlägt Cleverness]
Der Kulturwechsel ist tiefgreifend. Im normalen Code gilt eine raffinierte, knappe
Formulierung als Zeichen von Können. In sicherheitskritischem Code gilt sie als
\emph{Risiko} --- denn was clever ist, ist schwer zu prüfen. Hier gewinnt die
\emph{langweilige}, offensichtliche, überprüfbare Lösung. Man schreibt nicht für den
Bewunderer, sondern für den Prüfer und für den Nachfolger in zehn Jahren. Das ist keine
Bevormundung, sondern Demut vor den Folgen eines Fehlers.
\end{hinweis}

## MISRA C: ein sicherer Teilausschnitt von C

*MISRA C* (von der Motor Industry Software Reliability Association) ist eine Sammlung von
Regeln, die einen *sicheren Teilausschnitt* von C definieren. Die Idee: C ist mächtig, aber
voller Fallen und mehrdeutiger Stellen (*undefined* und *implementation-defined behaviour*).
MISRA verbietet die gefährlichen und mehrdeutigen Teile und lässt nur das übrig, dessen
Verhalten klar und überprüfbar ist. Die Regeln sind als *mandatory* (zwingend), *required*
(erforderlich, Abweichung nur mit Begründung) und *advisory* (empfohlen) eingestuft.

Einige der prägendsten Regeln, dem Geist nach:

- **Kein dynamischer Speicher.** `malloc`/`free` sind verboten --- unvorhersehbarer
  Zeitbedarf und Fragmentierung sind in Sicherheitscode untragbar. Aller Speicher wird
  *statisch* vergeben (das passt ohnehin zur Firmware-Welt, Kapitel 18).
- **Keine Rekursion.** Weil die Stapeltiefe nicht garantiert beschränkt ist (Kapitel 14a).
- **Jeder Block in geschweiften Klammern.** Auch ein einzeiliges `if` bekommt `{ }` ---
  gegen den berüchtigten Fehler, bei dem eine nachträglich eingefügte Zeile scheinbar zum
  `if` gehört, aber nicht.
- **Keine impliziten Typumwandlungen**, die Information verlieren können; Breiten und
  Vorzeichen werden explizit gemacht.
- **Ein Ausstieg pro Funktion** (ein `return` am Ende) --- umstritten, aber in strengen
  Profilen gefordert, weil es den Kontrollfluss überschaubar hält.
- **Kein `goto`** (mit eng begrenzten Ausnahmen, vgl.\ Kapitel 13a).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \draw[pickyAccent, line width=1pt] (0,0) circle (2.1);
  \node[pickyAccentD, align=center] at (0,1.4) {\textbf{ganz C}};
  \draw[pickyAccentD, line width=1pt, fill=pickyAccent!14] (0,-0.4) circle (1.2);
  \node[pickyAccentD, align=center, font=\footnotesize] at (0,-0.3) {\textbf{MISRA C}\\{\scriptsize sicherer Teil}};
  \node[pickyGray, font=\scriptsize] at (0,-1.6) {verbotene Ränder};
  \node[pickyGray, font=\scriptsize, align=left] at (4.3,1.3) {\texttt{malloc}, Rekursion,\\\texttt{goto}, impl. Casts};
\end{tikzpicture}
\caption{MISRA C ist kein neues C, sondern ein bewusst verkleinerter, überprüfbarer Ausschnitt --- die gefährlichen Ränder bleiben außen vor.}
\end{figure}

## Ein Beispiel: dieselbe Logik, einmal roh, einmal MISRA-konform

Betrachten wir eine harmlose Funktion und ihre sichere Fassung:

```c
/* ROH -- kompiliert, aber voller MISRA-Verstöße */
int pruefe(int *d) {
    if (d == 0)            return -1;   // 0 statt NULL; impliziter int/Zeiger
    if (*d > 100) return 1; else return 0;  // zwei returns, if ohne Klammern
}
```

```c
/* MISRA-konform -- langweilig, aber überprüfbar */
int16_t pruefe(const int16_t *d)
{
    int16_t ergebnis;

    if (d == NULL)
    {
        ergebnis = -1;
    }
    else if (*d > 100)
    {
        ergebnis = 1;
    }
    else
    {
        ergebnis = 0;
    }

    return ergebnis;      /* genau ein Ausstieg */
}
```

Die zweite Fassung ist länger und ,,langweiliger`` --- und genau das ist gewollt. Feste
Breiten (`int16_t`) machen das Verhalten über alle Compiler gleich; `NULL` statt `0` macht
die Zeiger-Absicht klar; die Klammern verhindern das Einfügen-Unglück; der eine Ausstieg
macht den Kontrollfluss trivial prüfbar; `const` dokumentiert, dass `d` nur gelesen wird
(Kapitel 15a). Nichts davon ist clever --- alles davon ist *sicher*.

## Werkzeuge: der Mensch allein genügt nicht

MISRA-Konformität prüft man nicht von Hand --- das wäre fehleranfällig und mühsam.
Stattdessen laufen *statische Analysewerkzeuge* über den Code und melden jede Abweichung.
Das in diesem Buch benutzte `cppcheck` (Kapitel 44, über Pickys *Code prüfen*) kennt einen
Teil der MISRA-Regeln; kommerzielle Prüfer decken sie vollständig ab und erzeugen die
Nachweise, die ein Audit verlangt. Dazu kommen die Techniken aus Teil VII: defensive
Programmierung (Kapitel 43), ausgiebige Tests (Kapitel 44) und ein disziplinierter Stil
(Kapitel 45). Sicherheit ist nicht ein Werkzeug, sondern ein *Prozess* --- Regeln, Prüfung,
Nachweis, Wiederholung.

\begin{hinweis}[Abweichungen sind erlaubt --- aber nur begründet]
MISRA ist kein Gefängnis. Manchmal \emph{muss} man eine Regel verletzen --- ein
Hardware-Register verlangt einen Cast, den eine Regel missbilligt. Dann schreibt man eine
\emph{dokumentierte Abweichung} (\emph{deviation}): Man hält fest, \emph{welche} Regel man
warum verletzt, wer es genehmigt hat und warum es sicher ist. Der Unterschied zum
schlampigen Code ist nicht, dass nie eine Regel bricht --- sondern dass jeder Bruch
\emph{bewusst, begründet und nachweisbar} ist. Diese Buchführung ist das Herz
funktionaler Sicherheit.
\end{hinweis}

\begin{aufgabe}[MISRA-Verstöße aufspüren]
Prüfen Sie diese Zeile auf MISRA-Probleme und schreiben Sie sie sicher um:
\texttt{for (i = 0; i < n; i++) if (buf[i] == c) return i;} (angenommen \texttt{i},
\texttt{n} sind \texttt{int}, \texttt{buf} ist \texttt{char*}). Nennen Sie mindestens drei
Beanstandungen und begründen Sie, warum jede in sicherheitskritischem Code zählt.
\end{aufgabe}

\begin{loesung}
Mindestens drei Verstöße: \textbf{(1)} Das \texttt{if} (und der Schleifenrumpf) hat
\emph{keine geschweiften Klammern} --- fügt jemand später eine Zeile hinzu, gehört sie
unbeabsichtigt nicht mehr zum \texttt{if}. \textbf{(2)} \emph{Mehrere Ausstiege}: das
\texttt{return i} mitten in der Schleife neben dem impliziten Funktionsende. \textbf{(3)}
\emph{Vorzeichen und Breite}: \texttt{int} für einen Index und \texttt{char} für Daten sind
unterspezifiziert --- \texttt{char} kann signed oder unsigned sein (implementation-defined),
der Vergleich \texttt{buf[i] == c} kann je nach Compiler anders ausfallen. Sicher:
\begin{verbatim}
int16_t finde(const uint8_t *buf, uint16_t n, uint8_t c)
{
    int16_t gefunden = -1;
    uint16_t i;
    for (i = 0U; i < n; i++)
    {
        if (buf[i] == c)
        {
            gefunden = (int16_t)i;
            break;          /* Schleife verlassen, aber ein Ausstieg */
        }
    }
    return gefunden;
}
\end{verbatim}
Jede Beanstandung zählt, weil sie eine \emph{reale} Fehlklasse abschneidet: Die fehlenden
Klammern haben schon tödliche Fehler verursacht (der berühmte ,,goto fail``-Bug), die
mehreren Ausstiege erschweren den Nachweis, dass jede Ressource freigegeben wird, und die
unklaren Typen machen das Verhalten compilerabhängig --- unzulässig, wenn man \emph{beweisen}
muss, dass es überall gleich und richtig ist. Sicherheit ist die Summe solcher kleinen,
langweiligen Disziplinen.
\end{loesung}

Mit der funktionalen Sicherheit haben wir den anspruchsvollsten Maßstab an Firmware
angelegt. Von der blinkenden LED im Prolog bis zum beweisbar sicheren Steuergerät spannt
sich nun der ganze Bogen dieses Buches. Was bleibt, ist das Üben --- und dafür versammelt
der Anhang eine große Sammlung von Aufgaben samt ausgearbeiteten Lösungen, Teil für Teil.
