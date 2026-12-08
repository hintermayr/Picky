/*
 * mcc_config — von Picky generiert (Hardware-Konfigurator).
 * Config-Bits + SYSTEM_Initialize() für dsPIC33FJ128MC802 (XC16).
 */
#include <xc.h>
#include "mcc_config.h"

/* ---- Konfigurationsbits (Fuses) ---- */
#pragma config FNOSC = FRC        /* Start mit internem Fast-RC-Oszillator */
#pragma config IESO = OFF         /* Kein Two-Speed-Start */
#pragma config POSCMD = NONE      /* Primär-Oszillator aus (keine externe Quelle) */
#pragma config OSCIOFNC = ON      /* OSC2/CLKO als digitaler I/O */
#pragma config FCKSM = CSDCMD     /* Clock-Switching/Monitor aus */
#pragma config FWDTEN = OFF       /* Watchdog aus */
#pragma config FPWRT = PWR128     /* Power-up-Timer 128 ms */
#pragma config JTAGEN = OFF       /* JTAG aus (Pins als I/O) */
#pragma config ICS = PGD1         /* ICD-Kommunikation über PGEC1/PGED1 */
/* Hinweis: FGS-Bits (GSS/GWRP, Code-/Schreibschutz) sind im Auslieferungszustand
 * ohnehin aus; auf dsPIC33FJ128MC802 kollidiert ihr Config-Segment mit dem GLD,
 * daher hier bewusst weggelassen (Default = kein Schutz). */

void SYSTEM_Initialize(void)
{
    /* FRC liefert ~7.37 MHz ohne PLL; keine Taktumschaltung nötig.
     * Analog-Pins auf digital stellen, damit RB0 als Digital-Ausgang arbeitet. */
    AD1PCFGL = 0xFFFF; /* alle AN-Pins digital */
}
