/*
 * mcc_config — von Picky generiert (Hardware-Konfigurator).
 * Ziel: dsPIC33FJ128MC802, XC16. Interner FRC-Oszillator (~7.37 MHz).
 * Nicht von Hand editieren — über den Konfigurator neu generieren.
 */
#ifndef MCC_CONFIG_H
#define MCC_CONFIG_H

/* FRC-Oszillator: Fosc = 7.37 MHz, Fcy = Fosc/2 = 3.685 MIPS. */
#ifndef F_CPU
#define F_CPU 7370000UL
#endif

void SYSTEM_Initialize(void);

#endif /* MCC_CONFIG_H */
