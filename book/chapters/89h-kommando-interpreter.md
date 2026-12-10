\part{Werkzeugkasten: wiederkehrende Techniken}

# 89h Ein Kommando-Interpreter für die Konsole

\epigraph{„Eine serielle Konsole ist das Cockpit des Geräts --- und ein Kommando-Interpreter ihr Steuerknüppel.“}{--- Mammut}

Fast jedes Gerät bekommt früher oder später eine serielle Konsole (Kapitel 36): einen Weg, über
UART oder USB-CDC Befehle einzutippen und Antworten zu lesen --- zum Konfigurieren, zum Prüfen am
Band, zur Fehlersuche. Das Herz dieser Konsole ist ein *Kommando-Interpreter*: Er sammelt
eingehende Zeichen zu einer Zeile, zerlegt sie in Befehl und Argumente und ruft die passende
Funktion. Dieses Kapitel baut einen solchen Interpreter --- klein, nichtblockierend und leicht
erweiterbar.

## Der Aufbau in drei Stufen

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=9mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=24mm, minimum height=9mm, fill=codeBg]
  \node[bx] (sammeln) {1. Sammeln\\Zeichen → Zeile};
  \node[bx, right=10mm of sammeln] (zerlegen) {2. Zerlegen\\Zeile → Wörter};
  \node[bx, right=10mm of zerlegen] (ausfuehren) {3. Ausführen\\Wort → Funktion};
  \draw[->, pickyGray] (sammeln) -- node[above, font=\scriptsize]{\textbackslash n} (zerlegen);
  \draw[->, pickyGray] (zerlegen) -- node[above, font=\scriptsize]{argv} (ausfuehren);
\end{tikzpicture}
\caption{Der Kommando-Interpreter in drei Stufen: Zeichen zu einer Zeile sammeln, die Zeile in Wörter zerlegen, zum ersten Wort die Funktion aufrufen.}
\end{figure}

## Stufe 1: Zeichen zu einer Zeile sammeln --- ohne zu blockieren

Die Zeichen treffen einzeln ein, oft über einen Interrupt (Kapitel 22) in einen Ringpuffer
(Kapitel 52). Der Interpreter holt sie im Hauptlauf heraus und hängt sie an eine Zeile, bis ein
Zeilenende kommt. *Niemals* wartet er blockierend auf das nächste Zeichen --- er kehrt zurück, wenn
gerade keines da ist, und versucht es beim nächsten Durchlauf erneut:

```c
static char zeile[64];
static uint8_t len = 0;

/* bei jedem Hauptschleifen-Durchlauf aufrufen; verarbeitet, was da ist */
void konsole_tick(void) {
    int c;
    while ((c = uart_lies_nichtblockierend()) >= 0) {  /* -1 = nichts da */
        if (c == '\n' || c == '\r') {
            zeile[len] = '\0';          /* Zeile abschließen */
            if (len > 0) { befehl_ausfuehren(zeile); }
            len = 0;                     /* für die nächste Zeile zurücksetzen */
        } else if (len < sizeof(zeile) - 1) {
            zeile[len++] = (char)c;      /* Zeichen anhängen, mit Grenzprüfung */
        }
        /* else: Zeile zu lang -> Zeichen verwerfen (kein Überlauf!) */
    }
}
```

\begin{hinweis}[Die Grenzprüfung ist nicht optional]
Die Bedingung \texttt{len < sizeof(zeile) - 1} ist das Wichtigste an dieser Funktion. Ohne sie
schreibt eine zu lange Eingabezeile über das Array-Ende hinaus --- ein klassischer
Pufferüberlauf, der benachbarte Variablen zerstört oder das Gerät zum Absturz bringt
(Kapitel 43, 72). Jede Eingabe von außen ist potenziell zu lang, zu kurz, oder enthält
Unerwartetes; defensive Firmware prüft \emph{immer} die Grenze, \emph{bevor} sie schreibt. Das
reservierte eine Byte (\texttt{-1}) ist für den abschließenden \texttt{'\textbackslash 0'}.
\end{hinweis}

## Stufe 2 und 3: Zerlegen und ausführen

Die fertige Zeile wird am Leerzeichen in Wörter zerlegt --- das erste ist der Befehl, die übrigen
sind Argumente. Dann sucht man den Befehl in einer *Tabelle* und ruft die hinterlegte Funktion.
Eine Tabelle statt einer langen \texttt{if}-Kette hält den Interpreter übersichtlich und leicht
erweiterbar:

```c
typedef void (*befehl_fn)(int argc, char *argv[]);
typedef struct { const char *name; befehl_fn fn; } befehl_t;

static const befehl_t tabelle[] = {
    { "led",  cmd_led  },     /* "led on" / "led off"        */
    { "temp", cmd_temp },     /* misst und gibt Temperatur   */
    { "ver",  cmd_ver  },     /* Firmware-Version ausgeben   */
};

void befehl_ausfuehren(char *zeile) {
    char *argv[8];
    int argc = zerlege(zeile, argv, 8);     /* an Leerzeichen trennen */
    if (argc == 0) { return; }
    for (unsigned i = 0; i < sizeof(tabelle)/sizeof(tabelle[0]); i++) {
        if (strcmp(argv[0], tabelle[i].name) == 0) {
            tabelle[i].fn(argc, argv);      /* Treffer: Funktion aufrufen */
            return;
        }
    }
    uart_schreibe("? unbekannter Befehl\r\n");
}
```

Einen neuen Befehl hinzuzufügen heißt jetzt: eine Funktion schreiben und eine Zeile in die Tabelle
eintragen --- der Interpreter selbst bleibt unberührt. Diese *Funktionszeiger-Tabelle* ist dasselbe
Muster, das auch Zustandsautomaten und Treiber-Schichten ordnet (Kapitel 51, 34).

\begin{aufgabe}[Den Interpreter härten]
Nennen Sie drei Arten von Fehleingaben, die der obige Interpreter überstehen muss, ohne
abzustürzen, und sagen Sie jeweils, welche Codestelle das leistet (oder leisten müsste).
\end{aufgabe}

\begin{loesung}
\textbf{(1) Eine zu lange Zeile} (mehr Zeichen als der Puffer fasst). Das fängt die Grenzprüfung
\texttt{len < sizeof(zeile) - 1} in Stufe 1 ab: Überzählige Zeichen werden verworfen, das Array
läuft nicht über. Ohne diese Prüfung gäbe es einen Pufferüberlauf. \textbf{(2) Eine leere Zeile}
(nur Enter gedrückt). Das fängt \texttt{if (len > 0)} in Stufe 1 und \texttt{if (argc == 0)} in
Stufe 3 ab --- ein leeres Kommando wird stillschweigend ignoriert, statt eine Funktion mit null
Argumenten in die Irre zu schicken. \textbf{(3) Ein unbekannter Befehl} (Tippfehler). Das fängt die
Schleife in Stufe 3 ab: Findet sie keinen Treffer in der Tabelle, gibt sie ,,unbekannter Befehl``
aus, statt irgendetwas Zufälliges zu tun. \textbf{Zusätzlich zu bedenken} (und im obigen Code noch
\emph{nicht} geleistet): zu \emph{viele} Argumente --- \texttt{zerlege} darf höchstens
\texttt{argv}-Einträge (hier 8) füllen und muss überzählige Wörter verwerfen, sonst überläuft das
\texttt{argv}-Array; und jede Befehls\emph{funktion} muss ihrerseits prüfen, ob sie genug Argumente
bekommen hat (\texttt{cmd\_led} braucht ein ,,on/off``, sonst fasst es ins Leere). Die Lehre: Ein
Interpreter verarbeitet \emph{ausschließlich} Eingaben von außen --- also muss jede seiner Stufen
misstrauisch sein. Robuste Konsolen sterben nicht an Tippfehlern (Kapitel 43).
\end{loesung}

Der Interpreter liest Befehle --- und ihre Argumente kommen als *Text*: die ,,500`` in
\texttt{pwm 500} ist eine Zeichenkette, keine Zahl. Bevor man damit rechnen kann, muss man Text in
Zahlen verwandeln und Zahlen wieder in Text --- und das, ohne das schwergewichtige \texttt{printf}.
Davon handelt das nächste Kapitel.
