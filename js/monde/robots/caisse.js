import { CylinderGeometry, Mesh, SphereGeometry, TorusGeometry } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { arrondi, cercle } from '../maison/outils.js';
import { atelier, contour, finir, plaque } from '../pieces/atelier.js';
import { corpsRobot } from './corps.js';
import { matiereRobot, MINES, PEINTURES } from './matiere.js';
import { POSES } from './poses.js';
import { envoyer, nouveauxOs, ossature } from './squelette.js';

/** La caisse d'un robot : des planches clouées, un lit de paille, et lui dedans, plié en trois, qui dort. */

const DEMI = Math.PI / 2;
const matieres = new Map();

/** La matière d'un robot endormi dans sa caisse : une par couleur, elle ne change plus. */
function dormeur(id) {
  if (!matieres.has(id)) {
    const m = matiereRobot(PEINTURES[id]);
    const u = m.userData.robot;
    envoyer(ossature(new Float32Array(POSES.caisse), nouveauxOs()), u.uOs.value);
    u.uMine.value.set(MINES.dort, 1, 0, 0);
    u.uVie.value.set(0, 0, 0.35, 0);
    matieres.set(id, m);
  }
  return matieres.get(id);
}

export function caisseRobot(id) {
  const [l, h, p] = CONFIG.robots.caisse;
  const c = atelier();
  const [clair, moyen, fonce] = ['#e2bd8c', '#cfa673', '#b98d5c'];
  const teinte = (i) => [clair, moyen, clair, fonce, moyen][i % 5];
  const planche = (x, y, z, dx, dy, dz, i, o = {}) => c.boite('bois', x, y, z, dx, dy, dz, { solide: false, arrondi: 0.004, teinte: teinte(i), ...o });
  // Quatre montants, le fond, le couvercle
  for (const x of [-1, 1]) for (const z of [-1, 1]) planche(x * (l / 2 - 0.026), 0.02, z * (p / 2 - 0.026), 0.034, h - 0.04, 0.034, 3);
  for (let i = 0; i < 4; i += 1) for (const y of [0, h - 0.02]) planche(0, y, (i - 1.5) * (p / 4), l, 0.02, p / 4 - 0.012, i + (y ? 1 : 0));
  // Les planches des côtés laissent passer la lumière. Devant, un grand jour à hauteur du visage.
  const rangs = [0.024, 0.128, 0.232, 0.336, 0.44, 0.544, 0.648, 0.748];
  rangs.forEach((y, i) => {
    for (const s of [-1, 1]) planche(s * (l / 2 - 0.005), y, 0, 0.012, 0.086, p - 0.004, i + s + 2);
    planche(0, y, -(p / 2 - 0.005), l - 0.026, 0.086, 0.012, i + 1);
    if (y < 0.4 || y > 0.7) planche(0, y, p / 2 - 0.005, l - 0.026, 0.086, 0.012, i);
  });
  // Une écharpe en travers, et les clous
  c.boite('bois', 0, 0.186, p / 2 + 0.006, 0.72 * l, 0.05, 0.011, { solide: false, arrondi: 0.003, teinte: fonce, rz: 0.52 });
  c.fin(() => {
    rangs.forEach((y, i) => {
      for (const s of [-1, 1]) {
        if (y < 0.4 || y > 0.7) c.forme('metal', new SphereGeometry(0.0042, 8, 5), s * (l / 2 - 0.028), y + 0.043, p / 2 + 0.0012, { sz: 0.4, teinte: '#8d9297', uvMonde: false });
        for (const z of [-1, 1]) c.forme('metal', new SphereGeometry(0.0042, 8, 5), s * (l / 2 + 0.0012), y + 0.043, z * (p / 2 - 0.028), { sx: 0.4, teinte: '#8d9297', uvMonde: false });
      }
    });
  });
  // Peint au pochoir sur les côtés : ce côté en haut, et une tête de robot
  const encre = '#5a3320';
  const fleche = [[-0.012, 0], [0.012, 0], [0.012, 0.062], [0.034, 0.062], [0, 0.108], [-0.034, 0.062], [-0.012, 0.062]];
  for (const s of [-1, 1]) {
    const cote = (forme, z, y) => c.forme('mat', plaque(forme, 0.0009, { biseau: 0 }), s * (l / 2 + 0.0014), y, s * z, { ry: s * DEMI, teinte: encre, uvMonde: false });
    for (const z of [0.1, 0.18]) cote(contour(fleche), z, 0.6);
    c.forme('mat', plaque(contour(arrondi(0.15, 0.116, 0.026)), 0.0009, { biseau: 0, trous: [arrondi(0.112, 0.074, 0.016)] }), s * (l / 2 + 0.0014), 0.65, s * -0.1, { ry: s * DEMI, teinte: encre, uvMonde: false });
    for (const d of [-0.024, 0.024]) c.forme('mat', plaque(contour(arrondi(0.014, 0.036, 0.005)), 0.0009, { biseau: 0 }), s * (l / 2 + 0.0014), 0.65, s * (-0.1 + d), { ry: s * DEMI, teinte: encre, uvMonde: false });
    c.forme('mat', plaque(contour([[-0.004, 0], [0.004, 0], [0.004, 0.03], [-0.004, 0.03]]), 0.0009, { biseau: 0 }), s * (l / 2 + 0.0014), 0.71, s * -0.1, { ry: s * DEMI, teinte: encre, uvMonde: false });
    c.forme('mat', plaque(contour(cercle(0, 0, 0.011, 16)), 0.0009, { biseau: 0 }), s * (l / 2 + 0.0014), 0.749, s * -0.1, { ry: s * DEMI, teinte: encre, uvMonde: false });
    // Une poignée de corde
    c.forme('tissu', new TorusGeometry(0.058, 0.0085, 8, 22, Math.PI), s * (l / 2 + 0.004), 0.47, 0, { ry: DEMI, rx: Math.PI, rz: 0, teinte: '#c9ad7f', uvMonde: false });
    for (const z of [-0.058, 0.058]) c.forme('tissu', new CylinderGeometry(0.0125, 0.0125, 0.016, 10), s * (l / 2 + 0.006), 0.47, z, { rz: DEMI, teinte: '#b99a69', uvMonde: false });
  }
  // La paille : des brins couchés dans tous les sens
  let graine = 11;
  const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  for (let i = 0; i < 170; i += 1) {
    const [x, z] = [(hasard() - 0.5) * (l - 0.07), (hasard() - 0.5) * (p - 0.06)];
    c.forme('mat', new CylinderGeometry(0.0021, 0.0021, 0.09 + hasard() * 0.09, 3), x, 0.03 + hasard() * 0.07, z, { rx: DEMI + (hasard() - 0.5) * 0.9, ry: hasard() * 3.1, rz: hasard() * 6.2, teinte: ['#e8cf8e', '#d8b96e', '#f0dda6'][i % 3], uvMonde: false });
  }
  const g = finir(c);
  const lui = new Mesh(corpsRobot(false), dormeur(id));
  // Un peu tassé : la caisse est juste.
  lui.position.set(0, 0.024, -0.01);
  lui.scale.setScalar(0.885);
  lui.frustumCulled = false;
  g.add(lui);
  return g;
}
