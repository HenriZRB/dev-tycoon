import { MathUtils } from '../../lib/three.js';

/**
 * Les passants. Chaque trottoir a deux files, une par sens : leur tracé contourne tout seul les arbres,
 * les bancs et les terrasses, d'après les volumes du décor. Le soir, il y a moins de monde.
 */

const DEBUT = -44;
const FIN = 43;
const PAS = 0.5;
/** Largeur utile d'un trottoir, comptée depuis l'axe de la rue. */
const BORDS = [4.35, 6.7];
const LARGE = 0.12;
const JOUR = 10;
const NUIT = 3;
/** Plus près que cela du joueur, personne n'apparaît ni ne disparaît. */
const DISCRET = 26;

const PEAUX = ['#f2c9a8', '#e8b48f', '#d39c74', '#b57a52', '#8a5636', '#6b4029'];
const CHEVEUX = ['#2a1c16', '#4a3122', '#7a5230', '#b98a4a', '#8a8580', '#1c1a1c', '#93442a'];
const HAUTS = ['#c9553a', '#2f6470', '#e2ab3f', '#f0ece2', '#4d5b7c', '#7a8f63', '#8a5a7c', '#d98f86', '#31363d', '#a9c4cf'];
const BAS = ['#2e3440', '#4a5568', '#6b5a48', '#3b4a3f', '#8a8f96', '#54404a'];
const CHAUSSURES = ['#f1efe9', '#2a2c31', '#5a3b2a', '#c9553a'];

function habits(n) {
  let a = 131 + n * 7919;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  r();
  const tirer = (liste) => liste[Math.floor(r() * liste.length)];
  const haut = tirer(HAUTS);
  const tenue = [tirer(['court', 'court', 'long', 'chignon', 'boucles'])];
  if (tenue[0] === 'court' && r() < 0.35) tenue.push(tirer(['barbe', 'moustache']));
  if (r() < 0.24) tenue.push(tenue[0] === 'chignon' ? 'lunettes' : tirer(['casquette', 'bonnet']));
  if (r() < 0.28 && !tenue.includes('lunettes')) tenue.push('lunettes');
  if (r() < 0.45) tenue.push('sac');
  if (r() < 0.42) tenue.push('veste');
  if (['long', 'chignon'].includes(tenue[0]) && r() < 0.4) tenue.push('jupe');
  if (r() < 0.26) tenue.push('echarpe');
  const bas = tirer(BAS);
  const peau = tirer(PEAUX);
  return {
    tenue,
    couleurs: { peau, cheveux: tirer(CHEVEUX), haut, manche: r() < 0.3 ? peau : haut, bas, jambe: tenue.includes('jupe') ? peau : bas, chaussures: tirer(CHAUSSURES), accent: tirer(HAUTS) },
    taille: 0.92 + r() * 0.14,
  };
}

/** Trace une file : à chaque demi-mètre, la meilleure distance à l'axe pour ne rien heurter et marcher droit. */
function tracer(collisions, cote, prefere) {
  const n = Math.round((FIN - DEBUT) / PAS) + 1;
  const m = Math.round((BORDS[1] - BORDS[0]) / LARGE) + 1;
  const gene = (x, z, r) => {
    for (const b of collisions.autour(x - r, x + r, z - r, z + r)) if (b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r && b.y1 > 0.2 && b.y0 < 1.7) return true;
    return false;
  };
  const cout = Array.from({ length: n }, (_, i) => Float64Array.from({ length: m }, (__, j) => {
    const [x, d] = [DEBUT + i * PAS, BORDS[0] + j * LARGE];
    return Math.abs(d - prefere) * 0.6 + (gene(x, d * cote, 0.3) ? 60 : gene(x, d * cote, 0.46) ? 2.5 : 0);
  }));
  const total = [cout[0]];
  const venu = [null];
  for (let i = 1; i < n; i += 1) {
    const ligne = new Float64Array(m);
    const d = new Int16Array(m);
    for (let j = 0; j < m; j += 1) {
      let mieux = Infinity;
      for (let k = Math.max(0, j - 4); k <= Math.min(m - 1, j + 4); k += 1) {
        const v = total[i - 1][k] + Math.abs(k - j) ** 1.5 * 0.5;
        if (v < mieux) {
          mieux = v;
          d[j] = k;
        }
      }
      ligne[j] = mieux + cout[i][j];
    }
    total.push(ligne);
    venu.push(d);
  }
  let j = total[n - 1].indexOf(Math.min(...total[n - 1]));
  const trace = new Float32Array(n);
  for (let i = n - 1; i >= 0; i -= 1) {
    trace[i] = BORDS[0] + j * LARGE;
    if (i) j = venu[i][j];
  }
  // On arrondit les virages.
  const doux = trace.map((_, i) => {
    let s = 0;
    let p = 0;
    for (let k = -2; k <= 2; k += 1) if (trace[i + k] !== undefined) {
      s += trace[i + k] * (3 - Math.abs(k));
      p += 3 - Math.abs(k);
    }
    return s / p;
  });
  return (x) => {
    const t = MathUtils.clamp((x - DEBUT) / PAS, 0, n - 1.001);
    const i = Math.floor(t);
    return cote * MathUtils.lerp(doux[i], doux[i + 1], t - i);
  };
}

export class Passants {
  constructor({ gens, collisions }) {
    this.collisions = collisions;
    this.files = [-1, 1].flatMap((cote) => [[1, 5.3], [-1, 6.05]].map(([sens, prefere]) => ({ cote, sens, z: tracer(collisions, cote, prefere) })));
    this.liste = Array.from({ length: JOUR }, (_, i) => {
      const personne = gens.ajouter(habits(i));
      const file = this.files[i % this.files.length];
      personne.x = DEBUT + (((i * 0.618) % 1) * 0.9 + 0.05) * (FIN - DEBUT);
      personne.z = file.z(personne.x);
      personne.cap = (file.sens * Math.PI) / 2;
      const boite = collisions.mobile({ x0: 0, x1: 0, y0: 0, y1: 1.7, z0: 0, z1: 0, active: false });
      return { personne, file, boite, envie: 1.12 + ((i * 0.37) % 1) * 0.42, contourne: null, attente: 0, present: true };
    });
  }

  /** Repart sur l'autre file du même trottoir. */
  #demiTour(q) {
    q.file = this.files.find((f) => f.cote === q.file.cote && f.sens !== q.file.sens);
    q.contourne = null;
    q.attente = 0;
  }

  /** Un arbre, un banc, une jardinière ici ? */
  #heurte(x, z) {
    for (const b of this.collisions.autour(x - 0.2, x + 0.2, z - 0.2, z + 0.2)) {
      if (!this.collisions.mobiles.has(b) && b.x1 > x - 0.2 && b.x0 < x + 0.2 && b.z1 > z - 0.2 && b.z0 < z + 0.2 && b.y1 > 0.2 && b.y0 < 1.7) return true;
    }
    return false;
  }

  /** nuit : 0 à 1. Rien ne bouge si personne ne regarde la rue. */
  avancer(dt, joueur, { nuit, dehors }) {
    const { position, yeux } = joueur;
    const auSol = position.y < 1.6;
    const voulus = Math.round(MathUtils.lerp(JOUR, NUIT, nuit));
    this.liste.forEach((q, i) => {
      const { personne: p, file } = q;
      const loin = Math.hypot(position.x - p.x, position.z - p.z);
      if (q.present !== i < voulus && (loin > DISCRET || !dehors)) q.present = i < voulus;
      p.visible = q.present && dehors;
      q.boite.active = p.visible && loin < 12;
      if (!p.visible) return;
      // Au bout de la rue, on fait demi-tour.
      if ((file.sens > 0 && p.x > FIN - 0.6) || (file.sens < 0 && p.x < DEBUT + 0.6)) this.#demiTour(q);
      const { sens } = q.file;
      // Devant soi : le joueur, ou quelqu'un de plus lent
      const devant = (position.x - p.x) * sens;
      const gene = auSol && devant > -0.3 && devant < 2.6 && Math.abs(position.z - p.z) < 1;
      let allure = q.envie;
      if (!gene) q.contourne = null;
      else if (q.contourne === null) {
        // On passe à côté de lui, du côté libre le plus proche.
        q.contourne = [position.z - 0.78, position.z + 0.78]
          .filter((z) => Math.abs(z) > BORDS[0] && Math.abs(z) < BORDS[1] && !this.#heurte(position.x - sens * 0.5, z) && !this.#heurte(position.x + sens * 0.4, z))
          .sort((u, v) => Math.abs(u - p.z) - Math.abs(v - p.z))[0] ?? null;
      }
      if (gene && devant > 0 && devant < 1 && Math.abs(position.z - p.z) < 0.6) allure = 0;
      for (const autre of this.liste) {
        if (autre === q || autre.file !== q.file || !autre.personne.visible) continue;
        const d = (autre.personne.x - p.x) * sens;
        if (d > 0 && d < 1.7) allure = Math.min(allure, autre.personne.allure * (d < 1.1 ? 0.6 : 1));
      }
      // Pas moyen de passer : on repart dans l'autre sens.
      q.attente = p.allure < 0.1 ? q.attente + dt : 0;
      if (q.attente > 1.8) this.#demiTour(q);
      p.allure += (allure - p.allure) * Math.min(1, dt * 4);
      const x = p.x + sens * p.allure * dt;
      // Pour s'écarter, on tourne même en ralentissant.
      const cote = 0.75 * Math.max(p.allure, gene ? 0.5 : 0) * dt;
      const z = p.z + MathUtils.clamp((q.contourne ?? q.file.z(x)) - p.z, -cote, cote);
      if (p.allure > 0.05) {
        const cap = Math.atan2(x - p.x, z - p.z);
        p.cap += (MathUtils.euclideanModulo(cap - p.cap + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, dt * 6);
      }
      p.x = x;
      p.z = z;
      p.regarde = loin < 4.2 ? yeux : null;
      Object.assign(q.boite, { x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2 });
    });
  }
}
