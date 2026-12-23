# IA Factory

Jeu 3D à la première personne : tu commandes des composants sur ton laptop, tu les montes dans ton appartement,
et ton IA gagne de l'argent.

Jouer : https://henrizrb.github.io/dev-tycoon/

## Commandes

| | Clavier et souris | Téléphone |
| --- | --- | --- |
| Marcher | ZQSD ou flèches (Maj pour courir) | pouce gauche |
| Regarder | souris | pouce droit |
| Agir | E ou clic | gros bouton, ou toucher l'écran |
| Poser, éteindre | G | bouton « Poser » |
| Sauter | Espace | bouton flèche |

## Lancer le jeu chez soi

Aucune installation : c'est un site statique. Dans ce dossier :

    python3 -m http.server 8000

puis ouvrir http://localhost:8000

## Tests

    node --test tests/logique.test.mjs

## Organisation

- `js/config.js` : tous les prix, puissances et durées du jeu
- `js/logique/` : règles du jeu, sans affichage
- `js/monde/` : décor, objets et rendu 3D
- `js/jeu/` : joueur, commandes et actions
- `js/ui/` : laptop et affichage à l'écran

Bibliothèque : [Three.js](https://threejs.org) (licence MIT), copiée dans `js/lib/`.
Police : Rubik (Google Fonts, licence OFL).
