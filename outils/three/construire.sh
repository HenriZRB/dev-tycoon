#!/bin/bash
# Refait js/lib/three.js avec les seules parties utilisées par le jeu (listées dans entree.js).
set -e
cd "$(dirname "$0")"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp entree.js "$TMP/"
(cd "$TMP" && npm init -y >/dev/null && npm install --silent three@0.188 esbuild@0.28 && npx esbuild entree.js --bundle --minify --format=esm --target=safari16 --legal-comments=eof --outfile=three.js)
cp "$TMP/three.js" ../../js/lib/three.js
