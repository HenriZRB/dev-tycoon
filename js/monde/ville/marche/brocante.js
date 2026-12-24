import { ExtrudeGeometry, SphereGeometry, TorusGeometry } from '../../../lib/three.js';
import { contour } from '../../pieces/atelier.js';
import { fin, hasard, LAITON } from '../commun.js';
import { imprimesMarche } from './imprimes.js';
import { bloquer, charpente, coller, fronton, guirlande, jupe, MAILLE, tige, toile, treteau } from './outils.js';
import { ETALS, TABLE_BROCANTE as T } from './plan.js';

/**
 * La brocante : une longue table, un paravent où accrocher, un tapis pour les meubles. Les trois trouvailles du jour
 * viennent d'ailleurs (voir trouvailles.js) ; ici, tout le reste, qui n'est pas à vendre.
 */

const { l: L, de: DE, a: A } = ETALS.brocante;
const [OCRE, ECRU, PRUNE] = ['#b9823a', '#f3ead6', '#94505f'];
const [NOYER, ACAJOU] = ['#6d4527', '#7d3a22'];

/** Gramophone, son grand pavillon tourné vers la rue. */
function gramophone(c, x, y, z) {
  c.boite('bois', x, y, z, 0.34, 0.13, 0.32, { teinte: ACAJOU, ...fin });
  for (const [dy, l] of [[0, 0.37], [0.125, 0.36]]) c.boite('bois', x, y + dy, z, l, 0.018, l - 0.02, { teinte: '#5a2816', ...fin });
  c.cylindre('laque', x + 0.02, y + 0.146, z + 0.02, 0.135, 0.008, { teinte: '#17181a', segments: 26, ...fin });
  c.cylindre('mat', x + 0.02, y + 0.154, z + 0.02, 0.042, 0.001, { teinte: '#c8402f', segments: 14, ...fin });
  tige(c, 'metal', [[x - 0.12, y + 0.14, z - 0.12], [x - 0.12, y + 0.27, z - 0.12], [x - 0.06, y + 0.3, z - 0.08], [x + 0.03, y + 0.2, z + 0.05]], [0.012, 0.011, 0.009, 0.007], LAITON, 7);
  tige(c, 'metal', [[x + 0.17, y + 0.06, z], [x + 0.23, y + 0.06, z], [x + 0.23, y + 0.0, z]], 0.006, LAITON, 5);
  // Pavillon : le profil revient sur lui-même, pour qu'on voie aussi dedans
  c.tour('metal', x - 0.13, y + 0.27, z - 0.13, [[0.012, 0], [0.02, 0.12], [0.042, 0.24], [0.092, 0.34], [0.165, 0.4], [0.225, 0.42], [0.222, 0.424], [0.16, 0.406], [0.085, 0.346], [0.034, 0.24], [0.012, 0.12]], { teinte: '#d9a441', segments: 16, rx: 0.82, rz: -0.35 });
}

/** Poste de radio en ogive : toile tendue, cadran éclairé, deux boutons. */
function radio(c, x, y, z) {
  const ogive = (l, h, n = 12) => contour([[-l / 2, 0], [l / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [(Math.cos((i / n) * Math.PI) * l) / 2, h - l / 2 + (Math.sin((i / n) * Math.PI) * l) / 2])]);
  c.forme('bois', new ExtrudeGeometry(ogive(0.34, 0.42), { depth: 0.2, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }), x, y, z - 0.1, { teinte: NOYER });
  c.forme('tissu', new ExtrudeGeometry(ogive(0.26, 0.235), { depth: 0.006, bevelEnabled: false }), x, y + 0.15, z + 0.105, { teinte: '#d9b87a' });
  for (const [dx, h] of [[-0.06, 0.19], [0, 0.225], [0.06, 0.19]]) c.boite('bois', x + dx, y + 0.15, z + 0.114, 0.014, h, 0.01, { teinte: NOYER, ...fin });
  coller(c, 'cadran-radio', { l: 0.2 }, x, y + 0.107, z + 0.1095);
  for (const s of [-1, 1]) c.cylindre('laque', x + s * 0.1, y + 0.026, z + 0.12, 0.019, 0.022, { teinte: '#e8dcc0', segments: 12, rx: Math.PI / 2, ...fin });
  c.boite('bois', x, y - 0.002, z + 0.004, 0.38, 0.02, 0.236, { teinte: '#4a2c18', ...fin });
}

function globe(c, x, y, z) {
  const r = 0.128;
  c.tour('bois', x, y, z, [[0.1, 0], [0.1, 0.012], [0.04, 0.026], [0.016, 0.05], [0.014, 0.085], [0, 0.085]], { teinte: NOYER, segments: 16 });
  const g = new SphereGeometry(r, 18, 10);
  const { uv } = g.attributes;
  const q = imprimesMarche().rect('mappemonde');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, q.u0 + uv.getX(i) * (q.u1 - q.u0), q.v0 + uv.getY(i) * (q.v1 - q.v0));
  c.forme('imprimeMarche', g, x, y + 0.245, z, { uvMonde: false, ry: 0.4, rz: 0.4 });
  c.forme('metal', new TorusGeometry(r + 0.016, 0.0052, 4, 14, Math.PI), x, y + 0.245, z, { rz: -Math.PI / 2 - 0.4 + Math.PI, teinte: LAITON });
}

/** Lampe de banquier : abat-jour vert, pied de laiton. */
function lampe(c, x, y, z) {
  c.tour('metal', x, y, z, [[0.075, 0], [0.078, 0.008], [0.03, 0.022], [0.011, 0.04], [0.009, 0.25], [0, 0.25]], { teinte: LAITON, segments: 12 });
  c.forme('laque', new ExtrudeGeometry(contour([...Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 0.07, Math.sin((i / 8) * Math.PI) * 0.06]), ...Array.from({ length: 9 }, (_, i) => [-Math.cos((i / 8) * Math.PI) * 0.063, Math.sin((i / 8) * Math.PI) * 0.053])]), { depth: 0.26, bevelEnabled: false }), x - 0.13, y + 0.235, z + 0.03, { ry: Math.PI / 2, teinte: '#1f6b4a' });
  c.boite('enseigne', x, y + 0.245, z + 0.03, 0.2, 0.012, 0.03, { teinte: '#ffe2ae', ...fin });
  tige(c, 'metal', [[x + 0.05, y + 0.235, z + 0.05], [x + 0.05, y + 0.17, z + 0.05]], 0.0016, LAITON, 3);
}

/** Malle de voyage cerclée de bois, une valise posée dessus. */
function malle(c, x, z) {
  const [l, h, p] = [0.86, 0.44, 0.5];
  c.boite('peint', x, 0.02, z, l, h, p, { teinte: '#3f5a50', ...fin });
  for (const y of [0.02, 0.29, h - 0.02]) c.boite('bois', x, y, z, l + 0.022, 0.04, p + 0.022, { teinte: '#a8713f', ...fin });
  for (const s of [-1, 1]) {
    c.boite('bois', x + s * 0.24, 0.02, z, 0.05, h + 0.022, p + 0.03, { teinte: '#a8713f', ...fin });
    for (const t of [-1, 1]) for (const y of [0.012, h - 0.05]) c.boite('metal', x + s * (l / 2 - 0.022), y, z + t * (p / 2 - 0.022), 0.075, 0.075, 0.075, { teinte: LAITON, ...fin });
    tige(c, 'mat', [[x + s * (l / 2 + 0.01), 0.27, z - 0.1], [x + s * (l / 2 + 0.05), 0.24, z], [x + s * (l / 2 + 0.01), 0.27, z + 0.1]], 0.011, '#5a3420', 5);
  }
  c.boite('metal', x, 0.25, z + p / 2 + 0.008, 0.09, 0.1, 0.02, { teinte: LAITON, ...fin });
  c.dansRepere({ x: x - 0.05, y: h + 0.045, z: z - 0.02, ry: 0.22 }, () => {
    c.boite('peint', 0, 0, 0, 0.56, 0.16, 0.36, { teinte: '#9a5a30', arrondi: 0.02, segments: 1, ...fin });
    for (const s of [-1, 1]) c.boite('mat', s * 0.17, -0.002, 0, 0.034, 0.166, 0.368, { teinte: '#5a3018', ...fin });
    tige(c, 'mat', [[-0.07, 0.08, 0.182], [-0.055, 0.1, 0.215], [0.055, 0.1, 0.215], [0.07, 0.08, 0.182]], 0.009, '#5a3018', 5);
  });
  bloquer(c, x, z, l, p);
}

/** Tableau encadré, appuyé ou accroché. (x, y) : milieu du bas. */
function cadre(c, cle, l, x, y, z, { rx = 0, ry = 0, teinte = '#c39a4a', bord = 0.032 } = {}) {
  const h = l / imprimesMarche().rect(cle).ratio;
  c.dansRepere({ x, y, z, rx, ry }, () => {
    for (const s of [-1, 1]) {
      c.boite('peint', 0, s > 0 ? h + bord : 0, 0, l + bord * 2, bord, 0.026, { teinte, ...fin });
      c.boite('peint', s * (l / 2 + bord / 2), bord, 0, bord, h, 0.026, { teinte, ...fin });
    }
    c.boite('mat', 0, bord, -0.005, l, h, 0.012, { teinte: '#e9dfc8', ...fin });
    coller(c, `${cle}`, { l: l - 0.012 }, 0, bord + h / 2, 0.0022);
  });
}

function reveil(c, x, y, z) {
  c.cylindre('laque', x, y + 0.028, z, 0.052, 0.045, { teinte: '#c8402f', segments: 18, rx: Math.PI / 2, ...fin });
  c.forme('imprimeMarche', imprimesMarche().disque('cadran-reveil', 0.046, 18), x, y + 0.0505, z + 0.0235, { uvMonde: false });
  for (const s of [-1, 1]) {
    c.tour('metal', x + s * 0.028, y + 0.103, z, [[0.022, 0], [0.018, 0.012], [0, 0.018]], { teinte: LAITON, segments: 10, rz: -s * 0.4 });
    tige(c, 'metal', [[x + s * 0.03, y + 0.012, z], [x + s * 0.04, y, z]], 0.004, LAITON, 4);
  }
}

function structure(c) {
  charpente(c, { l: L, de: DE, a: A, haut: 2.7, bas: 2.3, teinte: '#8a6238' });
  toile(c, { l: L + 0.3, de: DE - 0.1, a: A + 0.42, haut: 2.79, bas: 2.23, raies: 15, teintes: [OCRE, ECRU] });
  fronton(c, 'brocante', { y: 2.33, z: A + 0.3, teinte: '#5a3820' });
  guirlande(c, [-L / 2, 2.13, A], [L / 2, 2.13, A], 8);
  // Table et sa nappe de velours
  const [u0, u1, v0, v1] = [T.u - T.l / 2, T.u + T.l / 2, T.v - T.p / 2, T.v + T.p / 2];
  for (const u of [u0 + 0.35, u1 - 0.35]) treteau(c, u, T.v, T.y - 0.03, T.p - 0.1);
  c.boite('tissu', T.u, T.y - 0.03, T.v, T.l, 0.03, T.p, { teinte: PRUNE, ...fin });
  jupe(c, [u0, v1], [u1, v1], T.y - 0.005, PRUNE, { plis: 16, bas: 0.06 });
  jupe(c, [u1, v1], [u1, v0], T.y - 0.005, PRUNE, { plis: 5, bas: 0.06 });
  jupe(c, [u0, v0], [u0, v1], T.y - 0.005, PRUNE, { plis: 5, bas: 0.06 });
  // Paravent de lattes où l'on accroche, et tapis des meubles
  const [pu, pv, pl] = [0.95, -0.56, 1.16];
  for (const s of [-1, 1]) c.boite('bois', pu + s * (pl / 2), 0, pv, 0.05, 1.98, 0.05, { teinte: '#a8713f', ...fin });
  for (let i = 0; i < 11; i += 1) c.boite('bois', pu, 0.22 + i * 0.16, pv - 0.005, pl, 0.125, 0.018, { teinte: i % 2 ? '#c99a62' : '#bf8f58', ...fin });
  c.boite('mat', 1.72, 0, 0.32, 1.36, 0.008, 0.98, { teinte: '#5e1d1f', ...fin });
  c.forme('imprimeMarche', imprimesMarche().plan('tapis-persan', { l: 1.34, h: 0.96 }), 1.72, 0.0088, 0.32, { rx: -Math.PI / 2, uvMonde: false });
  // Les grosses pièces
  const y = T.y;
  gramophone(c, -1.93, y, 0.24);
  radio(c, -1.42, y, 0.22);
  globe(c, -0.98, y, 0.16);
  lampe(c, -0.58, y, 0.06);
  reveil(c, -0.98, y, 0.56);
  malle(c, -L / 2 - 0.52, 0.4);
  cadre(c, 'tableau-voilier', 0.36, -1.75, 0.02, T.v + T.p / 2 + 0.11, { rx: -0.2 });
  cadre(c, 'tableau-vase', 0.25, -1.28, 0.02, T.v + T.p / 2 + 0.09, { rx: -0.2, ry: 0.1, teinte: '#6d4527' });
  cadre(c, 'tableau-colline', 0.34, -0.82, 0.02, T.v + T.p / 2 + 0.1, { rx: -0.2, teinte: '#e6dcc6' });
  cadre(c, 'tableau-chat', 0.17, -1.2, y, 0.5, { rx: -0.22, ry: -0.2, teinte: '#2b2f34', bord: 0.018 });
  c.cylindre('bois', T.socle.u, y, T.socle.v, 0.17, T.socle.h, { teinte: '#8a5f36', segments: 22, ...fin });
  bloquer(c, 0, (0.78 + DE) / 2, L, 0.78 - DE);
}

/** Les petites choses, en une seule matière : livres, disques, machine à écrire, porcelaines, appareil photo. */
function babioles(c) {
  const y = T.y;
  const bloc = (x, dy, z, l, h, p, teinte, o = {}) => c.boite('gourmand', x, y + dy, z, l, h, p, { teinte, ...fin, ...o });
  const pot = (x, z, profil, teinte, segments = 12) => c.tour('gourmand', x, y, z, profil, { teinte, segments });
  const r = hasard(41);
  const TONS = ['#7d2b22', '#2f4f4a', '#c39a4a', '#3b4a6b', '#a8623a', '#5a3b55', '#d9c9a2'];
  // Livres couchés, puis debout
  for (let i = 0; i < 5; i += 1) {
    bloc(-0.62, i * 0.034, 0.52, 0.2, 0.033, 0.145, TONS[i], { ry: 0.12 * Math.sin(i * 2.1) });
    bloc(-0.62 + 0.004, i * 0.034 + 0.005, 0.523, 0.198, 0.023, 0.145, '#efe5cc', { ry: 0.12 * Math.sin(i * 2.1) });
  }
  // Machine à écrire : bâti, chariot, touches rondes en gradins, feuille engagée
  const [mx, mz] = [-1.62, 0.56];
  bloc(mx, 0, mz - 0.04, 0.32, 0.09, 0.2, '#1c1f22');
  bloc(mx, 0, mz + 0.06, 0.3, 0.035, 0.16, '#1c1f22', { rx: 0.16 });
  bloc(mx, 0.09, mz - 0.07, 0.24, 0.035, 0.1, '#2b2f34');
  c.cylindre('gourmand', mx, y + 0.115 - 0.19, mz - 0.08, 0.022, 0.38, { teinte: '#0f1012', segments: 10, rz: Math.PI / 2, ...fin });
  bloc(mx, 0.12, mz - 0.1, 0.21, 0.15, 0.002, '#f7f1e2', { rx: -0.25 });
  for (let i = 0; i < 3; i += 1) bloc(mx - 0.02 * i, 0.165 + i * 0.022, mz - 0.113 - i * 0.005, 0.15 - i * 0.03, 0.004, 0.002, '#6b6358', { rx: -0.25 });
  for (let k = 0; k < 3; k += 1) for (let i = 0; i < 8; i += 1) bloc(mx + (i - 3.5) * 0.032 + k * 0.008, 0.052 - k * 0.012, mz + 0.022 + k * 0.034, 0.021, 0.012, 0.021, '#ece4d0');
  // Porcelaines et cafetière émaillée
  pot(-2.2, 0.5, [[0, 0], [0.04, 0], [0.064, 0.05], [0.06, 0.11], [0.03, 0.15], [0.036, 0.17], [0, 0.165]], '#dfe8ea');
  c.tour('gourmand', -2.2, y + 0.055, 0.5, [[0.0645, 0], [0.066, 0.006], [0.0635, 0.028]], { teinte: '#34618c', segments: 12 });
  pot(-0.32, 0.06, [[0, 0], [0.05, 0], [0.055, 0.01], [0.046, 0.12], [0.036, 0.165], [0.04, 0.17], [0.018, 0.186], [0.012, 0.205], [0, 0.207]], '#b23326');
  c.forme('gourmand', new TorusGeometry(0.042, 0.007, 5, 10, Math.PI), -0.32 - 0.048, y + 0.1, 0.06, { rz: Math.PI / 2, teinte: '#1c1f22' });
  bloc(-0.258, 0.09, 0.06, 0.05, 0.016, 0.02, '#b23326', { rz: 0.7 });
  // Appareil photo à soufflet
  bloc(-1.2, 0, 0.36, 0.15, 0.09, 0.05, '#2a2320');
  for (let i = 0; i < 3; i += 1) bloc(-1.2, 0.012 + i * 0.004, 0.39 + i * 0.018, 0.08 - i * 0.012, 0.066 - i * 0.008, 0.012, i % 2 ? '#4a2c22' : '#5d382a');
  c.cylindre('gourmand', -1.2, y + 0.04, 0.445, 0.02, 0.02, { teinte: '#c9ced2', segments: 10, rx: Math.PI / 2, ...fin });
  // Bougeoirs
  for (const [x, h] of [[-2.32, 0.2], [-2.24, 0.15]]) {
    pot(x + 0.06, 0.1, [[0.04, 0], [0.042, 0.008], [0.012, 0.02], [0.018, h * 0.5], [0.009, h * 0.6], [0.02, h], [0, h]], '#c99a3f', 10);
    c.cylindre('gourmand', x + 0.06, y + h, 0.1, 0.0095, 0.09, { teinte: '#f4ecd8', segments: 7, ...fin });
  }
  // Caisse de disques au pied du paravent, la plus belle pochette devant
  c.dansRepere({ x: 0.62, y: 0, z: 0.44, ry: -0.12 }, () => {
    const caisse = (dx, dy, dz, l, h, p) => c.boite('gourmand', dx, dy, dz, l, h, p, { teinte: '#b88a52', ...fin });
    for (const s of [-1, 1]) {
      caisse(s * 0.17, 0, 0, 0.014, 0.24, 0.42);
      caisse(0, 0, s * 0.21, 0.35, 0.2, 0.014);
    }
    for (let i = 0; i < 12; i += 1) c.boite('gourmand', 0.004 * Math.sin(i * 3), 0.012, -0.17 + i * 0.027, 0.3, 0.3, 0.008, { teinte: TONS[Math.floor(r() * 7)], rx: -0.16 + 0.05 * Math.sin(i), ...fin });
  });
}

export function construireBrocante(c) {
  c.dans('marche', MAILLE);
  structure(c);
  for (const [i, [x, z, ry]] of [[0.6, 0.63, -0.12], [0.98, 0.72, 0.3]].entries()) c.dansRepere({ x, y: 0.02, z: z + 0.05, rx: -0.24, ry }, () => {
    c.boite('mat', 0, 0, -0.004, 0.31, 0.31, 0.006, { teinte: '#1c1f22', ...fin });
    coller(c, `pochette-${i ? 1 : 0}`, { l: 0.305 }, 0, 0.155, 0.0002);
  });
  c.dans('brocante', 0);
  babioles(c);
}
