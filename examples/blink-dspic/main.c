/*
 * Picky-Beispiel: Blink auf dsPIC33FJ128MC802 (XC16).
 * LED an RB0. Nutzt die portable Picky-HAL (GPIO-Makros + Delay).
 */
#include "hal.h"
#include "mcc_config.h"

/* Die GPIO-Makros bilden den Port-Buchstaben per Token-Paste auf TRISx/LATx ab,
 * deshalb den Buchstaben direkt übergeben (B, nicht über ein weiteres Makro). */
#define LED_BIT 0

int main(void)
{
    SYSTEM_Initialize();

    HAL_PIN_OUTPUT(B, LED_BIT);

    for (;;) {
        HAL_PIN_TOGGLE(B, LED_BIT);
        hal_delay_ms(250);
    }
    return 0;
}
