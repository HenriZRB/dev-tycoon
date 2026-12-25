import { Group, Quaternion, Vector3 } from '../../lib/three.js';
import { HANGARS } from '../plan.js';
import { carton, tailleColis } from '../portables3d.js';

/**
 * Les livraisons loin du centre-ville. Le même colis, au même moment, mais ce n'est pas un fourgon qui l'apporte : un chariot
 * élévateur au port. Il part juste à temps pour poser sa charge quand le délai est écoulé, attend si le joueur est devant lui, et repart.
 * « porteur » : { groupe, colis (où pend la charge), duree, placer(lieu, t, phase, dt) } ; t va de 0 à 1 à l'aller, de 1 à 0 au retour.
 */

/** Secondes : pour poser la charge, puis pour repartir. */
const [POSER, PARTIR] = [0.55, 5.5];
/** Plus de trois colis empilés, il ne verrait plus rien. */
const PILE = 3;

export class Arrivages {
  /** surArrivee(personne ou groupe) : il vient de poser, il peut dire un mot. */
  constructor({ partie, quartier, porteur, surArrivee = () => {} }) {
    Object.assign(this, { partie, porteur, surArrivee });
    this.lieux = Object.keys(HANGARS).filter((id) => HANGARS[id].quartier === quartier);
    /** La livraison en cours : { lieu, commandes, t, phase: 'aller' | 'poser' | 'retour', attente }, ou null. */
    this.course = null;
    this.pile = new Group();
    this.objets = new Map();
    porteur.colis.add(this.pile);
    porteur.groupe.visible = false;
    const avant = partie.livreurEnChemin;
    partie.livreurEnChemin = (c) => avant(c) || this.#porte(c);
    partie.sur('nouvelle-partie', () => { this.course = null; });
  }

  /** Porte-t-il encore cette commande ? Tant que oui, la partie attend. */
  #porte(c) {
    const { course } = this;
    return course !== null && course.commandes.includes(c) && (course.phase === 'aller' || (course.phase === 'poser' && course.t < POSER));
  }

  #charger(lieu, commandes) {
    this.pile.clear();
    this.objets.clear();
    let y = 0;
    for (const c of [...commandes].sort((a, b) => tailleColis(b.articles)[0] - tailleColis(a.articles)[0]).slice(0, PILE)) {
      const objet = carton(c.articles);
      objet.position.y = y;
      y += tailleColis(c.articles)[1];
      this.pile.add(objet);
      this.objets.set(c.articles, objet);
    }
    this.course = { lieu, commandes, t: 0, phase: 'aller', bloque: 0 };
  }

  /** D'où part ce colis quand il le pose : { position, quaternion } dans le monde, ou null s'il ne le portait pas. */
  depart(lieu, articles) {
    const objet = this.course?.lieu === lieu ? this.objets.get(articles) : null;
    if (!objet) return null;
    objet.visible = false;
    objet.updateWorldMatrix(true, false);
    return { position: objet.getWorldPosition(new Vector3()), quaternion: objet.getWorldQuaternion(new Quaternion()) };
  }

  avancer(dt, joueur) {
    const { partie, porteur, course } = this;
    if (!course) {
      const suivante = partie.etat.enRoute.filter((c) => this.lieux.includes(c.lieu)).sort((a, b) => a.reste - b.reste)[0];
      if (suivante && suivante.reste < porteur.duree + POSER && suivante.reste > 0.6) this.#charger(suivante.lieu, partie.etat.enRoute.filter((c) => c.lieu === suivante.lieu && c.reste < suivante.reste + 1.5));
      porteur.groupe.visible = this.course !== null;
      if (!this.course) return;
    }
    const c = this.course;
    if (c.phase === 'aller') {
      const reste = Math.min(...c.commandes.map((k) => k.reste)) - POSER;
      // La partie s'est lassée d'attendre : il fait demi-tour.
      if (!c.commandes.some((k) => partie.etat.enRoute.includes(k))) Object.assign(c, { phase: 'retour', t: Math.min(1, c.t) });
      else {
        const gene = c.bloque < 2.5 && porteur.gene?.(c.lieu, c.t, joueur) === true;
        c.bloque = gene ? c.bloque + dt : Math.max(0, c.bloque - dt * 0.3);
        if (!gene) c.t = Math.min(1, c.t + Math.min(dt / (porteur.duree * 0.6), (dt * (1 - c.t)) / Math.max(dt, reste)));
        if (c.t >= 1) Object.assign(c, { phase: 'poser', t: 0 });
      }
    } else if (c.phase === 'poser') {
      c.t += dt;
      if (c.t >= POSER && !c.commandes.some((k) => partie.etat.enRoute.includes(k))) {
        Object.assign(c, { phase: 'retour', t: 1 });
        this.surArrivee(c.lieu, porteur);
      }
    } else {
      c.t -= dt / PARTIR;
      if (c.t <= 0) {
        this.course = null;
        porteur.groupe.visible = false;
        porteur.partir?.();
        return;
      }
    }
    porteur.placer(c.lieu, c.phase === 'poser' ? 1 : c.t, c.phase, dt, c.phase === 'poser' ? Math.min(1, c.t / POSER) : c.phase === 'aller' ? 0 : 1);
  }
}
