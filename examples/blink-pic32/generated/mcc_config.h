/*
 * mcc_config — von Picky generiert (Hardware-Konfigurator).
 * Ziel: PIC32MX795F512L, XC32. Interner FRC-Oszillator, 8 MHz (ohne PLL).
 * Nicht von Hand editieren — über den Konfigurator neu generieren.
 */
#ifndef MCC_CONFIG_H
#define MCC_CONFIG_H

/* FRC = 8 MHz, kein PLL: SYSCLK = 8 MHz. */
#ifndef F_CPU
#define F_CPU 8000000UL
#endif

void SYSTEM_Initialize(void);

#endif /* MCC_CONFIG_H */
