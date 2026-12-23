import { MathUtils, Vector3 } from '../../lib/three.js';
import { atelier, finir, libre } from '../pieces/atelier.js';
import { COMMERCES } from '../plan.js';
import { membre } from '../surfaces.js';
import { imprimesVille } from './imprimes.js';

/** Ce qui bouge dans les commerces : la porte qui s'ouvre devant le client, et ceux qui y travaillent. */

const DEMI = Math.PI / 2;
const LAITON = '#d9ab58';
/** À cette distance de la porte, elle s'ouvre. */
const APPROCHE = 1.75;

/** Porte vitrée, gonds en x = 0, battant vers « sens » (+1 ou -1). Sa face avant regarde -z. */
function porteVitree({ l, h }, teinte, sens) {
  const c = atelier();
  const bois = (x, y, z, a, b, p, t = teinte) => c.boite('laque', sens * x, y, z, a, b, p, libre({ teinte: t, arrondi: 0.006 }));
  const large = l - 0.012;
  for (const x of [0.055, large - 0.055]) bois(x, 0.012, 0, 0.11, h - 0.02, 0.052);
  bois(large / 2, 0.012, 0, large, 0.3, 0.052);
  bois(large / 2, h - 0.13, 0, large, 0.12, 0.052);
  bois(large / 2, 0.7, 0, large - 0.18, 0.05, 0.05);
  for (const z of [-0.028, 0.028]) bois(large / 2, 0.07, z, large - 0.24, 0.19, 0.012, '#2d606b');
  c.panneau('vitrine', sens * (large / 2), (0.31 + h - 0.13) / 2, 0, large - 0.2, h - 0.44, { ry: Math.PI });
  // Longue poignée de laiton des deux côtés, plaque de propreté
  for (const z of [-1, 1]) {
    c.forme('metal', membre([sens * (large - 0.075), 0.86, z * 0.075], [sens * (large - 0.075), 1.32, z * 0.075], [0.011, 0.011], { cotes: 10, rangs: 1 }), 0, 0, 0, { teinte: LAITON });
    for (const y of [0.9, 1.28]) c.forme('metal', membre([sens * (large - 0.075), y, z * 0.026], [sens * (large - 0.075), y, z * 0.075], [0.008, 0.008], { cotes: 8, rangs: 1 }), 0, 0, 0, { teinte: LAITON });
    c.boite('metal', sens * (large / 2), 0.03, z * 0.0295, large - 0.14, 0.035, 0.003, libre({ teinte: LAITON }));
  }
  // Pancarte pendue à son fil
  c.boite('peint', sens * (large / 2), 1.47, -0.018, 0.27, 0.125, 0.006, libre({ teinte: '#2f5a45' }));
  c.forme('imprimeVille', imprimesVille().plan('ouvert', { l: 0.262 }), sens * (large / 2), 1.5325, -0.0218, { ry: Math.PI, uvMonde: false });
  for (const s of [-1, 1]) c.forme('metalSombre', membre([sens * (large / 2) + s * 0.1, 1.595, -0.016], [sens * (large / 2), 1.73, -0.012], [0.0014, 0.0014], { cotes: 4, rangs: 1 }), 0, 0, 0, { teinte: '#1f2428' });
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
  /** gens : les habitants. surPorte(id) : la porte s'ouvre. surParole(point, phrase) : quelqu'un parle. */
  constructor({ scene, gens, visibilite, surPorte, surParole }) {
    Object.assign(this, { visibilite, surPorte, surParole });
    this.temps = 0;
    this.portes = Object.entries(COMMERCES).map(([id, k]) => {
      const sens = -k.porte.gond;
      const battant = porteVitree(k.porte, k.teinte, sens);
      battant.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = true; });
      battant.position.set(k.porte.x + (k.porte.gond * k.porte.l) / 2, 0, k.facade - k.vers * 0.07);
      if (k.vers > 0) battant.rotation.y = 0;
      const cloche = clochette();
      cloche.position.set(k.porte.x - k.porte.gond * 0.18, k.porte.h + 0.06, k.facade - k.vers * 0.13);
      if (k.vers > 0) cloche.rotation.y = Math.PI;
      scene.add(battant, cloche);
      return { id, k, battant, cloche, sens: sens * k.vers, ouverte: false, angle: 0, tinte: 0 };
    });
    this.#boulangerie(gens);
  }

  #boulangerie(gens) {
    const { accueil } = COMMERCES.boulangerie;
    const martin = gens.ajouter({ tenue: ['court', 'calot', 'moustache', 'tablier'], couleurs: { haut: '#f3f0ea', manche: '#f3f0ea', bas: '#39424d', cheveux: '#5a3b26', accent: '#24505a', peau: '#ecbb98' }, taille: 1.02 });
    Object.assign(martin, { x: accueil.x, z: accueil.z, cap: accueil.cap, attitude: 'comptoir', lieu: 'boulangerie' });
    const mitron = gens.ajouter({ tenue: ['chignon', 'calot', 'tablier'], couleurs: { haut: '#e9e4da', manche: '#d8a08a', bas: '#4c4f56', cheveux: '#2b1c17', accent: '#c9553a', peau: '#c98d68' }, taille: 0.97 });
    Object.assign(mitron, { x: -0.95, z: 11.02, cap: Math.PI, attitude: 'petrir', lieu: 'boulangerie' });
    const cliente = gens.ajouter({ tenue: ['boucles', 'lunettes', 'echarpe', 'jupe'], couleurs: { haut: '#8a5a7c', bas: '#4a4456', jambe: '#d9b49a', cheveux: '#d8d3cb', accent: '#e2ab3f', peau: '#f0c8ab', chaussures: '#5a3b2a' }, taille: 0.95 });
    Object.assign(cliente, { x: 8.6, y: 0.03, z: 8.86, cap: -DEMI, attitude: 'table', lieu: 'boulangerie' });
    this.martin = { personne: martin, etat: 'attend', reste: 0, salue: false };
    this.figurants = [mitron, cliente];
    this.equipe = [martin, mitron, cliente];
  }

  /** Le boulanger tend ce qu'on vient d'acheter. */
  servir(phrase) {
    const { martin } = this;
    martin.etat = 'sert';
    martin.reste = 1.5;
    this.#dire(martin.personne, phrase);
  }

  #dire(personne, phrase, duree = 3) {
    personne.parle = true;
    personne.silence = this.temps + Math.min(duree, 1.6);
    this.surParole?.(personne, phrase, duree);
  }

  /** ici : commerce où se trouve le joueur, ou null. occupe : le joueur a les mains prises. */
  avancer(dt, joueur, ici) {
    this.temps += dt;
    const { position, yeux } = joueur;
    for (const p of this.portes) {
      const { k } = p;
      const dx = position.x - k.porte.x;
      const dz = position.z - k.facade;
      const ouvre = position.y < 1.5 && Math.hypot(dx, dz) < APPROCHE;
      if (ouvre && !p.ouverte) {
        p.tinte = 1;
        this.surPorte?.(p.id);
      }
      p.ouverte = ouvre;
      p.angle += ((ouvre ? 1.62 : 0) - p.angle) * Math.min(1, dt * (ouvre ? 8 : 4));
      p.battant.rotation.y = p.sens * p.angle;
      p.tinte = Math.max(0, p.tinte - dt / 1.6);
      p.cloche.rotation.z = Math.sin(this.temps * 26) * 0.34 * p.tinte ** 2;
      const vue = Math.hypot(dx, dz) < 60;
      p.battant.visible = vue;
      p.cloche.visible = this.visibilite.montre(p.id);
    }
    for (const p of this.equipe) {
      p.visible = this.visibilite.montre(p.lieu);
      if (p.silence !== undefined && this.temps > p.silence) p.parle = false;
    }
    if (this.martin.personne.visible) this.#tenir(dt, position, yeux, ici === 'boulangerie');
  }

  /** Le boulanger suit son client le long du comptoir, le salue et le sert. */
  #tenir(dt, position, yeux, dedans) {
    const { martin } = this;
    const { personne: p } = martin;
    const { accueil } = COMMERCES.boulangerie;
    const distance = Math.hypot(position.x - p.x, position.z - p.z);
    p.regarde = distance < 9 ? yeux : null;
    martin.reste = Math.max(0, martin.reste - dt);
    if (dedans && !martin.salue) {
      martin.salue = true;
      martin.etat = 'salue';
      martin.reste = 1.7;
      this.#dire(p, 'Bonjour ! Servez-vous, touchez ce qui vous fait envie.', 4);
    } else if (!dedans && distance > 11) martin.salue = false;
    if (martin.reste <= 0) martin.etat = 'attend';
    // Où se tenir : en face du client, sans passer devant la caisse pour rien.
    const vise = dedans ? MathUtils.clamp(position.x, 2.7, 7.9) : accueil.x;
    const ecart = vise - p.x;
    martin.marche = Math.abs(ecart) > (martin.marche ? 0.08 : 0.85) && martin.etat === 'attend';
    const tourner = (cap) => {
      const d = MathUtils.euclideanModulo(cap - p.cap + Math.PI, Math.PI * 2) - Math.PI;
      p.cap += d * Math.min(1, dt * 7);
    };
    if (martin.marche) {
      p.allure += (1.15 - p.allure) * Math.min(1, dt * 5);
      p.x += Math.sign(ecart) * Math.min(Math.abs(ecart), p.allure * dt);
      tourner(Math.sign(ecart) * DEMI);
    } else {
      p.allure = Math.max(0, p.allure - dt * 5);
      // De biais, il se tourne un peu vers son client.
      tourner(accueil.cap - (dedans ? MathUtils.clamp(Math.atan2(position.x - p.x, p.z - position.z), -0.5, 0.5) : 0));
      p.attitude = { attend: 'comptoir', salue: 'saluer', sert: 'tendre' }[martin.etat];
    }
  }
}

/** Point au-dessus de la tête d'une personne, pour ses paroles. */
export const auDessus = (p, sortie = new Vector3()) => sortie.set(p.x, p.y + (p.assis ? 1.42 : 1.86) * p.taille, p.z);
