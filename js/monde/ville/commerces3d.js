import { MathUtils, Vector3 } from '../../lib/three.js';
import { atelier, finir, libre } from '../pieces/atelier.js';
import { AMBIANCE } from '../matieres.js';
import { COMMERCES } from '../plan.js';
import { EcranValeur } from './ecran-valeur.js';
import { membre } from '../surfaces.js';
import { DEMI, LAITON } from './commun.js';
import { imprimesVille } from './imprimes.js';
import { installerMarche } from './marche/marchands.js';
import { FLOTTIN } from '../../textes-pouvoirs.js';

/** Ce qui bouge dans les commerces : la porte qui s'ouvre devant le client, et ceux qui y travaillent. */

/** À cette distance de la porte, elle s'ouvre. */
const APPROCHE = 1.75;

/** Porte vitrée, gonds en x = 0, battant vers « sens » (+1 ou -1). La rue est du côté « vers » sur z. */
function porteVitree({ l, h }, { teinte, vers, cloche }, sens) {
  const c = atelier();
  const bois = (x, y, z, a, b, p, t = teinte) => c.boite('laque', sens * x, y, z, a, b, p, libre({ teinte: t, arrondi: 0.006 }));
  const large = l - 0.012;
  for (const x of [0.055, large - 0.055]) bois(x, 0.012, 0, 0.11, h - 0.02, 0.052);
  bois(large / 2, 0.012, 0, large, 0.3, 0.052);
  bois(large / 2, h - 0.13, 0, large, 0.12, 0.052);
  bois(large / 2, 0.7, 0, large - 0.18, 0.05, 0.05);
  if (cloche) for (const z of [-0.028, 0.028]) bois(large / 2, 0.07, z, large - 0.24, 0.19, 0.012, '#2d606b');
  c.panneau('vitrine', sens * (large / 2), (0.31 + h - 0.13) / 2, 0, large - 0.2, h - 0.44, { ry: Math.PI });
  // Longue poignée de laiton des deux côtés, plaque de propreté
  for (const z of [-1, 1]) {
    c.forme('metal', membre([sens * (large - 0.075), 0.86, z * 0.075], [sens * (large - 0.075), 1.32, z * 0.075], [0.011, 0.011], { cotes: 10, rangs: 1 }), 0, 0, 0, { teinte: LAITON });
    for (const y of [0.9, 1.28]) c.forme('metal', membre([sens * (large - 0.075), y, z * 0.026], [sens * (large - 0.075), y, z * 0.075], [0.008, 0.008], { cotes: 8, rangs: 1 }), 0, 0, 0, { teinte: LAITON });
    c.boite('metal', sens * (large / 2), 0.03, z * 0.0295, large - 0.14, 0.035, 0.003, libre({ teinte: LAITON }));
  }
  // Pancarte pendue à son fil
  if (cloche) {
    c.boite('peint', sens * (large / 2), 1.47, vers * 0.018, 0.27, 0.125, 0.006, libre({ teinte: '#2f5a45' }));
    c.forme('imprimeVille', imprimesVille().plan('ouvert', { l: 0.262 }), sens * (large / 2), 1.5325, vers * 0.0218, { ry: vers > 0 ? 0 : Math.PI, uvMonde: false });
    for (const s of [-1, 1]) c.forme('metalSombre', membre([sens * (large / 2) + s * 0.1, 1.595, vers * 0.016], [sens * (large / 2), 1.73, vers * 0.012], [0.0014, 0.0014], { cotes: 4, rangs: 1 }), 0, 0, 0, { teinte: '#1f2428' });
  }
  for (const y of [0.25, 1.1, h - 0.3]) c.cylindre('metal', 0, y, 0.022, 0.009, 0.1, libre({ teinte: LAITON, segments: 10 }));
  return finir(c);
}

/** Clochette au-dessus de la porte, côté magasin. */
function clochette() {
  const c = atelier();
  c.forme('metalSombre', membre([0, 0, 0], [0, 0.03, 0.11], [0.004, 0.003], { cotes: 6, rangs: 3 }), 0, 0, 0, { teinte: '#1f2428' });
  c.tour('metal', 0, -0.045, 0.11, [[0.038, 0], [0.035, 0.008], [0.024, 0.03], [0.017, 0.055], [0.008, 0.066], [0, 0.068]], { teinte: LAITON, segments: 20 });
  c.sphere('metal', 0, -0.045, 0.11, 0.0085, { teinte: LAITON, segments: 8 });
  return finir(c);
}

export class Commerces3D {
  /** gens : les habitants. surPorte(id, cloche) : la porte s'ouvre. surParole(point, phrase) : quelqu'un parle. */
  constructor({ scene, gens, visibilite, partie, surPorte, surParole }) {
    Object.assign(this, { visibilite, partie, surPorte, surParole });
    this.temps = 0;
    this.portes = Object.entries(COMMERCES).map(([id, k]) => {
      const sens = -k.porte.gond;
      const battant = porteVitree(k.porte, k, sens);
      battant.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = true; });
      battant.position.set(k.porte.x + (k.porte.gond * k.porte.l) / 2, 0, k.facade - k.vers * 0.07);
      const cloche = k.cloche ? clochette() : null;
      if (cloche) {
        cloche.position.set(k.porte.x - k.porte.gond * 0.18, k.porte.h + 0.06, k.facade - k.vers * 0.13);
        if (k.vers > 0) cloche.rotation.y = Math.PI;
        scene.add(cloche);
      }
      scene.add(battant);
      return { id, k, battant, cloche, sens: sens * k.vers, ouverte: false, angle: 0, tinte: 0 };
    });
    this.#boulangerie(gens);
    this.#composants(gens);
    this.#horizon(gens);
    this.#flottin(gens);
    const marche = installerMarche(gens);
    Object.assign(this.vendeurs, marche.vendeurs);
    this.equipe.push(...marche.equipe);
    this.ecran = new EcranValeur(COMMERCES.horizon.ecran, partie);
    scene.add(this.ecran.maille);
  }

  #horizon(gens) {
    const modeles = {
      claire: { tenue: ['chignon', 'veste', 'lunettes'], couleurs: { haut: '#2c4a63', bas: '#23303f', cheveux: '#6d4128', accent: '#c9d6de', peau: '#f0c6a4', chaussures: '#23303f' }, taille: 0.99 },
      idriss: { tenue: ['court', 'barbe'], couleurs: { haut: '#e2ab3f', bas: '#2e3440', cheveux: '#1c1613', peau: '#b57a52', chaussures: '#f1efe9' }, taille: 1.03 },
      viktor: { tenue: ['court', 'moustache', 'veste'], couleurs: { haut: '#3a3d42', bas: '#3a3d42', cheveux: '#d3d0ca', accent: '#a63a2e', peau: '#efc3a4', chaussures: '#1c1a1c' }, taille: 1.05 },
    };
    this.investisseurs = {};
    for (const [qui, { attitude, ...place }] of Object.entries(COMMERCES.horizon.gens)) {
      const p = gens.ajouter(modeles[qui]);
      Object.assign(p, place, { attitude, repos: attitude, base: place.cap, lieu: 'horizon' });
      this.investisseurs[qui] = p;
      this.equipe.push(p);
    }
  }

  /** Ils lèvent les yeux quand on s'approche, et Viktor boit son café. */
  #recevoir(dt, position, yeux, dedans, interlocuteur) {
    const { claire, viktor } = this.investisseurs;
    if (dedans && !this.accueilli) {
      this.accueilli = true;
      this.#dire(claire, 'Bonjour ! Entre, on ne mord pas.');
    } else if (!dedans && Math.hypot(position.x - claire.x, position.z - claire.z) > 14) this.accueilli = false;
    for (const [qui, p] of Object.entries(this.investisseurs)) {
      const d = Math.hypot(position.x - p.x, position.z - p.z);
      p.regarde = dedans && d < (qui === 'claire' ? 7 : 4) ? yeux : null;
    }
    viktor.attitude = interlocuteur === 'viktor' ? 'parler' : (this.temps + 2) % 11 < 2.6 ? 'boire' : 'debout';
    // Debout, il se tourne vers celui qui lui parle.
    const vise = interlocuteur === 'viktor' ? Math.atan2(position.x - viktor.x, position.z - viktor.z) : viktor.base;
    viktor.cap += (MathUtils.euclideanModulo(vise - viktor.cap + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, dt * 5);
  }

  #boulangerie(gens) {
    const { accueil } = COMMERCES.boulangerie;
    const martin = gens.ajouter({ tenue: ['court', 'calot', 'moustache', 'tablier'], couleurs: { haut: '#f3f0ea', manche: '#f3f0ea', bas: '#39424d', cheveux: '#5a3b26', accent: '#24505a', peau: '#ecbb98' }, taille: 1.02 });
    Object.assign(martin, { x: accueil.x, z: accueil.z, cap: accueil.cap, attitude: 'comptoir', lieu: 'boulangerie' });
    const mitron = gens.ajouter({ tenue: ['chignon', 'calot', 'tablier'], couleurs: { haut: '#e9e4da', manche: '#d8a08a', bas: '#4c4f56', cheveux: '#2b1c17', accent: '#c9553a', peau: '#c98d68' }, taille: 0.97 });
    Object.assign(mitron, { x: -0.95, z: 11.02, cap: Math.PI, attitude: 'petrir', lieu: 'boulangerie' });
    const cliente = gens.ajouter({ tenue: ['boucles', 'lunettes', 'echarpe', 'jupe'], couleurs: { haut: '#8a5a7c', bas: '#4a4456', jambe: '#d9b49a', cheveux: '#d8d3cb', accent: '#e2ab3f', peau: '#f0c8ab', chaussures: '#5a3b2a' }, taille: 0.95 });
    Object.assign(cliente, { x: 8.6, y: 0.03, z: 8.86, cap: -DEMI, attitude: 'table', lieu: 'boulangerie' });
    this.vendeurs = { boulangerie: { personne: martin, accueil, axe: 'x', bornes: [2.7, 7.9], bonjour: 'Bonjour ! Servez-vous, touchez ce qui vous fait envie.', etat: 'attend', reste: 0, salue: false } };
    this.equipe = [martin, mitron, cliente];
  }

  #composants(gens) {
    const { accueil } = COMMERCES.composants;
    const sacha = gens.ajouter({ tenue: ['court', 'casquette', 'barbe', 'lunettes'], couleurs: { haut: '#23272b', manche: '#23272b', bas: '#3a4048', cheveux: '#3a2418', accent: '#e2583e', peau: '#d9a27c', chaussures: '#f1efe9' }, taille: 1.03 });
    Object.assign(sacha, { x: accueil.x, z: accueil.z, cap: accueil.cap, attitude: 'comptoir', lieu: 'composants' });
    const curieuse = gens.ajouter({ tenue: ['long', 'sac'], couleurs: { haut: '#c9563c', bas: '#2f3a48', cheveux: '#1d1512', accent: '#e8e2d4', peau: '#a86f4c', chaussures: '#e9e4da' }, taille: 0.96 });
    Object.assign(curieuse, { x: -15.55, z: 11.9, cap: -DEMI + 0.1, attitude: 'debout', lieu: 'composants' });
    this.vendeurs.composants = { personne: sacha, accueil, axe: 'z', bornes: [accueil.de, accueil.a], bonjour: 'Salut ! Tout est branché, tout se touche. Fais comme chez toi.', etat: 'attend', reste: 0, salue: false };
    this.equipe.push(sacha, curieuse);
  }

  /** Il a renversé un bocal en 1987 : depuis, il ne touche plus terre. */
  #flottin(gens) {
    const { accueil } = COMMERCES.flottin;
    const flottin = gens.ajouter({ tenue: ['boucles', 'lunettes', 'moustache', 'veste', 'echarpe'], couleurs: { haut: '#6b3f63', bas: '#3a4a52', cheveux: '#e9e4da', accent: '#e2ab3f', peau: '#efc3a4', chaussures: '#8a5a36' }, taille: 0.96 });
    Object.assign(flottin, { x: accueil.x, z: accueil.z, cap: accueil.cap, attitude: 'debout', lieu: 'flottin', vivre: (temps) => { flottin.y = 0.27 + 0.055 * Math.sin(temps * 1.25); } });
    this.vendeurs.flottin = { personne: flottin, accueil, axe: 'z', bornes: [accueil.de, accueil.a], repos: 'debout', bonjour: FLOTTIN.bonjour, etat: 'attend', reste: 0, salue: false };
    this.equipe.push(flottin);
  }

  /** Le vendeur tend ce qu'on vient d'acheter. */
  servir(ou, phrase) {
    const v = this.vendeurs[ou];
    v.etat = 'sert';
    v.reste = 1.5;
    this.#dire(v.personne, phrase);
  }

  #dire(personne, phrase, duree = 3) {
    personne.parle = true;
    personne.silence = this.temps + Math.min(duree, 1.6);
    this.surParole?.(personne, phrase, duree);
  }

  /** ici : commerce ou étal où se trouve le joueur, ou null. interlocuteur : l'investisseur à qui il parle, ou null. */
  avancer(dt, joueur, ici, interlocuteur = null) {
    this.temps += dt;
    const { position, yeux } = joueur;
    for (const p of this.portes) {
      const { k } = p;
      const dx = position.x - k.porte.x;
      const dz = position.z - k.facade;
      const ouvre = position.y < 1.5 && Math.hypot(dx, dz) < APPROCHE;
      if (ouvre && !p.ouverte) {
        p.tinte = 1;
        this.surPorte?.(p.id, Boolean(p.cloche));
      }
      p.ouverte = ouvre;
      p.angle += ((ouvre ? 1.62 : 0) - p.angle) * Math.min(1, dt * (ouvre ? 8 : 4));
      p.battant.rotation.y = p.sens * p.angle;
      p.tinte = Math.max(0, p.tinte - dt / 1.6);
      p.battant.visible = Math.hypot(dx, dz) < 60;
      if (!p.cloche) continue;
      p.cloche.rotation.z = Math.sin(this.temps * 26) * 0.34 * p.tinte ** 2;
      p.cloche.visible = this.visibilite.montre(p.id);
    }
    for (const p of this.equipe) {
      p.visible = this.visibilite.montre(p.lieu);
      // Du trottoir, la nuit, on les voit dans la lumière de leur boutique.
      p.eclat = ici === p.lieu ? 0 : 0.42 * AMBIANCE.uNuit.value;
      if (p.silence !== undefined && this.temps > p.silence) p.parle = false;
      p.vivre?.(this.temps);
    }
    for (const [id, v] of Object.entries(this.vendeurs)) if (v.personne.visible) this.#tenir(v, dt, position, yeux, ici === id);
    const bureaux = this.visibilite.montre('horizon');
    if (bureaux) this.#recevoir(dt, position, yeux, ici === 'horizon', interlocuteur);
    this.ecran.avancer(dt, bureaux);
  }

  /** Un vendeur suit son client le long du comptoir, le salue et le sert. */
  #tenir(v, dt, position, yeux, dedans) {
    const { personne: p, accueil, axe, bornes } = v;
    const distance = Math.hypot(position.x - p.x, position.z - p.z);
    p.regarde = distance < 9 ? yeux : null;
    v.reste = Math.max(0, v.reste - dt);
    if (dedans && !v.salue) {
      v.salue = true;
      v.etat = 'salue';
      v.reste = 1.7;
      this.#dire(p, v.bonjour, 4);
    } else if (!dedans && distance > 11) v.salue = false;
    if (v.reste <= 0) v.etat = 'attend';
    // Où se tenir : en face du client, sans bouger pour rien.
    const vise = dedans ? MathUtils.clamp(position[axe], ...bornes) : accueil[axe];
    const ecart = vise - p[axe];
    v.marche = Math.abs(ecart) > (v.marche ? 0.08 : 0.85) && v.etat === 'attend';
    const tourner = (cap) => {
      const d = MathUtils.euclideanModulo(cap - p.cap + Math.PI, Math.PI * 2) - Math.PI;
      p.cap += d * Math.min(1, dt * 7);
    };
    if (v.marche) {
      p.allure += (1.15 - p.allure) * Math.min(1, dt * 5);
      p[axe] += Math.sign(ecart) * Math.min(Math.abs(ecart), p.allure * dt);
      tourner(axe === 'x' ? Math.sign(ecart) * DEMI : ecart > 0 ? 0 : Math.PI);
    } else {
      p.allure = Math.max(0, p.allure - dt * 5);
      // De biais, il se tourne un peu vers son client.
      const vers = Math.atan2(position.x - p.x, position.z - p.z);
      const biais = MathUtils.euclideanModulo(vers - accueil.cap + Math.PI, Math.PI * 2) - Math.PI;
      tourner(accueil.cap + (dedans ? MathUtils.clamp(biais, -0.5, 0.5) : 0));
      p.attitude = { attend: v.repos ?? 'comptoir', salue: 'saluer', sert: 'tendre' }[v.etat];
    }
  }
}

/** Point au-dessus de la tête d'une personne, pour ses paroles. */
export const auDessus = (p, sortie = new Vector3()) => sortie.set(p.x, p.y + (p.assis ? 1.42 : 1.86) * p.taille, p.z);
