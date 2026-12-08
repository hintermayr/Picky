#!/usr/bin/env bash
# Baut das Blink-Testprojekt mit SDCC (getrennt kompilieren + linken, wie SDCC-PIC es
# verlangt) — dieselbe Logik, die die Picky-Extension erzeugt.
#
# Erwartet die (ohne Root entpackte) Toolchain unter ~/opt. Bei systemweit via
# "apt install" installiertem gputils/gpsim die beiden GPUTILS_*-Zeilen weglassen.
set -euo pipefail
cd "$(dirname "$0")"

SDCC="${SDCC:-$HOME/opt/sdcc-upstream/bin/sdcc}"
GPUTILS_BIN="${GPUTILS_BIN:-$HOME/opt/picky-tc/usr/bin}"
export GPUTILS_HEADER_PATH="${GPUTILS_HEADER_PATH:-$HOME/opt/picky-tc/usr/share/gputils/header}"
export GPUTILS_LKR_PATH="${GPUTILS_LKR_PATH:-$HOME/opt/picky-tc/usr/share/gputils/lkr}"
export PATH="$GPUTILS_BIN:$PATH"

FLAGS="-mpic14 -p16f877a --use-non-free -DF_CPU=4000000UL -DPICKY_FAMILY_PIC14 -I../../hal/include -Igenerated"
BUILD=build
rm -rf "$BUILD" && mkdir -p "$BUILD"

OBJS=()
for src in ../../hal/src/hal_core.c generated/mcc_config.c main.c; do
  base=$(basename "$src" .c)
  echo "CC   $src"
  "$SDCC" -c $FLAGS "$src" -o "$BUILD/$base.o"
  OBJS+=("$BUILD/$base.o")
done

echo "LINK $BUILD/blink.hex"
"$SDCC" -mpic14 -p16f877a --use-non-free "${OBJS[@]}" -o "$BUILD/blink.hex"

echo
echo "Fertig. Artefakte:"
ls -1 "$BUILD"/blink.*
