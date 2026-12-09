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
/*
 * PIC32C (ARM Cortex-M): PWM über einen Timer/Counter im MPWM-Modus (CC0 =
 * Periode/TOP, CC1 = Tastverhältnis, Ausgang WO[1]). Takt GCLK0 (= F_CPU),
 * Prescaler 1:64. Instanz/Ausgangspin über Makros (vor <hal.h> definierbar):
 *   PICKY_PWM_TC   TC-Instanz (Default 2 -> TC2; TC0 nutzt hal_timer)
 *   PICKY_PWM_WO_{GROUP,PIN,FUNC}  Pin-Mux für WO[1] (Default PA11, Funktion E)
 * Der WO-Pin ist chip-/board-abhängig und muss ggf. angepasst werden.
 */
#ifndef PICKY_PWM_TC
#define PICKY_PWM_TC 2
#endif
#ifndef PICKY_PWM_WO_GROUP
#define PICKY_PWM_WO_GROUP 0
#endif
#ifndef PICKY_PWM_WO_PIN
#define PICKY_PWM_WO_PIN 11
#endif
#ifndef PICKY_PWM_WO_FUNC
#define PICKY_PWM_WO_FUNC 4 /* E */
#endif

#define PK_CAT_(a, b) a##b
#define PK_CAT(a, b) PK_CAT_(a, b)
#define PK_PWM_REGS PK_CAT(PK_CAT(TC, PICKY_PWM_TC), _REGS)
#define PK_PWM_APBMASK PK_CAT(PK_CAT(MCLK_APBCMASK_TC, PICKY_PWM_TC), _Msk)
#define PK_PWM_GCLKID PK_CAT(PK_CAT(TC, PICKY_PWM_TC), _GCLK_ID)

static uint16_t s_pwm_top;

void hal_pwm_init(uint32_t freq)
{
    uint32_t top;

    MCLK_REGS->MCLK_APBCMASK |= PK_PWM_APBMASK;
    GCLK_REGS->GCLK_PCHCTRL[PK_PWM_GCLKID] = GCLK_PCHCTRL_GEN_GCLK0 | GCLK_PCHCTRL_CHEN_Msk;
    while ((GCLK_REGS->GCLK_PCHCTRL[PK_PWM_GCLKID] & GCLK_PCHCTRL_CHEN_Msk) == 0u) {
    }

    pic32c_pinmux(PICKY_PWM_WO_GROUP, PICKY_PWM_WO_PIN, PICKY_PWM_WO_FUNC);

    PK_PWM_REGS->COUNT16.TC_CTRLA = TC_CTRLA_SWRST_Msk;
    while ((PK_PWM_REGS->COUNT16.TC_SYNCBUSY & TC_SYNCBUSY_SWRST_Msk) != 0u) {
    }

    PK_PWM_REGS->COUNT16.TC_CTRLA = TC_CTRLA_MODE_COUNT16 | TC_CTRLA_PRESCALER_DIV64;
    PK_PWM_REGS->COUNT16.TC_WAVE = TC_WAVE_WAVEGEN_MPWM; /* CC0 = Periode, WO[1] */

    top = ((uint32_t)F_CPU / 64UL) / (freq ? freq : 1UL);
    if (top > 0UL) {
        top -= 1UL;
    }
    if (top > 0xFFFFUL) {
        top = 0xFFFFUL;
    }
    s_pwm_top = (uint16_t)top;
    PK_PWM_REGS->COUNT16.TC_CC[0] = s_pwm_top; /* Periode */
    PK_PWM_REGS->COUNT16.TC_CC[1] = 0;         /* Tastverhältnis 0 % */
    while ((PK_PWM_REGS->COUNT16.TC_SYNCBUSY & (TC_SYNCBUSY_CC0_Msk | TC_SYNCBUSY_CC1_Msk)) != 0u) {
    }

    PK_PWM_REGS->COUNT16.TC_CTRLA |= TC_CTRLA_ENABLE_Msk;
    while ((PK_PWM_REGS->COUNT16.TC_SYNCBUSY & TC_SYNCBUSY_ENABLE_Msk) != 0u) {
    }
}

void hal_pwm_duty_pct(uint8_t pct)
{
    uint32_t duty;
    if (pct > 100u) {
        pct = 100u;
    }
    duty = ((uint32_t)(s_pwm_top + 1u) * pct) / 100UL;
    PK_PWM_REGS->COUNT16.TC_CC[1] = (uint16_t)duty;
    while ((PK_PWM_REGS->COUNT16.TC_SYNCBUSY & TC_SYNCBUSY_CC1_Msk) != 0u) {
    }
}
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
#else /* PICKY_16BIT: PIC24/dsPIC PWM über OC1 mit Timer2 als Zeitbasis */
void hal_pwm_init(uint32_t freq)
{
    uint32_t period = (FCY / freq); /* Prescaler 1:1 */
    if (period > 0xFFFFUL) {
        period = 0xFFFFUL;
    }
    if (period > 0UL) {
        period -= 1UL;
    }
    T2CON = 0x0000;         /* Prescaler 1:1, Timer2 aus */
    PR2 = (uint16_t)period; /* Timer2-Periode = PWM-Periode */
    TMR2 = 0;
    OC1R = 0;
    OC1RS = 0;
    OC1CON = 0x0006; /* OCM = 110: PWM ohne Fault, OCTSEL = 0 -> Timer2 */
    T2CONbits.TON = 1;
}
void hal_pwm_duty_pct(uint8_t pct)
{
    uint32_t duty;
    if (pct > 100u) {
        pct = 100u;
    }
    duty = ((uint32_t)(PR2 + 1u) * pct) / 100UL;
    OC1RS = (uint16_t)duty; /* zum Periodenende übernommen */
}
#endif
