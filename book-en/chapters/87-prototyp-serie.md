# 87 From Prototype to Production

\epigraph{“A device that works once is a feat. A thousand that work are a product.”}{--- Mammut}

On the lab bench everything runs. One specimen, at room temperature, with the programmer on a
cable. The way from there to a thousand devices that run reliably at the customer's for years is
long --- and a good part of it is *firmware* work. This chapter shows what you must think of in
the leap to production.

## What is different in production

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm]
  \tikzstyle{ph}=[draw, rounded corners, align=center, minimum width=22mm, minimum height=9mm, fill=codeBg]
  \node[ph] (proto) {Prototype\\1 piece};
  \node[ph, right=8mm of proto] (klein) {Small batch\\tests, jigs};
  \node[ph, right=8mm of klein] (serie) {Production\\1000+ pieces};
  \draw[->, pickyGray] (proto) -- (klein);
  \draw[->, pickyGray] (klein) -- (serie);
  \node[pickyGray, font=\scriptsize, align=center] at (proto.south) [below=1mm] {runs\\once};
  \node[pickyGray, font=\scriptsize, align=center] at (serie.south) [below=1mm] {runs\\always};
\end{tikzpicture}
\caption{The way to production leads through the small batch: here arise the test and manufacturing aids that first make a thousand identical devices possible.}
\end{figure}

In production, problems appear that the one lab device never shows:

- **Specimen variation:** No component is exactly like another. The internal oscillator
  deviates, the ADC offset varies, the supply voltage fluctuates. Firmware must reckon with
  *tolerances*, not with the one measured specimen.
- **Temperature and environment:** The device runs at $-20$\,°C in winter and at $+60$\,°C in the
  control cabinet. Timing, clock frequency, and sensor values drift with temperature.
- **Manufacturing:** Every device must be *programmed*, *calibrated*, and *tested* --- a thousand
  times over, fast, without a developer standing by.

## Programming and calibrating on the line

At the assembly line no developer hangs about with the IDE. Instead:

- **Production programming** over a gang programmer or a bootloader (Ch.~70). Every device gets
  the same firmware --- plus, often, an *individual* identifier (serial number, MAC address) that
  is written into a reserved flash/EEPROM area.
- **Calibration on the line:** Against a known reference, a test station measures the individual
  deviations of each device (ADC offset, oscillator trim) and writes the correction values into
  the NVM (Ch.~83). The firmware reads them at startup and computes them out --- so varying
  hardware becomes uniform behavior.

\begin{hinweis}[Calibration data separate from the firmware]
Store the calibration and serial numbers written on the line in a \emph{dedicated} NVM area,
separate from the program. Then a firmware update (bootloader) can overwrite the program code
\emph{without} destroying the laboriously determined, device-individual values from the test
station. Whoever mixes the two loses the calibration at every update --- an expensive mistake in
production.
\end{hinweis}

## Firmware that tests itself

Production-grade firmware helps with its own manufacture. A built-in *test mode* (activated, for
instance, over a jumper bridge or a UART command at startup) lets the test station switch every
output, read every input, query every sensor --- so the line determines in seconds whether a
device is fully and correctly populated. A *power-on self-test* (POST) checks the most important
building blocks at every startup and reports defects, instead of silently doing the wrong thing.

\begin{aufgabe}[Variation or bug?]
Of 1000 manufactured devices, all show at the test station a temperature reading that is 1 to
3\,°C too high --- each a little differently. The prototype in the lab was exact. Is this a
firmware bug, and how do you proceed?
\end{aufgabe}

\begin{loesung}
It is \emph{not} a firmware bug in the classic sense, but \textbf{specimen variation} that
remained invisible in the lab. The one prototype was by chance well hit (or was finely adjusted
by hand during development); the production run shows the real variation of sensor, ADC
reference, and internal oscillator/reference voltage. That all lie too \emph{high} additionally
points to a systematic \emph{offset} (self-heating from neighboring components, say, or an ADC
reference that is a bit off). \textbf{Procedure:} (1) Do not “subtract 2\,° across the board”
in the code --- that would ignore the individual variation. (2) Instead, at the test station
measure \emph{every} device against a reference temperature and write the individual correction
value into the NVM (one- or two-point calibration, Ch.~83). (3) The firmware reads this value at
startup and corrects with it. So 1000 varying devices become one that reads the same and
correctly everywhere. The lesson: what was exact in the lab is in production only \emph{a sample
of one} --- only the calibration on the line makes variation manageable.
\end{loesung}

A production-ready device is one thing. That the next developer --- or you yourself in two years
--- still understands the device is another. That is what the close is about: documentation.
