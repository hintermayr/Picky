# Appendix J: Bus Cheat Sheet

This appendix places the serial buses of the book side by side --- for quick looking up,
when one sits before a datasheet and asks oneself: *Which bus, how many lines, what must
I watch out for?* The thorough treatment stands in Part XVI (Chapters 56--61).

## At a glance

**UART** (Chapters 23, 56) --- *asynchronous, point-to-point.*
Two lines (TX, RX), no clock. Both sides must have the same *baud rate* set;
more than ~2\,\% deviation destroys the transmission. Frame: start bit, 8 data bits, optional
parity, stop bit. Typical for console, GPS, radio modules. Pitfall: TX of the one to RX of the other
(crossed), do not forget a common ground.

**SPI** (Chapters 26, 57) --- *synchronous, fast, full-duplex.*
Four lines (SCLK, MOSI, MISO, CS), one master gives the clock. Per slave its own
CS line. Very fast (MHz). Four *modes* from CPOL (rest level of the clock) and CPHA (active
edge) --- master and slave must use the same mode. Typical for display, SD card,
flash, ADC. Pitfall: a wrong mode delivers shifted bits; pull CS at the right time.

**I²C** (Chapters 27, 58) --- *synchronous, two wires, many participants.*
Two lines (SDA, SCL), *open-drain* with pull-up resistors. Each slave has a 7-bit
*address*. Each access: start, address+R/W, ACK, data with ACK per byte, stop. The master
acknowledges the last byte on reading with *NACK*. Typical for sensors, EEPROM, RTC. Pitfall:
pull-ups forgotten (bus stays low/high), address conflicts, missing NACK at the end.

**1-Wire** (Chapter 59) --- *one wire, time-critical.*
A single data line (plus ground), often parasitically powered along with it. Each transaction begins with
a *reset pulse*, to which the devices answer with a *presence pulse*. Bits are transmitted over precise
*time windows* (microseconds) --- the timing is the whole protocol core. Each device has
a unique 64-bit ROM identifier. Typical for temperature sensors (DS18B20). Pitfall: too
imprecise timing, missing pull-up, presence pulse not checked.

**CAN** (Chapter 60) --- *robust multi-node bus, message-based.*
Two lines (CAN-H, CAN-L, differential) with termination resistors at both ends. No
addresses, but *message identifiers*; over the identifier runs the *arbitration* (smallest
identifier = highest priority, wins losslessly). Built-in error detection and
repetition. Typical for vehicles, industry, distributed controls. Pitfall: termination
resistors missing, the same identifier assigned twice, baud rate of the nodes inconsistent.

**I²S** (Chapter 61) --- *synchronous audio data stream.*
Three lines (bit clock, word clock/LR, data), a steady stream of digital audio samples.
No addresses, no handshake --- pure clock-and-data timing. Typical for audio codecs,
amplifiers, microphones. Pitfall: word-clock phase (left/right swapped), bit depth/format
between sender and receiver inconsistent.

## Decision aid

- *Only two devices, moderately fast, simple?* → **UART**.
- *One master, high speed, few slaves, lines no object?* → **SPI**.
- *Many small parts, few lines, speed secondary?* → **I²C**.
- *A single wire, simple sensors, timing manageable?* → **1-Wire**.
- *Several equal control units, interference immunity, distance?* → **CAN**.
- *Digital sound?* → **I²S**.

\begin{hinweis}[First understand the bus, then write the driver]
Almost every bus error that one searches for in the code lies in truth in a ground rule of the bus:
the missing pull-up on I²C, the wrong SPI mode, the too imprecise 1-Wire timing, the missing
termination resistor on CAN. Whoever knows the ground rule of the table above checks it first --- with the
logic analyzer (Chapter 89b) ---, before dismantling the driver. That saves the most time.
\end{hinweis}
