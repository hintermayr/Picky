/*
 * mcc_config — von Picky generiert (Hardware-Konfigurator).
 * Config-Bits + SYSTEM_Initialize() für PIC32MX795F512L (XC32).
 */
#include <xc.h>
#include "mcc_config.h"

/* ---- Konfigurationsbits (Fuses) ---- */
#pragma config FNOSC = FRC        /* Taktquelle: interner Fast-RC-Oszillator (8 MHz) */
#pragma config FPBDIV = DIV_1     /* Peripheriebus-Takt = SYSCLK */
#pragma config POSCMOD = OFF      /* Primär-Oszillator aus */
#pragma config FSOSCEN = OFF      /* Sekundär-Oszillator aus */
#pragma config OSCIOFNC = OFF     /* CLKO-Ausgang aus */
#pragma config FCKSM = CSDCMD     /* Clock-Switching/Monitor aus */
#pragma config FWDTEN = OFF       /* Watchdog aus */
#pragma config FPLLIDIV = DIV_2   /* (PLL ungenutzt, Standardwerte) */
#pragma config FPLLMUL = MUL_20
#pragma config FPLLODIV = DIV_2
#pragma config ICESEL = ICS_PGx2  /* ICD/PGC2/PGD2 */
#pragma config DEBUG = OFF

void SYSTEM_Initialize(void)
{
    /* FRC 8 MHz steht nach Reset bereit; RD0 ist digitaler I/O. Nichts weiter nötig. */
}
