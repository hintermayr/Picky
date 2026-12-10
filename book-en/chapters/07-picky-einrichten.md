# 7 Setting Up the Picky IDE

\epigraph{“Half the work is done when the workbench is tidy.”}{--- Mammut}

Enough theory for a moment --- in this chapter we work. We set up the Picky
extension, bring the toolchains to their place, and make everything ready so that
in the next chapter the first own build succeeds. Whoever has read the preceding
chapters now knows *what* happens in the background; now we see to it that it
actually happens.

## What Picky is --- and what it is not

Picky is an extension for Visual Studio Code that bundles three things one would
otherwise have to connect laboriously by hand: the *building* (invoking the right
compiler chain), the *flashing* (transferring to the chip), and the *debugging* (in
the simulator or over GDB). Added to that is a *configurator* for the hardware and
a portable *HAL*, through which you use the same functions on all families.

What Picky deliberately is *not*: no copy of Microchip's MPLAB X. Picky installs no
compilers for you and does not hide the tools behind an impenetrable facade. It
builds on existing, freely obtainable toolchains and makes them comfortably operable
in VS Code --- entirely in the spirit of this book, which wants to show the machine
and not conceal it.

\begin{hinweis}[The prerequisite]
Picky needs \textbf{Visual Studio Code} and at least \emph{one} installed toolchain.
For learning, the free 8-bit chain suffices (SDCC + gputils + gpsim); for 16-/32-bit
Microchip's XC16 or XC32 respectively are added. The extension checks at startup
what is present and reports the status --- you need guess nothing.
\end{hinweis}

## Providing the toolchains

The compilers live outside of Picky. There are two common ways to install them:
system-wide (with administrator rights) or locally in your own user directory. For
this book we deliberately chose the local way --- everything under a folder like
`~/opt`, without root rights. That keeps the system clean and makes the setup
traceable.

- **Free 8-bit chain:** SDCC (with the PIC port enabled --- beware, some distribution
  packages do *not* ship it and must be replaced by a build of your own), plus the
  *gputils* and the simulator *gpsim*.
- **XC16** for PIC24/dsPIC and **XC32** for PIC32: Microchip's installers place the
  compilers into a directory of your choice. Both bring along their GCC tools.

\begin{hinweis}[Two stumbling blocks we know for you]
In setting up the examples of this project, two traps turned up that can cost many
hours:
\begin{itemize}
  \item \textbf{XC16} does not always apply the device linker script (\texttt{.gld})
    automatically. If it is missing, the register symbols (\texttt{\_TRISB} and
    relatives) stay unresolved at link time. Picky looks for the fitting
    \texttt{.gld} and hands it over with \texttt{-T}.
  \item \textbf{XC32} no longer brings along device headers and linker scripts
    itself but demands a \emph{device family pack} (DFP), which must be named with
    \texttt{-mdfp=}. Picky finds the installed DFP automatically.
\end{itemize}
You no longer have to find out either --- Picky handles it. But to \emph{know} that
it exists helps when a message does once point to it.
\end{hinweis}

## Getting to know Picky: the sidebar

After the installation of the extension, a new symbol appears in the activity bar on
the left edge --- a small chip with a glowing LED. A click opens the *Picky sidebar*
with the most important actions as buttons:

- **Create new project** --- produces the basic structure including `main.c`, the HAL
  library, and the project files.
- **Choose compiler & target MCU** --- the central decision: which family, which
  chip, which translator.
- **Hardware configurator** --- a graphical surface for clock source, config bits,
  and peripherals.
- **Build**, **Flash**, **Check code** --- the daily grips.
- **Toolchain status** --- shows which tools Picky has found.

Begin with *Toolchain status*. If a green "found" stands there for at least one
chain, everything is ready. If everything is missing, the way leads back to the
previous section.

## Creating a project

Let us create a project. *Create new project* asks for a name and sets up a
structure that looks roughly like this:

```text
my-project/
  main.c                 your program
  lib/picky-hal/         the portable HAL (copy)
  .picky/                configuration (compiler, MCU, config bits)
  .vscode/               tasks and IntelliSense
```

The HAL is laid into the project as a *copy*, not merely linked --- so your project
stays self-contained and independent of the installed extension. The `main.c`
already contains the familiar blink scaffold from the prologue, ready for the first
build.

\begin{hinweis}[Configuration as a file]
Everything Picky knows about your project --- compiler, target MCU, config bits ---
lies as a readable file under \texttt{.picky/}. That is on purpose: the
configuration belongs to your project, can be versioned and shared with others. No
hidden knowledge in a database that is lost at the next computer.
\end{hinweis}

## Choosing compiler and target MCU

The most important setup step is the choice of *compiler & target MCU*. Picky leads
you through two decisions:

1. **Which compiler?** SDCC, XC8, XC16, or XC32 --- depending on the family and on
   what is installed.
2. **Which MCU?** From a list of known devices, such as `PIC16F877A`,
   `dsPIC33FJ128MC802`, or `PIC32MX795F512L`.

Picky sees to it that the two fit together: for a PIC32 it offers only XC32, for a
PIC16 only SDCC or XC8. This pairing lands in `.picky/`, and from then on every
build, every flash, and every code check knows for which chip it works.

\begin{werkstatt}[First measure, then build]
Set up now a project for the chip you have at hand (or, without hardware, for the
\texttt{PIC16F877A} in the simulator). Walk the chain:

\begin{enumerate}
  \item \emph{Toolchain status} --- is the fitting chain green?
  \item \emph{Create new project} --- does the structure above arise?
  \item \emph{Choose compiler \& target MCU} --- does your choice afterward stand in \texttt{.picky/}?
  \item Open \texttt{main.c}. Do you recognize the blink scaffold from the prologue again?
\end{enumerate}

If all four points are in place, your workbench is set up. In the next chapter we
press \emph{Build} for the first time --- and watch how out of the scaffold a
runnable \texttt{.hex} becomes.
\end{werkstatt}

The workbench stands, the tools are found, the first project is created. Everything
is ready for the moment the whole first part has worked toward: the first own build.
Let us turn the page.
