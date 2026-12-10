# 7 Die Picky-IDE einrichten

\epigraph{„Die halbe Arbeit ist getan, wenn die Werkbank aufgeräumt ist.“}{--- Mammut}

Genug der Theorie für einen Augenblick --- in diesem Kapitel wird gearbeitet. Wir
richten die Picky-Extension ein, bringen die Toolchains an ihren Platz und machen
alles bereit, damit im nächsten Kapitel der erste eigene Build gelingt. Wer die
vorangegangenen Kapitel gelesen hat, weiß nun, *was* dabei im Hintergrund geschieht;
jetzt sorgen wir dafür, dass es auch geschieht.

## Was Picky ist --- und was nicht

Picky ist eine Erweiterung für Visual Studio Code, die drei Dinge bündelt, die man
sonst mühsam von Hand verbinden müsste: das *Bauen* (Aufruf der richtigen
Compiler-Kette), das *Flashen* (Übertragen auf den Chip) und das *Debuggen* (im
Simulator oder über GDB). Dazu kommt ein *Konfigurator* für die Hardware und eine
portable *HAL*, über die Sie dieselben Funktionen auf allen Familien nutzen.

Was Picky bewusst *nicht* ist: keine Kopie von Microchips MPLAB-X. Picky
installiert keine Compiler für Sie und versteckt die Werkzeuge nicht hinter einer
undurchschaubaren Fassade. Es setzt auf vorhandene, frei beziehbare Toolchains auf
und macht sie in VS Code bequem bedienbar --- ganz im Geist dieses Buches, das die
Maschine zeigen und nicht verbergen will.

\begin{hinweis}[Die Voraussetzung]
Picky braucht \textbf{Visual Studio Code} und mindestens \emph{eine} installierte
Toolchain. Fürs Lernen genügt die freie 8-Bit-Kette (SDCC + gputils + gpsim); für
16-/32-Bit kommen Microchips XC16 bzw.\ XC32 hinzu. Die Extension prüft beim Start,
was vorhanden ist, und meldet den Status --- Sie müssen nichts raten.
\end{hinweis}

## Die Toolchains bereitstellen

Die Compiler leben außerhalb von Picky. Es gibt zwei gängige Wege, sie zu
installieren: systemweit (mit Administratorrechten) oder lokal im eigenen
Benutzerverzeichnis. Für dieses Buch haben wir bewusst den lokalen Weg gewählt ---
alles unter einem Ordner wie `~/opt`, ohne Root-Rechte. Das hält das System sauber
und macht die Einrichtung nachvollziehbar.

- **Freie 8-Bit-Kette:** SDCC (mit aktiviertem PIC-Port --- Achtung, manche
  Distributionspakete liefern ihn *nicht* mit und müssen durch einen eigenen Build
  ersetzt werden), dazu die *gputils* und der Simulator *gpsim*.
- **XC16** für PIC24/dsPIC und **XC32** für PIC32: Microchips Installer legen die
  Compiler in ein Verzeichnis Ihrer Wahl. Beide bringen ihre GCC-Werkzeuge mit.

\begin{hinweis}[Zwei Stolpersteine, die wir für Sie kennen]
Beim Einrichten der Beispiele dieses Projekts sind zwei Fallen aufgetaucht, die
viele Stunden kosten können:
\begin{itemize}
  \item \textbf{XC16} wendet das Geräte-Linkerskript (\texttt{.gld}) nicht immer
    automatisch an. Fehlt es, bleiben die Register-Symbole (\texttt{\_TRISB} und
    Verwandte) beim Linken unaufgelöst. Picky sucht das passende \texttt{.gld} und
    übergibt es mit \texttt{-T}.
  \item \textbf{XC32} bringt Geräteköpfe und Linkerskripte nicht mehr selbst mit,
    sondern verlangt ein \emph{Device Family Pack} (DFP), das mit \texttt{-mdfp=}
    benannt werden muss. Picky findet das installierte DFP automatisch.
\end{itemize}
Sie müssen beides nicht mehr herausfinden --- Picky erledigt es. Aber zu
\emph{wissen}, dass es existiert, hilft, wenn eine Meldung doch einmal darauf
hindeutet.
\end{hinweis}

## Picky kennenlernen: die Seitenleiste

Nach der Installation der Extension erscheint in der Aktivitätsleiste am linken
Rand ein neues Symbol --- ein kleiner Chip mit leuchtender LED. Ein Klick öffnet die
*Picky-Seitenleiste* mit den wichtigsten Aktionen als Knöpfe:

- **Neues Projekt anlegen** --- erzeugt die Grundstruktur samt `main.c`, der
  HAL-Bibliothek und den Projektdateien.
- **Compiler & Ziel-MCU wählen** --- die zentrale Entscheidung: welche Familie,
  welcher Chip, welcher Übersetzer.
- **Hardware-Konfigurator** --- eine grafische Oberfläche für Taktquelle,
  Config-Bits und Peripherie.
- **Build**, **Flash**, **Code prüfen** --- die täglichen Handgriffe.
- **Toolchain-Status** --- zeigt, welche Werkzeuge Picky gefunden hat.

Beginnen Sie mit *Toolchain-Status*. Steht dort für mindestens eine Kette ein
grünes „gefunden“, ist alles bereit. Fehlt alles, führt der Weg zurück zum
vorigen Abschnitt.

## Ein Projekt anlegen

Legen wir ein Projekt an. *Neues Projekt anlegen* fragt nach einem Namen und
richtet eine Struktur ein, die ungefähr so aussieht:

```text
mein-projekt/
  main.c                 dein Programm
  lib/picky-hal/         die portable HAL (Kopie)
  .picky/                Konfiguration (Compiler, MCU, Config-Bits)
  .vscode/               Tasks und IntelliSense
```

Die HAL wird als *Kopie* ins Projekt gelegt, nicht nur verlinkt --- so bleibt Ihr
Projekt in sich geschlossen und unabhängig von der installierten Extension. Das
`main.c` enthält bereits das vertraute Blink-Gerüst aus dem Prolog, bereit zum
ersten Build.

\begin{hinweis}[Konfiguration als Datei]
Alles, was Picky über Ihr Projekt weiß --- Compiler, Ziel-MCU, Config-Bits ---,
liegt als lesbare Datei unter \texttt{.picky/}. Das ist Absicht: Die Konfiguration
gehört zu Ihrem Projekt, lässt sich versionieren und mit anderen teilen. Kein
verstecktes Wissen in einer Datenbank, das beim nächsten Rechner verloren geht.
\end{hinweis}

## Compiler und Ziel-MCU wählen

Der wichtigste Einrichtungsschritt ist die Wahl von *Compiler & Ziel-MCU*. Picky
führt Sie durch zwei Entscheidungen:

1. **Welcher Compiler?** SDCC, XC8, XC16 oder XC32 --- je nach Familie und dem, was
   installiert ist.
2. **Welche MCU?** Aus einer Liste bekannter Geräte, etwa `PIC16F877A`,
   `dsPIC33FJ128MC802` oder `PIC32MX795F512L`.

Picky sorgt dafür, dass beides zusammenpasst: Zu einem PIC32 bietet es nur XC32 an,
zu einem PIC16 nur SDCC oder XC8. Diese Paarung landet in `.picky/`, und von da an
weiß jeder Build, jeder Flash und jede Code-Prüfung, für welchen Chip er arbeitet.

\begin{werkstatt}[Erst messen, dann bauen]
Richten Sie jetzt ein Projekt für den Chip ein, den Sie zur Hand haben (oder,
ohne Hardware, für den \texttt{PIC16F877A} im Simulator). Gehen Sie die Kette ab:

\begin{enumerate}
  \item \emph{Toolchain-Status} --- ist die passende Kette grün?
  \item \emph{Neues Projekt anlegen} --- entsteht die Struktur oben?
  \item \emph{Compiler \& Ziel-MCU wählen} --- steht Ihre Wahl danach in \texttt{.picky/}?
  \item Öffnen Sie \texttt{main.c}. Erkennen Sie das Blink-Gerüst aus dem Prolog wieder?
\end{enumerate}

Wenn alle vier Punkte sitzen, ist Ihre Werkbank eingerichtet. Im nächsten Kapitel
drücken wir zum ersten Mal auf \emph{Build} --- und sehen zu, wie aus dem Gerüst
eine lauffähige \texttt{.hex} wird.
\end{werkstatt}

Die Werkbank steht, die Werkzeuge sind gefunden, das erste Projekt ist angelegt.
Alles ist bereit für den Moment, auf den der ganze erste Teil hingearbeitet hat:
den ersten eigenen Build. Blättern wir um.
