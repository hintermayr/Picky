\part{Advanced Firmware Techniques}

# 51 State Machines: Order in the Flow

\epigraph{“A program that does not know what state it is in knows nothing at all.”}{--- Mammut}

Up to here our programs have mostly run straight ahead: read in, compute,
output, repeat. But real devices behave *according to the situation*. A door
opener reacts differently depending on whether it is locked, unlocked, or in a
fault. A measuring instrument shows now raw values, now averages, now a menu.
Capturing this "depending on" logic cleanly is the task of the *finite state
machine*, FSM for short. It is perhaps the most important design pattern of
firmware, and this chapter makes it your tool.

## Why machines instead of flags

The naive way to build situation-dependent behavior is a thicket of truth
values: `ist_verriegelt`, `taste_war_gedrueckt`, `fehler_aktiv` --- and then
`if` chains that query all these flags. That works for two or three cases and
becomes a nightmare after that. Every new condition doubles the number of
combinations, most of which must never occur, yet must still be accounted for.

A state machine turns the thought around: instead of many independent flags
there is *one* state, which always holds exactly one of finitely many values.
Transitions between states happen only in response to particular *events*. With
that, it is crystal clear at every moment where the program stands and what may
happen next.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=22mm,
  zu/.style={draw=pickyAccentD, line width=0.9pt, circle, fill=pickyAccent!12,
             minimum size=15mm, align=center, inner sep=1pt},
  arr/.style={-{Stealth[length=2mm]}, pickyGray, line width=0.7pt}]
  \node[zu] (idle) {Idle};
  \node[zu, right=of idle] (run) {Run};
  \node[zu, below=16mm of run] (err) {Fault};
  \draw[arr] (idle) to[bend left=15] node[above]{Start} (run);
  \draw[arr] (run) to[bend left=15] node[below]{Stop} (idle);
  \draw[arr] (run) -- node[right]{Fault} (err);
  \draw[arr] (err) to[bend left=20] node[left]{Reset} (idle);
\end{tikzpicture}
\caption{A small machine: three states, four permitted transitions --- there are no more.}
\end{figure}

## The machine in C

In C you build a state machine with an enumeration for the states and a
`switch` statement that decides per state. Take the door opener:

```c
typedef enum { S_VERRIEGELT, S_ENTRIEGELT, S_FEHLER } zustand_t;
typedef enum { E_KEINS, E_KARTE_OK, E_TASTE, E_TIMEOUT, E_STOERUNG } ereignis_t;

static zustand_t zustand = S_VERRIEGELT;

void tuer_schritt(ereignis_t e) {
    switch (zustand) {
    case S_VERRIEGELT:
        if (e == E_KARTE_OK) {           /* valid card -> open */
            relais_oeffnen();
            zustand = S_ENTRIEGELT;
        } else if (e == E_STOERUNG) {
            zustand = S_FEHLER;
        }
        break;

    case S_ENTRIEGELT:
        if (e == E_TIMEOUT || e == E_TASTE) {  /* time up or button -> closed */
            relais_schliessen();
            zustand = S_VERRIEGELT;
        } else if (e == E_STOERUNG) {
            zustand = S_FEHLER;
        }
        break;

    case S_FEHLER:
        if (e == E_TASTE) {              /* only a deliberate reset returns */
            zustand = S_VERRIEGELT;
        }
        break;
    }
}
```

Read the structure like a table: rows are states, and in each row stands which
events do something and where they lead. Everything that is *not* there happens,
deliberately, not at all --- the machine ignores it. That is its strength: it
makes the permitted visible and the forbidden impossible.

\begin{hinweis}[Separate events from the machine]
Notice that \texttt{tuer\_schritt} does not \emph{poll} the hardware but
\emph{accepts} a finished event. Where the event comes from --- a pressed
button, an expired timer, a received card --- is not its concern. This
separation (generate events \emph{outside}, change state \emph{inside}) makes
the machine testable: you can play event sequences to it, entirely without
hardware.
\end{hinweis}

## The clock of the machine

Who drives the machine? In firmware without an operating system, the main loop
does. It gathers events and calls the step:

```c
int main(void) {
    hardware_init();
    for (;;) {
        ereignis_t e = ereignis_holen();   /* button, timer, UART ... */
        tuer_schritt(e);
        wachhund_bedienen();               /* Chapter 28 */
    }
}
```

`ereignis_holen` is the bridge to the outside world: it reads buttons
(debounced, Chapter 35), checks for expired timers (Chapter 21), and returns the
highest-priority event --- or `E_KEINS` if nothing is pending. The machine thus
receives in each pass exactly one clearly named message and reacts to it.

## Mealy or Moore --- where the action sits

The textbooks distinguish two designs. In the *Moore* machine the output depends
only on the state (something happens upon entering a state). In the *Mealy*
machine it depends on the state *and* the event (the action sits at the
transition). In practice one mixes both pragmatically. What matters is only the
discipline: every action belongs at a clearly named place --- either "on entry
into state X" or "on transition upon event Y" --- and nowhere else. That way it
stays traceable *why* the relay just clicked.

\begin{aufgabe}[Design a state machine]
Design the state machine for a traffic light with a pedestrian button: green for
cars (default), on a button press after a wait time yellow, then red for cars /
green for pedestrians, then back. Draw the state diagram (states as circles,
transitions as arrows with events) and name, for each transition, the triggering
event. Which events does the machine need, and where do they come from?
\end{aufgabe}

\begin{loesung}
Four states suffice: \texttt{AUTO\_GRUEN}, \texttt{AUTO\_GELB},
\texttt{FUSS\_GRUEN}, \texttt{AUTO\_GELBROT} (the brief red-yellow before green).
Events: \texttt{E\_TASTE} (pedestrian presses) and \texttt{E\_TIMEOUT} (a timer
expires). The button press acts only in \texttt{AUTO\_GRUEN} --- it remembers a
request and starts the timer; all further transitions run on \texttt{E\_TIMEOUT}.
The events come from exactly two sources: the debounced button (Chapter 35) and a
HAL timer (\texttt{hal\_timer0\_expired}, Chapter 21). The crucial point: the
button press \emph{during} the pedestrian phase is simply ignored, because no
transition for it exists in the state diagram --- no special case, no flag, just
no arrow.
\end{loesung}

The state machine gives order to the flow. But it lives on events that arrive at
it in time and without loss --- especially when they come in faster than the loop
processes them. For that you need a buffer that mediates between a fast producer
and a calm consumer. To it, the ring buffer, the next chapter belongs.
