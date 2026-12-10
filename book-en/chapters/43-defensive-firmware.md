\part{Craft and Quality}

# 43 Defensive Firmware

\epigraph{“Code that works only in good weather is a fair-weather bridge. A bridge is built for the storm.”}{--- Mammut}

Up to here we have written code that *works* --- when all goes well. Now we learn to write
code that still acts with dignity even when things do *not* go well: when a sensor jams,
an input is nonsensical, memory runs out, or a value overflows. Firmware often runs for
years without supervision, in devices nobody thinks about anymore. To program defensively
means to build for that silent, continuous operation.

## The three enemies

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=5mm,
  box/.style={draw=pickyAccent, line width=0.7pt, rounded corners=2pt, fill=codeBg,
              minimum width=34mm, minimum height=14mm, align=center},
  arr/.style={-{Stealth[length=2mm]}, line width=0.8pt, draw=pickyGray}]
  \node[box] (in) {\textbf{Bad inputs}\\{\scriptsize too big, too long,}\\{\scriptsize nonsensical}};
  \node[box, right=8mm of in] (st) {\textbf{Bad states}\\{\scriptsize sensor stuck,}\\{\scriptsize division by 0}};
  \node[box, right=8mm of st] (ti) {\textbf{Bad time}\\{\scriptsize overflow, hang,}\\{\scriptsize endless waiting}};
\end{tikzpicture}
\caption{The three sources of misfortune in firmware. Defensive code reckons with every
one of them --- before it strikes.}
\end{figure}

## Enemy 1: check inputs

Every number that comes from outside --- over UART, from the EEPROM, from a sensor --- is
*suspect* until it has been checked. We saw it with the console command `pwm 999` (Chapter
36): without a limit, a typo feeds the hardware with nonsense.

```c
/* Bad: trusts the input blindly */
void helligkeit_setzen(uint8_t prozent) {
    hal_pwm_duty_pct(prozent);          /* prozent = 200? -> nonsense */
}

/* Good: limits and reports */
int8_t helligkeit_setzen(uint8_t prozent) {
    if (prozent > 100) return -1;        /* reject, do not guess   */
    hal_pwm_duty_pct(prozent);
    return 0;                            /* 0 = everything is fine */
}
```

### The description in detail

The bad variant passes `prozent` on unchecked. If 200 arrives there, the behavior of the
PWM is at best undefined. The good variant *checks first* and *gives information*: it
rejects nonsense with a return value, instead of silently guessing a substitute value.
This pattern --- functions return a status code, and the caller checks it --- runs through
every robust codebase. The convention "0 means success, negative means error" is ancient
and understood everywhere.

\begin{hinweis}[Check at the edge, trust in the core]
One checks inputs once, at the \emph{boundary} of the system --- where data comes in. Once
a value has been recognized as valid, the inner code may trust it and need not check again
everywhere. This separation into a distrustful \emph{edge layer} and a trusting \emph{core}
keeps the code both safe and readable. A program that checks everywhere is as hard to read
as one that checks nowhere.
\end{hinweis}

## Enemy 2: secure states

What does the code do when a sensor does not answer? Naive wait-loop code hangs
*forever*. Defensive code waits with a *time limit*.

```c
/* Bad: hangs forever if the flag never comes */
while (!sensor_bereit()) { }

/* Good: gives up after a while */
uint16_t versuche = 0;
while (!sensor_bereit()) {
    if (++versuche > 10000) {
        fehler_melden(FEHLER_SENSOR_TIMEOUT);
        break;                          /* do not wait forever */
    }
}
```

### The description in detail

The naive loop has a fatal assumption: that `sensor_bereit()` will *at some point* become
true. If the sensor fails, it never will --- and the device freezes until someone pulls
the plug. The defensive loop counts its attempts and *gives up* when a generous upper
limit is exceeded. It reports the error and returns, instead of dragging the whole device
with it into the abyss. A timeout turns a *total failure* into a *manageable fault* ---
perhaps the most important reflex of defensive firmware.

\begin{hinweis}[The watchdog as a last net]
Against the case that the code hangs \emph{in spite of everything} --- in a loop nobody
thought of ---, there is the \emph{watchdog timer} (Chapter 28): a hardware counter that
resets the chip if the program does not reset it regularly. One resets it in the main
program (\texttt{CLRWDT()}); if the code hangs, that stops happening, and the watchdog
restarts the device. It does not replace timeouts --- it is the \emph{last} net beneath
all the others.
\end{hinweis}

## Enemy 3: overflow and division

The third enemy we already know from Chapter 11: numbers that grow beyond their type, and
division by zero. Defensive code reckons with both.

```c
uint16_t mittel(const uint16_t *werte, uint8_t n) {
    if (n == 0) return 0;                 /* catch division by 0!     */
    uint32_t summe = 0;                   /* 32 bits against overflow */
    for (uint8_t i = 0; i < n; i++)
        summe += werte[i];
    return (uint16_t)(summe / n);
}
```

### The description in detail

Two precautions in five lines. First: `if (n == 0) return 0` --- a division by zero is not
"infinity" on the PIC but undefined behavior, which leads to a wrong result or a crash.
The check costs one comparison and saves the device. Second: `summe` is `uint32_t`
although the values are 16 bit --- because their *sum* can grow beyond 65,535 (Chapter 11).
The wider type for the intermediate sum is the standard defense against overflow. Neither
are tricks, but fixed habits one trains into oneself until one no longer makes them
consciously.

\begin{werkstatt}[Exercise: read an EEPROM value robustly]
A device reads a calibration number (0…100) from the EEPROM at startup. But a fresh,
never-written EEPROM delivers \texttt{0xFF}. Write a function that reads the value safely
and, on nonsense, takes a sensible default value.
\end{werkstatt}

\begin{loesung}
\begin{verbatim}
#define KALIB_ADR     0x10
#define KALIB_DEFAULT 50

static uint8_t kalib_lesen(void)
{
    uint8_t v = nvm_read(KALIB_ADR);      /* wrapper from Chapter 29 */
    if (v > 100) return KALIB_DEFAULT;    /* 0xFF (255) or nonsense -> default */
    return v;
}
\end{verbatim}

\textbf{Description.} The core is the check \texttt{v > 100}. A virgin EEPROM delivers
\texttt{0xFF} = 255 --- far outside the allowed range 0…100. Instead of processing this
nonsense as "255\,\% calibration," the function recognizes it and falls back to a
sensible default value. This is exactly the plausibility check that already saved the data
logger in Chapter 41 at its first startup.

\textbf{Why it counts:} A device must start sensibly even at the very first power-on ---
when nothing has ever been stored. The most common beginner's mistake is to assume that
the non-volatile memory already contains sensible values. The first time around, it
contains what the manufacturer put in: usually all ones (\texttt{0xFF}). Whoever bears
this in mind builds devices that "just run" --- and that is exactly the goal of defensive
firmware.
\end{loesung}

Defensive code is an attitude: reckon with the worst, name errors instead of concealing
them, never wait forever. But even the most careful code contains errors --- one must only
find them before the device does so in the field. How to *check*, measure, and test code
before trusting it, the next chapter shows.
