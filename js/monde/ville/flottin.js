import { Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, TorusGeometry, Vector2 } from '../../lib/three.js';
import { COMMERCES } from '../plan.js';
import { membre } from '../surfaces.js';
import { DEMI, fin, hasard, LAITON, salle, TAU } from './commun.js';
import { imprimesFlottin, PETITS } from './imprimes-flottin.js';

/**
 * Bocaux Flottin : des pouvoirs en bocal, sous l'enseigne qui voudrait s'envoler.
 * La façade regarde le sud. En entrant : le mur des grands bocaux au fond, le comptoir à droite. Ce qui bouge est dans pouvoirs/bocaux.js.
 */

const K = COMMERCES.flottin;
const Z = K.facade;
const PRUNE = '#4a2b45';
const NUIT = '#2f2c4c';
const ROSE = '#8d5560';
const BOIS = '#8a5a36';
const SOMBRE = '#5c3a26';
const CUIVRE = '#c27b4e';
const LIEGE = '#b98a5a';
/** Ce qui luit : du miel surtout, et quelques couleurs pour réveiller. */
const LUEURS = ['#ffae42', '#ff9a4a', '#ffc35c', '#ffae42', '#f7809a', '#ff8a5c', '#a98bff', '#63d8c8', '#ffd84a', '#7fbcff'];

/** Le contour de la vitrine en avancée, du mur au mur, à cette distance de son cadre. */
const contour = (e = 0) => [[-21.8 - e, Z + 0.06], [-21.24 - e * 0.6, Z + 0.36 + e], [-17.98 + e * 0.6, Z + 0.36 + e], [-17.4 + e, Z + 0.06]];

/** Une plaque posée à plat. dessus : hauteur de sa face du haut. points : [x, z]. */
function plaque(c, matiere, points, dessus, h, teinte) {
  const g = new ExtrudeGeometry(new Shape(points.map(([x, z]) => new Vector2(x, z))), { depth: h, bevelEnabled: false });
  c.forme(matiere, g, 0, dessus, 0, { rx: DEMI, teinte });
}

const etiquette = (c, cle, taille, x, y, z, o = {}) => c.forme(o.matiere ?? 'imprimeFlottin', imprimesFlottin().plan(cle, taille), x, y, z, { uvMonde: false, ...o });

/* Façade */

function vitrineAvancee(c) {
  const bois = { ...fin, teinte: PRUNE, arrondi: 0.004 };
  const points = contour();
  for (let i = 0; i < 3; i += 1) {
    const [[ax, az], [bx, bz]] = [points[i], points[i + 1]];
    const [l, ry] = [Math.hypot(bx - ax, bz - az), -Math.atan2(bz - az, bx - ax)];
    c.dansRepere({ x: (ax + bx) / 2, z: (az + bz) / 2, ry }, () => {
      c.boite('laque', 0, 0, 0, l + 0.05, 0.56, 0.09, { teinte: PRUNE, solide: false });
      const panneaux = Math.max(1, Math.round(l / 0.8));
      for (let k = 0; k < panneaux; k += 1) c.boite('laque', ((k + 0.5) / panneaux - 0.5) * l, 0.12, 0.05, l / panneaux - 0.12, 0.34, 0.02, { ...bois, teinte: '#5d3858' });
      c.boite('metal', 0, 0.56, 0.02, l + 0.08, 0.035, 0.16, { ...fin, teinte: CUIVRE });
      // Petits carreaux
      const n = Math.max(2, Math.round(l / 0.42));
      for (let k = 0; k <= n; k += 1) c.boite('laque', (k / n - 0.5) * l, 0.59, 0, k % n ? 0.024 : 0.06, 1.8, 0.05, bois);
      for (const y of [1.02, 1.46, 1.9]) c.boite('laque', 0, y, 0, l, 0.024, 0.04, bois);
      c.boite('laque', 0, 2.33, 0, l + 0.05, 0.09, 0.08, bois);
      c.panneau('vitrine', 0, 1.46, 0, l, 1.74);
    });
  }
  plaque(c, 'metal', contour(0.09), 2.47, 0.05, CUIVRE);
  plaque(c, 'metal', contour(0.02), 2.56, 0.09, '#a9683f');
  // La planche de l'étalage continue dans la boutique.
  plaque(c, 'bois', [...contour(-0.03), [-17.4, Z - 0.62], [-21.8, Z - 0.62]], 0.62, 0.04, SOMBRE);
  c.mur(-19.6, 0, Z - 0.13, 4.4, 2.6, 1.0);
}

function facade(c) {
  const [x0, x1] = [-23.84, -17.04];
  const [cx, l] = [(x0 + x1) / 2, x1 - x0];
  const { porte } = K;
  const [p0, p1] = [porte.x - porte.l / 2 - 0.05, porte.x + porte.l / 2 + 0.05];
  const laque = { teinte: PRUNE, arrondi: 0.006 };
  for (const [a, b] of [[x0, p0], [p1, -21.76], [-17.44, x1]]) {
    c.boite('laque', (a + b) / 2, 0, Z + 0.01, b - a, 2.62, 0.16, laque);
    if (b - a < 0.2) continue;
    c.boite('laque', (a + b) / 2, 0.14, Z + 0.095, b - a - 0.12, 0.5, 0.02, { ...fin, teinte: '#5d3858' });
    c.boite('laque', (a + b) / 2, 0.74, Z + 0.095, b - a - 0.12, 1.66, 0.02, { ...fin, teinte: '#5d3858' });
  }
  c.boite('laque', porte.x, porte.h, Z - 0.05, porte.l + 0.1, 0.06, 0.12, laque);
  c.panneau('vitrine', porte.x, (porte.h + 2.6) / 2 + 0.03, Z - 0.05, porte.l, 0.34);
  c.boite('beton', porte.x, -0.03, Z - 0.02, porte.l + 0.24, 0.036, 0.56, { teinte: '#b9a9a0', solide: false });
  vitrineAvancee(c);
  // Le bandeau, son nom en lettres d'or, et deux filets de cuivre
  c.boite('laque', cx, 2.6, Z, l + 0.04, 0.5, 0.26, { teinte: NUIT });
  for (const y of [2.6, 3.085]) c.boite('metal', cx, y, Z + 0.135, l + 0.04, 0.018, 0.02, { ...fin, teinte: CUIVRE });
  etiquette(c, 'enseigne', { h: 0.33 }, -19.75, 2.86, Z + 0.133, { matiere: 'enseigneFlottin' });
  etiquette(c, 'depuis', { h: 0.13 }, porte.x, 2.83, Z + 0.133, { matiere: 'enseigneFlottin' });
  // La potence d'où part la chaîne : l'enseigne tire vers le haut (voir bocaux.js).
  const { x, y, z } = K.enseigne;
  c.forme('metalSombre', membre([x, 2.96, Z + 0.12], [x, y, z], [0.018, 0.014], { cotes: 7, rangs: 4 }), 0, 0, 0, { teinte: '#2a2228' });
  c.forme('metalSombre', membre([x, 2.66, Z + 0.12], [x, y - 0.04, z - 0.2], [0.012, 0.01], { cotes: 6, rangs: 4 }), 0, 0, 0, { teinte: '#2a2228' });
  c.forme('metalSombre', new TorusGeometry(0.05, 0.011, 7, 18), x, y + 0.03, z, { ry: DEMI, teinte: '#2a2228' });
}

/* Bocaux */

/** Trois formes de petits bocaux : [profil, rayon et hauteur du bouchon, rayon et hauteur de l'étiquette]. */
const FORMES = [
  { profil: [[0, 0], [0.05, 0], [0.056, 0.012], [0.056, 0.1], [0.044, 0.122], [0.044, 0.136]], bouchon: 0.048, haut: 0.136, colle: [0.0568, 0.056] },
  { profil: [[0, 0], [0.034, 0], [0.058, 0.03], [0.062, 0.056], [0.046, 0.092], [0.02, 0.112], [0.019, 0.158]], bouchon: 0.021, haut: 0.158 },
  { profil: [[0, 0], [0.037, 0], [0.04, 0.012], [0.04, 0.15], [0.02, 0.182], [0.019, 0.214]], bouchon: 0.022, haut: 0.214, colle: [0.0408, 0.085] },
];

function petitBocal(c, x, y, z, { forme, taille, teinte, papier = null, cap = 0 }) {
  const { profil, bouchon, haut, colle } = FORMES[forme];
  c.tour('bocal', x, y, z, profil.map(([r, h]) => [r * taille, h * taille]), { teinte, segments: 12 });
  c.cylindre('mat', x, y + haut * taille - 0.004, z, bouchon * taille, 0.03 * taille, { ...fin, teinte: LIEGE, segments: 9 });
  if (papier === null || !colle) return;
  const [r, m] = colle;
  c.forme('imprimeFlottin', imprimesFlottin().tube(`petit-${papier}`, r * taille, 0.05 * taille, { segments: 8, part: 0.42 }), x, y + m * taille, z, { ry: cap, uvMonde: false });
}

/**
 * Une planche de travers et sa rangée de petits bocaux. Dans le repère : la planche s'étend selon x et regarde +z.
 * papiers : les étiquettes à coller, de gauche à droite, sur les formes qui en portent.
 */
function planche(c, { l, p, pente, graine, n, papiers = [], trous = [] }) {
  const r = hasard(graine);
  c.boite('bois', 0, -0.032, 0, l, 0.032, p, { ...fin, teinte: BOIS, arrondi: 0.004, rz: pente });
  let reste = [...papiers];
  for (let i = 0; i < n; i += 1) {
    const x = ((i + 0.5) / n - 0.5) * (l - 0.12) + (r() - 0.5) * 0.05;
    const [taille, teinte, d] = [0.92 + r() * 0.5, LUEURS[Math.floor(r() * LUEURS.length)], (r() - 0.5) * (p - 0.2)];
    let forme = Math.floor(r() * 3);
    if (trous.includes(i)) continue;
    // Une étiquette se lit sur un bocal large.
    const papier = reste.length && i % 2 ? reste.shift() : null;
    if (papier !== null) forme = 0;
    petitBocal(c, x, x * pente + 0.001, d, { forme, taille: papier === null ? taille : 1.45, teinte, papier });
  }
}

/** Équerre de fer forgé sous une planche, à y = 0. */
function equerre(c, x, p) {
  c.forme('metalSombre', membre([x, -0.04, -p / 2], [x, -0.04, p / 2 - 0.05], [0.009, 0.007], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: '#2a2228' });
  c.forme('metalSombre', membre([x, -0.3, -p / 2 + 0.01], [x, -0.05, p / 2 - 0.09], [0.009, 0.007], { cotes: 5, rangs: 3 }), 0, 0, 0, { teinte: '#2a2228' });
}

/** La couleur de chaque pouvoir, au fond de son bocal. */
const TEINTES = { zap: '#ffe14d', plume: '#d8ecff', cafe: '#ffa45c', clin: '#ff9dbb', bulle: '#7fe6d6', peche: '#5cc6e8', zero: '#b9a0ff' };

/** Le fond d'un grand bocal : une demi-coque qui luit, vive en bas, éteinte en haut. Ce qui flotte devant s'y découpe. */
function lueurDeFond(teinte) {
  const g = new CylinderGeometry(0.143, 0.143, 0.29, 22, 5, true, Math.PI * 0.5, Math.PI);
  const [vive, douce, ton] = [new Color(teinte), new Color(NUIT), new Color()];
  const couleurs = [];
  for (let i = 0; i < g.attributes.position.count; i += 1) {
    const t = g.attributes.uv.getY(i);
    ton.lerpColors(vive, douce, t ** 0.75).multiplyScalar(1.25 - 0.75 * t);
    couleurs.push(ton.r, ton.g, ton.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  // On la voit de l'intérieur : ses faces se retournent.
  const { array } = g.index;
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
  return g;
}

/** Un grand bocal : verre épais, col de cuivre, gros bouchon. Son contenu est vivant (voir bocaux.js) ; ici, la lumière au fond. */
export function grandBocal(c, { pouvoir, x, z, sol }) {
  const lueur = TEINTES[pouvoir];
  // Zéro kilo ne tient pas en place : son bocal flotte au bout d'une ficelle.
  const y = sol + (pouvoir === 'zero' ? 0.1 : 0);
  if (pouvoir === 'zero') c.forme('mat', membre([x + 0.02, sol, z + 0.02], [x, y + 0.004, z], [0.0035, 0.0035], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: '#efe4cf' });
  const k = K.grand;
  const profil = (points) => points.map(([r, h]) => [r * k, h * k]);
  c.tour('verreBocal', x, y, z, profil([[0, 0.004], [0.135, 0.004], [0.15, 0.02], [0.156, 0.06], [0.156, 0.27], [0.142, 0.315], [0.112, 0.338], [0.11, 0.366]]), { segments: 26, teinte: '#ffffff' });
  c.forme('lumineux', lueurDeFond(lueur), x, y + 0.155 * k, z, { sx: k, sy: k, sz: k, couleurs: true, uvMonde: false });
  c.cylindre('lumineux', x, y + 0.006, z, 0.128 * k, 0.006, { ...fin, teinte: lueur, force: 1.2, segments: 22 });
  c.cylindre('metal', x, y + 0.345 * k, z, 0.118 * k, 0.028 * k, { ...fin, teinte: CUIVRE, segments: 24 });
  c.cylindre('mat', x, y + 0.36 * k, z, 0.1 * k, 0.055 * k, { ...fin, teinte: LIEGE, haut: 0.108 * k, segments: 20 });
}

function murDesPouvoirs(c) {
  for (const { de, a, y, pente, z, p } of K.planches) {
    const [cx, l] = [(de + a) / 2, a - de];
    c.dansRepere({ x: cx, y, z }, () => {
      c.boite('bois', 0, -0.045, 0, l, 0.045, p, { ...fin, teinte: SOMBRE, arrondi: 0.008, rz: pente });
      for (const s of [-1, 1]) c.dansRepere({ x: s * (l / 2 - 0.22), y: s * (l / 2 - 0.22) * pente }, () => equerre(c, 0, p));
    });
    // Un robot, un sac, un joueur pressé : on ne passe pas sous les planches.
    c.mur(cx, 0, z, l, 1.7, p);
  }
  for (const b of K.produits) {
    grandBocal(c, b);
    const planche_ = K.planches.find((q) => q.bocaux.includes(b.pouvoir));
    etiquette(c, `pouvoir-${b.pouvoir}`, { h: 0.105 }, b.x, b.sol - 0.1, planche_.z + planche_.p / 2 + 0.004, { rz: planche_.pente });
  }
  // Au-dessus, deux rangées de petits bocaux
  for (const [x, y, l, pente, graine, n, papiers] of [[-22.35, 2.07, 2.0, -0.04, 11, 7, [0, 3, 6]], [-20.1, 2.1, 2.15, 0.035, 29, 8, [1, 9]], [-21.2, 2.56, 3.9, -0.02, 47, 12, []]]) {
    c.dansRepere({ x, y, z: K.z0 + 0.16 }, () => {
      planche(c, { l, p: 0.26, pente, graine, n, papiers });
      for (const s of [-1, 1]) equerre(c, s * (l / 2 - 0.2), 0.26);
    });
  }
  // Par terre : trois dames-jeannes d'osier
  for (const [x, z, k, teinte] of [[-23.2, -12.6, 1, '#63d8c8'], [-19.1, -13.15, 1.15, '#ffae42'], [-18.75, -12.72, 0.72, '#f7809a']]) {
    c.tour('bocal', x, 0.02, z, [[0.1, 0.13], [0.19, 0.2], [0.17, 0.33], [0.05, 0.42], [0.045, 0.5]].map(([r, h]) => [r * k, h * k]), { teinte, segments: 18 });
    c.tour('osier', x, 0, z, [[0, 0.01], [0.17, 0.01], [0.215, 0.1], [0.21, 0.2], [0.2, 0.2], [0.2, 0.1], [0, 0.03]].map(([r, h]) => [r * k, h * k]), { teinte: '#c89a5e', segments: 18 });
    c.cylindre('mat', x, 0.51 * k, z, 0.05 * k, 0.05 * k, { ...fin, teinte: LIEGE, segments: 12 });
    c.mur(x, 0, z, 0.36 * k, 0.5, 0.36 * k);
  }
}

/** Contre le mur de l'ouest : quatre planches de travers, et l'échelle. */
function mur_ouest(c) {
  const [z0, z1] = [-12.75, -8.7];
  const m = (z0 + z1) / 2;
  c.dansRepere({ x: K.x0 + 0.17, z: m, ry: DEMI }, () => {
    const l = z1 - z0;
    [[0.42, 0.018, 12, 61, []], [0.9, -0.022, 13, 83, [2, 5]], [1.4, 0.026, 13, 97, [4, 7, 8]], [1.92, -0.016, 14, 113, []]].forEach(([y, pente, n, graine, papiers]) => {
      c.dansRepere({ y }, () => {
        planche(c, { l, p: 0.28, pente, graine, n, papiers });
        for (const x of [-1.5, 0, 1.5]) c.dansRepere({ x, y: x * pente }, () => equerre(c, 0, 0.28));
      });
    });
  });
  c.mur(K.x0 + 0.17, 0, m, 0.32, 2.2, z1 - z0);
  // L'échelle, posée contre la planche du haut
  const [x, z] = [K.x0 + 0.34, -9.75];
  for (const s of [-1, 1]) c.forme('bois', membre([x + 0.34, 0.01, z + s * 0.21], [x, 2.25, z + s * 0.19], [0.022, 0.02], { cotes: 6, rangs: 1 }), 0, 0, 0, { teinte: BOIS });
  for (let i = 1; i < 8; i += 1) {
    const t = i / 8;
    c.forme('bois', membre([x + 0.34 * (1 - t), 2.25 * t, z - 0.2], [x + 0.34 * (1 - t), 2.25 * t, z + 0.2], [0.013, 0.013], { cotes: 6, rangs: 1 }), 0, 0, 0, { teinte: '#a06d42' });
  }
  c.mur(x + 0.2, 0, z, 0.4, 2.0, 0.5);
}

/* Comptoir */

function comptoir(c) {
  const [x, z0, z1] = [-19.0, -12.45, -9.3];
  const [z, l] = [(z0 + z1) / 2, z1 - z0];
  c.boite('bois', x, 0, z, 0.52, 0.93, l, { teinte: SOMBRE });
  for (let i = 0; i < 4; i += 1) c.boite('bois', x - 0.265, 0.13, z0 + ((i + 0.5) * l) / 4, 0.02, 0.68, l / 4 - 0.14, { ...fin, teinte: BOIS, arrondi: 0.008 });
  c.boite('metal', x, 0.93, z, 0.62, 0.032, l + 0.1, { ...fin, teinte: CUIVRE, arrondi: 0.01 });
  const y = 0.962;
  // La caisse enregistreuse, sa manivelle et ses touches
  c.dansRepere({ x: x + 0.02, y, z: z0 + 0.5, ry: -DEMI }, () => {
    c.boite('metal', 0, 0, 0, 0.44, 0.12, 0.36, { ...fin, teinte: LAITON, arrondi: 0.02 });
    c.boite('metal', 0, 0.12, -0.05, 0.4, 0.22, 0.24, { ...fin, teinte: LAITON, arrondi: 0.05 });
    c.boite('mat', 0, 0.23, 0.0715, 0.26, 0.07, 0.004, { ...fin, teinte: '#1d1720' });
    for (let i = 0; i < 3; i += 1) for (let k = 0; k < 6; k += 1) c.cylindre('laque', -0.15 + k * 0.06, 0.125 + i * 0.024, 0.155 - i * 0.032, 0.017, 0.012, { ...fin, teinte: k === 5 ? '#c4553a' : '#f6ead0', segments: 9 });
    c.forme('metalSombre', membre([0.21, 0.2, -0.05], [0.3, 0.2, -0.05], [0.009, 0.009], { cotes: 6, rangs: 1 }), 0, 0, 0, { teinte: '#2a2228' });
    c.forme('metalSombre', membre([0.29, 0.2, -0.05], [0.29, 0.33, -0.05], [0.009, 0.009], { cotes: 6, rangs: 1 }), 0, 0, 0, { teinte: '#2a2228' });
    c.sphere('laque', 0.29, 0.345, -0.05, 0.02, { teinte: PRUNE, segments: 10 });
  });
  // La pancarte de l'essai, face au client
  c.dansRepere({ x: x - 0.12, y, z: -10.35, ry: -DEMI }, () => {
    c.boite('bois', 0, 0, 0, 0.3, 0.02, 0.09, { ...fin, teinte: SOMBRE });
    c.boite('peint', 0, 0.015, 0, 0.3, 0.155, 0.012, { ...fin, teinte: '#f6ead0', rx: -0.14 });
    etiquette(c, 'essai', { l: 0.29 }, 0, 0.093, 0.0075, { rx: -0.14 });
  });
  // Une sonnette, une pile de couvercles, et un bocal entamé
  c.cylindre('mat', x - 0.1, y, -9.6, 0.062, 0.014, { ...fin, teinte: '#2a2228', segments: 18 });
  c.tour('metal', x - 0.1, y + 0.014, -9.6, [[0.054, 0], [0.052, 0.02], [0.03, 0.043], [0.006, 0.05], [0.006, 0.062], [0, 0.062]], { teinte: LAITON, segments: 20 });
  for (let i = 0; i < 5; i += 1) c.cylindre('mat', x + 0.12 + (i % 2) * 0.012, y + i * 0.03, -9.72 - (i % 3) * 0.008, 0.052, 0.028, { ...fin, teinte: i % 2 ? LIEGE : '#a87a4c', segments: 14 });
  petitBocal(c, x + 0.02, y, -11.05, { forme: 0, taille: 1.7, teinte: '#a98bff', papier: 9, cap: -DEMI });
}

/** Derrière Flottin : un meuble à tiroirs, et trois planches au-dessus. */
function tiroirs(c) {
  const [z0, z1] = [-13.35, -8.9];
  const [m, l] = [(z0 + z1) / 2, z1 - z0];
  c.dansRepere({ x: K.x1 - 0.2, z: m, ry: -DEMI }, () => {
    c.boite('bois', 0, 0, 0, l, 1.06, 0.36, { ...fin, teinte: SOMBRE });
    c.boite('bois', 0, 1.06, 0.01, l + 0.06, 0.035, 0.42, { ...fin, teinte: BOIS, arrondi: 0.006 });
    const [n, rangs] = [9, 4];
    for (let i = 0; i < n; i += 1) for (let k = 0; k < rangs; k += 1) {
      const [x, y] = [((i + 0.5) / n - 0.5) * (l - 0.1), 0.1 + k * 0.235];
      // L'un d'eux ne ferme plus.
      const sort = i === 6 && k === 2 ? 0.1 : 0;
      c.boite('bois', x, y, 0.182 + sort / 2, l / n - 0.05, 0.2, 0.02 + sort, { ...fin, teinte: (i * 5 + k * 3) % 4 ? BOIS : '#9a6a42' });
      c.sphere('metal', x, y + 0.1, 0.205 + sort, 0.014, { teinte: LAITON, segments: 7 });
    }
    [[1.5, -0.02, 14, 151], [1.93, 0.024, 14, 173], [2.36, -0.014, 13, 191]].forEach(([y, pente, combien, graine]) => {
      c.dansRepere({ y, z: -0.05 }, () => {
        planche(c, { l, p: 0.24, pente, graine, n: combien });
        for (const x of [-1.6, 0, 1.6]) c.dansRepere({ x, y: x * pente }, () => equerre(c, 0, 0.24));
      });
    });
  });
  c.mur(K.x1 - 0.2, 0, m, 0.4, 2.4, l);
}

/* Volumes et lumière */

function murs(c) {
  const { x0, x1, z0, z1, h } = K;
  const [cx, cz, l, p] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  salle(c, { ...K, plafond: NUIT, moulure: SOMBRE }, { matiere: 'parquet', teinte: '#d8b08c' });
  c.boite('enduit', cx, 0, z0 - 0.06, l + 0.2, h, 0.12, { teinte: ROSE });
  for (const x of [x0 - 0.05, x1 + 0.05]) c.boite('enduit', x, 0, cz, 0.1, h, p, { teinte: ROSE });
  c.boite('enduit', cx, 2.58, z1 - 0.06, l, h - 2.58, 0.1, { teinte: ROSE, solide: false });
  // Soubassement de bois
  const lambris = { ...fin, teinte: BOIS };
  c.boite('bois', cx, 0, z0 + 0.012, l, 0.5, 0.024, lambris);
  c.boite('bois', x0 + 0.012, 0, cz, 0.024, 0.34, p, lambris);
  // Un ciel de nuit au plafond, semé comme il vient
  const r = hasard(1987);
  const etoile = new Shape(Array.from({ length: 10 }, (_, i) => new Vector2(Math.sin((i / 10) * TAU) * (i % 2 ? 0.42 : 1), Math.cos((i / 10) * TAU) * (i % 2 ? 0.42 : 1))));
  for (let i = 0; i < 46; i += 1) {
    const g = new ExtrudeGeometry(etoile, { depth: 0.2, bevelEnabled: false });
    const k = 0.024 + r() * 0.036;
    c.forme('lumineux', g, x0 + 0.25 + r() * (l - 0.5), h - 0.004, z0 + 0.25 + r() * (p - 0.5), { rx: DEMI, rz: r() * 2, sx: k, sy: k, sz: 0.03, teinte: i % 4 ? '#c99a52' : '#f3e3c0', force: 0.8 });
  }
  // Tapis fait de restes
  const tons = ['#d9a441', '#2f6b6a', '#c4553a', '#e9dcc0', '#6b3f63', '#7f9a5c'];
  for (let i = 0; i < 5; i += 1) for (let k = 0; k < 4; k += 1) c.boite('tissu', -21.95 + (k - 0.5) * 0.62 + 0.3, 0, -11.75 + i * 0.62, 0.6, 0.012 + ((i + k) % 2) * 0.002, 0.6, { ...fin, teinte: tons[(i * 7 + k * 5) % 6] });
}

/** Bocal-lampe pendu au plafond. */
function lampe(c, x, z, y, k = 1) {
  c.forme('metalSombre', membre([x, y + 0.24 * k, z], [x, K.h, z], [0.004, 0.004], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: '#2a2228' });
  c.tour('verreBocal', x, y, z, [[0, 0], [0.075, 0], [0.09, 0.02], [0.09, 0.16], [0.06, 0.2], [0.058, 0.215]].map(([r, h]) => [r * k, h * k]), { segments: 18, teinte: '#fff2dd' });
  c.cylindre('metal', x, y + 0.205 * k, z, 0.064 * k, 0.04 * k, { ...fin, teinte: CUIVRE, segments: 16 });
  c.tour('lumineux', x, y + 0.045 * k, z, [[0, 0], [0.026, 0.012], [0.034, 0.05], [0.024, 0.09], [0, 0.11]].map(([r, h]) => [r * k, h * k]), { segments: 12, teinte: '#ffc476', force: 26 });
}

/** L'étalage : quelques gros bocaux qui se voient de loin. */
function etalage(c) {
  [[-21.35, -7.05, 2.3, 0, '#ffae42'], [-20.75, -6.95, 2.0, 1, '#a98bff'], [-20.1, -7.15, 2.6, 0, '#f7809a'], [-19.4, -6.95, 2.1, 2, '#ffd84a'], [-18.75, -7.1, 2.4, 1, '#63d8c8'], [-18.05, -7.05, 2.2, 0, '#ff8a5c']]
    .forEach(([x, z, taille, forme, teinte], i) => petitBocal(c, x, 0.62, z, { forme, taille, teinte, papier: forme === 0 ? [2, 8, 4][i >> 1] : null }));
  // Des livres sous l'un, une pile de couvercles à côté de l'autre
  for (let i = 0; i < 3; i += 1) c.boite('peint', -20.45 + i * 0.01, 0.62 + i * 0.035, -7.4, 0.26, 0.034, 0.19, { ...fin, teinte: ['#2f6b6a', '#c4553a', '#d9a441'][i], ry: i * 0.3 });
}

/** Façade dans la zone courante, l'intérieur dans la sienne. */
export function construireFlottin(c) {
  facade(c);
  const { zone, maille } = c;
  c.dans('flottin', 0.55);
  murs(c);
  murDesPouvoirs(c);
  mur_ouest(c);
  comptoir(c);
  tiroirs(c);
  etalage(c);
  for (const [x, z, y, k] of [[-21.9, -11.2, 2.15, 1.25], [-20.6, -9.6, 2.3, 1.1], [-22.4, -9.0, 2.42, 0.9], [-19.0, -11.6, 1.95, 1], [-19.0, -10.0, 2.1, 1], [-20.7, -12.35, 2.38, 0.95]]) lampe(c, x, z, y, k);
  c.boite('bois', K.x0 + 0.02, 1.2, -8.32, 0.024, 0.52, 0.44, { ...fin, teinte: SOMBRE });
  etiquette(c, 'consignes', { h: 0.48 }, K.x0 + 0.034, 1.46, -8.32, { ry: DEMI });
  c.dans(zone, maille);
}
