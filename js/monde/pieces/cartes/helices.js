import { atelier, finir, plaque } from '../atelier.js';
import { helice } from '../ventilateurs.js';

/** Hélices hors du commun. Comme les autres : axe z, face vers +z, et deux pareilles partagent leur forme. */

const TAU = Math.PI * 2;
const reserve = new Map();

/** Fabrique une pièce qui tourne, une seule fois par modèle. brille : elle garde sa matière au lieu de celle des pales. */
export function mobile(cle, modeler, { brille = false } = {}) {
  if (!reserve.has(cle)) {
    const c = atelier();
    modeler(c);
    const g = finir(c);
    Object.assign(g.userData, { tourne: true, brille });
    reserve.set(cle, g);
  }
  return reserve.get(cle).clone();
}

/** Roue de turbine : des dizaines de petites aubes entre deux anneaux. L'air entre au milieu et sort sur le côté. */
export const turbine = (r, { teinte, coeur = teinte, haut = 0.007, aubes = 31 }) => mobile(`turbine/${r}/${teinte}/${coeur}/${haut}/${aubes}`, (c) => {
  for (let i = 0; i < aubes; i += 1) {
    const a = (i / aubes) * TAU;
    c.grain('pale', Math.cos(a) * r * 0.83, Math.sin(a) * r * 0.83, 0, r * 0.3, 0.0008, haut, teinte, { rz: a + 0.62 });
  }
  c.rond('plastique', 0, 0, 0, 'z', [[r * 0.93, haut * 0.5], [r, haut * 0.42], [r, haut * 0.2], [r * 0.95, haut * 0.2]], teinte, 40);
  c.rond('plastique', 0, 0, 0, 'z', [[r, -haut * 0.5], [r * 0.6, -haut * 0.42], [r * 0.48, haut * 0.3], [r * 0.36, haut * 0.46], [0, haut * 0.5]], coeur, 30);
});

/** Roue de voiture : un pneu, cinq branches doubles, et derrière elles les pales qui soufflent. */
export const jante = (r, { teinte, pales = '#24282d', finesse = 5, segments = 34 }) => mobile(`jante/${r}/${teinte}/${pales}/${finesse}`, (c) => {
  c.forme('pale', helice(r * 0.93, 9, { moyeu: 0.24, corde: 0.8, hauteur: 0.2, balayage: 0.7, finesse }), 0, 0, -r * 0.06, { teinte: pales });
  c.rond('plastique', 0, 0, 0, 'z', [[r, -r * 0.16], [r, r * 0.1], [r * 0.955, r * 0.15], [r * 0.9, r * 0.1], [r * 0.89, -r * 0.05]], teinte, segments);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    for (const s of [-1, 1]) {
      const b = a + s * 0.13;
      c.grain('plastique', Math.cos(b) * r * 0.54, Math.sin(b) * r * 0.54, r * 0.09, r * 0.8, r * 0.075, r * 0.07, teinte, { rz: a + s * 0.05 });
    }
  }
  c.rond('plastique', 0, 0, 0, 'z', [[r * 0.23, 0], [r * 0.22, r * 0.13], [r * 0.12, r * 0.17], [r * 0.11, r * 0.22], [0, r * 0.22]], teinte, 20);
});

/** Bobine de film : un disque percé de cinq trous ronds, les pales derrière. */
export const bobine = (r, { teinte, pales = '#24282d', finesse = 5, segments = 34 }) => mobile(`bobine/${r}/${teinte}/${pales}/${finesse}`, (c) => {
  c.forme('pale', helice(r * 0.96, 9, { moyeu: 0.24, corde: 0.8, hauteur: 0.2, balayage: 0.7, finesse }), 0, 0, -r * 0.1, { teinte: pales });
  const trous = Array.from({ length: 5 }, (_, i) => [Math.cos((i / 5) * TAU) * r * 0.57, Math.sin((i / 5) * TAU) * r * 0.57, r * 0.27]);
  const contour = Array.from({ length: segments }, (_, i) => [Math.cos((i / segments) * TAU) * r * 0.985, Math.sin((i / segments) * TAU) * r * 0.985]);
  c.forme('plastique', plaque(contour, r * 0.045, { biseau: r * 0.012, trous, segments: Math.round(segments / 3) }), 0, 0, r * 0.08, { teinte });
  c.rond('plastique', 0, 0, r * 0.12, 'z', [[r * 0.2, 0], [r * 0.19, r * 0.06], [r * 0.08, r * 0.07], [r * 0.07, r * 0.01], [0, r * 0.01]], teinte, 18);
});
