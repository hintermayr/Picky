# 89ia Table-Driven State Machines

\epigraph{“A state machine in code is a staircase of ifs. A state machine in a table is a map.”}{--- Mammut}

State machines (Chapter 51) are the backbone of non-blocking firmware --- a behaviour broken down into
named *states* and *transitions*. The usual way to write them is a
`switch` statement per state. That is good for small machines, but becomes unclear with many states.
This chapter shows the more elegant variant: the machine as a *table* --- a
direct application of the lookup-table principle from the previous chapter to *behaviour*
itself.

## From the switch staircase to the table

A state machine is at heart a rule: *in state Z, on event E, go to state Z' and
do A.* Written as a `switch`, this rule spreads over many cases; as a *table* it stands
in one place --- one line per transition:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \tikzstyle{st}=[draw, circle, minimum size=11mm, fill=codeBg]
  \node[st] (idle) {RUHE};
  \node[st, right=22mm of idle] (run) {LÄUFT};
  \draw[->, pickyAccentD, thick] (idle) to[bend left=25] node[above, font=\scriptsize]{Start / motor on} (run);
  \draw[->, pickyGray, thick] (run) to[bend left=25] node[below, font=\scriptsize]{Stop / motor off} (idle);
  \draw[->, pickyGray] (run) to[loop above] node[above, font=\scriptsize]{Tick / regulate} (run);
\end{tikzpicture}
\caption{A small machine as a diagram: circles are states, arrows are transitions with “event / action”. Exactly these arrows become table rows.}
\end{figure}

Every arrow in the diagram becomes a table row. That is the trick: the *diagram* that you
draw anyway translates almost one-to-one into the table.

## The machine as data

```c
typedef enum { RUHE, LAEUFT, N_ZUSTAENDE } zustand_t;
typedef enum { EV_START, EV_STOP, EV_TICK, N_EVENTS } event_t;

typedef struct {
    zustand_t folge;        /* target state                */
    void (*aktion)(void);   /* to be executed on transition */
} uebergang_t;

/* The whole logic in ONE table: [state][event] */
static const uebergang_t tabelle[N_ZUSTAENDE][N_EVENTS] = {
    /*            EV_START              EV_STOP             EV_TICK            */
    [RUHE]   = { {LAEUFT, motor_an},   {RUHE,   NULL},     {RUHE,   NULL}     },
    [LAEUFT] = { {LAEUFT, NULL},       {RUHE,   motor_aus},{LAEUFT, regeln}   },
};

static zustand_t z = RUHE;

/* Process an event: look up table, action, change state */
void fsm_ereignis(event_t ev) {
    const uebergang_t *u = &tabelle[z][ev];
    if (u->aktion) { u->aktion(); }   /* execute action, if present */
    z = u->folge;                     /* change into the target state      */
}
```

The *entire* logic stands in `tabelle[][]` --- every cell says where you go and what you do. The
processing function `fsm_ereignis` is tiny and *never changes*, no matter how complex the machine
becomes: it only looks up `[state][event]`, executes the action, and changes the state.

\begin{hinweis}[When table, when switch?]
The table shines with \emph{many} states and events: it holds the logic in one place,
makes gaps visible (an empty cell stands out), and cleanly separates the \emph{what} (the data in the
table) from the \emph{how} (the one processing function). For a \emph{small} machine
with two or three states, by contrast, a \texttt{switch} is often more readable and needs no scaffolding of
structs and function pointers. The rule of thumb: few states → \texttt{switch}; many, or a
machine that often grows → table. Both describe the same diagram (Chapter 51) --- only the
representation in the code differs.
\end{hinweis}

\begin{aufgabe}[Adding a transition]
The machine above is to get a third state \texttt{FEHLER}: from \texttt{LAEUFT} a
new event \texttt{EV\_UEBERSTROM} leads to \texttt{FEHLER} (action \texttt{not\_aus}); in
\texttt{FEHLER} only \texttt{EV\_START} leads back to \texttt{RUHE} (action \texttt{reset}), all
other events stay in \texttt{FEHLER}. Which changes to \emph{table} and \emph{code}
are needed --- and why is this so clear with the table form?
\end{aufgabe}

\begin{loesung}
\textbf{Changes:} \textbf{(1)} Take the state and the event into the \texttt{enum}s:
\texttt{FEHLER} into \texttt{zustand\_t}, \texttt{EV\_UEBERSTROM} into \texttt{event\_t} (each before the
closing \texttt{N\_...}, so the count marker is right). \textbf{(2)} Extend the table --- it
now has \texttt{N\_ZUSTAENDE} $\times$ \texttt{N\_EVENTS} cells. You add the column
\texttt{EV\_UEBERSTROM} for all states (in \texttt{LAEUFT}: \texttt{\{FEHLER, not\_aus\}}; otherwise
mostly staying in the own state) and a new row \texttt{[FEHLER]}, in which only
\texttt{EV\_START} leads to \texttt{\{RUHE, reset\}} and all the rest are \texttt{\{FEHLER, NULL\}}.
\textbf{(3) To the code \texttt{fsm\_ereignis} \emph{nothing} changes} --- that is exactly the
gain. \textbf{Why so clear:} the entire extension is \emph{data}, no new
program logic. You read the state diagram and enter the new arrows as rows/columns; the
processing function stays untouched. A forgotten reaction stands out at once, because the cell
is then empty (or obviously wrong) --- with a \texttt{switch} staircase you would have to search every
\texttt{case} and could easily overlook a case. \textbf{The lesson:} the
table form turns “change behaviour” into “change data” --- safer, more local, and readable directly from
the diagram. That is exactly what the initial scaffolding of struct and function-pointer
table pays off for (Chapters 51, 89i).
\end{loesung}

Tables can thus even steer behaviour. So far it has been about values that *stand fixed* --- computed
or looked up. But sometimes you need the exact opposite: a value that is *not*
predictable. Where a microcontroller takes randomness from is clarified by the next chapter.
