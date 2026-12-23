import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, SphereGeometry, Vector3 } from '../../lib/three.js';
import { atelier, contour, finir, plaque } from '../pieces/atelier.js';
import { imprimes } from './planche.js';
import { arrondi, DEMI, decoupe, ecran, groupe, hasard, lueur, TAU, vivant } from './outils.js';

/** Décorations posées par terre. Repère : centre de l'objet, y = 0 au sol, la face vers +z. */

/** Surface tournée au tour dont le rayon varie avec l'angle : côtes d'un pouf, d'un cactus. */
export function tourne(profil, segments, moduler) {
  const positions = [];
  const uv = [];
  const index = [];
  const n = profil.length;
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * TAU;
    profil.forEach(([r, y], j) => {
      const q = r * moduler(a, j / (n - 1));
      positions.push(Math.sin(a) * q, y, Math.cos(a) * q);
      uv.push((i / segments) * 4, j / (n - 1));
      if (i < segments && j < n - 1) {
        const k = i * n + j;
        index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
      }
    });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // La couture se referme sans arête.
  const { normal } = g.attributes;
  for (let j = 0; j < n; j += 1) {
    const [a, b] = [j, segments * n + j];
    const v = [normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)];
    const d = Math.hypot(...v) || 1;
    for (const k of [a, b]) normal.setXYZ(k, v[0] / d, v[1] / d, v[2] / d);
  }
  return g;
}

function fauteuil() {
  const c = atelier();
  const [noir, rouge, fil] = ['#1a1c20', '#b8291d', '#d9dde0'];
  // Étoile à cinq branches et roulettes doubles
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + 0.32;
    const [s, k] = [Math.sin(a), Math.cos(a)];
    c.forme('plastique', plaque(contour([[-0.028, 0], [0.028, 0], [0.019, 0.3], [-0.019, 0.3]]), 0.026, { biseau: 0.005 }), 0, 0.098, 0, { rx: DEMI, ry: 0, rz: -a, teinte: '#24272c', uvMonde: false });
    for (const d of [-0.013, 0.013]) c.rond('plastique', s * 0.292 + k * d, 0.029, k * 0.292 - s * d, 'x', [[0, -0.0085], [0.024, -0.0085], [0.028, -0.005], [0.028, 0.005], [0.024, 0.0085], [0, 0.0085]], '#0f1012', 20, { rz: 0, rx: 0, ry: 0 });
    c.rond('plastique', s * 0.292, 0.03, k * 0.292, 'y', [[0.022, 0.012], [0.024, 0.036], [0.011, 0.046], [0.011, 0.056]], '#24272c', 14);
  }
  c.rond('plastique', 0, 0.066, 0, 'y', [[0.05, 0], [0.052, 0.012], [0.046, 0.044], [0.031, 0.052]], '#24272c', 26);
  c.rond('metal', 0, 0.11, 0, 'y', [[0.0265, 0], [0.0265, 0.15], [0.0245, 0.153]], '#2c3036', 22);
  c.rond('metal', 0, 0.26, 0, 'y', [[0.0145, 0], [0.0145, 0.11]], '#d9dde0', 18);
  c.bloc('metalSombre', 0, 0.365, 0, 0.2, 0.038, 0.2, '#1f2226', 0.006);
  c.cable('metal', [[0.09, 0.385, 0.03], [0.2, 0.383, 0.032], [0.262, 0.378, 0.034]], 0.005, '#c4c9ce', { segments: 8, cotes: 8 });
  c.rond('plastique', 0.262, 0.378, 0.034, 'x', [[0.0095, -0.002], [0.0105, 0.012], [0.008, 0.034], [0, 0.036]], '#101215', 14);
  // Assise : coussin, bourrelets, bord avant arrondi, coutures
  const coussin = (matiere, x, y, z, l, h, p, teinte, o = {}) => c.boite(matiere, x, y, z, l, h, p, { teinte, arrondi: Math.min(l, h, p) * 0.46, segments: 5, solide: false, ...o });
  coussin('grain', 0, 0.4, 0.01, 0.43, 0.115, 0.5, noir);
  for (const s of [-1, 1]) {
    coussin('grain', s * 0.222, 0.41, 0.0, 0.115, 0.135, 0.5, rouge, { rz: s * -0.12 });
    coussin('grain', s * 0.128, 0.472, 0.02, 0.012, 0.05, 0.42, rouge);
  }
  coussin('grain', 0, 0.395, 0.236, 0.42, 0.112, 0.09, noir);
  c.fin(() => { for (const s of [-1, 1]) for (let i = 0; i < 26; i += 1) c.grain('mat', s * 0.111, 0.5185, -0.2 + i * 0.0165, 0.0016, 0.0012, 0.0095, fil); });

  // Dossier baquet, incliné : tout se dessine droit puis bascule
  const d = atelier();
  const bloc = (matiere, x, y, z, l, h, p, teinte, o = {}) => d.boite(matiere, x, y, z, l, h, p, { teinte, arrondi: Math.min(l, h, p) * 0.46, segments: 5, solide: false, ...o });
  const dos = arrondi(0.5, 0.84, 0.12, 0, 0.42).map(([x, y]) => [x * (y < 0.3 ? 0.86 + y * 0.46 : y > 0.6 ? 1.06 - (y - 0.6) * 0.75 : 1), y]);
  d.forme('grain', plaque(contour(dos), 0.05, { biseau: 0.016 }), 0, 0, -0.045, { teinte: '#121316', uvMonde: false });
  bloc('grain', 0, 0.03, -0.008, 0.31, 0.76, 0.095, noir);
  for (const s of [-1, 1]) {
    bloc('grain', s * 0.196, 0.06, 0.012, 0.115, 0.44, 0.13, rouge, { ry: s * -0.35 });
    bloc('grain', s * 0.193, 0.5, 0.006, 0.12, 0.26, 0.115, rouge, { ry: s * -0.4, rz: s * 0.1 });
    bloc('grain', s * 0.085, 0.09, 0.036, 0.014, 0.6, 0.022, rouge);
    // Passages de sangle
    d.forme('plastique', plaque(contour(arrondi(0.075, 0.042, 0.02)), 0.012, { biseau: 0.003, trous: [arrondi(0.05, 0.02, 0.0095)] }), s * 0.118, 0.725, 0.04, { teinte: '#d3291f', uvMonde: false, rz: s * -0.3 });
  }
  bloc('grain', 0, 0.61, 0.045, 0.27, 0.135, 0.085, noir);
  bloc('grain', 0, 0.16, 0.05, 0.3, 0.17, 0.085, noir);
  for (const y of [0.678, 0.245]) {
    d.grain('mat', 0, y, 0.0882, 0.12, 0.004, 0.0012, rouge);
    for (const s of [-1, 1]) d.grain('mat', s * 0.128, y, 0.03, 0.05, 0.02, 0.003, '#101113', { ry: s * 0.7 });
  }
  d.fin(() => {
    for (const s of [-1, 1]) for (let i = 0; i < 34; i += 1) d.grain('mat', s * 0.071, 0.11 + i * 0.0166, 0.0405, 0.0014, 0.0098, 0.0016, fil);
  });
  const dossier = groupe(finir(d));
  dossier.position.set(0, 0.45, -0.235);
  dossier.rotation.x = -0.17;
  // Accoudoirs réglables
  for (const s of [-1, 1]) {
    c.cable('metalSombre', [[s * 0.1, 0.38, -0.02], [s * 0.255, 0.382, -0.02], [s * 0.302, 0.41, -0.02], [s * 0.305, 0.5, -0.02]], 0.014, '#1f2226', { segments: 18, cotes: 10 });
    c.bloc('plastique', s * 0.305, 0.48, -0.02, 0.05, 0.15, 0.075, '#24272c', 0.01);
    c.bloc('plastique', s * 0.305, 0.545, 0.018, 0.022, 0.026, 0.006, '#d3291f', 0.002);
    c.boite('grain', s * 0.305, 0.636, 0.0, 0.092, 0.032, 0.26, { teinte: noir, arrondi: 0.014, segments: 4, solide: false });
  }
  return groupe(finir(c), dossier);
}

/** Feuille de monstera : un cœur fendu jusque près de la nervure, qui retombe un peu. */
function feuilleFendue(taille, graine) {
  const r = hasard(graine);
  const n = 88;
  const fentes = [0.62, 0.98, 1.34, 1.72, 2.1].map((a) => a + (r() - 0.5) * 0.12);
  const contourFeuille = [];
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * TAU - Math.PI;
    const t = Math.abs(a);
    // Pointe en avant, deux lobes ronds derrière
    let q = 0.5 + 0.13 * Math.cos(a) + 0.075 * Math.cos(2 * a) - 0.19 * Math.exp(-(((Math.PI - t) / 0.3) ** 2)) + 0.13 * Math.exp(-((t / 0.2) ** 2));
    for (const f of fentes) q *= 1 - 0.56 * Math.exp(-(((t - f) / 0.042) ** 2));
    contourFeuille.push([Math.sin(a) * q * 0.94, Math.cos(a) * q]);
  }
  const positions = [];
  const index = [];
  const anneaux = [0, 0.3, 0.62, 1];
  const relief = (x, z) => 0.13 * Math.abs(x) - 0.34 * (Math.max(0, z + 0.25) ** 2) * 0.55 - 0.16 * x * x;
  for (const k of anneaux) {
    for (const [x, z] of contourFeuille) {
      const [px, pz] = [x * k, z * k];
      positions.push(px * taille, relief(px, pz) * taille, (pz + 0.34) * taille);
    }
  }
  const m = n + 1;
  for (let k = 0; k < anneaux.length - 1; k += 1) for (let i = 0; i < n; i += 1) {
    const a = k * m + i;
    index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function monstera() {
  const c = atelier();
  // Pot en céramique dans son support de bois
  c.rond('laque', 0, 0.13, 0, 'y', [[0, 0], [0.118, 0], [0.128, 0.01], [0.147, 0.22], [0.15, 0.232], [0.144, 0.236], [0.137, 0.228], [0.133, 0.19]], '#eeeae1', 40);
  c.rond('mat', 0, 0.3, 0, 'y', [[0.136, 0], [0.07, 0.012], [0, 0.016]], '#33251c', 24);
  const r = hasard(5);
  c.fin(() => { for (let i = 0; i < 40; i += 1) c.grain('mat', (r() - 0.5) * 0.2, 0.312, (r() - 0.5) * 0.2, 0.004 + r() * 0.008, 0.005, 0.004 + r() * 0.008, ['#c9a26d', '#6b4a33', '#4a3426'][i % 3], { ry: r() * 3 }); });
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + 0.4;
    c.rond('bois', Math.sin(a) * 0.158, 0, Math.cos(a) * 0.158, 'y', [[0.0075, 0], [0.012, 0.03], [0.0125, 0.2], [0.009, 0.206], [0, 0.206]], '#b07a45', 14);
  }
  for (const a of [0.4, 0.4 + DEMI]) c.bloc('bois', 0, 0.105, 0, 0.31, 0.022, 0.02, '#a8713f', 0.003, { ry: a + DEMI });
  // Tiges et feuilles
  const verts = ['#2f6b3c', '#3b7d46', '#285c35', '#4a8f50'];
  for (let i = 0; i < 13; i += 1) {
    const a = i * 2.4 + r() * 0.4;
    const haut = 0.42 + (i / 13) * 0.5 + r() * 0.05;
    const loin = 0.2 - (i / 13) * 0.11 + r() * 0.03;
    const [s, k] = [Math.sin(a), Math.cos(a)];
    const bout = [s * loin, 0.3 + haut, k * loin];
    c.cable('laque', [[s * 0.02, 0.3, k * 0.02], [s * 0.035, 0.3 + haut * 0.5, k * 0.035], [s * loin * 0.62, 0.3 + haut * 0.92, k * loin * 0.62], bout], 0.0048, '#4f8a45', { segments: 16, cotes: 7 });
    const t = 0.25 + r() * 0.09 - (i / 13) * 0.045;
    c.forme('feuille', feuilleFendue(t, 100 + i * 7), bout[0], bout[1], bout[2], { rx: 0.62 + r() * 0.3 - (i / 13) * 0.35, ry: a, teinte: verts[i % 4], uvMonde: false });
    c.fin(() => {
      const dir = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(1, 0, 0), 0.72).applyAxisAngle(new Vector3(0, 1, 0), a);
      c.cable('mat', [bout, [bout[0] + dir.x * t * 0.35, bout[1] + dir.y * t * 0.35 + 0.004, bout[2] + dir.z * t * 0.35]], 0.0015, '#7fb06a', { segments: 4, cotes: 5 });
    });
  }
  return finir(c);
}

function tapis() {
  const c = atelier();
  const r = 0.78;
  c.rond('tissu', 0, 0, 0, 'y', [[r, 0], [r + 0.006, 0.004], [r, 0.0105], [0, 0.0105]], '#e6dac1', 72);
  c.forme('imprime', imprimes().disque('tapis', r * 0.995, 72), 0, 0.0115, 0, { rx: -DEMI, uvMonde: false });
  // Franges nouées
  const n = 96;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    const d = ((i * 37) % 7) / 7 - 0.5;
    c.grain('tissu', Math.sin(a) * (r + 0.026), 0.0032, Math.cos(a) * (r + 0.026), 0.011, 0.0045, 0.046, '#efe6d2', { ry: a + d * 0.22 });
  }
  return finir(c);
}

function pouf() {
  const c = atelier();
  const profil = [];
  const n = 22;
  for (let i = 0; i <= n; i += 1) {
    const a = -DEMI + (i / n) * Math.PI;
    const [s, k] = [Math.sin(a), Math.cos(a)];
    profil.push([0.345 * Math.sign(k) * Math.abs(k) ** 0.62, 0.205 + 0.205 * Math.sign(s) * Math.abs(s) ** 0.78]);
  }
  profil[0][0] = 0.0001;
  profil[n][0] = 0.0001;
  const cotes = 14;
  c.forme('tissu', tourne(profil, cotes * 8, (a, t) => 1 + (0.052 * Math.abs(Math.sin((a * cotes) / 2)) - 0.03) * Math.sin(t * Math.PI) ** 0.5), 0, 0, 0, { teinte: '#d99a33', uvMonde: false });
  // Passepoil au creux de chaque côte, bouton du dessus
  for (let i = 0; i < cotes; i += 1) {
    const a = (i / cotes) * TAU;
    c.cable('mat', profil.slice(3, -1).map(([q, y], j) => [Math.sin(a) * q * (1 - 0.03 * Math.sin(((j + 3) / n) * Math.PI) ** 0.5 + 0.004), y, Math.cos(a) * q * (1 - 0.03 * Math.sin(((j + 3) / n) * Math.PI) ** 0.5 + 0.004)]), 0.0028, '#b87a1f', { segments: 26, cotes: 5 });
  }
  c.rond('tissu', 0, 0.404, 0, 'y', [[0.034, 0], [0.036, 0.007], [0.026, 0.013], [0, 0.015]], '#c4841f', 24);
  return finir(c);
}

function lampadaire() {
  const c = atelier();
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.5;
    const [s, k] = [Math.sin(a), Math.cos(a)];
    c.cable('bois', [[s * 0.235, 0.012, k * 0.235], [s * 0.03, 1.3, k * 0.03]], 0.0125, '#b9834d', { segments: 3, cotes: 14 });
    c.rond('plastique', s * 0.236, 0, k * 0.236, 'y', [[0.0145, 0], [0.0145, 0.02], [0.012, 0.024]], '#1c1f23', 16);
    c.cable('metal', [[s * 0.155, 0.52, k * 0.155], [0, 0.52, 0]], 0.0035, '#c9a14b', { segments: 2, cotes: 8 });
  }
  c.rond('metal', 0, 0.508, 0, 'y', [[0.012, 0], [0.014, 0.012], [0.012, 0.024], [0, 0.024]], '#c9a14b', 18);
  c.rond('metal', 0, 1.262, 0, 'y', [[0.05, 0], [0.053, 0.006], [0.053, 0.03], [0.046, 0.036], [0.012, 0.04], [0.012, 0.11]], '#c9a14b', 28);
  // Abat-jour en lin, cerclé, éclairé du dedans
  c.rond('lumineux', 0, 1.33, 0, 'y', [[0.225, 0], [0.18, 0.28]], '#ffdca6', 48, { force: 1.25 });
  c.rond('lumineux', 0, 1.332, 0, 'y', [[0.177, 0.276], [0.222, 0]], '#fff0d2', 48, { force: 2.2 });
  for (const [y, q] of [[1.33, 0.2255], [1.607, 0.1815]]) c.rond('tissu', 0, y, 0, 'y', [[q - 0.002, -0.001], [q + 0.0015, 0], [q + 0.0015, 0.011], [q - 0.002, 0.012]], '#e8d3ab', 48);
  c.sphere('lumineux', 0, 1.43, 0, 0.032, { teinte: '#fff6e2', force: 9, segments: 16 });
  c.cable('plastique', [[0.0, 1.27, -0.04], [0.03, 0.9, -0.1], [0.05, 0.3, -0.18], [0.06, 0.012, -0.24], [0.02, 0.006, -0.29]], 0.0026, '#2a2d31', { segments: 26, cotes: 6 });
  lueur(c, 0, 0.006, 0, 1.9, 1.9, '#ffc27a', 0.36, { rx: -DEMI });
  return finir(c);
}

/** Petit jeu de tir qui tourne tout seul sur l'écran de la borne. */
function demo(toile, texture) {
  const x = toile.getContext('2d');
  const { width: L, height: H } = toile;
  const r = hasard(8);
  const etoiles = Array.from({ length: 34 }, () => [r() * L, r() * H, 6 + r() * 22]);
  const MONSTRE = [['.#...#.', '..###..', '.#.#.#.', '#######', '#.#.#.#'], ['#.....#', '..###..', '.#.#.#.', '#######', '.#.#.#.']];
  const VAISSEAU = ['...#...', '..###..', '.#####.', '#######', '##.#.##'];
  let monstres = [];
  let tirs = [];
  let eclats = [];
  let points = 4210;
  let sens = 1;
  const vague = () => { monstres = Array.from({ length: 24 }, (_, i) => ({ x: 14 + (i % 8) * 14, y: 24 + Math.floor(i / 8) * 11, t: Math.floor(i / 8) })); };
  vague();
  const pixel = (dessin, px, py, teinte) => {
    x.fillStyle = teinte;
    dessin.forEach((l, j) => [...l].forEach((k, i) => { if (k === '#') x.fillRect(Math.round(px) + i, Math.round(py) + j, 1, 1); }));
  };
  let recharge = 0;
  return (dt, temps) => {
    x.fillStyle = '#07060f';
    x.fillRect(0, 0, L, H);
    for (const e of etoiles) {
      e[1] = (e[1] + e[2] * dt) % H;
      x.fillStyle = e[2] > 18 ? '#ffffff' : '#5a5f8a';
      x.fillRect(e[0] | 0, e[1] | 0, 1, 1);
    }
    const joueur = L / 2 + Math.sin(temps * 1.1) * 42 + Math.sin(temps * 2.7) * 8;
    recharge -= dt;
    if (recharge <= 0) {
      tirs.push({ x: joueur + 3, y: H - 16 });
      recharge = 0.28;
    }
    for (const m of monstres) m.x += sens * dt * 9;
    if (monstres.some((m) => m.x < 4 || m.x > L - 11)) {
      sens = monstres.some((m) => m.x < 4) ? 1 : -1;
      for (const m of monstres) m.y += 2;
    }
    for (const t of tirs) t.y -= dt * 95;
    for (const t of tirs) {
      const m = monstres.find((q) => t.x >= q.x && t.x <= q.x + 7 && t.y >= q.y && t.y <= q.y + 6);
      if (!m) continue;
      monstres = monstres.filter((q) => q !== m);
      t.y = -9;
      points += 30;
      for (let i = 0; i < 9; i += 1) eclats.push({ x: m.x + 3, y: m.y + 3, a: r() * TAU, t: 0.45, c: ['#ff4d6d', '#30e3ff', '#ffd23e'][m.t] });
    }
    tirs = tirs.filter((t) => t.y > 8);
    if (!monstres.length || monstres.some((m) => m.y > H - 34)) vague();
    for (const e of eclats) {
      e.t -= dt;
      e.x += Math.cos(e.a) * 24 * dt;
      e.y += Math.sin(e.a) * 24 * dt;
      x.fillStyle = e.c;
      x.fillRect(e.x | 0, e.y | 0, 1, 1);
    }
    eclats = eclats.filter((e) => e.t > 0);
    for (const m of monstres) pixel(MONSTRE[Math.floor(temps * 2) % 2], m.x, m.y, ['#ff4d6d', '#30e3ff', '#ffd23e'][m.t]);
    x.fillStyle = '#ffffff';
    for (const t of tirs) x.fillRect(t.x | 0, t.y | 0, 1, 3);
    pixel(VAISSEAU, joueur, H - 14, '#7dff9a');
    x.fillStyle = '#ffffff';
    x.font = '600 9px Barlow, sans-serif';
    x.textAlign = 'left';
    x.fillText(String(points).padStart(6, '0'), 4, 11);
    x.textAlign = 'right';
    x.fillStyle = '#ffd23e';
    x.fillText('MAX 99990', L - 4, 11);
    if (Math.floor(temps * 1.4) % 4 < 2) {
      x.textAlign = 'center';
      x.fillStyle = '#ffffff';
      x.font = '700 12px Barlow, sans-serif';
      x.fillText('APPUIE SUR START', L / 2, H / 2 + 12);
    }
    texture.needsUpdate = true;
  };
}

function arcade() {
  const c = atelier();
  // Silhouette du flanc, vue de côté : z vers l'avant, y vers le haut
  const profil = [[-0.37, 0], [0.3, 0], [0.3, 0.1], [0.27, 0.72], [0.385, 0.82], [0.39, 0.9], [0.2, 0.985], [0.075, 1.4], [0.245, 1.5], [0.27, 1.7], [0.24, 1.735], [-0.27, 1.735], [-0.37, 1.55]];
  const e = 0.024;
  for (const s of [-1, 1]) {
    // z du profil devient x de la plaque : on tourne d'un quart de tour
    const x = s * 0.316;
    c.forme('plastique', plaque(contour(profil), e, { biseau: 0.002 }), x + e / 2, 0, 0, { ry: -DEMI, teinte: '#15161c', uvMonde: false, sx: 1 });
    // Chant jaune
    const bord = [...profil, profil[0]].map(([z, y]) => [x, y, z]);
    c.cable('plastique', bord.flatMap((p, i) => (i ? [bord[i - 1].map((v, k) => v * 0.94 + p[k] * 0.06), bord[i - 1].map((v, k) => v * 0.06 + p[k] * 0.94)] : [])), 0.0085, '#ffc928', { segments: 150, cotes: 8 });
    // Dessin du flanc
    decoupe(c, 'flanc', profil.map(([z, y]) => [z * 0.965 * s * -1, 0.02 + y * 0.975]), x + s * (e / 2 + 0.0006), 0, 0, { ry: s * DEMI });
  }
  const l = 0.61;
  const panneau = (y0, z0, y1, z1, teinte, matiere = 'plastique', ep = 0.014) => {
    const [dy, dz] = [y1 - y0, z1 - z0];
    c.bloc(matiere, 0, (y0 + y1) / 2 - Math.hypot(dy, dz) / 2, (z0 + z1) / 2, l, Math.hypot(dy, dz), ep, teinte, 0.002, { rx: Math.atan2(dz, dy) });
  };
  panneau(0.1, 0.288, 0.715, 0.258, '#1b1c24');
  panneau(0.0, 0.27, 0.1, 0.27, '#0c0d10');
  panneau(0.72, 0.262, 0.815, 0.368, '#1b1c24');
  panneau(0.0, -0.358, 1.55, -0.358, '#0f1014');
  panneau(1.725, -0.26, 1.725, 0.24, '#15161c');
  // Pupitre incliné, avec ses manches et ses boutons
  const pupitre = atelier();
  pupitre.bloc('plastique', 0, 0, 0, l, 0.016, 0.21, '#2b1a55', 0.003);
  pupitre.bloc('plastique', 0, 0.0155, -0.002, l - 0.02, 0.002, 0.19, '#1c1138', 0.001);
  for (const [s, teinte] of [[-1, '#e8323c'], [1, '#2f8cff']]) {
    const x = s * 0.155;
    pupitre.rond('metal', x - 0.075, 0.017, 0.012, 'y', [[0.024, 0], [0.023, 0.004], [0.009, 0.007], [0.0052, 0.01], [0.0052, 0.058]], '#c9ced2', 22);
    pupitre.sphere('laque', x - 0.075, 0.086, 0.012, 0.0185, { teinte, segments: 20 });
    for (let i = 0; i < 6; i += 1) {
      const [bx, bz] = [x + (i % 3) * 0.038 + 0.002, 0.022 - Math.floor(i / 3) * 0.04 - Math.sin((i % 3) * 1.4) * 0.012];
      pupitre.rond('plastique', bx, 0.0175, bz, 'y', [[0.0165, 0], [0.0165, 0.004], [0.0145, 0.0056], [0.0125, 0.0056]], '#f2f3f4', 24);
      pupitre.rond('laque', bx, 0.0175, bz, 'y', [[0.0122, 0], [0.0122, 0.0095], [0.0095, 0.0112], [0, 0.0105]], ['#ffd23e', '#ff4d6d', '#35d07f'][i % 3], 22);
    }
  }
  for (const s of [-1, 1]) {
    pupitre.rond('plastique', s * 0.028, 0.0175, -0.066, 'y', [[0.0125, 0], [0.0125, 0.004], [0.0105, 0.006], [0, 0.006]], '#f2f3f4', 20);
    pupitre.grain('mat', s * 0.028, 0.0237, -0.066, 0.004, 0.0003, 0.009, '#23262b');
  }
  const p = groupe(finir(pupitre));
  p.position.set(0, 0.886, 0.288);
  p.rotation.x = 0.42;
  // Monnayeur : deux fentes rouges, serrure, trappe
  c.bloc('metalSombre', 0, 0.2, 0.281, 0.25, 0.32, 0.014, '#0e0f12', 0.004, { rx: -0.05 });
  for (const s of [-1, 1]) {
    c.bloc('metal', s * 0.055, 0.395, 0.284, 0.062, 0.086, 0.012, '#30343a', 0.003, { rx: -0.05 });
    c.bloc('lumineux', s * 0.055, 0.408, 0.2905, 0.032, 0.044, 0.004, '#ff2a2a', 0.001, { rx: -0.05, force: 1.5 });
    c.grain('mat', s * 0.055, 0.43, 0.2918, 0.0035, 0.028, 0.004, '#050506', { rx: -0.05 });
    c.bloc('metal', s * 0.055, 0.225, 0.2925, 0.06, 0.06, 0.01, '#30343a', 0.003, { rx: -0.05 });
    c.grain('mat', s * 0.055, 0.253, 0.298, 0.046, 0.044, 0.003, '#050506', { rx: -0.05 });
  }
  c.rond('metal', 0, 0.35, 0.2885, 'z', [[0.0095, 0], [0.0095, 0.004], [0.007, 0.006], [0, 0.006]], '#c9ced2', 18);
  // Écran dans son cadre, enseigne lumineuse et haut-parleurs
  const [ey, ez, ea] = [1.2, 0.1, Math.atan2(-0.125, 0.415)];
  c.bloc('plastique', 0, ey - 0.215, ez, l, 0.43, 0.02, '#0a0a0d', 0.003, { rx: ea });
  c.bloc('plastique', 0, 1.415, 0.16, l, 0.012, 0.19, '#15161c', 0.002, { rx: 0.52 });
  c.forme('imprimeNeon', imprimes().plan('enseigne', { l: l - 0.008, h: 0.176 }), 0, 1.602, 0.2655, { rx: -0.125, uvMonde: false, teinte: '#ffffff', force: 1.35 });
  c.bloc('verreClair', 0, 1.51, 0.262, l - 0.004, 0.186, 0.004, '#ffffff', 0.001, { rx: -0.125 });
  lueur(c, 0, 1.6, 0.3, 1.0, 0.55, '#ff7a4d', 0.22);
  for (const s of [-1, 1]) c.fin(() => { for (let i = 0; i < 5; i += 1) c.grain('mat', s * 0.17, 1.4215, 0.115 + i * 0.022, 0.12, 0.0006, 0.007, '#030304', { rx: 0.52 }); });
  const { toile, texture, plan } = ecran(0.46, 0.345, 128, 96, true);
  const dalle = new Group();
  plan.position.z = 0.0112;
  dalle.add(plan);
  dalle.position.set(0, ey, ez);
  dalle.rotation.x = ea;
  const jouer = demo(toile, texture);
  jouer(0.01, 0);
  let attente = 0;
  vivant(dalle, ({ dt, temps, pres }) => {
    attente += dt;
    if (attente < (pres < 3 ? 0.05 : 0.2)) return;
    jouer(Math.min(attente, 0.2), temps);
    attente = 0;
  });
  return groupe(finir(c), p, dalle);
}

function enceinte() {
  const c = atelier();
  const [l, h, p] = [0.27, 0.94, 0.3];
  c.bloc('bois', 0, 0.045, 0, l, h, p, '#6d4527', 0.006);
  c.forme('plastique', plaque(contour(arrondi(l - 0.016, h - 0.016, 0.012, 0, h / 2)), 0.014, { biseau: 0.004 }), 0, 0.045, p / 2 - 0.002, { teinte: '#121316', uvMonde: false });
  const z = p / 2 + 0.012;
  const hautParleur = (y, r, cone) => {
    c.rond('metal', 0, y, z, 'z', [[r * 1.16, -0.002], [r * 1.16, 0.003], [r * 1.1, 0.0055], [r * 1.02, 0.0045]], '#2c3036', 44);
    c.rond('mat', 0, y, z, 'z', [[r * 1.02, 0.003], [r * 0.99, 0.0085], [r * 0.93, 0.0095], [r * 0.87, 0.0055], [r * 0.85, 0.001]], '#17181b', 44);
    c.rond('grain', 0, y, z, 'z', [[r * 0.85, 0.001], [r * 0.5, -0.012], [r * 0.3, -0.021]], cone, 40);
    c.rond('laque', 0, y, z, 'z', [[r * 0.32, -0.021], [r * 0.29, -0.01], [r * 0.18, -0.003], [0, 0.0]], '#0c0d0f', 26);
    c.fin(() => { for (let i = 0; i < 6; i += 1) c.vis(Math.sin((i / 6) * TAU) * r * 1.09, y + Math.cos((i / 6) * TAU) * r * 1.09, z + 0.005, 'z', 0.0032, '#8d9499'); });
  };
  hautParleur(0.25, 0.088, '#e2a93b');
  hautParleur(0.475, 0.088, '#e2a93b');
  hautParleur(0.68, 0.058, '#e2a93b');
  // Tweeter à dôme, évent et anneau de lumière
  c.rond('metal', 0, 0.83, z, 'z', [[0.046, -0.002], [0.046, 0.003], [0.04, 0.005], [0.02, 0.001], [0.0165, 0.001]], '#2c3036', 34);
  c.rond('metal', 0, 0.83, z, 'z', [[0.0165, 0.001], [0.013, 0.007], [0.006, 0.0095], [0, 0.0098]], '#d9b45f', 24);
  c.rond('mat', 0, 0.115, z, 'z', [[0.038, 0.002], [0.034, 0.003], [0.027, -0.004], [0.024, -0.03], [0, -0.03]], '#060607', 30);
  c.rond('lumineux', 0, 0.83, z, 'z', [[0.0475, 0.002], [0.049, 0.0032], [0.0505, 0.002]], '#30d5ff', 40, { force: 1.4 });
  c.bloc('metal', 0, 0.918, z + 0.001, 0.05, 0.007, 0.0014, '#c9ced2', 0.0004);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.rond('metal', sx * (l / 2 - 0.03), 0, sz * (p / 2 - 0.035), 'y', [[0.004, 0], [0.0095, 0.012], [0.0095, 0.034], [0.018, 0.038], [0.018, 0.046]], '#c9a14b', 18);
  return finir(c);
}

function poisson(corps, bande) {
  const c = atelier();
  const s = new SphereGeometry(0.02, 18, 12);
  c.forme('laque', s, 0, 0, 0, { teinte: corps, sx: 0.42, sy: 0.72, sz: 1.35, uvMonde: false });
  for (const z of [0.0125, -0.004]) c.rond('laque', 0, 0, z, 'z', [[0.0205 * Math.sqrt(1 - (z / 0.027) ** 2), -0.0022], [0.0207 * Math.sqrt(1 - (z / 0.027) ** 2), 0], [0.0205 * Math.sqrt(1 - (z / 0.027) ** 2), 0.0022]], bande, 18, { sx: 0.435, sz: 0.74 });
  for (const d of [-1, 1]) {
    c.sphere('laque', d * 0.0062, 0.0038, 0.0185, 0.0026, { teinte: '#ffffff', segments: 10 });
    c.sphere('laque', d * 0.0078, 0.0038, 0.0192, 0.0016, { teinte: '#0a0a0b', segments: 8 });
    c.forme('feuille', plaque(contour([[0, 0], [0.014, 0.005], [0.016, -0.007], [0.004, -0.008]]), 0.0005, { biseau: 0 }), d * 0.0075, -0.003, 0.004, { ry: d > 0 ? 0.9 : Math.PI - 0.9, teinte: corps, uvMonde: false });
  }
  c.forme('feuille', plaque(contour([[-0.013, 0.012], [0.006, 0.023], [0.013, 0.012]]), 0.0006, { biseau: 0 }), 0, 0, 0, { ry: -DEMI, teinte: corps, uvMonde: false });
  const queue = atelier();
  queue.forme('feuille', plaque(contour([[0, 0.003], [0.018, 0.016], [0.014, 0], [0.018, -0.016], [0, -0.003]]), 0.0006, { biseau: 0 }), 0, 0, 0, { ry: DEMI, teinte: corps, uvMonde: false });
  const q = groupe(finir(queue));
  q.position.z = -0.025;
  const g = groupe(finir(c), q);
  g.userData.queue = q;
  return g;
}

function aquarium() {
  const c = atelier();
  const [l, p, y0, h] = [0.88, 0.38, 0.6, 0.48];
  // Meuble : deux portes, une niche
  c.bloc('peint', 0, 0.03, 0, 0.9, y0 - 0.055, 0.4, '#e9e6df', 0.004);
  c.bloc('bois', 0, y0 - 0.026, 0, 0.92, 0.026, 0.43, '#b9834d', 0.003);
  c.bloc('mat', 0, 0, -0.01, 0.84, 0.03, 0.34, '#1c1f23', 0.002);
  for (const s of [-1, 1]) {
    c.bloc('peint', s * 0.222, 0.05, 0.204, 0.434, y0 - 0.1, 0.018, '#f6f4ee', 0.004);
    c.bloc('metal', s * 0.045, 0.36, 0.222, 0.01, 0.13, 0.012, '#c9a14b', 0.003);
  }
  // Sable en pente, rochers, algues, amphore
  const r = hasard(23);
  c.bloc('mat', 0, y0 + 0.004, 0, l - 0.016, 0.034, p - 0.016, '#e3c68f', 0.006);
  c.boite('mat', 0.1, y0 + 0.01, -0.08, 0.6, 0.06, 0.2, { teinte: '#dcbd83', arrondi: 0.028, segments: 4, solide: false, rz: 0.04 });
  for (const [x, z, t, teinte] of [[-0.29, -0.06, 0.075, '#6d7178'], [-0.2, -0.1, 0.055, '#7c8188'], [-0.33, 0.05, 0.04, '#5e6269'], [0.3, -0.07, 0.06, '#6d7178'], [0.37, 0.03, 0.035, '#7c8188']]) c.forme('mat', new IcosahedronGeometry(t, 1), x, y0 + 0.04 + t * 0.4, z, { teinte, sx: 1.1, sy: 0.9, ry: r() * 6, rz: r(), uvMonde: false });
  c.rond('laque', 0.13, y0 + 0.066, 0.02, 'y', [[0, -0.05], [0.022, -0.046], [0.04, -0.01], [0.038, 0.014], [0.018, 0.04], [0.015, 0.05], [0.022, 0.058], [0.017, 0.058]], '#c8744a', 24, { rz: 1.15, ry: 0.5 });
  const algue = (x, z, n, haut, teinte) => {
    for (let i = 0; i < n; i += 1) {
      const a = r() * TAU;
      const t = haut * (0.6 + r() * 0.5);
      const [dx, dz] = [Math.sin(a) * 0.028, Math.cos(a) * 0.02];
      c.cable('feuille', [[x, y0 + 0.035, z], [x + dx * 0.6, y0 + 0.04 + t * 0.4, z + dz * 0.6], [x + dx * 0.3, y0 + 0.04 + t * 0.75, z + dz], [x + dx * 1.4, y0 + 0.04 + t, z + dz * 1.2]], 0.0032, teinte, { segments: 14, cotes: 4 });
    }
  };
  algue(-0.12, -0.08, 9, 0.34, '#3f9a55');
  algue(0.22, -0.1, 11, 0.28, '#57b04f');
  algue(0.4, -0.05, 7, 0.36, '#2f7f4f');
  algue(-0.39, -0.02, 6, 0.24, '#b0455f');
  // Eau, vitres et cornières
  c.bloc('verreClair', 0, y0 + 0.006, 0, l - 0.014, h - 0.05, p - 0.014, '#8fd6f7', 0.002);
  for (const s of [-1, 1]) {
    c.grain('verreClair', 0, y0 + h / 2, s * (p / 2), l, h, 0.006, '#e3f5fb');
    c.grain('verreClair', s * (l / 2), y0 + h / 2, 0, 0.006, h, p, '#e3f5fb');
    for (const t of [-1, 1]) c.bloc('plastique', s * (l / 2 - 0.002), y0, t * (p / 2 - 0.002), 0.012, h, 0.012, '#1c1f23', 0.002);
  }
  for (const y of [y0 - 0.002, y0 + h - 0.012]) for (const s of [-1, 1]) {
    c.bloc('plastique', 0, y, s * (p / 2), l + 0.01, 0.016, 0.014, '#1c1f23', 0.002);
    c.bloc('plastique', s * (l / 2), y, 0, 0.014, 0.016, p + 0.01, '#1c1f23', 0.002);
  }
  // Couvercle et rampe d'éclairage
  c.bloc('plastique', 0, y0 + h, 0, l + 0.026, 0.055, p + 0.026, '#1c1f23', 0.008);
  c.bloc('plastique', 0, y0 + h + 0.05, 0.03, 0.3, 0.012, 0.13, '#282c31', 0.004);
  c.bloc('lumineux', 0, y0 + h - 0.006, 0, l - 0.1, 0.006, 0.06, '#e9fbff', 0.002, { force: 4 });
  lueur(c, 0, y0 + 0.25, -p / 2 + 0.012, 1.3, 0.75, '#4fc3ff', 0.42);
  lueur(c, 0, y0 + 0.046, 0.0, 1.1, 0.5, '#bff0ff', 0.3, { rx: -DEMI });
  const bancs = [['#ff7a1f', '#ffffff', 0.3, 0.1, 0.18, 0.55], ['#2f6df0', '#ffd23e', 0.33, 0.12, 0.3, -0.4], ['#ffd23e', '#1c1f23', 0.26, 0.09, 0.24, 0.48], ['#ff7a1f', '#ffffff', 0.34, 0.11, 0.35, -0.5], ['#e8447a', '#ffffff', 0.22, 0.08, 0.12, 0.62]].map(([corps, bande, rx, rz, y, v], i) => {
    const f = poisson(corps, bande);
    f.scale.setScalar(1.35);
    return vivant(f, ({ temps }) => {
      const a = temps * v + i * 1.7;
      const [x, z] = [Math.cos(a) * rx, Math.sin(a * 1.0) * rz + 0.02];
      const monte = Math.sin(temps * 0.6 + i * 2) * 0.03;
      f.position.set(x, y0 + 0.06 + y * 0.85 + monte, z);
      f.rotation.y = Math.atan2(-Math.sin(a) * rx * v, Math.cos(a) * rz * v);
      f.userData.queue.rotation.y = Math.sin(temps * 9 + i) * 0.5;
    });
  });
  return groupe(finir(c), ...bancs);
}

function table() {
  const c = atelier();
  const [l, p, h] = [0.95, 0.52, 0.38];
  c.forme('bois', plaque(contour(arrondi(l, p, 0.07)), 0.03, { biseau: 0.004 }), 0, h - 0.03, 0, { rx: -DEMI, teinte: '#c08a52', uvMonde: false });
  // Veines du plateau et chant de bois debout
  c.fin(() => { for (let i = 0; i < 9; i += 1) c.grain('mat', (i % 2 ? 0.03 : -0.05), h + 0.00006, -0.2 + i * 0.05, l * (0.7 - (i % 3) * 0.09), 0.0002, 0.0016, '#a4713f'); });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [sx * (l / 2 - 0.11), sz * (p / 2 - 0.09)];
    const [bx, bz] = [x + sx * 0.055, z + sz * 0.045];
    c.bloc('metalSombre', x, h - 0.034, z, 0.09, 0.004, 0.09, '#17191c', 0.001);
    c.cable('metalSombre', [[x - 0.03, h - 0.034, z + 0.005], [bx - 0.0075, 0.02, bz], [bx, 0.006, bz], [bx + 0.0075, 0.02, bz], [x + 0.03, h - 0.034, z - 0.005]], 0.0058, '#17191c', { segments: 40, cotes: 9 });
  }
  return finir(c);
}

function guitare() {
  const c = atelier();
  // Corps à double échancrure, dessiné par ses bosses
  const demi = [[0.0, 0.205], [0.03, 0.2], [0.05, 0.235], [0.085, 0.262], [0.112, 0.24], [0.118, 0.19], [0.104, 0.135], [0.106, 0.09], [0.138, 0.03], [0.158, -0.05], [0.14, -0.13], [0.08, -0.178], [0.0, -0.184]];
  const gauche = [[-0.08, -0.176], [-0.142, -0.122], [-0.164, -0.036], [-0.144, 0.045], [-0.112, 0.1], [-0.112, 0.16], [-0.134, 0.222], [-0.118, 0.268], [-0.08, 0.262], [-0.048, 0.226], [-0.03, 0.2]];
  const lisser = (pts) => {
    const n = pts.length;
    const sortie = [];
    for (let i = 0; i < n; i += 1) {
      const [a, b, d, e] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
      for (let k = 0; k < 6; k += 1) {
        const t = k / 6;
        sortie.push([0, 1].map((q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t ** 3)));
      }
    }
    return sortie;
  };
  const corps = lisser([...demi, ...gauche]);
  const y = 0.37;
  c.forme('laque', plaque(contour(corps), 0.042, { biseau: 0.0085 }), 0, y, -0.021, { teinte: '#1f8f8a', uvMonde: false });
  c.forme('plastique', plaque(contour(lisser([[0.02, 0.17], [0.085, 0.2], [0.09, 0.13], [0.085, 0.06], [0.115, -0.02], [0.112, -0.085], [0.05, -0.04], [0.036, 0.04], [0.032, 0.11]])), 0.0026, { biseau: 0.0007 }), 0, y, 0.021, { teinte: '#f4f1e8', uvMonde: false });
  // Manche, touche, repères et frettes
  c.bloc('bois', 0, y + 0.13, 0.018, 0.049, 0.5, 0.022, '#d9a766', 0.006);
  c.bloc('bois', 0, y + 0.11, 0.0315, 0.05, 0.505, 0.006, '#3a2418', 0.0012);
  const diapason = 0.6;
  const sillet = y + 0.612;
  for (let i = 1; i <= 19; i += 1) c.grain('metal', 0, sillet - diapason * (1 - 2 ** (-i / 12)), 0.0349, 0.0496, 0.0018, 0.0014, '#e3e7ea');
  for (const i of [3, 5, 7, 9, 12, 15, 17]) {
    const v = sillet - diapason * (1 - (2 ** (-i / 12) + 2 ** (-(i - 1) / 12)) / 2);
    for (const x of i === 12 ? [-0.011, 0.011] : [0]) c.pastille('laque', x, v, 0.0345, 'z', 0.0032, 0.0002, '#f2ede0', 14);
  }
  c.bloc('plastique', 0, sillet, 0.0335, 0.048, 0.005, 0.006, '#f4f1e8', 0.001);
  // Tête et mécaniques
  const tete = lisser([[-0.026, 0], [-0.034, 0.045], [-0.04, 0.13], [-0.022, 0.168], [0.012, 0.176], [0.04, 0.15], [0.038, 0.08], [0.026, 0]]);
  c.forme('laque', plaque(contour(tete), 0.015, { biseau: 0.003 }), 0, sillet + 0.004, 0.012, { rx: 0.14, teinte: '#1f8f8a', uvMonde: false });
  for (let i = 0; i < 6; i += 1) {
    const v = sillet + 0.03 + i * 0.022;
    c.rond('metal', -0.012 + i * 0.0045, v, 0.026 - i * 0.003, 'z', [[0.0042, 0], [0.0042, 0.004], [0.0026, 0.006], [0.0026, 0.012], [0, 0.0125]], '#dfe3e6', 14);
    c.rond('metal', -0.038, v, 0.014 - i * 0.003, '-x', [[0.0024, 0], [0.0024, 0.012], [0.0068, 0.014], [0.0074, 0.02], [0.0055, 0.026], [0, 0.027]], '#dfe3e6', 14);
  }
  // Micros, chevalet, boutons, sélecteur
  for (const [v, a] of [[0.155, 0], [0.075, 0], [-0.005, -0.16]]) {
    c.bloc('plastique', 0, y + v - 0.0095, 0.026, 0.082, 0.019, 0.011, '#14151a', 0.004, { rz: a });
    for (let i = 0; i < 6; i += 1) c.rond('metal', (i - 2.5) * 0.0105 * Math.cos(a), y + v + (i - 2.5) * 0.0105 * Math.sin(a), 0.0315, 'z', [[0.0026, 0], [0.0026, 0.0009], [0, 0.0009]], '#c9ced2', 12);
  }
  c.bloc('metal', 0, y - 0.098, 0.0255, 0.084, 0.04, 0.009, '#dfe3e6', 0.002);
  for (let i = 0; i < 6; i += 1) c.bloc('metal', (i - 2.5) * 0.0105, y - 0.09, 0.032, 0.0084, 0.024, 0.006, '#f0f3f5', 0.0012);
  c.cable('metal', [[0.034, y - 0.084, 0.031], [0.05, y - 0.075, 0.046], [0.075, y - 0.01, 0.052], [0.084, y + 0.04, 0.05]], 0.0022, '#dfe3e6', { segments: 18, cotes: 8 });
  c.rond('plastique', 0.084, y + 0.04, 0.05, 'y', [[0.0035, 0], [0.0042, 0.012], [0, 0.015]], '#f4f1e8', 12);
  for (const [x, v] of [[0.092, -0.045], [0.104, -0.078]]) c.rond('plastique', x, y + v, 0.0235, 'z', [[0.0105, 0], [0.0095, 0.009], [0.0078, 0.0105], [0, 0.0105]], '#f4f1e8', 20);
  c.fin(() => {
    for (let i = 0; i < 6; i += 1) {
      const x = (i - 2.5) * 0.0105;
      c.cable('metal', [[x, y - 0.075, 0.0385], [x * 0.72, sillet, 0.0372], [-0.012 + i * 0.0045, sillet + 0.03 + i * 0.022, 0.033 - i * 0.003]], 0.00062 - i * 0.00004, i < 3 ? '#c9a14b' : '#e8ecef', { segments: 3, cotes: 4 });
    }
  });
  const instrument = groupe(finir(c));
  instrument.rotation.x = -0.19;
  instrument.position.set(0, -0.05, 0.055);
  // Pied tubulaire en A, berceau et repose-manche en mousse
  const s = atelier();
  const noir = '#1c1f23';
  for (const k of [-1, 1]) {
    s.cable('metalSombre', [[k * 0.19, 0.01, 0.14], [k * 0.13, 0.13, 0.075], [k * 0.02, 0.42, -0.06]], 0.0085, noir, { segments: 16, cotes: 10 });
    s.cable('mat', [[k * 0.07, 0.165, 0.055], [k * 0.082, 0.15, 0.1], [k * 0.088, 0.162, 0.135], [k * 0.088, 0.19, 0.142]], 0.0115, '#0f1012', { segments: 14, cotes: 10 });
    s.rond('mat', k * 0.19, 0, 0.14, 'y', [[0.0125, 0], [0.0125, 0.016], [0.01, 0.02]], '#0f1012', 14);
  }
  s.cable('metalSombre', [[0, 0.42, -0.06], [0, 0.18, -0.13], [0, 0.012, -0.17]], 0.0085, noir, { segments: 8, cotes: 10 });
  s.cable('metalSombre', [[-0.128, 0.135, 0.073], [0.128, 0.135, 0.073]], 0.007, noir, { segments: 2, cotes: 10 });
  s.cable('metalSombre', [[0, 0.4, -0.055], [0, 0.62, -0.095]], 0.0075, noir, { segments: 2, cotes: 10 });
  s.cable('mat', [[-0.05, 0.63, -0.05], [-0.04, 0.622, -0.085], [0, 0.62, -0.096], [0.04, 0.622, -0.085], [0.05, 0.63, -0.05]], 0.0105, '#0f1012', { segments: 18, cotes: 10 });
  s.rond('mat', 0, 0, -0.17, 'y', [[0.0125, 0], [0.0125, 0.016], [0.01, 0.02]], '#0f1012', 14);
  return groupe(instrument, finir(s));
}

export const AU_SOL = { fauteuil, monstera, tapis, pouf, lampadaire, arcade, enceinte, aquarium, table, guitare };

