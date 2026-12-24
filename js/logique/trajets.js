import { CONFIG } from '../config.js';
import { APPART as A, dansAppart, EMPLACEMENTS, HANGARS, lieuDe, MEUBLES, OBJETS, PALIER, PAUSES, PORTE, TOUR } from '../monde/plan.js';

/**
 * Marcher dans un lieu sans rien traverser : on tend un fil entre le départ et l'arrivée, au ras des coins.
 * Points { x, z } du monde, en mètres. Une boîte : [x0, x1, z0, z1]. Rien d'affiché ici.
 */

/** Demi-largeur de ce qui marche, avec un peu d'air autour ; chargé d'une tour ou d'un gros carton ; puis en se faufilant. */
export const CORPS = 0.32;
export const LARGE = 0.66;
const FAUFILE = 0.2;
const JEU = 0.012;

const elargir = ([x0, x1, z0, z1], k) => [x0 - k, x1 + k, z0 - k, z1 + k];
const dedans = ([x0, x1, z0, z1], p) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
export const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Le segment de a à b passe-t-il dans cette boîte ? La longer ne compte pas. */
function traverse([x0, x1, z0, z1], a, b) {
  let debut = 0;
  let fin = 1;
  for (const [p, q, min, max] of [[a.x, b.x, x0, x1], [a.z, b.z, z0, z1]]) {
    const d = q - p;
    if (Math.abs(d) < 1e-9) {
      if (p <= min || p >= max) return false;
      continue;
    }
    debut = Math.max(debut, Math.min((min - p) / d, (max - p) / d));
    fin = Math.min(fin, Math.max((min - p) / d, (max - p) / d));
  }
  return fin - debut > 1e-6;
}

/* Les lieux */

/** Le sol des lieux : l'appartement est à l'étage. */
export const hauteur = (id) => (id === 'appart' ? A.y : 0);

/** Cette chose est-elle dans ce lieu ? Le palier compte pour l'appartement, pas la rue. */
export const estDans = (id, o) => (id === 'appart' ? o.y > A.y - 0.5 && (dansAppart(o) || surPalier(o)) : o.y < 2.5 && lieuDe(o) === id);
export const surPalier = ({ x, z }) => x > PORTE.x && x < PALIER.x1 && z > PALIER.z0 && z < PALIER.z1;

/** Emplacements de tours, même vides, meubles, borne, et la façade autour du portail. */
function obstaclesHangar(id) {
  const h = HANGARS[id];
  const local = (u, v, l, p) => {
    const { x, z } = h.point(u, v);
    return [x - l / 2, x + l / 2, z - p / 2, z + p / 2];
  };
  const tours = EMPLACEMENTS[id].map(({ x, z, cap }) => emprise(x, z, TOUR.l, TOUR.p, cap));
  const poses = ['ordi', 'bac'].map((nom) => OBJETS[id][nom]).map(({ x, z }) => [x - 0.32, x + 0.32, z - 0.28, z + 0.28]);
  const pan = (h.l - h.porte.l) / 2;
  const facade = [-1, 1].map((s) => local((s * (h.porte.l + pan)) / 2, 0.1, pan, 0.8));
  return [...tours, ...poses, ...facade, ...h.meubles.map((m) => local(...m))];
}

/** Les meubles, le mur de l'entrée de chaque côté de la porte, et le vide au bout du palier. */
const obstaclesAppart = () => [...MEUBLES, [PORTE.x - 0.02, 3.62, -14, PORTE.de], [PORTE.x - 0.02, 3.62, PORTE.a, -7], [PORTE.x, 7, PALIER.z1 - 0.06, -7]];

/** Ce qui ne bouge pas dans ce lieu, décos mises à part. */
export const obstacles = (id) => (id === 'appart' ? obstaclesAppart() : obstaclesHangar(id));

/** Là où l'on peut marcher, sans compter les obstacles. */
function cadreDe(id, corps) {
  if (id === 'appart') return [A.x0 + corps, PALIER.x1 - 0.06 - corps, A.z0 + corps, A.z1 - corps];
  const h = HANGARS[id];
  const [a, b] = [h.point(-(h.l / 2 - 0.9), -1.3), h.point(h.l / 2 - 0.9, h.p - 0.72)];
  return [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)];
}

/** La place au sol d'un objet tourné. */
function emprise(x, z, l, p, cap) {
  const [c, s] = [Math.abs(Math.cos(cap)), Math.abs(Math.sin(cap))];
  const [a, b] = [(l * c + p * s) / 2, (l * s + p * c) / 2];
  return [x - a, x + a, z - b, z + b];
}

/** Les coins de ces boîtes où l'on peut vraiment se tenir. */
const coinsDe = (boites, toutes, cadre) => boites.flatMap(([x0, x1, z0, z1]) => [x0 - JEU, x1 + JEU].flatMap((x) => [z0 - JEU, z1 + JEU].map((z) => ({ x, z }))))
  .filter((p) => dedans(cadre, p) && !toutes.some((b) => dedans(b, p)));

/** Le plus court chemin de coin en coin (A*). null s'il n'y en a pas. */
function chercher({ boites, cadre, coins, voisins }, a, b, souples) {
  const toutes = [...boites, ...souples];
  const vu = (p, q, liste = toutes) => !liste.some((o) => traverse(o, p, q));
  if (vu(a, b)) return [b];
  const points = [a, b, ...coins, ...coinsDe(souples, toutes, cadre)];
  const fixes = coins.length + 2;
  const cout = new Float64Array(points.length).fill(Infinity);
  const venu = new Int32Array(points.length).fill(-1);
  const fait = new Uint8Array(points.length);
  cout[0] = 0;
  for (;;) {
    let i = -1;
    let note = Infinity;
    for (let k = 0; k < points.length; k += 1) {
      const n = cout[k] + ecart(points[k], b);
      if (!fait[k] && n < note) [i, note] = [k, n];
    }
    if (i < 0) return null;
    if (i === 1) break;
    fait[i] = 1;
    const avancer = (j, liste) => {
      const c = cout[i] + ecart(points[i], points[j]);
      if (fait[j] || c >= cout[j] || !vu(points[i], points[j], liste)) return;
      cout[j] = c;
      venu[j] = i;
    };
    // Entre deux coins du décor, on sait déjà ce qui se voit.
    if (i >= 2 && i < fixes) {
      for (const j of voisins[i - 2]) avancer(j + 2, souples);
      avancer(1, toutes);
      for (let j = fixes; j < points.length; j += 1) avancer(j, toutes);
    } else for (let j = 1; j < points.length; j += 1) avancer(j, toutes);
  }
  const trajet = [];
  for (let i = 1; i > 0; i = venu[i]) trajet.unshift(points[i]);
  return trajet;
}

/** Les sols d'une partie, préparés une fois. Seul celui de l'appartement change, avec les décos posées par terre. */
export class Sols {
  #sols = new Map();
  #decos = [];
  #tapis = [];
  #cle = '';

  /** deco : celles de la partie. Vrai si le sol de l'appartement a changé. */
  actualiser(deco) {
    const cle = deco.map((d) => d.id).join();
    if (cle === this.#cle) return false;
    this.#cle = cle;
    const parTerre = (plat) => deco.filter((d) => !d.mur && d.y < A.y + 0.05 && Boolean(CONFIG.deco[d.modele].plat) === plat)
      .map(({ x, z, cap, modele: m }) => emprise(x, z, CONFIG.deco[m].taille[0], CONFIG.deco[m].taille[2], cap));
    this.#decos = parTerre(false);
    this.#tapis = parTerre(true);
    for (const k of this.#sols.keys()) if (k.startsWith('appart')) this.#sols.delete(k);
    return true;
  }

  /** Tout ce qui est solide dans ce lieu. */
  boites(id) {
    return id === 'appart' ? [...obstacles(id), ...this.#decos] : obstacles(id);
  }

  /** Le sol pour cette largeur : boîtes élargies, coins où tourner, et lesquels se voient. */
  #sol(id, corps) {
    const cle = `${id}/${corps}`;
    if (!this.#sols.has(cle)) {
      const boites = this.boites(id).map((b) => elargir(b, corps));
      const cadre = cadreDe(id, corps);
      const coins = coinsDe(boites, boites, cadre);
      const voisins = coins.map((c, i) => coins.flatMap((d, j) => (i !== j && !boites.some((o) => traverse(o, c, d)) ? [j] : [])));
      this.#sols.set(cle, { boites, cadre, coins, voisins });
    }
    return this.#sols.get(cle);
  }

  /** Quelque chose de rayon « r » tient-il par terre ici, sans toucher un meuble ni un mur ? */
  tient(id, p, r) {
    const { boites, cadre } = this.#sol(id, r);
    return dedans(cadre, p) && !boites.some((b) => dedans(b, p));
  }

  /** Est-ce sur un tapis ? On y marche, mais on évite d'y poser des choses. */
  surTapis(id, p, r) {
    return id === 'appart' && this.#tapis.some((b) => dedans(elargir(b, r), p));
  }

  /** Le point libre le plus proche de celui-ci. */
  libre(id, p, corps = CORPS) {
    const { boites, cadre: [x0, x1, z0, z1], coins } = this.#sol(id, corps);
    const borne = { x: Math.min(x1 - JEU, Math.max(x0 + JEU, p.x)), z: Math.min(z1 - JEU, Math.max(z0 + JEU, p.z)) };
    const dessus = boites.filter((b) => dedans(b, borne));
    if (!dessus.length) return borne;
    const bords = dessus.flatMap(([a, b, c, d]) => [{ x: a - JEU, z: borne.z }, { x: b + JEU, z: borne.z }, { x: borne.x, z: c - JEU }, { x: borne.x, z: d + JEU }])
      .filter((q) => q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1 && !boites.some((b) => dedans(b, q)));
    const choix = [...bords, ...coins];
    return choix.length ? choix.reduce((a, b) => (ecart(b, borne) < ecart(a, borne) ? b : a)) : borne;
  }

  /**
   * Le chemin de « de » à « vers », point par point. null si un meuble bloque tout.
   * genes : ce qui traîne ou passe en ce moment, [{ x, z, r }]. S'il n'y a pas moyen de l'éviter, on l'oublie.
   */
  chemin(id, de, vers, genes = [], corps = CORPS) {
    for (const k of corps > CORPS ? [corps, CORPS, FAUFILE] : [corps, FAUFILE]) {
      const sol = this.#sol(id, k);
      const [a, b] = [this.libre(id, de, k), this.libre(id, vers, k)];
      // Déjà tout près de ce qui gêne, on le contourne de moins loin.
      const souples = k === FAUFILE ? [] : genes.flatMap(({ x, z, r }) => {
        const place = Math.min(r + k - CORPS, ...[a, b].map((p) => Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) - 0.02));
        return place < 0.24 ? [] : [elargir([x, x, z, z], place)];
      });
      const trajet = chercher(sol, a, b, souples) ?? (souples.length ? chercher(sol, a, b, []) : null);
      if (!trajet) continue;
      // Chargé, on sort d'abord d'un endroit serré au plus court, et l'on s'y glisse de même à la fin.
      const fin = this.libre(id, vers);
      if (k <= CORPS) return trajet;
      const etroit = this.#sol(id, CORPS);
      const sortir = ecart(a, de) > 0.05 ? chercher(etroit, this.libre(id, de), a, []) : [];
      const entrer = ecart(b, fin) > 0.05 ? chercher(etroit, b, fin, []) : [];
      if (sortir && entrer) return [...sortir, ...trajet, ...entrer];
    }
    return null;
  }
}

/** Devant une machine, à « d » mètres de son milieu, « cote » mètres à côté. On la regarde. */
export function devant(id, rang, d = 1, cote = 0) {
  const { x, z, cap } = EMPLACEMENTS[id][rang];
  return { x: x + Math.sin(cap) * d + Math.cos(cap) * cote, z: z + Math.cos(cap) * d - Math.sin(cap) * cote, cap: cap + Math.PI };
}

/** La porte de l'appartement et le palier : on n'y passe qu'un par un. */
export const etroit = (id, { x, z }) => id === 'appart' && x > PORTE.x - 0.65 && z < PALIER.z1;

/** Point du repère d'un hangar : { x, z, cap }. */
export const place = (id, [u, v, cap = 0]) => HANGARS[id].point(u, v, 0, cap);
/** Les coins où l'on attend dans ce lieu, sans gêner. */
export const pauses = (id) => (id === 'appart' ? PAUSES.map(([x, z, cap]) => ({ x, z, cap })) : HANGARS[id].pauses.map((p) => place(id, p)));
/** Par où l'on arrive et l'on repart : en haut de l'escalier, ou juste dehors devant le portail. cap : en entrant. */
export const seuil = (id) => (id === 'appart' ? { x: 5.42, z: -12.0, cap: -Math.PI / 2 } : HANGARS[id].point(0.8, -1.1, 0, Math.PI));
