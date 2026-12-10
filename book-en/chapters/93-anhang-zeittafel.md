# Appendix D: A Short Timeline of C

Chapter 2 told the story of C as a narrative. Here it stands as a table --- to look up and
to marvel at how old and how alive this language is at once. The dates follow the generally
accepted history of its origins.

\begin{center}\small
\begin{tabular}{@{}llp{8.2cm}@{}}
\hline
\textbf{Year} & \textbf{Milestone} & \textbf{Meaning} \\
\hline
1967 & BCPL & Martin Richards designs a lean systems language --- the forefather. \\
1969 & B & Ken Thompson simplifies BCPL for the early Unix machines. \\
1972 & \textbf{C is born} & Dennis Ritchie extends B with types and builds C, to write Unix in a high-level language. \\
1978 & \textbf{K\&R} & Kernighan and Ritchie publish “The C Programming Language” --- for years \emph{the} standard. \\
1989 & ANSI C (C89) & The American standards body officially standardizes C for the first time. \\
1990 & ISO C90 & The international standard adopts C89 practically unchanged. \\
1999 & \textbf{C99} & New types (\texttt{stdint.h}, \texttt{bool}), line comments \texttt{//}, declarations mid-block --- much of what this book uses. \\
2011 & C11 & Concurrency, \texttt{\_Static\_assert}, anonymous structures. \\
2018 & C17 & Maintenance edition: bugs fixed, nothing new. \\
2024 & C23 & The latest refresh --- C stays in motion, more than half a century after its birth. \\
\hline
\end{tabular}
\end{center}

## The PIC side --- hardware alongside the language

While C matured, the PIC family developed. The table below places the most important milestones
beside it; some dates are approximations for the broad market introduction (Chapter 5).

\begin{center}\small
\begin{tabular}{@{}llp{8.0cm}@{}}
\hline
\textbf{Year} & \textbf{Milestone} & \textbf{Meaning} \\
\hline
1976 & PIC origin & At General Instrument the first PIC core is created as a simple
peripheral controller (\emph{Peripheral Interface Controller}). \\
1989 & Microchip & Microchip Technology becomes independent and turns the PIC into a product. \\
around 1993 & EEPROM on board & The PIC16C84 brings serially programmable memory --- one can rewrite the
chip over and over without UV erasure. \\
around 1998 & Flash breakthrough & The PIC16F84 with flash becomes the darling of a whole
generation of hobbyists. \\
2000s & PIC18 & The 8-bit world grows larger and more C-friendly (more memory, a better
instruction set). \\
around 2004 & dsPIC & 16-bit \emph{Digital Signal Controller} --- PIC meets signal processing. \\
around 2007 & PIC24 \& PIC32 & 16-bit (PIC24) and 32-bit on a MIPS basis (PIC32) --- markedly more
computing power. \\
from about 2017 & PIC32C (ARM) & After the Atmel acquisition, PIC32 variants with an ARM Cortex-M core
join in. \\
\hline
\end{tabular}
\end{center}

Read side by side, the two tables show the same wonder from two directions: a language born in 1972
today programs chips whose newest cores came into being half a century later --- and the same basic
grips from the early chapters carry from the tiny PIC10 all the way to the 32-bit ARM.

\begin{hinweis}[Why this matters for the PIC world]
The embedded world is conservative: many PIC compilers rest on C89/C90, some
offer C99 or more. The tools of this book --- SDCC and the XC line --- understand
the C99 comforts we have relied on (fixed widths from
\texttt{stdint.h}, \texttt{for (uint8\_t i = 0; \ldots)}). Whoever writes for very old chips or
exotic compilers, though, should check which standard they support --- for the
language may be fifty years old, yet not every compiler knows its latest
chapters. That a C born in 1972 today programs an ARM Cortex PIC32 sold in 2024
is one of the most remarkable continuities in the whole history of technology.
\end{hinweis}
