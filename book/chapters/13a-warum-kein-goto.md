# 13a Warum (fast) kein `goto`

\epigraph{„Ein Sprung ins Ungewisse ist kein Weg, sondern ein Sturz.“}{--- Mammut}

Kaum ein Schlüsselwort hat so viel Streit entfacht wie `goto`. Es springt
unmittelbar an eine beliebige Marke im Code --- ohne Schleife, ohne Funktion, ohne
Bedingungsrahmen. C hat es geerbt, viele Lehrer verteufeln es, und doch taucht es in
hochwertigem Systemcode gelegentlich auf. Dieses kurze Kapitel klärt, *warum* man es
meidet, *wann* die eine legitime Ausnahme gilt --- und was man stattdessen schreibt.

## Der Sündenfall: Spaghetti-Code

Im Jahr 1968 schrieb Edsger Dijkstra einen berühmten Brief mit dem Titel *„Go To
Statement Considered Harmful“*. Sein Argument war nicht Geschmack, sondern
Nachvollziehbarkeit: Ein Programm voller Sprünge wird zu einem Geflecht, dessen
Ablauf niemand mehr im Kopf behält. Man nennt es *Spaghetti-Code* --- die
Programmlinie windet sich wie Nudeln auf dem Teller.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=6mm,
  zs/.style={draw=pickyGray, rounded corners=2pt, fill=codeBg, minimum width=20mm,
             minimum height=7mm, align=center},
  arr/.style={-{Stealth[length=1.6mm]}, pickyGray, line width=0.6pt},
  bad/.style={-{Stealth[length=1.6mm]}, pickyAccentD, line width=0.7pt}]
  % links: strukturiert
  \node[zs] (a1) {A};
  \node[zs, below=of a1] (a2) {B};
  \node[zs, below=of a2] (a3) {C};
  \node[zs, below=of a3] (a4) {D};
  \draw[arr] (a1)--(a2); \draw[arr] (a2)--(a3); \draw[arr] (a3)--(a4);
  \node[pickyAccent, font=\scriptsize, below=2mm of a4] {strukturiert};
  % rechts: goto-Wirrwarr
  \node[zs, right=34mm of a1] (b1) {A};
  \node[zs, below=of b1] (b2) {B};
  \node[zs, below=of b2] (b3) {C};
  \node[zs, below=of b3] (b4) {D};
  \draw[bad] (b1) to[bend left=55] (b3);
  \draw[bad] (b3) to[bend left=55] (b2);
  \draw[bad] (b2) to[bend right=70] (b4);
  \draw[bad] (b4) to[bend left=75] (b1);
  \node[pickyAccentD, font=\scriptsize, below=2mm of b4] {\texttt{goto}-Wirrwarr};
\end{tikzpicture}
\caption{Links folgt der Blick dem Ablauf; rechts verliert er sich --- derselbe Code, zwei Lesbarkeiten.}
\end{figure}

C gibt uns die *strukturierten* Werkzeuge, um `goto` fast immer zu ersetzen: `if`,
`while`, `for`, `switch`, `break`, `continue`, `return`. Mit ihnen hat jeder
Kontrollfluss eine klare Form --- ein Blockanfang, ein Blockende, kein Sprung quer
hindurch. Wer diese Werkzeuge beherrscht (Kapitel 13), braucht `goto` für den
*normalen* Ablauf nie.

## Was `goto` in der Firmware besonders gefährlich macht

In der eingebetteten Welt kommt ein zweiter Grund hinzu. Firmware lebt lange und wird
von vielen gepflegt (Kapitel 45). Ein Sprung, der heute noch überschaubar wirkt, wird
beim nächsten Umbau zur Falle: Man fügt zwischen Marke und Sprung eine Variable ein,
die nun manchmal uninitialisiert ist; oder man springt über eine Freigabe hinweg und
hinterlässt eine halb aufgebaute Hardware. `goto` umgeht die schützenden Grenzen der
Blöcke --- und genau diese Grenzen sind es, die uns vor solchen Fehlern bewahren.

\begin{hinweis}[\texttt{goto} springt nicht über alles hinweg --- aber über genug]
In C darf \texttt{goto} nur \emph{innerhalb} einer Funktion springen, nie in eine
andere hinein oder aus ihr heraus. Das zähmt den schlimmsten Missbrauch. Aber es
springt munter über Variablendeklarationen, über \texttt{if}-Zweige und aus
Schleifen heraus --- weit genug, um Verwirrung zu stiften. Die Grenze schützt vor dem
Äußersten, nicht vor dem Alltäglichen.
\end{hinweis}

## Die eine legitime Ausnahme: aufgeräumter Rücksprung

Und doch --- ehrlich bleibt ehrlich --- gibt es einen Fall, in dem erfahrene
C-Entwickler `goto` bewusst einsetzen: das *zentrale Aufräumen* beim Fehlerausstieg.
Hat eine Funktion mehrere Ressourcen nacheinander belegt und muss bei einem Fehler
*alle schon belegten* wieder freigeben, führt `goto` zu klarerem Code als tief
geschachtelte `if`:

```c
int sensor_lesen(ergebnis_t *out) {
    if (bus_anfordern() != OK)   return -1;        /* nichts zu räumen */

    if (sensor_wecken() != OK)   goto fehler_bus;  /* Bus wieder frei */
    if (messung_starten() != OK) goto fehler_wach; /* Sensor schlafen + Bus */

    if (messung_lesen(out) != OK) goto fehler_wach;

    sensor_schlafen();
    bus_freigeben();
    return 0;

fehler_wach:
    sensor_schlafen();
fehler_bus:
    bus_freigeben();
    return -1;
}
```

Hier springt `goto` stets *vorwärts* und *nach unten*, an einen Aufräumblock, der die
Freigaben in umgekehrter Reihenfolge abarbeitet. Dieses Muster --- bekannt aus dem
Linux-Kern und aus solider Firmware --- ist lesbar, weil die Sprünge alle *in eine
Richtung* zeigen und *einem* Zweck dienen. Es ist die Ausnahme, die die Regel
bestätigt.

\begin{hinweis}[Die Regel hinter der Ausnahme]
Woran erkennt man das \emph{gute} \texttt{goto}? An drei Eigenschaften: Es springt
nur \textbf{vorwärts} (nie zurück --- Rücksprünge sind verkappte Schleifen und gehören
als solche geschrieben), es springt nur zu \textbf{Aufräum-Marken} am Funktionsende,
und es dient dem \textbf{Fehlerausstieg}, nicht dem normalen Ablauf. Fehlt eine dieser
Eigenschaften, ist es das schlechte \texttt{goto} --- und dann gibt es fast immer eine
strukturierte Form, die klarer ist.
\end{hinweis}

## Die strukturierte Alternative

Wo man `goto` scheut, hilft oft, den Code in eine *eigene Funktion* zu ziehen: Dann
wird aus „springe ans Ende und räume auf“ ein schlichtes `return`, und der Aufrufer
räumt auf. Oder man kehrt die Logik um und prüft die Vorbedingungen zuerst (*früher
Ausstieg*), sodass der eigentliche Pfad geradlinig bleibt. In fast allen Fällen des
*normalen* Ablaufs ist eine dieser Formen klarer als jeder Sprung.

\begin{aufgabe}[Ein \texttt{goto} auflösen]
Gegeben eine verschachtelte Schleife, die über ein 2D-Feld läuft und beim ersten
Treffer per \texttt{goto raus;} aus \emph{beiden} Schleifen springt. Schreiben Sie sie
ohne \texttt{goto} --- einmal mit einer Flagge, einmal durch Auslagern in eine Funktion
mit \texttt{return}. Welche Fassung ist lesbarer, und warum ist der Ausstieg aus
mehreren Schleifen überhaupt der häufigste ehrliche Wunsch nach \texttt{goto}?
\end{aufgabe}

\begin{loesung}
Mit Flagge wird es umständlich: Man braucht eine Variable \texttt{gefunden}, prüft sie
in \emph{beiden} Schleifenbedingungen und bricht zweimal ab --- viel Rauschen für eine
einfache Absicht. Die \textbf{Funktionsfassung} ist klar überlegen: Man kapselt die
Doppelschleife in \texttt{int suchen(...)}, und das \texttt{return} beim Treffer
verlässt alle Schleifen auf einmal, ganz natürlich. Genau das ist der Kern: C hat kein
\texttt{break} über mehrere Ebenen, und dieser Mangel ist der häufigste redliche Grund,
nach \texttt{goto} zu greifen. Die bessere Antwort ist fast immer: \emph{Mach eine
Funktion daraus.} Dann ersetzt ein sauberes \texttt{return} den Sprung, und der Code
gewinnt zugleich einen Namen für das, was er tut.
\end{loesung}

`goto` ist also kein Teufelswerk, aber ein Werkzeug für genau eine Nische --- und ein
Warnsignal überall sonst. Mit diesem Blick für sauberen Kontrollfluss wenden wir uns
dem nächsten Grundpfeiler zu: Was genau geschieht eigentlich, wenn eine Funktion eine
andere aufruft? Dem Funktionsaufruf, Schritt für Schritt bis auf den Stapel.
