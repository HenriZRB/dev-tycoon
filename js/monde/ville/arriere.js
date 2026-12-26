import { hasard } from './commun.js';
import { comble } from './mairie.js';

/**
 * Derrière les façades de la rue : ce qu'on ne découvre qu'en volant. Le sol, le dos des immeubles, des jardins,
 * et les rues d'à côté. Des volumes simples, tous dans la zone « lointain » : pas un dessin de plus.
 */

const fin = { solide: false };
/** Le dos des immeubles de la rue et de la place : [x de, x à, z, hauteur]. */
const DOS = [
  [-44.6, -31, 19.05, 15.2], [-30.6, -17.4, 19.05, 18.2], [-17, -4.6, 19.05, 12.2], [-4.2, 9.2, 19.05, 15.2],
  [-43.6, -30, -19.1, 18.2], [-29.6, -17, -18, 15.2], [-16.6, -6.8, -18, 18.2],
  [-84.9, -72.3, -30, 18.2], [-72.1, -58.6, -30, 15.2], [-58.4, -47.2, -30, 18.2], [-84.9, -71.4, 30, 15.2], [-71.2, -58, 30, 18.2], [-57.8, -47.2, 30, 15.2],
];
const CREPIS = ['#c9b8a4', '#d3c6b4', '#b9a896', '#b58f7c', '#c3c6cc', '#cbb08c'];
const TOITS = ['#7d8791', '#a5654c', '#6b747e', '#98584a', '#8d97a1'];
const VERTS = ['#5f8f4a', '#6b9c50', '#4f7d3a'];

/** Un pâté de maisons : un corps à fenêtres, un toit d'ardoise, de zinc ou de tuiles, une ou deux cheminées. */
function maison(c, r, x, z, l, p) {
  const h = 9 + Math.floor(r() * 4) * 3;
  c.boite('tourLogements', x, -1, z, l, h + 1, p, { ...fin, teinte: CREPIS[Math.floor(r() * CREPIS.length)] });
  const toit = TOITS[Math.floor(r() * TOITS.length)];
  if (r() < 0.72) c.forme('mat', comble(l + 0.5, p + 0.5, l - 2.6, p - 5.5, 2.3 + r()), x, h, z, { teinte: toit });
  else {
    c.boite('mat', x, h, z, l + 0.3, 0.35, p + 0.3, { ...fin, teinte: '#c9c2b6' });
    c.boite('mat', x + l * 0.2, h + 0.35, z, 3, 1.9, 3, { ...fin, teinte: '#9aa1a8' });
  }
  for (const s of r() < 0.5 ? [-1, 1] : [1]) c.boite('mat', x + s * l * 0.33, h, z + (r() - 0.5) * 3, 1.3, 3.6, 0.7, { ...fin, teinte: '#b07a63' });
}

/** Un arbre vu d'en haut : une boule, une plus petite, un tronc. */
function boule(c, r, x, z) {
  const k = 1.5 + r() * 0.9;
  const teinte = VERTS[Math.floor(r() * 3)];
  c.cylindre('mat', x, 0, z, 0.14, 2, { ...fin, teinte: '#6f5846', segments: 5 });
  c.sphere('mat', x, 1.6 + k, z, k, { teinte, segments: 8, sy: 0.92 });
  c.sphere('mat', x + k * 0.6, 1.9 + k * 1.5, z - k * 0.3, k * 0.6, { teinte: VERTS[Math.floor(r() * 3)], segments: 7 });
}

export function construireArriere(c) {
  const r = hasard(8117);
  // Le sol des cours, où l'on peut se poser
  c.boite('mat', -45.4, -0.3, 29.6, 109.2, 0.28, 21, { teinte: '#74797b' });
  c.boite('mat', -55.5, -0.3, -29.1, 89, 0.28, 22, { teinte: '#74797b' });
  for (const [x0, x1, z, h] of DOS) c.boite('tourLogements', (x0 + x1) / 2, 0, z, x1 - x0 - 0.2, h - 0.3, 0.08, { ...fin, teinte: '#d6c7b2' });
  // Jardins, allées et garages
  for (const [x, z, l, p] of [[-37, 32.5, 13, 10], [-14, 31, 15, 12], [4, 32, 8, 9], [-37, -31, 14, 10], [-19.5, -30, 12, 12]]) {
    c.boite('mat', x, -0.02, z, l, 0.05, p, { ...fin, teinte: '#7c9a5a' });
    c.boite('mat', x, 0.03, z, 1.3, 0.012, p, { ...fin, teinte: '#cbbd9f' });
    for (let i = 0; i < 4; i += 1) boule(c, r, x + (i % 2 ? 1 : -1) * (l * 0.24 + r() * 1.5), z + (i < 2 ? 1 : -1) * p * (0.18 + r() * 0.14));
  }
  for (const [x, z, n] of [[-28.6, 22.4, 5], [-6, 22.4, 4], [-29, -22.2, 5]]) for (let i = 0; i < n; i += 1) {
    c.boite('mat', x + i * 2.9, 0, z, 2.8, 2.3, 4.6, { teinte: '#cfc8bb' });
    c.boite('mat', x + i * 2.9, 0.05, z + Math.sign(z) * 2.32, 2.3, 1.95, 0.05, { ...fin, teinte: ['#7a8f63', '#6d7f95', '#b0644e'][i % 3] });
  }
  // Les rues d'à côté. On laisse la place du viaduc et de ses voisins.
  for (const cote of [-1, 1]) for (const [rang, z] of [49, 67, 86].entries()) {
    let x = -138 + rang * 5;
    while (x < 38) {
      const l = 12 + r() * 9;
      if (r() < 0.86 && !(x + l > 3 && rang > 0 && rang < 2)) maison(c, r, x + l / 2, cote * z, l, 11);
      // Une rue de temps en temps, des façades qui se touchent sinon
      x += l + (r() < 0.24 ? 8 : 0.15);
    }
  }
  for (const x of [-111, -129]) for (let z = -36; z < 38; z += 15) maison(c, r, x, z, 11, 14.6);
}
