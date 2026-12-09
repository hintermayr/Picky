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
/* PIC32C (ARM Cortex-M): der ADC sitzt hinter GCLK und Referenz-Setup —
 * Startpunkt-Arbeit, hier noch nicht umgesetzt. Kompiliert als Default. */
void hal_adc_init(void) {}
uint16_t hal_adc_read(uint8_t channel) { (void)channel; return 0; }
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
