# IA Factory

Jeu 3D à la première personne. Tu commences dans un petit appartement avec un laptop : tu commandes des composants,
tu montes tes PC, et ton IA gagne de l'argent toute seule. Ensuite viennent les contrats, les hangars en ville,
puis les tours de data center.

Jouer : https://henrizrb.github.io/dev-tycoon/

## Commandes

| | Clavier et souris | Téléphone |
| --- | --- | --- |
| Marcher | ZQSD ou flèches (Maj pour courir) | pouce gauche |
| Regarder | souris | pouce droit |
| Agir | E ou clic | gros bouton, ou toucher l'écran |
| Poser, éteindre | G | bouton « Poser » |
| Sauter | Espace | bouton flèche |
| Menu | M | bouton en haut à droite |

## Lancer le jeu chez soi

Aucune installation : c'est un site statique. Dans ce dossier :

    python3 -m http.server 8000

puis ouvrir http://localhost:8000

## Tests

Règles du jeu et rythme d'une partie complète :

    node --test tests/logique.test.mjs tests/rythme.test.mjs

Le vrai jeu dans un navigateur (demande Playwright, voir le début du fichier) :

    node --test tests/navigateur.test.mjs

## Organisation

- `js/config.js` : tous les prix, puissances et durées du jeu
- `js/logique/` : règles du jeu, sans affichage
- `js/monde/` : décor, objets et rendu 3D
- `js/jeu/` : joueur, commandes et actions
- `js/ui/` : laptop et affichage à l'écran
- `assets/` : textures, images de la boutique et lumière calculée d'avance
- `outils/` : ce qui sert à refaire ces fichiers (voir `outils/LISEZMOI.md`)

Bibliothèque : [Three.js](https://threejs.org) (licence MIT), copiée dans `js/lib/`.
Police : Rubik (Google Fonts, licence OFL).
