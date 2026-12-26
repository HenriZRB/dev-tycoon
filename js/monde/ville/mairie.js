import { BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Path, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3 } from '../../lib/three.js';
import { membre, surface } from '../surfaces.js';
import { fenetreFacade, LUEURS } from './batiments.js';
import { imprimesPlace } from './imprimes-place.js';

/**
 * L'hôtel de ville, au fond de la place, dans l'axe de la rue : perron, arcades, balcon aux drapeaux,
 * toit d'ardoise et campanile dont l'horloge donne la vraie heure du jeu.
 * Repère local : la façade est en z = 0 et regarde +z, x va de gauche à droite.
 */

const PIERRE = '#eadfcb';
const CLAIRE = '#f4ecdc';
const ARDOISE = '#56606c';
const fin = { solide: false };

/** Hauteur du milieu de l'horloge, et son avancée : ses aiguilles bougent (voir place3d.js). */
export const HORLOGE = { y: 13.15, z: -1.62, rayon: 0.92 };

/** Tronc de pyramide : le toit. */
export function comble(l0, p0, l1, p1, h) {
  const [a, b, c, d] = [l0 / 2, p0 / 2, l1 / 2, p1 / 2];
  const faces = [
    [[-a, 0, b], [a, 0, b], [c, h, d], [-c, h, d]],
    [[a, 0, b], [a, 0, -b], [c, h, -d], [c, h, d]],
    [[a, 0, -b], [-a, 0, -b], [-c, h, -d], [c, h, -d]],
    [[-a, 0, -b], [-a, 0, b], [-c, h, d], [-c, h, -d]],
    [[-c, h, d], [c, h, d], [c, h, -d], [-c, h, -d]],
  ];
  const [positions, normales, uv, indices] = [[], [], [], []];
  for (const f of faces) {
    const [p, q, r] = f;
    const u = q.map((v, i) => v - p[i]);
    const w = r.map((v, i) => v - p[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const long = Math.hypot(...n);
    const base = positions.length / 3;
    for (const v of f) {
      positions.push(...v);
      normales.push(...n.map((k) => k / long));
      uv.push(0, 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

/** Contour d'une baie en plein cintre : posée en y = 0, large de l, haute de h en tout. */
function cintre(l, h, Forme = Shape) {
  const r = l / 2;
  const f = new Forme();
  f.moveTo(-r, 0);
  f.lineTo(r, 0);
  f.lineTo(r, h - r);
  f.absarc(0, h - r, r, 0, Math.PI, false);
  f.lineTo(-r, 0);
  return f;
}

/** Fenêtre ou porte en plein cintre : encadrement de pierre, clef, vitrage à petits bois. */
function baie(c, x, y, z, l, h, { porte = false, lueur = LUEURS[0] } = {}) {
  const b = 0.2;
  const cadre = cintre(l + b * 2, h + b);
  cadre.holes.push(cintre(l, h, Path));
  c.forme('enduit', new ExtrudeGeometry(cadre, { depth: 0.12, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 9 }), x, y, z, { teinte: CLAIRE });
  c.boite('enduit', x, y + h - 0.06, z, 0.26, 0.42, 0.2, { teinte: CLAIRE, ...fin });
  c.forme('fenetres', new ExtrudeGeometry(cintre(l, h), { depth: 0.02, bevelEnabled: false, curveSegments: 9 }), x, y, z + 0.015, { teinte: porte ? '#0a0b0d' : lueur, uvMonde: false });
  const r = l / 2;
  const bois = { teinte: porte ? '#2f5a54' : '#efe9de', ...fin };
  if (porte) {
    for (const s of [-1, 1]) {
      c.boite('peint', x + (s * r) / 2, y, z + 0.05, r - 0.03, h - r - 0.05, 0.05, { ...bois, arrondi: 0.01 });
      for (const [dy, dh] of [[0.18, 0.7], [1.02, h - r - 1.3]]) c.boite('peint', x + (s * r) / 2, y + dy, z + 0.082, r - 0.36, dh, 0.022, { teinte: '#3a6b64', arrondi: 0.008, ...fin });
      c.boite('metal', x + s * 0.09, y + 1.02, z + 0.09, 0.03, 0.26, 0.035, { teinte: '#d8b56a', ...fin });
    }
    c.boite('peint', x, y + h - r - 0.06, z + 0.06, l, 0.09, 0.07, bois);
  } else {
    c.boite('peint', x, y, z + 0.045, 0.05, h, 0.03, bois);
    for (let k = 1; k * 0.62 < h - r + 0.1; k += 1) c.boite('peint', x, y + k * 0.62, z + 0.045, l, 0.04, 0.03, bois);
    c.boite('enduit', x, y - 0.12, z + 0.06, l + 0.5, 0.12, 0.26, { teinte: CLAIRE, ...fin });
  }
  // Rayons de l'imposte
  for (const a of [0.52, 1.05, 2.09, 2.62]) c.boite('peint', x + Math.cos(a) * r * 0.5, y + h - r + Math.sin(a) * r * 0.5 - 0.015, z + 0.045, r, 0.03, 0.03, { ...bois, rz: a });
}

/** Garde-corps à balustres entre deux x. */
function balustrade(c, x0, x1, y, z, h = 0.86) {
  const l = x1 - x0;
  c.boite('enduit', (x0 + x1) / 2, y, z, l, 0.1, 0.24, { teinte: CLAIRE, ...fin });
  c.boite('enduit', (x0 + x1) / 2, y + h - 0.1, z, l, 0.1, 0.26, { teinte: CLAIRE, ...fin });
  const n = Math.max(1, Math.round(l / 0.23));
  for (let i = 0; i < n; i += 1) c.tour('enduit', x0 + ((i + 0.5) * l) / n, y + 0.1, z, [[0.05, 0], [0.05, 0.04], [0.035, 0.08], [0.066, 0.24], [0.036, 0.46], [0.034, 0.56], [0.05, 0.62], [0.05, h - 0.2]], { teinte: CLAIRE, segments: 8 });
  for (const x of [x0, x1]) c.boite('enduit', x, y, z, 0.3, h + 0.04, 0.3, { teinte: CLAIRE, ...fin });
}

/** Drapeau au bout de sa hampe, penché de côté. bandes : couleurs depuis la hampe. */
function drapeau(c, x, y, z, cote, bandes) {
  const d = new Vector3(cote * 0.34, 0.8, 0.62).normalize();
  const hampe = 2.1;
  const bout = [x + d.x * hampe, y + d.y * hampe, z + d.z * hampe];
  c.forme('peint', membre([x, y, z], bout, [0.026, 0.02], { cotes: 8, rangs: 1 }), 0, 0, 0, { teinte: '#f3efe4' });
  c.forme('metal', new SphereGeometry(0.05, 10, 7), ...bout, { teinte: '#d8b56a' });
  const [large, haut] = [1.35, 0.9];
  bandes.forEach((teinte, i) => {
    const g = surface((u, v, q) => {
      const long = ((i + u) / bandes.length) * large;
      const t = hampe * 0.95 - v * haut;
      // L'étoffe part de la hampe, tombe un peu et ondule.
      return q.set(x + d.x * t + cote * long * 0.86, y + d.y * t - long * 0.34 - long * long * 0.09, z + d.z * t + Math.sin(long * 5.2 + v * 1.4) * 0.075 * Math.min(1, long * 2) + long * 0.2);
    }, 6, 5, { ferme: false, envers: cote > 0 });
    c.forme('voilage', g, 0, 0, 0, { teinte, uvMonde: false });
  });
}

export function construireMairie(c) {
  const e = imprimesPlace();
  const [l, p] = [14.4, 11];
  const z0 = -p / 2;
  c.boite('enduit', 0, 0, z0, l, 9.5, p, { teinte: PIERRE });
  // Soubassement à refends
  c.boite('beton', 0, 0, z0, l + 0.16, 0.62, p + 0.16, { teinte: '#cfc6b6' });
  for (let i = 1; i < 7; i += 1) c.boite('mat', 0, 0.62 + i * 0.52, 0.004, l, 0.028, 0.012, { teinte: '#b9ae99', ...fin });
  // Bandeau, corniche, frise
  c.boite('enduit', 0, 4.28, z0, l + 0.24, 0.26, p + 0.24, { teinte: CLAIRE, ...fin });
  c.boite('enduit', 0, 8.72, z0, l + 0.1, 0.62, p + 0.1, { teinte: CLAIRE, ...fin });
  c.boite('enduit', 0, 9.34, z0, l + 0.5, 0.18, p + 0.5, { teinte: CLAIRE, ...fin });
  c.boite('enduit', 0, 9.52, z0, l + 0.8, 0.2, p + 0.8, { teinte: CLAIRE, ...fin });
  for (let i = 0; i < 30; i += 1) c.boite('enduit', -l / 2 + 0.24 + (i * (l - 0.48)) / 29, 9.2, 0.13, 0.14, 0.15, 0.2, { teinte: CLAIRE, ...fin });
  c.forme('imprimePlace', e.plan('devise', { h: 0.36 }), 0, 9.03, 0.058, { uvMonde: false });
  // Pilastres et chaînes d'angle
  for (const x of [-l / 2 + 0.3, -4.35, -1.62, 1.62, 4.35, l / 2 - 0.3]) {
    c.boite('enduit', x, 4.54, 0.05, 0.46, 4.18, 0.16, { teinte: CLAIRE, ...fin });
    c.boite('enduit', x, 8.42, 0.08, 0.6, 0.3, 0.24, { teinte: CLAIRE, ...fin });
    c.boite('enduit', x, 4.54, 0.08, 0.58, 0.24, 0.22, { teinte: CLAIRE, ...fin });
  }
  // Perron
  for (let i = 0; i < 4; i += 1) c.boite('beton', 0, 0, 1.28 - i * 0.32 - 0.5, 5.4 - i * 0.5, 0.15 * (i + 1), 2.2 - i * 0.02, { teinte: '#d9d1c2' });
  // Rez-de-chaussée : la grande porte et quatre arcades
  baie(c, 0, 0.6, 0.02, 1.9, 3.15, { porte: true });
  for (const [i, x] of [-5.75, -2.98, 2.98, 5.75].entries()) baie(c, x, 1.05, 0.02, 1.36, 2.55, { lueur: i % 2 ? '#2a2118' : LUEURS[1] });
  c.boite('enduit', 0, 3.96, 0.09, 4.4, 0.3, 0.12, { teinte: CLAIRE, ...fin });
  c.forme('imprimePlace', e.plan('hotel-de-ville', { h: 0.24 }), 0, 4.11, 0.153, { uvMonde: false });
  // Lanternes de la porte
  for (const s of [-1, 1]) {
    c.boite('metalSombre', s * 1.62, 2.55, 0.2, 0.05, 0.05, 0.36, { teinte: '#23272b', ...fin });
    c.boite('enseigne', s * 1.62, 2.16, 0.36, 0.15, 0.27, 0.15, { teinte: '#ffd9a0', ...fin });
    c.boite('metalSombre', s * 1.62, 2.43, 0.36, 0.2, 0.05, 0.2, { teinte: '#23272b', ...fin });
    c.boite('metalSombre', s * 1.62, 2.11, 0.36, 0.18, 0.05, 0.18, { teinte: '#23272b', ...fin });
  }
  // Étage noble : hautes fenêtres à fronton
  for (const [i, x] of [-5.75, -2.98, 0, 2.98, 5.75].entries()) {
    fenetreFacade(c, x, 5.05, 0, 1.3, 2.55, 1, [LUEURS[0], LUEURS[3], LUEURS[1], '#05060a', LUEURS[2]][i]);
    c.boite('enduit', x, 7.72, 0.12, 1.86, 0.12, 0.3, { teinte: CLAIRE, ...fin });
    const fronton = new Shape([new Vector2(-0.93, 0), new Vector2(0.93, 0), new Vector2(0, 0.42)]);
    c.forme('enduit', new ExtrudeGeometry(fronton, { depth: 0.2, bevelEnabled: false }), x, 7.84, 0.02, { teinte: CLAIRE });
  }
  // Balcon
  c.boite('beton', 0, 4.54, 0.62, 5.2, 0.16, 1.2, { teinte: CLAIRE, ...fin });
  for (const x of [-2.1, 2.1]) c.boite('enduit', x, 4.06, 0.42, 0.26, 0.5, 0.75, { teinte: CLAIRE, ...fin });
  balustrade(c, -2.5, 2.5, 4.7, 1.12);
  for (const s of [-1, 1]) c.boite('enduit', s * 2.5, 4.7, 0.6, 0.2, 0.8, 0.9, { teinte: CLAIRE, ...fin });
  drapeau(c, -0.55, 5.35, 1.14, -1, ['#24408e', '#f4f1ea', '#c8322c']);
  drapeau(c, 0.55, 5.35, 1.14, 1, ['#24408e']);
  // Toit d'ardoise, faîtage et lucarnes
  c.forme('peint', comble(l + 0.3, p + 0.3, l - 4.6, p - 5.2, 3.3), 0, 9.72, z0, { teinte: ARDOISE });
  c.boite('metalSombre', 0, 13.0, z0, l - 4.5, 0.12, p - 5.1, { teinte: '#3c444d', ...fin });
  for (const x of [-4.75, 4.75]) {
    c.boite('enduit', x, 9.72, -0.72, 1.5, 1.55, 1.1, { teinte: CLAIRE, ...fin });
    c.forme('fenetres', new CylinderGeometry(0.42, 0.42, 0.04, 22).rotateX(Math.PI / 2), x, 10.62, -0.16, { teinte: LUEURS[0], uvMonde: false });
    c.forme('enduit', new TorusGeometry(0.46, 0.075, 7, 24), x, 10.62, -0.15, { teinte: CLAIRE });
    c.forme('peint', new CylinderGeometry(0.86, 0.86, 1.2, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), x, 11.2, -0.72, { teinte: ARDOISE, sy: 0.5 });
  }
  for (const s of [-1, 1]) c.boite('briques', s * 5.4, 10.4, z0 - 1.4, 0.9, 3.4, 1.5, { teinte: '#c98f78', ...fin });
  // Pour qui arrive par les airs : les pentes du toit, en deux marches
  c.mur(0, 9.5, z0, l - 1.6, 1.9, p - 2);
  c.mur(0, 11.4, z0, l - 4.5, 1.7, p - 5.1);
  // Campanile : l'horloge, le beffroi ouvert et le dôme
  const zc = -3.1;
  c.mur(0, 9.6, zc, 3.2, 9.6, 3.1);
  c.boite('enduit', 0, 9.6, zc, 3.0, 4.9, 2.9, { teinte: PIERRE, ...fin });
  c.boite('enduit', 0, 14.5, zc, 3.36, 0.22, 3.26, { teinte: CLAIRE, ...fin });
  for (const s of [-1, 1]) c.boite('enduit', s * 1.36, 9.72, zc + 1.42, 0.3, 4.78, 0.14, { teinte: CLAIRE, ...fin });
  c.forme('enduit', new TorusGeometry(1.0, 0.1, 9, 40), 0, HORLOGE.y, HORLOGE.z, { teinte: CLAIRE });
  c.forme('enseignePlace', e.disque('horloge', 0.95, 44), 0, HORLOGE.y, HORLOGE.z + 0.012, { uvMonde: false, teinte: '#f4ead2' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    c.boite('enduit', sx * 1.18, 14.72, zc + sz * 1.13, 0.5, 2.3, 0.5, { teinte: PIERRE, ...fin });
    c.boite('enduit', sx * 1.18, 16.82, zc + sz * 1.13, 0.6, 0.16, 0.6, { teinte: CLAIRE, ...fin });
  }
  c.boite('enduit', 0, 14.72, zc, 2.2, 0.24, 2.1, { teinte: '#cfc6b6', ...fin });
  c.forme('metal', new LatheGeometry([[0.02, 0.98], [0.2, 0.96], [0.29, 0.8], [0.33, 0.5], [0.42, 0.2], [0.58, 0.02], [0.6, 0], [0.52, 0.02]].map(([r, y]) => new Vector2(r, y)), 22), 0, 15.5, zc, { teinte: '#b98a4a' });
  c.boite('bois', 0, 16.48, zc, 2.3, 0.18, 0.18, { teinte: '#5b3d25', ...fin });
  c.boite('enduit', 0, 16.98, zc, 3.2, 0.34, 3.1, { teinte: CLAIRE, ...fin });
  c.forme('peint', new LatheGeometry([[1.72, 0], [1.66, 0.12], [1.5, 0.7], [1.16, 1.25], [0.66, 1.66], [0.42, 1.8], [0.36, 2.3], [0.44, 2.36], [0.02, 2.95]].map(([r, y]) => new Vector2(r, y)), 8), 0, 17.32, zc, { teinte: ARDOISE, ry: Math.PI / 8 });
  c.cylindre('metal', 0, 20.2, zc, 0.03, 1.5, { teinte: '#d8b56a', ...fin, segments: 8 });
  c.forme('metal', new SphereGeometry(0.11, 12, 8), 0, 20.5, zc, { teinte: '#d8b56a' });
  c.boite('metal', 0.18, 21.3, zc, 0.6, 0.2, 0.02, { teinte: '#d8b56a', ...fin });
  // Côtés et arrière : simples fenêtres, vues de biais
  for (const s of [-1, 1]) c.dansRepere({ x: s * (l / 2), z: z0, ry: (s * Math.PI) / 2 }, () => {
    for (const x of [-3.2, 0, 3.2]) fenetreFacade(c, x, 5.05, 0, 1.2, 2.3, 1, '#05060a');
  });
}
