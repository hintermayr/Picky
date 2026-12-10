# Appendix C: Glossary

The most important terms of the book, briefly explained and with the chapter in which they are at
home. The glossary is meant for looking things up --- where a term stays unclear while reading,
here is the terse explanation and the reference to the detailed treatment.

**1-Wire** --- a bus that gets by with a single data line; the timing of precise
time windows carries the bits, each transaction begins with a reset and presence pulse (Chapter 59).

**A/B method** (dual-bank) --- two memory locations for firmware, so that an update can be written into the
inactive bank while the old one runs; protects against bricked devices
(Chapter 89o). The same principle (ping-pong) also protects stored settings against a
power loss in the middle of writing (Chapter 71a).

**ADC** (analog-to-digital converter) --- the peripheral that transforms a voltage into a
number (Chapter 24, 80).

**Alignment** --- the alignment of data fields in memory; the compiler often inserts invisible
padding bytes, which is why you never send structures raw over the wire (Chapter 89m).

**Arbitration** --- the lossless negotiation of who may transmit on a CAN bus; the smallest
identifier (highest priority) wins (Chapter 60).

**Baud rate** --- the speed of serial transmission in bits per second; sender
and receiver must set it the same (Chapter 23, 56).

**Bit-banging** --- reproducing a protocol purely through timed switching of GPIO pins, when
no hardware peripheral is there for it (Chapter 59).

**Bit mask** --- a number that, with AND/OR, selectively queries or sets individual bits of another
(Chapter 12).

**BLE** (Bluetooth Low Energy) --- a frugal short-range radio technology, made for
battery devices that talk with the phone (Chapter 89a).

**Bootloader** --- a small program that takes in new firmware and writes it into the flash,
without an external programmer (Chapter 70).

**CAN** --- a robust, message-based multi-node bus with arbitration and built-in
error detection, widespread in vehicle and industry (Chapter 60).

**CDC** (Communications Device Class) --- the USB class that reports at the PC as a virtual serial
port --- without driver installation (Chapter 89).

**Compiler** --- the program that translates C source text into machine code for the chip;
at Picky SDCC, XC8, XC16, or XC32 (Chapter 6, 9, 54).

**Config bits / fuses** --- once-set switches for basic behaviour like oscillator and
watchdog (Appendix B, Chapter 28).

**CORDIC** --- a method that computes trigonometric functions only with shifting and adding
--- without a multiplier and without a large table (Chapter 89i).

**CRC** (cyclic redundancy check) --- a checksum that detects random transmission errors;
but does not protect against tampering (Chapter 71).

**DAC** (digital-to-analog converter) --- the peripheral that produces from a number a true, adjustable
DC voltage at the pin (Chapter 89k).

**DMA** (Direct Memory Access) --- a chip that shovels data between memory and
peripheral without the CPU and thus keeps it free for urgent matters (Chapter 68).

**EMC** (electromagnetic compatibility) --- the property of not disturbing others and being itself
disturbance-resistant; half hardware, half defensive firmware (Chapter 82, 89d).

**Endianness** --- the order of the bytes of a multi-byte number in memory: big-endian (highest
byte first) or little-endian (Chapter 89m).

**Debouncing** --- the filtering out of the brief bounce of mechanical buttons, so that one
press counts as one event (Chapter 35).

**Entropy** --- true, physically gained unpredictability; needed for keys and
identifiers, where pseudorandomness does not suffice (Chapter 89j).

**Fail-Safe Clock Monitor** (FSCM) --- a hardware monitoring that, on failure of the external clock,
automatically switches to the internal oscillator and triggers a clock-fail interrupt
(Chapter 69a).

**Fixed-point** --- computing with whole numbers in an imagined fixed unit (e.g.
tenths of a degree) instead of with costly `float` (Chapter 11, 53).

**Flash** --- the non-volatile program memory of the chip; much room, but erasable only
block by block (Chapter 18, 29, 85).

**FRAM** --- non-volatile memory that can be written like RAM: byte by byte, fast, and
practically unlimited times (Chapter 85).

**GPIO** (General Purpose Input/Output) --- the freely programmable digital legs of the
chip (Chapter 19).

**HAL** (Hardware Abstraction Layer) --- the layer that hides family-specific registers
behind uniform functions (Chapter 34, Appendix A).

**Harvard architecture** --- the separation of program and data memory, typical of PIC
(Chapter 18).

**I²C** --- a serial two-wire bus (open-drain) for several chips with addresses
(Chapter 27, 58).

**I²S** --- a synchronous bus for digital audio data streams (bit clock, word clock, data)
(Chapter 61).

**Interrupt** --- a hardware event that interrupts the normal program flow and
calls a special routine (ISR) (Chapter 22).

**Interrupt priority** --- the grading of interrupt sources into levels, so that an urgent
event may interrupt the running ISR of a less important one (nesting) (Chapter 22a).

**ISR** (Interrupt Service Routine) --- the short function that an interrupt triggers; it
must be fast and treat shared variables `volatile` (Chapter 17, 22).

**Calibration** --- the correcting of the individual deviation of a sensor/device against a
known reference, correction values in the NVM (Chapter 83, 87).

**Characteristic curve** --- the relationship between physical quantity and measured value of a sensor, often
nonlinear and interpolated by a table (Chapter 83).

**Critical section** --- a short code part for whose duration interrupts are disabled, so that
a multi-step access to shared data stays indivisible (Chapter 52a).

**Comparator** --- a peripheral that compares two voltages and delivers a bit in hardware
--- faster than any ADC comparison (Chapter 89k).

**Complementary filter** --- a simple fusion method that mixes the fast values of one and
the drift-free values of the other sensor in a fixed ratio (Chapter 84).

**LFSR** (linear feedback shift register) --- a tiny pseudorandom generator from
shifting and XOR, related to the CRC (Chapter 89j, 71).

**LoRa** --- a radio technology of very large range at a tiny data rate and low current, for
a few bytes over kilometres (Chapter 89a).

**Lookup table** (LUT) --- precomputed values in the flash that at runtime are only
read back: computation time traded for memory (Chapter 89i).

**MISRA** --- a set of rules for safe C that forbids risky constructs; in functional
safety often mandatory (Chapter 66, 89d).

**Modbus** --- a plain, industrially ubiquitous serial master-slave protocol with
address, function code, data, and CRC (Chapter 89n).

**NVM** (Non-Volatile Memory) --- collective term for memory that is retained without
power: EEPROM, FRAM, and flash (Chapter 29, 85).

**Open-drain** --- an output type that can only pull to ground; the high level comes from the
pull-up. Foundation of I²C (Chapter 58).

**Oscillator** --- the clock source of the chip; its frequency (`F_CPU`) determines every time in the
program (Chapter 20, 46, 69).

**OTA** (Over the Air) --- the renewing of the firmware from afar; needs the A/B method and
signature check to be safe (Chapter 89o).

**PID controller** --- a controller from proportional, integral, and differential component; P is the force,
I the patience, D the caution (Chapter 76).

**PRNG** (pseudorandom generator) --- a formula that produces from a starting value a random-*looking*
but computable sequence (Chapter 89j).

**Pull-up / pull-down** --- a resistor that pulls a line at rest to high resp. low; needed
with open-drain, reset pin, and open inputs (Chapter 58, 86).

**Peripheral Pin Select** (PPS) --- the technique of newer PICs to route peripheral signals freely onto
remappable pins; inputs are assigned at the peripheral, outputs at the pin (Chapter 33a).

**PWM** (pulse-width modulation) --- a fast-switched signal whose duty cycle sets
a mean power (Chapter 25, 76).

**Quadrature** --- the two signals of a rotary encoder offset by 90°; their ratio reveals the
direction of rotation (Chapter 78).

**Register** --- a special memory location (SFR) through which you control the peripheral;
visible in C as a variable (Chapter 16).

**Ring buffer** --- an array with a write index running in a circle, which holds the most recent N values
at fixed memory (Chapter 41, 52).

**RTOS** (real-time operating system) --- a small operating system that distributes tasks preemptively by
priority; needed only with several hard deadlines (Chapter 79).

**Scheduler** --- the small distributor that calls several tasks each in its own
tick, without an operating system (Chapter 40, 67).

**Sensor fusion** --- the merging of several imperfect sensors into a more reliable
statement than any single one (Chapter 84).

**Serialize** --- writing data explicitly, field by field in a fixed order and width into a
buffer, instead of copying structures raw (Chapter 89m).

**Setup/hold time** --- how long a signal must be stable before resp. after a clock edge; stands
in the timing diagrams of the datasheet (Chapter 89l).

**SFR** (Special Function Register) --- see register.

**Signature** (cryptographic) --- the proof that firmware stems from the real manufacturer; protects
against tampering, unlike a CRC (Chapter 89o).

**SPI** --- a fast serial bus with separate send, receive, and clock lines and
four modes from CPOL/CPHA (Chapter 26, 57).

**Clock tree** --- the path of the clock from the source over PLL and divider to CPU and peripheral
(Chapter 69).

**Duty cycle** --- the share of the on-time in a PWM period, in
percent (Chapter 25).

**Timer** --- a hardware counter that measures time without blocking the main loop
(Chapter 21).

**Two-Speed Start-up** --- the start on the fast internal oscillator while the sluggish external
crystal swings up, with seamless switching afterwards (Chapter 69a).

**TRNG** (true random generator) --- a hardware noise source that delivers true random bytes
--- the cleanest entropy source, where present (Chapter 89j).

**UART** --- the classic asynchronous serial interface to the PC (Chapter 23, 56).

**Overflow** --- the “tipping over” of a number that grows beyond its type range; to be
avoided with wider types and casts (Chapter 11, 46).

**USB** --- a host-centric, enumerating bus; the PIC is usually the device and reports
over a class like CDC (Chapter 89).

**Nesting** (of interrupts) --- the case that a higher-priority ISR interrupts a running
lower-priority one; requires special caution with shared data and with the stack
(Chapter 22a).

**volatile** --- the keyword that forbids the compiler to optimize away accesses to a variable
; mandatory for registers and ISR-shared variables (Chapter 17, 65).

**Watchdog** --- a hardware counter that resets the chip if the program does not
regularly reset it --- the last net against hangs (Chapter 28, 43).

**Wear-leveling** --- the round-robin distribution of write operations across many memory cells, so that
no single one wears out prematurely (Chapter 85).

**Torn access** (tearing) --- a multi-step read or written value that an
interrupt cutting in between falsifies, so that it was valid at no point (Chapter 52a).

**State machine** --- a design that breaks a behaviour down into named states and transitions;
the backbone of non-blocking firmware (Chapter 51, 67).
