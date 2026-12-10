# 33a Remappable Pins: Peripheral Pin Select

\epigraph{“On the old PICs, a pin was its destiny. On the new ones it is a decision --- and whoever forgets it looks for the fault in the wrong place.”}{--- Mammut}

On a classic PIC16 the world is simple: the UART transmit line sits on *exactly one*
pin, nailed down in the datasheet, and no configuration in the world changes that. On
the younger families --- PIC24, dsPIC, the Q types of the PIC18, and the PIC32 --- that
no longer holds. There a large part of the pins carry *no* fixed function; which
peripheral signal appears on which pin, the firmware fixes at runtime. This technique
is called **Peripheral Pin Select** (PPS). It is a blessing for the board layout ---
and probably the most frequent cause of "the UART just doesn't send anything" among
newcomers.

## The difference: fixed versus remappable pins

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  % Peripheral signals left, pins right, crossbar between
  \node[draw, fill=codeBg, minimum width=16mm, minimum height=6mm] (u1tx) {U1TX};
  \node[draw, fill=codeBg, minimum width=16mm, minimum height=6mm, below=3mm of u1tx] (u1rx) {U1RX};
  \node[draw, fill=codeBg, minimum width=16mm, minimum height=6mm, below=3mm of u1rx] (sdo) {SDO1};

  \node[draw, fill=pickyAccentD!15, minimum width=16mm, minimum height=6mm, right=34mm of u1tx] (rp42) {RP42};
  \node[draw, fill=pickyAccentD!15, minimum width=16mm, minimum height=6mm, below=3mm of rp42] (rpi20) {RPI20};
  \node[draw, fill=pickyAccentD!15, minimum width=16mm, minimum height=6mm, below=3mm of rpi20] (rp43) {RP43};

  \node[above=5mm of u1tx, font=\scriptsize\bfseries] {peripheral};
  \node[above=5mm of rp42, font=\scriptsize\bfseries] {pins};

  \draw[->, pickyAccentD, thick] (u1tx.east) -- (rp42.west);
  \draw[->, pickyGray, thick] (rpi20.west) -- (u1rx.east);
  \draw[->, pickyGray, dashed] (sdo.east) -- (rp43.west);

  \node[below=9mm of u1rx, align=center, font=\scriptsize] {The assignment is \emph{software} ---\\ the same UART can sit on different pins tomorrow.};
\end{tikzpicture}
\caption{PPS as a crossbar: peripheral signals (left) are routed freely onto remappable pins (right). Solid = outputs, gray = inputs.}
\end{figure}

Important: not *every* pin is remappable. Supply, oscillator, and often the analog
pins stay fixed; only the pins designated as `RPn` (input- and output-capable) or
`RPIn` (input only) take part in the game. Which those are, the PPS table in the
datasheet says (Chapter 89l).

## The one rule you must remember

PPS is configured in *two directions* --- and precisely here is where most people get
twisted around:

> **Inputs:** you tell the *peripheral* from which pin it should listen.
> **Outputs:** you tell the *pin* which peripheral it should output.

```c
/* dsPIC33 / PIC24: put UART1 on remappable pins */

__builtin_write_OSCCONL(OSCCON & 0xBF);  /* release IOLOCK -- unlock PPS         */

RPINR18bits.U1RXR = 20;   /* INPUT: U1RX listens on pin RPI20                     */
RPOR5bits.RP42R   = 1;    /* OUTPUT: pin RP42 outputs U1TX (function code 1)      */

__builtin_write_OSCCONL(OSCCON | 0x40);  /* set IOLOCK -- lock PPS again          */
```

For the input you write the *pin number* into the peripheral's register (`U1RXR`).
For the output you write the peripheral's *function code* into the pin's register
(`RP42R`). If you swap that, the compiler compiles without complaint --- and nothing
works.

\begin{hinweis}[Do not forget the unlock sequence]
PPS registers are locked against accidental writing. Before configuration
\texttt{IOLOCK} must be released, afterward set again; on the PIC18-Q the same
mechanism is called \texttt{PPSLOCK} and needs a fixed write sequence (\texttt{0x55},
\texttt{0xAA}, then the bit). If the configuration stands there without unlocking,
every write access fizzles out without effect --- a fault no compiler reports. And:
most parts allow PPS only \emph{once} after reset (when the \texttt{IOL1WAY} bit is
set). Then the rule is: assign everything at once at startup, do not reconfigure
later.
\end{hinweis}

On the PIC18-Q the same reads more concisely, but follows the same rule:

```c
U1RXPPS = 0x13;   /* INPUT: U1RX listens on RB3 (port code 0x13) */
RC6PPS  = 0x13;   /* OUTPUT: pin RC6 outputs U1TX                */
```

## Why the HAL wants to hide this

PPS is the epitome of what a hardware abstraction layer (next chapter) clears away:
the same logical statement --- "UART1 should sit on these two pins" --- writes itself
differently on each family and with family-specific traps. A configurator that knows
the PPS table of the chosen part can generate the right unlock sequence and the right
registers itself; the application code then names only peripheral and pin.

\begin{aufgabe}[The mute UART]
A newcomer ports firmware from a PIC16 to a dsPIC33. He sets the baud rate, data
format, and \texttt{TRIS} bits correctly, activates the UART --- and at the transmit
pin it stays silent, while the receive does not react at all. The code contains not a
single \texttt{RPINR} or \texttt{RPOR} assignment. \textbf{(a)} What is missing, and
why was it never missing on the PIC16? \textbf{(b)} Name \emph{two} further,
independent faults that could produce the same mute UART despite present PPS
assignments.
\end{aufgabe}

\begin{loesung}
\textbf{(a)} The PPS configuration is missing: on the dsPIC the transmit/receive pin
carries \emph{no} UART function without an explicit assignment --- U1TX and U1RX hang
"in the air." On the PIC16 the UART was hard-wired to certain pins, which is why
there you never had to assign anything; precisely this tacit matter-of-course falls
away on the switch. \textbf{(b)} For example: \emph{(1)} The unlock sequence
(\texttt{IOLOCK}/\texttt{PPSLOCK}) is missing or stands in the wrong place --- then the
assignments fizzle out without effect. \emph{(2)} Input and output are swapped (pin
number written into the pin register instead of into the peripheral register, or vice
versa). Further possible causes: an analog-assigned pin (\texttt{ANSEL} not cleared),
a non-remappable pin chosen, or --- with \texttt{IOL1WAY} set --- a second, ignored
configuration attempt after reset. \textbf{The lesson:} on a family change the
problem is not the code, but an assumption that held invisibly on the old family.
Hunting down exactly such assumptions is half the porting work --- and the reason to
place a HAL in between.
\end{loesung}

Remappable pins are only one of many examples of how the families differ in detail,
even though the C above stays the same. To join precisely this variety into a
portable whole --- and to order it behind a clear interface --- is the task of the
Picky HAL. How it goes about that, the next chapter shows as the crowning of the
fifth part.
