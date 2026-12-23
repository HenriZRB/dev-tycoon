import { CONFIG } from '../config.js';
import { euros } from '../ui/dom.js';
import { bacRecyclage, borne, panneauFacade, peindreCompteur, peindreEcran, peindrePanneau, placer, rideauMetallique, tableauElectrique } from './mobilier.js';
import { HANGARS, OBJETS } from './plan.js';

/** Partie vivante des hangars : rideau, panneau « à vendre », borne, compteur. */

const PANNEAUX = {
  petitHangar: { l: 4.6, h: 0.95, y: 4.42 },
  moyenHangar: { l: 5.4, h: 0.95, y: 4.76 },
  grandHangar: { l: 6.2, h: 1.1, y: 5.05 },
};
// De loin, seuls les sols, les murs et les lampes d'un hangar sont dessinés.
const ESSENTIEL = /\/(betonPoli|beton|bardage|peint|laque|lumineux|briques)$/;
const LOIN = 27;
const TEINTES = { petitHangar: '#c4553a', moyenHangar: '#dfe3e5', grandHangar: '#4d5863' };

export class Hangars3D {
  constructor(scene, partie, zones, tours, collisions) {
    this.partie = partie;
    this.tours = tours;
    this.vues = new Map();
    for (const [id, h] of Object.entries(HANGARS)) {
      const rideau = rideauMetallique(h.porte.l + 0.1, h.porte.h, TEINTES[id]);
      placer(rideau, h.point(0, 0.22, h.porte.h));
      const p = PANNEAUX[id];
      const panneau = placer(panneauFacade(p.l, p.h), h.point(0, -0.16, p.y));
      const ordi = placer(borne(), OBJETS[id].ordi);
      const tableau = placer(tableauElectrique(), OBJETS[id].tableau);
      const bac = placer(bacRecyclage(), OBJETS[id].bac);
      const objets = [ordi, tableau, bac];
      scene.add(rideau, panneau, ...objets);
      const coin = (o, dx, dz, y1) => ({ x0: o.x - dx, x1: o.x + dx, y0: 0, y1, z0: o.z - dz, z1: o.z + dz });
      collisions.ajouter([coin(OBJETS[id].ordi, 0.3, 0.24, 1.3), coin(OBJETS[id].bac, 0.24, 0.24, 0.6)]);
      const seuil = h.point(0, 0.22);
      this.vues.set(id, {
        id, h, rideau, panneau, ordi, tableau, objets, zone: zones[id] ?? [], ouverture: 0, ecran: '', compteur: '',
        boite: collisions.mobile({ x0: h.cx - h.porte.l / 2, x1: h.cx + h.porte.l / 2, y0: 0, y1: h.porte.h, z0: seuil.z - 0.1, z1: seuil.z + 0.1, active: true }),
      });
    }
    partie.sur('nouvelle-partie', () => this.synchroniser(true));
    partie.sur('lieu-achete', () => this.synchroniser(false));
    this.synchroniser(true);
  }

  /** « direct » : sans animation, au chargement d'une partie. */
  synchroniser(direct) {
    for (const vue of this.vues.values()) {
      const { achete } = this.partie.etat.lieux[vue.id];
      vue.boite.active = !achete;
      if (direct) vue.ouverture = achete ? 1 : 0;
      const { nom, prix } = CONFIG.lieux[vue.id];
      peindrePanneau(vue.panneau.userData, { nom, prix: achete ? null : euros(prix) });
    }
  }

  /** Repeint panneaux et écrans quand la police et les images du jeu sont arrivées. */
  repeindre() {
    this.synchroniser(false);
    for (const vue of this.vues.values()) vue.ecran = '';
  }

  /** textes : [heure, argent, mails] pour les écrans. voit(id, distance) : ce hangar est-il visible ? */
  avancer(dt, camera, textes, voit) {
    for (const vue of this.vues.values()) {
      const { achete } = this.partie.etat.lieux[vue.id];
      const vise = achete ? 1 : 0;
      if (vue.ouverture !== vise) vue.ouverture = Math.min(1, Math.max(0, vue.ouverture + Math.sign(vise - vue.ouverture) * dt * 0.55));
      const k = vue.ouverture * vue.ouverture * (3 - 2 * vue.ouverture);
      vue.rideau.scale.y = 1 - k * 0.955;
      const d = Math.hypot(camera.position.x - vue.h.cx, camera.position.z - vue.h.zf);
      // Fermé, trop loin ou hors de vue : l'intérieur n'est pas dessiné.
      const visible = vue.ouverture > 0.01 && voit(vue.id, d);
      const pres = visible && d < LOIN;
      if (visible !== vue.visible || pres !== vue.pres) {
        vue.visible = visible;
        vue.pres = pres;
        for (const m of vue.zone) m.visible = pres || (visible && ESSENTIEL.test(m.name));
        for (const o of vue.objets) o.visible = pres;
        this.tours.montrer(vue.id, visible);
      }
      if (!visible) continue;
      const etiquette = textes.join('|');
      if (etiquette !== vue.ecran) {
        vue.ecran = etiquette;
        peindreEcran(vue.ordi.userData, { heure: textes[0], argent: textes[1], mails: textes[2] });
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
