\part{Toolbox: recurring techniques}

# 89h A Command Interpreter for the Console

\epigraph{“A serial console is the cockpit of the device --- and a command interpreter its joystick.”}{--- Mammut}

Almost every device sooner or later gets a serial console (Chapter 36): a way to type in commands
over UART or USB-CDC and read answers --- for configuring, for checking on the
line, for debugging. The heart of this console is a *command interpreter*: it gathers
incoming characters into a line, splits it into command and arguments, and calls the fitting
function. This chapter builds such an interpreter --- small, non-blocking, and easily
extensible.

## The structure in three stages

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=9mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=24mm, minimum height=9mm, fill=codeBg]
  \node[bx] (sammeln) {1. Collect\\characters → line};
  \node[bx, right=10mm of sammeln] (zerlegen) {2. Split\\line → words};
  \node[bx, right=10mm of zerlegen] (ausfuehren) {3. Execute\\word → function};
  \draw[->, pickyGray] (sammeln) -- node[above, font=\scriptsize]{\textbackslash n} (zerlegen);
  \draw[->, pickyGray] (zerlegen) -- node[above, font=\scriptsize]{argv} (ausfuehren);
\end{tikzpicture}
\caption{The command interpreter in three stages: gather characters into a line, split the line into words, call the function for the first word.}
\end{figure}

## Stage 1: Gather characters into a line --- without blocking

The characters arrive one by one, often over an interrupt (Chapter 22) into a ring buffer
(Chapter 52). The interpreter pulls them out in the main run and appends them to a line, until a
line end comes. It *never* waits blocking for the next character --- it returns if
none is there right now, and tries again on the next pass:

```c
static char zeile[64];
static uint8_t len = 0;

/* call on every main-loop pass; processes what is there */
void konsole_tick(void) {
    int c;
    while ((c = uart_lies_nichtblockierend()) >= 0) {  /* -1 = nothing there */
        if (c == '\n' || c == '\r') {
            zeile[len] = '\0';          /* terminate the line */
            if (len > 0) { befehl_ausfuehren(zeile); }
            len = 0;                     /* reset for the next line */
        } else if (len < sizeof(zeile) - 1) {
            zeile[len++] = (char)c;      /* append character, with limit check */
        }
        /* else: line too long -> discard character (no overflow!) */
    }
}
```

\begin{hinweis}[The limit check is not optional]
The condition \texttt{len < sizeof(zeile) - 1} is the most important thing about this function. Without it
an input line that is too long writes past the array end --- a classic
buffer overflow that destroys neighbouring variables or crashes the device
(Chapters 43, 72). Every input from outside is potentially too long, too short, or contains
the unexpected; defensive firmware \emph{always} checks the limit \emph{before} it writes. The
one reserved byte (\texttt{-1}) is for the terminating \texttt{'\textbackslash 0'}.
\end{hinweis}

## Stages 2 and 3: Split and execute

The finished line is split at the space into words --- the first is the command, the rest
are arguments. Then you look up the command in a *table* and call the stored function.
A table instead of a long \texttt{if} chain keeps the interpreter clear and easily
extensible:

```c
typedef void (*befehl_fn)(int argc, char *argv[]);
typedef struct { const char *name; befehl_fn fn; } befehl_t;

static const befehl_t tabelle[] = {
    { "led",  cmd_led  },     /* "led on" / "led off"        */
    { "temp", cmd_temp },     /* measures and outputs temperature */
    { "ver",  cmd_ver  },     /* output firmware version     */
};

void befehl_ausfuehren(char *zeile) {
    char *argv[8];
    int argc = zerlege(zeile, argv, 8);     /* separate at spaces */
    if (argc == 0) { return; }
    for (unsigned i = 0; i < sizeof(tabelle)/sizeof(tabelle[0]); i++) {
        if (strcmp(argv[0], tabelle[i].name) == 0) {
            tabelle[i].fn(argc, argv);      /* hit: call the function */
            return;
        }
    }
    uart_schreibe("? unknown command\r\n");
}
```

Adding a new command now means: write a function and enter one line into the table
--- the interpreter itself stays untouched. This *function-pointer table* is the same
pattern that also orders state machines and driver layers (Chapters 51, 34).

\begin{aufgabe}[Hardening the interpreter]
Name three kinds of faulty input that the interpreter above must survive without
crashing, and say in each case which place in the code achieves that (or would have to).
\end{aufgabe}

\begin{loesung}
\textbf{(1) A line that is too long} (more characters than the buffer holds). The limit check
\texttt{len < sizeof(zeile) - 1} in stage 1 catches that: surplus characters are discarded, the array
does not overflow. Without this check there would be a buffer overflow. \textbf{(2) An empty line}
(only Enter pressed). That is caught by \texttt{if (len > 0)} in stage 1 and \texttt{if (argc == 0)} in
stage 3 --- an empty command is silently ignored instead of sending a function off with zero
arguments into the dark. \textbf{(3) An unknown command} (typo). The
loop in stage 3 catches that: if it finds no hit in the table, it outputs “unknown command”
instead of doing something random. \textbf{To consider in addition} (and \emph{not}
yet achieved in the code above): too \emph{many} arguments --- \texttt{zerlege} may fill at most
\texttt{argv} entries (here 8) and must discard surplus words, otherwise the
\texttt{argv} array overflows; and every command \emph{function} must for its part check whether it has got enough
arguments (\texttt{cmd\_led} needs an “on/off”, otherwise it grasps at nothing). The lesson: a
interpreter processes \emph{exclusively} input from outside --- so each of its stages must be
distrustful. Robust consoles do not die of typos (Chapter 43).
\end{loesung}

The interpreter reads commands --- and their arguments come as *text*: the “500” in
\texttt{pwm 500} is a character string, not a number. Before you can reckon with it, you must turn text into
numbers and numbers back into text --- and that, without the heavyweight \texttt{printf}.
That is the subject of the next chapter.
