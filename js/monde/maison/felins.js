import { SphereGeometry } from '../../lib/three.js';
import { atelier, contour, finir, plaque } from '../pieces/atelier.js';
import { arrondi, cercle, DEMI, groupe, hasard, TAU, vivant } from './outils.js';
import { tourne } from './sol.js';

/** Ce que vend le refuge : un panier, un arbre à chat, des gamelles. Et la caisse en carton dans laquelle le chat arrive. */

const rond = () => 1;
/** Un profil se lit de dessous vers dessus, par l'extérieur. */
const dessus = (profil) => tourne([...profil].reverse(), 40, rond);

function panierChat() {
  const c = atelier();
  // Un gros boudin rembourré, piqué de place en place, plus bas devant pour entrer
  const boudin = Array.from({ length: 17 }, (_, i) => {
    const a = -DEMI + (i / 16) * TAU;
    return [0.205 + Math.cos(a) * 0.058, 0.07 + Math.sin(a) * 0.068];
  });
  const pique = (a, t) => 1 + 0.022 * Math.abs(Math.sin(a * 6)) ** 0.5 - 0.02 - 0.012 * Math.max(0, Math.cos(a)) ** 3 * Math.sin(t * Math.PI);
  c.forme('tissu', tourne(boudin, 84, pique), 0, 0, 0, { teinte: '#5d7482', uvMonde: false });
  c.forme('tissu', dessus([[0.0001, 0.052], [0.1, 0.058], [0.17, 0.05], [0.2, 0.026], [0.19, 0.004], [0.0001, 0.004]]), 0, 0, 0, { teinte: '#e8b185', uvMonde: false });
  for (let i = 0; i < 12; i += 1) {
    const a = ((i + 0.5) / 12) * TAU;
    c.forme('tissu', new SphereGeometry(0.007, 8, 6), Math.sin(a) * 0.2, 0.136, Math.cos(a) * 0.2, { teinte: '#3f5360', uvMonde: false });
  }
  // Étiquette cousue sur le bord
  c.forme('mat', plaque(contour(arrondi(0.034, 0.022, 0.003)), 0.0016), 0.09, 0.07, 0.247, { teinte: '#d9b36c', ry: 0.36, uvMonde: false });
  return finir(c);
}

/** Un poteau où faire ses griffes : la corde enroulée fait des anneaux. */
function poteau(c, x, z, y0, y1, r) {
  const tours = Math.round((y1 - y0) / 0.011);
  const profil = [];
  for (let i = 0; i <= tours * 2; i += 1) profil.push([r - (i % 2 ? 0 : 0.0032), y0 + ((y1 - y0) * i) / (tours * 2)]);
  c.forme('tissu', tourne(profil, 16, (a, t) => 1 + 0.008 * Math.sin(a * 7 + t * 90)), x, 0, z, { teinte: '#cdae7e', uvMonde: false });
}

function arbreChat() {
  const c = atelier();
  const [creme, gris, bois] = ['#ece3d4', '#8b8f8d', '#b98b5a'];
  const plateau = (x, y, z, l, p, h, r, teinte) => c.forme('tissu', plaque(contour(arrondi(l, p, r)), h, { biseau: 0.008 }), x, y + h / 2, z, { rx: DEMI, teinte, uvMonde: false });
  c.forme('bois', plaque(contour(arrondi(0.56, 0.56, 0.05)), 0.02, { biseau: 0.003 }), 0, 0.012, 0, { rx: DEMI, teinte: bois, uvMonde: false });
  plateau(0, 0.022, 0, 0.55, 0.55, 0.024, 0.05, gris);

  // La niche : quatre côtés, une entrée ronde
  const [nx, nz, cote, haut] = [0.09, 0.08, 0.34, 0.3];
  const y = 0.046;
  c.forme('tissu', plaque(contour(arrondi(cote, haut, 0.02, 0, haut / 2)), 0.02, { biseau: 0.005, trous: [cercle(0, 0.145, 0.098, 32)] }), nx, y, nz + cote / 2 - 0.01, { teinte: creme, uvMonde: false });
  c.forme('tissu', plaque(contour(arrondi(cote, haut, 0.02, 0, haut / 2)), 0.02, { biseau: 0.005 }), nx, y, nz - cote / 2 + 0.01, { teinte: creme, uvMonde: false });
  for (const s of [-1, 1]) c.forme('tissu', plaque(contour(arrondi(cote - 0.03, haut, 0.02, 0, haut / 2)), 0.02, { biseau: 0.005 }), nx + s * (cote / 2 - 0.01), y, nz, { ry: DEMI, teinte: creme, uvMonde: false });
  c.boite('mat', nx, y + 0.002, nz, cote - 0.05, 0.004, cote - 0.05, { teinte: '#3b3a3c', solide: false });
  c.forme('bois', tourne([[0.098, -0.004], [0.108, -0.006], [0.112, 0], [0.108, 0.006], [0.098, 0.004]], 40, rond), nx, y + 0.145, nz + cote / 2 + 0.002, { rx: DEMI, teinte: bois, uvMonde: false });
  plateau(nx, y + haut, nz, 0.4, 0.38, 0.03, 0.05, gris);

  // Deux poteaux et deux étages
  const [px, pz] = [-0.19, -0.17];
  poteau(c, px, pz, 0.046, 1.28, 0.043);
  poteau(c, 0.2, -0.06, y + haut + 0.03, 0.8, 0.036);
  plateau(0.13, 0.8, 0.02, 0.36, 0.34, 0.028, 0.06, creme);
  // En haut, un nid : un plateau et son boudin
  c.forme('bois', plaque(contour(cercle(0, 0, 0.17, 36)), 0.018, { biseau: 0.003 }), -0.1, 1.29, -0.08, { rx: DEMI, teinte: bois, uvMonde: false });
  const bord = Array.from({ length: 13 }, (_, i) => [0.17 + Math.cos(-DEMI + (i / 12) * TAU) * 0.034, 1.335 + Math.sin(-DEMI + (i / 12) * TAU) * 0.036]);
  c.forme('tissu', tourne(bord, 60, (a) => 1 + 0.012 * Math.abs(Math.sin(a * 5))), -0.1, 0, -0.08, { teinte: gris, uvMonde: false });
  c.forme('tissu', dessus([[0.0001, 1.33], [0.1, 1.332], [0.155, 1.32], [0.16, 1.3]]), -0.1, 0, -0.08, { teinte: creme, uvMonde: false });

  // Le pompon au bout de sa ficelle se balance tout seul.
  const p = atelier();
  p.cable('mat', [[0, 0, 0], [0.002, -0.08, 0], [0, -0.16, 0]], 0.0016, '#7c6a52', { segments: 6, cotes: 5 });
  const r = hasard(5);
  for (let i = 0; i < 26; i += 1) {
    const [a, b] = [r() * TAU, Math.acos(r() * 2 - 1)];
    const d = 0.014;
    p.forme('tissu', new SphereGeometry(0.0125, 6, 5), Math.sin(b) * Math.sin(a) * d, -0.182 + Math.cos(b) * d, Math.sin(b) * Math.cos(a) * d, { teinte: i % 3 ? '#d9583c' : '#f0b95a', uvMonde: false });
  }
  const pompon = finir(p);
  pompon.position.set(0.02, 1.285, 0.04);
  return groupe(finir(c), vivant(pompon, ({ temps }) => {
    pompon.rotation.set(Math.sin(temps * 1.7) * 0.12, 0, Math.cos(temps * 1.3) * 0.16);
  }));
}

function gamelle() {
  const c = atelier();
  c.forme('mat', plaque(contour(arrondi(0.42, 0.22, 0.05)), 0.004, { biseau: 0.001 }), 0, 0.002, 0, { rx: DEMI, teinte: '#3d4a52', uvMonde: false });
  const bol = [[0.0001, 0.008], [0.06, 0.008], [0.068, 0.02], [0.072, 0.044], [0.078, 0.048], [0.084, 0.044], [0.092, 0.008], [0.094, 0.004]];
  for (const s of [-1, 1]) c.forme('metal', dessus(bol), s * 0.1, 0.002, 0, { teinte: '#d7dbde', uvMonde: false });
  const r = hasard(23);
  c.forme('mat', dessus([[0.0001, 0.034], [0.05, 0.031], [0.07, 0.024]]), -0.1, 0, 0, { teinte: '#7a4c2c', uvMonde: false });
  for (let i = 0; i < 70; i += 1) {
    const [a, d] = [r() * TAU, Math.sqrt(r()) * 0.062];
    c.forme('mat', new SphereGeometry(0.0062, 6, 4), -0.1 + Math.sin(a) * d, 0.0345 - d * 0.1 + r() * 0.004, Math.cos(a) * d, { teinte: ['#8a5a34', '#a06a3c', '#6f4426'][i % 3], sy: 0.62, uvMonde: false });
  }
  c.forme('laque', dessus([[0.0001, 0.036], [0.071, 0.036]]), 0.1, 0, 0, { teinte: '#5b7f92', uvMonde: false });
  return finir(c);
}

export const FELINS = { panierChat, arbreChat, gamelle };

/** La boîte de transport du refuge : du carton, une poignée, des trous pour respirer, et quelqu'un dedans. */
export const CAISSE = [0.44, 0.38, 0.3];
export function caisse() {
  const [l, h, p] = CAISSE;
  const c = atelier();
  const mur = 0.23;
  const [brun, encre] = ['#ffffff', '#4a3524'];
  c.boite('carton', 0, 0, 0, l, mur, p, { solide: false, arrondi: 0.005, teinte: brun });
  // Le toit : deux pans qui se rejoignent sous la poignée, et les pignons
  const pente = Math.atan2(h - 0.07 - mur, p / 2);
  const pan = Math.hypot(h - 0.07 - mur, p / 2);
  for (const s of [-1, 1]) c.forme('carton', plaque(contour(arrondi(l, pan, 0.004)), 0.004), 0, (mur + h - 0.07) / 2, (s * p) / 4, { rx: s * (pente - DEMI), teinte: brun });
  for (const s of [-1, 1]) c.forme('carton', plaque(contour([[-p / 2, 0], [p / 2, 0], [0, h - 0.07 - mur]]), 0.004), s * (l / 2 - 0.002), mur, 0, { ry: DEMI, teinte: brun });
  c.forme('carton', plaque(contour(arrondi(l * 0.62, 0.09, 0.02, 0, 0.045)), 0.008, { trous: [arrondi(0.11, 0.032, 0.015, 0, 0.055)] }), 0, h - 0.09, 0, { teinte: brun });
  // Trous d'aération
  const trou = (x, y, z, r, ry) => c.forme('mat', plaque(contour(cercle(0, 0, r, 20)), 0.0012, { biseau: 0 }), x, y, z, { ry, teinte: '#1d140d', uvMonde: false });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) for (let k = 0; k < 2; k += 1) trou(s * (l / 2 + 0.0006), 0.1 + k * 0.05, (i - 1) * 0.055, 0.011, DEMI);
    trou(-0.13, 0.115, s * (p / 2 + 0.0006), 0.045, 0);
  }
  // Deux yeux dans le noir
  for (const s of [-1, 1]) c.forme('lumineux', new SphereGeometry(0.0075, 12, 8), -0.13 + s * 0.0145, 0.118, p / 2 + 0.0012, { sz: 0.12, sy: 0.86, teinte: '#d9c04a', force: 0.9, uvMonde: false });
  for (const s of [-1, 1]) c.forme('mat', new SphereGeometry(0.0052, 8, 6), -0.13 + s * 0.0145, 0.118, p / 2 + 0.0021, { sz: 0.1, sx: 0.42, teinte: '#0b0a08', uvMonde: false });
  // Tête de chat imprimée
  const tete = [[-0.042, 0.052], [-0.03, 0.026], [-0.012, 0.032], [0.012, 0.032], [0.03, 0.026], [0.042, 0.052], [0.046, 0.0], [0.034, -0.026], [0, -0.038], [-0.034, -0.026], [-0.046, 0.0]];
  for (const s of [-1, 1]) c.forme('mat', plaque(contour(tete), 0.0008, { biseau: 0 }), 0.095, 0.112, s * (p / 2 + 0.0006), { ry: s > 0 ? 0 : Math.PI, teinte: encre, uvMonde: false });
  return finir(c);
}
