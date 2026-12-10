# 89hb From Seconds to Date: Calendar Arithmetic

\epigraph{“The clock counts seconds stubbornly. That this becomes a Tuesday in March is pure reckoning art.”}{--- Mammut}

A real-time clock (Chapter 77) often counts only one thing: the seconds since a fixed start point
(the *epoch*). That is frugal and unambiguous --- but a human wants to see “10 December 2026,
14:30”, not a seconds monster. Converting from a seconds counter into year, month,
day, hour is a small, instructive arithmetic task that gets by entirely without floating point. This
chapter carries it through.

## The easy part: time of day from seconds

The time of day is pure division with remainder. From the seconds counter you pull out second, minute, and hour
with `%` and `/`, and the full day index by division through the seconds of a day:

```c
uint32_t sek = rtc_sekunden();          /* seconds since the epoch  */
uint8_t  s = sek % 60u;                 /* second 0..59             */
uint8_t  m = (sek / 60u) % 60u;         /* minute 0..59             */
uint8_t  h = (sek / 3600u) % 24u;       /* hour   0..23             */
uint32_t tage = sek / 86400u;           /* full days since epoch    */
```

86400 is the number of seconds in a day ($24 \cdot 60 \cdot 60$). Up to here everything is a
sequence of divisions and remainders --- exactly the mechanics from the previous chapter, only with other
divisors.

## The hard part: the date from the day index

Getting from the *day index* (how many days since the epoch) to the calendar date is trickier, for
months are *of different lengths* and there are *leap years*. You count the days off year by year,
then month by month:

```c
/* tage = full days since 1 Jan 2000; delivers year, month (1..12), day (1..31) */
void tage_zu_datum(uint32_t tage, uint16_t *jahr, uint8_t *monat, uint8_t *tag) {
    uint16_t j = 2000;
    for (;;) {                               /* subtract whole years */
        uint16_t jahrestage = schaltjahr(j) ? 366u : 365u;
        if (tage < jahrestage) { break; }
        tage -= jahrestage;  j++;
    }
    static const uint8_t ml[12] = {31,28,31,30,31,30,31,31,30,31,30,31};
    uint8_t mo = 0;
    for (;;) {                               /* subtract whole months */
        uint8_t mt = ml[mo];
        if (mo == 1 && schaltjahr(j)) { mt = 29u; }   /* February in a leap year */
        if (tage < mt) { break; }
        tage -= mt;  mo++;
    }
    *jahr = j;  *monat = (uint8_t)(mo + 1u);  *tag = (uint8_t)(tage + 1u);
}
```

The month lengths stand in a small *lookup table* `ml[]` (the next chapter devotes
itself to this tool in detail) --- February gets its 29th day in a leap year as a
special case. The leap-year rule itself is notorious:

```c
/* leap year: divisible by 4, but not by 100 -- except by 400 */
bool schaltjahr(uint16_t j) {
    return (j % 4u == 0u && j % 100u != 0u) || (j % 400u == 0u);
}
```

\begin{hinweis}[Apply the leap-year rule in full]
The most common date error is the \emph{half} leap-year rule: checking only “divisible by 4”.
That is right most of the time --- but not at century turns: 1900 was \emph{not} a leap year (by 100,
not by 400), 2000 \emph{was} one (by 400). The full rule reads: by 4 yes, but
not by 100, unless also by 400. Whoever leaves out the exception is off by a day from the next
“by-100-but-not-400” year (2100) --- an error built in today and
discovered only decades later. For long-lived firmware (Chapter 87) the full
rule always pays off.
\end{hinweis}

\begin{aufgabe}[Determining the weekday]
The seconds counter counts from midnight of 1 January 2000. That day was a \emph{Saturday}. How
do you determine the weekday from the day index (full days since 1 Jan 2000) --- and why is that
much easier than the date?
\end{aufgabe}

\begin{loesung}
The weekday is a pure \textbf{modulo-7 calculation} and needs \emph{no} year/month loop.
The weekdays repeat stubbornly every 7 days --- independent of month lengths and leap years.
Since day 0 (1 Jan 2000) was a Saturday, it holds:
\begin{verbatim}
/* 0=Saturday, 1=Sunday, 2=Monday, ... 6=Friday */
uint8_t wochentag = (uint8_t)((tage + 0u) % 7u);   /* +0, because day 0 = Saturday */
\end{verbatim}
If you want the usual counting (0 = Monday), you shift the offset accordingly: 1 Jan 2000 was
a Saturday, so $(tage + 5) \bmod 7$ for “0 = Monday”. \textbf{Why so much easier than the
date:} the weekday cycle is \emph{completely uniform} --- every week has seven days, always,
without exception. The date, by contrast, struggles with \emph{unequal} month lengths and the leap-year
exception, which is why it needs the loops and the special-case handling. The modulo calculation captures
the uniformity in \emph{one} operation. \textbf{The lesson:} where a cycle is really regular
(seconds, minutes, weekdays), \texttt{\%} suffices; only the \emph{irregularity} of months
and years forces the more laborious way. So you first check whether the quantity sought is uniformly
cyclic --- then the calculation is trivial.
\end{loesung}

The calendar arithmetic already leaned on a small table of month lengths. This tool ---
reading off precomputed values instead of computing them --- is so powerful that the next chapter is
entirely devoted to it.
