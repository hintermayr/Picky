# 68 DMA: moving data without troubling the CPU

\epigraph{“The best worker is the one who gets the work done while you are thinking about something else.”}{--- Mammut}

Every transfer we saw so far went through the CPU: it read a byte from a register and
wrote it into memory, byte by byte. With a fast data stream --- audio (Chapter 61),
an ADC at a high rate, a full UART buffer --- the CPU chokes on this drudgery. The
solution is called *DMA*, *Direct Memory Access*: a works of its own inside the chip
that shovels data *on its own* between memory and peripheral while the CPU does
something more sensible. Many larger PICs (PIC24/dsPIC, PIC32) have DMA channels;
this chapter explains how they make the device faster and more frugal.

## The problem: the CPU as load-bearer

Picture an ADC that delivers a value 10,000 times per second. Without DMA the CPU
must wake up 10,000 times per second (by interrupt), read the result register, write
it into an array and advance the index. Every one of these operations costs cycles
and, worse, *context switches* --- the saving and restoring of registers at every
interrupt. At high rates this bookkeeping alone eats up the bulk of the compute time.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=10mm,
  b/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=22mm, minimum height=9mm, align=center},
  cpu/.style={draw=pickyAccentD, line width=1pt, rounded corners=2pt, fill=pickyAccent!14,
            minimum width=22mm, minimum height=9mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  % without DMA
  \node[b] (p1) {ADC};
  \node[cpu, right=16mm of p1] (c1) {CPU};
  \node[b, right=16mm of c1] (m1) {RAM};
  \draw[arr] (p1)--(c1); \draw[arr] (c1)--(m1);
  \node[pickyGray, font=\scriptsize, below=1mm of c1] {every byte through the CPU};
  % with DMA
  \node[b, below=16mm of p1] (p2) {ADC};
  \node[b, right=16mm of p2] (d2) {DMA};
  \node[b, right=16mm of d2] (m2) {RAM};
  \node[cpu, above=7mm of d2] (c2) {CPU \scriptsize(free)};
  \draw[arr] (p2)--(d2); \draw[arr] (d2)--(m2);
  \draw[arr, pickyGray, dashed] (c2) -- node[right,pickyGray,font=\scriptsize]{set up only} (d2);
  \node[pickyGray, font=\scriptsize, below=1mm of d2] {DMA moves, CPU computes};
\end{tikzpicture}
\caption{Without DMA (top) every byte flows through the CPU. With DMA (bottom) the CPU sets up the transfer once and is then free.}
\end{figure}

## The idea: a copying works with address counters

A DMA channel is at heart a small copying works with three specifications: *from
where* (source address), *to where* (destination address) and *how much* (count).
Added to this is a *trigger*: the event at which the DMA moves *one* element --- say
“ADC conversion done” or “UART transmit register free”. Once set up, the channel
runs on its own:

1. The trigger fires (the ADC is done).
2. The DMA reads one element from the source, writes it to the destination.
3. It advances (depending on the setting) the destination address and counts the
   count down.
4. When the count is zero, it reports “block done” by interrupt --- *one* interrupt
   for the whole block, not one per element.

Thus 10,000 CPU interrupts per second become *one* per full buffer. The CPU sets up
the transfer once and is disturbed again only when a whole block is there.

\begin{hinweis}[Source and destination: fixed or wandering]
A fine, important detail: at each element the DMA can \emph{advance} the address or
\emph{hold} it. When reading from an ADC result register the \emph{source} stays
fixed (always the same register), the \emph{destination} wanders (fill the array).
When sending from a buffer over UART it is the reverse: source wanders, destination
(the UART register) is fixed. This “fixed/wandering” setting per side is the heart
of DMA configuration --- confuse it, and the DMA always overwrites the same cell or
reads garbage.
\end{hinweis}

## Double buffering: the stream never breaks

For continuous streams (audio, continuous measurement) one combines DMA with *two*
buffers --- the *ping-pong* pattern from Chapter 61: the DMA fills (or empties)
buffer A, reports “done” and switches on its own to buffer B. While the DMA now
works on B, the CPU has time in peace to evaluate A (or refill it). At the next
“done” the roles swap. Thus a gapless stream arises in which the CPU always has
*one buffer's head start* --- it never works on the same data as the DMA, so no locks
are needed.

\begin{hinweis}[The trap: the cache and stale data]
On the large PIC32 with a \emph{cache} a pitfall lurks: the DMA writes directly into
RAM, but the CPU may still see an \emph{old copy} in the cache --- or vice versa.
After a DMA receive one must declare the cache region invalid (\emph{invalidate}),
before a DMA send write it back (\emph{flush}). Forget that, and the CPU reads stale
data, and the bug is diabolically sporadic. The small PICs without a cache do not know
this problem; whoever moves to the large ones (Chapter 49) must bear it in mind.
\end{hinweis}

## When DMA pays off --- and when not

DMA is no end in itself. It costs setup and understanding. The rule of thumb:

- **Pays off** with *fast, regular* data streams: audio, high-rate ADC, large SPI
  transfers (a full display frame), continuous UART.
- **Does not pay off** with *rare, small* transfers: a byte now and then, a register
  every few seconds. Here the setup effort is greater than the gain, and a plain
  interrupt or even polling is clearer.

\begin{aufgabe}[Estimating the CPU load]
An ADC delivers 44,100 values/s. Without DMA each value costs an interrupt of an
estimated 40 CPU cycles (context switch + read + store). The core runs at 40\,MHz.
What share of its compute time does the mere collecting without DMA eat up? With DMA
and a buffer of 441 values, only one interrupt per buffer occurs (the same 40 cycles)
--- how much is left then? What does that say about the use of DMA with audio?
\end{aufgabe}

\begin{loesung}
\textbf{Without DMA:} $44\,100 \times 40 = 1\,764\,000$ cycles/s just for collecting.
At 40\,MHz that is $1\,764\,000 / 40\,000\,000 \approx 4.4\,\%$ of the compute time ---
for bookkeeping alone, before \emph{one} value was processed. Sounds little, but is a
lot when filters, UART and the user interface are added, and it grows linearly with
the rate. \textbf{With DMA:} one interrupt per 441-value buffer, so $44\,100/441 =
100$ interrupts/s $\times 40 = 4000$ cycles/s $= 0.01\,\%$. The CPU load for
collecting sinks by a factor of 441 --- practically to zero. This says about audio:
\emph{without} DMA one loses a noticeable part of the core just to the fetching, and
at higher rates (several channels, 96\,kHz) it becomes untenable. With continuous
streams DMA is therefore not a luxury but a prerequisite --- it turns a permanent load
into an occasional tap.
\end{loesung}

The DMA takes the dull moving of data off the CPU. Yet all these works --- CPU, DMA,
peripheral --- run only when they get the right clock. Where it comes from, how one
multiplies and distributes it, and why a wrongly set clock tree is the most common
commissioning riddle, the next chapter clarifies.
