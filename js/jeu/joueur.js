import { MathUtils, Vector3 } from '../lib/three.js';

/** Le joueur : une boîte debout qui marche, monte les marches et saute. */

const RAYON = 0.27;
const TAILLE = 1.74;
const YEUX = 1.62;
const MARCHE = 0.38;
const GRAVITE = 19;
const SAUT = 6.3;
const CELLULE = 4;

/** Grille de collisions : on ne teste que les boîtes proches. */
export class Collisions {
  constructor() {
    this.cellules = new Map();
    this.mobiles = new Set();
  }

  /** Une boîte qui ne bouge pas mais qu'on peut retirer porte « active » : elle ne compte que tant qu'il est vrai. */
  ajouter(boites) {
    for (const b of boites) {
      for (let i = Math.floor(b.x0 / CELLULE); i <= Math.floor(b.x1 / CELLULE); i += 1) {
        for (let j = Math.floor(b.z0 / CELLULE); j <= Math.floor(b.z1 / CELLULE); j += 1) {
          const cle = `${i},${j}`;
          if (!this.cellules.has(cle)) this.cellules.set(cle, []);
          this.cellules.get(cle).push(b);
        }
      }
    }
  }

  /** Boîte dont « active » peut changer : porte, rideau de hangar, passant, voiture. Celles d'« ajouter » aussi peuvent se dire absentes, active à faux : une voiture garée qui a sauté. */
  mobile(boite) {
    this.mobiles.add(boite);
    return boite;
  }

  * autour(x0, x1, z0, z1) {
    const vues = new Set();
    for (let i = Math.floor(x0 / CELLULE); i <= Math.floor(x1 / CELLULE); i += 1) {
      for (let j = Math.floor(z0 / CELLULE); j <= Math.floor(z1 / CELLULE); j += 1) {
        for (const b of this.cellules.get(`${i},${j}`) ?? []) {
          if (b.active !== false && !vues.has(b)) {
            vues.add(b);
            yield b;
          }
        }
      }
    }
    // Ce qui tourne sait dire lui-même s'il est touché.
    for (const b of this.mobiles) if (b.active && (!b.touche || b.touche(x0, x1, z0, z1))) yield b;
  }

  /** Comme autour, sans rien allouer : range les boîtes proches dans « sortie ». Pour ce qui cherche à chaque image. */
  relever(x0, x1, z0, z1, sortie) {
    let n = 0;
    this.passe = (this.passe ?? 0) + 1;
    for (let i = Math.floor(x0 / CELLULE); i <= Math.floor(x1 / CELLULE); i += 1) {
      for (let j = Math.floor(z0 / CELLULE); j <= Math.floor(z1 / CELLULE); j += 1) {
        const cellule = this.cellules.get(`${i},${j}`);
        if (cellule) for (const b of cellule) {
          if (b.passe === this.passe || b.active === false) continue;
          b.passe = this.passe;
          sortie[n] = b;
          n += 1;
        }
      }
    }
    for (const b of this.mobiles) if (b.active && (!b.touche || b.touche(x0, x1, z0, z1))) {
      sortie[n] = b;
      n += 1;
    }
    sortie.length = n;
    return sortie;
  }

  /** Hauteur du sol sous un point, ou null. */
  sol(x, z, depuis, rayon = 0.05) {
    let y = null;
    for (const b of this.autour(x - rayon, x + rayon, z - rayon, z + rayon)) {
      if (b.x1 > x - rayon && b.x0 < x + rayon && b.z1 > z - rayon && b.z0 < z + rayon && b.y1 <= depuis + 0.01 && (y === null || b.y1 > y)) y = b.y1;
    }
    return y;
  }

  /** Un segment traverse-t-il un obstacle ? Sert à ne pas viser à travers un mur. */
  coupe(a, b, marge = 0.12) {
    const d = new Vector3().subVectors(b, a);
    const long = d.length();
    if (long < 1e-4) return false;
    d.divideScalar(long);
    const fin = long - marge;
    for (const c of this.autour(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z))) {
      let t0 = 0.02;
      let t1 = fin;
      for (const [axe, min, max] of [['x', c.x0, c.x1], ['y', c.y0, c.y1], ['z', c.z0, c.z1]]) {
        if (Math.abs(d[axe]) < 1e-7) {
          if (a[axe] < min || a[axe] > max) { t0 = 1; t1 = 0; break; }
        } else {
          const u = (min - a[axe]) / d[axe];
          const v = (max - a[axe]) / d[axe];
          t0 = Math.max(t0, Math.min(u, v));
          t1 = Math.min(t1, Math.max(u, v));
        }
      }
      if (t0 < t1) return true;
    }
    return false;
  }
}

export class Joueur {
  constructor(collisions, depart) {
    this.collisions = collisions;
    this.position = new Vector3(depart.x, depart.y, depart.z);
    this.vitesse = new Vector3();
    this.cap = depart.cap;
    this.tangage = depart.tangage ?? 0;
    this.auSol = true;
    this.lisseY = this.position.y;
    this.pas = 0;
    this.yeux = new Vector3();
    this.vise = null;
    /** Ce que lui font les pouvoirs : ce qu'il pèse, le rayon de sa bulle, ce qu'il garde de sa chute en rebondissant, et le dernier rebond. */
    Object.assign(this, { poids: 1, bulle: 0, rebond: 0, aRebondi: 0 });
    /** Ce que dit la limite du décor contre laquelle on pousse, null sinon. */
    this.limite = null;
    /** Ce qui le ramène au sol : 1 sur Terre. */
    this.pesanteur = 1;
    /** Obstacles autour d'un vol : la liste ressert à chaque image. */
    this.proches = [];
  }

  placer({ x, y, z, cap, tangage }) {
    this.position.set(x, y, z);
    this.vitesse.set(0, 0, 0);
    this.lisseY = y;
    if (cap !== undefined) this.cap = cap;
    if (tangage !== undefined) this.tangage = tangage;
  }

  /** Si un meuble occupe la place, fait un pas de côté jusqu'au point libre le plus proche, au même niveau. */
  degager() {
    const { x, y, z } = this.position;
    if (!this.#touche(x, y, z)) return;
    for (let r = 0.25; r < 3.2; r += 0.2) {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
        const sol = this.collisions.sol(px, pz, y + 0.2, 0.2);
        if (sol === null || Math.abs(sol - y) > 0.25 || this.#touche(px, sol, pz)) continue;
        if (this.collisions.coupe(new Vector3(x, y + 1.9, z), new Vector3(px, y + 1.9, pz), 0)) continue;
        this.position.set(px, sol, pz);
        this.lisseY = sol;
        return;
      }
    }
  }

  /** Y a-t-il la place de s'y tenir debout ? */
  tient(x, y, z) {
    return this.#touche(x, y, z) === null;
  }

  #touche(x, y, z, sauf = null) {
    for (const b of this.collisions.autour(x - RAYON, x + RAYON, z - RAYON, z + RAYON)) {
      if (b !== sauf && b.x1 > x - RAYON && b.x0 < x + RAYON && b.z1 > z - RAYON && b.z0 < z + RAYON && b.y1 > y + 0.001 && b.y0 < y + TAILLE) return b;
    }
    return null;
  }

  #glisser(axe, distance) {
    const p = this.position;
    const essai = { x: p.x, z: p.z };
    essai[axe] += distance;
    const obstacle = this.#touche(essai.x, p.y, essai.z);
    if (!obstacle) {
      p[axe] = essai[axe];
      return;
    }
    // Tombé tout contre un bord, on peut y être entré de quelques centimètres : s'en éloigner reste toujours permis.
    const milieu = (obstacle[`${axe}0`] + obstacle[`${axe}1`]) / 2;
    if ((p[axe] - milieu) * distance > 0 && this.#touche(p.x, p.y, p.z) === obstacle && !this.#touche(essai.x, p.y, essai.z, obstacle)) {
      p[axe] = essai[axe];
      return;
    }
    // Petite marche : on monte dessus si la place est libre.
    const hauteur = obstacle.y1 - p.y;
    if (hauteur > 0 && hauteur <= MARCHE && (this.auSol || this.vitesse.y <= 0) && !this.#touche(essai.x, obstacle.y1, essai.z)) {
      p.y = obstacle.y1;
      p[axe] = essai[axe];
      return;
    }
    // Sinon on s'arrête contre l'obstacle.
    if (obstacle.dit) this.limite = obstacle.dit;
    const bord = distance > 0 ? obstacle[`${axe}0`] - RAYON - 0.0005 : obstacle[`${axe}1`] + RAYON + 0.0005;
    if ((bord - p[axe]) * distance >= 0 && Math.abs(bord - p[axe]) <= Math.abs(distance)) {
      const garde = p[axe];
      p[axe] = bord;
      if (this.#touche(p.x, p.y, p.z)) p[axe] = garde;
    }
    this.vitesse[axe] = 0;
  }

  /** commandes : { avant, cote } de -1 à 1, saut, course. */
  /** « elan » : tant de fois plus vite, après une bonne boisson. */
  avancer(dt, { avant = 0, cote = 0, saut = false, course = false, elan = 1 }) {
    this.limite = null;
    const force = Math.min(1, Math.hypot(avant, cote));
    if (force > 0.1) this.vise = null;
    if (this.vise) this.#suivre(dt);
    const allure = (course ? 5.4 : 3.5) * elan;
    const sin = Math.sin(this.cap);
    const cos = Math.cos(this.cap);
    // cap 0 regarde vers +z ; la droite du joueur est alors -x.
    const vx = (sin * avant - cos * cote) * allure;
    const vz = (cos * avant + sin * cote) * allure;
    const prise = 1 - Math.exp(-dt * (this.auSol ? 13 : 3.2));
    this.vitesse.x += (vx - this.vitesse.x) * prise;
    this.vitesse.z += (vz - this.vitesse.z) * prise;
    if (saut && this.auSol) {
      this.vitesse.y = SAUT;
      this.auSol = false;
      this.aSaute = true;
    }

    const pas = Math.max(1, Math.ceil((Math.hypot(this.vitesse.x, this.vitesse.z) * dt) / 0.12));
    for (let i = 0; i < pas; i += 1) {
      this.#glisser('x', (this.vitesse.x * dt) / pas);
      this.#glisser('z', (this.vitesse.z * dt) / pas);
    }

    this.vitesse.y = Math.max(-30, this.vitesse.y - GRAVITE * this.pesanteur * this.poids * dt);
    let y = this.position.y + this.vitesse.y * dt;
    const { x, z } = this.position;
    let porte = false;
    if (this.vitesse.y <= 0) {
      const sol = this.#sous(x, z, this.position.y, y);
      if (sol !== null) {
        y = sol;
        const chute = -this.vitesse.y;
        this.vitesse.y = 0;
        porte = true;
        if (this.rebond && chute > 3.5) {
          this.vitesse.y = Math.min(10, chute * this.rebond);
          this.aRebondi = chute;
          porte = false;
        }
      }
    } else {
      const plafond = this.#touche(x, y, z);
      if (plafond) {
        y = this.position.y;
        this.vitesse.y = 0;
      }
    }
    this.atterrit = porte && !this.auSol;
    this.auSol = porte;
    this.position.y = y;
    if (y < -20) this.placer({ x: 1.9, y: 3.3, z: -10.9 });

    // La vue lisse les marches et balance légèrement en marchant.
    this.lisseY = Math.abs(this.position.y - this.lisseY) > 0.9 ? this.position.y : MathUtils.lerp(this.lisseY, this.position.y, 1 - Math.exp(-dt * 16));
    const allureReelle = Math.hypot(this.vitesse.x, this.vitesse.z);
    if (this.auSol && allureReelle > 0.4) this.pas += dt * Math.min(5, 1.1 + allureReelle * 0.42) * force;
    const balance = this.auSol ? Math.min(1, allureReelle / 3.5) : 0;
    this.balance = MathUtils.lerp(this.balance ?? 0, balance, 1 - Math.exp(-dt * 8));
    this.yeux.set(x, this.lisseY + YEUX + Math.sin(this.pas * Math.PI * 2) * 0.022 * this.balance, z);
  }

  /**
   * En l'air, porté par un pouvoir. voulue : la vitesse où l'on va, prise : à quel point on y est vite.
   * On glisse le long des murs, on se hisse sur un bord de toit. Rend vrai quand les pieds touchent.
   */
  voler(dt, voulue, prise) {
    const { position: p, vitesse: v } = this;
    this.limite = null;
    v.lerp(voulue, 1 - Math.exp(-dt * prise));
    const [dx, dy, dz] = [v.x * dt, v.y * dt, v.z * dt];
    this.collisions.relever(Math.min(p.x, p.x + dx) - RAYON, Math.max(p.x, p.x + dx) + RAYON, Math.min(p.z, p.z + dz) - RAYON, Math.max(p.z, p.z + dz) + RAYON, this.proches);
    const pas = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.2));
    let porte = false;
    for (let i = 0; i < pas; i += 1) {
      for (let k = 0; k < 2; k += 1) {
        const axe = k ? 'z' : 'x';
        const avant = p[axe];
        p[axe] += (k ? dz : dx) / pas;
        const mur = this.#heurte(p);
        if (!mur) continue;
        p[axe] = avant;
        const haut = mur.y1 - p.y;
        // Le bord d'un toit à hauteur de poitrine : on passe par-dessus.
        if (haut > 0 && haut < 1.35) v.y = Math.max(v.y, 5.5);
        else v[axe] = 0;
      }
      const y = p.y;
      p.y += dy / pas;
      const plat = this.#heurte(p);
      if (!plat) continue;
      porte = dy < 0;
      p.y = porte && plat.y1 <= y + 0.02 ? plat.y1 : y;
      v.y = 0;
      break;
    }
    this.auSol = false;
    this.atterrit = false;
    this.lisseY = p.y;
    this.balance = 0;
    this.yeux.set(p.x, p.y + YEUX, p.z);
    return porte;
  }

  /** Le premier obstacle parmi ceux relevés pour ce vol. */
  #heurte({ x, y, z }) {
    for (const b of this.proches) if (b.x1 > x - RAYON && b.x0 < x + RAYON && b.z1 > z - RAYON && b.z0 < z + RAYON && b.y1 > y + 0.001 && b.y0 < y + TAILLE) return b;
    return null;
  }

  /** Sol le plus haut entre l'ancienne et la nouvelle hauteur, avec un peu de tolérance pour descendre les marches. */
  #sous(x, z, avant, apres) {
    const r = RAYON - 0.03;
    let sol = null;
    const tolerance = this.auSol ? MARCHE : 0;
    for (const b of this.collisions.autour(x - r, x + r, z - r, z + r)) {
      if (b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r && b.y1 <= avant + 0.01 && b.y1 >= apres - tolerance && (sol === null || b.y1 > sol)) sol = b.y1;
    }
    return sol;
  }

  /** Tourne doucement la vue vers un point, sauf si le joueur bouge entre-temps. */
  viser({ x, y, z }) {
    this.vise = { x, y, z };
  }

  #suivre(dt) {
    const [dx, dy, dz] = [this.vise.x - this.yeux.x, this.vise.y - this.yeux.y, this.vise.z - this.yeux.z];
    const dCap = MathUtils.euclideanModulo(Math.atan2(dx, dz) - this.cap + Math.PI, Math.PI * 2) - Math.PI;
    const dTangage = Math.atan2(dy, Math.hypot(dx, dz)) - this.tangage;
    const k = 1 - Math.exp(-dt * 10);
    this.cap += dCap * k;
    this.tangage += dTangage * k;
    if (Math.hypot(dCap, dTangage) < 0.008) this.vise = null;
  }

  tourner(dCap, dTangage) {
    if (Math.abs(dCap) + Math.abs(dTangage) > 0.004) this.vise = null;
    this.cap = MathUtils.euclideanModulo(this.cap + dCap + Math.PI, Math.PI * 2) - Math.PI;
    this.tangage = MathUtils.clamp(this.tangage + dTangage, -1.45, 1.45);
  }

  /** Direction du regard. */
  regard(sortie = new Vector3()) {
    const c = Math.cos(this.tangage);
    return sortie.set(Math.sin(this.cap) * c, Math.sin(this.tangage), Math.cos(this.cap) * c);
  }
}
