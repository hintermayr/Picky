/* Picky HAL — SPI (MSSP 8-Bit / SPI1 16-Bit). */
#include "hal_private.h"

#if defined(PICKY_8BIT)
/* MSSP-Steuerregister: SSPCON1 auf klassischen PIC18, SSPCON auf Mid-Range-PIC16. */
#if defined(PICKY_FAMILY_PIC18)
#define PICKY_SSPCON SSPCON1
#else
#define PICKY_SSPCON SSPCON
#endif
void hal_spi_init(hal_spi_mode_t mode)
{
    PICKY_SSPCON = (mode == HAL_SPI_MASTER) ? 0x20 : 0x25; /* SSPEN + Master(Fosc/4)/Slave */
}
uint8_t hal_spi_transfer(uint8_t data)
{
    SSPBUF = data;
    while (!(SSPSTAT & M_BF)) {
    }
    return SSPBUF;
}
#elif defined(PICKY_ARM)
/*
 * PIC32C (ARM Cortex-M): echter SERCOM-SPI-Master, Modus 0 (CPOL=0, CPHA=0),
 * MSB zuerst, 8 Bit. Instanz/Pads/Pins über Makros (vor <hal.h> definierbar):
 *   PICKY_SPI_SERCOM  Instanz (Default 1 -> SERCOM1, kollidiert nicht mit UART0)
 *   PICKY_SPI_DOPO    Datenausgang-Pinout CTRLA.DOPO (Default 0: MOSI=PAD0, SCK=PAD1)
 *   PICKY_SPI_DIPO    Dateneingang-Pad   CTRLA.DIPO (Default 3: MISO=PAD3)
 *   PICKY_SPI_SCK/MOSI/MISO_{GROUP,PIN,FUNC}  Pin-Mux (Default PA17/PA16/PA19, Fkt C)
 *   PICKY_SPI_HZ      SCK-Frequenz (Default 1 MHz)
 * Taktannahme wie beim UART: SERCOM-Core an GCLK0 = F_CPU.
 */
#ifndef PICKY_SPI_SERCOM
#define PICKY_SPI_SERCOM 1
#endif
#ifndef PICKY_SPI_DOPO
#define PICKY_SPI_DOPO 0
#endif
#ifndef PICKY_SPI_DIPO
#define PICKY_SPI_DIPO 3
#endif
#ifndef PICKY_SPI_HZ
#define PICKY_SPI_HZ 1000000UL
#endif
#ifndef PICKY_SPI_SCK_GROUP
#define PICKY_SPI_SCK_GROUP 0
#endif
#ifndef PICKY_SPI_SCK_PIN
#define PICKY_SPI_SCK_PIN 17
#endif
#ifndef PICKY_SPI_SCK_FUNC
#define PICKY_SPI_SCK_FUNC 2 /* C */
#endif
#ifndef PICKY_SPI_MOSI_GROUP
#define PICKY_SPI_MOSI_GROUP 0
#endif
#ifndef PICKY_SPI_MOSI_PIN
#define PICKY_SPI_MOSI_PIN 16
#endif
#ifndef PICKY_SPI_MOSI_FUNC
#define PICKY_SPI_MOSI_FUNC 2 /* C */
#endif
#ifndef PICKY_SPI_MISO_GROUP
#define PICKY_SPI_MISO_GROUP 0
#endif
#ifndef PICKY_SPI_MISO_PIN
#define PICKY_SPI_MISO_PIN 19
#endif
#ifndef PICKY_SPI_MISO_FUNC
#define PICKY_SPI_MISO_FUNC 2 /* C */
#endif

#define PK_CAT_(a, b) a##b
#define PK_CAT(a, b) PK_CAT_(a, b)
#define PK_SPI_REGS PK_CAT(PK_CAT(SERCOM, PICKY_SPI_SERCOM), _REGS)
#define PK_SPI_APBMASK PK_CAT(PK_CAT(MCLK_APBCMASK_SERCOM, PICKY_SPI_SERCOM), _Msk)
#define PK_SPI_GCLKID PK_CAT(PK_CAT(SERCOM, PICKY_SPI_SERCOM), _GCLK_ID_CORE)

void hal_spi_init(hal_spi_mode_t mode)
{
    uint32_t brg;
    (void)mode; /* aktuell nur Master; Slave als Startpunkt offen */

    /* Takt: APB + GCLK-Peripheriekanal. */
    MCLK_REGS->MCLK_APBCMASK |= PK_SPI_APBMASK;
    GCLK_REGS->GCLK_PCHCTRL[PK_SPI_GCLKID] = GCLK_PCHCTRL_GEN_GCLK0 | GCLK_PCHCTRL_CHEN_Msk;
    while ((GCLK_REGS->GCLK_PCHCTRL[PK_SPI_GCLKID] & GCLK_PCHCTRL_CHEN_Msk) == 0u) {
    }

    /* Pins: SCK, MOSI, MISO auf die SERCOM-Funktion. */
    pic32c_pinmux(PICKY_SPI_SCK_GROUP, PICKY_SPI_SCK_PIN, PICKY_SPI_SCK_FUNC);
    pic32c_pinmux(PICKY_SPI_MOSI_GROUP, PICKY_SPI_MOSI_PIN, PICKY_SPI_MOSI_FUNC);
    pic32c_pinmux(PICKY_SPI_MISO_GROUP, PICKY_SPI_MISO_PIN, PICKY_SPI_MISO_FUNC);

    /* Reset. */
    PK_SPI_REGS->SPIM.SERCOM_CTRLA = SERCOM_SPIM_CTRLA_SWRST_Msk;
    while ((PK_SPI_REGS->SPIM.SERCOM_SYNCBUSY & SERCOM_SPIM_SYNCBUSY_SWRST_Msk) != 0u) {
    }

    /* CTRLA: Master, Modus 0 (CPOL=0,CPHA=0), MSB first (DORD=0), Pad-Auswahl. */
    PK_SPI_REGS->SPIM.SERCOM_CTRLA =
        SERCOM_SPIM_CTRLA_MODE_SPI_MASTER |
        SERCOM_SPIM_CTRLA_DOPO(PICKY_SPI_DOPO) |
        SERCOM_SPIM_CTRLA_DIPO(PICKY_SPI_DIPO);

    /* Baud: 8-Bit, BAUD = fref/(2*fsck) - 1. */
    brg = (uint32_t)F_CPU / (2UL * PICKY_SPI_HZ);
    if (brg > 0UL) {
        brg -= 1UL;
    }
    if (brg > 0xFFUL) {
        brg = 0xFFUL;
    }
    PK_SPI_REGS->SPIM.SERCOM_BAUD = (uint8_t)brg;

    /* CTRLB: Empfänger an (RXEN); CTRLB ist sync. */
    PK_SPI_REGS->SPIM.SERCOM_CTRLB = SERCOM_SPIM_CTRLB_RXEN_Msk;
    while ((PK_SPI_REGS->SPIM.SERCOM_SYNCBUSY & SERCOM_SPIM_SYNCBUSY_CTRLB_Msk) != 0u) {
    }

    /* Enable. */
    PK_SPI_REGS->SPIM.SERCOM_CTRLA |= SERCOM_SPIM_CTRLA_ENABLE_Msk;
    while ((PK_SPI_REGS->SPIM.SERCOM_SYNCBUSY & SERCOM_SPIM_SYNCBUSY_ENABLE_Msk) != 0u) {
    }
}

uint8_t hal_spi_transfer(uint8_t data)
{
    while ((PK_SPI_REGS->SPIM.SERCOM_INTFLAG & SERCOM_SPIM_INTFLAG_DRE_Msk) == 0u) {
    }
    PK_SPI_REGS->SPIM.SERCOM_DATA = (uint32_t)data;
    while ((PK_SPI_REGS->SPIM.SERCOM_INTFLAG & SERCOM_SPIM_INTFLAG_RXC_Msk) == 0u) {
    }
    return (uint8_t)PK_SPI_REGS->SPIM.SERCOM_DATA;
}
#elif defined(PICKY_32BIT)
/* PIC32MX SPI1. Master-Takt ~1 MHz (SPI1BRG aus PBCLK), 8-Bit. */
void hal_spi_init(hal_spi_mode_t mode)
{
    uint32_t fsck = 1000000UL;
    SPI1CON = 0x0000;
    SPI1BRG = (uint32_t)((PICKY_PBCLK / (2UL * fsck)) - 1UL);
    SPI1STATbits.SPIROV = 0;
    SPI1CONbits.MSTEN = (mode == HAL_SPI_MASTER) ? 1 : 0;
    SPI1CONbits.ON = 1;
}
uint8_t hal_spi_transfer(uint8_t data)
{
    SPI1BUF = data;
    while (!SPI1STATbits.SPIRBF) {
    }
    return (uint8_t)SPI1BUF;
}
#else /* PICKY_16BIT */
void hal_spi_init(hal_spi_mode_t mode)
{
    SPI1CON1 = (mode == HAL_SPI_MASTER) ? 0x0120 : 0x0020;
    SPI1STATbits.SPIEN = 1;
}
uint8_t hal_spi_transfer(uint8_t data)
{
    SPI1BUF = data;
    while (!SPI1STATbits.SPIRBF) {
    }
    return (uint8_t)SPI1BUF;
}
#endif
