# 89a Without a Wire: Radio for Microcontrollers

\epigraph{“The cable is honest: it shows where the data goes. Radio demands that you know, without seeing it.”}{--- Mammut}

More and more devices are meant to speak wirelessly --- with the phone, with a base station, with one
another. Radio spares you the cable, but buys you new worries in return: limited range, disturbed
transmission, power consumption, and legal limits. This chapter sorts the common radio techniques into
place and shows how a PIC uses them --- almost always by way of a ready-made *radio module*.

## The basic principle: the PIC drives a module

Building the high-frequency hardware yourself is an engineering art of its own (antennas, impedances,
approvals). That is why the PIC, as a rule, does *not* speak to the antenna directly, but with a
ready-made, approved **radio module** over UART, SPI, or I²C. The module carries the high-frequency
part and often a protocol stack of its own; the PIC hands it data and commands.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=10mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=22mm, minimum height=9mm, fill=codeBg]
  \node[bx] (pic) {PIC\\application};
  \node[bx, right=14mm of pic] (mod) {radio module\\RF + stack};
  \draw[<->, pickyGray, thick] (pic) -- node[above, font=\scriptsize]{UART/SPI} (mod);
  % antenna
  \draw[pickyAccentD, thick] (mod.east) -- ++(0.5,0) ;
  \draw[pickyAccentD, thick] ($(mod.east)+(0.5,0)$) -- ++(0.2,0.4);
  \draw[pickyAccentD, thick] ($(mod.east)+(0.5,0)$) -- ++(0.2,-0.4);
  \node[pickyGray, font=\scriptsize] at ($(mod.east)+(1.1,0)$) {radio};
\end{tikzpicture}
\caption{The PIC speaks to the radio module over an ordinary bus; the high-frequency part sits inside the approved module.}
\end{figure}

\begin{hinweis}[Do not underestimate approval]
A transmitter of your own needs a \emph{radio approval} (in Europe the CE Radio Equipment Directive) ---
laborious and expensive. A pre-certified module brings its approval with it, as long as you keep to the
manufacturer's antenna and installation conditions. That is the real reason to use modules: you buy not
only the RF hardware but also \emph{legal certainty} along with it (Chapter 89d).
\end{hinweis}

## The common techniques compared

Which radio technique fits is decided by *range*, *data rate*, and *power* --- and these three stand in
tension: a lot of one comes at the cost of the others.

- **Bluetooth Low Energy (BLE):** short range (metres), modest data rate, *very* frugal ---
  made for battery devices that talk to the phone. The classic for sensors worn on the body, for
  configuration by app.
- **WLAN (Wi-Fi):** medium range, *high* data rate, *high* power --- where it should reach into the
  home network/internet and power is no bottleneck.
- **LoRa:** *very long* range (kilometres), *tiny* data rate, frugal --- made for a few bytes over
  wide distances (environmental sensors in the field, meter readings).
- **Proprietary in the ISM band** (e.g.\ 433/868\,MHz, 2{.}4\,GHz): simple radio links for your own
  protocols --- remote controls, simple telemetry, where you need no large ecosystem.

\begin{werkstatt}[Radio technique in three questions]
\textbf{1. How far?} Metres → BLE. Room/house with internet → WLAN. Kilometres → LoRa.\\
\textbf{2. How much per unit of time?} A lot (images, streams) → WLAN. Little (measurements) → BLE/LoRa.\\
\textbf{3. How long should the battery last?} Years → BLE/LoRa. Mains power → WLAN works too.\\
Range, data rate, and power form a triangle; you never get all three maxed out at once.
The application says which corner you sacrifice.
\end{werkstatt}

\begin{aufgabe}[The fitting radio technique]
A battery-powered soil-moisture sensor sits in a field, 2\,km from the base station, and is to send a
single measurement once per hour --- for two years on a coin cell. Which radio technique fits, and why
are the others ruled out?
\end{aufgabe}

\begin{loesung}
\textbf{LoRa.} The requirement is the textbook profile for LoRa: \emph{very long range}
(2\,km), \emph{tiny data volume} (one measurement per hour), and \emph{extreme frugality} (two
years from a coin cell). LoRa reaches kilometres at minimal power because it sends very slowly and
narrow-band --- exactly right for a few bytes, rarely. \textbf{Why not the others:}
\emph{BLE} reaches only a few metres --- 2\,km is impossible. \emph{WLAN} would indeed go far enough if
a network were there, but it needs far too much power (the coin cell would be empty in days), and a
WLAN on the field in the first place, which does not exist. \emph{Proprietary ISM radio} could be
frugal, but it hardly reaches 2\,km reliably and would bring no ready-made range ecosystem with it. The
lesson: first write down the profile (distance, volume, power, duration), then choose the technique ---
here the profile points its finger at LoRa.
\end{loesung}

Whether over cable or radio --- when the data does not flow as expected, you need tools to watch the
transmission at work. That is the subject of the next chapter.
