import {
  CanvasTexture, Color, GreaterDepth, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion,
  ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, Vector3,
} from '../lib/three.js';
import { CONFIG } from '../config.js';
import { fusionner, jeter } from './fusion.js';
import { animerEcran, BOITIER, cablesInternes, modele, STYLE_BOITIER, SUPPORTS, vitreBoitier } from './objets.js';
import { branchements } from './pieces/cables.js';
import { APPART, EMPLACEMENTS } from './plan.js';

/** Représentation 3D des emplacements et de leurs machines. */

export const ECHELLE_PC = 1.15;

/** Au-delà de cette distance, les vis et les composants minuscules ne se voient plus. */
export const DE_PRES = 2.8;
/** Vu de la rue ou d'une boutique d'en face, un PC se résume à son boîtier et à ses lumières. */
const DE_LOIN = 9;

const cleDe = (lieu, rang) => `${lieu}/${rang}`;
const lisse = (t) => t * t * (3 - 2 * t);

/** Repère de montage d'une pièce, dans le repère de la machine. */
export function support(type, place = 0) {
  if (type === 'boitier') return { x: 0, y: 0, z: 0 };
  const s = SUPPORTS[type];
  return Array.isArray(s) ? s[Math.min(place, s.length - 1)] : s;
}

/** Quatre points de la vitre, par où la lumière de la pièce entre dans le boîtier. */
const JOURS = [[-0.115, 0.13], [0.095, 0.13], [-0.115, 0.355], [0.095, 0.355]];
const VITRE = { l: 0.42, h: 0.445, z: BOITIER.p / 2 };

/** Lumière reçue par un point à l'intérieur du boîtier : plus on est au fond ou tourné vers le dos, plus il fait sombre. */
function clarteBoitier(p, n) {
  if (p.x < -0.2275 || p.x > 0.2135 || p.y < 0.0142 || p.y > 0.4728 || p.z < -0.1002 || p.z > 0.106) return 1;
  let e = 0;
  for (const [x, y] of JOURS) {
    const dx = x - p.x;
    const dy = y - p.y;
    const dz = VITRE.z - p.z;
    const r2 = Math.max(0.006, dx * dx + dy * dy + dz * dz);
    e += Math.max(0, n.x * dx + n.y * dy + n.z * dz) * dz / (r2 * r2);
  }
  return Math.min(1, 0.36 + 0.72 * ((e * VITRE.l * VITRE.h) / (4 * Math.PI)) ** 0.8);
}

function assemblerPC(m) {
  const g = new Group();
  g.add(modele('boitier', m.pieces.boitier, true), cablesInternes(m));
  for (const [type, niveau] of Object.entries(m.pieces)) {
    if (type === 'boitier' || niveau === null) continue;
    const o = modele(type, niveau, true);
    const s = support(type);
    o.position.set(s.x, s.y, s.z);
    g.add(o);
  }
  m.gpu.forEach((niveau, i) => {
    const o = modele('carteGraphique', niveau, true);
    const s = support('carteGraphique', i);
    o.position.set(s.x, s.y, s.z);
    g.add(o);
  });
  if (m.marche) g.add(vitreBoitier(m.pieces.boitier));
  return g;
}

/** Éteint ce qui brille quand la machine est arrêtée. */
const eteint = (matieres) => (matiere) => {
  if (matiere === matieres.lumineux || matiere === matieres.ecranCarte) return matieres.lumineuxEteint;
  if (matiere === matieres.gravureNeon) return matieres.gravure;
  if (matiere === matieres.decalqueNeon) return matieres.decalque;
  return matiere === matieres.neon ? matieres.etiquette : matiere;
};

/** Un PC complet d'un seul tenant, éteint et vitre fermée : pour le porter ou le poser par terre. */
export function pcEntier(m, matieres) {
  const g = assemblerPC({ ...m, marche: false });
  g.add(vitreBoitier(m.pieces.boitier));
  const corps = fusionner(g, { matierePale: matieres.pale, remplacer: eteint(matieres), clarte: clarteBoitier });
  for (const f of corps.userData.fins) f.userData.fin = true;
  return corps;
}

/** Ce qu'on ne distingue plus de loin : les pièces, à travers la vitre. */
const interieurDe = (corps, { metal, plastique, brosse, mat, tresse }) => corps.children.filter((o) => !corps.userData.fins.includes(o) && (corps.userData.rotors.includes(o) || [metal, plastique, brosse, mat, tresse].includes(o.material)));

/** Le même, allumé : ses hélices restent à part, à qui veut les faire tourner. */
export function pcAllume(m, matieres) {
  const g = assemblerPC({ ...m, marche: true });
  const corps = fusionner(g, { matierePale: matieres.pale, clarte: clarteBoitier });
  for (const f of corps.userData.fins) f.userData.fin = true;
  corps.userData.dedans = interieurDe(corps, matieres);
  return corps;
}

const POLICE = 'Barlow, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/** Prix d'un emplacement à débloquer : deux lignes blanches, sans panneau. */
export function pancarte(texte) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.shadowColor = 'rgba(0, 0, 0, 0.6)';
  x.shadowBlur = 12;
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  x.font = `500 34px ${POLICE}`;
  x.fillText('Emplacement', 192, 44);
  x.font = `600 62px ${POLICE}`;
  x.fillText(texte, 192, 102, 370);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(0.42, 0.175, 1);
  return s;
}

let trace = null;

/** Contour blanc posé à plat : l'empreinte d'une machine qui n'est pas encore là. */
export function empreinte(l, p, force = 1) {
  if (!trace) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const x = c.getContext('2d');
    x.strokeStyle = '#ffffff';
    x.lineWidth = 5;
    x.setLineDash([26, 17]);
    x.strokeRect(8, 8, 496, 496);
    trace = { plan: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), carte: new CanvasTexture(c), matieres: new Map() };
    trace.carte.anisotropy = 8;
  }
  if (!trace.matieres.has(force)) {
    trace.matieres.set(force, new MeshBasicMaterial({
      map: trace.carte, transparent: true, opacity: force, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
  }
  const m = new Mesh(trace.plan, trace.matieres.get(force));
  m.scale.set(l, 1, p);
  m.position.y = 0.003;
  return m;
}

/**
 * Aperçu blanc d'une pièce à sa future place. Une première passe n'écrit que la profondeur :
 * on voit une seule surface nette, pas l'empilement de tout ce qu'il y a derrière.
 */
export function apercu(objet, matieres, matiere = matieres.fantome) {
  const g = fusionner(objet, { remplacer: () => matiere, sansFin: true });
  for (const m of [...g.children]) {
    const fond = new Mesh(m.geometry, matieres.fantomeFond);
    fond.renderOrder = 4;
    m.renderOrder = 5;
    for (const o of [m, fond]) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
    g.add(fond);
  }
  return g;
}

/**
 * Aperçu blanc d'un câble, de la prise à la machine. Le fil garde une épaisseur visible même sur un petit écran,
 * une lueur le parcourt vers la machine, et ce qui passe derrière un objet reste deviné.
 */
export function apercuCable(objet, matieres, arrivee) {
  const g = fusionner(objet, { remplacer: () => matieres.fantomeCable, sansFin: true });
  matieres.fantomeCable.uniforms.uArrivee.value.copy(arrivee);
  for (const m of [...g.children]) {
    const cache = new Mesh(m.geometry, matieres.fantomeCableCache);
    cache.renderOrder = 4;
    m.renderOrder = 5;
    for (const o of [m, cache]) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
    g.add(cache);
  }
  return g;
}

export class Machines3D {
  constructor(scene, partie, matieres, reperes, decor = scene) {
    this.scene = scene;
    // Ce qui reste dans l'appartement, caché quand on ne peut pas le voir
    this.decor = decor;
    this.partie = partie;
    this.matieres = matieres;
    this.reperes = reperes;
    this.vues = new Map();
    this.vols = [];
    this.temps = 0;

    matieres.lumineuxEteint = new MeshStandardMaterial({ vertexColors: true, color: new Color(0.16, 0.16, 0.17), roughness: 0.35 });
    matieres.fantomeFond = new MeshBasicMaterial({ colorWrite: false, transparent: true });
    matieres.fantome = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTemps: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vM;
        void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vM = mat3( modelMatrix ) * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
      // Blanc mat : les faces du dessus un peu plus claires, les bords plus présents, et une respiration lente.
      fragmentShader: `uniform float uTemps; varying vec3 vN; varying vec3 vV; varying vec3 vM;
        void main() { float bord = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ); vec3 m = abs( normalize( vM ) ); float jour = 0.8 * m.x + 0.9 * m.z + m.y; gl_FragColor = vec4( vec3( min( 1.0, jour ) ), ( 0.4 + 0.42 * bord * bord ) * ( 0.92 + 0.08 * sin( uTemps * 2.6 ) ) ); }`,
    });
    // Le même blanc, à peine posé : la pièce qu'on désigne.
    matieres.surligne = matieres.fantome.clone();
    matieres.surligne.fragmentShader = matieres.fantome.fragmentShader.replace('0.4 + 0.42 * bord * bord', '0.2 + 0.62 * bord * bord');
    matieres.surligne.uniforms = matieres.fantome.uniforms;
    const uniforms = { uTemps: matieres.fantome.uniforms.uTemps, uArrivee: { value: new Vector3() } };
    const cable = (force, options) => new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...uniforms, uForce: { value: force } },
      vertexShader: `varying vec3 vP;
        void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); p.xyz += normalize( normalMatrix * normal ) * min( 0.012, 0.0019 * -p.z ); vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uTemps; uniform float uForce; uniform vec3 uArrivee; varying vec3 vP;
        void main() { float onde = pow( 0.5 + 0.5 * sin( distance( vP, uArrivee ) * 7.0 + uTemps * 5.0 ), 3.0 ); gl_FragColor = vec4( vec3( 1.0 ), uForce * ( 0.62 + 0.38 * onde ) ); }`,
      ...options,
    });
    matieres.fantomeCable = cable(0.96);
    matieres.fantomeCableCache = cable(0.46, { depthFunc: GreaterDepth });

    EMPLACEMENTS.appart.forEach((place, rang) => {
      const groupe = new Group();
      groupe.position.set(place.x, place.y, place.z);
      groupe.rotation.y = place.cap;
      decor.add(groupe);
      this.vues.set(cleDe('appart', rang), { lieu: 'appart', rang, place, groupe, corps: null, marche: false, regime: 0 });
    });

    // Une seule lumière colorée pour tout l'établi.
    this.lueur = new PointLight('#8f7bff', 0, 3.6, 1.6);
    this.lueur.position.set(1, 4.7, -12.35);
    this.lueur.layers.enable(1);
    scene.add(this.lueur);

    partie.sur('machine', ({ lieu, rang }) => {
      if (lieu !== 'appart') return;
      // Pendant le vol d'une pièce, on attend qu'elle arrive.
      if (!this.vols.some((v) => v.cle === cleDe(lieu, rang))) this.rafraichir(lieu, rang);
    });
    partie.sur('emplacement', ({ lieu }) => { if (lieu === 'appart') this.toutRafraichir(); });
    partie.sur('nouvelle-partie', () => this.toutRafraichir());
    this.toutRafraichir();
  }

  toutRafraichir() {
    for (const vue of this.vues.values()) this.rafraichir(vue.lieu, vue.rang);
  }

  vue(lieu, rang) {
    return this.vues.get(cleDe(lieu, rang));
  }

  rafraichir(lieu, rang) {
    const vue = this.vue(lieu, rang);
    if (!vue) return;
    const e = this.partie.emplacement(lieu, rang);
    jeter(vue.corps);
    vue.corps = null;
    jeter(vue.cables);
    vue.cables = null;
    vue.pancarte?.removeFromParent();
    vue.pancarte = null;
    vue.rotors = [];

    vue.empreinte?.removeFromParent();
    vue.empreinte = null;
    const m = e.machine;
    if (!m) {
      const precedent = rang === 0 || this.partie.emplacement(lieu, rang - 1).ouvert;
      if (!e.ouvert && !precedent) return;
      vue.empreinte = empreinte(BOITIER.l * ECHELLE_PC, BOITIER.p * ECHELLE_PC, e.ouvert ? 0.75 : 0.45);
      vue.groupe.add(vue.empreinte);
      if (e.ouvert) return;
      vue.pancarte = pancarte(`${CONFIG.lieux[lieu].emplacements[rang].toLocaleString('fr-FR')} €`);
      vue.pancarte.position.y = 0.3;
      vue.groupe.add(vue.pancarte);
      return;
    }
    const { matieres } = this;
    vue.corps = fusionner(assemblerPC(m), { matierePale: matieres.pale, remplacer: m.marche ? undefined : eteint(matieres), clarte: clarteBoitier });
    vue.vitre = vue.corps.children.find((o) => o.material === matieres.verreFume) ?? null;
    vue.corps.scale.setScalar(ECHELLE_PC);
    vue.rotors = vue.corps.userData.rotors;
    vue.dedans = interieurDe(vue.corps, matieres);
    // Une boîte simple projette l'ombre de toute la machine.
    const silhouette = new Mesh(this.reperes.cube, this.reperes.ombre);
    silhouette.castShadow = true;
    silhouette.scale.set(BOITIER.l, BOITIER.h, BOITIER.p * 0.96);
    silhouette.position.set(0, BOITIER.h / 2, 0);
    vue.corps.add(silhouette);
    vue.groupe.add(vue.corps);
    vue.marche = m.marche;
    this.#cabler(vue, m);
    this.#eclairer();
  }

  /** Courant et Ethernet, des vraies prises au dos du PC jusqu'au mur et à la box. */
  #brancher(vue, { courant, reseau }) {
    const { box, multiprise } = this.reperes;
    const e = ECHELLE_PC;
    const { x, y, z } = vue.place;
    const dos = x - (BOITIER.l / 2) * e;
    // La prise murale la plus proche du dos de la machine
    const px = multiprise.x + Math.max(0, Math.round((dos - 0.06 - multiprise.x) / multiprise.pas)) * multiprise.pas;
    const trajet = branchements({
      dos: { x: dos, courant: [y + 0.046 * e, z - 0.0705 * e], reseau: [y + 0.3255 * e, z - 0.0821 * e] },
      prise: [px, multiprise.y, multiprise.z],
      box: [box.x - 0.06 + vue.rang * 0.024, box.y, box.z],
      rail: box.y - 0.112 - vue.rang * 0.011,
      mur: APPART.z0,
      courant,
      reseau,
      echelle: e,
    });
    trajet.traverse((o) => { o.userData.jetable = o.isMesh; });
    return trajet;
  }

  #cabler(vue, m) {
    if (!m.courant && !m.reseau) return;
    vue.cables = this.#brancher(vue, m);
    this.decor.add(vue.cables);
  }

  #eclairer() {
    const couleur = new Color(0, 0, 0);
    let n = 0;
    let x = 0;
    for (const vue of this.vues.values()) {
      const m = this.partie.emplacement(vue.lieu, vue.rang).machine;
      if (!m?.marche) continue;
      const c = new Color(STYLE_BOITIER[m.pieces.boitier].lueur ?? '#9fc4ff');
      couleur.add(c);
      x += vue.place.x;
      n += 1;
    }
    this.lueurVisee = n ? 0.8 + n * 0.4 : 0;
    if (n) {
      this.lueur.color.copy(couleur.multiplyScalar(1 / n));
      this.lueur.position.x = x / n;
    }
  }

  /** Position, orientation et échelle d'une pièce montée, dans le monde. */
  repere(lieu, rang, type, place) {
    const vue = this.vue(lieu, rang);
    const s = support(type, place);
    vue.groupe.updateMatrixWorld(true);
    return {
      position: vue.groupe.localToWorld(new Vector3(s.x, s.y, s.z).multiplyScalar(ECHELLE_PC)),
      quaternion: vue.groupe.getWorldQuaternion(new Quaternion()),
      echelle: ECHELLE_PC,
    };
  }

  /** Fait voler une pièce depuis la main jusqu'à sa place, puis met la machine à jour. */
  installer(lieu, rang, poses, depart, surPose) {
    const cle = cleDe(lieu, rang);
    poses.forEach((pose, i) => {
      const arrivee = this.repere(lieu, rang, pose.type, pose.place);
      const objet = modele(pose.type, pose.niveau, true);
      objet.position.copy(depart.position);
      objet.quaternion.copy(depart.quaternion);
      objet.scale.setScalar(depart.echelle);
      objet.visible = i === 0;
      this.scene.add(objet);
      this.vols.push({ cle, objet, depart, arrivee, t: -i * 0.09, duree: 0.24, fin: () => surPose?.(arrivee.position, pose), dernier: i === poses.length - 1, lieu, rang });
    });
  }

  /** Aperçu blanc de la pièce à sa future place, ou du câble tout au long de son trajet, ou rien. */
  montrerFantome(cible) {
    const cle = cible ? `${cible.cable ?? cible.type}/${cible.niveau}/${cible.lieu}/${cible.rang}/${cible.place}` : '';
    if (cle === this.cleFantome) return;
    this.cleFantome = cle;
    jeter(this.fantome);
    this.fantome = null;
    if (!cible) return;
    if (cible.cable) {
      const vue = this.vue(cible.lieu, cible.rang);
      const trajet = this.#brancher(vue, { [cible.cable]: true });
      this.fantome = apercuCable(trajet, this.matieres, new Vector3(vue.place.x - BOITIER.l / 2, vue.place.y + (cible.cable === 'courant' ? 0.05 : 0.37), vue.place.z));
      jeter(trajet);
      this.scene.add(this.fantome);
      return;
    }
    const o = apercu(modele(cible.type, cible.niveau, true), this.matieres);
    const r = this.repere(cible.lieu, cible.rang, cible.type, cible.place);
    o.position.copy(r.position);
    o.quaternion.copy(r.quaternion);
    o.scale.setScalar(r.echelle * 1.004);
    this.fantome = o;
    this.scene.add(o);
  }

  /** Voile blanc sur une pièce montée : { lieu, rang, type, niveau, place }, ou rien. */
  surligner(cible) {
    const cle = cible ? `${cible.type}/${cible.niveau}/${cible.place}/${cible.rang}` : '';
    if (cle === this.cleSurligne) return;
    this.cleSurligne = cle;
    jeter(this.surligne);
    this.surligne = null;
    if (!cible) return;
    const o = apercu(modele(cible.type, cible.niveau, true), this.matieres, this.matieres.surligne);
    const r = this.repere(cible.lieu, cible.rang, cible.type, cible.place);
    o.position.copy(r.position);
    o.quaternion.copy(r.quaternion);
    o.scale.setScalar(r.echelle * 1.004);
    this.surligne = o;
    this.scene.add(o);
  }

  /** Ouvre la vitre d'un PC le temps de regarder dedans. */
  ouvrirVitre(rang) {
    this.vitreOuverte = rang;
  }

  avancer(dt, camera) {
    this.temps += dt;
    animerEcran(dt, this.partie);
    this.matieres.fantome.uniforms.uTemps.value = this.temps;
    for (const vue of this.vues.values()) {
      if (vue.pancarte) {
        // De près, le panneau rapetisse pour ne pas boucher la vue.
        const d = Math.hypot(camera.position.x - vue.place.x, camera.position.y - vue.place.y - 0.3, camera.position.z - vue.place.z);
        const taille = Math.min(1, Math.max(0.42, d / 2.6));
        vue.pancarte.scale.set(0.38 * taille, 0.158 * taille, 1);
        vue.pancarte.position.y = 0.3 + Math.sin(this.temps * 2 + vue.rang) * 0.015;
      }
      if (!vue.corps) continue;
      if (vue.vitre) vue.vitre.visible = this.vitreOuverte !== vue.rang;
      const distance = camera.position.distanceTo(vue.groupe.position);
      for (const m of vue.corps.userData.fins) m.visible = distance < DE_PRES;
      for (const m of vue.dedans) m.visible = distance < DE_LOIN;
      const vise = vue.marche ? 1 : 0;
      vue.regime += (vise - vue.regime) * Math.min(1, dt * 1.6);
      if (vue.regime > 0.01) for (const r of vue.rotors) r.rotateZ(dt * r.userData.vitesse * 2.4 * vue.regime);
    }
    const scintille = this.lueurVisee ? 1 + Math.sin(this.temps * 3) * 0.03 : 1;
    this.lueur.intensity += ((this.lueurVisee ?? 0) * scintille - this.lueur.intensity) * Math.min(1, dt * 4);

    for (const vol of this.vols) {
      vol.t += dt;
      if (vol.t < 0) continue;
      vol.objet.visible = true;
      const t = Math.min(1, vol.t / vol.duree);
      const k = lisse(t);
      vol.objet.position.lerpVectors(vol.depart.position, vol.arrivee.position, k);
      vol.objet.position.y += Math.sin(k * Math.PI) * 0.05;
      vol.objet.quaternion.slerpQuaternions(vol.depart.quaternion, vol.arrivee.quaternion, k);
      vol.objet.scale.setScalar(vol.depart.echelle + (vol.arrivee.echelle - vol.depart.echelle) * k);
    }
    const finis = this.vols.filter((v) => v.t >= v.duree);
    if (finis.length) {
      this.vols = this.vols.filter((v) => v.t < v.duree);
      for (const vol of finis) {
        vol.objet.removeFromParent();
        vol.fin();
      }
      for (const vol of finis) if (!this.vols.some((v) => v.cle === vol.cle)) this.rafraichir(vol.lieu, vol.rang);
    }
  }
}

