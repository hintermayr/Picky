/* Picky HAL — I2C-Master über MSSP (8-Bit). 16-Bit (I2C1) als Startpunkt offen. */
#include "hal_private.h"

#if defined(PICKY_8BIT)
void hal_i2c_init(uint32_t freq)
{
    SSPADD = (uint8_t)((F_CPU / (4UL * freq)) - 1UL);
    SSPSTAT = 0x80;
    SSPCON = 0x28; /* SSPEN + I2C-Master */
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
/* PIC32C (ARM Cortex-M): I2C über SERCOM — Startpunkt-Arbeit, hier noch nicht
 * umgesetzt. Kompiliert als Default. */
void hal_i2c_init(uint32_t freq) { (void)freq; }
uint8_t hal_i2c_start(uint8_t addr_rw) { (void)addr_rw; return 0; }
void hal_i2c_write(uint8_t data) { (void)data; }
uint8_t hal_i2c_read(uint8_t ack) { (void)ack; return 0; }
void hal_i2c_stop(void) {}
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
#else /* PICKY_16BIT */
void hal_i2c_init(uint32_t freq) { (void)freq; /* TODO: I2C1CON/I2C1BRG (PIC24/dsPIC) */ }
uint8_t hal_i2c_start(uint8_t addr_rw) { (void)addr_rw; return 0; }
void hal_i2c_write(uint8_t data) { (void)data; }
uint8_t hal_i2c_read(uint8_t ack) { (void)ack; return 0; }
void hal_i2c_stop(void) {}
#endif
