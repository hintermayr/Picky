/*
 * Picky-Beispiel: Blink auf PIC32MX795F512L (XC32).
 * LED an RD0. Nutzt die portable Picky-HAL (GPIO-Makros + Core-Timer-Delay).
 */
#include "hal.h"
#include "mcc_config.h"

/* Port-Buchstaben direkt übergeben (Token-Paste in den GPIO-Makros). */
#define LED_BIT 0

int main(void)
{
    SYSTEM_Initialize();

    HAL_PIN_OUTPUT(D, LED_BIT);

    for (;;) {
        HAL_PIN_TOGGLE(D, LED_BIT);
        hal_delay_ms(250);
    }
    return 0;
}
