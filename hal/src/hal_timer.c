/* Picky HAL — Timer (Polling). Perioden sind Näherungen; gegen Datenblatt prüfen. */
#include "hal_private.h"

/* ---- Timer0 ---- */
#if defined(PICKY_FAMILY_PIC14)
static uint16_t s_t0_target, s_t0_count;
void hal_timer0_init_ms(uint16_t ms)
{
    OPTION_REG &= (uint8_t)~0x20; /* T0CS = 0 -> Fosc/4 */
    OPTION_REG &= (uint8_t)~0x08; /* PSA = 0 -> Prescaler an Timer0 */
    OPTION_REG |= 0x07;           /* Prescaler 1:256 */
    {
        uint32_t ovf_us = (256UL * 256UL * 4UL * 1000000UL) / F_CPU;
        s_t0_target = (uint16_t)((ms * 1000UL) / (ovf_us ? ovf_us : 1UL));
    }
    if (s_t0_target == 0) {
        s_t0_target = 1;
    }
    s_t0_count = 0;
    INTCON &= (uint8_t)~M_T0IF;
}
uint8_t hal_timer0_expired(void)
{
    if (INTCON & M_T0IF) {
        INTCON &= (uint8_t)~M_T0IF;
        if (++s_t0_count >= s_t0_target) {
            s_t0_count = 0;
            return 1;
        }
    }
    return 0;
}
#elif defined(PICKY_FAMILY_PIC18)
/* PIC18 Timer0 im 16-Bit-Modus, Prescaler 1:256, Poll über INTCON.TMR0IF. */
static uint16_t s_t0_reload18;
void hal_timer0_init_ms(uint16_t ms)
{
    uint32_t ticks = ((F_CPU / 4UL) / 256UL) * (uint32_t)ms / 1000UL; /* Fosc/4, PS 1:256 */
    if (ticks == 0u) {
        ticks = 1u;
    }
    if (ticks > 0xFFFFUL) {
        ticks = 0xFFFFUL;
    }
    s_t0_reload18 = (uint16_t)(0x10000UL - ticks);
    T0CON = 0x87; /* TMR0ON, 16-Bit (T08BIT=0), Fosc/4 (T0CS=0), PSA=0, PS=1:256 */
    TMR0H = (uint8_t)(s_t0_reload18 >> 8); /* High zuerst (gepuffert), dann Low */
    TMR0L = (uint8_t)(s_t0_reload18 & 0xFFu);
    INTCON &= (uint8_t)~M_T0IF;
}
uint8_t hal_timer0_expired(void)
{
    if (INTCON & M_T0IF) {
        INTCON &= (uint8_t)~M_T0IF;
        TMR0H = (uint8_t)(s_t0_reload18 >> 8);
        TMR0L = (uint8_t)(s_t0_reload18 & 0xFFu);
        return 1;
    }
    return 0;
}
#else
/* 16-/32-Bit: Timer0 ist ein 8-Bit-PIC-Konzept — hier hal_timer1 nutzen. */
void hal_timer0_init_ms(uint16_t ms) { (void)ms; }
uint8_t hal_timer0_expired(void) { return 0; }
#endif

/* ---- Timer1 ---- */
#if defined(PICKY_8BIT)
static uint16_t s_t1_reload;
void hal_timer1_init_ms(uint16_t ms)
{
    uint32_t ticks = ((F_CPU / 4UL) / 8UL) * ms / 1000UL; /* Prescaler 1:8 */
    if (ticks > 0xFFFFUL) {
        ticks = 0xFFFFUL;
    }
    s_t1_reload = (uint16_t)(0x10000UL - ticks);
    T1CON = 0x31; /* Prescaler 1:8, TMR1ON */
    TMR1L = (uint8_t)(s_t1_reload & 0xFF);
    TMR1H = (uint8_t)(s_t1_reload >> 8);
    PIR1 &= (uint8_t)~M_TMR1IF;
}
uint8_t hal_timer1_expired(void)
{
    if (PIR1 & M_TMR1IF) {
        PIR1 &= (uint8_t)~M_TMR1IF;
        TMR1L = (uint8_t)(s_t1_reload & 0xFF);
        TMR1H = (uint8_t)(s_t1_reload >> 8);
        return 1;
    }
    return 0;
}
#elif defined(PICKY_ARM)
/*
 * PIC32C (ARM Cortex-M): periodischer Poll-Timer über TC0 im 16-Bit-MFRQ-Modus
 * (CC0 = Periode). Takt GCLK0 (= F_CPU), Prescaler 1:1024. Poll über das
 * MC0-Flag. Max. Periode bei F_CPU=48 MHz ~ 1398 ms (16-Bit-Zähler).
 */
void hal_timer1_init_ms(uint16_t ms)
{
    uint32_t ticks;

    MCLK_REGS->MCLK_APBCMASK |= MCLK_APBCMASK_TC0_Msk;
    GCLK_REGS->GCLK_PCHCTRL[TC0_GCLK_ID] = GCLK_PCHCTRL_GEN_GCLK0 | GCLK_PCHCTRL_CHEN_Msk;
    while ((GCLK_REGS->GCLK_PCHCTRL[TC0_GCLK_ID] & GCLK_PCHCTRL_CHEN_Msk) == 0u) {
    }

    TC0_REGS->COUNT16.TC_CTRLA = TC_CTRLA_SWRST_Msk;
    while ((TC0_REGS->COUNT16.TC_SYNCBUSY & TC_SYNCBUSY_SWRST_Msk) != 0u) {
    }

    TC0_REGS->COUNT16.TC_CTRLA = TC_CTRLA_MODE_COUNT16 | TC_CTRLA_PRESCALER_DIV1024;
    TC0_REGS->COUNT16.TC_WAVE = TC_WAVE_WAVEGEN_MFRQ; /* CC0 ist TOP */

    ticks = ((uint32_t)F_CPU / 1024UL) * (uint32_t)ms / 1000UL;
    if (ticks == 0u) {
        ticks = 1u;
    }
    if (ticks > 0xFFFFu) {
        ticks = 0xFFFFu;
    }
    TC0_REGS->COUNT16.TC_CC[0] = (uint16_t)ticks;
    while ((TC0_REGS->COUNT16.TC_SYNCBUSY & TC_SYNCBUSY_CC0_Msk) != 0u) {
    }

    TC0_REGS->COUNT16.TC_INTFLAG = (uint8_t)(TC_INTFLAG_MC0_Msk | TC_INTFLAG_OVF_Msk);
    TC0_REGS->COUNT16.TC_CTRLA |= TC_CTRLA_ENABLE_Msk;
    while ((TC0_REGS->COUNT16.TC_SYNCBUSY & TC_SYNCBUSY_ENABLE_Msk) != 0u) {
    }
}

uint8_t hal_timer1_expired(void)
{
    if ((TC0_REGS->COUNT16.TC_INTFLAG & TC_INTFLAG_MC0_Msk) != 0u) {
        TC0_REGS->COUNT16.TC_INTFLAG = TC_INTFLAG_MC0_Msk;
        return 1;
    }
    return 0;
}
#elif defined(PICKY_32BIT)
/* PIC32MX Timer1: PBCLK-getaktet, Prescaler 1:8, Poll über IFS0.T1IF. */
void hal_timer1_init_ms(uint16_t ms)
{
    uint32_t ticks = (PICKY_PBCLK / 8UL) * ms / 1000UL;
    if (ticks > 0xFFFFUL) {
        ticks = 0xFFFFUL;
    }
    PR1 = (uint32_t)ticks;
    TMR1 = 0;
    T1CON = 0x8010; /* ON (Bit15), TCKPS = 01 (1:8) */
    IFS0bits.T1IF = 0;
}
uint8_t hal_timer1_expired(void)
{
    if (IFS0bits.T1IF) {
        IFS0bits.T1IF = 0;
        return 1;
    }
    return 0;
}
#else /* PICKY_16BIT */
void hal_timer1_init_ms(uint16_t ms)
{
    uint32_t ticks = (FCY / 8UL) * ms / 1000UL; /* Prescaler 1:8 */
    if (ticks > 0xFFFFUL) {
        ticks = 0xFFFFUL;
    }
    PR1 = (uint16_t)ticks;
    TMR1 = 0;
    T1CON = 0x8010; /* ON, Prescaler 1:8 */
    IFS0bits.T1IF = 0;
}
uint8_t hal_timer1_expired(void)
{
    if (IFS0bits.T1IF) {
        IFS0bits.T1IF = 0;
        return 1;
    }
    return 0;
}
#endif
