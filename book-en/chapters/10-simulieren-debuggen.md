# 10 Simulating and Debugging: gpsim and gdb

\epigraph{“A program you cannot observe, you do not understand --- you only hope.”}{--- Mammut}

Code that runs on the first try is the exception, not the rule. Sooner or later a
program does not do what it should, and then the chaff separates from the wheat: the
beginner stares at the source text and guesses, the master *observes the machine*.
This chapter, the last of the tools part, equips you with exactly this ability ---
two ways to watch a program at work and to halt it where it stumbles.

## Two ways to observe the machine

There are fundamentally two kinds of watching a microcontroller program:

- **Simulation.** A program on the PC mimics the chip --- it executes the machine
  instructions in software and shows every register. No real chip, no cable, no
  hardware needed. For the 8-bit PICs *gpsim* does this.
- **On-chip debugging.** A real chip runs, and a debugger speaks with it over a
  debug interface, halts it, reads memory. For the 16- and 32-bit PICs a *GDB* (the
  GNU debugger) takes this over, as it comes with the XC toolchains --- `xc16-gdb`,
  `xc32-gdb`.

Both ways allow the same basic craft: setting *breakpoints*, executing *step by
step*, *inspecting variables and registers*. Only the stage differs --- here
simulated, there real silicon.

\begin{hinweis}[Why simulate first?]
The simulator has an inestimable advantage for learning: it is \emph{patient and
honest}. Nothing wobbles, no cable breaks, no voltage is missing. What the simulator
shows follows inescapably from your program --- mistakes then lie in the code, not in
the wiring. That is why we deliberately verified the first example of this project in
gpsim before ever hardware came into play.
\end{hinweis}

## Breakpoints: halting the machine

The most important tool of the debugger is the *breakpoint*. You mark a line, and as
soon as the execution reaches it, the machine freezes. Now you can look in peace: what
value does this variable have? What stands in that register? Did the program even
arrive here?

Let us set, in thought, a breakpoint in our blink program:

```c
int main(void)
{
    HAL_PIN_OUTPUT(B, 0);
    for (;;) {
        HAL_PIN_TOGGLE(B, 0);   /* <-- breakpoint here */
        hal_delay_ms(500);
    }
}
```

If one lets the program run, it halts at the first reaching of this line. Now one
looks at `LATB`: before the toggle there stands perhaps `0x00`. One step further ---
and the lowest bit is set, `0x01`. Let it run again until the next halt, one step
again: back to `0x00`. You *see* the bit tip. What was a wonder in the prologue
becomes here an observable fact.

\begin{hinweis}[The three kinds of step]
Almost every debugger knows three ways to go forward, and one should keep them apart:
\begin{itemize}
  \item \textbf{Step Over} --- execute the current line, even if it calls a function,
    and halt afterward. The function runs, but you do not climb into it.
  \item \textbf{Step Into} --- jump \emph{into} the called function, to follow it too
    line by line.
  \item \textbf{Step Out} --- execute the rest of the current function and halt at the
    return to the caller.
\end{itemize}
With these three one moves purposefully through a program --- now skimming, now
descending deep.
\end{hinweis}

## Observing registers: the look inside

In microcontroller debugging one looks not only at variables but above all at
*registers* --- for there, as we know, the communication with the hardware plays out.
A good debugger shows the *Special Function Registers* (SFR) with names: `TRISB`,
`LATB`, `PORTB`, the timer registers, the status bits.

Precisely here the observing pays off. Suppose the LED stays dark. Instead of
guessing, one sets a breakpoint after `HAL_PIN_OUTPUT(B, 0)` and looks: does there
really stand a 0 in the lowest bit of `TRISB` (output)? If a 1 stands there, the leg
is still an input --- and one has found the mistake without guessing a single line.
This systematic "looking instead of guessing" is the core of all debugging.

\begin{hinweis}[Debugging is an attitude, not a tool]
The tools --- gpsim, gdb --- are only means. The real art is a way of thinking: to form
a \emph{guess} ("the leg is still an input"), to make it \emph{checkable}
(breakpoint, look at register), and then to \emph{confirm or discard} it. Whoever
proceeds so solves even mistakes they have never seen before. Whoever instead
guesses and changes until it accidentally works builds on sand.
\end{hinweis}

## Debugging in Picky

Picky joins both worlds with the familiar debug surface of VS Code. For 8-bit
projects it starts gpsim in the background and translates its outputs into
breakpoints and register views; the simulator stays bundled interchangeably at one
place, so that one can adapt it easily. For 16-/32-bit Picky speaks with the target
over GDB. In both cases you set breakpoints by a click at the line margin, just as
you know it from any other debugging --- only that a PIC sits underneath.

\begin{werkstatt}[Seeing the bit tip]
Observe your blink program at work:

\begin{enumerate}
  \item Set a breakpoint on the \texttt{HAL\_PIN\_TOGGLE} line.
  \item Start the debugging (in the simulator if no hardware is there).
  \item Look at \texttt{LATB} before the line is executed. Which value?
  \item Execute the line (one step). How has \texttt{LATB} changed?
  \item Let it run until the next halt and repeat. Do you see the bit swing between
        0 and 1?
\end{enumerate}

Once you have seen this swinging in the register with your own eyes, the blinking is
finally disenchanted --- and you possess the most important tool of firmware
development: the ability to watch the machine think.
\end{werkstatt}

With that the second part ends. We have set up the workbench, walked through the
chain, read the image, and learned to observe the machine. The craft tools lie
ready. In the third part we turn to the language itself --- not as abstract grammar
but as a tool for exactly this small, strict, honest machine. We begin where
everything begins: at the types and the bits.
