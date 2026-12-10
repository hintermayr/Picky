# 70 Bootloader and firmware update

\epigraph{“A device that can renew itself does not age --- it learns.”}{--- Mammut}

So far new firmware came onto the chip via a programmer (Chapter 47). In the field,
though, there is no programmer: the device hangs in a machine, on the wall, in the
vehicle. If it is nevertheless to take up new firmware --- fix a bug, retrofit a
function --- it needs a *bootloader*: a small, permanently burned-in program that can
overwrite itself. This chapter explains how a bootloader rewrites the flash without
digging its own grave in the process.

## The idea: a program that loads programs

The flash is divided into two regions. In the first, small region lies the
*bootloader* --- it is burned in *once* with the programmer and never touched again
afterwards. In the large rest lies the *application*, which the bootloader can
replace.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize]
  \node[draw=pickyAccentD, line width=1pt, fill=pickyAccent!18, minimum width=30mm, minimum height=10mm, align=center] (bl) at (0,2.2) {\textbf{Bootloader}\\{\scriptsize fixed, small}};
  \node[draw=pickyAccent, line width=0.8pt, fill=codeBg, minimum width=30mm, minimum height=24mm, align=center] (app) at (0,0.3) {\textbf{Application}\\{\scriptsize replaceable}};
  \node[pickyGray, font=\scriptsize, left=2mm of bl] {\texttt{0x0000}};
  \node[pickyGray, font=\scriptsize, right=14mm of bl, align=left] {start after reset:\\checks for update};
  \node[pickyGray, font=\scriptsize, right=14mm of app, align=left] {rewritten by\\the bootloader};
\end{tikzpicture}
\caption{Two regions in the flash: the unchangeable bootloader and the replaceable application.}
\end{figure}

The sequence after every *reset*: first the bootloader runs. It checks whether an
*update is pending* --- say because a certain pin is pulled, a character comes over
the UART, or a marker in memory was set. If none is pending, it *jumps to the
application* and steps aside. If one is pending, it receives the new firmware (over
UART, USB, radio \dots) and *writes it piece by piece into the application region*.
Afterwards it jumps into the fresh application.

## Writing the flash itself

The heart of the bootloader is the *self-writing* of the flash. PICs allow this via
special registers and a strictly prescribed unlock sequence (Chapter 29): first a
flash *page* is erased (flash can only be erased page by page, not byte by byte), then
the new data is written into it. The bootloader does this block by block until the
whole new application stands.

\begin{hinweis}[Erasing and writing: the grain of the flash]
Flash has a coarse grain: erasing happens in \emph{pages} (often a few hundred bytes),
writing in \emph{rows} or \emph{words}. One cannot simply change a single cell ---
first erase the whole page (all bits to 1), then write anew (individual bits to 0). A
bootloader must know this grain and align its received data accordingly. If it writes
across a page boundary without erasing it first, half remains standing --- and the new
firmware is damaged.
\end{hinweis}

## The great danger: the half flash

What if the power fails in the middle of the update? Then the application stands only
*half* in the flash --- incomplete, not runnable. If the bootloader jumps into it
anyway, the device crashes; worse, it might not be able to recover at all (a *brick*).
A good bootloader protects against that:

- **Checksum before the jump.** After the update (and at every start) the bootloader
  checks whether the application is *complete and unfalsified* --- via a checksum or
  CRC at the end of the image (Chapter 71). If it does not match, it does *not* jump
  into it but stays in update mode and waits for a new attempt.
- **The bootloader stays untouchable.** Because it never overwrites itself, it
  survives every failed update. As long as the bootloader lives, the device can
  *always* be reflashed --- there is no final “brick”.

\begin{hinweis}[Never overwrite the bootloader]
The one rule that keeps a device rescuable: the bootloader region is \emph{taboo}.
Many PICs protect it per config bit on the hardware side against write accesses
(\emph{boot block protection}). Use that. As long as the bootloader is intact, no
update is fatal --- an interrupted update can be repeated. If one overwrites it by
accident, only the programmer remains. The bootloader is the safety net; never cut
through it.
\end{hinweis}

## The jump from boot to app

The transition from the bootloader to the application is a delicate moment. The
bootloader must bring the hardware into a clean state (switch off peripherals, disable
interrupts) and then jump to the *start address* of the application. The application
for its part must know that it does *not* lie at address 0 (there sits the bootloader)
but offset --- its interrupt vectors and its startup code are shifted accordingly.
This interplay (bootloader knows the app address, app is built for this address) is the
trickiest part and demands matched linker scripts (Chapter 54) for both parts.

\begin{aufgabe}[Designing a safe update sequence]
Design the sequence of a UART bootloader that is secured against power loss
\emph{during} the update. In what order do you receive, check, write and jump --- and
at what point is it decided whether an interrupted update renders the device useless
or not?
\end{aufgabe}

\begin{loesung}
Safe sequence: \textbf{(1)} Bootloader starts, recognizes the update wish
(pin/character). \textbf{(2)} It receives the \emph{whole} new image over UART and
writes it block by block into the application region (erase, write, per page).
\textbf{(3)} At the end it receives the delivered \emph{checksum/CRC} and recomputes
the CRC over the \emph{written} flash. \textbf{(4)} Only if it matches does it set a
“valid” marker and jump into the application; otherwise it stays in update mode.
\textbf{The decisive point} is that the “valid” marker is set \emph{last} and only
\emph{after} a successful CRC check. If the power fails \emph{during} the writing, the
marker is never set --- at the next start the bootloader sees “invalid” and does not
start the application at all, but waits for a new attempt. Because the bootloader
itself stays untouched (\emph{boot block protection}), it survives the abort. Thus a
potentially fatal power loss becomes merely a repeatable failed attempt. The order
“first write everything, then check, only at the very end declare valid” is the whole
secret of fail-safety.
\end{loesung}

A bootloader checks the firmware via a checksum --- and that is only one example of a
deeper theme: how does one secure data against falsification, and how does one pack it
into messages that a receiver reliably takes apart? The design of robust protocols,
from framing to CRC, is the subject of the next chapter.
