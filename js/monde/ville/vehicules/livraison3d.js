import { CanvasTexture, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, TorusGeometry } from '../../../lib/three.js';
import { atelier, finir } from '../../pieces/atelier.js';
import { courbe, membre, surface } from '../../surfaces.js';

/**
 * Ce qui bouge autour du fourgon de livraison : sa porte coulissante, l'intérieur qu'elle découvre, et le diable du livreur.
 * Même repère que la carrosserie : x vers l'avant, y vers le haut, z vers la droite.
 */

/** Largeur du flanc selon la hauteur, relevée sur la carrosserie : de 35 cm à 1,85 m. */
const [BAS, HAUT] = [0.35, 1.84];
const FLANC = [0.962, 0.972, 0.974, 0.97, 0.962, 0.95, 0.938, 0.932, 0.922, 0.904, 0.887, 0.856];
const flanc = (y) => courbe(FLANC, (y - BAS) / (HAUT - BAS));
/** L'ouverture, de l'arrière à l'avant. */
const [DE, A] = [-0.77, 0.41];

/** Une nappe qui suit le flanc, un peu en avant de la tôle. */
const nappe = (x0, x1, y0, y1, ecart) => surface((u, v, s) => {
  const y = y0 + (y1 - y0) * v;
  return s.set(x0 + (x1 - x0) * u, y, flanc(y) + ecart);
}, 1, 12, { ferme: false });

/** L'intérieur, peint : étagères, cartons, et la lampe du plafond. */
function interieur() {
  const [l, h] = [256, 324];
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const x = c.getContext('2d');
  const fond = x.createLinearGradient(0, 0, 0, h);
  fond.addColorStop(0, '#8d8a80');
  fond.addColorStop(0.5, '#5d5b55');
  fond.addColorStop(1, '#383734');
  x.fillStyle = fond;
  x.fillRect(0, 0, l, h);
  // Nervures de la paroi du fond, lampe, plancher de bois
  for (let i = 0; i < 9; i += 1) {
    x.fillStyle = i % 2 ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.05)';
    x.fillRect(i * 30, 0, 12, h);
  }
  x.fillStyle = '#fff6df';
  x.fillRect(78, 10, 100, 9);
  x.fillStyle = '#7a5c3c';
  x.fillRect(0, h - 34, l, 34);
  x.fillStyle = 'rgba(0, 0, 0, 0.3)';
  for (const y of [h - 34, h - 22, h - 10]) x.fillRect(0, y, l, 2);
  let a = 4177;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  const carton = (px, sol, larg, haut) => {
    const clair = 0.72 + r() * 0.34;
    x.fillStyle = `rgb(${Math.round(188 * clair)}, ${Math.round(142 * clair)}, ${Math.round(92 * clair)})`;
    x.fillRect(px, sol - haut, larg, haut);
    x.fillStyle = 'rgba(255, 240, 210, 0.22)';
    x.fillRect(px, sol - haut, larg, 3);
    x.fillStyle = 'rgba(0, 0, 0, 0.25)';
    x.fillRect(px + larg - 3, sol - haut, 3, haut);
    x.fillStyle = '#d8b27c';
    x.fillRect(px + larg * 0.42, sol - haut, larg * 0.14, haut);
    if (haut > 24) {
      x.fillStyle = '#f4f1ea';
      x.fillRect(px + 5, sol - haut * 0.62, larg * 0.28, haut * 0.26);
    }
  };
  for (const [sol, haut] of [[122, 44], [206, 50], [h - 34, 58]]) {
    let px = 6;
    while (px < l - 30) {
      const larg = 30 + r() * 38;
      if (r() > 0.14) carton(px, sol, Math.min(larg, l - 6 - px), haut * (0.6 + r() * 0.55));
      px += larg + 4;
    }
    if (sol < h - 40) {
      x.fillStyle = '#c9ccc9';
      x.fillRect(0, sol, l, 5);
      x.fillStyle = 'rgba(0, 0, 0, 0.35)';
      x.fillRect(0, sol + 5, l, 8);
    }
  }
  // Les montants, et l'ombre des bords
  x.fillStyle = '#b9bcb9';
  for (const px of [0, 124, l - 6]) x.fillRect(px, 40, 6, h - 74);
  const bord = x.createLinearGradient(0, 0, l, 0);
  bord.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  bord.addColorStop(0.16, 'rgba(0, 0, 0, 0)');
  bord.addColorStop(0.84, 'rgba(0, 0, 0, 0)');
  bord.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  x.fillStyle = bord;
  x.fillRect(0, 0, l, h);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let modeles = null;
function fabriquer() {
  const image = interieur();
  const dedans = new Mesh(nappe(DE + 0.02, A - 0.02, BAS + 0.03, HAUT - 0.05, 0.004), new MeshStandardMaterial({ map: image, roughness: 0.9, emissive: '#ffffff', emissiveMap: image, emissiveIntensity: 0.22 }));
  dedans.receiveShadow = true;
  const c = atelier();
  // Le panneau : une tôle, ses chants, la nervure et la poignée
  const [e, ep] = [0.052, 0.034];
  c.forme('laque', nappe(DE, A, BAS, HAUT, e), 0, 0, 0, { teinte: '#f1efe9', uvMonde: false });
  for (const [x, cote] of [[DE, -1], [A, 1]]) {
    c.forme('laque', surface((u, v, s) => {
      const y = BAS + (HAUT - BAS) * v;
      return s.set(x, y, flanc(y) + e - ep * u);
    }, 1, 12, { ferme: false, envers: cote < 0 }), 0, 0, 0, { teinte: '#dcdad3', uvMonde: false });
  }
  for (const [y, h] of [[0.96, 0.012], [0.5, 0.01], [1.24, 0.008]]) c.forme('mat', nappe(DE + 0.03, A - 0.03, y, y + h, e + 0.0015), 0, 0, 0, { teinte: '#a9a7a0', uvMonde: false });
  c.forme('plastique', membre([0.2, 1.0, flanc(1) + e + 0.02], [0.34, 1.0, flanc(1) + e + 0.02], [0.013, 0.015, 0.013], { cotes: 8 }), 0, 0, 0, { teinte: '#1b1d20', uvMonde: false });
  const panneau = finir(c);
  return { dedans, panneau };
}

/** La porte coulissante, à poser sur un fourgon. ouverte : de 0 à 1. */
export class PorteLaterale {
  constructor(scene) {
    modeles ??= fabriquer();
    this.groupe = new Group();
    this.caisse = new Group();
    this.dedans = modeles.dedans.clone();
    this.panneau = modeles.panneau.clone(true);
    this.caisse.add(this.dedans, this.panneau);
    this.groupe.add(this.caisse);
    this.groupe.visible = false;
    this.ouverte = 0;
    scene.add(this.groupe);
  }

  suivre(voiture, visible) {
    this.groupe.visible = visible && this.ouverte > 0;
    if (!this.groupe.visible) return;
    const { x, y, z, cap, devers } = voiture;
    this.groupe.position.set(x, y, z);
    this.groupe.rotation.y = cap - Math.PI / 2;
    this.caisse.position.y = 0.06 * devers;
    this.caisse.rotation.x = -0.073 * devers;
    // Elle se décolle de la tôle, puis glisse vers l'arrière.
    const k = this.ouverte;
    this.panneau.position.set(-(A - DE) * Math.max(0, k * 1.1 - 0.1), 0, -0.045 * (1 - Math.min(1, k * 10)));
  }
}

/** Diable : la bavette en y = 0, les poignées en haut, du côté -z. Il se penche autour de ses roues. */
export function diable() {
  const c = atelier();
  const rouge = '#2f7f86';
  const tube = (a, b, r = 0.013, teinte = rouge) => c.forme('laque', membre(a, b, [r, r, r], { cotes: 8, rangs: 2 }), 0, 0, 0, { teinte, uvMonde: false });
  for (const s of [-1, 1]) {
    tube([s * 0.17, 0.02, 0], [s * 0.17, 1.08, 0]);
    tube([s * 0.17, 1.08, 0], [s * 0.17, 1.18, -0.1]);
    c.forme('mat', membre([s * 0.17, 1.15, -0.07], [s * 0.17, 1.2, -0.19], [0.017, 0.019, 0.017], { cotes: 8, rangs: 3 }), 0, 0, 0, { teinte: '#1a1b1e', uvMonde: false });
    // Roues gonflées et leur bras
    tube([s * 0.17, 0.32, 0], [s * 0.2, 0.13, -0.1], 0.01);
    c.forme('mat', new TorusGeometry(0.088, 0.032, 8, 18), s * 0.235, 0.12, -0.1, { teinte: '#17181a', uvMonde: false, ry: Math.PI / 2 });
    c.rond('metal', s * 0.235 - 0.02, 0.12, -0.1, 'x', [[0.062, 0], [0.062, 0.04], [0.02, 0.05], [0, 0.05]], '#d9dcde', 14);
  }
  for (const y of [0.3, 0.55, 0.8, 1.04]) tube([-0.17, y, 0], [0.17, y, 0], 0.009);
  c.boite('metal', 0, 0, 0.13, 0.42, 0.008, 0.28, { teinte: '#b9bfc4', solide: false });
  return finir(c);
}
