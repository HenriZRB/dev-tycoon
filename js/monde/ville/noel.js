import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, MeshBasicMaterial } from '../../lib/three.js';
import { sapin } from '../maison/sapin.js';
import { hasard } from '../maison/outils.js';
import { AMBIANCE } from '../matieres.js';
import { paquet } from '../paquet.js';
import { atelier, finir } from '../pieces/atelier.js';
import { membre } from '../surfaces.js';
import { PLACE } from './carte.js';

/** Décorations de Noël (voir saison.js) : guirlandes en travers de la rue, grand sapin dans le jardin de la place, paquets à son pied. */

/** Où pendent les guirlandes, d'une façade à l'autre. */
const GUIRLANDES = [-38.4, -27.4, -16.9, -6.1, 3.2];
const FACADES = [-6.92, 6.98];
const HAUTEUR = 5.95;
const [CREUX, MILIEU] = [0.85, 0.03];
const SAPIN = { x: PLACE.x + 6.3, z: PLACE.z, hauteur: 6.5, rayon: 1.5 };
const CHAUD = ['#ffd9a0', '#ffe6bd', '#ffcf8a'];
const FETE = ['#ffcc80', '#ff3b2c', '#ffd596', '#3f9dff', '#ffcc80', '#58d873'];

export class Noel3D {
  constructor(scene, collisions) {
    this.groupe = new Group();
    const ampoules = [];
    const fils = [];
    const c = atelier();
    const r = hasard(12);
    for (const x of GUIRLANDES) {
      const point = (t) => [x + Math.sin(t * 9) * 0.04, HAUTEUR - CREUX * 4 * t * (1 - t), FACADES[0] + (FACADES[1] - FACADES[0]) * t];
      const n = 46;
      for (let i = 0; i <= n; i += 1) {
        const [px, py, pz] = point(i / n);
        if (i) fils.push(...point((i - 1) / n), px, py, pz);
        if (i && i < n) ampoules.push([px, py - 0.055, pz, 1, CHAUD[i % 3]]);
      }
      this.#etoile(c, ampoules, x, HAUTEUR - CREUX - 0.62, MILIEU);
    }
    // Le grand sapin et ses paquets
    c.dansRepere({ x: SAPIN.x, z: SAPIN.z }, () => {
      const accroches = sapin(c, { ...SAPIN, etages: 19, branches: 21, touffes: 7, boules: 74, pied: 0.11, graine: 31 })(210, 9);
      accroches.forEach(([x, y, z], i) => ampoules.push([SAPIN.x + x, y, SAPIN.z + z, 1.25, FETE[i % FETE.length]]));
      const papiers = [['#b5362f', '#e8c56a'], ['#2f5f7a', '#f2ede2'], ['#e8e0cf', '#b5362f'], ['#2f6b4a', '#e8c56a'], ['#7a3f6a', '#f2ede2']];
      papiers.forEach(([papier, ruban], i) => {
        const a = -0.9 + i * 0.45 + r() * 0.1;
        const [l, h, p] = [0.34 + r() * 0.22, 0.22 + r() * 0.24, 0.3 + r() * 0.16];
        c.dansRepere({ x: Math.cos(a) * 1.22, y: 0.07, z: Math.sin(a) * 1.22, ry: r() * 2 }, () => paquet(c, l, h, p, papier, ruban, ['feuille', 'feuille']));
      });
    });
    const decor = finir(c);
    this.#eclairer(decor, ampoules.filter(([x]) => Math.abs(x - SAPIN.x) < SAPIN.rayon * 1.4));
    this.groupe.add(decor);
    this.groupe.add(this.#ampoules(ampoules));
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(fils, 3));
    this.groupe.add(new LineSegments(g, new LineBasicMaterial({ color: '#22261f' })));
    scene.add(this.groupe);
    collisions.ajouter([{ x0: SAPIN.x - 0.75, x1: SAPIN.x + 0.75, y0: 0, y1: 3, z0: -0.75, z1: 0.75 }]);
  }

  /** Une étoile au milieu de la rue : deux contours d'ampoules et son armature. */
  #etoile(c, ampoules, x, y, z) {
    const sommets = Array.from({ length: 10 }, (_, i) => {
      const [a, d] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 0.27 : 0.62];
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
    sommets.forEach(([a, b], i) => {
      const [e, f] = sommets[(i + 1) % 10];
      c.forme('enseigne', membre([x, y + b, z + a], [x, y + f, z + e], [0.016, 0.016], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: '#ffdca6' });
      for (let k = 0; k < 4; k += 1) ampoules.push([x, y + b + ((f - b) * k) / 4, z + a + ((e - a) * k) / 4, 1.1, CHAUD[k % 3]]);
    });
    c.forme('metalSombre', membre([x, y + 0.6, z], [x, y + 1.24, z], [0.007, 0.007], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: '#25282d' });
  }

  /** La nuit, chaque ampoule éclaire les branches et les paquets autour d'elle : calculé une fois, sommet par sommet. */
  #eclairer(decor, ampoules) {
    const lampes = ampoules.map(([x, y, z, , teinte]) => [x, y, z, new Color(teinte)]);
    decor.traverse((o) => {
      if (!/\/(feuille|aiguilles)$/.test(o.name)) return;
      const p = o.geometry.attributes.position;
      const recu = new Uint8Array(p.count * 4);
      for (let i = 0; i < p.count; i += 1) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        let [rouge, vert, bleu] = [0, 0, 0];
        for (const [a, b, e, t] of lampes) {
          const d = (x - a) ** 2 + (y - b) ** 2 + (z - e) ** 2;
          if (d > 0.5) continue;
          const f = (1 - d / 0.5) ** 2 / (1 + d * 26);
          rouge += t.r * f;
          vert += t.g * f;
          bleu += t.b * f;
        }
        recu.set([rouge, vert, bleu].map((v) => Math.min(255, v * 110)), i * 4);
      }
      o.geometry.setAttribute('aRecu', new BufferAttribute(recu, 4, true));
      o.material = this.#eclairee(o.material);
    });
  }

  #eclairee(matiere) {
    const m = matiere.clone();
    m.onBeforeCompile = (programme) => {
      programme.uniforms.uNuit = AMBIANCE.uNuit;
      programme.vertexShader = programme.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRecu; varying vec3 vRecu;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRecu = aRecu.rgb;');
      programme.fragmentShader = programme.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRecu; uniform float uNuit;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vRecu * ( diffuseColor.rgb * 5.0 + vec3( 0.03, 0.02, 0.01 ) ) * uNuit;');
    };
    m.customProgramCacheKey = () => 'sapin';
    return m;
  }

  /** Toutes les ampoules d'un coup : elles scintillent, chacune à son rythme, et brillent la nuit. */
  #ampoules(liste) {
    const m = new MeshBasicMaterial();
    m.onBeforeCompile = (programme) => {
      Object.assign(programme.uniforms, { uTemps: AMBIANCE.uTemps, uNuit: AMBIANCE.uNuit });
      programme.vertexShader = programme.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRythme; varying float vEclat; uniform float uTemps;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEclat = 0.72 + 0.28 * sin( uTemps * ( 1.1 + aRythme * 2.2 ) + aRythme * 40.0 );');
      programme.fragmentShader = programme.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEclat; uniform float uNuit;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vEclat * mix( 0.85, 2.0, uNuit );');
    };
    const g = new IcosahedronGeometry(0.022, 1);
    const maille = new InstancedMesh(g, m, liste.length);
    const rythme = new Float32Array(liste.length);
    const [place, couleur] = [new Matrix4(), new Color()];
    liste.forEach(([x, y, z, taille, teinte], i) => {
      maille.setMatrixAt(i, place.makeScale(taille, taille * 1.35, taille).setPosition(x, y, z));
      maille.setColorAt(i, couleur.set(teinte));
      rythme[i] = (i * 0.61803) % 1;
    });
    g.setAttribute('aRythme', new InstancedBufferAttribute(rythme, 1));
    maille.frustumCulled = false;
    return maille;
  }

  avancer(visible) {
    this.groupe.visible = visible;
  }
}
