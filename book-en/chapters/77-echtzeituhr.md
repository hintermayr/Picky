# 77 Real-Time Clock: Date and Time Over Years

\epigraph{“Delays measure moments. A clock carries the years.”}{--- Mammut}

So far it has been about *short* time --- delays, timer ticks, baud rates. But many devices
must know the *long* time: the date, the time of day, across years, even across power failures.
A data logger stamps its values, a timer switch follows the calendar, a device notes when it
was last serviced. For this there is the *real-time clock* (RTC). This chapter shows how it
ticks, how to store time sensibly, and where the pitfalls of time reckoning lurk.

## The problem: time that survives the reset

An ordinary timer (Chapter 21) starts over at every restart --- it knows nothing of yesterday.
A real-time clock, by contrast, *keeps counting*, even when the main processor sleeps or
restarts, often buffered by a small battery. There are two ways:

- **Built-in RTC:** Many PICs (especially the larger ones) have an RTC module on board that
  counts from a separate, slow clock and keeps running even in deep sleep.
- **External RTC chip:** A dedicated chip (the DS3231, for instance) holds date and time, often
  very accurately temperature-compensated, and is read over I²C (Chapter 58). A coin cell
  bridges the power failure.

\begin{hinweis}[The 32.768 kHz crystal --- an odd number with a reason]
Real-time clocks almost always run from a crystal with the strange frequency 32\,768\,Hz. The
reason is beautiful: $32\,768 = 2^{15}$. Divide this frequency by two 15 times --- which in
hardware is just a chain of flip-flops --- and out comes \emph{exactly} 1\,Hz: one pulse per
second. That is why practically every clock in the world ticks at this odd number; it is the
most natural bridge from a crystal to the second.
\end{hinweis}

## Storing time: the count since a reference date

How do you hold a point in time in memory? Date and time as separate fields (year, month, day,
hour \dots) are unwieldy to compute with. The elegant solution: *a single counter* --- the
number of seconds since a fixed *reference date* (the *epoch*). The Unix world counts from 1
January 1970; many microcontrollers take their own reference date. As a `uint32_t` this counter
holds over 136 years of seconds.

```c
typedef uint32_t zeitstempel_t;   /* seconds since the reference date */

/* The difference of two points in time is simply a subtraction: */
uint32_t sekunden_zwischen(zeitstempel_t a, zeitstempel_t b) {
    return (a > b) ? (a - b) : (b - a);
}
```

The advantage: *computing* with time becomes trivial --- differences, comparisons, “in 300
seconds” is an addition. Only for *display* do you convert the counter into
year/month/day/hour. Thus you separate the convenient *computing* (one counter) from the human
*reading* (calendar fields) --- exactly as with fixed-point the machine number is separated from
the display (Chapter 53).

## The pitfalls of time reckoning

Time is full of traps that have brought down even large systems:

- **Leap years.** Every four years one day more --- but not every hundred, yet every four
  hundred. Implementing the rule in full (not just “divisible by 4”) is mandatory, else the
  calendar drifts.
- **The overflow.** A 32-bit second counter since 1970 overflows in 2038 (the famous
  “Year-2038 problem”). For devices with a long service life you choose a later reference date
  or a 64-bit counter.
- **Time zones and daylight saving.** The *internal* time is best held in a single, neutral
  time (UTC); time zone and daylight saving are added only for display. Whoever computes
  internally in local time despairs at the daylight-saving changeover, where an hour is missing
  or occurs twice.

\begin{hinweis}[Internally UTC, outside local time]
The golden rule of time programming: \emph{Store and compute in UTC, display in local time.} A
single, jump-free time base inside makes all differences and comparisons unambiguous; the whole
complexity of time zones and daylight saving stays confined to the \emph{display}, where it
belongs. Mix the two and you get the notorious bugs in which an event seemingly happens before
its predecessor or a duration is suddenly off by an hour.
\end{hinweis}

\begin{aufgabe}[Leap year and length of the day]
Write \texttt{uint8\_t ist\_schaltjahr(uint16\_t jahr)} fully correctly (not just “by 4”). How
many days does February 2000 have, how many does 1900 --- and why is precisely this difference
the trap on which many naive implementations founder?
\end{aufgabe}

\begin{loesung}
\begin{verbatim}
uint8_t ist_schaltjahr(uint16_t jahr) {
    if (jahr % 400 == 0) { return 1; }   /* by 400: leap year        */
    if (jahr % 100 == 0) { return 0; }   /* by 100 (not 400): none   */
    if (jahr %   4 == 0) { return 1; }   /* else by 4: leap year     */
    return 0;
}
\end{verbatim}
The order of the checks is decisive: first 400, then 100, then 4. \textbf{February 2000} has
\textbf{29} days ($2000 \% 400 == 0$, so a leap year). \textbf{February 1900} has \textbf{28}
days ($1900$ is divisible by 100, but \emph{not} by 400 --- \emph{not} a leap year). That is
exactly the trap: the naive rule “divisible by 4” makes \emph{both} leap years and is wrong
for 1900. Because 2000 “happens” to be divisible by 400, the bug went unnoticed for a long
time --- many programs that checked only “\% 4” worked seemingly correctly around 2000 and
would not have failed until 2100 (by 100, not 400 --- \emph{not} a leap year). The complete rule
costs two more lines and spares you a bug that shows itself only after decades.
\end{loesung}

With the real-time clock the device knows *when* it is. What is still missing is the bridge to
the human in the other direction --- input: buttons, rotary encoders, menus. How one reads input
elements cleanly and assembles them into an interface is what the next chapter shows.
