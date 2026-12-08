#!/usr/bin/env bash
# Reproduzierbarer XC16-Build des dsPIC-Beispiels (dsPIC33FJ128MC802).
# Entspricht dem, was die Picky-Extension als Task ausführt (xc16Plan).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"

XC16_BIN="${XC16_BIN:-/opt/microchip/xc16/v2.10/bin}"
GCC="$XC16_BIN/xc16-gcc"
BIN2HEX="$XC16_BIN/xc16-bin2hex"

MCPU=33FJ128MC802
FCPU=7370000
BUILD="$HERE/build"
mkdir -p "$BUILD"

# Device-Linkerskript: in dieser (ohne Root entpackten) XC16-Installation wird die
# Device-.gld nicht automatisch angezogen, daher explizit suchen und mitgeben.
XC16_ROOT="$(cd "$XC16_BIN/.." && pwd)"
GLD="$(ls "$XC16_ROOT"/support/*/gld/p${MCPU}.gld 2>/dev/null | head -1)"
[ -n "$GLD" ] || { echo "Linkerskript p${MCPU}.gld nicht gefunden" >&2; exit 1; }

SOURCES=(
  "$HERE/main.c"
  "$HERE/generated/mcc_config.c"
  "$ROOT/hal/src/hal_core.c"
)
INCLUDES=(
  "-I$ROOT/hal/include"
  "-I$ROOT/hal/src"
  "-I$HERE/generated"
)

"$GCC" -mcpu="$MCPU" -DF_CPU=${FCPU}UL -DPICKY_FAMILY_DSPIC -O1 -g \
  "${INCLUDES[@]}" "${SOURCES[@]}" -T "$GLD" -o "$BUILD/blink-dspic.elf"

"$BIN2HEX" "$BUILD/blink-dspic.elf" -omf=elf

echo "OK: $BUILD/blink-dspic.hex"
ls -l "$BUILD"/blink-dspic.*
