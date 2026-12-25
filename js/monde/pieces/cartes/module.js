import { Group } from '../../../lib/three.js';
import { atelier, coupe, CUIVRE, finir, NOIR, OR, plaque } from '../atelier.js';

/**
 * Modules de data center : ils se dressent sur une palette, à la place d'une carte. Origine au milieu du dessous, face vers +z.
 * En main, on tient le même objet, debout lui aussi.
 */

/** Où arrivent les câbles : la barre de courant de la palette, vue depuis une carte. */
export const BARRE = { y: 0.232, z: -0.112 };

/** Câbles gainés, du haut de la carte jusqu'à la barre de courant. */
export function alimenter(c, haut, z, teintes, leger = false) {
  (leger ? [-0.015, 0.015] : [-0.021, -0.009, 0.009, 0.021]).forEach((x, i) => {
    const y = Math.max(haut + 0.016, BARRE.y + 0.012);
    c.cable('tresse', [[x, haut - 0.012, z], [x, haut + 0.004, z], [x, y, z - 0.022], [x * 0.9, y + 0.003, (z + BARRE.z) / 2], [x * 0.8, BARRE.y + 0.008, BARRE.z + 0.006], [x * 0.8, BARRE.y - 0.004, BARRE.z]], leger ? 0.0056 : 0.0036, teintes[i % 2], { segments: leger ? 7 : 11, cotes: 5, trame: 0.004 });
  });
  c.bloc('plastique', 0, haut - 0.016, z, 0.056, 0.016, 0.011, '#111316', 0.0008);
  // Peigne qui tient les fils ensemble
  c.bloc('plastique', 0, Math.max(haut + 0.016, BARRE.y + 0.012) - 0.0015, (z + BARRE.z) / 2 + 0.004, 0.054, 0.0085, 0.0034, '#1b1e22', 0.0006);
}

/** Largeur d'un module : huit tiennent côte à côte sur une palette. */
export const LARGE = 0.112;

/**
 * L'établi d'un module. fiche : h et p (hauteur, profondeur), coque, bord, sombre, texte, lueur, et sa façon de se modeler.
 * leger : pour les tours voisines, la même chose en moins de points. nu : hors d'une palette, rien n'est branché.
 */
export class Module {
  constructor(nom, fiche, { leger = false, nu = false } = {}) {
    Object.assign(this, fiche, { nom, leger, nu, c: atelier(), l: LARGE, zf: fiche.p / 2 });
    /** Un nombre de points ou d'objets : celui de près, ou celui des tours voisines. */
    this.n = (pres, voisin) => (leger ? voisin : pres);
    this.mobiles = [];
  }

  /** Support, contacts dorés, plaque froide, un levier de chaque côté. Le reste se pose à 0,0255 de haut. */
  semelle(p = Math.min(this.p, 0.064)) {
    const { c, l, bord, sombre } = this;
    c.bloc('plastique', 0, 0, 0, l - 0.008, 0.013, p - 0.004, NOIR, 0.001);
    for (const z of [-1, 1]) c.grain('metal', 0, 0.0032, z * (p / 2 - 0.0018), l - 0.03, 0.0022, 0.0008, OR);
    c.bloc('brosse', 0, 0.0125, 0, l, 0.0085, p, sombre, 0.0008);
    c.grain('metal', 0, 0.0226, 0, l - 0.003, 0.003, p - 0.002, CUIVRE);
    for (const x of [-1, 1]) {
      c.bloc('grain', x * (l / 2 - 0.004), 0.003, p / 2 - 0.0005, 0.0075, 0.024, 0.0042, bord, 0.0007);
      c.grain('grain', x * (l / 2 - 0.004), 0.0265, p / 2 + 0.0012, 0.0075, 0.0028, 0.0072, bord);
    }
  }

  /** Plaque vissée qui porte le nom et la mémoire. y : son milieu, z : sa face. */
  plaque(y, z, { large = this.l - 0.014, haut = 0.05, teinte = this.coque, h = 0.021 } = {}) {
    const { c, nom, bord, texte } = this;
    c.forme('brosse', plaque(coupe(large, haut, 0.005), 0.0014, { biseau: 0.0005 }), 0, y, z - 0.0014, { teinte });
    c.forme('metal', plaque(coupe(large - 0.004, haut - 0.004, 0.0042), 0.0003, { biseau: 0, trous: [coupe(large - 0.0064, haut - 0.0064, 0.0036).reverse()] }), 0, y, z, { teinte: bord });
    c.decalquer(`logo-${nom}`, this.nomLong ? { l: large - 0.014 } : { h }, 0, y + haut * 0.12, z + 0.0005, { teinte: texte });
    c.decalquer(`detail-${nom}`, { h: 0.0062 }, 0, y - haut * 0.28, z + 0.0005, { teinte: texte });
    for (const x of [-1, 1]) for (const s of [-1, 1]) c.fin(() => c.vis(x * (large / 2 - 0.0062), y + s * (haut / 2 - 0.0062), z + 0.0001, 'z', 0.0022, bord, { segments: 6 }));
  }

  /** Une pièce qui tourne sur son axe z, posée dans l'orientation donnée. */
  tourner(piece, x, y, z, vitesse, { rx = 0, ry = 0, rz = 0 } = {}) {
    piece.userData.vitesse = vitesse;
    const pivot = new Group();
    pivot.position.set(x, y, z);
    pivot.rotation.set(rx, ry, rz);
    pivot.add(piece);
    this.mobiles.push(pivot);
  }

  /** Les câbles repartent du haut du module, par l'arrière. */
  cables(haut, z = -this.zf - 0.0045) {
    if (this.nu) this.c.bloc('plastique', 0, haut - 0.016, z, 0.056, 0.016, 0.011, '#111316', 0.0008);
    else alimenter(this.c, haut, z, ['#17191c', this.bord], this.leger);
  }

  finir() {
    const groupe = finir(this.c);
    if (this.mobiles.length) groupe.add(...this.mobiles);
    return groupe;
  }
}
