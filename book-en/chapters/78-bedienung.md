# 78 User Interface: Buttons, Rotary Encoders, Menus

\epigraph{“A good control forgives the shaky hand and guesses the intent.”}{--- Mammut}

A display speaks to the human; now the human is to speak to the device. Input seems simple ---
a button is just a switch, isn't it? --- and is full of pitfalls: buttons bounce, rotary
encoders deliver puzzling signals, and building an understandable menu out of individual knobs
demands structure. Chapter 35 introduced debouncing; here we assemble the building blocks of
the user interface, from the single keypress to the navigable surface.

## The button: more than on and off

A single button carries more information than it seems. Firmware often distinguishes:

- **Short press** --- the basic action.
- **Long press** (*held*) --- a second function, without a second button.
- **Double press** --- a third, like the double-click of a mouse.
- **Release** --- sometimes an event in itself (such as “hold the key down to scroll”).

You win these events by observing the *debounced* button state (Chapter 35) over time: how long
was it pressed? Did a second press come shortly after the first? That is again a *state machine*
(Chapter 51), fed from the stable signal and a measure of time.

\begin{hinweis}[First debounce, then interpret --- never the other way]
The order is law: first you turn the \emph{bouncing} raw signal into a \emph{stable} one
(Chapter 35), and \emph{only then} do you interpret short/long/double. Whoever hunts for a
“double press” on the raw, flickering signal finds nothing but phantom double presses in the
bounce of every single press. The clean chain is: raw signal $\to$ debounce $\to$ stable state
$\to$ gesture recognition. Each stage builds on the clean result of the previous one.
\end{hinweis}

## The rotary encoder: two signals, one direction

A *rotary encoder* --- the turning knob of many devices --- delivers on turning not one level
but *two* offset signals (A and B), in *quadrature*. From the *order* in which A and B switch
you read the *direction*: if A leads B, you turn one way, otherwise the other.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, yscale=0.7]
  \def\hi{1} \def\lo{0}
  \node[pickyGray] at (-0.7,0.5) {A};
  \draw[pickyAccentD, line width=1pt]
    (0,\lo)--(0.5,\lo)--(0.5,\hi)--(1.5,\hi)--(1.5,\lo)--(2.5,\lo)--(2.5,\hi)--(3.5,\hi)--(3.5,\lo)--(4,\lo);
  \node[pickyGray] at (-0.7,-1.5) {B};
  \draw[pickyAccent, line width=1pt]
    (0,\lo-2)--(1,\lo-2)--(1,\hi-2)--(2,\hi-2)--(2,\lo-2)--(3,\lo-2)--(3,\hi-2)--(4,\hi-2);
  \draw[-{Stealth[length=1.4mm]}, pickyGray] (0.5,1.6)--(0.5,1.05);
  \node[pickyGray, font=\scriptsize] at (1.6,1.9) {A leads B $\to$ one direction};
\end{tikzpicture}
\caption{Quadrature: two signals offset by 90°. Which switches first betrays the direction of turn --- the levels alone do not suffice.}
\end{figure}

In practice you best read the rotary encoder in an *interrupt-on-change* (Chapter 22) or in a
fast timer tick: at every edge of A you check the level of B and count a virtual counter up or
down. Thus the turning becomes a number --- the volume, the menu entry, the setpoint.

\begin{hinweis}[Bouncing also strikes rotary encoders]
Mechanical rotary encoders, too, \emph{bounce} at every detent --- and a bouncing step easily
counts twice or in the wrong direction, so the value “shivers” while turning. The remedy:
debounce the signals as well (a small RC filter in hardware or a short time lockout in
software), or use a \emph{state table} that counts only \emph{valid} quadrature transitions as
a step and discards the bounce as invalid transitions. The latter is the robust standard
solution for rotary encoders.
\end{hinweis}

## From the knob to the menu

Individual inputs become a *user interface* only when a structure orders them: a *menu*. That,
too, is a state machine --- the current *screen* is the state, the inputs (up, down, select,
back) are the events that switch between screens. A clean implementation describes the menu as
*data*, not as nested `if` chains: a table of entries, each with text, an action, and a
reference to the submenu.

```c
typedef struct menu_eintrag {
    const char *text;
    void (*aktion)(void);              /* what "select" does (or NULL) */
    const struct menu_eintrag *unter;  /* submenu (or NULL)            */
} menu_eintrag_t;
```

Thus the menu becomes a *data structure* that you extend by adding rows --- not code you rebuild.
The navigation (move cursor, go in, go back) is the same small machine for *every* menu. This is
the same philosophy as with the scheduler (Chapter 67) and the configurator (Chapter 48):
behavior as a table, not as a tangle.

\begin{aufgabe}[Separating long and short press]
Design the state machine that produces from a \emph{debounced} button signal the three events
“short press”, “long press”, and “released”. Which states and which measure of time do you
need --- and when exactly does “short” fire versus “long”?
\end{aufgabe}

\begin{loesung}
Three states suffice: \texttt{FREI}, \texttt{GEDRÜCKT}, \texttt{LANG\_GEMELDET}. One measure of
time: the hold duration (from a timer, Chapter 21), plus a threshold, say 600\,ms. Course:
\textbf{FREI} $\to$ on press start to \texttt{GEDRÜCKT}, remember the start time. In
\textbf{GEDRÜCKT}: if \emph{released} before the 600\,ms are up, “\textbf{short press}” fires
(and “released”), back to FREI. If 600\,ms pass \emph{without} a release, “\textbf{long
press}” fires \emph{immediately} (not only on release!) and you go to \texttt{LANG\_GEMELDET}
so as not to repeat it. In \textbf{LANG\_GEMELDET}: on release only “released”, back to FREI.
The fine point: “short” is decided \emph{on release} (you know only then that it was short),
“long” by contrast \emph{on reaching the threshold} (you should feel the long action while
still holding, not only on release). It is exactly this separation --- short at the end, long
in the middle --- that makes the interface feel natural. And it works only on the
\emph{debounced} signal, otherwise the bounce counts as multiple presses.
\end{loesung}

With button, rotary encoder, and menu the device gives the human a hand to steer by. All these
building blocks --- display, input, control, communication --- have so far run in one cooperative
loop (Chapter 67). Sometimes, though, a system grows so large that a true operating system pays
off. When that is the case and what an RTOS offers is clarified in the next chapter.
