import { Group } from '../../../lib/three.js';
import { anneauRGB, atelier, finir, plaque } from '../atelier.js';
import { rotor } from '../ventilateurs.js';
import { aPlat, circuitImprime, croix, DEMI, equerre, prises, radiateur, SOUS_DOS } from './chassis.js';

/** Ce que coûte une hélice, selon la version de la carte. */
const FINESSES = [{}, { finesse: 3, segments: 12 }, { finesse: 2, segments: 8, anneau: false, balayage: 0.8 }];

/**
 * L'établi d'une carte de joueur : ce que tous les fabricants partagent. Chacun y pose ensuite sa propre coque.
 * fiche : l, e, p (longueur, épaisseur, largeur), broches (voir chassis.js), et les couleurs qui servent aussi à la version lointaine.
 * leger : 0 pour la carte entière, 1 sur une palette toute proche ou un présentoir, 2 sur les palettes voisines.
 */
export class Carte {
  constructor(nom, fiche, leger = 0, exposee = false) {
    Object.assign(this, fiche, { nom, leger, exposee });
    this.c = atelier();
    this.h = fiche.e / 2;
    this.yPcb = this.h - SOUS_DOS;
    /** Seule la carte entière se voit de tous les côtés. */
    this.entiere = leger === 0;
    /** Points d'un grand cercle. */
    this.n = [44, 26, 14][leger];
    this.helices = [];
  }

  /** Repère collé à la face des ventilateurs, ou à la hauteur y : x à droite, y vers la tranche, z vers celui qui regarde. */
  dessous(modeler, y = -this.h) {
    this.c.dansRepere({ y, rx: DEMI }, modeler);
  }

  /** Le même pour le dos, vu d'en haut une fois la carte montée : y s'éloigne du joueur. */
  dessus(modeler, y = this.h) {
    this.c.dansRepere({ y, rx: -DEMI }, modeler);
  }

  /** Circuit, radiateur, équerre et prises. Ce qu'on ne voit jamais sur une palette n'est pas modelé. */
  socle({ circuit = {}, ailettes = {}, tole = {}, prise } = {}) {
    const { c, l, e, p, h, yPcb, leger } = this;
    if (circuit && this.entiere) circuitImprime(c, l, p, yPcb, circuit);
    if (ailettes) {
      const { bas = -h + 0.0085, haut = yPcb - 0.0125, ...reste } = ailettes;
      const [x0, x1] = [reste.x0 ?? -l / 2 + 0.012, reste.x1 ?? l / 2 - 0.012];
      if (leger === 2) c.grain('metal', (x0 + x1) / 2, (bas + haut) / 2, 0, x1 - x0, haut - bas - 0.004, p - 0.014, reste.teinte ?? '#59616a');
      else radiateur(c, l, p, bas, haut, { leger: leger > 0, ...reste });
    }
    if (this.entiere || this.exposee) equerre(c, l, e, p, { rangs: e > 0.05 ? 3 : e > 0.025 ? 2 : 0, ...tole });
    if (leger < 2) prises(c, this, prise);
  }

  /** Une plaque du côté des ventilateurs. y : son dessus, compté depuis la face. */
  facade(points, y, epais, teinte, { matiere = 'grain', biseau = 0.0008, trous = [], ...o } = {}) {
    return aPlat(this.c, matiere, plaque(points, epais, { biseau, trous, segments: [26, 14, 9][this.leger] }), -this.h + y, teinte, o);
  }

  /** Plaque arrière. jours : fentes, dans le repère de la carte. Sur une palette, on ne la voit pas : un simple bloc. */
  dos(points, teinte, { matiere = 'brosse', jours = [], epais = 0.0019 } = {}) {
    if (this.entiere) aPlat(this.c, matiere, plaque(points, epais, { biseau: 0.0005, trous: jours }), this.h, teinte);
    else this.c.bloc('grain', 0, this.yPcb, 0, this.l - 0.006, 0.003, this.p - 0.006, teinte, 0.0006);
  }

  maintien(x, teinte, z = 0, y = this.h) {
    if (this.entiere) croix(this.c, x, y, z, teinte);
  }

  /** Conduit rond autour d'une hélice, et son jonc : une couleur, ou « rgb ». */
  puits(x, z, r, { teinte = '#15171a', jonc = null, matiere = 'metal' } = {}) {
    const { c, h, n } = this;
    c.rond('grain', x, -h + 0.0026, z, 'y', [[r + 0.0004, 0.0105], [r + 0.0004, 0.0012], [r + 0.0012, 0]], teinte, n);
    if (jonc === 'rgb') c.forme('lumineux', anneauRGB(r + 0.0014, 0.0011, 1, [42, 24, 14][this.leger]), x, -h + 0.0012, z, { rx: DEMI, rz: x * 9, couleurs: true });
    else if (jonc) c.rond(matiere, x, -h + 0.0016, z, '-y', [[r + 0.0028, 0], [r + 0.0024, 0.001], [r + 0.0006, 0.001], [r + 0.0002, 0]], jonc, n + 4);
  }

  /** Un ventilateur complet : conduit, hélice, pastille. enfonce : profondeur de l'hélice sous la face. */
  ventilo(x, z, r, { jonc = null, matiere, puits, moyeu = 'moyeu-sombre', teinte = this.pale, pales = 9, vitesse = 11, enfonce = 0.0088, ...forme } = {}) {
    this.puits(x, z, r, { teinte: puits, jonc, matiere });
    if (moyeu) this.c.imprimer(moyeu, { h: r * 0.52 }, x, -this.h + enfonce - r * 0.168 - 0.0003, z, { rx: DEMI });
    this.tourner(rotor(r * 0.99, { nombre: pales, corde: 0.8, hauteur: 0.2, moyeu: 0.29, teinte, balayage: 0.72, anneau: true, ...forme, ...FINESSES[this.leger] }), x, -this.h + enfonce, z, vitesse);
  }

  /** Une pièce qui tourne, sa face vers le bas ou dans l'orientation donnée. */
  tourner(piece, x, y, z, vitesse = 11, { rx = DEMI, ry = 0, rz = 0 } = {}) {
    piece.userData.vitesse = vitesse;
    const pivot = new Group();
    pivot.position.set(x, y, z);
    pivot.rotation.set(rx, ry, rz);
    pivot.add(piece);
    this.helices.push(pivot);
  }

  /** Le nom sur la tranche, lisible une fois la carte montée. (x, y) : son milieu, z : de combien il dépasse. */
  nommer(x, y, { h = 0.0092, z = 0.0003, teinte = '#ffffff', neon = false } = {}) {
    this.c.decalquer(`logo-${this.nom}`, { h }, x, y, this.p / 2 + z, { neon, teinte });
  }

  finir() {
    const groupe = finir(this.c);
    if (this.helices.length) groupe.add(...this.helices);
    return groupe;
  }
}
