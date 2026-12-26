import { Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, TorusGeometry, Vector3 } from '../../lib/three.js';
import { placer } from './debris.js';
import { lancerRayon } from './rayon.js';
import { ZAP } from './effets.js';

/**
 * Les voitures qui sautent. La pelote s'enroule d'abord autour de la carrosserie, le temps que le conducteur s'éjecte ; puis tout part en l'air,
 * et la voiture se défait en morceaux qui rebondissent. Une autre revient plus tard, par le bout de la rue ou à la même place.
 */

const PLACES = 4;
/** Secondes : la voiture est ficelée, puis elle vole avant de se défaire. */
const [FICELER, VOLER] = [0.46, 0.64];
const PESANTEUR = 13.5;
/** Tours de fil autour d'une voiture. */
const TOURS = 9;
/** Une voiture garée revient au bout de ces secondes, quand le joueur ne regarde pas. */
const [ABSENCE, LOIN] = [28, 14];
const COULEURS = ['#b23a2c', '#e8e6df', '#3f6f8c', '#e0a63a', '#5d7d5a', '#28425f', '#8fc0b8', '#c9553a', '#6d2a2a'];
const QUATRE_PORTES = new Set(['citadine', 'berline', 'suv', 'taxi']);

const { cos, hypot, max, min, PI, random, sin } = Math;
const [m, locale] = [new Matrix4(), new Matrix4()];
const [p, v, w, e] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [q, tour] = [new Quaternion(), new Quaternion()];
const angles = new Euler();
const auHasard = (liste) => liste[Math.floor(random() * liste.length)];
const touche = { t: 0, axe: null, boite: null };

/** La place d'une voiture posée sur la route, comme la dessine Voitures3D. */
const poseDe = (auto, sortie) => sortie.compose(p.set(auto.x, auto.y, auto.z), q.setFromEuler(angles.set(0, auto.cap - PI / 2, auto.pente)), e.set(1, 1, 1));

export class Carambolage {
  /** surBoum(point, rayon) : l'explosion, pour ce qu'il y a autour. */
  constructor({ scene, rue, collisions, effets, debris, ejection, sons, surBoum }) {
    Object.assign(this, { rue, collisions, voitures: rue.voitures, effets, debris, ejection, sons, surBoum });
    /** Une voiture en l'air est une doublure : la vraie a déjà quitté la rue. */
    this.sauts = Array.from({ length: PLACES }, () => {
      const auto = this.voitures.ajouter({ modele: 'citadine', teinte: '#ffffff' });
      auto.visible = false;
      return { etat: null, t: 0, auto, cible: null, matrice: new Matrix4(), depart: new Matrix4(), p: new Vector3(), q: new Quaternion(), v: new Vector3(), w: new Vector3(), dir: new Vector3(), rayon: 3, retard: 0 };
    });
    this.morceaux = Array.from({ length: debris.liste.length }, () => ({ cle: '', matrice: new Matrix4(), visible: false, couleur: new Color(), plaque: 0, feux: 0, frein: 0, cligno: 0, eclat: 0 }));
    this.voitures.pieces.push(...this.morceaux);
    this.ficelles = new InstancedMesh(new TorusGeometry(1, 0.034, 5, 30), new MeshBasicMaterial({ color: ZAP.citron, toneMapped: false, fog: false }), PLACES * TOURS);
    this.ficelles.instanceMatrix.setUsage(DynamicDrawUsage);
    Object.assign(this.ficelles, { frustumCulled: false, visible: false, count: 0 });
    scene.add(this.ficelles);
    this.absentes = [];
    this.liste = [];
  }

  /** Tout ce qu'on peut viser : { voiture, c, garee, x, y, z, rayon }. La même liste à chaque fois, remise à jour. */
  cibles() {
    const { liste, rue } = this;
    let n = 0;
    const noter = (voiture, c, garee) => {
      // Prise ailleurs, sauf si elle se balance seulement parce qu'on vient de la taper.
      if (!voiture.visible || (voiture.libre && voiture.libre !== voiture.secousse)) return;
      const cible = liste[n] ??= { genre: 'voiture' };
      Object.assign(cible, { voiture, c, garee, x: voiture.x, y: voiture.y + 0.75, z: voiture.z, rayon: 1.9 });
      n += 1;
    };
    for (const c of rue.circulation.enRoute) noter(c.vue, c, null);
    for (const garee of rue.garees) noter(garee.voiture, null, garee);
    liste.length = n;
    return liste;
  }

  /** La foudre a touché cette voiture. dir : d'où elle vient ; rayon : celui de l'explosion ; retard : secondes avant, pour celles d'à côté ; sec : elle saute presque tout de suite, sans fil autour. Renvoie 'solide' si elle tient bon, faux s'il y en a déjà trop en l'air. */
  ficeler({ voiture, c, garee }, { dir, rayon, retard = 0, sec = false }) {
    if (this.sauts.some((s) => s.etat && s.cible?.voiture === voiture)) return true;
    // Le fourgon du livreur tangue, mais il tient bon : il y a des colis dedans.
    if (c?.course) {
      c.tangue += 2.6;
      c.roule += 3.4;
      return 'solide';
    }
    const s = this.sauts.find((x) => !x.etat);
    if (!s) return false;
    if (c) c.leve = true;
    poseDe(voiture, s.depart);
    Object.assign(s, { etat: 'ficelee', t: sec ? FICELER - 0.16 : -retard, sec, cible: { voiture, c, garee }, rayon, ejecte: false, grain: random() * 9 });
    s.dir.copy(dir).setY(0);
    if (s.dir.lengthSq() < 0.01) s.dir.set(random() - 0.5, 0, random() - 0.5);
    s.dir.normalize();
    return true;
  }

  /** Le conducteur s'en va, sur son siège à ressort. */
  vider({ voiture, c }) {
    if (!voiture.conduite) return;
    voiture.conduite = false;
    this.ejection.ejecter(voiture, c?.habit.habit ?? '#4d5b7c');
  }

  /** Lancée à la main, de là, à cette vitesse : elle éclate sur ce qu'elle rencontre. */
  jeter(cible, place, tourne, vitesse, rayon = 3.6) {
    const s = this.sauts.find((x) => !x.etat) ?? this.sauts[0];
    if (s.etat) this.#defaire(s);
    Object.assign(s, { cible, rayon });
    this.#doubler(s);
    s.p.copy(place);
    s.q.copy(tourne);
    s.v.copy(vitesse);
    s.w.set((random() - 0.5) * 3, (random() - 0.5) * 3, (random() - 0.5) * 5);
    s.matrice.compose(s.p, s.q, e.set(1, 1, 1));
    Object.assign(s, { etat: 'jet', t: 0 });
  }

  avancer(dt, joueur, camera) {
    let n = 0;
    for (const s of this.sauts) {
      if (!s.etat) continue;
      s.t += dt;
      if (s.etat === 'ficelee') n = this.#serrer(s, n);
      else if (s.etat === 'jet') this.#filer(s, dt);
      else this.#voler(s, dt);
    }
    this.ficelles.count = n;
    this.ficelles.visible = n > 0;
    if (n) this.ficelles.instanceMatrix.needsUpdate = true;
    this.debris.avancer(dt);
    this.#revenir(dt, joueur, camera);
  }

  /** Le fil fait ses tours, la voiture tremble de plus en plus, le conducteur s'en va. */
  #serrer(s, n) {
    const { voiture, c } = s.cible;
    if (s.t < 0) return n;
    if (!s.ejecte) {
      s.ejecte = true;
      this.vider({ voiture, c });
      if (!s.sec) this.sons.jouer('ficelle');
    }
    const k = min(1, s.t / FICELER);
    const force = 0.012 + 0.05 * k * k;
    m.makeRotationFromEuler(angles.set((random() - 0.5) * force * 2, (random() - 0.5) * force, (random() - 0.5) * force * 1.4)).setPosition((random() - 0.5) * force, random() * force, (random() - 0.5) * force);
    voiture.libre = s.matrice.multiplyMatrices(s.depart, m);
    const { long: [av, ar], large, serre } = voiture.m;
    const toit = serre.toit.haut[1][1];
    if (!s.sec) for (let i = 0; i < TOURS; i += 1) {
      const vu = min(1, max(0, k * 1.5 - i * 0.055) * 3);
      if (vu <= 0) continue;
      const x = av - 0.35 - ((i + 0.5) / TOURS) * (av + ar - 0.7);
      const haut = x > serre.toit.avant + 0.2 || x < serre.toit.arriere - 0.3 ? voiture.m.haut[2][1] : toit;
      const large2 = 1.6 - 0.6 * vu;
      locale.compose(p.set(x, haut * 0.52, 0), q.setFromEuler(angles.set(0, PI / 2 + 0.5 * sin(i * 2.4 + s.grain), 0.25 * sin(i * 3.1 + s.grain))), e.set((large + 0.1) * large2, haut * 0.6 * large2, 1));
      this.ficelles.setMatrixAt(n, m.multiplyMatrices(voiture.libre, locale));
      n += 1;
    }
    if (s.t >= FICELER) this.#sauter(s);
    return n;
  }

  /** Une doublure prend la place de la voiture, qui quitte la rue. */
  #doubler(s) {
    const { voiture, c, garee } = s.cible;
    const { auto } = s;
    auto.habiller({ modele: voiture.modele, teinte: '#ffffff', plaque: voiture.plaque });
    auto.couleur.copy(voiture.couleur);
    voiture.libre = null;
    if (c) this.rue.circulation.retirer(c);
    else {
      voiture.visible = false;
      for (const b of garee.boites) b.active = false;
      this.absentes.push({ garee, reste: ABSENCE + random() * 20 });
    }
    Object.assign(auto, { visible: true, libre: s.matrice, feux: 0, frein: 0, cligno: 2, conduite: false });
  }

  /** BOUM : elle part en l'air. */
  #sauter(s) {
    const { voiture } = s.cible;
    s.depart.decompose(s.p, s.q, e);
    this.#doubler(s);
    s.v.copy(s.dir).multiplyScalar(2.2 + random()).setY(7.4 + s.rayon * 0.3);
    s.w.set((random() - 0.5) * 5, (random() - 0.5) * 3, (random() < 0.5 ? -1 : 1) * (3.4 + random() * 2.4));
    Object.assign(s, { etat: 'vol', t: 0 });
    p.copy(s.p).setY(s.p.y + 0.6);
    this.effets.explosion(p, s.rayon);
    this.surBoum(p, s.rayon, voiture);
  }

  /** Lancée : un mur, le sol ou une autre voiture l'arrête, et elle éclate là. */
  #filer(s, dt) {
    const vite = s.v.length();
    v.copy(s.v).divideScalar(max(0.1, vite));
    p.copy(s.p).setY(s.p.y + 0.7);
    lancerRayon(this.collisions, p, v, vite * dt + 1.1, touche);
    if (!touche.axe && s.t < 2.6) {
      this.#voler(s, dt);
      return;
    }
    p.addScaledVector(v, max(0, touche.t - 1.1));
    s.p.copy(p).setY(p.y - 0.4);
    s.v.multiplyScalar(-0.18).setY(5);
    const { voiture } = s.cible;
    this.effets.explosion(p, s.rayon);
    this.surBoum(w.copy(p), s.rayon, voiture);
    this.#defaire(s);
  }

  #voler(s, dt) {
    const { auto } = s;
    s.v.y -= PESANTEUR * dt;
    s.p.addScaledVector(s.v, dt);
    const vite = s.w.length();
    s.q.premultiply(tour.setFromAxisAngle(w.copy(s.w).divideScalar(vite), vite * dt));
    // Elle tourne autour de son milieu, pas de ses roues.
    e.set(0, -0.7, 0).applyQuaternion(s.q);
    s.matrice.compose(v.copy(s.p).add(e).setY(s.p.y + e.y + 0.7), s.q, e.set(1, 1, 1));
    Object.assign(auto, { x: s.p.x, y: max(-0.12, s.p.y), z: s.p.z });
    if (s.etat === 'vol' && s.t >= VOLER) this.#defaire(s);
  }

  /** En haut de sa course, elle tombe en morceaux. */
  #defaire(s) {
    const { auto } = s;
    const { m: modele, modele: nom } = auto;
    const genre = nom === 'taxi' ? 'berline' : nom;
    const { mesures } = this.voitures;
    const milieu = p.copy(s.p).setY(s.p.y + 0.7).clone();
    const lancer = (cle, place, options, demiTour = false) => {
      const piece = this.morceaux.find((x) => !x.visible) ?? this.morceaux[0];
      piece.cle = cle;
      piece.couleur.copy(auto.couleur);
      placer(s.matrice, place, p, q);
      if (demiTour) q.multiply(tour.setFromAxisAngle(e.set(0, 1, 0), PI));
      v.copy(p).sub(milieu).normalize().multiplyScalar(3.4 + random() * 3.2).addScaledVector(s.v, 0.5);
      v.y += 1.6 + random() * 3.4;
      w.set((random() - 0.5) * 15, (random() - 0.5) * 11, (random() - 0.5) * 15);
      this.debris.lancer(piece, { p, q, v, w, ...options });
    };
    const portiere = mesures[`${genre}-portiere`];
    const [px, py, pz] = portiere.place;
    for (const cote of [1, -1]) {
      lancer(`${genre}-portiere`, [px, py, cote * pz], { demi: portiere.demi }, cote < 0);
      if (QUATRE_PORTES.has(nom)) lancer(`${genre}-portiere`, [px - portiere.demi[0] * 1.8, py, cote * pz], { demi: portiere.demi, gonfle: e.set(0.86, 0.96, 1).clone() }, cote < 0);
      const { place: [bx, by], demi } = mesures[`${genre}-parechocs`];
      lancer(`${genre}-parechocs`, [cote > 0 ? bx : 0.2 - modele.long[1], by, 0], { demi }, cote < 0);
    }
    for (const nomPiece of ['capot', 'toit']) lancer(`${genre}-${nomPiece}`, mesures[`${genre}-${nomPiece}`].place, { demi: mesures[`${genre}-${nomPiece}`].demi });
    const { x: essieux, r, voie, large, style } = modele.roues;
    for (const x of essieux) for (const cote of [1, -1]) lancer(`roue-${style}-1`, [x, r, cote * voie], { roue: [1, 0.5], gonfle: e.set(r, r, large).clone(), taille: r, vie: 13 }, cote < 0);
    this.effets.etoile(milieu, s.rayon * 0.62, 0.17);
    this.effets.fumee(milieu, 9, s.rayon * 0.62, { chaud: 0.75, monte: 0.8 });
    this.effets.tolerie(milieu, 34, `#${auto.couleur.getHexString()}`, 1);
    this.sons.jouer('defait');
    Object.assign(auto, { visible: false, libre: null, cligno: 0 });
    Object.assign(s, { etat: null, cible: null });
  }

  /** Une voiture garée est remplacée quand personne ne regarde. */
  #revenir(dt, { position, cap }) {
    for (let i = this.absentes.length - 1; i >= 0; i -= 1) {
      const a = this.absentes[i];
      const { voiture, boites } = a.garee;
      a.reste -= dt;
      if (a.reste > 0) continue;
      const [dx, dz] = [voiture.x - position.x, voiture.z - position.z];
      const d = hypot(dx, dz);
      if (d < LOIN || (d < 55 && cos(Math.atan2(dx, dz) - cap) > 0.25)) continue;
      voiture.couleur.set(voiture.modele === 'fourgon' ? '#f1efe9' : auHasard(COULEURS));
      voiture.visible = true;
      for (const b of boites) b.active = true;
      this.absentes.splice(i, 1);
    }
  }
}
