import { InstancedMesh, Matrix4, Mesh, PlaneGeometry, Sphere, Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { Terrain } from '../../logique/terrain.js';
import { APPART, dansAppart, EMPLACEMENTS, FRIGO, PORTE, relief } from '../plan.js';
import { ECHELLE_PC } from '../machines3d.js';
import { BOITIER } from '../objets.js';
import { tailleColis } from '../portables3d.js';
import { corpsChat } from './corps.js';
import { Esprit } from './esprit.js';
import { habiller, matierePelage } from './pelage.js';
import { marcher, POSES } from './poses.js';
import { N, ossature, TAILLE } from './squelette.js';

/** Les chats de l'appartement : leur corps à l'écran, et ce qu'ils savent de la pièce. */

const SOL = APPART.y;
/** Couches de poils selon la distance à l'œil. */
const COUCHES = [[1.3, 14], [2.4, 11], [4.5, 8], [Infinity, 5]];
const COUCHES_MAX = 14;
/** Vitesse à laquelle le corps rejoint une pose. */
const SOUPLESSE = { marche: 13, vol: 11, tapi: 10, calin: 5, toilette: 5, boule: 2.6, pain: 3.2, assis: 4.6, etire: 3.4, debout: 5.5, manger: 4.5 };
const VOLUME = new Sphere(new Vector3(0, 0.2, 0), 0.55);

const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const borner = (v, a, b) => Math.min(b, Math.max(a, v));

/** Endroits où un chat aime grimper, meubles compris. envie : combien il aime. etroit : il s'y couche, sans se rouler en boule. */
const FIXES = [
  { cle: 'lit-pieds', x: -2.6, y: SOL + 0.5, z: -9.95, cap: 0.6, envie: 1.6, lit: true },
  { cle: 'lit-milieu', x: -2.95, y: SOL + 0.5, z: -9.3, cap: 0.3, envie: 1 },
  { cle: 'canape-1', x: 2.74, y: SOL + 0.53, z: -9.36, cap: -1.75, envie: 1.5 },
  { cle: 'canape-2', x: 2.74, y: SOL + 0.53, z: -8.74, cap: -1.35, envie: 1.2 },
  { cle: 'bureau', x: 0.27, y: SOL + 0.775, z: -7.84, cap: -2.5, envie: 1, vue: true, etroit: true },
  { cle: 'fenetre', x: 1.35, y: SOL + 0.722, z: -7.262, cap: -Math.PI / 2, envie: 0.9, vue: true, etroit: true },
  { cle: 'frigo', x: FRIGO.x, y: SOL + FRIGO.h, z: -13.1, cap: 0.3, envie: 0.7 },
];

class Vue {
  constructor(parent, matieres) {
    this.matiere = matierePelage('roux');
    this.corps = new InstancedMesh(corpsChat(), this.matiere, COUCHES_MAX);
    const un = new Matrix4();
    for (let i = 0; i < COUCHES_MAX; i += 1) this.corps.setMatrixAt(i, un);
    this.corps.boundingSphere = VOLUME;
    this.corps.receiveShadow = true;
    this.ombre = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), matieres.ombrePied);
    parent.add(this.corps, this.ombre);
    this.pose = new Float32Array(POSES.assis);
    this.cible = new Float32Array(TAILLE);
    this.temps = 0;
    this.regard = { x: 0, y: 0 };
    this.humeur = 0;
    this.clin = 2;
    this.autour = { x: 0, y: 0, z: 0, reste: 0 };
    this.oreille = { reste: 1, cote: 0 };
    this.epaisseur = 0;
    this.visible = false;
  }

  set visible(oui) {
    this.corps.visible = oui;
    this.ombre.visible = oui;
  }

  get visible() {
    return this.corps.visible;
  }

  /** Point que regarde le chat, dans le monde, ou null. */
  #point(e, joueur, dt) {
    const { autour } = this;
    if (e.regarde && typeof e.regarde === 'object') return e.regarde;
    if (e.regarde === 'joueur') return joueur.yeux;
    if (e.regarde === 'porte') return { x: PORTE.x, y: SOL + 1, z: (PORTE.de + PORTE.a) / 2 };
    if (e.regarde !== 'autour' && e.regarde !== 'dehors') return null;
    autour.reste -= dt;
    if (autour.reste <= 0) {
      autour.reste = 0.9 + Math.random() * 2.4;
      if (e.regarde === 'dehors') Object.assign(autour, { x: e.x - 6 + Math.random() * 12, y: 0.4 + Math.random() * 4, z: 0 });
      else {
        const cap = e.cap + (Math.random() - 0.5) * 2.2;
        Object.assign(autour, { x: e.x + Math.sin(cap) * 2, y: e.y + Math.random() * 0.9, z: e.z + Math.cos(cap) * 2 });
      }
    }
    return autour;
  }

  /** epaisseur : celle du tapis sous ses pattes. */
  avancer(dt, e, joueur, camera, epaisseur) {
    this.temps += dt;
    this.epaisseur += (epaisseur - this.epaisseur) * Math.min(1, dt * 14);
    const sol = e.y + this.epaisseur;
    const { pose, cible, temps } = this;
    this.humeur += ((e.pose === 'marche' ? e.humeur : 0) - this.humeur) * Math.min(1, dt * 3);
    if (e.pose === 'marche') marcher(cible, e.phase, e.v, this.humeur);
    else cible.set(POSES[e.pose] ?? POSES.assis);
    if (e.bond) {
      // Le corps suit la courbe du saut : pattes arrière tendues au départ, pattes avant tendues à l'arrivée.
      const { pente, k } = e.bond;
      cible[N.bassin] -= pente * 0.62;
      cible[N.avantGZ] += (k - 0.45) * 0.09;
      cible[N.avantDZ] += (k - 0.45) * 0.09;
      cible[N.arriereGZ] += (k - 0.35) * 0.16;
      cible[N.arriereDZ] += (k - 0.35) * 0.16;
      cible[N.arriereGP] -= k * 1.1;
      cible[N.arriereDP] -= k * 1.1;
    }
    const souplesse = Math.min(1, dt * (SOUPLESSE[e.pose] ?? 5));
    for (let i = 0; i < TAILLE; i += 1) pose[i] += (cible[i] - pose[i]) * souplesse;
    cible.set(pose);

    // Par-dessus la pose : ce qui vit tout le temps.
    const dort = e.dort;
    const souffle = Math.sin(temps * (dort ? 1.5 : 2.6));
    cible[N.y] += souffle * 0.0012;
    cible[N.courbe] += e.virage;
    cible[N.couY] += e.virage * 0.7;
    const queue = e.regarde === 'dehors' ? 0.5 : dort ? 0.05 : 0.22;
    cible[N.qCote] += Math.sin(temps * 1.25) * queue * 0.6;
    cible[N.qBout] += Math.sin(temps * 1.25 - 1) * queue * 1.6;
    this.oreille.reste -= dt;
    if (this.oreille.reste < 0) Object.assign(this.oreille, { reste: 0.5 + Math.random() * 4, cote: (Math.random() - 0.5) * 1.6 });
    cible[N.oreillesCote] += this.oreille.cote * Math.max(0, Math.min(1, this.oreille.reste * 6)) * (dort ? 0.4 : 1);
    if (e.pose === 'manger') cible[N.teteX] += Math.sin(temps * 8.5) * 0.06;
    if (e.pose === 'toilette') {
      cible[N.couX] += Math.sin(temps * 7) * 0.09;
      cible[N.avantGY] += Math.sin(temps * 7 + 1) * 0.012;
    }

    // Tête et yeux vers ce qui l'intéresse
    const p = e.caline || dort ? null : this.#point(e, joueur, dt);
    let [lacet, tangage] = [0, 0];
    if (p) {
      const [dx, dy, dz] = [p.x - e.x - Math.sin(e.cap) * 0.14, p.y - e.y - 0.26, p.z - e.z - Math.cos(e.cap) * 0.14];
      lacet = borner(tour(Math.atan2(dx, dz) - e.cap), -1.35, 1.35);
      tangage = borner(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.85);
    }
    const { regard } = this;
    const [ax, ay] = [lacet - regard.x, tangage - regard.y];
    regard.x += ax * Math.min(1, dt * 6);
    regard.y += ay * Math.min(1, dt * 6);
    cible[N.couY] += regard.x * 0.45;
    cible[N.teteY] += regard.x * 0.55;
    cible[N.couX] -= regard.y * 0.35;
    cible[N.teteX] -= regard.y * 0.6;

    // La main qui passe, de la tête à la queue
    const { pelage: u } = this.matiere.userData;
    if (e.caline) {
      const t = (temps * 0.62) % 1;
      const force = Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.6 || 0;
      u.uMain.value.set(0.27 - t * 0.48, force);
      const croupe = Math.exp(-(((t - 0.78) / 0.16) ** 2));
      cible[N.y] += e.pose === 'calin' ? croupe * 0.014 : 0;
      cible[N.bassin] += croupe * 0.1;
      cible[N.teteX] -= Math.exp(-(((t - 0.12) / 0.14) ** 2)) * 0.22;
      cible[N.teteZ] += Math.sin(temps * 1.9) * 0.16;
      cible[N.couY] += Math.sin(temps * 0.95) * 0.12;
    } else u.uMain.value.y *= Math.exp(-dt * 8);

    // Il cligne des yeux, et doucement quand il est bien.
    this.clin -= dt;
    if (this.clin < -0.16) this.clin = 2.5 + Math.random() * 4;
    const ferme = Math.max(e.paupieres, this.clin < 0 ? 1 : 0);
    this.paupieres = (this.paupieres ?? 0) + (ferme - (this.paupieres ?? 0)) * Math.min(1, dt * (this.clin < 0 ? 30 : 7));
    cible[N.paupieres] = this.paupieres;

    ossature(cible, u.uOs.value);
    u.uRegard.value.x = borner(ax * 0.9, -1, 1) * 0.6;
    u.uRegard.value.y = borner(ay * 0.9, -1, 1) * 0.5;
    u.uGonfle.value = 1 + souffle * (dort ? 0.05 : 0.02);

    this.corps.position.set(e.x, sol, e.z);
    this.corps.rotation.y = e.cap;
    const distance = Math.hypot(camera.position.x - e.x, camera.position.y - e.y - 0.15, camera.position.z - e.z);
    this.corps.count = COUCHES.find(([d]) => distance < d)[1];
    u.uCouches.value = this.corps.count;

    // Son ombre reste au sol pendant qu'il saute.
    const haut = e.bond ? Math.max(0, e.y - SOL) : 0;
    const couche = e.pose === 'boule';
    this.ombre.position.set(e.x, (e.bond ? SOL + this.epaisseur : sol) + 0.004, e.z);
    this.ombre.rotation.y = e.cap;
    const large = (couche ? 0.42 : 0.24) * (1 + haut * 0.4);
    this.ombre.scale.set(large, 1, (couche ? 0.42 : 0.5) * (1 + haut * 0.4));
    this.ombre.visible = this.corps.visible && haut < 1.4;
  }
}

export class Chats3D {
  /** dire(nom, chat) : un miaulement, un ronron, une réception. */
  constructor({ parent, partie, matieres, collisions, dire = () => {} }) {
    Object.assign(this, { partie, collisions, dire });
    this.vues = Array.from({ length: CONFIG.chats.max }, () => new Vue(parent, matieres));
    this.liste = [];
    this.terrain = new Terrain({ ...APPART, y: SOL }, { rayon: 0.11, haut: 0.3 });
    this.joueur = { x: 0, y: 0, z: 0, yeux: new Vector3(), bouge: false, allonge: false, repas: false };
    this.present = false;
    this.absence = 99;
    partie.sur('chat', ({ id, place }) => {
      this.#accorder();
      const c = this.liste.find((q) => q.id === id);
      if (c && place) this.#sortir(c, place);
    });
    partie.sur('nouvelle-partie', () => this.#accorder());
    this.#accorder();
  }

  /** Autant de chats à l'écran que dans la partie. */
  #accorder() {
    const { chats } = this.partie.etat;
    this.liste = this.liste.filter((c) => chats.includes(c.id));
    for (const id of chats) {
      if (this.liste.some((c) => c.id === id)) continue;
      const vue = this.vues.find((v) => !this.liste.some((c) => c.vue === v));
      if (!vue) break;
      const infos = CONFIG.chats.liste[id];
      habiller(vue.matiere, infos.robe);
      const c = { id, vue };
      c.esprit = new Esprit({ monde: this.#monde(c), caractere: infos.gouts, dire: (nom) => this.dire(nom, c) });
      this.liste.push(c);
      c.esprit.sinstaller();
    }
    for (const v of this.vues) v.visible = this.liste.some((c) => c.vue === v);
  }

  /** La caisse s'ouvre : il en sort d'un petit bond, et regarde où il est. */
  #sortir({ esprit }, { x, z, cap }) {
    esprit.placer({ x, y: SOL, z, cap });
    const p = this.#carte().proche(x + Math.sin(cap) * 0.7, z + Math.cos(cap) * 0.7, 1.5) ?? { x, z };
    esprit.plan = [
      { quoi: 'rester', pose: 'tapi', duree: 1.1, regarder: 'autour' }, { quoi: 'sauter', x: p.x, y: SOL, z: p.z, sur: null },
      { quoi: 'rester', pose: 'debout', duree: 1.6, regarder: 'autour' }, { quoi: 'dire', nom: 'miaou' }, { quoi: 'rester', pose: 'assis', duree: 3, regarder: 'joueur' },
    ];
  }

  /** La grille, avec les meubles d'aujourd'hui et l'autre chat s'il est posé par terre. */
  #carte(sauf = null) {
    const { x0, x1, z0, z1 } = APPART;
    const boites = [...this.collisions.autour(x0, x1, z0, z1)];
    for (const { esprit: e } of this.liste) if (e !== sauf && !e.sur && e.v === 0) boites.push({ x0: e.x - 0.12, x1: e.x + 0.12, z0: e.z - 0.12, z1: e.z + 0.12, y0: SOL, y1: SOL + 0.3 });
    return this.terrain.poser(boites);
  }

  /** Hauteur des tapis à cet endroit. */
  #tapis(x, z) {
    let h = relief(x, z);
    for (const d of this.partie.etat.deco) {
      const { plat, taille } = CONFIG.deco[d.modele];
      if (plat && Math.hypot(d.x - x, d.z - z) < taille[0] / 2) h = Math.max(h, relief(d.x, d.z, taille[0] * 0.42) + taille[1]);
    }
    return h;
  }

  #colis() {
    return this.partie.etat.colis.filter((c) => !c.nu && dansAppart(c) && c.y < SOL + 0.1).map((c) => ({ cle: `colis-${c.id}`, x: c.x, z: c.z, y: c.y + tailleColis(c.articles)[1], cap: c.cap ?? 0 }));
  }

  #perchoirs(moi) {
    const { etat } = this.partie;
    const liste = [...FIXES];
    etat.lieux.appart.emplacements.forEach(({ machine }, i) => {
      if (!machine) return;
      const { x, y, z } = EMPLACEMENTS.appart[i];
      // Un PC allumé, c'est chaud : sa place préférée.
      liste.push({ cle: `pc-${i}`, x, y: y + BOITIER.h * ECHELLE_PC + 0.012, z, cap: i % 2 ? Math.PI / 2 : -Math.PI / 2, envie: machine.marche ? 2.6 : 0.5, etroit: true });
    });
    for (const d of etat.deco) {
      for (const [i, [x, y, z, cap = 0, envie = 1.3]] of (CONFIG.deco[d.modele].perchoirs ?? []).entries()) {
        const [s, c] = [Math.sin(d.cap), Math.cos(d.cap)];
        const plat = CONFIG.deco[d.modele].plat ? relief(d.x, d.z, CONFIG.deco[d.modele].taille[0] * 0.42) : 0;
        liste.push({ cle: `deco-${d.id}-${i}`, x: d.x + x * c + z * s, y: d.y + y + plat, z: d.z - x * s + z * c, cap: d.cap + cap, envie });
      }
    }
    for (const c of this.#colis()) liste.push({ ...c, envie: 0.8, etroit: true });
    // Pas là où un objet est posé, ni là où dort l'autre chat.
    const objets = [...etat.deco.filter((d) => !d.mur), ...etat.pieces];
    return liste.filter((p) => !objets.some((o) => Math.abs(o.y - p.y) < 0.12 && Math.hypot(o.x - p.x, o.z - p.z) < 0.24)
      && !this.liste.some(({ esprit: e }) => e !== moi && Math.abs(e.y - p.y) < 0.3 && Math.hypot(e.x - p.x, e.z - p.z) < 0.4));
  }

  #monde(c) {
    const { joueur, partie } = this;
    return {
      sol: SOL,
      joueur,
      frigo: { x: FRIGO.x, z: -12.5 },
      get heure() { return partie.etat.heure % 24; },
      terrain: () => this.#carte(c.esprit),
      perchoirs: () => this.#perchoirs(c.esprit),
      colis: () => this.#colis(),
      gamelles: () => partie.etat.deco.filter((d) => CONFIG.deco[d.modele].repasChat),
    };
  }

  /** Ce qu'on peut viser. */
  cibles() {
    return this.liste.map(({ id, esprit: e }) => ({ id, nom: CONFIG.chats.liste[id].nom, dort: e.dort, x: e.x + Math.sin(e.cap) * 0.05, y: e.y + (e.pose === 'boule' || e.pose === 'pain' ? 0.1 : 0.2), z: e.z + Math.cos(e.cap) * 0.05, rayon: 0.2 }));
  }

  get(id) {
    return this.liste.find((c) => c.id === id);
  }

  /** Un chat content à côté de soi se fait entendre : de 0 à 1. */
  ronron({ x, y, z }) {
    if (!this.present) return 0;
    return Math.max(0, ...this.liste.map(({ esprit: e }) => (e.dort || e.pose === 'calin' ? 0.55 * Math.max(0, 1 - Math.hypot(x - e.x, y - e.y, z - e.z) / 1.5) : 0)));
  }

  /** On entend quelque chose : 'frigo', 'sonnette'. */
  entendre(nom) {
    if (this.present) for (const { esprit } of this.liste) esprit[nom]();
  }

  /**
   * joueur : { position, yeux, vitesse } ; chezSoi : il est dans l'appartement ; visible : l'appartement se voit.
   */
  avancer(dt, { joueur, camera, chezSoi, visible, allonge, repas }) {
    if (!this.liste.length) return;
    const j = this.joueur;
    Object.assign(j, { x: joueur.position.x, y: joueur.position.y, z: joueur.position.z, allonge, repas, bouge: Math.hypot(joueur.vitesse.x, joueur.vitesse.z) > 0.4 });
    j.yeux.copy(camera.position);
    if (chezSoi && !this.present) {
      for (const { esprit } of this.liste) {
        // Après un moment dehors, on le retrouve ailleurs.
        if (this.absence > 45) esprit.sinstaller();
        if (this.absence > 12) esprit.accueillir();
      }
    }
    this.present = chezSoi;
    this.absence = chezSoi ? 0 : this.absence + dt;
    if (!visible) return;
    for (const { esprit, vue } of this.liste) {
      esprit.avancer(dt);
      vue.avancer(dt, esprit, j, camera, esprit.sur ? 0 : this.#tapis(esprit.x, esprit.z));
    }
  }
}
