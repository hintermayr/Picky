#!/usr/bin/env bash
# Reproduzierbarer XC32-Build des PIC32-Beispiels (PIC32MX795F512L).
# Entspricht dem, was die Picky-Extension als Task ausführt (xc32Plan).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"

XC32_BIN="${XC32_BIN:-/opt/microchip/xc32/v5.00/bin}"
GCC="$XC32_BIN/xc32-gcc"
BIN2HEX="$XC32_BIN/xc32-bin2hex"

PROC=32MX795F512L
FCPU=8000000
BUILD="$HERE/build"
mkdir -p "$BUILD"

# Device Family Pack (ab XC32 v5 Pflicht): jüngste installierte PIC32MX_DFP-Version.
DFP_BASE="${DFP_BASE:-$HOME/.mchp_packs/Microchip/PIC32MX_DFP}"
DFP_VER="$(ls "$DFP_BASE" 2>/dev/null | sort -V | tail -1)"
DFP="$DFP_BASE/$DFP_VER"
[ -d "$DFP" ] || { echo "PIC32MX_DFP nicht gefunden unter $DFP_BASE" >&2; exit 1; }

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

"$GCC" -mprocessor="$PROC" -mdfp="$DFP" \
  -DF_CPU=${FCPU}UL -DPICKY_FAMILY_PIC32 -O1 -g \
  "${INCLUDES[@]}" "${SOURCES[@]}" -o "$BUILD/blink-pic32.elf"

"$BIN2HEX" "$BUILD/blink-pic32.elf"

echo "OK: $BUILD/blink-pic32.hex"
ls -l "$BUILD"/blink-pic32.*
