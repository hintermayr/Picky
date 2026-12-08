/* Picky HAL — Kern: Delay + globale Interrupts (immer mitkompiliert). */
#include "hal_private.h"

#if defined(PICKY_CC_XC16)
#include <libpic30.h>
#endif

#if defined(PICKY_CC_XC32)
/* PIC32 hat kein __delay_us. Der MIPS-Core-Timer (CP0 Count) zählt mit
 * SYSCLK/2, also F_CPU/2 Ticks pro Sekunde. Damit lässt sich präzise warten. */
static void pic32_delay_ticks(uint32_t ticks)
{
    uint32_t start = _CP0_GET_COUNT();
    while ((uint32_t)(_CP0_GET_COUNT() - start) < ticks) {
        /* busy-wait */
    }
}
#endif

void hal_delay_us(uint16_t us)
{
#if defined(PICKY_CC_XC8) || defined(PICKY_CC_XC16)
    while (us--) {
        __delay_us(1);
    }
#elif defined(PICKY_CC_XC32)
    uint32_t per_us = (uint32_t)(F_CPU / 2000000UL); /* Core-Timer-Ticks pro µs */
    if (per_us == 0u) {
        per_us = 1u;
    }
    pic32_delay_ticks((uint32_t)us * per_us);
#else
    /* SDCC: grobe Busy-Loop-Kalibrierung (Tcy = 4/Fosc). Näherung. */
    volatile uint16_t n;
    while (us--) {
        n = (uint16_t)(F_CPU / 4000000UL);
        if (n == 0) {
            n = 1;
        }
        while (n--) {
        }
    }
#endif
}

void hal_delay_ms(uint16_t ms)
{
#if defined(PICKY_CC_XC8) || defined(PICKY_CC_XC16)
    while (ms--) {
        __delay_ms(1);
    }
#elif defined(PICKY_CC_XC32)
    uint32_t per_ms = (uint32_t)(F_CPU / 2000UL); /* Core-Timer-Ticks pro ms */
    if (per_ms == 0u) {
        per_ms = 1u;
    }
    while (ms--) {
        pic32_delay_ticks(per_ms);
    }
#else
    while (ms--) {
        hal_delay_us(1000);
    }
#endif
}

void hal_interrupt_global_enable(void)
{
#if defined(PICKY_8BIT)
    INTCON |= (M_PEIE | M_GIE);
#elif defined(PICKY_CC_XC32)
    __builtin_enable_interrupts();
#else
    /* PIC24/dsPIC: IRQs sind bei IPL=0 grundsätzlich aktiv. */
#endif
}

void hal_interrupt_global_disable(void)
{
#if defined(PICKY_8BIT)
    INTCON &= (uint8_t)~M_GIE;
#elif defined(PICKY_CC_XC16)
    __builtin_disi(0x3FFF);
#elif defined(PICKY_CC_XC32)
    __builtin_disable_interrupts();
#endif
}
