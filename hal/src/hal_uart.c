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
/*
 * PIC32C (ARM Cortex-M): echter SERCOM-USART-Treiber (internes Taktmodell).
 *
 * Portabel über die PIC32C/SAM-Linie, weil der SERCOM-Block und die Takt-
 * verschaltung (MCLK-APB + GCLK-Peripheriekanal) einheitlich sind. Was sich je
 * Chip/Board unterscheidet, sind die *Pins* — darum ist alles Board-Spezifische
 * über Makros einstellbar, die vor <hal.h> definiert werden können:
 *
 *   PICKY_UART_SERCOM   Instanznummer 0..n          (Default 0 -> SERCOM0)
 *   PICKY_UART_TXPO     TxD-Pad-Auswahl CTRLA.TXPO  (Default 0 = PAD0)
 *   PICKY_UART_RXPO     RxD-Pad-Auswahl CTRLA.RXPO  (Default 1 = PAD1)
 *   PICKY_UART_TX_GROUP/PIN/FUNC   Pin-Mux für TxD  (Default PA04, Funktion D)
 *   PICKY_UART_RX_GROUP/PIN/FUNC   Pin-Mux für RxD  (Default PA05, Funktion D)
 *
 * Taktannahme: der SERCOM-Core läuft an GCLK-Generator 0 mit F_CPU (wie SysTick
 * in hal_core). Weicht dein GCLK0 ab, F_CPU passend setzen. Baudrate: 16-fach-
 * Oversampling, arithmetisch.
 */
#ifndef PICKY_UART_SERCOM
#define PICKY_UART_SERCOM 0
#endif
#ifndef PICKY_UART_TXPO
#define PICKY_UART_TXPO 0
#endif
#ifndef PICKY_UART_RXPO
#define PICKY_UART_RXPO 1
#endif
/* Pin-Mux-Defaults (an Board/Chip anpassen). GROUP 0=PORTA,1=PORTB; FUNC: A=0..H=7. */
#ifndef PICKY_UART_TX_GROUP
#define PICKY_UART_TX_GROUP 0
#endif
#ifndef PICKY_UART_TX_PIN
#define PICKY_UART_TX_PIN 4
#endif
#ifndef PICKY_UART_TX_FUNC
#define PICKY_UART_TX_FUNC 3 /* D */
#endif
#ifndef PICKY_UART_RX_GROUP
#define PICKY_UART_RX_GROUP 0
#endif
#ifndef PICKY_UART_RX_PIN
#define PICKY_UART_RX_PIN 5
#endif
#ifndef PICKY_UART_RX_FUNC
#define PICKY_UART_RX_FUNC 3 /* D */
#endif

/* Instanz-abhängige Symbole aus der Nummer zusammensetzen. */
#define PK_CAT_(a, b) a##b
#define PK_CAT(a, b) PK_CAT_(a, b)
#define PK_UART_REGS PK_CAT(PK_CAT(SERCOM, PICKY_UART_SERCOM), _REGS)
#define PK_UART_APBMASK PK_CAT(PK_CAT(MCLK_APBCMASK_SERCOM, PICKY_UART_SERCOM), _Msk)
#define PK_UART_GCLKID PK_CAT(PK_CAT(SERCOM, PICKY_UART_SERCOM), _GCLK_ID_CORE)

/* Ein Pin auf seine Peripheriefunktion legen (PMUXEN + PMUX-Nibble). */
static void pic32c_pinmux(uint8_t group, uint8_t pin, uint8_t func)
{
    PORT_REGS->GROUP[group].PORT_PINCFG[pin] |= 0x01u; /* PMUXEN */
    if ((pin & 1u) == 0u) {
        PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] =
            (uint8_t)((PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] & 0xF0u) | (func & 0x0Fu));
    } else {
        PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] =
            (uint8_t)((PORT_REGS->GROUP[group].PORT_PMUX[pin >> 1] & 0x0Fu) | (uint8_t)((func & 0x0Fu) << 4));
    }
}

void hal_uart_init(uint32_t baud)
{
    uint64_t ratio;
    uint16_t baudval;

    /* 1) APB-Takt zum SERCOM freigeben. */
    MCLK_REGS->MCLK_APBCMASK |= PK_UART_APBMASK;
    /* 2) GCLK-Peripheriekanal des SERCOM-Core an Generator 0 hängen und einschalten. */
    GCLK_REGS->GCLK_PCHCTRL[PK_UART_GCLKID] = GCLK_PCHCTRL_GEN_GCLK0 | GCLK_PCHCTRL_CHEN_Msk;
    while ((GCLK_REGS->GCLK_PCHCTRL[PK_UART_GCLKID] & GCLK_PCHCTRL_CHEN_Msk) == 0u) {
    }

    /* 3) Pins auf die SERCOM-Funktion legen. */
    pic32c_pinmux(PICKY_UART_TX_GROUP, PICKY_UART_TX_PIN, PICKY_UART_TX_FUNC);
    pic32c_pinmux(PICKY_UART_RX_GROUP, PICKY_UART_RX_PIN, PICKY_UART_RX_FUNC);

    /* 4) Software-Reset, auf Abschluss warten. */
    PK_UART_REGS->USART_INT.SERCOM_CTRLA = SERCOM_USART_INT_CTRLA_SWRST_Msk;
    while ((PK_UART_REGS->USART_INT.SERCOM_SYNCBUSY & SERCOM_USART_INT_SYNCBUSY_SWRST_Msk) != 0u) {
    }

    /* 5) CTRLA: internes Taktmodell, LSB zuerst (DORD=1), Pad-Auswahl, 16x arithmetisch. */
    PK_UART_REGS->USART_INT.SERCOM_CTRLA =
        SERCOM_USART_INT_CTRLA_MODE_USART_INT_CLK |
        SERCOM_USART_INT_CTRLA_DORD_Msk |
        SERCOM_USART_INT_CTRLA_RXPO(PICKY_UART_RXPO) |
        SERCOM_USART_INT_CTRLA_TXPO(PICKY_UART_TXPO) |
        SERCOM_USART_INT_CTRLA_SAMPR(0); /* 16x arithmetisch */

    /* 6) Baudrate (16x arithmetisch): BAUD = 65536 * (1 - 16*baud/fref). */
    ratio = ((uint64_t)65536u * 16u * baud) / (uint64_t)F_CPU;
    if (ratio > 65535u) {
        ratio = 65535u;
    }
    baudval = (uint16_t)(65536u - ratio);
    PK_UART_REGS->USART_INT.SERCOM_BAUD = baudval;

    /* 7) CTRLB: 8 Datenbits (CHSIZE=0), Sender und Empfänger an; CTRLB ist sync. */
    PK_UART_REGS->USART_INT.SERCOM_CTRLB =
        SERCOM_USART_INT_CTRLB_CHSIZE(0) |
        SERCOM_USART_INT_CTRLB_RXEN_Msk |
        SERCOM_USART_INT_CTRLB_TXEN_Msk;
    while ((PK_UART_REGS->USART_INT.SERCOM_SYNCBUSY & SERCOM_USART_INT_SYNCBUSY_CTRLB_Msk) != 0u) {
    }

    /* 8) SERCOM einschalten. */
    PK_UART_REGS->USART_INT.SERCOM_CTRLA |= SERCOM_USART_INT_CTRLA_ENABLE_Msk;
    while ((PK_UART_REGS->USART_INT.SERCOM_SYNCBUSY & SERCOM_USART_INT_SYNCBUSY_ENABLE_Msk) != 0u) {
    }
}

void hal_uart_write(uint8_t c)
{
    while ((PK_UART_REGS->USART_INT.SERCOM_INTFLAG & SERCOM_USART_INT_INTFLAG_DRE_Msk) == 0u) {
    }
    PK_UART_REGS->USART_INT.SERCOM_DATA = (uint16_t)c;
    while ((PK_UART_REGS->USART_INT.SERCOM_INTFLAG & SERCOM_USART_INT_INTFLAG_TXC_Msk) == 0u) {
    }
}

uint8_t hal_uart_available(void)
{
    return (uint8_t)((PK_UART_REGS->USART_INT.SERCOM_INTFLAG & SERCOM_USART_INT_INTFLAG_RXC_Msk) ? 1u : 0u);
}

uint8_t hal_uart_read(void)
{
    while ((PK_UART_REGS->USART_INT.SERCOM_INTFLAG & SERCOM_USART_INT_INTFLAG_RXC_Msk) == 0u) {
    }
    return (uint8_t)PK_UART_REGS->USART_INT.SERCOM_DATA;
}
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
