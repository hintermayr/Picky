# 62 Netzwerk und Socket-Programmierung

\epigraph{„Ein Chip, der ins Netz spricht, ist nicht mehr allein auf der Welt --- das ändert alles, auch die Gefahren.“}{--- Mammut}

Am weitesten reicht die letzte Schnittstelle: das Netzwerk. Ein Mikrocontroller, der
TCP/IP spricht, wird vom isolierten Gerät zum Teilnehmer des Internets --- er meldet
Messwerte an einen Server, empfängt Befehle, zeigt eine kleine Weboberfläche. Die größeren
PICs (vor allem der PIC32 mit eingebautem Ethernet-MAC) und viele Zusatzbausteine machen
das möglich. Dieses Kapitel erklärt, wie aus dem knappen Chip ein Netzwerkknoten wird und
wie man ihn über *Sockets* programmiert --- dieselbe Abstraktion wie auf dem großen
Rechner, nur sparsamer.

## Der Stapel: Schichten über Schichten

Netzwerkkommunikation ist in *Schichten* organisiert, die aufeinander aufbauen --- jede
kümmert sich um eine Frage und verlässt sich auf die darunter. Für den Mikrocontroller
zählen vier:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=3mm,
  lay/.style={draw=pickyAccent, line width=0.8pt, minimum width=52mm, minimum height=10mm,
              align=center},
  app/.style={lay, fill=pickyAccent!16},
  mid/.style={lay, fill=codeBg},
  phy/.style={lay, fill=white}]
  \node[app] (a) {\textbf{Anwendung} \;:\; HTTP, MQTT, Ihr Protokoll};
  \node[mid, below=of a] (t) {\textbf{Transport} \;:\; TCP (sicher) / UDP (schnell)};
  \node[mid, below=of t] (n) {\textbf{Internet} \;:\; IP (Adressen, Routing)};
  \node[phy, below=of n] (l) {\textbf{Verbindung} \;:\; Ethernet / WLAN (MAC)};
  \node[pickyGray, right=4mm of a, font=\scriptsize] {\emph{was} gesagt wird};
  \node[pickyGray, right=4mm of t, font=\scriptsize] {\emph{zuverlässig?}};
  \node[pickyGray, right=4mm of n, font=\scriptsize] {\emph{wohin?}};
  \node[pickyGray, right=4mm of l, font=\scriptsize] {\emph{über welchen Draht?}};
\end{tikzpicture}
\caption{Der Netzwerkstapel: Jede Schicht löst eine Frage und reicht den Rest nach unten. Ein Socket sitzt oben auf TCP oder UDP.}
\end{figure}

Oben steht *Ihre Anwendung* (etwa HTTP für eine Webseite). Darunter sorgt *TCP* für eine
zuverlässige, geordnete Verbindung (jedes Byte kommt an, in der richtigen Reihenfolge)
oder *UDP* für schnelle, ungesicherte Einzelpakete. *IP* findet mit Adressen den Weg durch
das Netz, und ganz unten überträgt *Ethernet* oder *WLAN* die rohen Bits.

## Zwei Wege zum Netz: Software-Stack oder Hardware-Stack

Ein winziger PIC hat nicht die Ressourcen, einen vollen TCP/IP-Stapel in Software zu
tragen --- der braucht Kilobytes RAM für Puffer und Verbindungszustände. Es gibt zwei
Auswege:

- **Software-Stack auf den Großen.** Ein PIC32 mit eingebautem Ethernet-MAC und
  reichlich RAM kann einen Stapel wie *lwIP* (,,lightweight IP``) ausführen --- eine
  schlanke, für Mikrocontroller gemachte TCP/IP-Umsetzung. Sie bietet eine
  socket-ähnliche Schnittstelle und läuft auch ohne Betriebssystem.
- **Hardware-Stack über SPI.** Für die kleineren Teile gibt es Bausteine, die den
  *ganzen* TCP/IP-Stapel in Silizium erledigen --- der bekannteste ist der WIZnet W5500.
  Der Mikrocontroller spricht mit ihm über SPI (Kapitel 57) und sagt nur noch: ,,öffne
  eine Verbindung, sende diese Bytes``. Alles Schwere --- Prüfsummen, erneutes Senden,
  Verbindungsverwaltung --- erledigt der Chip. So bekommt sogar ein PIC18 Netzwerk.

\begin{hinweis}[Netz heißt Angriffsfläche]
Sobald ein Gerät am Netz hängt, ist es \emph{erreichbar} --- auch für Unbefugte. Ein
Dienst, der Befehle ohne Prüfung annimmt, ist eine offene Tür. Für Firmware am Netz
gelten darum die Regeln der defensiven Firmware (Kapitel 43) doppelt: jede Eingabe als
feindlich behandeln, Puffergrenzen bewachen, keine Geheimnisse im Klartext. Ein
ungesicherter Mikrocontroller im Internet wird binnen Stunden gefunden und missbraucht.
Netz ist Macht --- und Macht verlangt Vorsicht.
\end{hinweis}

## Die Socket-Abstraktion

Ein *Socket* ist der Endpunkt einer Netzwerkverbindung --- ein ,,Hörer`` oder ,,Sprecher``,
den man öffnet, benutzt und schließt, fast wie eine Datei. Die klassische BSD-Socket-API
(die lwIP nachbildet) kennt für einen TCP-*Server* diese Schritte:

```c
/* vereinfachter TCP-Echo-Server mit einer socket-ähnlichen API (z.B. lwIP) */
int s = socket(AF_INET, SOCK_STREAM, 0);   /* 1) Socket erzeugen (TCP) */
bind(s, &meine_adresse, port 80);          /* 2) an Port 80 binden     */
listen(s, 1);                              /* 3) auf Verbindungen hören */

for (;;) {
    int c = accept(s, &gegenstelle);       /* 4) wartet, bis sich wer verbindet */
    uint8_t puffer[128];
    int n = recv(c, puffer, sizeof puffer);/* 5) empfangen            */
    if (n > 0) {
        send(c, puffer, n);                /* 6) dasselbe zurücksenden */
    }
    close(c);                              /* 7) Verbindung schließen  */
}
```

Lesen Sie es als sieben Schritte: *erzeugen, binden, hören, annehmen, empfangen, senden,
schließen*. Ein *Client* (der sich *verbindet*) tauscht `bind`/`listen`/`accept` gegen ein
einziges `connect(s, &ziel, port)` und sendet dann los. Das ist dieselbe Denkweise wie auf
jedem großen Rechner --- nur dass hier jeder Puffer gezählt und jedes Byte RAM bedacht
sein will.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=7mm,
  st/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
             minimum width=22mm, minimum height=8mm, align=center},
  arr/.style={-{Stealth[length=1.8mm]}, pickyGray, line width=0.7pt}]
  \node[st] (cr) {socket()};
  \node[st, right=of cr] (bi) {bind()};
  \node[st, right=of bi] (li) {listen()};
  \node[st, right=of li] (ac) {accept()};
  \node[st, below=9mm of ac] (rc) {recv()};
  \node[st, left=of rc] (sn) {send()};
  \node[st, left=of sn] (cl) {close()};
  \draw[arr] (cr)--(bi); \draw[arr] (bi)--(li); \draw[arr] (li)--(ac);
  \draw[arr] (ac)--(rc); \draw[arr] (rc)--(sn); \draw[arr] (sn)--(cl);
  \draw[arr] (cl.south) to[out=-90,in=-90] (ac.south);
\end{tikzpicture}
\caption{Der Lebenslauf eines TCP-Servers: einmal einrichten (oben), dann je Verbindung annehmen, reden, schließen --- und wieder annehmen.}
\end{figure}

## TCP oder UDP --- die Grundentscheidung

Wie bei so vielem gibt es keinen Sieger, nur eine Wahl:

- **TCP** garantiert, dass jedes Byte ankommt, in der richtigen Reihenfolge, ohne
  Duplikate --- um den Preis von Verwaltungsaufwand (Verbindungsaufbau, Bestätigungen,
  erneutes Senden) und mehr RAM. Richtig für Weboberflächen, Firmware-Updates,
  Konfiguration --- alles, wo *kein* Byte fehlen darf.
- **UDP** feuert einzelne Pakete ohne Garantie ab --- sie können verloren gehen oder in
  falscher Reihenfolge ankommen. Dafür ist es schlank und schnell. Richtig für
  periodische Messwerte, wo ein verlorenes Paket nicht schlimm ist (der nächste kommt
  gleich) und wo Verbindungsaufbau nur stören würde.

\begin{aufgabe}[Einen Sensorknoten ans Netz bringen]
Ein Temperatursensor soll seinen Messwert jede Sekunde an einen Server melden und auf
Abruf die letzten Werte als kleine Webseite zeigen. Welche Transportart wählen Sie für
(a) das periodische Melden und (b) die Webseite --- und warum? Und: Warum ist es klüger,
dass der Knoten die Messwerte aktiv \emph{sendet} (Client), statt dass der Server sie
\emph{abfragt} (den Knoten als Server), wenn der Knoten hinter einem Heimrouter sitzt?
\end{aufgabe}

\begin{loesung}
\textbf{(a) Periodisches Melden: UDP.} Ein verlorener Sekundenwert ist belanglos --- der
nächste kommt sofort. UDP spart Verbindungsaufwand und RAM, ideal für einen steten Strom
kurzer Werte. \textbf{(b) Webseite: TCP.} HTTP verlangt, dass die Seite \emph{vollständig}
und \emph{in Ordnung} ankommt --- ein fehlendes Byte zerstört sie. Hier ist TCPs Garantie
jeden Aufwand wert. \textbf{Client statt Server:} Ein Knoten hinter einem Heimrouter ist
von außen \emph{nicht erreichbar} --- der Router (NAT) lässt nur Verbindungen durch, die
von innen aufgebaut wurden. Fragte der Server den Knoten ab, käme er nicht hindurch. Baut
der Knoten die Verbindung \emph{selbst} auf (als Client zum Server), öffnet der Router den
Rückweg automatisch. Darum ist ,,das Gerät meldet sich beim Server`` das Grundmuster fast
jedes vernetzten Sensors (,,phone home``) --- und zugleich das sicherere, weil der Knoten
keinen offenen Port ins Internet zeigt.
\end{loesung}

Mit dem Netzwerk endet die große Rundreise durch die Schnittstellen --- von zwei Drähten
seriell bis zum weltweiten Internet. Wir haben die Peripherie nun nicht nur benutzt,
sondern bis auf Flanke, Rahmen und Schicht verstanden. Im nächsten Teil steigen wir noch
tiefer: unter das C selbst, zum Assembler und zu der Frage, wie der Compiler aus unseren
Zeilen überhaupt Maschinenbefehle macht.
