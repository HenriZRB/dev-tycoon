import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, LatheGeometry, Mesh, MeshBasicMaterial, TorusGeometry, Vector2 } from '../../lib/three.js';
import { arrondi, cercle } from '../maison/outils.js';
import { atelier, contour, finir, plaque } from '../pieces/atelier.js';
import { mixer, surface } from '../surfaces.js';

/** Ce que porte un robot à la maintenance : un casque de chantier, une clé, un plumeau, et le rayon avec lequel il inspecte. */

const TAU = Math.PI * 2;
const DEMI = Math.PI / 2;
const puissance = (x, k) => Math.sign(x) * Math.abs(x) ** k;

/** Le casque, dans le repère de la tête (le cou en 0). Blanc, trois nervures, une lampe devant. */
export function casque() {
  const c = atelier();
  const [blanc, orange, noir] = ['#f3eee1', '#e0702c', '#24272c'];
  const BASE = 0.283;
  /** Un point de la coque : tour a, de la base (0) au sommet (1). */
  const coque = (a, v, gonfle, q) => {
    const t = v * DEMI;
    const [r, h] = [Math.cos(t) ** 0.78, Math.sin(t) ** 0.86];
    const n = 2 / mixer(3.1, 2, v);
    return q.set(puissance(Math.sin(a), n) * (0.189 * r + gonfle), BASE + h * (0.118 + gonfle), puissance(Math.cos(a), n) * (0.157 * r + gonfle) - 0.004);
  };
  c.forme('laque', surface((u, v, q) => coque(u * TAU, v, 0, q), 44, 14), 0, 0, 0, { teinte: blanc, uvMonde: false });
  // L'intérieur, qu'on voit quand il a volé par terre
  c.forme('mat', surface((u, v, q) => coque(u * TAU, v, -0.006, q), 26, 8, { envers: true }), 0, 0, 0, { teinte: '#3a3d42', uvMonde: false });
  c.forme('laque', surface((u, v, q) => {
    coque(u * TAU, 0.1 + v * 0.11, 0.0022, q);
    return q;
  }, 44, 2), 0, 0, 0, { teinte: orange, uvMonde: false });
  // Trois nervures, de la visière à la nuque
  for (const x of [-0.052, 0, 0.052]) c.forme('laque', surface((u, v, q) => {
    const [t, w] = [(v - 0.5) * 2, (u - 0.5) * 2];
    const a = t * 1.32;
    const large = 1 - Math.abs(t) ** 6;
    const [haut, fond] = [Math.cos(a) ** 0.86, puissance(Math.sin(a), 0.9)];
    return q.set(x + w * 0.0115 * large, BASE + haut * 0.1135 * (1 - (x / 0.24) ** 2) + 0.012 * Math.sqrt(Math.max(0, 1 - w * w)) * large, fond * 0.15 - 0.004);
  }, 6, 26, { ferme: false, envers: true }), 0, 0, 0, { teinte: blanc, uvMonde: false });
  // Le bord : un anneau fin, plus long devant
  const bord = (k) => (u, v, q) => {
    const a = u * TAU;
    coque(a, 0, -0.004, q);
    const devant = Math.max(0, Math.cos(a)) ** 3;
    const large = v * (0.017 + 0.036 * devant);
    return q.set(q.x * (1 + large / 0.189), BASE + k - 0.012 * v * v * devant, q.z + Math.cos(a) * large);
  };
  c.forme('laque', surface(bord(0.003), 44, 4, { envers: true }), 0, 0, 0, { teinte: blanc, uvMonde: false });
  c.forme('laque', surface(bord(-0.003), 44, 4), 0, 0, 0, { teinte: '#d9d2c1', uvMonde: false });
  c.forme('laque', surface((u, v, q) => { bord(0.003 - 0.006 * v)(u, 1, q); return q; }, 44, 1), 0, 0, 0, { teinte: blanc, uvMonde: false });
  // La lampe et sa sangle
  c.forme('mat', plaque(contour(arrondi(0.05, 0.036, 0.009)), 0.022, { biseau: 0.003 }), 0, BASE + 0.05, 0.138, { rx: -0.22, teinte: noir, uvMonde: false });
  c.forme('metal', new LatheGeometry([[0.0165, 0], [0.0175, 0.005], [0.0155, 0.007], [0.014, 0.0045]].map(([r, y]) => new Vector2(r, y)), 22), 0, BASE + 0.0545, 0.1595, { rx: DEMI - 0.22, teinte: '#c9cdd2', uvMonde: false });
  c.forme('lumineux', new LatheGeometry([[0, 0.0052], [0.0085, 0.0046], [0.0142, 0.003]].reverse().map(([r, y]) => new Vector2(r, y)), 20), 0, BASE + 0.0545, 0.1595, { rx: DEMI - 0.22, teinte: '#fff3cf', uvMonde: false });
  return finir(c);
}

/** Une clé plate, le manche vers -y, les mâchoires vers +y. */
export function cle() {
  const c = atelier();
  const chrome = '#cfd4d9';
  const tete = [];
  for (let i = 0; i <= 22; i += 1) {
    const a = 0.62 + (i / 22) * (TAU - 1.24);
    tete.push([Math.sin(a) * 0.028, 0.094 + Math.cos(a) * 0.028]);
  }
  tete.push([-0.0105, 0.108], [-0.0105, 0.09], [0.0105, 0.09], [0.0105, 0.108]);
  c.forme('metal', plaque(contour(tete), 0.0095, { biseau: 0.0018 }), 0, 0, -0.0048, { teinte: chrome, uvMonde: false });
  c.forme('metal', plaque(contour([[-0.0095, -0.075], [0.0095, -0.075], [0.0115, 0.075], [-0.0115, 0.075]]), 0.0075, { biseau: 0.0016 }), 0, 0, -0.0038, { teinte: chrome, uvMonde: false });
  c.forme('mat', plaque(contour(arrondi(0.025, 0.088, 0.009)), 0.0125, { biseau: 0.003 }), 0, -0.036, -0.0063, { teinte: '#c23b2a', uvMonde: false });
  c.forme('metal', plaque(contour(cercle(0, 0, 0.0145, 24)), 0.0085, { biseau: 0.0015, trous: [cercle(0, 0, 0.0082, 6)] }), 0, -0.09, -0.0043, { teinte: chrome, uvMonde: false });
  return finir(c);
}

/** Un plumeau : un manche tourné, une bague, et des plumes en boule. Le manche vers -y, les plumes vers +y. */
export function plumeau() {
  const c = atelier();
  c.forme('laque', new LatheGeometry([[0, -0.085], [0.009, -0.082], [0.0105, -0.074], [0.007, -0.062], [0.0085, -0.02], [0.0078, 0.03], [0.0095, 0.05], [0.0095, 0.062]].map(([r, y]) => new Vector2(r, y)), 18), 0, 0, 0, { teinte: '#8a5530', uvMonde: false });
  c.forme('metal', new LatheGeometry([[0.0098, 0.05], [0.0125, 0.053], [0.0125, 0.068], [0.0105, 0.071]].map(([r, y]) => new Vector2(r, y)), 18), 0, 0, 0, { teinte: '#d3a24e', uvMonde: false });
  c.forme('metal', new TorusGeometry(0.0075, 0.0016, 6, 16), 0, -0.092, 0, { teinte: '#d3a24e', uvMonde: false });
  const teintes = ['#f4d27a', '#f7e6b4', '#efb65a', '#fbf3dc', '#f4d27a'];
  const NOMBRE = 150;
  for (let i = 0; i < NOMBRE; i += 1) {
    // Réparties comme les graines d'un tournesol, du sommet jusque sous la bague ; chacune retombe au bout.
    const k = (i + 0.5) / NOMBRE;
    const [a, monte] = [i * 2.39996, 1.5 - 1.95 * k ** 1.15];
    const long = 0.092 + 0.016 * Math.sin(i * 7.7);
    const [ch, sh] = [Math.cos(monte), Math.sin(monte)];
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const tourne = Math.sin(i * 3.3) * 0.6;
    const plume = (u, v, q) => {
      const w = (u - 0.5) * 0.024 * Math.sin(Math.PI * (0.1 + 0.88 * v)) ** 0.7;
      const s = long * v;
      const r = 0.005 + ch * s + 0.012 * v * v;
      return q.set(cx * r - cz * w * Math.cos(tourne), 0.07 + sh * s - 0.04 * ch * v ** 2.4 + w * Math.sin(tourne), cz * r + cx * w * Math.cos(tourne));
    };
    c.forme('feuille', surface(plume, 2, 5, { ferme: false }), 0, 0, 0, { teinte: teintes[(i * 7) % 5], uvMonde: false });
  }
  return finir(c);
}

/** Le rayon d'inspection : un voile de lumière qui part de l'écran, et le trait qu'il dessine sur la machine. */
export class Rayon {
  constructor(scene) {
    this.g = new BufferGeometry();
    this.g.setAttribute('position', new Float32BufferAttribute(new Float32Array(7 * 3), 3));
    // Le voile s'efface vers les yeux ; le trait est plein.
    const [clair, vif] = [[0.018, 0.05, 0.062], [0.34, 0.86, 1]];
    this.g.setAttribute('color', new Float32BufferAttribute([0.05, 0.13, 0.16, ...clair, ...clair, ...vif, ...vif, ...vif, ...vif], 3));
    this.g.setIndex([0, 1, 2, 3, 4, 5, 4, 6, 5]);
    this.vue = new Mesh(this.g, new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }));
    this.vue.frustumCulled = false;
    this.vue.visible = false;
    scene.add(this.vue);
  }

  /** de : le milieu de l'écran ; vers : le milieu du trait ; cote : vers la droite de la machine, à plat ; demi : la moitié de sa largeur. */
  montrer(de, vers, cote, demi) {
    const p = this.g.attributes.position;
    p.setXYZ(0, de.x, de.y, de.z);
    [[-1, 0], [1, 0], [-1, -0.006], [1, -0.006], [-1, 0.006], [1, 0.006]].forEach(([s, h], i) => p.setXYZ(i + 1, vers.x + cote.x * demi * s, vers.y + h, vers.z + cote.z * demi * s));
    p.needsUpdate = true;
    this.vue.visible = true;
  }

  cacher() {
    this.vue.visible = false;
  }
}
