import {
  AdditiveBlending, CanvasTexture, CatmullRomCurve3, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, Quaternion,
  ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, TubeGeometry, Vector3,
} from '../lib/three.js';
import { CONFIG } from '../config.js';
import { complete } from '../logique/machines.js';
import { fusionner, jeter } from './fusion.js';
import { BOITIER, modele, STYLE_BOITIER, SUPPORTS, vitreBoitier } from './objets.js';
import { EMPLACEMENTS } from './plan.js';

/** Représentation 3D des emplacements et de leurs machines. */

export const ECHELLE_PC = 1.15;

const cleDe = (lieu, rang) => `${lieu}/${rang}`;
const lisse = (t) => t * t * (3 - 2 * t);

/** Repère de montage d'une pièce, dans le repère de la machine. */
export function support(type, place = 0) {
  if (type === 'boitier') return { x: 0, y: 0, z: 0 };
  const s = SUPPORTS[type];
  return Array.isArray(s) ? s[Math.min(place, s.length - 1)] : s;
}

function assemblerPC(m) {
  const g = new Group();
  g.add(modele('boitier', m.pieces.boitier));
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

/** Panneau flottant avec un cadenas et un prix. */
function pancarte(texte) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(18, 24, 28, 0.88)';
  x.beginPath();
  x.roundRect(4, 4, 376, 152, 40);
  x.fill();
  x.strokeStyle = '#ffb35c';
  x.lineWidth = 5;
  x.stroke();
  x.fillStyle = '#ffb35c';
  x.beginPath();
  x.roundRect(38, 72, 62, 50, 9);
  x.fill();
  x.lineWidth = 10;
  x.beginPath();
  x.arc(69, 70, 20, Math.PI, 0);
  x.stroke();
  x.fillStyle = '#ffffff';
  x.font = '800 58px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  x.fillText(texte, 236, 84, 250);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(0.42, 0.175, 1);
  return s;
}

export class Machines3D {
  constructor(scene, partie, matieres, reperes) {
    this.scene = scene;
    this.partie = partie;
    this.matieres = matieres;
    this.reperes = reperes;
    this.vues = new Map();
    this.vols = [];
    this.temps = 0;

    matieres.lumineuxEteint = new MeshStandardMaterial({ vertexColors: true, color: new Color(0.16, 0.16, 0.17), roughness: 0.35 });
    matieres.fantome = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTemps: { value: 0 }, uCouleur: { value: new Color('#38ff9c') } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( -p.xyz ); vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uTemps; uniform vec3 uCouleur; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() { float b = pow( 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ), 1.6 ); float s = 0.5 + 0.5 * sin( vP.y * 90.0 - uTemps * 7.0 ); float p = 0.72 + 0.28 * sin( uTemps * 5.0 ); gl_FragColor = vec4( uCouleur * ( 0.16 + b * 0.95 + s * 0.1 ) * p, 1.0 ); }`,
    });

    for (const [lieu, places] of Object.entries(EMPLACEMENTS)) {
      places.forEach((place, rang) => {
        const groupe = new Group();
        groupe.position.set(place.x, place.y, place.z);
        groupe.rotation.y = place.cap;
        scene.add(groupe);
        this.vues.set(cleDe(lieu, rang), { lieu, rang, place, groupe, corps: null, marche: false, regime: 0 });
      });
    }

    // Une seule lumière colorée pour tout l'établi.
    this.lueur = new PointLight('#8f7bff', 0, 3.6, 1.6);
    this.lueur.position.set(1, 4.7, -12.35);
    this.lueur.layers.enable(1);
    scene.add(this.lueur);

    partie.sur('machine', ({ lieu, rang }) => {
      // Pendant le vol d'une pièce, on attend qu'elle arrive.
      if (!this.vols.some((v) => v.cle === cleDe(lieu, rang))) this.rafraichir(lieu, rang);
    });
    partie.sur('emplacement', ({ lieu }) => this.toutRafraichir(lieu));
    partie.sur('nouvelle-partie', () => this.toutRafraichir());
    this.toutRafraichir();
  }

  toutRafraichir(lieu = null) {
    for (const vue of this.vues.values()) if (lieu === null || vue.lieu === lieu) this.rafraichir(vue.lieu, vue.rang);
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

    if (!e.ouvert) {
      const precedent = rang === 0 || this.partie.emplacement(lieu, rang - 1).ouvert;
      if (precedent) {
        vue.pancarte = pancarte(`${CONFIG.lieux[lieu].emplacements[rang].toLocaleString('fr-FR')} €`);
        vue.pancarte.position.y = 0.3;
        vue.groupe.add(vue.pancarte);
      }
      return;
    }
    const m = e.machine;
    if (!m) return;
    const { matieres } = this;
    const eteindre = (matiere) => {
      if (m.marche) return matiere;
      if (matiere === matieres.lumineux) return matieres.lumineuxEteint;
      return matiere === matieres.neon ? matieres.etiquette : matiere;
    };
    vue.corps = fusionner(assemblerPC(m), { matierePale: matieres.pale, remplacer: eteindre });
    vue.corps.scale.setScalar(ECHELLE_PC);
    vue.rotors = vue.corps.userData.rotors;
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

  #cabler(vue, m) {
    if (vue.lieu !== 'appart' || (!m.courant && !m.reseau)) return;
    const { box, multiprise } = this.reperes;
    const g = new Group();
    const e = ECHELLE_PC;
    const x0 = vue.place.x - (BOITIER.l / 2) * e;
    const tuyau = (points, rayon, couleur) => {
      const courbe = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.45);
      const t = new Mesh(new TubeGeometry(courbe, 36, rayon, 7), new MeshStandardMaterial({ color: couleur, roughness: 0.55 }));
      t.userData.jetable = true;
      g.add(t);
    };
    const { y } = vue.place;
    if (m.courant) {
      tuyau([[x0, y + 0.07, -13.05], [x0 - 0.05, y + 0.06, -13.08], [x0 - 0.075, y + 0.012, -13.18], [x0 - 0.06, y + 0.02, -13.3], [x0 - 0.05, multiprise.y, multiprise.z + 0.01]], 0.0055, '#1a1c1f');
    }
    if (m.reseau) {
      tuyau([[x0, y + 0.34, -13.09], [x0 - 0.06, y + 0.36, -13.12], [x0 - 0.075, y + 0.7, -13.3], [(x0 + box.x) / 2, box.y - 0.14, -13.36], [box.x - 0.06 + vue.rang * 0.024, box.y - 0.03, -13.36], [box.x - 0.06 + vue.rang * 0.024, box.y, box.z]], 0.0042, '#2f7de0');
    }
    vue.cables = g;
    this.scene.add(g);
  }

  #eclairer() {
    const couleur = new Color(0, 0, 0);
    let n = 0;
    let x = 0;
    for (const vue of this.vues.values()) {
      if (vue.lieu !== 'appart') continue;
      const m = this.partie.emplacement(vue.lieu, vue.rang).machine;
      if (!m?.marche) continue;
      const c = new Color(STYLE_BOITIER[m.pieces.boitier].lueur ?? '#9fc4ff');
      couleur.add(c);
      x += vue.place.x;
      n += 1;
    }
    this.lueurVisee = n ? 1.1 + n * 0.7 : 0;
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

  /** Hologramme vert de la pièce à sa future place, ou rien. */
  montrerFantome(cible) {
    const cle = cible ? `${cible.type}/${cible.niveau}/${cible.lieu}/${cible.rang}/${cible.place}` : '';
    if (cle === this.cleFantome) return;
    this.cleFantome = cle;
    this.fantome?.removeFromParent();
    this.fantome = null;
    if (!cible) return;
    const o = modele(cible.type, cible.niveau, true);
    o.traverse((m) => {
      if (m.isMesh) {
        m.material = this.matieres.fantome;
        m.castShadow = false;
        m.receiveShadow = false;
      }
    });
    const r = this.repere(cible.lieu, cible.rang, cible.type, cible.place);
    o.position.copy(r.position);
    o.quaternion.copy(r.quaternion);
    o.scale.setScalar(r.echelle * 1.004);
    this.fantome = o;
    this.scene.add(o);
  }

  avancer(dt, camera) {
    this.temps += dt;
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

export { complete, MeshBasicMaterial };
