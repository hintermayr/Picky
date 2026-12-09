/* Picky HAL — UART / (E)USART. Nur kompiliert, wenn das Gerät "uart" kann. */
#include "hal_private.h"

#if defined(PICKY_8BIT)
void hal_uart_init(uint32_t baud)
{
    uint16_t spbrg = (uint16_t)((F_CPU / (16UL * baud)) - 1UL); /* BRGH = 1 */
    SPBRG = (uint8_t)spbrg;
    TXSTA = (uint8_t)((TXSTA & (uint8_t)~M_SYNC) | M_BRGH);
    RCSTA |= M_SPEN;
    TXSTA |= M_TXEN;
    RCSTA |= M_CREN;
}

void hal_uart_write(uint8_t c)
{
    while (!(TXSTA & M_TRMT)) {
    }
    TXREG = c;
}

uint8_t hal_uart_available(void)
{
    return (uint8_t)((PIR1 & M_RCIF) ? 1 : 0);
}

uint8_t hal_uart_read(void)
{
    while (!(PIR1 & M_RCIF)) {
    }
    return RCREG;
}
#elif defined(PICKY_ARM)
/* PIC32C (ARM Cortex-M): UART läuft über SERCOM-USART mit Pin-Mux und
 * Taktgenerator (GCLK) — register-genaue Startpunkt-Arbeit, hier noch nicht
 * umgesetzt. Die Funktionen kompilieren als No-op/Default, damit ein frisch
 * angelegtes Projekt baut; Implementierung gegen das Datenblatt ergänzen. */
void hal_uart_init(uint32_t baud) { (void)baud; }
void hal_uart_write(uint8_t c) { (void)c; }
uint8_t hal_uart_available(void) { return 0; }
uint8_t hal_uart_read(void) { return 0; }
#elif defined(PICKY_32BIT)
/* PIC32MX UART1: Enable-Bit heißt ON; Baudrate aus PBCLK (BRGH = 0). */
void hal_uart_init(uint32_t baud)
{
    U1BRG = (uint32_t)((PICKY_PBCLK / (16UL * baud)) - 1UL);
    U1STAbits.UTXEN = 1;
    U1STAbits.URXEN = 1;
    U1MODEbits.ON = 1;
}

void hal_uart_write(uint8_t c)
{
    while (U1STAbits.UTXBF) {
    }
    U1TXREG = c;
}

uint8_t hal_uart_available(void)
{
    return (uint8_t)U1STAbits.URXDA;
}

uint8_t hal_uart_read(void)
{
    while (!U1STAbits.URXDA) {
    }
    return (uint8_t)U1RXREG;
}
#else /* PICKY_16BIT */
void hal_uart_init(uint32_t baud)
{
    U1BRG = (uint16_t)((FCY / (16UL * baud)) - 1UL); /* BRGH = 0 */
    U1MODEbits.UARTEN = 1;
    U1STAbits.UTXEN = 1;
}

void hal_uart_write(uint8_t c)
{
    while (U1STAbits.UTXBF) {
    }
    U1TXREG = c;
}

uint8_t hal_uart_available(void)
{
    return (uint8_t)U1STAbits.URXDA;
}

uint8_t hal_uart_read(void)
{
    while (!U1STAbits.URXDA) {
    }
    return (uint8_t)U1RXREG;
}
#endif

void hal_uart_puts(const char *s)
{
    while (*s) {
        hal_uart_write((uint8_t)*s++);
    }
}
