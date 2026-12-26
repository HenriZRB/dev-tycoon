import { CONFIG } from '../config.js';
import { euros } from '../ui/dom.js';
import { bacRecyclage, borne, panneauFacade, peindreCompteur, peindreEcran, peindrePanneau, placer, rideauMetallique, tableauElectrique } from './mobilier.js';
import { atelier, finir } from './objets.js';
import { HANGARS, OBJETS, VENTES } from './plan.js';

/** Partie vivante des hangars : rideau, panneau « à vendre », borne, compteur. */

// De loin, seuls les sols, les murs et les lampes d'un hangar sont dessinés.
const ESSENTIEL = /\/(betonPoli|beton|bardage|peint|laque|lumineux|briques)$/;
const LOIN = 27;

/** De quoi tenir un panneau debout : deux poteaux et leur socle. */
function piedPanneau() {
  const c = atelier();
  for (const s of [-1, 1]) {
    c.boite('metalSombre', s * 0.95, 0, -0.04, 0.06, 1.95, 0.05, { teinte: '#23272c', solide: false });
    c.boite('metalSombre', s * 0.95, 0, -0.04, 0.3, 0.03, 0.5, { teinte: '#23272c', solide: false });
  }
  return finir(c);
}

export class Hangars3D {
  constructor(scene, partie, zones, tours, collisions) {
    Object.assign(this, { scene, partie, tours, collisions });
    this.vues = new Map();
    /** Ce que montrent les bornes en ce moment. */
    this.ecran = '';
    for (const [id, h] of Object.entries(HANGARS)) if (h.quartier === 'centre') {
      this.ajouter(id);
      this.meubler(id, zones[id], { ordi: borne(), tableau: tableauElectrique(), bac: bacRecyclage() });
    }
    partie.sur('nouvelle-partie', () => this.synchroniser(true));
    partie.sur('lieu-achete', () => this.synchroniser(false));
    this.synchroniser(true);
  }

  /** La façade d'un hangar : son rideau et son panneau. parent : le groupe de son quartier. */
  ajouter(id, parent = this.scene) {
    const { collisions } = this;
    const h = HANGARS[id];
    const vue = { id, h, parent, zone: [], objets: [], ouverture: 0, compteur: '' };
    if (h.facade) {
      const { l, h: haut, y, rideau } = h.facade;
      vue.rideau = placer(rideauMetallique(h.porte.l + 0.1, h.porte.h, rideau), h.point(0, 0.22, h.porte.h));
      vue.panneau = placer(panneauFacade(l, haut), h.point(0, -0.16, y));
      parent.add(vue.rideau, vue.panneau);
      const seuil = h.point(0, 0.22);
      vue.boite = collisions.mobile({ x0: h.cx - h.porte.l / 2, x1: h.cx + h.porte.l / 2, y0: 0, y1: h.porte.h, z0: seuil.z - 0.1, z1: seuil.z + 0.1, active: true });
    } else {
      // Rien à voir de dehors : un panneau debout, dedans, tant que ce n'est pas à lui.
      const { x, z, cap } = VENTES[id];
      vue.panneau = placer(panneauFacade(2.5, 0.62), { x, y: 1.62, z, cap });
      vue.pied = placer(piedPanneau(), { x, y: 0, z, cap });
      parent.add(vue.panneau, vue.pied);
      vue.boite = collisions.mobile({ x0: x - 1.2, x1: x + 1.2, y0: 0, y1: 2, z0: z - 0.12, z1: z + 0.12, active: true });
    }
    this.vues.set(id, vue);
    this.#peindre(vue, true);
  }

  /** Son intérieur. zone : ses maillages. meubles : { ordi, tableau, bac }, où il ne reste que des écrans quand leur corps est déjà dans le décor. */
  meubler(id, zone, meubles) {
    const vue = this.vues.get(id);
    const { ordi, tableau, bac } = OBJETS[id];
    Object.assign(vue, { zone, ordi: placer(meubles.ordi, ordi), tableau: placer(meubles.tableau, tableau), visible: undefined });
    vue.objets = [vue.ordi, vue.tableau];
    if (meubles.bac) vue.objets.push(placer(meubles.bac, bac));
    vue.parent.add(...vue.objets);
    const coin = (o, dx, dz, y1) => ({ x0: o.x - dx, x1: o.x + dx, y0: 0, y1, z0: o.z - dz, z1: o.z + dz });
    this.collisions.ajouter([coin(ordi, 0.3, 0.24, 1.3), coin(bac, 0.24, 0.24, 0.6)]);
  }

  #peindre(vue, direct) {
    const { achete } = this.partie.etat.lieux[vue.id];
    // Sans rideau, tout est ouvert : on visite avant d'acheter.
    const ouvert = achete || !vue.rideau;
    if (direct) vue.ouverture = ouvert ? 1 : 0;
    if (!vue.panneau) return;
    vue.boite.active = !achete;
    const { nom, prix } = CONFIG.lieux[vue.id];
    peindrePanneau(vue.panneau.userData, { nom, prix: achete ? null : euros(prix) });
  }

  /** « direct » : sans animation, au chargement d'une partie. */
  synchroniser(direct) {
    for (const vue of this.vues.values()) this.#peindre(vue, direct);
  }

  /** Repeint panneaux et écrans quand la police et les images du jeu sont arrivées. */
  repeindre() {
    this.synchroniser(false);
    this.ecran = '';
  }

  /**
   * ecran : { textes, etiquette, imageArrivee }, ce qu'affichent les bornes. quartier : le seul qu'on dessine.
   * dehors : voit-on dehors ? voit(id, distance) : ce hangar est-il visible ?
   */
  avancer(dt, camera, ecran, { quartier, dehors, voit }) {
    for (const vue of this.vues.values()) {
      const { h, rideau, panneau } = vue;
      const ici = h.quartier === quartier;
      if (rideau) {
        rideau.visible = ici && (dehors || dedans(h, camera.position));
        panneau.visible = rideau.visible;
      } else {
        panneau.visible = ici && vue.boite.active;
        vue.pied.visible = panneau.visible;
      }
      // Pas encore aménagé : on ne possède pas ce hangar, son rideau est fermé.
      if (!vue.ordi || (!ici && !vue.visible)) continue;
      const vise = !rideau || this.partie.etat.lieux[vue.id].achete ? 1 : 0;
      if (vue.ouverture !== vise) vue.ouverture = Math.min(1, Math.max(0, vue.ouverture + Math.sign(vise - vue.ouverture) * dt * 0.55));
      const k = vue.ouverture * vue.ouverture * (3 - 2 * vue.ouverture);
      if (rideau) rideau.scale.y = 1 - k * 0.955;
      const d = Math.hypot(camera.position.x - h.cx, camera.position.z - h.zf);
      // Fermé, trop loin ou hors de vue : l'intérieur n'est pas dessiné.
      const visible = ici && vue.ouverture > 0.01 && voit(vue.id, d);
      // Dedans, on voit toujours tout : les plus grands sont plus longs que la portée des détails.
      const pres = visible && (d < LOIN || dedans(h, camera.position));
      if (visible !== vue.visible || pres !== vue.pres) {
        vue.visible = visible;
        vue.pres = pres;
        for (const m of vue.zone) m.visible = pres || (visible && ESSENTIEL.test(m.name));
        for (const o of vue.objets) o.visible = pres;
        this.tours.montrer(vue.id, visible);
      }
      if (!visible) continue;
      if (ecran.etiquette !== this.ecran) {
        this.ecran = ecran.etiquette;
        peindreEcran(vue.ordi.userData, ecran.textes, ecran.imageArrivee);
      }
      const charge = this.partie.charge(vue.id);
      const capacite = this.partie.capacite(vue.id);
      if (`${charge}/${capacite}` !== vue.compteur) {
        vue.compteur = `${charge}/${capacite}`;
        peindreCompteur(vue.tableau.userData, charge, capacite);
      }
    }
  }
}

const dedans = (h, { x, z }) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1;
