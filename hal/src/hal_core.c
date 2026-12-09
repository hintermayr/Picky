/* Picky HAL — Kern: Delay + globale Interrupts (immer mitkompiliert). */
#include "hal_private.h"

#if defined(PICKY_CC_XC16)
#include <libpic30.h>
#endif

#if defined(PICKY_CC_XC32) && !defined(PICKY_ARM)
/* PIC32 (MIPS) hat kein __delay_us. Der Core-Timer (CP0 Count) zählt mit
 * SYSCLK/2, also F_CPU/2 Ticks pro Sekunde. Damit lässt sich präzise warten. */
static void pic32_delay_ticks(uint32_t ticks)
{
    uint32_t start = _CP0_GET_COUNT();
    while ((uint32_t)(_CP0_GET_COUNT() - start) < ticks) {
        /* busy-wait */
    }
}
#endif

#if defined(PICKY_ARM)
/* Gemeinsamer Pin-Mux-Helfer für die SERCOM-Treiber (UART/SPI/I2C). Extern,
 * damit ihn die anderen Module nutzen können; hal_core wird immer mitgebaut. */
void pic32c_pinmux(uint8_t group, uint8_t pin, uint8_t func)
{
    PORT_REGS->GROUP[group].PORT_PINCFG[pin] |= 0x01u; /* PMUXEN */
    if ((pin & 1u) == 0u) {
        PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] =
            (uint8_t)((PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] & 0xF0u) | (func & 0x0Fu));
    } else {
        PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] =
            (uint8_t)((PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] & 0x0Fu) | (uint8_t)((func & 0x0Fu) << 4));
    }
}

/* PIC32C (ARM Cortex-M): blockierend über SysTick (24-Bit-Reload, Prozessortakt
 * = F_CPU). Lange Wartezeiten werden in Blöcke zerlegt. CMSIS liefert SysTick. */
static void arm_systick_wait(uint32_t ticks)
{
    while (ticks != 0u) {
        uint32_t chunk = (ticks > 0xFFFFFFUL) ? 0xFFFFFFUL : ticks;
        SysTick->LOAD = chunk - 1u;
        SysTick->VAL = 0u;
        SysTick->CTRL = 0x5u; /* ENABLE | CLKSOURCE = Prozessortakt */
        while ((SysTick->CTRL & 0x10000u) == 0u) {
            /* auf COUNTFLAG warten */
        }
        SysTick->CTRL = 0u;
        ticks -= chunk;
    }
}
#endif

void hal_delay_us(uint16_t us)
{
#if defined(PICKY_CC_XC8) || defined(PICKY_CC_XC16)
    while (us--) {
        __delay_us(1);
    }
#elif defined(PICKY_ARM)
    arm_systick_wait((uint32_t)us * (F_CPU / 1000000UL));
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
#elif defined(PICKY_ARM)
    arm_systick_wait((uint32_t)ms * (F_CPU / 1000UL));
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
#elif defined(PICKY_ARM)
    __enable_irq(); /* CMSIS: PRIMASK löschen */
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
#elif defined(PICKY_ARM)
    __disable_irq(); /* CMSIS: PRIMASK setzen */
#elif defined(PICKY_CC_XC16)
    __builtin_disi(0x3FFF);
#elif defined(PICKY_CC_XC32)
    __builtin_disable_interrupts();
#endif
}
