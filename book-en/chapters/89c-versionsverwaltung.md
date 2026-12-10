# 89c Version Control for Firmware

\epigraph{“Without version control, every change is a leap without a net. With it, it is a step you can take back.”}{--- Mammut}

Every piece of firmware comes into being in many small steps --- and not every one is right. Without a
memory for these steps you are lost: which change brought the bug? What did
the code look like when the device was still running at the customer's? *Version control* (here: Git) gives
firmware a seamless memory and makes every change traceable and reversible. This
chapter shows why it is especially important for firmware --- and what you really need.

## Why firmware in particular needs it

Firmware has a peculiarity that makes version control doubly valuable: a shipped
version runs *for years* in the field, in a device you no longer have in your hands. If after
two years a bug report arrives, you must be able to restore *exactly* the code that sits in that
device --- byte for byte, with the same toolchain version.

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize]
  \tikzstyle{c}=[circle, draw, fill=codeBg, minimum size=5mm, inner sep=0pt]
  \node[c] (a) at (0,0) {};
  \node[c] (b) at (1.4,0) {};
  \node[c] (d) at (2.8,0) {};
  \node[c, fill=pickyAccent, text=white] (e) at (4.2,0) {};
  \node[c] (f) at (5.6,0) {};
  \draw[pickyGray,->] (a)--(b); \draw[pickyGray,->] (b)--(d);
  \draw[pickyGray,->] (d)--(e); \draw[pickyGray,->] (e)--(f);
  \node[pickyGray, font=\scriptsize, align=center] at (a.south) [below=1mm] {first\\commit};
  \node[pickyAccentD, font=\scriptsize, align=center] at (e.north) [above=1mm] {Tag:\\v1.2 (production)};
  \node[pickyGray, font=\scriptsize, align=center] at (f.south) [below=1mm] {keep\\developing};
\end{tikzpicture}
\caption{Every commit is a step with memory; a \emph{tag} marks the shipped version, which you can reproduce exactly at any time.}
\end{figure}

- **Commit:** a snapshot of the whole project with a description --- *what* changed
  and *why* (Chapter 88). The smallest building block of the memory.
- **Tag:** a named pointer to a particular commit --- `v1.2`, the version that went into
  production. With a tag you bring the shipped state back exactly, at any time.
- **Branch:** a line of development alongside the main line --- to develop a new function or
  a bug-fix attempt without endangering the stable state.

## What you really need --- and what does not belong in it

You need not be a Git master. For firmware a few habits go a long way:

1. **Small, frequent commits** with an honest description of the *why*. One commit per
   completed thought --- not one giant commit on Friday.
2. **Tags for every shipment.** The moment firmware leaves a device must be marked in the
   memory.
3. **Branching for the risky.** A new driver, a rebuild --- in a branch, until it runs, then
   back into the main line.

\begin{hinweis}[Generated things do not belong in the archive]
Take \emph{only the source} into version control --- your C code, the configuration, the
documentation, the build files (CMake/Makefile). What does \emph{not} belong in it are the generated
artifacts: the build folder, the \texttt{.hex}, the \texttt{.o}, the \texttt{.pdf}. They arise
anew at any time from the source (that is what the \texttt{.gitignore} is for). Just as little do
\emph{secrets} belong in it (keys, passwords) --- a key once checked in stays in the history
forever. Rule of thumb: what the build generates or what is secret stays out; everything
from which you can \emph{restore} the device stays in.
\end{hinweis}

\begin{aufgabe}[Finding the shipped state again]
A year ago firmware \texttt{v1.0} went into production; since then development has pushed on vigorously. Now
a customer reports a bug in the shipped device. How do you make sure you search for the bug
in the \emph{right} code --- and why would “I roughly remember” be a catastrophe?
\end{aufgabe}

\begin{loesung}
Because \texttt{v1.0} was \emph{tagged} at shipment, you bring exactly that commit back (say
into a new branch, starting from the tag) --- and thus have \emph{exactly} the code that runs in the
customer's device, byte for byte, together with the configuration of the time. Only thus do you search for the bug in the
right state; to search in the \emph{current} code would be pointless, because there everything has
changed over the past year --- the bug might by now look different there, have vanished, or be overlaid by new
ones. \textbf{Why “roughly remembering” is a catastrophe:} firmware is exact --- a
single changed byte, a different compiler version, a different optimization level can change the
behaviour. Whoever reconstructs the shipped state only “roughly” is in truth debugging a
\emph{different} code than the one in the field and is chasing phantoms. The tag turns “roughly” into an
“exactly” --- and that is exactly what it is for. (Ideally you also record the toolchain version, so that the
rebuild really becomes identical --- Chapter 54.)
\end{loesung}

Version control makes sure you know every shipped state. What a piece of firmware is even
\emph{allowed} to ship is determined by standards and approvals --- that is the subject of the last chapter
of this part.
