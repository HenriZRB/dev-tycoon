import { MathUtils } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { APPART as A, MURS, PASSAGE, PLANS } from '../monde/plan.js';

/**
 * Où poser une déco. On vise à peu près : l'objet se cale à la place libre la plus proche,
 * bien à plat contre le mur, sur le meuble ou par terre, sans jamais rien toucher.
 */

const { clamp, euclideanModulo } = MathUtils;
const HUITIEME = Math.PI / 4;
/** Jusqu'où on peut poser, et jusqu'où l'objet peut se décaler pour trouver sa place. */
const PORTEE = 3.6;
const ECART = 0.95;

/**
 * Point le plus proche de (u, v) où un rectangle de demi-côtés a et b tient dans le cadre [u0, u1, v0, v1]
 * sans toucher un obstacle [u0, u1, v0, v1]. null s'il n'y a pas de place assez près.
 */
export function caser(u, v, a, b, [u0, u1, v0, v1], obstacles, ecart = ECART) {
  if (u1 - u0 < a * 2 || v1 - v0 < b * 2) return null;
  const [bu, bv] = [clamp(u, u0 + a, u1 - a), clamp(v, v0 + b, v1 - b)];
  const e = 1e-5;
  const genants = obstacles.filter((o) => o[0] < bu + a + ecart && o[1] > bu - a - ecart && o[2] < bv + b + ecart && o[3] > bv - b - ecart);
  const libre = (p, q) => genants.every((o) => p <= o[0] - a + e || p >= o[1] + a - e || q <= o[2] - b + e || q >= o[3] + b - e);
  if (libre(bu, bv)) return [bu, bv];
  const dedans = (p, min, max) => p >= min - e && p <= max + e;
  const us = [bu, ...genants.flatMap((o) => [o[0] - a, o[1] + a])].filter((p) => dedans(p, u0 + a, u1 - a));
  const vs = [bv, ...genants.flatMap((o) => [o[2] - b, o[3] + b])].filter((q) => dedans(q, v0 + b, v1 - b));
  let choix = null;
  let note = ecart;
  for (const p of us) {
    for (const q of vs) {
      const d = Math.hypot(p - bu, q - bv);
      if (d < note && libre(p, q)) {
        note = d;
        choix = [p, q];
      }
    }
  }
  return choix;
}

/** Demi-côtés au sol d'un objet tourné. */
const emprise = ([l, , p], cap) => {
  const [c, s] = [Math.abs(Math.cos(cap)), Math.abs(Math.sin(cap))];
  return [(l * c + p * s) / 2, (l * s + p * c) / 2];
};

export class Placement {
  constructor({ partie, collisions, joueur }) {
    Object.assign(this, { partie, collisions, joueur });
  }

  /** tours : huitièmes de tour ajoutés par le joueur. Renvoie { x, y, z, cap, mur, sur } ou null. */
  chercher(modele, origine, direction, tours = 0) {
    const infos = CONFIG.deco[modele];
    if (infos.pose === 'mur') return this.#auMur(infos, origine, direction);
    if (infos.pose === 'objet') return this.#surMeuble(infos, origine, direction, tours) ?? this.#auSol(infos, origine, direction, tours);
    return this.#auSol(infos, origine, direction, tours);
  }

  #auMur({ taille: [l, h, p] }, o, d) {
    // Le mur devant soi, même quand on regarde un peu trop haut ou trop bas.
    let choix = null;
    for (const [nom, m] of Object.entries(MURS)) {
      const versMur = d[m.axe];
      if (Math.abs(versMur) < 0.05) continue;
      const t = (m.pos - o[m.axe]) / versMur;
      if (t <= 0 || (choix && t >= choix.t)) continue;
      choix = { nom, m, t };
    }
    if (!choix) return null;
    const { nom, m, t } = choix;
    const long = m.axe === 'z' ? 'x' : 'z';
    const u = o[long] + d[long] * t;
    const v = o.y + d.y * t - A.y;
    const poses = this.partie.etat.deco.filter((x) => x.mur === nom).map((x) => {
      const [dl, dh] = CONFIG.deco[x.modele].taille;
      return [x[long] - dl / 2, x[long] + dl / 2, x.y - A.y, x.y - A.y + dh];
    });
    const place = caser(u, v, l / 2 + 0.015, h / 2 + 0.015, [m.de, m.a, 0.12, A.h - 0.02], [...m.pris, ...poses], 1.2);
    if (!place) return null;
    const pos = { [long]: place[0], [m.axe]: m.pos, y: A.y + place[1] - h / 2 };
    return { ...pos, cap: m.cap, mur: nom, sur: null, epaisseur: p };
  }

  /** Point visé à cette hauteur, pas plus loin que la portée. */
  #vise(y, o, d) {
    const plat = Math.hypot(d.x, d.z) || 1e-6;
    const t = d.y < -0.02 ? (y - o.y) / d.y : Infinity;
    const loin = Math.min(PORTEE, plat * t);
    return { x: o.x + (d.x / plat) * loin, z: o.z + (d.z / plat) * loin, atteint: plat * t <= PORTEE, distance: loin };
  }

  /** Face au joueur, à un huitième de tour près. */
  #face(x, z, tours) {
    const { position } = this.joueur;
    return Math.round(Math.atan2(position.x - x, position.z - z) / HUITIEME) * HUITIEME + tours * HUITIEME;
  }

  #auSol(infos, o, d, tours) {
    const { taille, plat } = infos;
    const [, h] = taille;
    const p = this.#vise(A.y, o, d);
    let cap = infos.rond ? 0 : this.#face(p.x, p.z, tours);
    const cadre = [A.x0, A.x1, A.z0, A.z1];
    const obstacles = [];
    if (!plat) {
      for (const b of this.collisions.autour(A.x0, A.x1, A.z0, A.z1)) if (b.y1 > A.y + 0.04 && b.y0 < A.y + h) obstacles.push([b.x0, b.x1, b.z0, b.z1]);
      const { x, z } = this.joueur.position;
      obstacles.push([x - 0.3, x + 0.3, z - 0.3, z + 0.3], PASSAGE);
      // Les petits objets déjà posés par terre
      for (const g of this.partie.etat.deco) {
        const i = CONFIG.deco[g.modele];
        if (g.mur || g.sur !== null || g.y > A.y + 0.05 || i.plat) continue;
        const [a, b] = emprise(i.taille, g.cap);
        obstacles.push([g.x - a, g.x + a, g.z - b, g.z + b]);
      }
    }
    // Tout près d'un mur, un meuble se met dos à lui.
    if (!infos.rond && !plat && !tours) {
      const proche = Object.values(MURS).map((m) => ({ m, e: Math.abs(p[m.axe] - m.pos) })).sort((a, b) => a.e - b.e)[0];
      if (proche.e < taille[2] / 2 + 0.35) cap = proche.m.cap;
    }
    const [a, b] = emprise(taille, cap);
    const marge = plat ? 0 : 0.02;
    const place = caser(p.x, p.z, a + marge, b + marge, cadre, obstacles);
    if (!place) return null;
    return { x: place[0], y: A.y, z: place[1], cap: euclideanModulo(cap, Math.PI * 2), mur: null, sur: null };
  }

  /** Dessus de meubles : ceux de l'appartement, puis les plateaux des meubles achetés. */
  #plans() {
    const poses = this.partie.etat.deco.filter((x) => CONFIG.deco[x.modele].plateau).map((x) => {
      const [l, p, y] = CONFIG.deco[x.modele].plateau;
      const avance = x.mur ? CONFIG.deco[x.modele].taille[2] / 2 : 0;
      return { x: x.x + Math.sin(x.cap) * avance, z: x.z + Math.cos(x.cap) * avance, l, p, y: x.y - A.y + y, cap: x.cap, sur: x.id, pris: [] };
    });
    return [...PLANS, ...poses];
  }

  #surMeuble({ taille }, o, d, tours) {
    const r = Math.max(taille[0], taille[2]) / 2 + 0.008;
    let choix = null;
    for (const plan of this.#plans()) {
      const y = A.y + plan.y;
      const v = this.#vise(y, o, y > o.y - 0.05 ? { ...d, y: -0.02 } : d);
      const cap = plan.cap ?? 0;
      const [c, s] = [Math.cos(cap), Math.sin(cap)];
      const local = ({ x, z }) => [(x - plan.x) * c - (z - plan.z) * s, (x - plan.x) * s + (z - plan.z) * c];
      // Une étagère se vise de face : on compare avec son bord avant.
      const [u, w] = y > o.y - 0.25 ? this.#deFace(plan, y, o, d, c, s) ?? [Infinity, 0] : local(v);
      const debord = Math.max(Math.abs(u) - plan.l / 2, Math.abs(w) - plan.p / 2);
      const distance = Math.hypot(plan.x - o.x, plan.z - o.z);
      if (debord > 0.12 || distance > PORTEE || (y <= o.y - 0.25 && !v.atteint)) continue;
      if (choix && y <= choix.y) continue;
      const pris = plan.pris.map(([x0, x1, z0, z1]) => [x0 - plan.x, x1 - plan.x, z0 - plan.z, z1 - plan.z]);
      for (const g of this.partie.etat.deco) {
        if (g.mur || Math.abs(g.y - y) > 0.03) continue;
        const e = Math.max(CONFIG.deco[g.modele].taille[0], CONFIG.deco[g.modele].taille[2]) / 2;
        const [gu, gw] = local(g);
        pris.push([gu - e, gu + e, gw - e, gw + e]);
      }
      const [a, b] = [Math.min(r, plan.l / 2), Math.min(r, plan.p / 2)];
      const place = caser(u, w, a, b, [-plan.l / 2, plan.l / 2, -plan.p / 2, plan.p / 2], pris, 0.5);
      if (place) choix = { y, x: plan.x + place[0] * c + place[1] * s, z: plan.z - place[0] * s + place[1] * c, sur: plan.sur ?? null };
    }
    if (!choix) return null;
    return { ...choix, cap: euclideanModulo(this.#face(choix.x, choix.z, tours), Math.PI * 2), mur: null };
  }

  /** Sur une étagère à hauteur des yeux : le point du regard à sa distance, si on vise bien juste au-dessus. */
  #deFace(plan, y, o, d, c, s) {
    const [nx, nz] = [s, c];
    const approche = d.x * nx + d.z * nz;
    if (Math.abs(approche) < 0.05) return null;
    const t = ((plan.x - o.x) * nx + (plan.z - o.z) * nz) / approche;
    if (t <= 0) return null;
    const haut = o.y + d.y * t - y;
    if (haut < -0.22 || haut > 0.42) return null;
    const [x, z] = [o.x + d.x * t - plan.x, o.z + d.z * t - plan.z];
    return [x * c - z * s, 0];
  }
}
