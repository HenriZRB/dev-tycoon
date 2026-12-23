#!/bin/bash
# Recalcule la lumière du décor : ./cuire.sh [qualité] [tout]
# À relancer dès que le décor fixe change (appartement, ville, hangars).
# Seuls les morceaux dont la forme a changé sont recalculés ; « tout » reprend l'ensemble (environ 10 minutes).
# Qualité 1 : rendu final. Qualité 0.1 : aperçu rapide, à ne pas garder.
set -e
ICI="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
gcc -O3 -march=native -ffast-math -o "$TMP/cuire" "$ICI/cuire.c" -lm -lpthread
node "$ICI/exporter.mjs" "$TMP"
python3 "$ICI/reserve.py" "$TMP" "$2"
"$TMP/cuire" "$TMP/scene.bin" "$TMP/lumiere.f32" "${1:-1}" "$TMP/choix" 2>&1 | tail -1
python3 "$ICI/emballer.py" "$TMP" "$ICI/../../assets/lumiere.bin.gz" "${1:-1}" | tail -1
