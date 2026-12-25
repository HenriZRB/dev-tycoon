import { BufferAttribute, Color } from '../../lib/three.js';
import { CUITES } from '../constructeur.js';
import { brancher } from '../lumiere.js';

/**
 * La lumière des quartiers lointains. Le centre-ville a la sienne, calculée d'avance (voir lumiere.js) ; ici, on la calcule
 * sur l'appareil, quand on construit le quartier : pour chaque sommet, ce que lui donnent les lampes et les fenêtres, ce que
 * les murs se renvoient, et l'ombre douce des coins. Le résultat se range et se dose exactement de la même façon.
 */

const { abs, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;

/** Directions de regard autour d'un sommet, plus serrées là où la lumière compte le plus. */
const RAYONS = 14;
const EVENTAIL = Array.from({ length: RAYONS }, (_, i) => {
  const [r, a] = [sqrt((i + 0.5) / RAYONS), i * 2.399963];
  return [r * cos(a), r * sin(a), sqrt(1 - r * r)];
});

/** L'éventail tourné vers chaque normale déjà rencontrée. */
class Eventails {
  #faits = new Map();

  vers(x, y, z) {
    const cle = floor(x * 20 + 20.5) * 10000 + floor(y * 20 + 20.5) * 100 + floor(z * 20 + 20.5);
    let e = this.#faits.get(cle);
    if (e) return e;
    // Deux axes en travers de la normale
    const [ax, ay, az] = abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y];
    const l = hypot(ax, ay, az) || 1;
    const [ux, uy, uz] = [ax / l, ay / l, az / l];
    const [wx, wy, wz] = [y * uz - z * uy, z * ux - x * uz, x * uy - y * ux];
    e = new Float32Array(RAYONS * 3);
    EVENTAIL.forEach(([a, b, c], i) => e.set([ux * a + wx * b + x * c, uy * a + wy * b + y * c, uz * a + wz * b + z * c], i * 3));
    this.#faits.set(cle, e);
    return e;
  }
}

/** Range des boîtes par cases au sol : on ne regarde que celles d'à côté. portee : jusqu'où un sommet les voit. */
class Voisins {
  constructor(blocs, portee) {
    this.portee = portee;
    this.cases = new Map();
    this.vide = new Float32Array(0);
    const listes = new Map();
    for (const { x0, x1, y0, y1, z0, z1 } of blocs) {
      for (let i = floor((x0 - portee) / portee); i <= floor((x1 + portee) / portee); i += 1) {
        for (let j = floor((z0 - portee) / portee); j <= floor((z1 + portee) / portee); j += 1) {
          const cle = i * 8192 + j;
          if (!listes.has(cle)) listes.set(cle, []);
          listes.get(cle).push(x0, x1, y0, y1, z0, z1);
        }
      }
    }
    for (const [cle, liste] of listes) this.cases.set(cle, Float32Array.from(liste));
  }

  de(x, z) {
    return this.cases.get(floor(x / this.portee) * 8192 + floor(z / this.portee)) ?? this.vide;
  }
}

/** Où ce rayon entre-t-il dans la boîte k, en mètres ? Infinity s'il la manque ou s'il en part. */
function entree(b, k, x, y, z, dx, dy, dz) {
  const ix = 1 / dx;
  const iy = 1 / dy;
  const iz = 1 / dz;
  const ax = (b[k] - x) * ix;
  const bx = (b[k + 1] - x) * ix;
  const ay = (b[k + 2] - y) * iy;
  const by = (b[k + 3] - y) * iy;
  const az = (b[k + 4] - z) * iz;
  const bz = (b[k + 5] - z) * iz;
  const t0 = max(min(ax, bx), min(ay, by), min(az, bz));
  const t1 = min(max(ax, bx), max(ay, by), max(az, bz));
  return t0 > t1 || t0 < 0 ? Infinity : t0;
}

/** Une lampe plate : une surface qui éclaire dans la direction « sens » (vers le bas si rien n'est dit). */
export const lampe = (x, y, z, l, p, { teinte = '#ffffff', force = 5, sens = [0, -1, 0], partout = false } = {}) => ({ x, y, z, l, p, sens, partout, aire: l * p, couleur: new Color(teinte).multiplyScalar(force) });

/** Découpe une grande lampe ou une grande fenêtre en points assez petits pour éclairer juste : un tous les « pas » mètres. */
function points({ x, y, z, l, p, sens: [sx, sy, sz] }, pas) {
  // Les deux axes de la surface : à plat, x et z ; debout, l'horizontale et y.
  const [a, b] = abs(sy) > 0.7 ? [[1, 0, 0], [0, 0, 1]] : [[abs(sz), 0, abs(sx)], [0, 1, 0]];
  const [n, m] = [max(1, min(6, Math.round(l / pas))), max(1, min(6, Math.round(p / pas)))];
  const liste = [];
  for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) {
    const [u, v] = [((i + 0.5) / n - 0.5) * l, ((j + 0.5) / m - 0.5) * p];
    liste.push([x + a[0] * u + b[0] * v, y + a[1] * u + b[1] * v, z + a[2] * u + b[2] * v]);
  }
  return liste;
}

/**
 * Calcule la lumière d'une zone et la range dans ses maillages. Renvoie de quoi la doser : { lampesMax, lampesMoyen, cielMax, cielMoyen }.
 * lampes : voir « lampe ». fenetres : pareil, par où entre le jour. blocs : les boîtes qui font de l'ombre ; « gros » : celles qui
 * cachent une lampe. dehors : le ciel est au-dessus. clarte : ce que les murs renvoient, 0 à 1. surface : celle de toute la pièce, en m².
 */
export function calculer(maillages, { lampes = [], fenetres = [], blocs = [], dehors = false, clarte = 0.5, surface = 400 }) {
  const portee = dehors ? 9 : 2.2;
  // Au-delà, une lampe n'éclaire plus rien qui se voie.
  const loin = dehors ? 26 : 60;
  const voisins = new Voisins(blocs, portee);
  const gros = Float32Array.from(blocs.filter((b) => b.gros).flatMap(({ x0, x1, y0, y1, z0, z1 }) => [x0, x1, y0, y1, z0, z1]));
  const eventails = new Eventails();
  const sources = [];
  const flux = [0, 0, 0];
  for (const l of lampes) {
    const liste = points(l, 1.7);
    for (const [x, y, z] of liste) sources.push({ x, y, z, sens: l.sens, partout: l.partout, k: l.aire / liste.length / PI, r: l.couleur.r, v: l.couleur.g, b: l.couleur.b });
    ['r', 'g', 'b'].forEach((c, i) => { flux[i] += l.couleur[c] * l.aire * (l.partout ? 2 : 1); });
  }
  const jour = fenetres.flatMap((f) => { const liste = points(f, 2.9); return liste.map(([x, y, z]) => ({ x, y, z, sens: f.sens, k: f.aire / liste.length / PI })); });
  // Ce que la pièce se renvoie : la même chose partout, moins dans les coins.
  const renvoi = clarte / (1 - clarte) / surface;
  const rebond = flux.map((f) => f * renvoi);
  const rebondJour = fenetres.reduce((s, f) => s + f.aire, 0) * renvoi;
  const cache = (x, y, z, sx, sy, sz) => {
    const [dx, dy, dz] = [sx - x, sy - y, sz - z];
    for (let k = 0; k < gros.length; k += 6) if (entree(gros, k, x, y, z, dx, dy, dz) < 0.98) return true;
    return false;
  };

  const lots = [];
  const somme = { n: 0, ciel: 0, lampes: 0, cielMax: 0, lampesMax: 0 };
  for (const m of maillages) {
    if (!CUITES.has(m.name.split('/')[1])) continue;
    const { position: { array: p }, normal: { array: nn } } = m.geometry.attributes;
    const n = p.length / 3;
    const ciel = new Float32Array(n);
    const recu = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      const [nx, ny, nz] = [nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]];
      const x = p[i * 3] + nx * 0.02;
      const y = p[i * 3 + 1] + ny * 0.02;
      const z = p[i * 3 + 2] + nz * 0.02;
      // L'ombre douce : ce que cachent les choses toutes proches
      const pres = voisins.de(x, z);
      const e = eventails.vers(nx, ny, nz);
      let ouvert = 0;
      let bleu = 0;
      for (let r = 0; r < RAYONS; r += 1) {
        const dx = e[r * 3] || 1e-6;
        const dy = e[r * 3 + 1] || 1e-6;
        const dz = e[r * 3 + 2] || 1e-6;
        let d = portee;
        for (let k = 0; k < pres.length; k += 6) {
          const t = entree(pres, k, x, y, z, dx, dy, dz);
          if (t < d) d = t;
        }
        const libre = d / portee;
        ouvert += libre;
        // Dehors : le ciel s'il est dégagé, sinon ce que renvoient le sol et les murs
        if (dehors) bleu += dy > 0 ? 0.16 + 0.84 * libre * libre : 0.2;
      }
      ouvert /= RAYONS;
      let [er, ev, eb] = [0, 0, 0];
      for (const s of sources) {
        const dx = s.x - x;
        const dz = s.z - z;
        if (dx > loin || dx < -loin || dz > loin || dz < -loin) continue;
        const dy = s.y - y;
        const face = dx * nx + dy * ny + dz * nz;
        if (face <= 0) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        const d = sqrt(d2);
        const devant = s.partout ? 1 : -(dx * s.sens[0] + dy * s.sens[1] + dz * s.sens[2]) / d;
        if (devant <= 0 || (gros.length && cache(x, y, z, s.x, s.y, s.z))) continue;
        const k = (s.k * (face / d) * devant) / max(d2, 0.35);
        er += s.r * k;
        ev += s.v * k;
        eb += s.b * k;
      }
      // Le sol, plus éclairé, renvoie davantage vers le plafond.
      const doux = ouvert * (1 - 0.25 * ny);
      recu[i * 3] = er * (0.4 + 0.6 * ouvert) + rebond[0] * doux;
      recu[i * 3 + 1] = ev * (0.4 + 0.6 * ouvert) + rebond[1] * doux;
      recu[i * 3 + 2] = eb * (0.4 + 0.6 * ouvert) + rebond[2] * doux;
      let j = dehors ? bleu / RAYONS : rebondJour * doux;
      for (const f of jour) {
        const dx = f.x - x;
        const dy = f.y - y;
        const dz = f.z - z;
        const face = dx * nx + dy * ny + dz * nz;
        if (face <= 0) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        const devant = -(dx * f.sens[0] + dy * f.sens[1] + dz * f.sens[2]);
        if (devant <= 0 || (gros.length && cache(x, y, z, f.x, f.y, f.z))) continue;
        j += ((f.k * face * devant) / max(d2 * d2, 0.3)) * (0.4 + 0.6 * ouvert);
      }
      ciel[i] = j;
      const clair = (recu[i * 3] + recu[i * 3 + 1] + recu[i * 3 + 2]) / 3;
      somme.cielMax = max(somme.cielMax, j);
      somme.lampesMax = max(somme.lampesMax, recu[i * 3], recu[i * 3 + 1], recu[i * 3 + 2]);
      // Le niveau d'une pièce se lit à hauteur d'homme, sur le sol.
      if (ny > 0.7 && p[i * 3 + 1] < 1.2) {
        somme.n += 1;
        somme.ciel += j;
        somme.lampes += clair;
      }
    }
    lots.push({ m, n, ciel, recu });
  }
  const compte = max(1, somme.n);
  const infos = { cielMoyen: somme.ciel / compte, lampesMoyen: somme.lampes / compte };
  // Tout contre une lampe, on plafonne : sinon les détails du reste se perdent dans huit bits.
  infos.lampesMax = max(1e-6, min(somme.lampesMax, infos.lampesMoyen * 9));
  infos.cielMax = max(1e-6, min(somme.cielMax, max(infos.cielMoyen * 9, 0.02)));
  for (const { m, n, ciel, recu } of lots) {
    const [a, b] = [new Uint8Array(n * 4), new Uint8Array(n * 4)];
    for (let i = 0; i < n; i += 1) {
      a.fill(255 * sqrt(min(1, ciel[i] / infos.cielMax)), i * 4, i * 4 + 3);
      for (let k = 0; k < 3; k += 1) b[i * 4 + k] = 255 * sqrt(min(1, recu[i * 3 + k] / infos.lampesMax));
    }
    m.geometry.setAttribute('aCiel', new BufferAttribute(a, 4, true));
    m.geometry.setAttribute('aLampes', new BufferAttribute(b, 4, true));
  }
  return infos;
}

/** La lumière d'une zone, prête à suivre l'heure. */
export class Eclairage {
  /**
   * niveau : la clarté du sol une fois les lampes allumées, 1 pour une salle bien éclairée. jour : force de ce qui entre par les
   * fenêtres. veille : ce qui reste des lampes en plein jour. Le reste : voir « calculer ».
   */
  constructor(maillages, { niveau = 1, jour = 1, veille = 0.6, ...reste }) {
    Object.assign(this, { jour, veille, dehors: reste.dehors === true });
    this.infos = calculer(maillages, reste);
    this.lampes = niveau / max(1e-6, this.infos.lampesMoyen);
    this.reglages = { uDehors: { value: this.dehors ? 1 : 0 }, uCielCuit: { value: new Color() }, uLampesCuites: { value: new Color() }, uNiveau: { value: 0.3 }, uPlancher: { value: this.dehors ? 0.02 : 0 } };
    brancher(maillages, this.reglages);
  }

  /** ciel : sa couleur. nuit : 0 à 1. lampe : 0 à 1, pour les coupures de courant. */
  regler(ciel, nuit, courant = 1) {
    const { infos, reglages, jour } = this;
    const force = this.lampes * courant * (this.veille + (1 - this.veille) * nuit);
    reglages.uCielCuit.value.copy(ciel).multiplyScalar(jour * infos.cielMax);
    reglages.uLampesCuites.value.setScalar(force * infos.lampesMax);
    reglages.uNiveau.value = max(0.02, (infos.cielMoyen * jour * (ciel.r + ciel.g + ciel.b)) / 3 + infos.lampesMoyen * force);
  }
}

/** Une fenêtre par où entre le jour. sens : vers où elle regarde, dans la pièce. */
export const fenetre = (x, y, z, l, p, sens) => ({ x, y, z, l, p, sens, aire: l * p });
