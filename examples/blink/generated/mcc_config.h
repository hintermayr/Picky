/*
 * mcc_config — von Picky generiert (Beispiel).
 * Erzeugt für: PIC16F877A (sdcc), F_CPU = 4000000 Hz
 */
#ifndef PICKY_MCC_CONFIG_H
#define PICKY_MCC_CONFIG_H

#ifndef F_CPU
#define F_CPU 4000000UL
#endif

#include "hal.h"

/* Initialisiert Takt, GPIO und alle im Konfigurator aktivierten Peripherien. */
void SYSTEM_Initialize(void);

#endif /* PICKY_MCC_CONFIG_H */
