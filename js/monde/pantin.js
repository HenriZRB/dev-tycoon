import { Matrix4, Quaternion, Vector3 } from '../lib/three.js';

/**
 * Un corps en pantin : des points reliés par des barres, que rien ne tient debout. Ils tombent, rebondissent et glissent
 * sur le vrai décor (des boîtes { x0, x1, y0, y1, z0, z1 }), et les os suivent. Le patron dit à quoi ressemble ce corps :
 * voir robots/pantin.js et gens/pantin.js.
 */

const PAS = 1 / 120;
const PESANTEUR = 11.5;
/** Celui qu'on bouscule sur la Lune retombe tout doucement. */
let pesanteur = 1;
export const peser = (k) => { pesanteur = k; };
const TOURS = 6;
const REBOND = 0.28;
const FROTTEMENT = 0.32;

/** Les points d'un corps, dans cet ordre. Tous les patrons ont les mêmes. */
const NOMS = ['tete', 'cou', 'epauleG', 'epauleD', 'coudeG', 'coudeD', 'mainG', 'mainD', 'hancheG', 'hancheD', 'genouG', 'genouD', 'piedG', 'piedD', 'ventre'];
const n = Object.fromEntries(NOMS.map((nom, i) => [nom, i]));
/** Le buste est rigide ; les autres distances gardent des plis possibles. */
const TRONC = ['cou', 'epauleG', 'epauleD', 'hancheG', 'hancheD', 'ventre'];

const [ex, ey, ez] = [new Vector3(), new Vector3(), new Vector3()];
const [a0, b0, c0] = [new Vector3(), new Vector3(), new Vector3()];
const m = new Matrix4();
const un = new Vector3(1, 1, 1);

/** Rotation dont l'axe y va contre « dir », et dont l'avant est le plus près possible de « devant ». */
function repere(dir, devant, sortie) {
  ey.copy(dir).negate().normalize();
  ez.copy(devant).addScaledVector(ey, -devant.dot(ey));
  if (ez.lengthSq() < 1e-4) ez.set(0, 0, 1).addScaledVector(ey, -ey.z);
  if (ez.lengthSq() < 1e-4) ez.set(1, 0, 0).addScaledVector(ey, -ey.x);
  ez.normalize();
  ex.crossVectors(ey, ez);
  return sortie.setFromRotationMatrix(m.makeBasis(ex, ey, ez));
}
/**
 * Le patron d'un corps. rang : le numéro de chaque os ; pivots : le point autour duquel il tourne, debout au repos.
 * points : pour chacun, [os qui le porte, place au repos (null : le pivot de l'os), rayon, légèreté].
 * raides : les os qui suivent le buste ; hauts : ceux qui suivent la tête ; membres : [os, de, vers, os qui tournent avec lui].
 */
export function patron({ rang, pivots, points, raides, hauts, membres }) {
  const repos = NOMS.map((nom) => { const [os, place] = points[nom]; return new Vector3(...(place ?? pivots[rang[os]])); });
  const ecart = (a, b) => repos[n[a]].distanceTo(repos[n[b]]);
  /** [a, b, longueur min, longueur max] */
  const barres = [];
  TRONC.forEach((a, i) => { for (const b of TRONC.slice(i + 1)) barres.push([n[a], n[b], ecart(a, b), ecart(a, b)]); });
  const barre = (a, b, min = 1, max = min) => barres.push([n[a], n[b], ecart(a, b) * min, ecart(a, b) * max]);
  barre('tete', 'cou');
  for (const c of ['G', 'D']) {
    barre('tete', `epaule${c}`, 0.72, 1.18);
    barre(`epaule${c}`, `coude${c}`);
    barre(`coude${c}`, `main${c}`);
    barre(`epaule${c}`, `main${c}`, 0.42, 1);
    barre(`hanche${c}`, `genou${c}`);
    barre(`genou${c}`, `pied${c}`);
    barre(`hanche${c}`, `pied${c}`, 0.42, 1);
    barre(`genou${c}`, `epaule${c}`, 0.42, 1.12);
    barre(`main${c}`, 'ventre', 0.45, 9);
  }
  barre('tete', 'ventre', 0.74, 1.14);
  barre('genouG', 'genouD', 0.6, 4);
  barre('piedG', 'piedD', 0.6, 5);
  barre('mainG', 'mainD', 0.25, 9);
  const milieu = repos[n.hancheG].clone().add(repos[n.hancheD]).multiplyScalar(0.5);
  const pivot = (os) => new Vector3(...pivots[rang[os]]);
  return {
    repos, barres,
    os: NOMS.map((nom) => rang[points[nom][0]]), pivots: NOMS.map((nom) => pivot(points[nom][0])), rayons: NOMS.map((nom) => points[nom][2]), leger: NOMS.map((nom) => points[nom][3]),
    raides: raides.map((os) => ({ os: rang[os], decale: pivot(os).sub(milieu) })),
    hauts: hauts.map((os) => ({ os: rang[os], decale: pivot(os).sub(repos[n.cou]) })),
    membres: membres.map(([os, de, vers, suit]) => ({
      os: rang[os], de: n[de], vers: n[vers], suit: suit.map((s) => rang[s]),
      repos: repere(repos[n[vers]].clone().sub(repos[n[de]]), new Vector3(0, 0, 1), new Quaternion()).invert(),
      // Du point à l'articulation de l'os, au repos.
      decale: pivot(os).sub(repos[n[de]]), autres: suit.map((s) => pivot(s).sub(repos[n[vers]])),
    })),
  };
}

export class Pantin {
  /** corps : son patron. taille : 1 pour le patron tel quel. */
  constructor(corps, taille = 1) {
    this.corps = corps;
    this.taille = taille;
    this.barres = corps.barres.map(([i, j, min, max]) => [i, j, min * taille, max * taille]);
    this.rayons = corps.rayons.map((r) => r * taille);
    this.p = NOMS.map(() => new Vector3());
    this.avant = NOMS.map(() => new Vector3());
    this.devants = corps.membres.map(() => new Vector3(0, 0, 1));
    this.tronc = new Quaternion();
    this.face = new Vector3(0, 0, 1);
    this.reste = 0;
    /** Secondes passées presque sans bouger. */
    this.calme = 0;
    /** Le choc le plus fort depuis la dernière lecture, en mètres par seconde. */
    this.choc = 0;
    /** La hauteur où il flotte quand plus rien ne pèse, null d'habitude. */
    this.flotte = null;
  }

  /** Part de la pose du moment. mondes : la place de chaque os dans le monde ; vitesse : celle de sa marche. */
  commencer(mondes, vitesse = null) {
    const { os, pivots, repos } = this.corps;
    repos.forEach((place, i) => {
      this.p[i].copy(place).sub(pivots[i]).applyMatrix4(mondes[os[i]]);
      this.avant[i].copy(this.p[i]);
      if (vitesse) this.avant[i].addScaledVector(vitesse, -PAS);
    });
    this.#orienter();
    for (const d of this.devants) d.copy(this.face);
    Object.assign(this, { reste: 0, calme: 0, choc: 0 });
  }

  /** Un coup. dir : direction à plat ; force et haut : mètres par seconde ; y : la hauteur où il porte, sur « large » mètres ; vrille : il tourne sur lui-même, en radians par seconde. */
  frapper(dir, { force, haut, y, large = 0.34, vrille = 0, alea = Math.random }) {
    const { x: mx, z: mz } = this.milieu.clone();
    for (let i = 0; i < NOMS.length; i += 1) {
      const pres = Math.exp(-(((this.p[i].y - y) / large) ** 2));
      const k = 0.42 + 0.72 * pres;
      const [rx, rz] = [(this.p[i].z - mz) * vrille, -(this.p[i].x - mx) * vrille];
      a0.set(dir.x * force * k + rx + (alea() - 0.5) * 0.9, haut * (0.72 + 0.4 * alea()), dir.z * force * k + rz + (alea() - 0.5) * 0.9);
      this.avant[i].addScaledVector(a0, -PAS);
    }
    this.calme = 0;
  }

  /** Pendu par la tête : il est tiré vers ce point, et le reste suit en gigotant. */
  tirer({ x, y, z }, dt) {
    const tete = this.p[n.tete];
    a0.set(x - tete.x, y + 0.5 - tete.y, z - tete.z).multiplyScalar(9);
    a0.clampLength(0, 5);
    for (let i = 0; i < NOMS.length; i += 1) {
      const k = i === n.tete || i === n.cou ? 1 : 0.55;
      const [q, w] = [this.p[i], this.avant[i]];
      // Sa vitesse glisse vers celle du fil.
      b0.copy(q).sub(w).multiplyScalar(1 / PAS);
      b0.lerp(a0, Math.min(1, dt * 9 * k)).multiplyScalar(PAS);
      w.copy(q).sub(b0);
    }
    this.calme = 0;
  }

  /** Le dessus de sa tête : là où s'accroche la ligne. */
  sommet(sortie) {
    const tete = this.p[n.tete];
    return sortie.set(tete.x, tete.y + 0.2, tete.z);
  }

  /** Quelqu'un marche dedans : ça le pousse un peu. */
  bousculer(x, y, z, rayon, vx, vz) {
    for (let i = 0; i < NOMS.length; i += 1) {
      const q = this.p[i];
      const [dx, dz] = [q.x - x, q.z - z];
      const d = Math.hypot(dx, dz);
      const r = rayon + this.rayons[i];
      if (d >= r || d < 1e-4 || q.y < y - 0.1 || q.y > y + 1.7) continue;
      const k = (r - d) * 0.35;
      q.x += (dx / d) * k;
      q.z += (dz / d) * k;
      this.avant[i].x -= vx * PAS * 0.12;
      this.avant[i].z -= vz * PAS * 0.12;
    }
  }

  avancer(dt, boites) {
    this.reste = Math.min(0.1, this.reste + dt);
    while (this.reste >= PAS) {
      this.reste -= PAS;
      this.#pas(boites);
    }
    let v = 0;
    for (let i = 0; i < NOMS.length; i += 1) v = Math.max(v, this.p[i].distanceTo(this.avant[i]) / PAS);
    this.calme = v < 0.32 ? this.calme + dt : 0;
    this.#orienter();
  }

  #pas(boites) {
    const { p, avant } = this;
    const { leger } = this.corps;
    // Sans poids, un ressort très mou le garde à sa hauteur.
    const chute = (this.flotte === null ? PESANTEUR * pesanteur : (this.milieu.y - this.flotte) * 2.2) * PAS * PAS;
    const garde = this.flotte === null ? 0.9985 : 0.988;
    for (let i = 0; i < p.length; i += 1) {
      a0.copy(p[i]).sub(avant[i]).multiplyScalar(garde);
      // Personne ne traverse un mur : jamais plus d'un rayon par pas.
      const l = a0.length();
      if (l > 0.05) a0.multiplyScalar(0.05 / l);
      avant[i].copy(p[i]);
      p[i].add(a0);
      p[i].y -= chute;
    }
    for (let k = 0; k < TOURS; k += 1) {
      for (const [i, j, min, max] of this.barres) {
        a0.copy(p[j]).sub(p[i]);
        const l = a0.length() || 1e-6;
        const vise = l < min ? min : l > max ? max : l;
        if (vise === l) continue;
        a0.multiplyScalar((l - vise) / l / (leger[i] + leger[j]));
        p[i].addScaledVector(a0, leger[i]);
        p[j].addScaledVector(a0, -leger[j]);
      }
      this.#genoux();
      for (let i = 0; i < p.length; i += 1) this.#heurter(i, boites, k === TOURS - 1);
    }
  }

  /** Un genou plie vers l'avant, un coude vers l'avant aussi : on ramène doucement ceux qui partent à l'envers. */
  #genoux() {
    const { p, face } = this;
    for (const c of ['G', 'D']) {
      for (const [haut, milieu, bas, s] of [[`hanche${c}`, `genou${c}`, `pied${c}`, 1], [`epaule${c}`, `coude${c}`, `main${c}`, -1]]) {
        const [h, g, b] = [p[n[haut]], p[n[milieu]], p[n[bas]]];
        a0.copy(h).add(b).multiplyScalar(0.5);
        const envers = b0.copy(g).sub(a0).dot(face) * s;
        if (envers >= -0.01) continue;
        g.addScaledVector(face, -envers * s * 0.25);
        h.addScaledVector(face, envers * s * 0.06);
        b.addScaledVector(face, envers * s * 0.12);
      }
    }
  }

  #heurter(i, boites, dernier) {
    const [q, r] = [this.p[i], this.rayons[i]];
    for (const b of boites) {
      if (q.x < b.x0 - r || q.x > b.x1 + r || q.y < b.y0 - r || q.y > b.y1 + r || q.z < b.z0 - r || q.z > b.z1 + r) continue;
      c0.set(Math.min(b.x1, Math.max(b.x0, q.x)), Math.min(b.y1, Math.max(b.y0, q.y)), Math.min(b.z1, Math.max(b.z0, q.z)));
      a0.copy(q).sub(c0);
      let l = a0.length();
      let creux = r - l;
      if (l > 1e-6) {
        if (creux <= 0) continue;
        a0.multiplyScalar(1 / l);
      } else {
        // Déjà dedans : on ressort par la face la plus proche.
        const faces = [[q.x - b.x0, -1, 0, 0], [b.x1 - q.x, 1, 0, 0], [b.y1 - q.y, 0, 1, 0], [q.z - b.z0, 0, 0, -1], [b.z1 - q.z, 0, 0, 1]];
        const [d, nx, ny, nz] = faces.reduce((x, y) => (y[0] < x[0] ? y : x));
        a0.set(nx, ny, nz);
        creux = d + r;
        l = 0;
      }
      q.addScaledVector(a0, creux);
      if (!dernier) continue;
      // Ce qu'il reste de sa vitesse : un rebond vers la normale, un frottement le long de la surface.
      const w = this.avant[i];
      b0.copy(q).sub(w);
      const vn = b0.dot(a0);
      const frappe = -(vn - creux) / PAS;
      if (frappe > this.choc) this.choc = frappe;
      b0.addScaledVector(a0, -vn);
      w.copy(q).addScaledVector(b0, -(1 - FROTTEMENT));
      if (frappe > 1.1) w.addScaledVector(a0, -frappe * REBOND * PAS);
    }
  }

  #orienter() {
    const { p } = this;
    // Le buste : y des hanches aux épaules, x vers sa gauche.
    a0.copy(p[n.epauleG]).add(p[n.epauleD]).sub(p[n.hancheG]).sub(p[n.hancheD]).normalize();
    b0.copy(p[n.epauleG]).sub(p[n.epauleD]).add(p[n.hancheG]).sub(p[n.hancheD]);
    b0.addScaledVector(a0, -b0.dot(a0)).normalize();
    this.face.crossVectors(b0, a0);
    this.tronc.setFromRotationMatrix(m.makeBasis(b0, a0, this.face));
  }

  /** Écrit la place de chaque os dans le monde. */
  lire(mondes) {
    const { corps, p, taille, tronc } = this;
    const poser = (os, q, place, decale) => mondes[os].compose(c0.copy(decale).multiplyScalar(taille).applyQuaternion(q).add(place), q, un.setScalar(taille));
    const milieu = a0.copy(p[n.hancheG]).add(p[n.hancheD]).multiplyScalar(0.5).clone();
    for (const { os, decale } of corps.raides) poser(os, tronc, milieu, decale);
    // La tête regarde à peu près comme le buste.
    a0.copy(p[n.cou]).sub(p[n.tete]);
    const q = repere(a0, this.face, new Quaternion());
    for (const { os, decale } of corps.hauts) poser(os, q, p[n.cou], decale);
    corps.membres.forEach((mb, i) => {
      a0.copy(p[mb.vers]).sub(p[mb.de]);
      // L'avant d'un membre suit celui du buste, sans jamais basculer d'un coup.
      const devant = this.devants[i].lerp(this.face, 0.25);
      const r = repere(a0, devant, new Quaternion());
      devant.set(0, 0, 1).applyQuaternion(r);
      r.multiply(mb.repos);
      poser(mb.os, r, p[mb.de], mb.decale);
      mb.suit.forEach((os, k) => poser(os, r, p[mb.vers], mb.autres[k]));
    });
    return mondes;
  }

  get milieu() {
    return a0.copy(this.p[n.hancheG]).add(this.p[n.hancheD]).multiplyScalar(0.5);
  }

  /** Sur le dos : il se relèvera en s'asseyant. */
  get surLeDos() {
    return this.face.y > 0;
  }

  /** Vers où il regardera une fois assis, ou à quatre pattes. */
  get cap() {
    a0.copy(this.p[n.hancheG]).add(this.p[n.hancheD]).sub(this.p[n.epauleG]).sub(this.p[n.epauleD]);
    const s = this.surLeDos ? 1 : -1;
    // Presque debout ou en boule : on garde sa face.
    if (Math.hypot(a0.x, a0.z) < 0.25) return Math.atan2(this.face.x, this.face.z);
    return Math.atan2(a0.x * s, a0.z * s);
  }
}
