import { CanvasTexture, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { fusionner, jeter } from './fusion.js';
import { apercu, apercuCable, empreinte, pancarte } from './machines3d.js';
import { modele } from './objets.js';
import { HANGARS, TOUR } from './plan.js';
import { mouler, silhouette } from './silhouettes.js';
import { etage, placeCarte, sansVoisine } from './tours.js';

/**
 * Tours des hangars. Toutes les pièces identiques sont dessinées en une fois (instances) :
 * vingt tours pleines coûtent à peine plus qu'une seule. Les tours proches du joueur
 * utilisent les modèles détaillés, les autres des versions légères : une silhouette si elles tournent.
 */

const PROCHE = 4.6;
const MAX_PROCHES = 2;
/** Sous cette distance, la tour la plus proche montre aussi ses plus petits détails : vis, grilles, inscriptions. */
const TOUT_PRES = 2.4;
/** Silhouettes gardées en réserve, même si plus aucune tour ne leur ressemble. */
const SILHOUETTES = 20;
/** Matières dont une tour peut avoir besoin, préparées dès le chargement. */
const MATIERES = ['grain', 'brosse', 'metal', 'plastique', 'mat', 'laque', 'tresse', 'circuit', 'grille', 'lumineux', 'etiquette', 'neon', 'gravure', 'gravureNeon', 'pale', 'decalque', 'decalqueNeon', 'acrylique', 'ecranCarte', 'halo'];
/** Celles qui s'éteignent avec la tour. */
const LAMPES = ['lumineux', 'neon', 'gravureNeon', 'decalqueNeon', 'ecranCarte', 'halo'];
const un = new Vector3(1, 1, 1);
const m1 = new Matrix4();
const m2 = new Matrix4();
const q = new Quaternion();
const axeY = new Vector3(0, 1, 0);
const axeZ = new Vector3(0, 0, 1);
const allume = new Color(1, 1, 1);
const eteint = new Color(0.1, 0.1, 0.11);
const lisse = (t) => t * t * (3 - 2 * t);

const place = (x, y, z) => new Matrix4().makeTranslation(x, y, z);

export class Tours3D {
  constructor(scene, partie, matieres, collisions) {
    this.scene = scene;
    this.partie = partie;
    this.matieres = matieres;
    this.gabarits = new Map();
    this.clones = new Map();
    this.vols = [];
    this.temps = 0;
    this.prochainTri = 0;
    this.lieux = new Map();

    // Ombre douce au pied de chaque tour
    // (peinte point par point : le flou des toiles n'existe pas sur iPhone)
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const x = c.getContext('2d');
    const image = x.createImageData(64, 64);
    const bord = (k) => lisse(Math.min(1, Math.max(0, (32 - Math.abs(k - 31.5) - 3) / 19)));
    for (let i = 0; i < 64 * 64; i += 1) image.data[i * 4 + 3] = 255 * bord(i % 64) * bord(Math.floor(i / 64));
    x.putImageData(image, 0, 0);
    this.ombre = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, opacity: 0.62, depthWrite: false });
    this.planOmbre = new PlaneGeometry(TOUR.l * 1.55, TOUR.p * 1.6).rotateX(-Math.PI / 2);

    for (const [id, h] of Object.entries(HANGARS)) {
      const groupe = new Group();
      groupe.visible = false;
      scene.add(groupe);
      const places = h.places.map(([u, v, cap], rang) => {
        const p = h.point(u, v, 0, cap);
        const base = new Matrix4().compose(new Vector3(p.x, 0, p.z), new Quaternion().setFromAxisAngle(axeY, p.cap), un);
        const tourne = Math.abs(Math.sin(p.cap)) > 0.5;
        const dx = (tourne ? TOUR.p : TOUR.l) / 2;
        const dz = (tourne ? TOUR.l : TOUR.p) / 2;
        const boite = { x0: p.x - dx, x1: p.x + dx, y0: 0, y1: TOUR.h, z0: p.z - dz, z1: p.z + dz, active: false };
        collisions.ajouter([boite]);
        return { rang, x: p.x, z: p.z, cap: p.cap, base, boite, pancarte: null };
      });
      this.lieux.set(id, { id, h, groupe, places, lots: new Map(), proches: new Set(), toutPres: null, angle: 0, ouvert: h.quartier === 'centre' });
    }
    partie.sur('machine', ({ lieu, rang }) => {
      if (this.lieux.has(lieu) && !this.vols.some((v) => v.cle === `${lieu}/${rang}`)) this.rafraichir(lieu);
    });
    partie.sur('emplacement', ({ lieu }) => { if (this.lieux.has(lieu)) this.rafraichir(lieu); });
    partie.sur('lieu-achete', ({ lieu }) => { if (this.lieux.has(lieu)) this.rafraichir(lieu); });
    partie.sur('nouvelle-partie', () => this.toutRafraichir());
    this.toutRafraichir();
  }

  toutRafraichir() {
    for (const id of this.lieux.keys()) this.rafraichir(id);
  }

  /** On va pour la première fois dans ce quartier : ses tours se fabriquent, et se tiendront à jour. */
  ouvrir(quartier) {
    for (const vue of this.lieux.values()) if (vue.h.quartier === quartier && !vue.ouvert) {
      vue.ouvert = true;
      this.rafraichir(vue.id);
    }
  }

  /** Matière propre aux instances, pour ne pas partager un programme avec les objets simples. */
  #matiere(m) {
    if (!this.clones.has(m)) {
      const copie = m.clone();
      copie.envMapIntensity = m.envMapIntensity;
      copie.userData.lampe = LAMPES.some((nom) => m === this.matieres[nom]);
      this.clones.set(m, copie);
    }
    return this.clones.get(m);
  }

  #gabarit(type, niveau, tour = null) {
    const cle = `${type}/${niveau}`;
    if (!this.gabarits.has(cle)) {
      const f = tour ? mouler(tour, this.matieres) : fusionner(modele(type, niveau, true), { matierePale: this.matieres.pale });
      const { rotors, fins } = f.userData;
      // Les hélices de même forme se dessinent toutes ensemble.
      const groupes = new Map();
      for (const o of rotors) {
        o.updateMatrix();
        if (!groupes.has(o.geometry)) groupes.set(o.geometry, { geometrie: o.geometry, matiere: this.#matiere(o.material), poses: [] });
        groupes.get(o.geometry).poses.push({ locale: o.matrix.clone(), vitesse: o.userData.vitesse });
      }
      this.gabarits.set(cle, {
        parties: f.children.filter((o) => !rotors.includes(o)).map((o) => ({ geometrie: o.geometry, matiere: this.#matiere(o.material), fin: fins.includes(o) })),
        rotors: [...groupes.values()],
      });
    }
    return this.gabarits.get(cle);
  }

  /** Un objet minuscule par matière de tour, pour préparer l'affichage avant la première tour. */
  echantillons(geometrie) {
    return [...MATIERES.map((nom) => this.#matiere(this.matieres[nom])), this.ombre].map((matiere) => {
      const mesh = new InstancedMesh(geometrie, matiere, 1);
      if (matiere.userData.lampe) mesh.setColorAt(0, allume);
      return mesh;
    });
  }

  /** tour : la machine à mouler, pour une silhouette. */
  #lot(vue, type, niveau, tour = null) {
    const cle = `${type}/${niveau}`;
    if (!vue.lots.has(cle)) {
      const g = this.#gabarit(type, niveau, tour);
      const n = vue.places.length;
      const max = { silhouette: n, tour: n, tourLoin: n, cablesTour: n, cablesLoin: n, palette: MAX_PROCHES * 4, paletteLoin: n * 4, cartePalette: MAX_PROCHES * 32, carteVoisine: MAX_PROCHES * 32, carteLoin: n * 32 }[type];
      const creer = ({ geometrie, matiere, fin }, nombre) => {
        const mesh = new InstancedMesh(geometrie, matiere, nombre);
        mesh.count = 0;
        mesh.userData.fin = fin;
        mesh.receiveShadow = false;
        if (matiere.userData.lampe) mesh.setColorAt(0, allume);
        vue.groupe.add(mesh);
        return mesh;
      };
      vue.lots.set(cle, { parties: g.parties.map((p) => creer(p, max)), rotors: g.rotors.map((r) => ({ ...r, mesh: creer(r, max * r.poses.length) })), liste: [], details: 0, max });
    }
    return vue.lots.get(cle);
  }

  rafraichir(id) {
    const vue = this.lieux.get(id);
    if (!vue.ouvert) return;
    const lieu = this.partie.etat.lieux[id];
    for (const lot of vue.lots.values()) Object.assign(lot, { liste: [], details: 0 });
    // Ce qui est tout près passe en tête de liste : les détails minuscules ne se dessinent que pour ce début.
    let detail = false;
    const ajouter = (type, niveau, matrice, marche, tour) => {
      const lot = this.#lot(vue, type, niveau, tour);
      if (lot.liste.length >= lot.max) return;
      lot.liste[detail ? 'unshift' : 'push']({ matrice, marche });
      if (detail) lot.details += 1;
    };
    const ombres = [];
    for (const p of vue.places) {
      const e = lieu.emplacements[p.rang];
      p.pancarte?.removeFromParent();
      p.pancarte = null;
      p.empreinte?.removeFromParent();
      p.empreinte = null;
      p.boite.active = lieu.achete && e.machine !== null;
      if (!lieu.achete) continue;
      if (!e.machine && (e.ouvert || p.rang === 0 || lieu.emplacements[p.rang - 1].ouvert)) {
        p.empreinte = empreinte(TOUR.l + 0.06, TOUR.p + 0.06, e.ouvert ? 0.75 : 0.45);
        p.empreinte.position.set(p.x, 0.004, p.z);
        p.empreinte.rotation.y = p.cap;
        vue.groupe.add(p.empreinte);
      }
      if (!e.ouvert) {
        if (p.rang === 0 || lieu.emplacements[p.rang - 1].ouvert) {
          p.pancarte = pancarte(`${CONFIG.lieux[id].emplacements[p.rang].toLocaleString('fr-FR')} €`);
          p.pancarte.position.set(p.x, 1.25, p.z);
          vue.groupe.add(p.pancarte);
        }
        continue;
      }
      const m = e.machine;
      if (!m) continue;
      const pres = vue.proches.has(p.rang);
      detail = vue.toutPres === p.rang;
      ombres.push(p.base);
      if (!pres && m.marche) {
        ajouter('silhouette', silhouette(m), p.base, true, m);
        continue;
      }
      ajouter(pres ? 'tour' : 'tourLoin', m.niveau, p.base, m.marche);
      if (m.courant) ajouter(pres ? 'cablesTour' : 'cablesLoin', 0, p.base, true);
      m.palettes.forEach((pal, i) => {
        if (!pal) return;
        ajouter(pres ? 'palette' : 'paletteLoin', pal.niveau, new Matrix4().multiplyMatrices(p.base, place(0, etage(i), 0)), m.marche);
        pal.gpu.forEach((n, r) => {
          const c = placeCarte(pal.niveau, r);
          const complete = detail || sansVoisine(n);
          ajouter(pres ? (complete ? 'cartePalette' : 'carteVoisine') : 'carteLoin', n, new Matrix4().multiplyMatrices(p.base, place(c.x, etage(i) + c.y, c.z)), m.marche);
        });
      });
    }
    for (const lot of vue.lots.values()) {
      for (const mesh of lot.parties) {
        mesh.count = mesh.userData.fin ? lot.details : lot.liste.length;
        lot.liste.forEach(({ matrice, marche }, i) => {
          if (i >= mesh.count) return;
          mesh.setMatrixAt(i, matrice);
          if (mesh.material.userData.lampe) mesh.setColorAt(i, marche ? allume : eteint);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.boundingSphere = null;
        mesh.visible = mesh.count > 0;
      }
      for (const r of lot.rotors) {
        r.mesh.count = lot.liste.length * r.poses.length;
        r.mesh.visible = r.mesh.count > 0;
      }
    }
    vue.ombres ??= (() => {
      const mesh = new InstancedMesh(this.planOmbre, this.ombre, vue.places.length);
      mesh.renderOrder = 1;
      vue.groupe.add(mesh);
      return mesh;
    })();
    vue.ombres.count = ombres.length;
    ombres.forEach((b, i) => vue.ombres.setMatrixAt(i, m1.multiplyMatrices(b, place(0, 0.004, 0))));
    vue.ombres.instanceMatrix.needsUpdate = true;
    vue.ombres.boundingSphere = null;
    this.#tournerRotors(vue, true);
    this.#elaguer();
  }

  /** Oublie les silhouettes qui ne servent plus, quand il y en a trop. */
  #elaguer() {
    const cles = [...this.gabarits.keys()].filter((cle) => cle.startsWith('silhouette/'));
    if (cles.length <= SILHOUETTES) return;
    for (const cle of cles) {
      const vues = [...this.lieux.values()].filter((v) => v.lots.has(cle));
      if (vues.some((v) => v.lots.get(cle).liste.length)) continue;
      for (const v of vues) {
        for (const mesh of v.lots.get(cle).parties) mesh.removeFromParent().dispose();
        v.lots.delete(cle);
      }
      for (const { geometrie } of this.gabarits.get(cle).parties) geometrie.dispose();
      this.gabarits.delete(cle);
    }
  }

  #tournerRotors(vue, force = false) {
    for (const lot of vue.lots.values()) {
      for (const r of lot.rotors) {
        let bouge = force;
        lot.liste.forEach(({ matrice, marche }, i) => {
          if (!marche && !force) return;
          bouge = true;
          r.poses.forEach(({ locale, vitesse }, k) => {
            if (force && r.mesh.instanceColor) r.mesh.setColorAt(i * r.poses.length + k, marche ? allume : eteint);
            m2.makeRotationFromQuaternion(q.setFromAxisAngle(axeZ, marche ? vue.angle * vitesse * 2.2 : 0));
            r.mesh.setMatrixAt(i * r.poses.length + k, m1.multiplyMatrices(matrice, locale).multiply(m2));
          });
        });
        if (bouge) {
          if (force && r.mesh.instanceColor) r.mesh.instanceColor.needsUpdate = true;
          r.mesh.instanceMatrix.needsUpdate = true;
          r.mesh.boundingSphere = null;
        }
      }
    }
  }

  /** Place d'une pièce montée, dans le monde. « rangCarte » : numéro de la carte sur sa palette. */
  repere(lieu, rang, type, palette = 0, rangCarte = 0, niveauPalette = null) {
    const p = this.lieux.get(lieu).places[rang];
    const m = p.base.clone();
    if (type === 'palette') m.multiply(place(0, etage(palette), 0));
    if (type === 'carteGraphique') {
      const n = niveauPalette ?? this.partie.emplacement(lieu, rang).machine?.palettes[palette]?.niveau ?? 0;
      const c = placeCarte(n, rangCarte);
      m.multiply(place(c.x, etage(palette) + c.y, c.z));
    }
    const position = new Vector3();
    const quaternion = new Quaternion();
    m.decompose(position, quaternion, new Vector3());
    return { position, quaternion, echelle: 1 };
  }

  #modele(type, niveau, leger = false) {
    if (type === 'carteGraphique') return modele(leger ? 'carteLoin' : 'cartePalette', niveau);
    return modele(type, niveau);
  }

  installer(lieu, rang, poses, depart, surPose) {
    const cle = `${lieu}/${rang}`;
    const pas = Math.min(0.09, 0.9 / poses.length);
    poses.forEach((pose, i) => {
      const arrivee = this.repere(lieu, rang, pose.type, pose.place, pose.rang);
      const objet = this.#modele(pose.type, pose.niveau, poses.length > 8);
      objet.position.copy(depart.position);
      objet.quaternion.copy(depart.quaternion);
      objet.scale.setScalar(depart.echelle);
      objet.visible = false;
      this.scene.add(objet);
      this.vols.push({ cle, objet, depart, arrivee, t: -i * pas, duree: 0.3, fin: () => surPose?.(arrivee.position, pose, i), lieu, rang, pose: false });
    });
  }

  /** Aperçus blancs des places que la pièce tenue va remplir. */
  montrerFantome(cible) {
    const cle = cible ? `${cible.type ?? 'cables'}/${cible.niveau}/${cible.lieu}/${cible.rang}/${cible.places?.map((p) => p.join('.')).join()}` : '';
    if (cle === this.cleFantome) return;
    this.cleFantome = cle;
    jeter(this.fantome);
    this.fantome = null;
    if (!cible) return;
    const g = new Group();
    if (cible.cable) {
      const { x, z, base } = this.lieux.get(cible.lieu).places[cible.rang];
      const o = apercuCable(modele('cablesTour', 0), this.matieres, new Vector3(x, TOUR.h, z));
      base.decompose(o.position, o.quaternion, o.scale);
      g.add(o);
    } else for (const [palette, rangCarte, niveauPalette] of cible.places) {
      const o = apercu(this.#modele(cible.type, cible.niveau, cible.places.length > 4), this.matieres);
      const r = this.repere(cible.lieu, cible.rang, cible.type, palette, rangCarte, niveauPalette);
      o.position.copy(r.position);
      o.quaternion.copy(r.quaternion);
      g.add(o);
    }
    this.fantome = g;
    this.scene.add(g);
  }

  #distance(camera, p) {
    return Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
  }

  /** Affiche ou cache tout le contenu d'un hangar. */
  montrer(id, oui) {
    this.lieux.get(id).groupe.visible = oui;
  }

  avancer(dt, camera) {
    this.temps += dt;
    this.prochainTri -= dt;
    const trier = this.prochainTri <= 0;
    if (trier) this.prochainTri = 0.2;
    for (const vue of this.lieux.values()) {
      if (!vue.groupe.visible) continue;
      if (trier) {
        const pres = vue.places
          .filter((p) => p.boite.active)
          .map((p) => [this.#distance(camera, p), p.rang])
          // Une marge évite de changer sans arrêt de modèle à la limite.
          .filter(([d, r]) => d < (vue.proches.has(r) ? PROCHE + 0.6 : PROCHE))
          .sort((a, b) => a[0] - b[0])
          .slice(0, MAX_PROCHES)
          .map(([, r]) => r);
        const [premier] = pres;
        const toutPres = premier !== undefined && this.#distance(camera, vue.places[premier]) < (vue.toutPres === premier ? TOUT_PRES + 0.4 : TOUT_PRES) ? premier : null;
        if (toutPres !== vue.toutPres || pres.length !== vue.proches.size || pres.some((r) => !vue.proches.has(r))) {
          vue.proches = new Set(pres);
          vue.toutPres = toutPres;
          this.rafraichir(vue.id);
        }
      }
      vue.angle += dt;
      this.#tournerRotors(vue);
      for (const p of vue.places) {
        if (!p.pancarte) continue;
        const d = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
        const taille = Math.min(1.9, Math.max(0.75, d / 2.6));
        p.pancarte.scale.set(0.38 * taille, 0.158 * taille, 1);
        p.pancarte.position.y = 1.25 + Math.sin(this.temps * 2 + p.rang) * 0.03;
      }
    }

    for (const vol of this.vols) {
      vol.t += dt;
      if (vol.t < 0 || vol.pose) continue;
      vol.objet.visible = true;
      const t = Math.min(1, vol.t / vol.duree);
      const k = lisse(t);
      vol.objet.position.lerpVectors(vol.depart.position, vol.arrivee.position, k);
      vol.objet.position.y += Math.sin(k * Math.PI) * 0.12;
      vol.objet.quaternion.slerpQuaternions(vol.depart.quaternion, vol.arrivee.quaternion, k);
      vol.objet.scale.setScalar(vol.depart.echelle + (1 - vol.depart.echelle) * k);
      if (t >= 1) {
        vol.pose = true;
        vol.fin();
      }
    }
    // Quand tout est arrivé, les vrais modèles remplacent les pièces volantes.
    const cles = new Set(this.vols.map((v) => v.cle));
    for (const cle of cles) {
      const groupe = this.vols.filter((v) => v.cle === cle);
      if (!groupe.every((v) => v.pose)) continue;
      this.vols = this.vols.filter((v) => v.cle !== cle);
      for (const v of groupe) v.objet.removeFromParent();
      this.rafraichir(groupe[0].lieu);
    }
  }
}

