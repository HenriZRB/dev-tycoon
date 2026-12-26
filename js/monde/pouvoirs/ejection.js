import { BufferAttribute, Color, CylinderGeometry, DoubleSide, Group, mergeGeometries, Mesh, MeshStandardMaterial, Vector3 } from '../../lib/three.js';
import { AU_PARACHUTE } from '../../textes-pouvoirs.js';
import { biseau } from '../pieces/atelier.js';
import { surface } from '../surfaces.js';
import { PLACE } from '../ville/carte.js';

/**
 * Personne n'est jamais blessé : bien avant que la voiture ne saute, le conducteur part sur un siège à ressort, un parachute s'ouvre,
 * et il se pose sur le trottoir, indemne et vexé. Puis il s'en va à pied.
 */

const PLACES = 3;
const TAU = Math.PI * 2;
/** Hauteur de l'assise au-dessus des pieds de celui qui est assis, et longueur du ressort au repos. */
const [ASSISE, RESSORT] = [0.44, 0.34];
const [ELAN, PESANTEUR, CHUTE] = [11.8, 13, 2.1];
/** Où marchent les passants : le milieu du trottoir. */
const TROTTOIR = 5.5;

const couleur = new Color();
const { exp, hypot, max, min, sin } = Math;

function peindre(g, teinte) {
  couleur.set(teinte);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) c.set([couleur.r, couleur.g, couleur.b], i * 3);
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}

const tige = (a, b, r) => {
  const [de, vers] = [new Vector3(...a), new Vector3(...b)];
  const long = de.distanceTo(vers);
  const g = new CylinderGeometry(r, r, long, 5, 1, true);
  g.translate(0, long / 2, 0);
  const o = new Mesh(g);
  o.position.copy(de);
  o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), vers.sub(de).normalize());
  o.updateMatrix();
  return g.applyMatrix4(o.matrix);
};

/** Le baquet, vide : l'assise en y = ASSISE, le dossier vers -z. */
const siege = () => mergeGeometries([
  peindre(biseau(0.5, 0.13, 0.5, 0.04).translate(0, ASSISE - 0.075, 0), '#33393f'),
  peindre(biseau(0.36, 0.04, 0.4, 0.018).translate(0, ASSISE - 0.01, 0.02), '#e8674a'),
  peindre(biseau(0.5, 0.66, 0.12, 0.04).rotateX(-0.16).translate(0, ASSISE + 0.27, -0.27), '#33393f'),
  peindre(biseau(0.34, 0.5, 0.04, 0.016).rotateX(-0.16).translate(0, ASSISE + 0.27, -0.205), '#e8674a'),
  peindre(biseau(0.28, 0.17, 0.1, 0.03).rotateX(-0.16).translate(0, ASSISE + 0.7, -0.335), '#33393f'),
  peindre(biseau(0.44, 0.03, 0.44, 0.01).translate(0, ASSISE - 0.155, 0), '#aeb4b9'),
]);

/** Six tours de fil d'acier, d'une hauteur de 1 : on l'étire à volonté. */
const ressort = () => peindre(surface((u, v, s) => {
  const [a, b] = [v * TAU * 6, u * TAU];
  const r = 0.17 + 0.017 * Math.cos(b);
  return s.set(sin(a) * r, v + 0.045 * sin(b), Math.cos(a) * r);
}, 6, 84), '#d5dadd');

/** La toile : dix quartiers, deux couleurs, et les suspentes. L'attache est en y = 0. */
function parachute() {
  const morceaux = [];
  const [R, H] = [1.25, 2.1];
  for (let i = 0; i < 10; i += 1) {
    morceaux.push(peindre(surface((u, v, s) => {
      const a = ((i + u) / 10) * TAU;
      const b = v * 1.32;
      // Chaque quartier gonfle entre ses coutures, et le bord fait des vagues.
      const r = R * sin(b) * (1 + 0.075 * sin(u * Math.PI) * sin(b));
      return s.set(sin(a) * r, H + 0.86 * (Math.cos(b) - Math.cos(1.32)) + 0.13 * v ** 6 * sin(u * Math.PI), Math.cos(a) * r);
    }, 4, 6, { ferme: false }), i % 2 ? '#fbf3e2' : '#ff7352'));
  }
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU;
    morceaux.push(peindre(tige([sin(a) * R * 0.968, H, Math.cos(a) * R * 0.968], [sin(a) * 0.17, 0.05, Math.cos(a) * 0.12], 0.0065), '#f2ede2'));
  }
  return mergeGeometries(morceaux.map((g) => { for (const nom of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(nom)) g.deleteAttribute(nom); return g; }));
}

export class Ejection {
  /** dire(personne, phrase, duree) */
  constructor({ scene, gens, collisions, effets, sons, dire }) {
    Object.assign(this, { collisions, effets, sons, dire });
    const matiere = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: DoubleSide });
    const formes = [siege(), ressort(), parachute()];
    this.boites = [];
    this.derniere = '';
    this.liste = Array.from({ length: PLACES }, (_, i) => {
      const groupe = new Group();
      const [baquet, fil, toile] = formes.map((g) => new Mesh(g, matiere));
      for (const o of [baquet, fil, toile]) o.castShadow = true;
      groupe.add(baquet, fil, toile);
      groupe.visible = false;
      scene.add(groupe);
      const personne = gens.ajouter({ tenue: [['court', 'moustache'], ['chignon', 'lunettes'], ['court', 'barbe']][i], couleurs: { peau: ['#e8b48f', '#8a5636', '#d39c74'][i], cheveux: ['#4a3122', '#1c1a1c', '#93442a'][i], bas: '#3b4a5f' }, taille: 0.98 });
      personne.visible = false;
      return { groupe, baquet, fil, toile, personne, etat: null, t: 0, p: new Vector3(), v: new Vector3(), base: new Vector3(), vers: new Vector3(), ouvre: 0, sens: 1 };
    });
  }

  /** Un trottoir libre où se poser, pas trop loin de ce point. */
  #poste({ x, z }, sortie) {
    if (x < PLACE.x1 + 1) {
      const a = Math.atan2(x - PLACE.x, z - PLACE.z);
      return sortie.set(PLACE.x + sin(a) * 15.6, 0, PLACE.z + Math.cos(a) * 15.6);
    }
    const cote = z > -1.1 ? 1 : -1;
    for (const d of [1.4, -1.4, 2.8, -2.8, 4.2, -4.2, 6, -6]) {
      sortie.set(max(-44, min(42, x + d)), 0, cote * TROTTOIR);
      this.collisions.relever(sortie.x - 0.5, sortie.x + 0.5, sortie.z - 0.5, sortie.z + 0.5, this.boites);
      if (!this.boites.some((b) => b.y1 > 0.05 && b.y0 < 2 && b.x1 > sortie.x - 0.5 && b.x0 < sortie.x + 0.5 && b.z1 > sortie.z - 0.5 && b.z0 < sortie.z + 0.5)) return sortie;
    }
    return sortie;
  }

  /** Boïng. voiture : d'où il part ; habit : la couleur de sa veste. */
  ejecter(voiture, habit) {
    const o = this.liste.find((x) => !x.etat) ?? this.liste.reduce((a, b) => (b.t > a.t ? b : a));
    const toit = voiture.y + voiture.m.serre.toit.haut[1][1];
    Object.assign(o, { etat: 'ressort', t: 0, ouvre: 0, sens: Math.random() < 0.5 ? -1 : 1 });
    o.base.set(voiture.x, toit, voiture.z);
    o.p.set(voiture.x, toit + 0.1, voiture.z);
    o.v.set(0, ELAN, 0);
    this.#poste(voiture, o.vers);
    o.personne.habiller({ ...o.personne.couleurs, haut: habit, manche: habit });
    Object.assign(o.personne, { visible: true, attitude: 'assis', allure: 0, cap: voiture.cap, regarde: null });
    o.personne.angles.set(o.personne.angles.map(() => 0));
    this.sons.jouer('ressort');
    return o.personne;
  }

  #parler(o, moment) {
    const liste = AU_PARACHUTE[moment];
    let i = Math.floor(Math.random() * liste.length);
    if (liste[i] === this.derniere) i = (i + 1) % liste.length;
    this.derniere = liste[i];
    this.dire(o.personne, this.derniere, 3);
  }

  avancer(dt, joueur) {
    for (const o of this.liste) if (o.etat) this.#vivre(o, dt, joueur);
  }

  #vivre(o, dt, joueur) {
    const { p, v, personne } = o;
    o.t += dt;
    if (o.etat === 'ressort') {
      v.y -= PESANTEUR * dt;
      p.addScaledVector(v, dt);
      if (v.y < 2.2 && !o.ouvre) {
        o.ouvre = 0.001;
        this.sons.jouer('voile', 0.9);
        this.#parler(o, 'ciel');
      }
      if (v.y < -0.5) this.#passer(o, 'descente');
    } else if (o.etat === 'descente') {
      v.y += (-CHUTE - v.y) * (1 - exp(-dt * 3));
      // La toile l'emmène vers le trottoir ; il n'arrive jamais plus vite qu'à pied.
      const k = min(1, (p.y - o.vers.y) / 5);
      const [dx, dz] = [o.vers.x - p.x, o.vers.z - p.z];
      const d = hypot(dx, dz);
      const allure = min(3.2, d / max(0.25, (p.y - o.vers.y) / CHUTE));
      v.x += ((d ? dx / d : 0) * allure - v.x) * (1 - exp(-dt * 2.4));
      v.z += ((d ? dz / d : 0) * allure - v.z) * (1 - exp(-dt * 2.4));
      p.addScaledVector(v, dt);
      o.balance = sin(o.t * 2.1) * 0.2 * k;
      if (p.y <= o.vers.y) {
        p.y = o.vers.y;
        this.effets.poussiere(p, 5, 0.7);
        this.sons.jouer('poser', 0.7);
        this.#passer(o, 'pose');
      }
    } else if (o.etat === 'pose') {
      if (o.t > 0.9 && personne.attitude === 'assis') {
        Object.assign(personne, { attitude: 'raler', cap: Math.atan2(joueur.position.x - p.x, joueur.position.z - p.z), regarde: joueur.yeux });
        p.z += p.z > 0 ? -0.55 : 0.55;
        this.#parler(o, 'sol');
      }
      if (o.t > 4.2) this.#passer(o, 'marche');
    } else this.#partir(o, dt, joueur);
    this.#montrer(o, dt);
  }

  #passer(o, etat) {
    Object.assign(o, { etat, t: 0 });
  }

  /** Il s'en va à pied, et disparaît quand plus personne ne le regarde. */
  #partir(o, dt, { position, cap }) {
    const { p, personne } = o;
    const dansLaRue = p.x > PLACE.x1 + 2;
    if (o.t < dt * 1.5) o.sens = p.x > position.x ? 1 : -1;
    const bout = !dansLaRue || p.x > 42 || p.x < -43;
    personne.attitude = 'debout';
    personne.regarde = null;
    personne.allure += ((bout ? 0 : 1.7) - personne.allure) * min(1, dt * 4);
    if (!bout) {
      p.x += o.sens * personne.allure * dt;
      p.z += (Math.sign(p.z) * TROTTOIR - p.z) * min(1, dt * 0.8);
      personne.cap += Math.atan2(sin(o.sens * 1.571 - personne.cap), Math.cos(o.sens * 1.571 - personne.cap)) * min(1, dt * 6);
    }
    const [dx, dz] = [p.x - position.x, p.z - position.z];
    const d = hypot(dx, dz);
    const devant = Math.cos(Math.atan2(dx, dz) - cap) > 0.2;
    if (d > 60 || (d > 9 && !devant) || o.t > 60) {
      Object.assign(o, { etat: null });
      Object.assign(personne, { visible: false, allure: 0 });
      o.groupe.visible = false;
    }
  }

  #montrer(o, dt) {
    const { groupe, baquet, fil, toile, p, personne, etat, base } = o;
    if (!etat) return;
    const assis = personne.attitude === 'assis';
    const [cx, cy] = [sin(personne.cap), Math.cos(personne.cap)];
    // Ses pieds sont sous l'assise ; en l'air, il se balance sous la toile.
    const vole = etat === 'ressort' || etat === 'descente';
    Object.assign(personne, { x: p.x, z: p.z, y: vole ? p.y - ASSISE + RESSORT * 0.6 : 0.03 });
    if (etat === 'marche' || !assis) personne.y = 0;
    groupe.visible = etat !== 'marche' || o.t < 1;
    if (assis) o.siege = { x: p.x, z: p.z };
    groupe.position.set(o.siege.x, personne.attitude === 'assis' ? personne.y : 0, o.siege.z);
    groupe.rotation.set(vole ? (o.balance ?? 0) * 0.5 : 0, personne.attitude === 'assis' ? personne.cap : groupe.rotation.y, 0);
    const fini = etat === 'marche' ? max(0.001, 1 - o.t * 1.6) : 1;
    baquet.scale.setScalar(fini);
    // Le ressort pousse depuis le toit, puis il pend sous le siège en vibrant.
    const long = etat === 'ressort' && p.y - base.y < 1.7 ? max(0.2, p.y - base.y + 0.1) : RESSORT * (1 + 0.5 * sin(o.t * 26) * exp(-o.t * 1.6) * (vole ? 1 : 0));
    const dessous = ASSISE - 0.17;
    fil.scale.set(fini, (vole ? long : min(long, dessous)) * fini, fini);
    fil.position.y = vole ? dessous - long : 0.01;
    if (o.ouvre) o.ouvre = min(1, o.ouvre + dt * 3.4);
    const gonfle = o.ouvre ? 1 + 0.28 * sin(o.ouvre * Math.PI) * (1 - o.ouvre) : 0;
    toile.visible = o.ouvre > 0 && (vole || o.t < 0.8);
    if (toile.visible) {
      const tombe = vole ? 0 : min(1, o.t / 0.7);
      toile.scale.set(max(0.05, o.ouvre * gonfle * (1 + tombe * 0.25)), max(0.02, (0.3 + 0.7 * o.ouvre) * gonfle * (1 - tombe * 0.96)), max(0.05, o.ouvre * gonfle * (1 + tombe * 0.25)));
      toile.position.set(-cx * 0.15, ASSISE + 0.62 * (1 - tombe), -cy * 0.05 - tombe * 0.5);
    }
  }
}
