/*
 * Picky HAL — portable Hardware-Abstraktion für die ganze PIC-Linie:
 * PIC10/12/16/18, PIC24/dsPIC, PIC32 (MIPS) und PIC32C (ARM Cortex-M).
 *
 * Die Familie wird über ein Compiler-Define gewählt, das Picky beim Build setzt:
 *   PICKY_FAMILY_PIC14  (PIC10/12/16)
 *   PICKY_FAMILY_PIC18  (PIC18)
 *   PICKY_FAMILY_PIC24  (PIC24)
 *   PICKY_FAMILY_DSPIC  (dsPIC30/33)
 *   PICKY_FAMILY_PIC32  (PIC32, MIPS)
 *   PICKY_FAMILY_PIC32C (PIC32C/CK/CM/CX/CZ, ARM Cortex-M)
 *
 * Status der Treiber: GPIO-Makros und Delay sind für alle Familien implementiert
 * (auf PIC32C über das SAM-artige PORT-Modell bzw. SysTick). Auf PIC32C sind
 * zusätzlich UART/SPI/I2C echte SERCOM-Treiber, ADC der echte ADC0, Timer/PWM
 * über TC (Instanz/Pins über die Makros PICKY_UART_, PICKY_SPI_, PICKY_I2C_ und
 * PICKY_PWM_ einstellbar, siehe die jeweiligen hal_*.c). Auf 8-/16-/MIPS GPIO/Delay/
 * UART/ADC umgesetzt; Timer/PWM/SPI/I2C dort funktionale Startpunkte, die gegen
 * das Datenblatt des Zielchips zu prüfen sind (Register/Peripherie-Instanzen
 * unterscheiden sich zwischen Chips).
 */
#ifndef PICKY_HAL_H
#define PICKY_HAL_H

#include <stdint.h>

/* Vom Picky-Konfigurator erzeugte Board-Konfiguration (Peripherie-Instanzen und
 * Pins, F_CPU …). Wird automatisch eingezogen, wenn vorhanden, und noch vor allen
 * Defaults, damit die dort gesetzten PICKY_*-Werte Vorrang haben. */
#if defined(__has_include)
#if __has_include("picky_board.h")
#include "picky_board.h"
#endif
#endif

#ifndef F_CPU
#define F_CPU 4000000UL
#endif

/* ---- Familien-Gruppierung ---- *
 * PICKY_32BIT gilt für beide 32-Bit-Welten: PIC32 (MIPS) und PIC32C (ARM
 * Cortex-M). PICKY_ARM unterscheidet die ARM-Variante, deren Register- und
 * Interrupt-Modell (SAM-artige PORT-Gruppen, CMSIS) sich grundlegend von den
 * MIPS-PIC32 unterscheidet. Module prüfen darum PICKY_ARM vor dem MIPS-Zweig.
 */
#if defined(PICKY_FAMILY_PIC32) || defined(PICKY_FAMILY_PIC32C)
#define PICKY_32BIT 1
#if defined(PICKY_FAMILY_PIC32C)
#define PICKY_ARM 1
#endif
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

/* ---- GPIO ---- */
#if defined(PICKY_ARM)
/*
 * PIC32C (ARM Cortex-M) nutzt das SAM-artige PORT-Modell: eine Registergruppe
 * je Port (GROUP[0]=PORTA, GROUP[1]=PORTB, …) mit set/clear/toggle-Registern.
 * Der Port-Buchstabe p wählt die Gruppe über HAL_GRP_<p>.
 */
#define HAL_GRP_A 0
#define HAL_GRP_B 1
#define HAL_GRP_C 2
#define HAL_GRP_D 3
#define HAL_GRP(p) (PORT_REGS->GROUP[HAL_GRP_##p])

#define HAL_PIN_OUTPUT(p, b) (HAL_GRP(p).PORT_DIRSET = (1u << (b)))
#define HAL_PIN_INPUT(p, b) (HAL_GRP(p).PORT_DIRCLR = (1u << (b)))
/* Eingangspuffer (INEN) für Lesen/Analog freigeben: PINCFG-Bit1. */
#define HAL_PIN_ANALOG(p, b) (HAL_GRP(p).PORT_PINCFG[(b)] |= 0x02u)
/* Pull aktivieren (PINCFG PULLEN, Bit2); Richtung Eingang vorausgesetzt. */
#define HAL_PIN_PULLUP(p, b) (HAL_GRP(p).PORT_PINCFG[(b)] |= 0x04u)
#define HAL_PIN_WRITE(p, b, v) ((v) ? (HAL_GRP(p).PORT_OUTSET = (1u << (b))) : (HAL_GRP(p).PORT_OUTCLR = (1u << (b))))
#define HAL_PIN_READ(p, b) ((HAL_GRP(p).PORT_IN >> (b)) & 1u)
#define HAL_PIN_TOGGLE(p, b) (HAL_GRP(p).PORT_OUTTGL = (1u << (b)))
#else
/*
 * Klassische PICs. Mid-Range-PICs (PIC14) haben kein LAT-Register: Ausgaben
 * gehen auf PORTx. Alle anderen nutzen LATx für sauberes Read-Modify-Write.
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
#endif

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
