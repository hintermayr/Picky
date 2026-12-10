\part{Three Projects from Start to Finish}

# 89e Project 1: A Data Logger with SD Card

\epigraph{“A project is the touchstone of what has been learned: here it shows whether the individual parts add up to a whole.”}{--- Mammut}

The preceding parts have ground each tool individually. Now we put them together ---
in three complete projects, from the first set of requirements to the tested device. The first
is a *temperature data logger*: it measures periodically, writes the values with a timestamp onto an
SD card, and runs for months. We go through it the way one approaches a real project --- not
with the code first, but with the *requirements*.

## Step 1: Clarify the requirements

Before a line of code comes into being, you write down what the device *must* be able to do --- concisely and testably:

- Measures the temperature every 60\,s (range $-20$ to $+80$\,°C, resolution 0{.}5\,°C).
- Writes every measurement with a timestamp as a text line into a CSV file on the SD card.
- Runs at least 30 days on a battery.
- Survives a power failure without data loss of the values already written.

Each of these lines drags a technical consequence after it --- that is the point of writing them down.

## Step 2: Choose the building blocks

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=8mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=20mm, minimum height=9mm, fill=codeBg]
  \node[bx] (sensor) {temp sensor\\(I\textsuperscript{2}C)};
  \node[bx, right=14mm of sensor] (pic) {PIC\\+ RTC};
  \node[bx, right=14mm of pic] (sd) {SD card\\(SPI, FAT)};
  \draw[->, pickyGray] (sensor) -- node[above, font=\scriptsize]{I\textsuperscript{2}C} (pic);
  \draw[->, pickyGray] (pic) -- node[above, font=\scriptsize]{SPI} (sd);
  \node[pickyGray, font=\scriptsize, align=center] at (pic.south) [below=1mm] {measures, timestamps,\\writes, sleeps};
\end{tikzpicture}
\caption{The architecture of the data logger: I\textsuperscript{2}C sensor in, SPI SD card out, and in between the PIC with the real-time clock.}
\end{figure}

From the requirements follows the choice: an I²C temperature sensor (Chapter 58), an SD card over SPI
with FatFs (Chapter 85), a real-time clock for the timestamp (Chapter 77), and --- because of the 30 days
of battery --- a clock and sleep concept (Chapter 55). The red thread of the 30-day requirement runs
all the way into the power budget.

## Step 3: The time and sleep concept

Permanently awake, the PIC would draw too much power. The solution is a *wake-measure-sleep* cycle: the
real-time clock (or a wake-alarm timer) wakes the PIC once per minute; it measures, writes, lays
itself back to sleep. For 59 of every 60 seconds the device sleeps in the deepest power-saving mode.

```c
/* Main cycle of the logger (simplified) */
for (;;) {
    rtc_wecke_in_60s();            /* set alarm for the next minute */
    float t = sensor_lies_temp();  /* I2C measurement */
    uint32_t zeit = rtc_zeit();    /* timestamp from the RTC */
    sd_schreibe_zeile(zeit, t);    /* append as a CSV line + flush */
    schlafe_bis_alarm();           /* deep sleep until the RTC wake call */
}
```

The one loop maps the whole logic: wake, measure, stamp, write, sleep. Everything
difficult sits inside the four functions, and we have built each of them in a chapter of its own.

\begin{hinweis}[Writing also means flushing]
SD cards over FatFs buffer written data until a block is full --- if the power fails before then,
the last lines are \emph{gone}. The requirement “survives power failure” forces us, after
every written line, to call an \texttt{f\_sync()} (flush) that really forces the buffer onto the
card. That costs a little time and write cycles, but it meets the requirement. You see: a
single requirement line (“without data loss”) determines a concrete line of code. That is exactly why
you write requirements down \emph{first}.
\end{hinweis}

## Step 4: Test before you trust

A logger that silently writes wrong things is worse than none. Therefore you check before deployment:
the measurements against a reference thermometer (calibration, Chapter 83); the timing behaviour (does
it really write every 60\,s?); the power consumption in sleep (does the battery last 30 days?); and the
power-failure case (pull the card midway through --- are all the lines written up to then intact?). Every
requirement gets its test.

\begin{aufgabe}[The battery does not last]
In the test the battery lasts only 8 instead of 30 days. Measurement: in “sleep” the PIC draws almost as much
power as awake. Name the two most likely firmware causes and one check for each.
\end{aufgabe}

\begin{loesung}
\textbf{Cause 1: the device does not really sleep at all.} Perhaps the code never calls the sleep command
(a wait loop “before” it blocks) or the chosen sleep mode is the wrong one (an
“idle” in which the clock keeps running, instead of deep sleep). \emph{Check:} measure the power consumption
with the ammeter in the sleep state and compare with the datasheet value of the deepest sleep mode;
with the oscilloscope/debugger check whether the CPU really stops (Chapters 89b, 55).
\textbf{Cause 2: a consumer stays on.} Sensor, SD card, or a pull-up keep drawing power in sleep,
because the firmware does not switch them off / put them into standby before sleeping,
or a pin “floating” as an input draws cross current. \emph{Check:} disconnect the supply of the
peripherals individually and measure which component draws the power; in the code make sure that
before \texttt{schlafe\_bis\_alarm()} the sensor goes into standby, the SD card is disabled, and all
pins are defined (no floating input). The lesson: “sleep” is not automatically frugal
--- it is only as frugal as the firmware switches \emph{everything} unnecessary off beforehand (Chapter 55). The
30-day requirement is in the end a sum of many small currents, and every one counts.
\end{loesung}

The data logger shows the interplay of sensor, memory, time, and frugality. The next
project puts real time at the centre: a regulated motor control.
