import { Euler, MathUtils, Quaternion, Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { avecArticle, nomPiece, pieceManquante, prete, puissance, retenue, temperature, watts } from '../logique/machines.js';
import { viserPiece, zone, zonesPC } from '../monde/anatomie.js';
import { ECHELLE_PC } from '../monde/machines3d.js';
import { CABLES } from '../textes.js';
import { $, cache, creer, entier, nombre, texte } from '../ui/dom.js';
import { nomTenu } from './interactions.js';

/**
 * Se pencher sur un PC : la caméra vient devant la vitre, chaque pièce porte son nom.
 * Toucher une pièce la retire et la met en main ; une pièce tenue se pose de la même façon.
 * Glisser le doigt fait le tour du PC.
 */

const LIEU = 'appart';
/** Milieu du boîtier, et distance de la caméra. */
const CENTRE = new Vector3(-0.006, 0.236, 0).multiplyScalar(ECHELLE_PC);
const DEMI = { l: 0.236 * ECHELLE_PC, h: 0.242 * ECHELLE_PC };
const RECUL = 0.95;
/** Distance de la vitre, la partie du PC la plus proche : c'est elle qui doit tenir à l'écran. */
const VITRE = RECUL - 0.125;
const ANGLE = { cap: 0.13, tangage: 0.08 };
const BORNES = { cap: 0.72, bas: -0.1, haut: 0.8 };
const lisse = (t) => t * t * (3 - 2 * t);
const bouge = new Vector3();
const origine = new Vector3();
const direction = new Vector3();
const tour = new Quaternion();
const inverse = new Quaternion();

export class Penche {
  /**
   * surface : la toile du jeu. actions : celles du jeu. deposer() : pose par terre ce qu'on tient.
   * surFin : la caméra est revenue à la place du joueur.
   */
  constructor({ moteur, partie, machines, portables, joueur, surface, actions, deposer, sons, surFin }) {
    Object.assign(this, { moteur, partie, machines, portables, joueur, actions, deposer, sons, surFin });
    this.racine = $('penche');
    this.traits = $('penche-traits');
    this.cotes = [$('penche-gauche'), $('penche-droite')];
    this.boutons = $('penche-actions');
    this.actif = false;
    this.sens = 0;
    this.noms = [];
    this.zones = [];
    /** Change à chaque nouveau contenu : la manette se replace. */
    this.page = 0;
    this.de = { p: new Vector3(), q: new Quaternion(), champ: 0 };
    this.vers = { p: new Vector3(), q: new Quaternion() };
    this.#pointeurs(surface);
    for (const signal of ['machine', 'main']) partie.sur(signal, () => { this.perime = true; });
    addEventListener('resize', () => { this.perime = true; });
  }

  get machine() {
    return this.partie.emplacement(LIEU, this.rang)?.machine ?? null;
  }

  ouvrir(rang) {
    const { camera } = this.moteur;
    Object.assign(this, { rang, actif: true, sens: 1, t: 0, perime: true, vise: null, cap: ANGLE.cap, tangage: ANGLE.tangage });
    this.angle = { cap: this.cap, tangage: this.tangage };
    this.de.p.copy(camera.position);
    this.de.q.copy(camera.quaternion);
    this.de.champ = camera.fov;
    this.racine.hidden = false;
    document.body.dataset.repos = 'penche';
    this.machines.ouvrirVitre(rang);
  }

  /** direct : sans revenir doucement, par exemple pour ouvrir le menu. */
  fermer(direct = false) {
    if (!this.actif) return;
    const { camera } = this.moteur;
    this.actif = false;
    this.sens = -1;
    this.t = direct ? 1 : 0;
    this.de.p.copy(camera.position);
    this.de.q.copy(camera.quaternion);
    this.de.champ = camera.fov;
    this.racine.hidden = true;
    this.racine.classList.remove('pret');
    delete document.body.dataset.repos;
    this.machines.ouvrirVitre(null);
    this.machines.surligner(null);
    this.machines.montrerFantome(null);
    if (direct) this.#finir();
  }

  #finir() {
    const { camera, champ } = this.moteur;
    this.sens = 0;
    camera.fov = champ;
    camera.updateProjectionMatrix();
    this.portables.main.scale.set(1, 1, 1);
    this.portables.main.position.set(0, 0, 0);
    this.surFin();
  }

  /** Fait le tour du PC, en radians. */
  tourner(dCap, dTangage) {
    this.cap = MathUtils.clamp(this.cap + dCap, -BORNES.cap, BORNES.cap);
    this.tangage = MathUtils.clamp(this.tangage + dTangage, BORNES.bas, BORNES.haut);
  }

  /* Caméra */

  /** Champ qui montre tout le PC et laisse la place des noms : sur les côtés en largeur, au-dessus et en dessous en hauteur. */
  #cadre() {
    const { l, h } = this.moteur.taille;
    const debout = h > l;
    const place = debout ? { l: l - 52, h: h - 430 } : { l: l - 420, h: h - 134 };
    const parMetre = Math.min(place.l / (DEMI.l * 2), place.h / (DEMI.h * 2));
    const champ = MathUtils.radToDeg(2 * Math.atan(h / 2 / parMetre / VITRE));
    // Debout, le PC descend un peu : la consigne et une rangée de noms tiennent au-dessus.
    const descente = debout ? 28 : 0;
    this.descente = descente / parMetre;
    const ecart = (debout ? DEMI.h : DEMI.l) * parMetre + (debout ? 16 : 40);
    this.racine.style.setProperty('--ecart', `${Math.round(ecart)}px`);
    this.racine.style.setProperty('--descente', `${descente}px`);
    if (debout !== this.debout) {
      this.debout = debout;
      this.racine.classList.toggle('debout', debout);
      this.perime = true;
    }
    return champ;
  }

  cadrer(dt) {
    const { camera, champ } = this.moteur;
    const { de, vers } = this;
    this.t = Math.min(1, this.t + dt / (this.sens > 0 ? 0.55 : 0.38));
    const k = lisse(this.t);
    let vise = champ;
    if (this.sens > 0) {
      const suivi = 1 - Math.exp(-dt * 14);
      this.angle.cap += (this.cap - this.angle.cap) * suivi;
      this.angle.tangage += (this.tangage - this.angle.tangage) * suivi;
      const { groupe } = this.machines.vue(LIEU, this.rang);
      tour.setFromEuler(new Euler(-this.angle.tangage, this.angle.cap, 0, 'YXZ'));
      vers.q.copy(groupe.quaternion).multiply(tour);
      vise = this.#cadre();
      vers.p.set(0, this.descente, RECUL).applyQuaternion(vers.q).add(groupe.localToWorld(bouge.copy(CENTRE)));
    } else {
      this.joueur.avancer(0, {});
      vers.p.copy(this.joueur.yeux);
      vers.q.setFromEuler(new Euler(this.joueur.tangage, Math.PI + this.joueur.cap, 0, 'YXZ'));
    }
    camera.position.lerpVectors(de.p, vers.p, k);
    camera.quaternion.slerpQuaternions(de.q, vers.q, k);
    camera.fov = MathUtils.lerp(de.champ, vise, k);
    camera.updateProjectionMatrix();
    // La main garde la même taille à l'écran quand le champ se resserre.
    const f = Math.tan(MathUtils.degToRad(camera.fov / 2)) / Math.tan(MathUtils.degToRad(champ / 2));
    this.portables.main.scale.set(f, f, 1);
    // Et se range dans un coin, sans cacher le PC.
    const cote = Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const range = this.sens > 0 ? k : 0;
    this.portables.main.position.set(range * (this.debout ? 0.055 : 0.32 * cote - 0.12), range * (this.debout ? -0.18 : -0.07) * f, range * (this.debout ? -0.22 : 0));
    if (this.sens < 0 && this.t === 1) this.#finir();
  }

  /* Doigt et souris */

  #pointeurs(surface) {
    let appui = null;
    surface.addEventListener('pointerdown', (e) => {
      if (!this.actif || appui) return;
      appui = { id: e.pointerId, x: e.clientX, y: e.clientY, bouge: 0 };
      this.survol = this.#dessous(e);
    });
    addEventListener('pointermove', (e) => {
      if (!this.actif) return;
      if (appui?.id !== e.pointerId) {
        if (e.pointerType === 'mouse' && e.target === surface) this.survol = this.#dessous(e);
        return;
      }
      const [dx, dy] = [e.clientX - appui.x, e.clientY - appui.y];
      Object.assign(appui, { x: e.clientX, y: e.clientY, bouge: appui.bouge + Math.abs(dx) + Math.abs(dy) });
      if (appui.bouge < 10) return;
      this.survol = null;
      this.tourner(-dx * 0.0052, dy * 0.0042);
    });
    const lever = (e) => {
      if (appui?.id !== e.pointerId) return;
      const net = e.type === 'pointerup' && appui.bouge < 10;
      appui = null;
      if (e.pointerType !== 'mouse') this.survol = null;
      if (net && this.actif) this.#choisir(this.#dessous(e));
    };
    addEventListener('pointerup', lever);
    addEventListener('pointercancel', lever);
  }

  /** Pièce (ou future place) sous le doigt. */
  #dessous({ clientX, clientY, pointerType }) {
    const { camera, taille } = this.moteur;
    if (!this.machine || this.t < 0.7) return null;
    const { groupe } = this.machines.vue(LIEU, this.rang);
    direction.set((clientX / taille.l) * 2 - 1, 1 - (clientY / taille.h) * 2, 0.5).unproject(camera).sub(camera.position);
    direction.applyQuaternion(inverse.copy(groupe.quaternion).invert()).normalize();
    groupe.worldToLocal(origine.copy(camera.position)).divideScalar(ECHELLE_PC);
    const marge = pointerType === 'mouse' ? 0.003 : 0.011;
    // La place de la pièce tenue passe avant ce qui se trouve derrière.
    if (this.place && viserPiece([this.place], origine, direction, marge)) return this.place;
    return viserPiece(this.zones, origine, direction, marge);
  }

  /** Un choix du joueur : poser la pièce tenue ici, ou retirer celle-là. */
  #choisir(z) {
    if (!z || !this.machine) return;
    if (z === this.place) {
      this.actions.monter(LIEU, this.rang);
      return;
    }
    // Le boîtier ne se retire que vide. Plein, on touchait juste le vide entre les pièces.
    if (z.type === 'boitier' && retenue(this.machine, 'boitier')) return;
    if (!retenue(this.machine, z.type) && this.partie.main) this.deposer();
    const depart = this.machines.repere(LIEU, this.rang, z.type, z.place);
    this.portables.origine = depart;
    if (this.partie.retirer(LIEU, this.rang, z.type, z.place)) this.sons.jouer('retirer');
    this.portables.origine = null;
    if (!this.machine) this.fermer();
  }

  #retirerPC() {
    this.portables.origine = this.machines.repere(LIEU, this.rang, 'boitier', 0);
    if (this.partie.retirerPC(LIEU, this.rang)) this.sons.jouer('retirer');
    this.portables.origine = null;
    this.fermer();
  }

  /* Noms et boutons */

  /** Ce qu'on lit en haut de l'écran. */
  get phrase() {
    const m = this.machine;
    if (!m) return '';
    if (this.place) return 'Touche FIT, ou choisis une autre pièce';
    const manque = pieceManquante(m);
    if (manque) return `Il manque ${avecArticle(manque)}`;
    if (!prete(m)) return `Il manque le ${CABLES[m.courant ? 'reseau' : 'courant'].replace('Câble', 'câble')}`;
    return 'Choisis une pièce à retirer';
  }

  #nom(z, titre, detail, style = '') {
    const bouton = creer('button', { type: 'button', classe: `piece ${style}`.trim(), 'data-piece': z.type, clic: () => this.#choisir(z) }, creer('b', { texte: titre }), creer('small', { texte: detail }));
    bouton.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.survol = z; });
    bouton.addEventListener('pointerleave', () => { this.survol = null; });
    const trait = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    return { z, bouton, trait };
  }

  #rendre() {
    this.perime = false;
    const m = this.machine;
    if (!m) return;
    const { partie, traits, cotes, boutons } = this;
    const { main } = partie;
    this.zones = zonesPC(m);
    this.survol = null;
    this.racine.classList.toggle('tient', Boolean(main));
    // La pièce tenue va-t-elle ici ?
    const essai = main?.type ? partie.verifier(LIEU, this.rang) : { ok: false };
    this.place = essai.ok ? zone(main.type, main.niveau, essai.place ?? 0) : null;
    const { place } = this;
    const noms = this.zones.filter((z) => !(z.type === place?.type && z.place === place.place) && !retenue(m, z.type))
      .map((z) => this.#nom(z, nomPiece(z.type, z.niveau), CONFIG.pieces[z.type].nom));
    if (place) noms.push(this.#nom(place, 'FIT', essai.remplace === null || essai.remplace === undefined ? nomTenu(main) : `${nomTenu(main)}, à la place de ${nomPiece(main.type, essai.remplace)}`, 'fit'));
    // Dans l'ordre des pièces à l'écran : les traits ne se croisent pas.
    const range = this.debout ? (a, b) => a.z.ancre.x - b.z.ancre.x : (a, b) => b.z.ancre.y - a.z.ancre.y;
    noms.sort(range);
    const premier = (n) => (this.debout ? n.z.nom.haut : n.z.nom.gauche);
    cotes[0].replaceChildren(...noms.filter(premier).map((n) => n.bouton));
    cotes[1].replaceChildren(...noms.filter((n) => !premier(n)).map((n) => n.bouton));
    traits.replaceChildren(...noms.map((n) => n.trait));
    this.noms = noms;

    const lien = (titre, action, cle) => creer('button', { type: 'button', texte: titre, 'data-geste': cle, clic: action });
    const liste = [];
    if (main) liste.push(lien('Poser par terre', () => this.deposer(), 'poser'));
    else if (m.marche) liste.push(lien('Éteindre', () => this.actions.eteindre(LIEU, this.rang), 'eteindre'));
    if (!m.marche && prete(m)) liste.push(lien('Allumer', () => this.actions.allumer(LIEU, this.rang), 'allumer'));
    if (!main) liste.push(lien('Retirer le PC', () => this.#retirerPC(), 'retirer'));
    liste.push(lien('Reculer', () => this.fermer(), 'reculer'));
    boutons.replaceChildren(...liste);
    texte($('penche-etat'), m.marche ? `${nombre(puissance(m))} TF, ${Math.round(temperature(m))} °C, ${entier(watts(m))} W` : '');
    this.page += 1;
    this.cadres = null;
  }

  /** Bouton de départ à la manette. */
  depart = () => this.racine.querySelector('.fit') ?? this.racine.querySelector('.piece') ?? this.boutons.lastElementChild;

  /** À chaque image : le trait de chaque nom, et la pièce désignée en blanc. */
  avancer() {
    if (!this.actif) return;
    if (!this.machine) {
      this.fermer();
      return;
    }
    if (this.perime) this.#rendre();
    this.racine.classList.toggle('pret', this.t > 0.75);
    const { camera, taille } = this.moteur;
    const { groupe } = this.machines.vue(LIEU, this.rang);
    this.cadres ??= this.noms.map(({ bouton }) => bouton.getBoundingClientRect());
    this.noms.forEach(({ z, trait }, i) => {
      groupe.localToWorld(bouge.copy(z.ancre).multiplyScalar(ECHELLE_PC)).project(camera);
      const x = (bouge.x * 0.5 + 0.5) * taille.l;
      const y = (-bouge.y * 0.5 + 0.5) * taille.h;
      const c = this.cadres[i];
      const gauche = this.debout ? null : c.right < taille.l / 2;
      const [x0, y0, x1, y1] = this.debout
        ? [(c.left + c.right) / 2, c.bottom < taille.h / 2 ? c.bottom : c.top, (c.left + c.right) / 2, c.bottom < taille.h / 2 ? c.bottom + 10 : c.top - 10]
        : [gauche ? c.right + 2 : c.left - 2, (c.top + c.bottom) / 2, gauche ? c.right + 18 : c.left - 18, (c.top + c.bottom) / 2];
      const r = 4;
      const d = Math.hypot(x - x1, y - y1) || 1;
      // Le trait s'arrête au bord du petit anneau.
      const [bx, by] = [x - ((x - x1) / d) * r, y - ((y - y1) / d) * r];
      trait.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}M${(x + r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0`);
    });
    const choisi = this.noms.find(({ bouton }) => bouton.classList.contains('choisi'))?.z ?? this.survol;
    this.moteur.canvas.style.cursor = choisi ? 'pointer' : '';
    const { place } = this;
    this.machines.montrerFantome(place ? { type: place.type, niveau: place.niveau, lieu: LIEU, rang: this.rang, place: place.place } : null);
    const aRetirer = choisi && choisi !== place && !(choisi.type === 'boitier' && retenue(this.machine, 'boitier')) ? choisi : null;
    this.machines.surligner(aRetirer ? { ...aRetirer, lieu: LIEU, rang: this.rang } : null);
    for (const { z, bouton, trait } of this.noms) {
      bouton.classList.toggle('vise', z === choisi);
      trait.classList.toggle('vise', z === choisi);
    }
  }
}
