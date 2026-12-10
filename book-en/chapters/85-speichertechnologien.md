# 85 Data That Stays: Memory Technologies Compared

\epigraph{“Any chip can compute. To remember --- that takes some learning.”}{--- Mammut}

Firmware must remember things that survive a power failure: calibration values, counter states,
configurations, measurement series. Working memory (RAM) cannot do that --- it forgets
everything the moment the voltage is gone. For this there are *non-volatile* memories, and of
those several kinds at once with very different properties. This chapter sorts them out and says
when to take which.

## The map of memories

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=3mm]
  \tikzstyle{mem}=[draw, rounded corners, align=center, minimum height=10mm, minimum width=24mm, fill=codeBg]
  \node[mem] (ram) {RAM\\volatile};
  \node[mem, right=8mm of ram] (eeprom) {EEPROM\\byte-wise};
  \node[mem, right=8mm of eeprom] (fram) {FRAM\\fast, often};
  \node[mem, below=6mm of ram] (flash) {Flash\\block-wise};
  \node[mem, right=8mm of flash] (sd) {SD card\\large, files};
  \node[mem, right=8mm of sd] (otp) {OTP\\once};
  \node[pickyGray, font=\scriptsize] at (ram.north) [above=1mm] {volatile};
  \draw[pickyGray, ->] (ram.south) -- (flash.north);
\end{tikzpicture}
\caption{The most important memory types around a microcontroller --- from volatile RAM to the large SD card.}
\end{figure}

Three questions decide the choice: *How often* is it written? *How much* must be stored? And
*how granular* --- individual bytes or whole blocks?

## EEPROM: the classic for small odds and ends

EEPROM (*Electrically Erasable Programmable ROM*) is the classic place for individual
configuration and calibration values. Many PICs have a small internal EEPROM (a few hundred
bytes to a few kilobytes); larger amounts you hang on externally over I²C or SPI.

- **Granularity:** writable and erasable byte-wise --- ideal for “change only this one value”.
- **Durability:** typically ~100\,000 to 1\,000\,000 write cycles *per cell*.
- **Speed:** writing takes milliseconds --- uncritical for occasional values, too slow and wearing
  for continuous writing.

\begin{hinweis}[Write cycles are finite --- spread the load]
Every EEPROM cell endures only a limited number of writes. Whoever writes the same counter
\emph{every second} to the same address has worn out the cell in a few weeks. The remedy:
\emph{wear leveling} --- writing the value around over many addresses and finding the most recent
by a sequence number. Thus the wear spreads out. In any case write only when the value has
\emph{changed} (read and compare beforehand), not at a fixed beat.
\end{hinweis}

## FRAM: write as often as you like

FRAM (*Ferroelectric RAM*) behaves like non-volatile RAM: byte-wise writable, at bus speed, and
with a practically unlimited cycle count (~$10^{12}$ and more). Where you must log often and
fast --- an operating-hours counter, a state that wants to be saved every millisecond --- FRAM is
the carefree choice. The price: more expensive per byte and in smaller capacities than flash.

\begin{hinweis}[FRAM for the “last breath”]
Because FRAM writes immediately and without an erase cycle, it is suited to \emph{brownout}
protection: if the device detects the voltage sag, it can still write away the critical state in
the remaining milliseconds --- unthinkable with flash and its long erase times.
\end{hinweis}

## Flash: much space, but block-wise

Flash is the memory in which your program also lies. As data memory (internal or as an external
SPI flash chip) it offers *much* space cheaply --- but with a peculiarity: it is erased
*block-wise*. You can program individual bytes (or bits from 1 to 0), but to “reset” you must
erase a whole sector (often 4\,KB) at once.

- **Granularity:** writing byte-/page-wise, *erasing* only sector-wise.
- **Durability:** typically ~10\,000 to 100\,000 erase cycles per sector --- fewer than EEPROM.
- **Strength:** large amounts of data (measurement series, firmware images, fonts, tables)
  cheaply.

This “erase only in the large” makes flash data management demanding: you write new data
continuously into free pages and erase a sector only when it is full --- which is exactly what a
*flash file system* or a *ring buffer over flash* does.

## SD card: when it is about megabytes

If even external flash does not suffice, the SD card comes into play --- gigabytes, connected
over SPI or SDIO, with a real file system (FAT) through a library like FatFs. With it firmware
writes files that a PC can read directly --- ideal for data loggers. The price: a mechanical
connector, higher current demand, a complex software stack, and cards whose internal flash
quality varies strongly.

\begin{werkstatt}[Choosing memory in three questions]
\textbf{1. How much?} A few values → internal EEPROM/FRAM. Kilobytes to megabytes → external
flash. Megabytes to gigabytes, PC-readable → SD card.\\
\textbf{2. How often?} Rarely (configuration) → EEPROM/flash. Continuously → FRAM.\\
\textbf{3. How granular?} Changing individual values → EEPROM/FRAM. Large blocks at once →
flash/SD.\\
In doubt: the smallest, simplest technology that fulfills the task. An SD card for three
calibration values is as wrong as an EEPROM for a megabyte measurement log.
\end{werkstatt}

\begin{aufgabe}[Choosing the right memory]
Assign each application the fitting memory and justify briefly:
(a) Three calibration values, set once at the factory, rarely changed.
(b) An operating-hours counter that is to save the current count every second.
(c) A temperature data logger that records a measured value every 10\,s over months and is
evaluated on the PC.
\end{aufgabe}

\begin{loesung}
\textbf{(a) EEPROM} (internal). Tiny amount of data, byte-wise, rarely written --- exactly its
field of use. Flash would work too but would be more cumbersome due to the block-wise erasing.
\textbf{(b) FRAM.} “Writing every second” wears out EEPROM cells in weeks and flash even
faster; FRAM endures practically unlimited write cycles and writes at bus speed on top of that.
Without FRAM you would have to resort to wear leveling with EEPROM and write the value only on
change --- for the steadily running hours counter that helps little. \textbf{(c) SD card.} Every
10\,s over months sums to hundreds of thousands of values --- that is megabytes, too much for
internal EEPROM/FRAM and inconvenient for raw flash. The SD card offers the space and, over FAT,
a file that the PC reads in without further ado. The common thread: first estimate \emph{amount}
and \emph{write frequency}, then the technology --- not the other way around.
\end{loesung}

With that the analog and remembering outside world is sketched out. In the next part we turn to
how a product arises out of all these building blocks: from the schematic through production
readiness to the documentation.
