import { entre, mixer } from '../../surfaces.js';
import { MODELES } from './modeles.js';

/** Ce qui arrête le joueur autour d'une voiture. On peut sauter sur le capot, puis sur le toit. */

const PORTEE = 12;

/** Hauteur de la carrosserie à x mètres du milieu. */
function hauteur({ haut }, x) {
  let i = 0;
  while (i < haut.length - 2 && haut[i + 1][0] < x) i += 1;
  return mixer(haut[i][1], haut[i + 1][1], entre(x, haut[i][0], haut[i + 1][0]));
}

/** Tranches d'un modèle, x vers l'avant : [de, a, demi-largeur, hauteur]. La caisse, la cabine, et le coffre s'il dépasse. */
function tranches(modele) {
  const m = MODELES[modele];
  const { long: [av, ar], large, serre } = m;
  const { toit } = serre;
  const [pareBrise, lunette] = [(serre.avant + toit.avant) / 2, (serre.arriere + toit.arriere) / 2];
  const coffre = lunette + ar > 0.5;
  const liste = [
    [-ar, av, large, hauteur(m, (pareBrise + av * 2) / 3)],
    [coffre ? lunette : -ar, pareBrise, large - 0.1, Math.max(...toit.haut.map((q) => q[1])) + toit.bombe * 0.6],
  ];
  if (coffre) liste.push([-ar, lunette, large, hauteur(m, (lunette - ar) / 2)]);
  return liste;
}

const TRANCHES = Object.fromEntries(Object.keys(MODELES).map((modele) => [modele, tranches(modele)]));

/** Volumes fixes d'une voiture garée le long d'un axe. */
export function volumes({ modele, x, z, cap, y = -0.12 }) {
  const [s, c] = [Math.sin(cap), Math.cos(cap)];
  return TRANCHES[modele].map(([de, a, large, haut]) => {
    const [milieu, demi] = [(de + a) / 2, (a - de) / 2];
    const [dx, dz] = [Math.abs(s) * demi + Math.abs(c) * large, Math.abs(c) * demi + Math.abs(s) * large];
    return { x0: x + s * milieu - dx, x1: x + s * milieu + dx, y0: y, y1: y + haut, z0: z + c * milieu - dz, z1: z + c * milieu + dz };
  });
}

/** Une tranche de voiture qui roule : sa boîte suit, et « touche » tient compte de l'angle exact. */
class VolumeMobile {
  constructor() {
    Object.assign(this, { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0, active: false, cx: 0, cz: 0, s: 0, c: 1, demi: 0, large: 0 });
  }

  /** v : la voiture. tranche : voir plus haut, ou rien si ce modèle en a moins. */
  suivre({ x, y, z, cap }, tranche) {
    this.active = Boolean(tranche);
    if (!tranche) return;
    const [de, a, large, haut] = tranche;
    const [s, c] = [Math.sin(cap), Math.cos(cap)];
    const [milieu, demi] = [(de + a) / 2, (a - de) / 2];
    const [cx, cz] = [x + s * milieu, z + c * milieu];
    const [dx, dz] = [Math.abs(s) * demi + Math.abs(c) * large, Math.abs(c) * demi + Math.abs(s) * large];
    Object.assign(this, { x0: cx - dx, x1: cx + dx, y0: y, y1: y + haut, z0: cz - dz, z1: cz + dz, cx, cz, s, c, demi, large });
  }

  /** Ce rectangle aligné sur les axes touche-t-il la tranche ? */
  touche(x0, x1, z0, z1) {
    const { s, c, demi, large } = this;
    const [dx, dz] = [(x0 + x1) / 2 - this.cx, (z0 + z1) / 2 - this.cz];
    const [ex, ez] = [(x1 - x0) / 2, (z1 - z0) / 2];
    const [as, ac] = [Math.abs(s), Math.abs(c)];
    return Math.abs(dx * s + dz * c) < demi + ex * as + ez * ac && Math.abs(dx * c - dz * s) < large + ex * ac + ez * as;
  }
}

/** Les volumes des voitures qui roulent. Ils n'arrêtent le joueur que s'il est tout près. */
export class Obstacles {
  constructor(collisions, voitures) {
    this.collisions = collisions;
    this.groupes = [];
    for (const voiture of voitures) this.ajouter(voiture);
  }

  ajouter(voiture) {
    this.groupes.push({ voiture, boites: [0, 1, 2].map(() => this.collisions.mobile(new VolumeMobile())) });
  }

  suivre({ x, z }) {
    for (const { voiture, boites } of this.groupes) {
      // En l'air, elle n'arrête personne.
      const liste = voiture.visible && !voiture.libre && voiture.y < 0.1 && Math.hypot(voiture.x - x, voiture.z - z) < PORTEE ? TRANCHES[voiture.modele] : [];
      for (let i = 0; i < 3; i += 1) boites[i].suivre(voiture, liste[i]);
    }
  }

  retirer() {
    for (const { boites } of this.groupes) for (const b of boites) b.active = false;
  }
}
