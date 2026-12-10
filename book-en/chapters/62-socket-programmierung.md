# 62 Network and Socket Programming

\epigraph{“A chip that speaks into the net is no longer alone in the world --- that changes everything, the dangers too.”}{--- Mammut}

Farthest reaches the last interface: the network. A microcontroller that speaks
TCP/IP becomes, from an isolated device, a participant of the internet --- it
reports measured values to a server, receives commands, shows a small web
interface. The larger PICs (above all the PIC32 with a built-in Ethernet MAC)
and many add-on parts make that possible. This chapter explains how the scarce
chip becomes a network node and how one programs it over *sockets* --- the same
abstraction as on the big machine, only more frugal.

## The stack: layers upon layers

Network communication is organized in *layers* that build upon one another ---
each takes care of one question and relies on the one beneath. For the
microcontroller four count:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=3mm,
  lay/.style={draw=pickyAccent, line width=0.8pt, minimum width=52mm, minimum height=10mm,
              align=center},
  app/.style={lay, fill=pickyAccent!16},
  mid/.style={lay, fill=codeBg},
  phy/.style={lay, fill=white}]
  \node[app] (a) {\textbf{Application} \;:\; HTTP, MQTT, your protocol};
  \node[mid, below=of a] (t) {\textbf{Transport} \;:\; TCP (reliable) / UDP (fast)};
  \node[mid, below=of t] (n) {\textbf{Internet} \;:\; IP (addresses, routing)};
  \node[phy, below=of n] (l) {\textbf{Link} \;:\; Ethernet / WLAN (MAC)};
  \node[pickyGray, right=4mm of a, font=\scriptsize] {\emph{what} is said};
  \node[pickyGray, right=4mm of t, font=\scriptsize] {\emph{reliably?}};
  \node[pickyGray, right=4mm of n, font=\scriptsize] {\emph{where to?}};
  \node[pickyGray, right=4mm of l, font=\scriptsize] {\emph{over which wire?}};
\end{tikzpicture}
\caption{The network stack: each layer solves one question and hands the rest downward. A socket sits on top of TCP or UDP.}
\end{figure}

At the top stands *your application* (say HTTP for a web page). Beneath it *TCP*
provides a reliable, ordered connection (every byte arrives, in the right order)
or *UDP* fast, unsecured single packets. *IP* finds the way through the net with
addresses, and right at the bottom *Ethernet* or *WLAN* transmits the raw bits.

## Two ways to the net: software stack or hardware stack

A tiny PIC does not have the resources to carry a full TCP/IP stack in software
--- it needs kilobytes of RAM for buffers and connection states. There are two
ways out:

- **Software stack on the big ones.** A PIC32 with a built-in Ethernet MAC and
  ample RAM can run a stack like *lwIP* ("lightweight IP") --- a lean TCP/IP
  implementation made for microcontrollers. It offers a socket-like interface and
  runs even without an operating system.
- **Hardware stack over SPI.** For the smaller parts there are devices that
  handle the *whole* TCP/IP stack in silicon --- the best-known is the WIZnet
  W5500. The microcontroller speaks with it over SPI (Chapter 57) and only says
  anymore: "open a connection, send these bytes." Everything heavy --- checksums,
  retransmission, connection management --- the chip handles. Thus even a PIC18
  gets a network.

\begin{hinweis}[Net means attack surface]
As soon as a device hangs on the net, it is \emph{reachable} --- for the
unauthorized too. A service that accepts commands without checking is an open
door. For firmware on the net, the rules of defensive firmware (Chapter 43)
therefore apply doubly: treat every input as hostile, guard buffer boundaries, no
secrets in plaintext. An unsecured microcontroller on the internet is found and
abused within hours. The net is power --- and power demands caution.
\end{hinweis}

## The socket abstraction

A *socket* is the endpoint of a network connection --- a "listener" or "speaker"
that one opens, uses, and closes, almost like a file. The classic BSD socket API
(which lwIP reconstructs) knows, for a TCP *server*, these steps:

```c
/* simplified TCP echo server with a socket-like API (e.g. lwIP) */
int s = socket(AF_INET, SOCK_STREAM, 0);   /* 1) create socket (TCP) */
bind(s, &meine_adresse, port 80);          /* 2) bind to port 80     */
listen(s, 1);                              /* 3) listen for connections */

for (;;) {
    int c = accept(s, &gegenstelle);       /* 4) waits until someone connects */
    uint8_t puffer[128];
    int n = recv(c, puffer, sizeof puffer);/* 5) receive              */
    if (n > 0) {
        send(c, puffer, n);                /* 6) send the same back   */
    }
    close(c);                              /* 7) close the connection */
}
```

Read it as seven steps: *create, bind, listen, accept, receive, send, close*. A
*client* (that *connects*) exchanges `bind`/`listen`/`accept` for a single
`connect(s, &ziel, port)` and then sends away. That is the same way of thinking
as on every big machine --- only that here every buffer wants to be counted and
every byte of RAM considered.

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
\caption{The life cycle of a TCP server: set up once (top), then per connection accept, talk, close --- and accept again.}
\end{figure}

## TCP or UDP --- the basic decision

As with so much, there is no winner, only a choice:

- **TCP** guarantees that every byte arrives, in the right order, without
  duplicates --- at the price of management overhead (connection setup,
  acknowledgments, retransmission) and more RAM. Right for web interfaces,
  firmware updates, configuration --- everything where *no* byte may be missing.
- **UDP** fires off single packets without guarantee --- they can be lost or
  arrive in the wrong order. For that it is lean and fast. Right for periodic
  measured values, where a lost packet is not bad (the next comes right away) and
  where connection setup would only be a nuisance.

\begin{aufgabe}[Bring a sensor node onto the net]
A temperature sensor is to report its measured value to a server every second
and, on demand, show the last values as a small web page. Which transport type do
you choose for (a) the periodic reporting and (b) the web page --- and why? And:
why is it smarter for the node to actively \emph{send} the measured values
(client) instead of the server \emph{polling} them (the node as server), when the
node sits behind a home router?
\end{aufgabe}

\begin{loesung}
\textbf{(a) Periodic reporting: UDP.} A lost per-second value is irrelevant ---
the next comes immediately. UDP saves connection overhead and RAM, ideal for a
steady stream of short values. \textbf{(b) Web page: TCP.} HTTP demands that the
page arrive \emph{completely} and \emph{in order} --- a missing byte destroys it.
Here TCP's guarantee is worth every effort. \textbf{Client instead of server:} a
node behind a home router is \emph{not reachable} from outside --- the router
(NAT) lets through only connections that were built up from inside. If the server
polled the node, it would not get through. If the node builds up the connection
\emph{itself} (as a client to the server), the router opens the return path
automatically. That is why "the device reports to the server" is the basic
pattern of almost every networked sensor ("phone home") --- and at the same time
the safer one, because the node shows no open port to the internet.
\end{loesung}

With the network ends the great round trip through the interfaces --- from two
serial wires to the worldwide internet. We have now not only used the peripherals
but understood them down to edge, frame, and layer. In the next part we descend
still deeper: beneath C itself, to assembler and to the question of how the
compiler makes machine instructions out of our lines in the first place.
