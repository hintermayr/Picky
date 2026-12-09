/*
 * Interne Helfer für die Picky-HAL-Module.
 *
 * WICHTIG zur Portabilität: Die SDCC-pic14-Header definieren Bit-Namen (z. B. TXEN,
 * GIE, SPEN) als Makros der Form `#define TXEN TXSTAbits.TXEN`. Schreibt man dann
 * `TXSTAbits.TXEN`, expandiert der Präprozessor den Member fälschlich. Außerdem sind
 * SFRs als extern-Variablen deklariert (kein #define), weshalb `#if defined(SFR)`
 * NICHT funktioniert. Deshalb greifen die Module konsequent auf ganze Register mit
 * numerischen Masken zu — das ist zugleich zwischen SDCC und XC portabel.
 */
#ifndef PICKY_HAL_PRIVATE_H
#define PICKY_HAL_PRIVATE_H

#include "hal.h"

#if defined(__SDCC)
#define PICKY_CC_SDCC 1
#elif defined(PICKY_32BIT)
#define PICKY_CC_XC32 1
#elif defined(PICKY_16BIT)
#define PICKY_CC_XC16 1
#else
#define PICKY_CC_XC8 1
#endif

#if defined(PICKY_16BIT)
#ifndef FCY
#define FCY (F_CPU / 2UL)
#endif
#endif

#if defined(PICKY_ARM)
/* Gemeinsamer Helfer (in hal_core definiert, immer mitkompiliert): einen Pin auf
 * seine Peripheriefunktion legen — PMUXEN setzen und das PMUX-Nibble schreiben.
 * group 0=PORTA,1=PORTB,…; func A=0..H=7. Genutzt von UART/SPI/I2C auf PIC32C. */
void pic32c_pinmux(uint8_t group, uint8_t pin, uint8_t func);
#endif

#if defined(PICKY_32BIT)
/* Peripheriebus-Takt der PIC32: PBCLK = SYSCLK / FPBDIV. Die HAL nimmt FPBDIV=1
 * an (PBCLK = F_CPU). Bei abweichendem Teiler PICKY_PBCLK vor <hal.h> definieren. */
#ifndef PICKY_PBCLK
#define PICKY_PBCLK F_CPU
#endif
#endif

#if defined(PICKY_CC_XC8)
#ifndef _XTAL_FREQ
#define _XTAL_FREQ F_CPU
#endif
#endif

/* Bit-Masken (Positionen sind über die klassischen 8-Bit-PIC-Peripherien stabil). */
/* INTCON */
#define M_GIE 0x80
#define M_PEIE 0x40
#define M_T0IF 0x04
/* TXSTA */
#define M_TXEN 0x20
#define M_SYNC 0x10
#define M_BRGH 0x04
#define M_TRMT 0x02
/* RCSTA */
#define M_SPEN 0x80
#define M_CREN 0x10
/* PIR1 */
#define M_RCIF 0x20
#define M_TMR1IF 0x01
/* ADCON0 */
#define M_ADON 0x01
#define M_GODONE 0x04
#define M_CHS 0x38
#define S_CHS 3
/* SSPSTAT */
#define M_BF 0x01
/* SSPCON2 */
#define M_SEN 0x01
#define M_RCEN 0x08
#define M_PEN 0x04
#define M_ACKEN 0x10
#define M_ACKDT 0x20
#define M_ACKSTAT 0x40

#endif /* PICKY_HAL_PRIVATE_H */
