# Outils de fabrication

Le jeu n'en a pas besoin pour tourner : ils servent à refaire ses fichiers.
Il faut Node, `npm install playwright` puis `npx playwright install chromium`, et pour la lumière gcc et Python (numpy, scipy).

- `lumiere/cuire.sh` : recalcule la lumière douce du décor (`assets/lumiere.bin.gz`).
  À relancer après tout changement du décor fixe (`js/monde/appartement.js`, `ville.js`, `hangars.js`).
  Sinon la console affiche « Lumière à recalculer » et l'endroit garde un éclairage simple.
  Seuls les morceaux qui ont changé sont recalculés ; `cuire.sh tout` refait l'ensemble.
- `vignettes/vignettes.mjs` : images des produits de la boutique, après un changement de modèle 3D ou de prix de pack.
- `textures/fabriquer.py` : textures du décor (parquet, briques, béton…).
- `three/construire.sh` : la version allégée de Three.js, si le jeu a besoin d'une fonction de plus.
