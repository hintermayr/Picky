\part{Tools, Radio, and the Outside World}

# 89 Understanding USB: the universal plug

\epigraph{“USB is convenient for whoever uses it --- and awe-inspiring for whoever understands it.”}{--- Mammut}

Hardly any plug is as ubiquitous as USB. For the user it is simple: plug it in, it
runs. Beneath it, though, lies one of the most complex buses a firmware developer meets.
This chapter takes away the fear: it explains *how* USB thinks, and shows how to use it with a PIC
without writing the whole stack yourself.

## Why USB is different from UART & co.

UART, SPI, and I²C are *symmetric* enough that you master them in a few registers. USB is
different --- and for good reason: it is a *host-centric*, *enumerating*,
*class-based* bus.

- **Host-centric:** there is exactly one *host* (usually the PC) that controls everything. Devices
  (*devices*) never speak of their own accord; they answer only when the host asks. The PIC is
  as a rule the *device*.
- **Enumeration (*enumeration*):** on plugging in, the host interrogates the device: *who are you, what
  can you do?* The device answers with *descriptors* --- data structures that describe manufacturer, product
  , and capabilities. Only afterwards is it usable.
- **Classes:** instead of needing a separate driver for each device, the host knows
  *device classes* --- CDC (serial port), HID (keyboard/mouse), MSC (mass storage). If a device
  reports as a class device, the host uses its *already present* driver.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=7mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=26mm, minimum height=9mm, fill=codeBg]
  \node[bx] (host) {Host (PC)\\asks \& controls};
  \node[bx, right=22mm of host] (dev) {Device (PIC)\\answers};
  \draw[->, pickyAccentD, thick] (host.north east) to[bend left=20] node[above, font=\scriptsize]{\emph{Who are you?}} (dev.north west);
  \draw[->, pickyGray, thick] (dev.south west) to[bend left=20] node[below, font=\scriptsize]{descriptors} (host.south east);
\end{tikzpicture}
\caption{USB is host-centric: the host asks, the device answers with descriptors. Never does the device begin the conversation.}
\end{figure}

## Endpoints and transfers

Within a device the data traffic runs over *endpoints* --- numbered “mailboxes”, one each
for a direction. Endpoint 0 is reserved for control (the enumeration); further
endpoints carry the payload. USB knows four transfer types, and the choice shapes the behaviour:

- **Control** --- short control/configuration commands (endpoint 0).
- **Bulk** --- large amounts of data without a time guarantee, but with error correction (printer, storage).
- **Interrupt** --- small amounts of data with a guaranteed *maximum* latency (mouse, keyboard).
- **Isochronous** --- a steady data stream with a time guarantee, but *without* retransmission (audio, video).

\begin{hinweis}[Do not write the USB stack yourself]
The enumeration, the descriptors, the timing of the endpoints --- to implement all of that
correctly and robustly is weeks of work and a source of endless bugs. \emph{Do not do it.} Microchip
delivers ready-made, proven USB stacks (in the MCC/Harmony framework) for the PICs with USB peripheral. Your
task is to choose the \emph{class} (usually CDC) and fill the descriptors with your manufacturer/
product details --- the rest the stack handles. This is no advice of laziness, but
engineering art: use a foreign, proven solution where it exists (Chapter 54).
\end{hinweis}

## CDC: USB that feels like a serial port

For most PIC projects the answer to “I want USB” is the class **CDC** (*Communications
Device Class*). The PIC reports as a virtual serial port; on the PC an ordinary
COM port appears, without any driver having to be installed. The firmware then writes and reads over
a lean API, almost as with the UART (Chapter 23) --- but over USB, with its speed
and without a level converter. Thus a device gets a convenient PC connection for configuration, logging
, or firmware updates, and the application need know hardly anything of USB.

\begin{aufgabe}[Choosing the right transfer type]
Assign to each application the suitable USB transfer type and justify: (a) a USB mouse;
(b) a USB loudspeaker; (c) a USB data logger that transfers a large measurement file to the PC.
\end{aufgabe}

\begin{loesung}
\textbf{(a) Mouse → interrupt transfer.} These are tiny amounts of data (a few bytes per movement),
but the \emph{latency} must be guaranteed small --- the pointer should follow without noticeable delay.
Interrupt transfers assure a maximum latency without wasting bandwidth.
\textbf{(b) Loudspeaker → isochronous.} Audio is a \emph{steady} stream at a fixed data rate; it
needs a time guarantee (otherwise the sound stutters), but \emph{no} retransmission --- resending a lost packet
would in any case come too late and would only disturb. Exactly that is isochronous: a time guarantee without
error retransmission. \textbf{(c) File → bulk.} Here \emph{correctness} counts, not time: the
measurement file must arrive completely and error-free, but whether that takes 0{.}5 or 2 seconds is
immaterial. Bulk transfers use the free bandwidth, repeat erroneous packets, and have no
time guarantee --- ideal for bulk data. The lesson: the transfer type follows from the \emph{nature} of the
data --- urgent-small (interrupt), steady-time-critical (isochronous), or much-error-free (bulk).
\end{loesung}

USB binds the device to the wire to the PC. Sometimes, though, the connection is to manage entirely without a wire
--- that is the subject of the next chapter.
