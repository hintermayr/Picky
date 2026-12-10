# 45 Style and Maintainability

\epigraph{“Code is written once and read a hundred times. Write for the hundred readers, not for the one writer.”}{--- Mammut}

A program has two lives. In the first, one writes it. In the second, far longer one, one
reads it again --- to hunt a bug, to add a function, to understand what one's own self was
thinking a year ago. Good style is no sense of beauty, it is consideration for these
readers. In this chapter we gather the habits that keep code readable and maintainable ---
especially in firmware, where a device often lives a decade.

## Names that speak

```c
/* Bad: What is x? What is 50? */
if (x > 50) { p(1); }

/* Good: the code reads like a sentence */
#define TEMP_WARNSCHWELLE_ZEHNTEL  500   /* 50.0 °C */
if (temperatur_zehntel > TEMP_WARNSCHWELLE_ZEHNTEL) {
    warn_led_setzen(1);
}
```

### The description in detail

Both versions do the same thing. The first forces every reader to guess: what does `x`
measure? Why 50? What does `p` do? The second *explains itself*. `temperatur_zehntel` says
what it is and in what unit; `TEMP_WARNSCHWELLE_ZEHNTEL` gives the number 500 a name and a
purpose; `warn_led_setzen(1)` says what happens. None of this makes the program bigger or
slower --- the preprocessor replaces the constant, the compiler perhaps even inlines the
function. It costs nothing and gives comprehensibility. That is the best trade in
programming.

\begin{hinweis}[Magic numbers are borrowed time]
A bare number in the middle of the code --- a "magic number" --- is a promise to the
future that one rarely keeps: "I surely know what 50 means." In six months one no longer
does. Worse: if the same 50 turns up in three places and the threshold changes, one
changes two of them and overlooks the third --- the classic maintenance error. A named
\texttt{\#define} in \emph{one} place turns it into a single truth.
\end{hinweis}

## Functions that do one thing

A good function does *one* thing and bears a name that names that thing. If a function
gets too long or its name needs an "and," that is the signal to split it.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  big/.style={draw=pickyGray, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=30mm, minimum height=22mm, align=center},
  sm/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=pickyAccent!12,
             minimum width=30mm, minimum height=6mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.9pt, draw=pickyGray}]
  \node[big] (a) {\texttt{alles\_machen()}\\{\scriptsize measure \& compute}\\{\scriptsize \& display \& send}};
  \node[right=16mm of a] (anchor) {};
  \node[sm, above=1mm of anchor] (s1) {\texttt{messen()}};
  \node[sm, below=1mm of s1] (s2) {\texttt{umrechnen()}};
  \node[sm, below=1mm of s2] (s3) {\texttt{anzeigen()}};
  \node[sm, below=1mm of s3] (s4) {\texttt{senden()}};
  \draw[arr] (a) -- (s1);
  \node[font=\scriptsize, pickyAccentD] at ($(a)!0.5!(s1)+(0,-1.6)$) {split};
\end{tikzpicture}
\caption{A big function that "does everything" falls apart into small ones that each do
one thing. Each is by itself understandable, testable, and reusable.}
\end{figure}

This decomposition is more than cosmetics. Small functions can be tested individually
(Chapter 44), understood individually, and reused elsewhere. The weather station from
Chapter 42 lives on exactly this principle: nothing but small tasks, each with a clear
name and a clear duty.

## Comments that explain the why

```c
/* Bad: says what the code says anyway */
i = i + 1;    /* increase i by one */

/* Good: says why -- what the code cannot say */
/* +1, because the sensor counts from channel 1, not from 0 (datasheet p. 14) */
kanal = wahl + 1;
```

### The description in detail

The first comment is worthless --- it repeats what anyone can read. The second is gold: it
explains the *why*, which would never emerge from the code alone, and even points to the
source (the datasheet). The rule: **the code says what happens; the comment says why.**
Good comments explain intentions, pitfalls, references to datasheets, and the reasons for
unexpected decisions --- never the bare mechanics that stand there anyway.

\begin{hinweis}[The best comment is a good name]
Often the urge to comment something is in truth the signal to \emph{name} better. Instead
of \texttt{x /* threshold */} one writes \texttt{schwelle}. Instead of commenting a
cryptic block, one pulls it into a function with a speaking name. Code that explains
itself through names ages better than code that depends on comments --- for comments go
stale quietly when the code changes and they are forgotten; a function name does so more
rarely.
\end{hinweis}

\begin{werkstatt}[Exercise: clean up code]
Before you lies real, working, but ugly code. Rewrite it so that a stranger understands it
in ten seconds --- without changing its behavior.

\begin{verbatim}
void f(void){uint8_t a=hal_adc_read(0);if(a>128){HAL_PIN_WRITE(B,0,1);}
else{HAL_PIN_WRITE(B,0,0);}}
\end{verbatim}
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#define LICHTSENSOR_KANAL   0
#define LAMPE               B, 0
#define DUNKEL_SCHWELLE     128   /* ADC raw value: below this counts as dark */

/* Switches the lamp on when it is darker than the threshold. */
void lampe_nach_helligkeit(void)
{
    uint8_t helligkeit = hal_adc_read(LICHTSENSOR_KANAL);
    uint8_t ist_dunkel = (helligkeit > DUNKEL_SCHWELLE);
    HAL_PIN_WRITE(LAMPE, ist_dunkel);
}
\end{verbatim}

\textbf{What changed --- and what did not.} The \emph{behavior} is identical: the same
channel, the same threshold, the same switching. All that changed is the
\emph{readability}. The function name now says what it does. The three \texttt{\#define}
give the bare numbers and pins a name and a purpose. The intermediate variables
\texttt{helligkeit} and \texttt{ist\_dunkel} turn a nested condition into a readable
sentence, and the direct \texttt{HAL\_PIN\_WRITE(LAMPE, ist\_dunkel)} saves the
\texttt{if/else} entirely (a truth value \emph{is} already 0 or 1).

\textbf{The lesson.} Cleaning up does not mean rebuilding. Not a byte more flash, not a
microsecond slower --- and yet a completely different code for whoever reads it in a year.
This kind of diligence pays off every time someone (often oneself) comes back. Good style
is compassion for the future reader.
\end{loesung}

Speaking names, small functions, comments for the why --- these are the habits that keep
code alive over the years. And yet: at some point, in spite of everything, a device does
not do what it should. Then begins perhaps the most instructive activity of the whole
craft --- debugging. To it, and to the stories it writes, belongs the final chapter.
