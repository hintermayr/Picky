/* Picky HAL — I2C-Master über MSSP (8-Bit). 16-Bit (I2C1) als Startpunkt offen. */
#include "hal_private.h"

#if defined(PICKY_8BIT)
/* Das MSSP-Steuerregister heißt auf klassischen PIC18 SSPCON1, auf Mid-Range-
 * PIC16 (z. B. 877A) SSPCON. SSPSTAT/SSPADD/SSPBUF/SSPCON2 sind auf beiden gleich. */
#if defined(PICKY_FAMILY_PIC18)
#define PICKY_SSPCON SSPCON1
#else
#define PICKY_SSPCON SSPCON
#endif
void hal_i2c_init(uint32_t freq)
{
    SSPADD = (uint8_t)((F_CPU / (4UL * freq)) - 1UL);
    SSPSTAT = 0x80;
    PICKY_SSPCON = 0x28; /* SSPEN + I2C-Master */
}
uint8_t hal_i2c_start(uint8_t addr_rw)
{
    SSPCON2 |= M_SEN;
    while (SSPCON2 & M_SEN) {
    }
    SSPBUF = addr_rw;
    while (SSPSTAT & M_BF) {
    }
    return (uint8_t)((SSPCON2 & M_ACKSTAT) ? 0 : 1);
}
void hal_i2c_write(uint8_t data)
{
    SSPBUF = data;
    while (SSPSTAT & M_BF) {
    }
}
uint8_t hal_i2c_read(uint8_t ack)
{
    uint8_t d;
    SSPCON2 |= M_RCEN;
    while (SSPCON2 & M_RCEN) {
    }
    d = SSPBUF;
    if (ack) {
        SSPCON2 &= (uint8_t)~M_ACKDT;
    } else {
        SSPCON2 |= M_ACKDT;
    }
    SSPCON2 |= M_ACKEN;
    while (SSPCON2 & M_ACKEN) {
    }
    return d;
}
void hal_i2c_stop(void)
{
    SSPCON2 |= M_PEN;
    while (SSPCON2 & M_PEN) {
    }
}
#elif defined(PICKY_ARM)
/*
 * PIC32C (ARM Cortex-M): echter SERCOM-I2C-Master (ohne Smart-Mode, ACK pro Byte
 * selbst gesteuert). Instanz/Pins über Makros (vor <hal.h> definierbar):
 *   PICKY_I2C_SERCOM  Instanz (Default 2 -> SERCOM2)
 *   PICKY_I2C_SDA_{GROUP,PIN,FUNC}  Pin-Mux SDA = SERCOM-PAD0 (Default PA22, Fkt C)
 *   PICKY_I2C_SCL_{GROUP,PIN,FUNC}  Pin-Mux SCL = SERCOM-PAD1 (Default PA23, Fkt C)
 * Taktannahme wie UART/SPI: SERCOM-Core an GCLK0 = F_CPU. Baud als Näherung
 * BAUD = fref/(2*fscl) - 1 (ohne exakte Rise-Time-Korrektur).
 *
 * Nutzung passend zum HAL-Modell: hal_i2c_start(addr<<1|rw); bei Lesen jedes
 * Byte mit hal_i2c_read(ack=1) außer dem letzten (ack=0), danach hal_i2c_stop().
 */
#ifndef PICKY_I2C_SERCOM
#define PICKY_I2C_SERCOM 2
#endif
#ifndef PICKY_I2C_SDA_GROUP
#define PICKY_I2C_SDA_GROUP 0
#endif
#ifndef PICKY_I2C_SDA_PIN
#define PICKY_I2C_SDA_PIN 22
#endif
#ifndef PICKY_I2C_SDA_FUNC
#define PICKY_I2C_SDA_FUNC 2 /* C */
#endif
#ifndef PICKY_I2C_SCL_GROUP
#define PICKY_I2C_SCL_GROUP 0
#endif
#ifndef PICKY_I2C_SCL_PIN
#define PICKY_I2C_SCL_PIN 23
#endif
#ifndef PICKY_I2C_SCL_FUNC
#define PICKY_I2C_SCL_FUNC 2 /* C */
#endif

#define PK_CAT_(a, b) a##b
#define PK_CAT(a, b) PK_CAT_(a, b)
#define PK_I2C_REGS PK_CAT(PK_CAT(SERCOM, PICKY_I2C_SERCOM), _REGS)
#define PK_I2C_APBMASK PK_CAT(PK_CAT(MCLK_APBCMASK_SERCOM, PICKY_I2C_SERCOM), _Msk)
#define PK_I2C_GCLKID PK_CAT(PK_CAT(SERCOM, PICKY_I2C_SERCOM), _GCLK_ID_CORE)

void hal_i2c_init(uint32_t freq)
{
    uint32_t brg;

    MCLK_REGS->MCLK_APBCMASK |= PK_I2C_APBMASK;
    GCLK_REGS->GCLK_PCHCTRL[PK_I2C_GCLKID] = GCLK_PCHCTRL_GEN_GCLK0 | GCLK_PCHCTRL_CHEN_Msk;
    while ((GCLK_REGS->GCLK_PCHCTRL[PK_I2C_GCLKID] & GCLK_PCHCTRL_CHEN_Msk) == 0u) {
    }

    pic32c_pinmux(PICKY_I2C_SDA_GROUP, PICKY_I2C_SDA_PIN, PICKY_I2C_SDA_FUNC);
    pic32c_pinmux(PICKY_I2C_SCL_GROUP, PICKY_I2C_SCL_PIN, PICKY_I2C_SCL_FUNC);

    PK_I2C_REGS->I2CM.SERCOM_CTRLA = SERCOM_I2CM_CTRLA_SWRST_Msk;
    while ((PK_I2C_REGS->I2CM.SERCOM_SYNCBUSY & SERCOM_I2CM_SYNCBUSY_SWRST_Msk) != 0u) {
    }

    PK_I2C_REGS->I2CM.SERCOM_CTRLA = SERCOM_I2CM_CTRLA_MODE_I2C_MASTER;

    brg = (uint32_t)F_CPU / (2UL * freq);
    if (brg > 0UL) {
        brg -= 1UL;
    }
    PK_I2C_REGS->I2CM.SERCOM_BAUD = brg;

    PK_I2C_REGS->I2CM.SERCOM_CTRLA |= SERCOM_I2CM_CTRLA_ENABLE_Msk;
    while ((PK_I2C_REGS->I2CM.SERCOM_SYNCBUSY & SERCOM_I2CM_SYNCBUSY_ENABLE_Msk) != 0u) {
    }

    /* Buszustand nach dem Enable auf IDLE zwingen. */
    PK_I2C_REGS->I2CM.SERCOM_STATUS = SERCOM_I2CM_STATUS_BUSSTATE(1);
    while ((PK_I2C_REGS->I2CM.SERCOM_SYNCBUSY & SERCOM_I2CM_SYNCBUSY_SYSOP_Msk) != 0u) {
    }
}

uint8_t hal_i2c_start(uint8_t addr_rw)
{
    /* ADDR beschreiben löst START + Adressbyte aus. */
    PK_I2C_REGS->I2CM.SERCOM_ADDR = (uint32_t)addr_rw;
    if ((addr_rw & 0x01u) == 0u) {
        /* Schreiben: auf Master-on-Bus warten, ACK über RXNACK prüfen. */
        while ((PK_I2C_REGS->I2CM.SERCOM_INTFLAG & SERCOM_I2CM_INTFLAG_MB_Msk) == 0u) {
        }
        return (uint8_t)((PK_I2C_REGS->I2CM.SERCOM_STATUS & SERCOM_I2CM_STATUS_RXNACK_Msk) ? 0u : 1u);
    }
    /* Lesen: auf Slave-on-Bus (erstes Byte empfangen) warten. */
    while ((PK_I2C_REGS->I2CM.SERCOM_INTFLAG & SERCOM_I2CM_INTFLAG_SB_Msk) == 0u) {
    }
    return 1u;
}

void hal_i2c_write(uint8_t data)
{
    PK_I2C_REGS->I2CM.SERCOM_DATA = data;
    while ((PK_I2C_REGS->I2CM.SERCOM_INTFLAG & SERCOM_I2CM_INTFLAG_MB_Msk) == 0u) {
    }
}

uint8_t hal_i2c_read(uint8_t ack)
{
    uint8_t d;
    uint32_t ctrlb;

    while ((PK_I2C_REGS->I2CM.SERCOM_INTFLAG & SERCOM_I2CM_INTFLAG_SB_Msk) == 0u) {
    }
    d = (uint8_t)PK_I2C_REGS->I2CM.SERCOM_DATA;

    ctrlb = PK_I2C_REGS->I2CM.SERCOM_CTRLB & ~(SERCOM_I2CM_CTRLB_ACKACT_Msk | SERCOM_I2CM_CTRLB_CMD_Msk);
    if (ack) {
        /* ACKACT=0 (ACK) + CMD=2: ACK senden und nächstes Byte takten. */
        ctrlb |= SERCOM_I2CM_CTRLB_CMD(2);
    } else {
        /* ACKACT=1 (NACK); den Stopp übernimmt hal_i2c_stop (CMD=3). */
        ctrlb |= SERCOM_I2CM_CTRLB_ACKACT_Msk;
    }
    PK_I2C_REGS->I2CM.SERCOM_CTRLB = ctrlb;
    while ((PK_I2C_REGS->I2CM.SERCOM_SYNCBUSY & SERCOM_I2CM_SYNCBUSY_SYSOP_Msk) != 0u) {
    }
    return d;
}

void hal_i2c_stop(void)
{
    uint32_t ctrlb = PK_I2C_REGS->I2CM.SERCOM_CTRLB & ~SERCOM_I2CM_CTRLB_CMD_Msk;
    ctrlb |= SERCOM_I2CM_CTRLB_CMD(3); /* STOP (mit zuvor gesetztem ACKACT) */
    PK_I2C_REGS->I2CM.SERCOM_CTRLB = ctrlb;
    while ((PK_I2C_REGS->I2CM.SERCOM_SYNCBUSY & SERCOM_I2CM_SYNCBUSY_SYSOP_Msk) != 0u) {
    }
}
#elif defined(PICKY_32BIT)
/* PIC32MX I2C1-Master. BRG aus PBCLK; Näherung ohne exakte Rise-Time-Korrektur. */
void hal_i2c_init(uint32_t freq)
{
    uint32_t brg = (PICKY_PBCLK / (2UL * freq));
    if (brg >= 2UL) {
        brg -= 2UL;
    }
    I2C1BRG = (uint32_t)brg;
    I2C1CONbits.ON = 1;
}
uint8_t hal_i2c_start(uint8_t addr_rw)
{
    I2C1CONbits.SEN = 1;
    while (I2C1CONbits.SEN) {
    }
    I2C1TRN = addr_rw;
    while (I2C1STATbits.TRSTAT) {
    }
    return (uint8_t)(I2C1STATbits.ACKSTAT ? 0 : 1);
}
void hal_i2c_write(uint8_t data)
{
    I2C1TRN = data;
    while (I2C1STATbits.TRSTAT) {
    }
}
uint8_t hal_i2c_read(uint8_t ack)
{
    uint8_t d;
    I2C1CONbits.RCEN = 1;
    while (!I2C1STATbits.RBF) {
    }
    d = (uint8_t)I2C1RCV;
    I2C1CONbits.ACKDT = ack ? 0 : 1;
    I2C1CONbits.ACKEN = 1;
    while (I2C1CONbits.ACKEN) {
    }
    return d;
}
void hal_i2c_stop(void)
{
    I2C1CONbits.PEN = 1;
    while (I2C1CONbits.PEN) {
    }
}
#else /* PICKY_16BIT: PIC24/dsPIC I2C1-Master */
void hal_i2c_init(uint32_t freq)
{
    /* I2C1BRG = FCY/Fscl - FCY*Trise - 1; Trise ~ 1/10 MHz grob berücksichtigt. */
    uint32_t brg = (FCY / freq);
    uint32_t rise = (FCY / 10000000UL);
    if (brg > (rise + 1UL)) {
        brg -= (rise + 1UL);
    }
    I2C1BRG = (uint16_t)brg;
    I2C1CONbits.I2CEN = 1;
}
uint8_t hal_i2c_start(uint8_t addr_rw)
{
    I2C1CONbits.SEN = 1;
    while (I2C1CONbits.SEN) {
    }
    I2C1TRN = addr_rw;
    while (I2C1STATbits.TRSTAT) {
    }
    return (uint8_t)(I2C1STATbits.ACKSTAT ? 0 : 1);
}
void hal_i2c_write(uint8_t data)
{
    I2C1TRN = data;
    while (I2C1STATbits.TRSTAT) {
    }
}
uint8_t hal_i2c_read(uint8_t ack)
{
    uint8_t d;
    I2C1CONbits.RCEN = 1;
    while (!I2C1STATbits.RBF) {
    }
    d = (uint8_t)I2C1RCV;
    I2C1CONbits.ACKDT = ack ? 0 : 1;
    I2C1CONbits.ACKEN = 1;
    while (I2C1CONbits.ACKEN) {
    }
    return d;
}
void hal_i2c_stop(void)
{
    I2C1CONbits.PEN = 1;
    while (I2C1CONbits.PEN) {
    }
}
#endif
