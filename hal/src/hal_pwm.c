/* Picky HAL — PWM über CCP1 (8-Bit). 16-Bit (OCx) als Startpunkt offen. */
#include "hal_private.h"

#if defined(PICKY_8BIT)
void hal_pwm_init(uint32_t freq)
{
    uint32_t pr = (F_CPU / (4UL * freq)) - 1UL;
    uint8_t t2ckps = 0; /* 1:1 */
    if (pr > 255UL) {
        pr = (F_CPU / (4UL * 16UL * freq)) - 1UL;
        t2ckps = 2; /* 1:16 */
    }
    PR2 = (uint8_t)pr;
    T2CON = (uint8_t)(0x04 | t2ckps); /* TMR2ON + Prescaler */
    CCP1CON = 0x0C;                   /* PWM-Modus */
    CCPR1L = 0;
}

void hal_pwm_duty_pct(uint8_t pct)
{
    uint16_t fs;
    uint16_t duty;
    uint8_t reg;
    if (pct > 100) {
        pct = 100;
    }
    /* 10-Bit-Duty = Vollausschlag * pct / 100. Bewusst komplett in 16 Bit
     * gerechnet: der SDCC-pic14-Codegen wirft bei einer 32-Bit- (long-)
     * Division in dieser Funktion einen internen Fehler (SDCCsymt.c:1065).
     * fs = (PR2+1)*4 (max 1024). (fs/4)*pct <= 25600 passt in 16 Bit, die
     * Division durch 25 ersetzt /100 (2 Bit Auflösung bei %-Duty unkritisch). */
    fs = (uint16_t)((uint16_t)(PR2 + 1u) << 2);
    duty = (uint16_t)(((fs >> 2) * (uint16_t)pct) / 25u);
    CCPR1L = (uint8_t)(duty >> 2);
    /* CCP1CON = PWM-Modus (0x0C) + DC1B<5:4>; erst rechnen, dann ins SFR. */
    reg = (uint8_t)(duty & 0x03u);
    reg = (uint8_t)(reg << 4);
    reg = (uint8_t)(reg | 0x0Cu);
    CCP1CON = reg;
}
#elif defined(PICKY_ARM)
/* PIC32C (ARM Cortex-M): PWM über TCC mit GCLK/Pin-Mux — Startpunkt-Arbeit,
 * hier noch nicht umgesetzt. Kompiliert als Default. */
void hal_pwm_init(uint32_t freq) { (void)freq; }
void hal_pwm_duty_pct(uint8_t pct) { (void)pct; }
#elif defined(PICKY_32BIT)
/* PIC32MX PWM über Output-Compare OC1 im PWM-Modus mit Timer2 als Zeitbasis. */
void hal_pwm_init(uint32_t freq)
{
    uint32_t period = (PICKY_PBCLK / freq); /* Prescaler 1:1 */
    if (period > 0xFFFFUL) {
        period = 0xFFFFUL;
    }
    if (period > 0UL) {
        period -= 1UL;
    }
    T2CON = 0x0000;         /* Prescaler 1:1, aus */
    PR2 = (uint32_t)period; /* Timer2-Periode = PWM-Periode */
    TMR2 = 0;
    OC1R = 0;
    OC1RS = 0;
    OC1CON = 0x0006;        /* OCM = 110: PWM-Modus ohne Fault */
    T2CONbits.ON = 1;
    OC1CONbits.ON = 1;
}

void hal_pwm_duty_pct(uint8_t pct)
{
    uint32_t duty;
    if (pct > 100u) {
        pct = 100u;
    }
    duty = ((uint32_t)(PR2 + 1u) * pct) / 100UL;
    OC1RS = duty; /* zum Periodenende übernommen */
}
#else
void hal_pwm_init(uint32_t freq) { (void)freq; /* TODO: Output-Compare OCx (PIC24/dsPIC) */ }
void hal_pwm_duty_pct(uint8_t pct) { (void)pct; }
#endif
