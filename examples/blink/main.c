#include "hal.h"
#include "mcc_config.h"

/*
 * Testprojekt: LED an RB0 blinkt im Sekundentakt.
 * Ziel: PIC16F877A, 4 MHz. Build über build.sh oder die Picky-Extension.
 */
void main(void)
{
    SYSTEM_Initialize();

    for (;;) {
        HAL_PIN_TOGGLE(B, 0);
        hal_delay_ms(500);
    }
}
