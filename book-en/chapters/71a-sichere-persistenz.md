# 71a Settings that survive a power loss

\epigraph{“The most dangerous moment in the life of a setting is the one in which you write it down.”}{--- Mammut}

Chapter 29 clarified *how often* one may write to the EEPROM without wearing it out.
This chapter clarifies the more delicate question: what if the power fails exactly
*during* the writing? A write operation is not indivisible --- a settings block of
several bytes is laid down byte by byte. If the supply breaks off in the middle, a
*half-written*, self-contradictory record remains. At the next start the device reads
this hodgepodge as a valid setting --- and behaves at best oddly, at worst
dangerously. With two ingredients --- a checksum (Chapter 71) and a second storage
location --- the laying-down becomes power-loss-safe.

## Ingredient 1: proving validity

One never lays down the settings block bare, but surrounds it with markers by which
one recognizes its *integrity*:

```c
typedef struct {
    uint16_t magic;      /* fixed identifier, e.g. 0xCAFE -- "a block lies here" */
    uint16_t seq;        /* sequence number: which block is the younger?         */
    config_t daten;      /* the actual settings                                  */
    uint16_t crc;        /* CRC over magic..daten (Chapter 71)                   */
} eintrag_t;
```

When reading, one checks `magic` and recomputes the CRC. If it does not match, the
write operation was incomplete --- the record is *invalid* and is discarded. That
alone already prevents half data from passing as genuine. But if the only block is
invalid, one would stand without settings. Hence the second ingredient.

## Ingredient 2: never overwrite the last good copy

One keeps *two* storage locations, A and B, and always writes into the *currently
inactive* one. Only when the new block stands completely and with a valid CRC is it,
through its higher sequence number, the new “winner”. A power loss in the middle of
writing then damages only the inactive location --- the old, valid one stays
untouched.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \node[draw, fill=codeBg, minimum width=30mm, minimum height=10mm, align=center] (a) {Slot A\\ seq=7, CRC ok};
  \node[draw, fill=pickyAccentD!15, minimum width=30mm, minimum height=10mm, align=center, right=14mm of a] (b) {Slot B\\ seq=6, CRC ok};
  \node[below=4mm of a, align=center, font=\scriptsize] {current winner\\ (highest valid seq)};
  \node[below=4mm of b, align=center, font=\scriptsize] {target of the next\\ write (seq=8)};
  \draw[->, pickyAccentD, thick] (a.north) to[bend left=30] node[above, font=\scriptsize]{write here} (b.north);
  \node[below=16mm of $(a)!0.5!(b)$, align=center, font=\scriptsize, text width=68mm]
    {Failure while writing B $\rightarrow$ B invalid, but A (seq=7) stays intact.\\
     Only when B stands with seq=8 and a valid CRC does B take over.};
\end{tikzpicture}
\caption{A/B method (ping-pong): writing always goes into the inactive location. The youngest \emph{valid} block wins, so that at least one intact copy always exists.}
\end{figure}

```c
/* Reading: choose the youngest VALID of the two blocks */
const eintrag_t *aktiver_block(void) {
    const eintrag_t *a = lese_slot(SLOT_A);
    const eintrag_t *b = lese_slot(SLOT_B);
    bool a_ok = a->magic == 0xCAFE && crc16(a) == a->crc;
    bool b_ok = b->magic == 0xCAFE && crc16(b) == b->crc;
    if (a_ok && b_ok) return (int16_t)(a->seq - b->seq) > 0 ? a : b; /* the younger */
    if (a_ok) return a;
    if (b_ok) return b;
    return NULL;   /* both broken -> load factory settings */
}
```

The sequence numbers are compared with a signed difference, so that even the overflow
($65535 \rightarrow 0$) is correctly recognized as “B is younger”.

\begin{hinweis}[The golden rule and the flash trap]
The one rule from which everything follows: \textbf{Never erase or overwrite the only
valid copy before the new one stands completely and checked.} With \emph{flash}
(instead of EEPROM) a pitfall is added: flash is erased \emph{page by page}, and a
power loss \emph{during the erasing} leaves a half-erased page. Exactly against that
the A/B method protects --- if A and B lie in different pages, an erase error only ever
hits the inactive one. For values that change very often, the A/B pattern can be
extended to a \emph{ring buffer} over many slots (Chapter 85): the same principle, more
locations, longer lifetime.
\end{hinweis}

\begin{aufgabe}[The device that died while saving]
A flow meter lays down its calibration factor at a fixed EEPROM address and overwrites
it on every recalibration *in place*. After a power loss during a calibration the
device shows completely absurd values at the next start and can no longer be operated.
\textbf{(a)} What happened? \textbf{(b)} Redesign the storage so that a failure leads
at *no* point in time to total loss. \textbf{(c)} What should the device do if *both*
copies are invalid?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} The failure hit the writing in the middle of the calibration factor: at
the fixed address there now stands a half-old, half-new --- that is, senseless ---
value. Since there is no validity check, the device reads this garbage as the genuine
factor and computes with it; since there is no second copy, the good old value is
irretrievably overwritten. \textbf{(b)} Two slots A and B, each with \texttt{magic},
\texttt{seq}, factor and CRC. When calibrating, one writes into the inactive slot
(data, raised sequence number, then the CRC) and does not touch the active one. At the
start one chooses the youngest slot with a valid CRC. A failure during the writing
damages only the inactive slot; the old factor stays fully preserved and is simply
used on --- the user loses at most the \emph{one} uncompleted calibration, never the
device. \textbf{(c)} If both copies are invalid (say at the very first start or after a
rare double error), the device loads a defined \emph{factory default} and reports “not
calibrated”, instead of working with random values. \textbf{The lesson:} persistence
is not “write the value down” but “be able to guarantee a valid value at all times” ---
and that means: check (CRC), double (A/B) and keep the last good copy sacred.
\end{loesung}

With that the data is secured --- on the wire as at rest. Inside the chip a related
question of discipline remains: how does one manage the scarce working memory in
operation when one --- as is required in safe firmware --- may not use `malloc`? Static
memory and the pool patterns are the subject of the next chapter.
