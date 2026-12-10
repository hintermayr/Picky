# 75 Displays: Giving the Device a Face

\epigraph{“What the chip thinks stays hidden --- until a display speaks it aloud.”}{--- Mammut}

A device that only blinks is mute. As soon as it is to show numbers, text, or images, it needs
a *display* --- and of those there is a whole world, from the single seven-segment digit to the
color graphic LCD. Chapter 39 used a display; here we sort out the techniques and show how to
drive them. For every display asks the same two questions: *How does the data get in, and how
does it become light?*

## The family of displays

Displays differ in resolution, color, and connection. Four tiers are the ones you meet most
often:

- **LED and seven-segment** --- single lamps or digits made of seven segments. Driven directly
  via GPIO or a driver chip. For numbers and status lamps.
- **Character LCD** --- the classic 16×2 or 20×4 modules with the HD44780 controller. They
  understand text commands (“write `H` at position 3”) over a few lines.
- **Graphic LCD, monochrome** --- dot matrices (say 128×64) on which you set individual pixels.
  Usually driven via SPI (Chapter 57).
- **Color TFT** --- full graphics with thousands of colors, over SPI or a parallel bus; for
  demanding interfaces, but data-hungry (one full screen is many kilobytes).

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=3mm,
  d/.style={draw=pickyAccent, line width=0.8pt, rounded corners=2pt, fill=codeBg,
            minimum width=30mm, minimum height=8mm, align=left}]
  \node[d] (a) {\textbf{7-segment} \hfill {\scriptsize GPIO · digits}};
  \node[d, below=of a] (b) {\textbf{Character LCD} \hfill {\scriptsize HD44780 · text}};
  \node[d, below=of b] (c) {\textbf{Graphic mono} \hfill {\scriptsize SPI · pixels}};
  \node[d, below=of c] (e) {\textbf{Color TFT} \hfill {\scriptsize SPI/parallel · images}};
  \draw[-{Stealth[length=1.6mm]}, pickyGray] (a.east) ++(2mm,0) -- ++(0,-20mm) node[midway,right,pickyGray,font=\scriptsize]{more data, more capability};
\end{tikzpicture}
\caption{Four tiers of display: from the single digit to the color image --- the more powerful, the more data must be moved.}
\end{figure}

## Multiplexing: many digits, few legs

A four-digit seven-segment display would really have $4 \times 7 = 28$ segments --- too many
for the scarce GPIOs. The trick is called *multiplexing*: you connect the *like-named* segments
of all digits (all the “top”, all the “top right” \dots) and switch the digits on *one after
another*. At any given moment only *one* digit lights --- but cycling around so fast (hundreds
of times per second) that the eye sees all four at once.

\begin{hinweis}[The eye is slow --- use it]
Multiplexing works only because the eye is sluggish: switch the digits faster than about 50
times per second and the flicker fuses into a steady image (the same principle as in film). If
the switching rate drops too low, you see it flicker. The firmware must therefore cycle through
the digits \emph{reliably fast enough} --- a classic task for a timer interrupt (Chapter 22)
that at a fixed beat brings up the next digit while the main loop computes.
\end{hinweis}

## The frame buffer: an image in memory

With graphic displays you work with a *frame buffer*: a piece of RAM that maps the image pixel
by pixel. You draw *into the buffer* (lines, text, shapes) and then push it to the display as a
whole. For a 128×64 monochrome display that is $128 \times 64 / 8 = 1024$ bytes --- one bit per
pixel. To set a pixel means to set the right bit in the buffer:

```c
static uint8_t fb[128 * 64 / 8];   /* 1 KB frame buffer, 1 bit/pixel */

void pixel_setzen(uint8_t x, uint8_t y, uint8_t an) {
    uint16_t idx = x + (y / 8) * 128;   /* byte in which the pixel lies */
    uint8_t  bit = 1u << (y & 7);       /* which bit in the byte        */
    if (an) { fb[idx] |=  bit; }
    else    { fb[idx] &= ~bit; }
}
```

All drawing --- lines, letters, symbols --- builds on this one `pixel_setzen`. Once the image is
finished, you transfer the whole buffer over SPI to the display (ideally by DMA, Chapter 68,
for 1024 bytes want to go out briskly). This separates the *drawing* (in RAM, fast) from the
*displaying* (over the bus, bundled).

\begin{hinweis}[RAM is the limit]
The frame buffer is often the largest RAM consumer of a small device. 1\,KB for a monochrome
display fits on many PICs; a color TFT with 320×240 pixels and 16-bit color would need
$320 \times 240 \times 2 = 150$\,KB --- more RAM than most PICs have. That is why on color
displays one often draws \emph{without} a full frame buffer: directly into the display, region
by region, or with a small partial buffer. The choice “full frame buffer or draw directly”
hangs simply on the available RAM --- and is one of the first decisions in a graphics project.
\end{hinweis}

\begin{aufgabe}[Planning a digit display]
You drive a four-digit seven-segment display by multiplexing. On each pass you light one digit
for 2\,ms. (a) How many times per second is each individual digit refreshed, and is that above
the flicker threshold? (b) One digit appears noticeably dimmer than the others --- what is the
likely cause in multiplexing, and how do you compensate for it?
\end{aufgabe}

\begin{loesung}
\textbf{(a)} One full cycle through all four digits lasts $4 \times 2\,\text{ms} =
8\,\text{ms}$. Each digit is therefore refreshed $1 / 0{.}008 = 125$ times per second --- well
above the flicker threshold of $\sim$50\,Hz, the image stands still. \textbf{(b)} In
multiplexing each digit lights only \emph{a quarter} of the time --- its average brightness
depends on how many segments are on and on whether all digits are lit for equal lengths. A
dimmer digit usually points to it being lit \emph{for a shorter time} (unequal durations) or to
more segments lighting at once and so cutting the current per segment. Compensation: ensure
exactly equal on-times per digit (a clean timer beat), and choose the series
resistor/current so that even the “full” digit (all segments on) stays bright enough. The
lesson: multiplexing buys you few legs at the cost of \emph{lower} brightness (duty ratio 1:4)
and demands \emph{even} timing --- unequal lighting shows up at once as a difference in
brightness.
\end{loesung}

With displays the device gives the human an answer. The other direction --- that it *moves* the
world --- belongs to the actuators: motors, valves, servos. How one drives them and guides them
cleanly with a controller is what the next chapter shows.
