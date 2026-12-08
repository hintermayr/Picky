/*
 * mcc_config — von Picky generiert (Beispiel).
 * Erzeugt für: PIC16F877A (sdcc), F_CPU = 4000000 Hz
 */
#include <pic14regs.h>
#include "mcc_config.h"

/* ---- Konfigurationsbits / Fuses ---- */
static __code unsigned int __at(_CONFIG) __picky_config = _HS_OSC & _WDT_OFF & _PWRTE_ON & _BODEN_OFF & _LVP_OFF & _CP_OFF;

void SYSTEM_Initialize(void)
{
    /* ---- GPIO ---- */
    HAL_PIN_WRITE(B, 0, 0);
    HAL_PIN_OUTPUT(B, 0);   /* LED */

    /* ---- Peripherie ---- */
    /* keine Peripherie aktiviert */

    hal_interrupt_global_enable();
}
