import { CylinderGeometry, LatheGeometry, PlaneGeometry, TorusGeometry, Vector2 } from '../../../lib/three.js';
import { Atelier, biseau } from '../../pieces/atelier.js';
import { fondre } from './fondre.js';

/** Roues : pneu, jante, disque de frein. L'axe est z, la face visible regarde +z. Une roue mesure 1 de rayon, 1 de large. */

const DEMI = Math.PI / 2;
const TAU = Math.PI * 2;
const libre = { uvMonde: false };

const tour = (profil, cotes) => new LatheGeometry(profil.map(([r, z]) => new Vector2(r, z)), cotes).rotateX(DEMI);

/** Jantes : r, rayon de la jante par rapport au pneu. */
export const JANTES = {
  // Cinq doubles branches
  alliage: { r: 0.72, teinte: '#c3c8cd', branches: 5, ecart: 0.17, large: [0.085, 0.062] },
  // Dix branches fines
  fine: { r: 0.76, teinte: '#d5d9dc', branches: 10, ecart: 0, large: [0.075, 0.05] },
  // Cinq branches larges, noires, pour les gros modèles
  noire: { r: 0.74, teinte: '#2a2d31', branches: 5, ecart: 0, large: [0.15, 0.2] },
  // Tôle et enjoliveur
  tole: { r: 0.66, teinte: '#b4babf', enjoliveur: true },
  // Petite voiture d'autrefois
  retro: { r: 0.62, teinte: '#e8e4d8', plein: true },
};

/** n : finesse, de 0 (loin, à fondre dans la caisse) à 2. */
export function roue(style, n) {
  const j = JANTES[style];
  const c = new Atelier({});
  const poser = (matiere, g, teinte, o = {}) => c.forme(matiere, g, 0, 0, 0, { teinte, ...libre, ...o });
  const cotes = [10, 18, 36][n];
  const J = j.r;
  // Pneu : flancs bombés, épaules arrondies, rainures. De loin, le flanc visible et la bande de roulement suffisent.
  const pneu = [
    [[J, 0.45], [0.97, 0.46], [1, 0.3], [1, -0.42]],
    [[J, 0.42], [J + (1 - J) * 0.5, 0.5], [0.985, 0.4], [1, 0.28], [1, -0.3], [0.96, -0.46]],
    [[J, 0.42], [J + (1 - J) * 0.35, 0.5], [J + (1 - J) * 0.75, 0.47], [0.985, 0.39], [1, 0.3], [1, 0.13], [0.972, 0.12], [0.972, 0.06], [1, 0.05],
      [1, -0.05], [0.972, -0.06], [0.972, -0.12], [1, -0.13], [1, -0.3], [0.97, -0.44], [J, -0.44]],
  ][n];
  poser('caoutchouc', tour(pneu.reverse(), cotes), '#1b1c1e');
  const disque = (r, z, teinte, matiere = 'sombre') => poser(matiere, tour([[r, z], [0.001, z]], cotes), teinte);
  if (!n) {
    disque(J, 0.36, j.teinte, 'alu');
    return fondre(c).corps;
  }
  // Rebord de la jante, puis le fond sombre
  const rebord = [[J + 0.012, 0.42], [J + 0.005, 0.45], [J - 0.02, 0.44], [J - 0.05, 0.4], [J - 0.055, 0.1]];
  poser('alu', tour(n === 2 ? rebord : [rebord[0], rebord[2], rebord[4]], cotes), j.teinte);
  disque(J - 0.04, -0.1, '#0a0b0c');
  if (j.plein) {
    poser('alu', tour([[J - 0.04, 0.36], [J * 0.8, 0.3], [J * 0.62, 0.36], [J * 0.5, 0.36]], cotes), j.teinte);
    poser('chrome', tour([[J * 0.52, 0.34], [J * 0.5, 0.42], [J * 0.34, 0.5], [0.001, 0.53]], cotes), '#dfe3e6');
    return fondre(c).corps;
  }
  if (j.enjoliveur) {
    poser('plastique', tour([[J - 0.05, 0.42], [J * 0.86, 0.46], [J * 0.4, 0.42], [0.001, 0.44]], cotes), j.teinte);
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      const fente = n === 2 ? biseau(0.17, 0.09, 0.02, 0.008) : new PlaneGeometry(0.17, 0.09).translate(0, 0, 0.012);
      poser('sombre', fente.rotateZ(a).translate(Math.cos(a) * J * 0.66, Math.sin(a) * J * 0.66, 0.445), '#121315');
    }
    return fondre(c).corps;
  }
  // Branches
  const [w0, w1] = j.large;
  const [r0, r1] = [0.1, J - 0.045];
  for (let i = 0; i < j.branches; i += 1) {
    for (const s of j.ecart ? [-1, 1] : [0]) {
      const a = (i / j.branches) * TAU + DEMI + s * j.ecart;
      const g = n === 2 ? biseau(r1 - r0, 1, 0.16, 0.03) : new PlaneGeometry(r1 - r0, 1).translate(0, 0, 0.08);
      const { position } = g.attributes;
      // La branche s'élargit ou s'affine vers le bord, et avance un peu.
      for (let k = 0; k < position.count; k += 1) {
        const t = position.getX(k) / (r1 - r0) + 0.5;
        position.setY(k, position.getY(k) * (w0 + (w1 - w0) * t));
        position.setZ(k, position.getZ(k) + 0.29 + 0.1 * t);
      }
      g.translate((r0 + r1) / 2, 0, 0).rotateZ(a);
      poser('alu', g, j.teinte);
    }
  }
  // Moyeu, puis disque de frein, écrous et cache
  poser('alu', tour([[0.17, 0.2], [0.165, 0.38], [0.14, 0.41], [0.001, 0.41]], n === 2 ? 20 : 8), j.teinte);
  if (n < 2) return fondre(c).corps;
  poser('metalBrut', tour([[0.47, -0.06], [0.47, 0], [0.46, 0.02], [0.17, 0.02]], 26), '#8f959b');
  poser('sombre', tour([[0.18, 0], [0.17, 0.09], [0.001, 0.1]], 14), '#2c2f33');
  poser('noir', tour([[0.078, 0.41], [0.074, 0.435], [0.001, 0.44]], 14), '#15171a');
  poser('chrome', new TorusGeometry(0.078, 0.007, 4, 16).translate(0, 0, 0.425), '#d5d9dc');
  for (let i = 0; i < 5; i += 1) {
    const a = ((i + 0.5) / 5) * TAU + DEMI;
    poser('chrome', new CylinderGeometry(0.017, 0.019, 0.05, 5).rotateX(DEMI).translate(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.42), '#aab0b5');
  }
  return fondre(c).corps;
}
