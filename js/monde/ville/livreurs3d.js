import { Euler, Group, Quaternion, Vector3 } from '../../lib/three.js';
import { DU_LIVREUR } from '../../textes.js';
import { carton, tailleColis } from '../portables3d.js';
import { diable, PorteLaterale } from './vehicules/livraison3d.js';
import { ADRESSES, Tournees } from './tournees.js';

/** Les livreurs, vus : leur tenue, les colis dans leurs bras ou sur leur diable, la porte du fourgon, et ce qu'ils disent. */

const TENUE = { haut: '#d8452e', bas: '#2b3038', chaussures: '#f1efe9', accent: '#d8452e' };
/** Un livreur par adresse : on finit par les connaître. */
const EQUIPE = {
  appart: { tenue: ['court', 'casquette', 'barbe'], couleurs: { ...TENUE, peau: '#c98f63', cheveux: '#1f1714' }, taille: 1.0 },
  petitHangar: { tenue: ['chignon', 'casquette'], couleurs: { ...TENUE, peau: '#f0c6a4', cheveux: '#7a4a28' }, taille: 0.96 },
  moyenHangar: { tenue: ['court', 'casquette', 'lunettes'], couleurs: { ...TENUE, peau: '#7a4a30', cheveux: '#191311' }, taille: 1.03 },
  grandHangar: { tenue: ['court', 'casquette', 'moustache'], couleurs: { ...TENUE, peau: '#e2ad84', cheveux: '#8d8a86' }, taille: 1.0 },
};
/** Devant lui : où sont ses mains, où est la bavette du diable, et de combien il le penche en roulant. */
const [MAINS, BAVETTE, PENCHE] = [0.2, 1.0, 0.52];
/** Plus de trois colis empilés, il ne verrait plus rien. */
const PILE = 3;
const PORTEE_VOIX = 7;

const angles = new Euler();

export class Livreurs3D {
  /** surParole(personne, phrase, duree), surSonnette(lieu) */
  constructor({ scene, gens, partie, circulation, sons, surParole, surSonnette }) {
    Object.assign(this, { scene, partie, sons, surParole, surSonnette });
    /** Ceux qui traversent la rue : les voitures les laissent passer. */
    this.traversants = [];
    this.vues = new Map();
    this.portes = new Map();
    this.joueur = null;
    this.derniere = '';
    this.tournees = new Tournees({
      partie, circulation,
      creer: (lieu) => gens.ajouter(EQUIPE[lieu]),
      signaler: (nom, tournee) => this.#signal(nom, tournee),
    });
  }

  /** Une commande est en route, ou quelqu'un la porte : la rue doit vivre, même si personne ne la voit. */
  get actifs() {
    return this.tournees.actives || this.partie.etat.enRoute.some((c) => ADRESSES[c.lieu]);
  }

  #signal(nom, { lieu, personne, voiture }) {
    const { position } = this.joueur;
    const v = voiture ?? personne;
    const pres = Math.hypot(position.x - v.x, position.z - v.z) < PORTEE_VOIX && Math.abs(position.y - v.y) < 2;
    if (nom === 'sonne') this.surSonnette(lieu);
    if (!pres || !this.montre) return;
    if (voiture) this.sons.jouer('coulisse');
    else if (nom !== 'sonne') this.#parler(personne, DU_LIVREUR[nom]);
    else this.#parler(personne, DU_LIVREUR[lieu === 'appart' ? 'porte' : 'hangar']);
  }

  #parler(personne, liste) {
    let i = Math.floor(Math.random() * liste.length);
    if (liste[i] === this.derniere) i = (i + 1) % liste.length;
    this.derniere = liste[i];
    this.surParole(personne, this.derniere, 3);
  }

  /** montre : le joueur voit-il la rue ? */
  avancer(dt, joueur, montre) {
    this.joueur = joueur;
    this.montre = montre;
    this.traversants.length = 0;
    this.tournees.avancer(dt, joueur, { marcheurs: this.traversants, vu: montre });
  }

  /** À appeler une fois par image, quand tout le monde est à sa place. */
  dessiner(dt, montre) {
    const { fourgons, liste } = this.tournees;
    for (const f of fourgons) {
      if (!this.portes.has(f)) this.portes.set(f, new PorteLaterale(this.scene));
      const porte = this.portes.get(f);
      porte.ouverte = f.porte;
      porte.suivre(f.voiture, montre);
    }
    for (const [f, porte] of this.portes) if (!fourgons.includes(f)) {
      porte.groupe.removeFromParent();
      this.portes.delete(f);
    }
    for (const t of liste) {
      if (!montre) t.personne.visible = false;
      this.#porter(this.#vue(t), t, dt, montre && t.sorti);
    }
    for (const [t, vue] of this.vues) if (!liste.includes(t)) {
      vue.charge.removeFromParent();
      this.vues.delete(t);
    }
  }

  #vue(t) {
    if (!this.vues.has(t)) {
      const charge = new Group();
      const diableVu = t.adresse.diable ? diable() : null;
      const pile = new Group();
      charge.add(pile);
      if (diableVu) charge.add(diableVu);
      charge.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      charge.visible = false;
      this.scene.add(charge);
      this.vues.set(t, { charge, pile, colis: [], tenus: null, penche: 0 });
    }
    return this.vues.get(t);
  }

  /** Les colis suivent ses mains, ou le diable qu'il pousse. */
  #porter(vue, t, dt, visible) {
    const { charge, pile } = vue;
    if (t.tient && vue.tenus !== t.charge) {
      vue.tenus = t.charge;
      pile.clear();
      vue.colis = [...t.charge].sort((a, b) => tailleColis(b.articles)[0] - tailleColis(a.articles)[0]).slice(0, PILE).map((commande) => {
        const objet = carton(commande.articles);
        objet.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        pile.add(objet);
        return { commande, objet, taille: tailleColis(commande.articles) };
      });
      let y = 0;
      for (const { objet, taille } of vue.colis) {
        objet.position.y = y;
        y += taille[1];
      }
    }
    pile.visible = t.tient;
    charge.visible = visible && (t.tient || Boolean(t.adresse.diable));
    if (!charge.visible) return;
    const p = t.personne;
    const [s, c] = [Math.sin(p.cap), Math.cos(p.cap)];
    const profond = (vue.colis[0]?.taille[2] ?? 0.3) / 2;
    if (t.adresse.diable) {
      // Il le penche vers lui pour rouler, et le redresse pour poser.
      const roule = p.allure > 0.15 || t.etat === 'aller' ? PENCHE : 0;
      vue.penche += (roule - vue.penche) * Math.min(1, dt * 7);
      charge.position.set(p.x + s * BAVETTE, Math.max(0, p.y), p.z + c * BAVETTE);
      charge.quaternion.setFromEuler(angles.set(-vue.penche, p.cap, 0, 'YXZ'));
      charge.position.y += 0.05 * vue.penche;
      pile.position.set(0, 0.012, profond + 0.03);
      return;
    }
    const penche = t.etat === 'pose' ? Math.min(1, t.t / 0.4) : 0;
    const d = MAINS + profond + penche * 0.22;
    charge.position.set(p.x + s * d, p.y + (p.saut ?? 0) + 0.99 - penche * 0.78 + 0.012 * Math.sin(p.pas * 2) * Math.min(1, p.allure), p.z + c * d);
    charge.quaternion.setFromEuler(angles.set(-0.06 * (1 - penche), p.cap, 0, 'YXZ'));
    pile.position.set(0, 0, 0);
  }

  /** D'où part ce colis quand il le pose : { position, quaternion } dans le monde, ou null s'il ne le tenait pas. */
  depart(lieu, articles) {
    const t = this.tournees.en(lieu);
    const vue = t && this.vues.get(t);
    const trouve = vue?.charge.visible && vue.colis.find(({ commande }) => commande.articles === articles);
    if (!trouve) return null;
    trouve.objet.visible = false;
    vue.charge.updateWorldMatrix(true, true);
    return { position: trouve.objet.getWorldPosition(new Vector3()), quaternion: trouve.objet.getWorldQuaternion(new Quaternion()) };
  }

  cacher() {
    for (const t of this.tournees.liste) t.personne.visible = false;
  }
}
