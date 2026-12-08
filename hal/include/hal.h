/*
 * Picky HAL — portable Hardware-Abstraktion für PIC10/12/16/18 und PIC24/dsPIC.
 *
 * Die Familie wird über ein Compiler-Define gewählt, das Picky beim Build setzt:
 *   PICKY_FAMILY_PIC14  (PIC10/12/16)
 *   PICKY_FAMILY_PIC18  (PIC18)
 *   PICKY_FAMILY_PIC24  (PIC24)
 *   PICKY_FAMILY_DSPIC  (dsPIC30/33)
 *
 * Status der Treiber: GPIO-Makros, Delay, UART und ADC sind für alle Familien
 * implementiert. Timer/PWM/SPI/I2C sind funktionale Startpunkte und sollten für
 * das konkrete Zielgerät gegen das Datenblatt geprüft werden (Register-Namen und
 * Peripherie-Instanzen unterscheiden sich zwischen Chips).
 */
#ifndef PICKY_HAL_H
#define PICKY_HAL_H

#include <stdint.h>

#ifndef F_CPU
#define F_CPU 4000000UL
#endif

/* ---- Familien-Gruppierung ---- */
#if defined(PICKY_FAMILY_PIC32)
#define PICKY_32BIT 1
#elif defined(PICKY_FAMILY_PIC24) || defined(PICKY_FAMILY_DSPIC)
#define PICKY_16BIT 1
#else
#define PICKY_8BIT 1
#endif

/* ---- Register-Header des Ziel-Compilers ---- */
#if defined(__SDCC)
#if defined(PICKY_FAMILY_PIC18)
#include <pic18fregs.h>
#else
#include <pic14regs.h>
#endif
#else
/* Microchip XC8 / XC16 / XC32 */
#include <xc.h>
#endif

/* ---- GPIO ---- *
 * Klassische Mid-Range-PICs (PIC14) haben kein LAT-Register: Ausgaben gehen auf
 * PORTx. Alle anderen Familien nutzen LATx für sauberes Read-Modify-Write.
 */
#if defined(PICKY_FAMILY_PIC14)
#define HAL_WREG(p) PORT##p
#else
#define HAL_WREG(p) LAT##p
#endif

#define HAL_PIN_OUTPUT(p, b) (TRIS##p &= (unsigned)~(1u << (b)))
#define HAL_PIN_INPUT(p, b) (TRIS##p |= (1u << (b)))
/* Analog: Pin als Eingang; die eigentliche Analog-Mux-Zuordnung übernimmt der ADC. */
#define HAL_PIN_ANALOG(p, b) HAL_PIN_INPUT(p, b)
/* Pull-up ist geräteabhängig (OPTION_REG/WPUx/CNPUx) — hier bewusst No-op. */
#define HAL_PIN_PULLUP(p, b) ((void)0)
#define HAL_PIN_WRITE(p, b, v) ((v) ? (HAL_WREG(p) |= (1u << (b))) : (HAL_WREG(p) &= (unsigned)~(1u << (b))))
#define HAL_PIN_READ(p, b) ((PORT##p >> (b)) & 1u)
#define HAL_PIN_TOGGLE(p, b) (HAL_WREG(p) ^= (1u << (b)))

/* ---- Delay ---- */
void hal_delay_ms(uint16_t ms);
void hal_delay_us(uint16_t us);

/* ---- UART / (E)USART ---- */
void hal_uart_init(uint32_t baud);
void hal_uart_write(uint8_t c);
void hal_uart_puts(const char *s);
uint8_t hal_uart_available(void);
uint8_t hal_uart_read(void); /* blockierend */

/* ---- ADC ---- */
void hal_adc_init(void);
uint16_t hal_adc_read(uint8_t channel);

/* ---- Timer (Polling) ---- */
void hal_timer0_init_ms(uint16_t ms);
uint8_t hal_timer0_expired(void);
void hal_timer1_init_ms(uint16_t ms);
uint8_t hal_timer1_expired(void);

/* ---- PWM ---- */
void hal_pwm_init(uint32_t freq);
void hal_pwm_duty_pct(uint8_t pct);

/* ---- SPI ---- */
typedef enum { HAL_SPI_SLAVE = 0, HAL_SPI_MASTER = 1 } hal_spi_mode_t;
void hal_spi_init(hal_spi_mode_t mode);
uint8_t hal_spi_transfer(uint8_t data);

/* ---- I2C (Master) ---- */
void hal_i2c_init(uint32_t freq);
uint8_t hal_i2c_start(uint8_t addr_rw); /* 7-Bit-Adresse << 1 | R/W */
void hal_i2c_write(uint8_t data);
uint8_t hal_i2c_read(uint8_t ack);
void hal_i2c_stop(void);

/* ---- Interrupts ---- */
void hal_interrupt_global_enable(void);
void hal_interrupt_global_disable(void);

#endif /* PICKY_HAL_H */
