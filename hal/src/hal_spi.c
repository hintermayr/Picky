/* Picky HAL — SPI (MSSP 8-Bit / SPI1 16-Bit). */
#include "hal_private.h"

#if defined(PICKY_8BIT)
void hal_spi_init(hal_spi_mode_t mode)
{
    SSPCON = (mode == HAL_SPI_MASTER) ? 0x20 : 0x25; /* SSPEN + Master(Fosc/4)/Slave */
}
uint8_t hal_spi_transfer(uint8_t data)
{
    SSPBUF = data;
    while (!(SSPSTAT & M_BF)) {
    }
    return SSPBUF;
}
#elif defined(PICKY_ARM)
/* PIC32C (ARM Cortex-M): SPI über SERCOM — Startpunkt-Arbeit, hier noch nicht
 * umgesetzt. Kompiliert als Default. */
void hal_spi_init(hal_spi_mode_t mode) { (void)mode; }
uint8_t hal_spi_transfer(uint8_t data) { (void)data; return 0; }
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
