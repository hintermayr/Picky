/* Picky HAL — ADC. Zielt auf klassische Mid-Range-PICs (877A-Klasse) bzw. PIC24F.
 * Für andere Chips (z. B. 12F675 ohne ADCON1) ggf. anpassen. */
#include "hal_private.h"

#if defined(PICKY_8BIT)
void hal_adc_init(void)
{
    ADCON1 = 0x80; /* rechtsbündig, alle Kanäle analog, Ref = Vdd/Vss */
    ADCON0 |= M_ADON;
}

uint16_t hal_adc_read(uint8_t channel)
{
    ADCON0 = (uint8_t)((ADCON0 & (uint8_t)~M_CHS) | ((uint8_t)(channel << S_CHS) & M_CHS));
    hal_delay_us(20); /* Akquisitionszeit */
    ADCON0 |= M_GODONE;
    while (ADCON0 & M_GODONE) {
    }
    return (uint16_t)(((uint16_t)ADRESH << 8) | ADRESL);
}
#elif defined(PICKY_ARM)
/*
 * PIC32C (ARM Cortex-M): echter ADC0-Treiber, 12 Bit, single-ended gegen Masse.
 * Takt: APB + GCLK0 (= F_CPU), ADC-Takt = GCLK0/16. Referenz INTVCC1 (~VDDANA).
 * channel ist die AINx-Nummer (MUXPOS). Der zugehörige Pin muss als Analog-
 * Eingang gemuxt sein (Peripheriefunktion B): z. B. pic32c_pinmux(group,pin,1)
 * vor hal_adc_read, oder HAL_PIN_ANALOG für den Eingangspuffer. Ergebnis 0..4095.
 */
void hal_adc_init(void)
{
    MCLK_REGS->MCLK_APBCMASK |= MCLK_APBCMASK_ADC0_Msk;
    GCLK_REGS->GCLK_PCHCTRL[ADC0_GCLK_ID] = GCLK_PCHCTRL_GEN_GCLK0 | GCLK_PCHCTRL_CHEN_Msk;
    while ((GCLK_REGS->GCLK_PCHCTRL[ADC0_GCLK_ID] & GCLK_PCHCTRL_CHEN_Msk) == 0u) {
    }

    ADC0_REGS->ADC_CTRLA = ADC_CTRLA_SWRST_Msk;
    while ((ADC0_REGS->ADC_SYNCBUSY & ADC_SYNCBUSY_SWRST_Msk) != 0u) {
    }

    ADC0_REGS->ADC_CTRLB = ADC_CTRLB_PRESCALER_DIV16;    /* ADC-Takt = GCLK0/16 */
    ADC0_REGS->ADC_CTRLC = ADC_CTRLC_RESSEL_12BIT;       /* 12-Bit-Ergebnis */
    ADC0_REGS->ADC_REFCTRL = ADC_REFCTRL_REFSEL_INTVCC1; /* Referenz ~VDDANA */
    ADC0_REGS->ADC_SAMPCTRL = ADC_SAMPCTRL_SAMPLEN(5);
    ADC0_REGS->ADC_INPUTCTRL = ADC_INPUTCTRL_MUXNEG_GND; /* single-ended */
    while (ADC0_REGS->ADC_SYNCBUSY != 0u) {
    }

    ADC0_REGS->ADC_CTRLA |= ADC_CTRLA_ENABLE_Msk;
    while ((ADC0_REGS->ADC_SYNCBUSY & ADC_SYNCBUSY_ENABLE_Msk) != 0u) {
    }
}

uint16_t hal_adc_read(uint8_t channel)
{
    ADC0_REGS->ADC_INPUTCTRL = ADC_INPUTCTRL_MUXNEG_GND | ADC_INPUTCTRL_MUXPOS((uint16_t)channel);
    while ((ADC0_REGS->ADC_SYNCBUSY & ADC_SYNCBUSY_INPUTCTRL_Msk) != 0u) {
    }
    ADC0_REGS->ADC_INTFLAG = ADC_INTFLAG_RESRDY_Msk; /* altes Flag löschen */
    ADC0_REGS->ADC_SWTRIG = ADC_SWTRIG_START_Msk;
    while ((ADC0_REGS->ADC_INTFLAG & ADC_INTFLAG_RESRDY_Msk) == 0u) {
    }
    return (uint16_t)ADC0_REGS->ADC_RESULT;
}
#elif defined(PICKY_32BIT)
/* PIC32MX 10-Bit-ADC (ADC1). Auto-Convert, manuelles Sampling. */
void hal_adc_init(void)
{
    AD1CON1 = 0x00E0; /* SSRC = 111 (Auto-Convert nach Sample) */
    AD1CON2 = 0x0000; /* Vref = AVdd/AVss, 1 Kanal */
    AD1CON3 = 0x0002; /* ADCS: Konversionstakt aus PBCLK */
    AD1CSSL = 0x0000;
    AD1CON1bits.ADON = 1;
}

uint16_t hal_adc_read(uint8_t channel)
{
    AD1PCFG &= (uint16_t)~(1u << channel); /* gewählten Pin analog schalten */
    AD1CHS = ((uint32_t)channel) << 16;    /* CH0SA = Kanal */
    AD1CON1bits.SAMP = 1;
    hal_delay_us(5);
    AD1CON1bits.SAMP = 0; /* startet Konversion (Auto-Convert) */
    while (!AD1CON1bits.DONE) {
    }
    return (uint16_t)ADC1BUF0;
}
#else /* PICKY_16BIT */
void hal_adc_init(void)
{
#if defined(PICKY_FAMILY_PIC24)
    AD1PCFG = 0x0000; /* alle Kanäle analog */
#else
    AD1PCFGL = 0x0000;
#endif
    AD1CON1 = 0x00E0; /* SSRC = Auto-Convert */
    AD1CON2 = 0x0000;
    AD1CON3 = 0x1F02; /* Sample-Zeit / ADCS */
    AD1CON1bits.ADON = 1;
}

uint16_t hal_adc_read(uint8_t channel)
{
    AD1CHS0 = channel;
    AD1CON1bits.SAMP = 1;
    hal_delay_us(5);
    AD1CON1bits.SAMP = 0;
    while (!AD1CON1bits.DONE) {
    }
    return (uint16_t)ADC1BUF0;
}
#endif
