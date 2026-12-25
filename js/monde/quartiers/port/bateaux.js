import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, TorusGeometry } from '../../../lib/three.js';
import { cheminU, cheminV, extincteur, marquages, sortie } from '../outils.js';
import { RAILS } from '../plan.js';
import { devanture, facade } from './facades.js';
import { coller } from './imprimes.js';

/** Le hangar à bateaux : planches peintes, grande charpente de bois, et un voilier en chantier sur son ber. */

const MARINE = '#264a63';
const PIN = '#d9ae78';
const FAITE = 3.4;

/** Les deux pignons, percés, et la pente du toit. k : retrait vers l'intérieur. */
function formes({ l, h: H, porte }) {
  const pignon = (e, k, trou) => facade([[-l / 2 + k, H], [0, H + FAITE - k * 0.5], [l / 2 - k, H]], trou ? porte : null, [], e);
  const pente = Math.atan2(FAITE, l / 2);
  return { pignon, pente, versant: l / 2 / Math.cos(pente) };
}

/** Dehors : bardage de bois bleu, encadrements blancs, toit débordant. */
export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const { pignon, pente, versant } = formes(h);
  const planches = { teinte: '#7fa3b5', uvEchelle: 0.7 };
  r.forme('bois', pignon(0.2, 0, true), 0, 0, 0.1, planches);
  r.forme('bois', pignon(0.2, 0, false), 0, 0, p - 0.1, planches);
  for (const s of [-1, 1]) {
    r.boite('bois', s * (l / 2 - 0.1), 0, p / 2, 0.2, H, p, planches);
    r.boite('bardage', (s * l) / 4 + s * 0.22, H + FAITE / 2 - 0.02, p / 2 - 0.2, versant + 0.9, 0.12, p + 1.6, { teinte: '#3d4a52', rz: -s * pente, solide: false });
    for (const v of [-0.98, p + 0.58]) r.boite('peint', (s * l) / 4 + s * 0.22, H + FAITE / 2 - 0.16, v, versant + 0.9, 0.3, 0.06, { teinte: '#f4f2ea', rz: -s * pente, solide: false });
    r.boite('peint', s * (l / 2 - 0.05), 0, -0.02, 0.26, H, 0.08, { teinte: '#f4f2ea', solide: false });
    r.mur((s * (h.porte.l + l)) / 4, 0, 0.1, (l - h.porte.l) / 2, H, 0.2);
  }
  r.mur(0, 0, p - 0.1, l, H, 0.2);
  // Couvre-joints verticaux
  for (let u = -l / 2 + 0.7; u < l / 2; u += 0.7) if (Math.abs(u) > h.porte.l / 2 + 0.35) r.boite('bois', u, 0.2, -0.02, 0.07, H + FAITE * (1 - Math.abs(u) / (l / 2)) - 0.45, 0.05, { teinte: '#6a8ea1', solide: false });
  // Hublots et grande fenêtre ronde sous le faîte
  for (const [u, y, k] of [[-6.4, 2.3, 0.62], [6.4, 2.3, 0.62], [0, H + 1.75, 0.95]]) {
    r.forme('fenetres', new CylinderGeometry(k, k, 0.05, 24), u, y, -0.01, { rx: Math.PI / 2, teinte: '#ffca80' });
    r.forme('peint', new TorusGeometry(k + 0.06, 0.11, 6, 26), u, y, -0.03, { teinte: '#f4f2ea' });
    for (const a of [0, Math.PI / 2]) r.boite('peint', u, y - 0.03, -0.05, k * 2, 0.06, 0.05, { teinte: '#f4f2ea', rz: a, solide: false });
  }
  // La cale : deux rails de bois jusqu'à l'eau
  for (const s of [-1, 1]) for (const [v0, v1] of [[-(RAILS[0] - 8 - 0.4), 0.2], [-(RAILS[1] - 8 - 0.4), -(RAILS[0] - 8 + 0.4)], [-21.4, -(RAILS[1] - 8 + 0.4)]]) r.boite('bois', s * 1.35, -0.01, (v0 + v1) / 2, 0.24, 0.03, v1 - v0, { teinte: '#8a6a48', solide: false });
  // Le petit voilier découpé dans la tôle, sur le faîte
  r.boite('metalSombre', 0, H + FAITE + 0.1, 0.2, 0.05, 1.5, 0.05, { teinte: '#2b2f34', solide: false });
  r.boite('metalSombre', 0, H + FAITE + 0.55, 0.2, 1.5, 0.05, 0.04, { teinte: '#2b2f34', solide: false });
  r.forme('metalSombre', triangle(0.95, 0.85), 0.05, H + FAITE + 0.66, 0.2, { teinte: '#e8e2d2' });
  devanture(r, h, lampes, { cadre: MARINE, service: { u: -4.5, teinte: MARINE }, appliques: [[-3.5, 4.15], [3.5, 4.15]], nom: { cle: 'bateaux', l: 5.4, y: 6.44, teinte: '#f4f2ea' }, numero: [4, 4.3, 2.4, 1.25, '#f4f2ea'], saillie: 0.06 });
}

export function dedans(r, h) {
  const { l, p, h: H } = h;
  const { pignon, pente, versant } = formes(h);
  r.boite('beton', 0, -0.2, p / 2, l - 0.3, 0.2, p - 0.1, { teinte: '#c4baa8' });
  // Sous le voilier, un caillebotis de planches
  r.boite('bois', -4.6, 0, 12.6, 5.0, 0.03, 15, { teinte: '#a8845a', solide: false });
  const lambris = { teinte: '#e2bd8c', solide: false, uvEchelle: 0.8 };
  for (const s of [-1, 1]) {
    r.boite('bois', s * (l / 2 - 0.23), 0, p / 2, 0.05, H, p - 0.4, lambris);
    r.boite('bois', (s * l) / 4 - s * 0.1, H + FAITE / 2 - 0.2, p / 2, versant - 0.3, 0.05, p - 0.4, { teinte: '#ecd0a4', rz: -s * pente, solide: false });
    // Une bande de verre dans chaque pan
    for (const v of [4.4, 12.4, 20.4]) {
      r.boite('lumineux', (s * l) / 4 - s * 0.1, H + FAITE / 2 - 0.235, v, versant * 0.44, 0.012, 1.1, { teinte: '#dfeefa', force: 0.75, rz: -s * pente, solide: false });
      r.jour((s * l) / 4, H + FAITE / 2 - 0.3, v, versant * 0.44, 1.1, [-s * 0.33, -0.94, 0]);
    }
  }
  r.forme('bois', pignon(0.05, 0.22, true), 0, 0, 0.23, lambris);
  r.forme('bois', pignon(0.05, 0.22, false), 0, 0, p - 0.23, lambris);
  charpente(r, h, pente, versant);
  for (const u of [-4.6, 5.2]) for (const v of [3.6, 9.6, 15.6, 21.6]) {
    r.cylindre('metalSombre', u, 4.7, v, 0.01, 2.4, { teinte: '#1d2024', solide: false, segments: 5 });
    r.forme('laque', new CylinderGeometry(0.06, 0.34, 0.24, 20, 1, true), u, 4.6, v, { teinte: MARINE });
    r.boite('lumineux', u, 4.5, v, 0.24, 0.08, 0.24, { teinte: '#ffdca6', force: 5, solide: false });
    r.eclairer(u, 4.45, v, 0.65, 0.65, { teinte: '#ffd69a', force: 5 });
  }
  r.jour(0, 2.2, 0.3, h.porte.l, h.porte.h, [0, 0, 1]);
  marquages(r, h, '#f4f2ea');
  cheminV(r, 8.65, 3.6, p - 0.6, 2.92, '#a9b2b7');
  cheminV(r, 1.65, 3.6, p - 0.6, 2.92, '#a9b2b7');
  cheminU(r, 1.4, 8.8, p - 0.7, 2.92, '#a9b2b7');
  voilier(r, -4.6, 12.6);
  atelierBois(r, p);
  extincteur(r, l / 2 - 0.42, 3.0, 1);
  sortie(r, 0, h.porte.h + 0.62, 0.32);
  return r.lumiere({ niveau: 1.15, jour: 1.6, clarte: 0.55, surface: 1500 });
}

/** Fermes de lamellé : arbalétriers, entrait, poinçon, jambes de force. */
function charpente(r, { l, p, h: H }, pente, versant) {
  const bois = { teinte: PIN, solide: false };
  for (let v = 1.6; v < p; v += 3.62) {
    for (const s of [-1, 1]) {
      r.boite('bois', s * (l / 2 - 0.42), 0, v, 0.34, H, 0.26, bois);
      r.boite('bois', (s * l) / 4 - s * 0.12, H + FAITE / 2 - 0.62, v, versant - 0.5, 0.36, 0.2, { ...bois, rz: -s * pente });
      r.boite('bois', s * (l / 2 - 1.35), H - 0.98, v, 0.2, 2.5, 0.18, { ...bois, rz: -s * 0.86 });
      r.boite('bois', s * 2.35, H + 0.62, v, 0.16, 2.9, 0.16, { ...bois, rz: s * 0.95 });
      r.boite('metalSombre', s * (l / 2 - 0.42), H - 0.42, v, 0.38, 0.3, 0.3, { teinte: '#2b2f34', solide: false });
    }
    r.boite('bois', 0, H - 0.18, v, l - 0.9, 0.3, 0.2, bois);
    r.boite('bois', 0, H, v, 0.24, FAITE - 0.5, 0.22, bois);
    r.boite('metalSombre', 0, H - 0.22, v, 0.5, 0.38, 0.24, { teinte: '#2b2f34', solide: false });
  }
  for (const s of [-1, 1]) for (const k of [0.25, 0.62]) {
    const u = (l / 2) * (1 - k);
    r.boite('bois', s * u, H + FAITE * k - 0.36, p / 2, 0.16, 0.2, p - 0.5, { teinte: '#c89a62', solide: false });
  }
}

/** Voile triangulaire, dans le plan de la façade. */
function triangle(l, h) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([0, 0, 0.02, l * 0.7, 0, 0.02, 0, h, 0.02, 0, 0, -0.02, 0, h, -0.02, l * 0.7, 0, -0.02], 3));
  g.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(12), 2));
  g.setIndex([0, 1, 2, 3, 4, 5]);
  return g;
}

/** Le voilier : une coque de dix mètres à moitié repeinte, son lest, son pont, posé sur des étais. */
function voilier(r, u, v) {
  const long = 10.4;
  const y0 = 1.15;
  const [nu, nv] = [26, 9];
  const [x, , z] = r.monde(u, 0, v);
  /** t : de l'étrave (0, vers l'entrée) au tableau arrière (1). k : du bas (0) au livet (1). */
  const point = (t, k) => {
    const large = 1.62 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.015)) ** 0.8 * (0.35 + 0.65 * Math.min(1, t * 2.2));
    const bas = y0 + 0.72 * (1 - Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8))) * 1.5;
    const haut = y0 + 1.75 + 0.42 * (1 - t) ** 2;
    return [large * Math.sin((Math.PI / 2) * k) ** 0.72, bas + (haut - bas) * (1 - Math.cos((Math.PI / 2) * k)) ** 0.9, long * (0.5 - t) + (1 - k) * -0.9 * (1 - t) ** 3];
  };
  const bande = (k0, k1, t0, t1, teinte, s, matiere = 'laque') => {
    const [positions, indices] = [[], []];
    const n = Math.max(2, Math.round((k1 - k0) * nv));
    const m = Math.max(2, Math.round((t1 - t0) * nu));
    for (let i = 0; i <= m; i += 1) for (let j = 0; j <= n; j += 1) {
      const [px, py, pz] = point(t0 + ((t1 - t0) * i) / m, k0 + ((k1 - k0) * j) / n);
      positions.push(s * px, py, pz);
    }
    for (let i = 0; i < m; i += 1) for (let j = 0; j < n; j += 1) {
      const a = i * (n + 1) + j;
      const b = a + n + 1;
      if (s > 0) indices.push(a, b, a + 1, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    r.c.forme(matiere, g, x, 0, z, { teinte, uvMonde: false });
  };
  for (const s of [-1, 1]) {
    bande(0, 0.5, 0, 1, '#7a2f28', s);
    bande(0.5, 0.56, 0, 1, '#f4f2ea', s);
    // L'arrière est déjà peint en bleu, l'avant attend encore son tour.
    bande(0.56, 1, 0, 0.42, '#c9c4b8', s, 'mat');
    bande(0.56, 1, 0.42, 1, '#2a6f97', s);
  }
  // Le pont, le rouf, le lest et le safran
  for (let i = 0; i < 13; i += 1) {
    const t = 0.04 + i * 0.076;
    const [px, py, pz] = point(t, 1);
    r.c.boite('bois', x, py - 0.07, z + pz, px * 2 - 0.05, 0.05, long * 0.078, { teinte: i % 2 ? '#d9b283' : '#d2a876', solide: false });
  }
  r.c.boite('peint', x, y0 + 1.78, z - 0.5, 1.7, 0.5, 3.4, { teinte: '#f4f2ea', solide: false, arrondi: 0.12 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) r.c.boite('mat', x + s * 0.856, y0 + 1.95, z + 0.5 - i * 1.0, 0.01, 0.18, 0.6, { teinte: '#16202a', solide: false });
  r.c.boite('metalSombre', x, 0.38, z - 0.3, 0.2, 0.95, 2.6, { teinte: '#4a5157', solide: false, arrondi: 0.08 });
  r.c.boite('peint', x, 0.75, z - long / 2 + 0.55, 0.07, 1.3, 0.6, { teinte: '#7a2f28', solide: false });
  r.cylindre('metal', u, y0 + 2.2, v + 0.6, 0.07, 1.3, { teinte: '#d5dadd', solide: false, segments: 10 });
  // Ber : traverses et étais
  for (const d of [-3.4, -1, 1.4, 3.6]) {
    r.boite('bois', u, 0.03, v + d, 3.4, 0.2, 0.24, { teinte: '#8a6a48', solide: false });
    r.boite('bois', u, 0.23, v + d, 0.42, 0.22, 0.24, { teinte: '#a8845a', solide: false });
    for (const s of [-1, 1]) {
      r.tube('metalSombre', [u + s * 1.55, 0.2, v + d], [u + s * 1.28, 1.75, v + d], 0.035, { teinte: '#c8442e', segments: 8 });
      r.boite('bois', u + s * 1.26, 1.72, v + d, 0.1, 0.16, 0.36, { teinte: PIN, solide: false, rz: s * 0.5 });
    }
  }
  r.mur(u, 0, v, 3.6, 3.1, long + 0.4);
  // Échafaudage le long du flanc, pots de peinture dessus
  for (const d of [-2.2, 0, 2.2]) for (const s of [0, 0.8]) r.cylindre('metal', u + 1.75 + s * 0.6, 0, v + d - 1, 0.025, 2.05, { teinte: '#c4c9ce', solide: false, segments: 6 });
  r.boite('bois', u + 2, 1.3, v - 1, 0.56, 0.05, 4.7, { teinte: '#c89a62', solide: false });
  for (const [d, t] of [[-2.4, '#2a6f97'], [-2.05, '#f4f2ea'], [0.3, '#2a6f97']]) r.cylindre('metal', u + 2, 1.35, v - 1 + d, 0.09, 0.2, { teinte: t, solide: false, segments: 12 });
  const [a, b, c] = r.monde(u - 1.42, 2.36, v + 3.5);
  coller(r.c, 'valmont', { l: 0.9 }, a - 0.18, b, c, { ry: -Math.PI / 2, teinte: '#f4f2ea' });
}

/** Le coin menuiserie, au fond : établi, planches, avirons, voile qui sèche. */
function atelierBois(r, p) {
  r.boite('bois', -7.2, 0.84, p - 0.9, 3.4, 0.1, 0.8, { teinte: '#b98a54' });
  for (const a of [-1.5, 0, 1.5]) r.boite('bois', -7.2 + a, 0, p - 0.9, 0.14, 0.84, 0.7, { teinte: '#8a6a48', solide: false });
  r.mur(-7.2, 0, p - 0.9, 3.4, 0.94, 0.8);
  for (let i = 0; i < 6; i += 1) r.boite('metalSombre', -8.5 + i * 0.5, 1.75 + (i % 2) * 0.12, p - 0.28, 0.07, 0.42, 0.04, { teinte: ['#c8281e', '#3b3f45', '#d9a441', '#2f5f9e', '#8d949b', '#2f8f5b'][i], solide: false });
  for (let i = 0; i < 9; i += 1) r.boite('bois', -0.4 + (i % 3) * 0.22 - 0.2, 0.06 + Math.floor(i / 3) * 0.09, p - 0.95, 0.2, 0.07, 0.8, { teinte: i % 2 ? '#d9b283' : '#c89a62', solide: false });
  r.mur(-0.4, 0, p - 0.95, 1.0, 0.4, 0.8);
  for (let i = 0; i < 4; i += 1) {
    r.boite('bois', -2.6 + i * 0.3, 0, p - 0.36, 0.05, 2.5, 0.05, { teinte: '#e2bd8c', solide: false, rx: 0.08 });
    r.boite('peint', -2.6 + i * 0.3, 2.3, p - 0.2, 0.17, 0.62, 0.03, { teinte: ['#c8342a', '#f4f2ea', '#264a63', '#e9b52c'][i], solide: false, rx: 0.08 });
  }
  // Une voile rayée pendue contre le mur de gauche
  for (let i = 0; i < 6; i += 1) r.boite('tissu', -9.18, 1.0 + i * 0.55, 6.6 + i * 0.16, 0.03, 0.54, 3.6 - i * 0.55, { teinte: i % 2 ? '#f4f2ea' : '#c8553a', solide: false });
  for (const [v, t] of [[17.4, '#e2512e'], [18.6, '#f4f2ea']]) r.forme('laque', new TorusGeometry(0.3, 0.08, 8, 22), -9.12, 2.2, v, { ry: Math.PI / 2, teinte: t });
}
