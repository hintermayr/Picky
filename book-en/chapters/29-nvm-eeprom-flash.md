# 29 NVM: Data That Survives the Power Failure

\epigraph{“What the chip is to remember, it must write down --- the RAM forgets everything when switched off.”}{--- Mammut}

A device that starts again from zero on every power-up is blind to its own history.
A scale would have to be recalibrated every time, a counter reset at every power
failure, a setting chosen anew again and again. For a device to remember something
*permanently*, it needs non-volatile memory --- *NVM*, *Non-Volatile Memory*. To it
belongs the last chapter of this part.

## Volatile and non-volatile

Let us recall Chapter 3: the *RAM* is volatile --- on switch-off everything is
forgotten. The *flash* in which the program lives is non-volatile --- it keeps its
contents. For permanent *data* there are two paths, and both are non-volatile:

- **EEPROM** --- a small non-volatile memory meant specifically for data. Many
  PIC16/PIC18 have a few hundred bytes of it. You can read and write it byte by
  byte, and it tolerates very many write cycles.
- **Flash as data storage** --- you write into the program memory itself. This
  works on all families, but is coarser: flash can only be erased and written in
  larger blocks (*pages*), and tolerates fewer write cycles than EEPROM.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt,
              minimum width=30mm, minimum height=12mm, align=center}]
  \node[box, fill=codeBg] (ram) {\textbf{RAM}\\{\scriptsize variables}};
  \node[box, fill=pickyAccent!14, right=8mm of ram] (ee) {\textbf{EEPROM}\\{\scriptsize data}};
  \node[box, fill=pickyAccent!14, right=8mm of ee] (fl) {\textbf{Flash}\\{\scriptsize program + data}};
  \node[pickyGray, below=1mm of ram, font=\scriptsize] {volatile};
  \node[pickyAccentD, below=1mm of ee, font=\scriptsize] {non-volatile};
  \node[pickyAccentD, below=1mm of fl, font=\scriptsize] {non-volatile};
\end{tikzpicture}
\caption{Three memories, two properties: only what stands in the EEPROM or flash
survives being switched off.}
\end{figure}

\begin{hinweis}[Write cycles are finite]
Non-volatile memory wears out: EEPROM typically tolerates hundreds of thousands to
millions of write operations per cell, flash often only some tens of thousands.
That sounds like a lot --- until you write in a fast loop. A counter written to the
EEPROM every millisecond is worn out within hours. The rule reads:
\textbf{write only when something has really changed}, and rarely. Reading, by
contrast, does not wear out.
\end{hinweis}

## The typical handling

Writing to NVM is not a simple `=` as with a variable --- it is a small procedure
with precisely prescribed steps, often with an *unlock sequence* that prevents
accidental overwriting. The exact order differs greatly between the families, and
the Picky HAL does not currently wrap NVM --- you use the compiler's routines or
address the NVM registers directly. The *pattern*, though, is everywhere the same,
and it is worth having it in your head:

```c
/* sense of an EEPROM byte write operation (PIC16/PIC18):        */
/* 1) place address and data byte into the NVM registers         */
/* 2) select write mode, briefly disable interrupts              */
/* 3) execute the prescribed unlock sequence                     */
/* 4) start the write operation and wait for its end             */
/* 5) re-enable interrupts                                       */
```

This dance is deliberate: NVM content is precious, and the manufacturers
intentionally make accidental writing harder. For everyday use you wrap it behind
two functions --- `nvm_read(adresse)` and `nvm_write(adresse, wert)` --- exactly as
the HAL does for the other peripherals, and call these in the program as if NVM
were a somewhat slower array.

\begin{hinweis}[Writing costs time --- and blocks]
An NVM write operation does not take nanoseconds like a RAM access, but
milliseconds. During this time the chip (depending on the family) can do nothing
else or must actively wait. In time-critical firmware you therefore do not write
NVM in the middle of a fast control loop, but at quiet moments --- on shutdown,
after a setting change, at long intervals.
\end{hinweis}

\begin{werkstatt}[Exercise: Safeguarding an operating-hours counter]
A device is to count how many hours in total it ran, and to save this count across
power failures. Design the strategy --- not the family-specific write code, but the
\emph{when} and \emph{how often}.

\begin{enumerate}
  \item Why may you not write the counter to the EEPROM every second?
  \item How often and when do you write it instead?
  \item How does the counter best survive a power failure \emph{between} two write
        operations?
\end{enumerate}
\end{werkstatt}

\begin{loesung}
\textbf{1. Not every second.} At one write operation per second that would be
around 31 million per year --- beyond the lifetime of an EEPROM cell (chapter note
above). The memory would be worn out within weeks, and the counter would lose
exactly what it is meant to preserve.

\textbf{2. Rarely and deliberately.} You keep the running count in RAM and write it
to the EEPROM only occasionally --- say once per \emph{hour} (matching the unit) or
whenever the full hour count has increased. Over ten years that is only about
90,000 write operations --- comfortably within range. In addition, on an orderly
shutdown (when a brown-out is near, Chapter 28) you can save it once more.

\textbf{3. Limit the loss.} Between two write operations at most what has been added
since the last save can be lost --- with hourly writing, then, at worst nearly one
hour. That is the deliberate compromise: were you to write more often, you would
wear out the memory; were you to write more rarely, you would lose more on a
failure. For more advanced protection you distribute the value round-robin across
several EEPROM cells (\emph{wear leveling}) and remember which is the newest --- thus
you extend the lifetime many times over. Yet even the simple rule \emph{rarely,
deliberately, buffer in RAM} solves the problem for most devices.
\end{loesung}

With that the fourth part is complete. We command the whole peripheral set of the
microcontroller --- GPIO, time, timers, interrupts, UART, ADC, PWM, SPI, I²C,
watchdog, and non-volatile memory. We have come to know each of these ideas in
portable C through the HAL. In the fifth part we turn our gaze to the *families in
detail*: what distinguishes a tiny PIC10 from a dsPIC, from a PIC32? We begin with
the smallest --- and see how the same thinking takes concrete shape in each family.
