import { BoxGeometry, ExtrudeGeometry, LatheGeometry, Shape, TorusGeometry, Vector2 } from '../../../lib/three.js';
import { biseau } from '../../pieces/atelier.js';
import { boule, membre, mixer, surface } from '../../surfaces.js';
import { fixer } from './carrosserie.js';
import { plan as image } from './imprimes.js';

/** Tout ce qu'on visse sur une carrosserie : feux, calandre, plaques, poignées, rétroviseurs, habitacle. */

const DEMI = Math.PI / 2;
const libre = { uvMonde: false };
/** Couleur des pièces selon leur matière. */
const TEINTES = { peinture: '#ffffff', noir: '#111316', chrome: '#d7dbdf', plastique: '#1a1c1f' };

/** Pose une géométrie telle quelle, dans le repère de la voiture. */
const coller = (c, matiere, geometrie, teinte = '#ffffff') => c.forme(matiere, geometrie, 0, 0, 0, { teinte, ...libre });

/** Colle un objet, face vers +z, sur la caisse. miroir : aussi de l'autre côté. */
function surCaisse(c, matiere, geometrie, repere, teinte = '#ffffff', miroir = true) {
  coller(c, matiere, fixer(geometrie, repere), teinte);
  if (miroir) coller(c, matiere, fixer(geometrie, repere, true), teinte);
}

/** Une forme lumineuse unie : tous ses points visent le blanc de la planche. */
const blanc = (g) => {
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.002, 0.998);
  return g;
};

/** Avance un repère le long de sa normale. */
const avancer = ({ p, n }, e) => ({ p: p.clone().addScaledVector(n, e), n });

/** Petite boîte : arêtes cassées tout près, toute simple de plus loin. */
const boite = (n, l, h, p, b) => (n === 2 ? biseau(l, h, p, b) : new BoxGeometry(l, h, p));

/** Pastille ronde, face vers +z : lentille, logo. bombe : hauteur du milieu en plus du bord. */
function pastille(r, e, bombe = 0, cotes = 14) {
  const profil = cotes < 9 ? [[r, e], [0, e + bombe]] : bombe ? [[r, 0], [r * 0.95, e], [r * 0.55, e + bombe * 0.76], [0, e + bombe]] : [[r, 0], [r, e * 0.7], [r * 0.94, e], [0, e]];
  return new LatheGeometry(profil.map(([x, y]) => new Vector2(Math.max(x, 1e-5), y)), cotes).rotateX(DEMI);
}

function logo(c, r, taille, n) {
  const cotes = n === 2 ? 22 : 10;
  surCaisse(c, 'chrome', pastille(taille, 0.006, 0, cotes), r, '#d7dbdf', false);
  surCaisse(c, 'noir', pastille(taille * 0.8, 0.0018, 0, cotes), avancer(r, 0.006), '#15171a', false);
  if (n < 2) return;
  // Un éclair, marque de la maison
  const forme = new Shape([[0.3, 0.62], [-0.42, -0.08], [-0.02, -0.08], [-0.3, -0.62], [0.42, 0.1], [0.02, 0.1]].map(([x, y]) => new Vector2(x * taille, y * taille)));
  surCaisse(c, 'chrome', new ExtrudeGeometry(forme, { depth: 0.002, bevelEnabled: false }), avancer(r, 0.0075), '#e8ebee', false);
}

export function plaques(c, k, m, n) {
  const [av, ar] = [m.plaques.avant, m.plaques.arriere];
  for (const [x0, y, s] of [[k.repere(0, av).p.x, av, 1], [k.repere(Math.PI, ar).p.x, ar, -1]]) {
    if (n === 2) c.forme('plastique', biseau(0.014, 0.128, 0.545, 0.004), x0 + s * 0.004, y, 0, { teinte: '#101113', ...libre });
    c.forme('imprime', image('plaque', { l: 0.52 }), x0 + s * [0.024, 0.02, 0.0115][n], y, 0, { ry: s * DEMI, ...libre });
  }
}

/** Avant : prises d'air, calandre, phares. */
export function avant(c, k, m, n) {
  const { plan } = k;
  const f = m.face;
  const z = (v) => plan.phiDeZ(v, true);
  // De loin, la tôle est faite de grandes facettes : ce qu'on y colle s'en écarte un peu plus.
  const bande = (matiere, a, b, bas, haut, o, teinte) => coller(c, matiere, k.bande(a, b, bas, haut, { nu: [6, 8, 10][n], nv: [2, 2, 3][n], ...o, pose: (o.pose ?? 0.002) + [0.014, 0.003, 0][n] }), teinte);
  bande('plastique', 0, plan.phiDeX(m.roues.x[0] + m.roues.arche + 0.02), [m.sol, m.sol], [f.levre, f.levre], { centre: true, coins: 0, ecart: 0.004 }, '#191b1e');
  // Prise d'air basse, avec ses lames
  const p = f.prise;
  bande('sombre', 0, z(p.z), [p.bas, p.bas + 0.01], [p.haut, p.haut - 0.005], { centre: true, ecart: 0.002, coins: 0.12 }, '#08090a');
  if (n === 2) for (let i = 1; i <= p.lames; i += 1) {
    const y = mixer(p.bas, p.haut, i / (p.lames + 1));
    bande('noir', 0, z(p.z * 0.94), [y - 0.006, y - 0.006], [y + 0.006, y + 0.006], { centre: true, ecart: 0.007, coins: 0, nv: 2 }, '#1c1e21');
  }
  // Calandre entre les phares, et le logo
  if (f.calandre) {
    const g = f.calandre;
    bande('noir', 0, z(g.z), g.bas, g.haut, { centre: true, ecart: 0.004, coins: 0.1 }, '#0b0c0e');
    if (n === 2) for (const y of g.joncs ?? []) bande('chrome', 0, z(g.z * 0.96), [y - 0.004, y - 0.004], [y + 0.004, y + 0.004], { centre: true, ecart: 0.009, coins: 0, nv: 2 }, '#c9ced3');
  }
  if (n) {
    logo(c, k.repere(0, f.logo, 0.004), 0.046, n);
  }
  // Écopes de côté, avec leur antibrouillard
  if (f.ecope && n) {
    const e = f.ecope;
    bande('noir', z(e.de), z(e.a), e.bas, e.haut, { ecart: 0.0008, coins: 0.2, nv: n === 2 ? 5 : 2 }, '#0c0d0f');
    if (n === 2) {
      const r = k.repere(z((e.de + e.a) / 2), e.bas[1] + 0.052, 0.002);
      surCaisse(c, 'chrome', pastille(0.031, 0.006), r, '#8d939a');
      surCaisse(c, 'phare', pastille(0.025, 0.0015, 0.006), avancer(r, 0.0058), '#dfe7ee');
    }
  }
  // Phares : une coque noire brillante, un filet de jour et deux projecteurs
  const h = f.phare;
  if (h.rond) {
    const [hz, hy, r] = h.rond;
    const pose = k.repere(z(hz), hy, -0.012);
    const cotes = n === 2 ? 30 : n ? 14 : 8;
    surCaisse(c, 'chrome', pastille(r * 1.1, 0.03, 0, cotes), pose, '#d3d8dc');
    surCaisse(c, 'noir', pastille(r * 0.98, 0.002, 0, cotes), avancer(pose, 0.0295), '#1a1c1f');
    if (n) {
      const anneau = new TorusGeometry(r * 0.83, r * 0.07, n === 2 ? 7 : 4, cotes);
      surCaisse(c, 'jour', anneau, avancer(pose, 0.032), '#ffffff');
    }
    surCaisse(c, 'phare', pastille(r * (n ? 0.5 : 0.85), 0.004, r * 0.12, cotes), avancer(pose, 0.031), '#f4f8ff');
    if (n) surCaisse(c, 'cligno', pastille(0.034, 0.008, 0.006, n === 2 ? 16 : 9), k.repere(z(hz + 0.02), hy - r * 1.75, 0), '#ff9a2e');
    return;
  }
  const [a, b] = [z(h.de), plan.phiDeX(h.a)];
  bande('noir', a, b, h.bas, h.haut, { nu: n === 2 ? 16 : n ? 9 : 5, ecart: 0.007, coins: h.coins ?? 0.16 }, '#101215');
  const entre = (t) => (liste, u) => {
    const q = Math.min(liste.length - 1.0001, u * (liste.length - 1));
    const i = Math.floor(q);
    return mixer(liste[i], liste[i + 1], q - i) * t;
  };
  const lire = entre(1);
  if (h.filet) {
    const us = [0.06, 0.3, 0.6, 0.94];
    const sous = (d) => us.map((u) => (h.filet === 'haut' ? lire(h.haut, u) - d : lire(h.bas, u) + d));
    const bords = h.filet === 'haut' ? [sous(0.026), sous(0.013)] : [sous(0.012), sous(0.026)];
    bande('jour', mixer(a, b, 0.05), mixer(a, b, 0.95), ...bords, { nu: n === 2 ? 14 : 6, nv: 1, ecart: 0.0035, pose: 0.0105, coins: 0 }, '#ffffff');
  }
  for (const [u, r] of h.projecteurs) {
    const phi = mixer(a, b, u);
    const y = (lire(h.bas, u) + lire(h.haut, u)) / 2 + (h.filet === 'haut' ? -0.006 : 0.008);
    const pose = k.repere(phi, y, 0.0045);
    if (n === 2) surCaisse(c, 'chrome', pastille(r * 1.24, 0.005, 0, 16), pose, '#aab0b6');
    surCaisse(c, 'phare', pastille(r, 0.0015, r * 0.35, n === 2 ? 16 : 7), avancer(pose, n ? 0.005 : 0.024), '#f4f8ff');
  }
  if (n && h.cligno) bande('cligno', mixer(a, b, h.cligno[0]), mixer(a, b, h.cligno[1]), [h.cligno[2], h.cligno[2]], [h.cligno[3], h.cligno[3]], { nu: 4, nv: 1, ecart: 0.002, pose: 0.009, coins: 0.2 }, '#ff9a2e');
}

/** Arrière : feux, hayon, diffuseur, échappement. */
export function arriere(c, k, m, n) {
  const { plan } = k;
  const d = m.dos;
  const z = (v) => plan.phiDeZ(v, false);
  const bande = (matiere, a, b, bas, haut, o, teinte) => coller(c, matiere, k.bande(a, b, bas, haut, { nu: [6, 8, 10][n], nv: [2, 2, 3][n], ...o, pose: (o.pose ?? 0.002) + [0.014, 0.003, 0][n] }), teinte);
  bande('plastique', plan.phiDeX(m.roues.x[1] - m.roues.arche - 0.02), Math.PI, [m.sol, m.sol], [d.bas, d.bas], { centre: true, coins: 0, ecart: 0.004 }, '#191b1e');
  // Logement de la plaque
  const g = d.logement;
  bande('noir', z(g.z), Math.PI, [g.bas, g.bas], [g.haut, g.haut], { centre: true, ecart: 0.0008, pose: 0.005, coins: 0.1 }, '#0e1012');
  // Feux
  const h = d.feu;
  const [a, b] = [plan.phiDeX(h.de), z(h.a)];
  bande('noir', a, b, h.bas, h.haut, { nu: n === 2 ? 16 : n ? 9 : 5, ecart: 0.008, coins: 0.14 }, '#1a0607');
  const dans = (u, v) => {
    const q = Math.min(h.bas.length - 1.0001, u * (h.bas.length - 1));
    const i = Math.floor(q);
    return mixer(mixer(h.bas[i], h.bas[i + 1], q - i), mixer(h.haut[i], h.haut[i + 1], q - i), v);
  };
  const segment = (matiere, u0, u1, v0, v1, teinte, o = {}) => {
    const us = [0, 1 / 3, 2 / 3, 1].map((t) => mixer(u0, u1, t));
    bande(matiere, mixer(a, b, u0), mixer(a, b, u1), us.map((u) => dans(u, v0)), us.map((u) => dans(u, v1)), { nu: n === 2 ? 12 : 5, nv: 1, ecart: 0.002, pose: 0.0128, coins: 0, ...o }, teinte);
  };
  segment('arriere', 0.05, 0.95, 0.64, 0.9, '#e3131a');
  if (n) {
    segment('frein', 0.05, 0.6, 0.12, 0.54, '#a80d14');
    segment('cligno', 0.63, 0.78, 0.12, 0.54, '#d9771c');
    segment('plastique', 0.81, 0.95, 0.12, 0.54, '#dfe3e6');
  }
  if (d.ruban) bande('arriere', z(h.a - 0.005), Math.PI, [d.ruban[0], d.ruban[0]], [d.ruban[1], d.ruban[1]], { centre: true, nv: 1, ecart: 0.002, pose: 0.006, coins: 0 }, '#c1121a');
  if (!n) return;
  logo(c, k.repere(Math.PI, d.logo, 0.002), 0.042, n);
  if (n < 2) return;
  // Joint du hayon, réflecteurs, échappement
  for (const t of d.joints) coller(c, 'sombre', k.trait(t.map(([v, y]) => [v > 0 ? z(v) : plan.phiDeX(v), y]), 0.0055, { tour: true }), '#050505');
  if (d.battants) {
    // Deux portes à l'arrière : la fente du milieu, les charnières et la poignée
    const [y0, y1] = d.battants;
    const ceinture = k.haut(-m.long[1]);
    const xBas = k.repere(Math.PI, (y0 + ceinture) / 2).p.x;
    const xHaut = k.repereVitre(Math.PI, 0.5).p.x;
    c.forme('sombre', biseau(0.004, ceinture - y0, 0.008, 0.001), xBas - 0.001, (y0 + ceinture) / 2, 0, { teinte: '#050505', ...libre });
    c.forme('sombre', biseau(0.004, y1 - ceinture, 0.008, 0.001), xHaut - 0.004, (y1 + ceinture) / 2, 0, { rz: 0.03, teinte: '#050505', ...libre });
    c.forme('plastique', biseau(0.03, 0.2, 0.045, 0.01), xBas - 0.012, 0.84, 0.09, { teinte: '#1a1c1f', ...libre });
  }
  bande('arriere', z(0.72), z(0.56), [d.bas - 0.006, d.bas - 0.006], [d.bas + 0.022, d.bas + 0.022], { nu: 4, nv: 1, ecart: 0.003, pose: 0.004, coins: 0.12 }, '#8d1016');
  if (d.echappement) {
    const x = -m.long[1] + 0.02;
    c.forme('chrome', new TorusGeometry(0.031, 0.006, 8, 20), x, m.sol + 0.035, d.echappement, { ry: DEMI, teinte: '#c9ced3', ...libre });
    c.forme('sombre', membre([x + 0.1, m.sol + 0.035, d.echappement], [x + 0.005, m.sol + 0.035, d.echappement], [0.03, 0.03], { cotes: 14, rangs: 1 }), 0, 0, 0, { teinte: '#0a0a0b', ...libre });
  }
}

/** Le nom du livreur, plaqué sur la tôle bombée des deux côtés. */
function livree(c, k, { x, y, l }, n) {
  const g = image('livree', { l }, n ? [8, 3] : [2, 1]);
  const { p, n: dehors } = k.repere(0, 0.5);
  for (const s of [-1, 1]) {
    const pose = g.clone().rotateY(s > 0 ? 0 : Math.PI);
    const { position, normal } = pose.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const [px, py] = [x + position.getX(i), y + position.getY(i)];
      const phi = k.bas.phiDeX(px);
      const bas = k.pont(px, 0.9);
      const t = Math.max(0, (py - bas) / (k.toitHaut(px) - bas));
      k.normaleVitrage(phi, t, dehors);
      k.vitrage(phi, t, p);
      position.setXYZ(i, px, py, s * (p.z + (n ? 0.007 : 0.03)));
      normal.setXYZ(i, dehors.x, dehors.y, s * dehors.z);
    }
    c.forme('livree', pose, 0, 0, 0, libre);
  }
}

/** Côtés : joints, bas de caisse, poignées, trappe, rétroviseurs. */
export function flancs(c, k, m, n) {
  const { plan } = k;
  const [f, r] = m.roues.x;
  const R = m.roues.arche;
  coller(c, 'plastique', k.bande(plan.phiDeX(f - R - 0.005), plan.phiDeX(r + R + 0.005), [m.sol - 0.012, m.sol - 0.012], [m.jupe ?? m.sol + 0.05, m.jupe ?? m.sol + 0.05], { nu: [2, 4, 8][n], nv: [1, 1, 3][n], ecart: 0.008, coins: 0 }), '#191b1e');
  if (m.elargisseurs) coller(c, 'plastique', k.elargisseurs(n, m.elargisseurs), '#1d1f22');
  // Rétroviseurs : pied noir, coque peinte, miroir et clignotant
  const { x, y, coque = 'peinture', taille: t = 1 } = m.retro;
  const bord = k.point(plan.phiDeX(x), y - 0.03, k.repere(0, 0.5).p.clone()).z;
  for (const s of [-1, 1]) {
    const o = [x - 0.03, y + 0.02, s * (bord + 0.115 * t)];
    c.forme(coque, boule(0, 0, 0, 0.062 * t, 0.076 * t, 0.112 * t, { cotes: [6, 9, 16][n], rangs: [3, 5, 10][n] }), ...o, { teinte: TEINTES[coque], ry: s * 0.14, ...libre });
    if (!n) continue;
    c.forme('plastique', membre([x + 0.03, y - 0.045, s * (bord - 0.03)], [x - 0.02, y - 0.02, s * (bord + 0.07)], [0.03, 0.022], { cotes: n === 2 ? 8 : 4, rangs: 1, aplat: 0.55 }), 0, 0, 0, { teinte: '#191b1e', ...libre });
    if (n === 2) c.forme('plastique', boule(0, 0, 0, 0.056 * t, 0.034 * t, 0.106 * t, { cotes: 12, rangs: 6 }), o[0], o[1] - 0.045 * t, o[2], { teinte: '#191b1e', ry: s * 0.14, ...libre });
    c.forme('chrome', boite(n, 0.004, 0.105 * t, 0.17 * t, 0.0015), o[0] - 0.052 * t, o[1], o[2], { teinte: '#8f9aa3', ry: s * 0.14, ...libre });
    c.forme('cligno', boite(n, 0.008, 0.012, 0.09, 0.002), o[0] + 0.053 * t, o[1] - 0.004, o[2] + s * 0.03, { teinte: '#e88a24', ry: s * 0.45, ...libre });
  }
  if (m.livree) livree(c, k, m.livree, n);
  if (!n) return;
  for (const trace of m.portes) coller(c, 'sombre', k.trait(trace, n === 2 ? 0.0055 : 0.009, { pas: n === 2 ? 0.05 : 0.13, pose: n === 2 ? 0.0024 : 0.008 }), '#050505');
  for (const trace of m.portesHautes ?? []) coller(c, 'sombre', k.traitVitre(trace.map(([x, t]) => [k.bas.phiDeX(x), t]), 0.0065), '#050505');
  // Poignées dans leur creux
  for (const [px, py] of m.poignees) {
    surCaisse(c, m.poignee ?? 'peinture', boite(n, 0.2, 0.026, 0.02, 0.008), k.repere(plan.phiDeX(px), py, n === 2 ? 0.012 : 0.018), TEINTES[m.poignee ?? 'peinture']);
    if (n < 2) continue;
    coller(c, 'sombre', k.bande(plan.phiDeX(px + 0.085), plan.phiDeX(px - 0.06), [py - 0.03, py - 0.034, py - 0.03], [py + 0.02, py + 0.022, py + 0.02], { nu: 8, nv: 2, ecart: 0.0004, pose: 0.0008, coins: 0.45 }), '#0b0c0d');
  }
  if (n < 2) return;
  // Étriers de frein, vus entre les branches
  for (const xr of m.roues.x) for (const s of [-1, 1]) c.forme('noir', biseau(0.05, 0.13, 0.045, 0.012), xr - 0.118, m.roues.r + 0.03, s * (m.roues.voie + 0.012), { rz: 0.2, teinte: m.etrier ?? '#6b7076', ...libre });
  // Trappe à carburant, côté droit
  if (m.trappe) {
    const [tx, ty, tr] = m.trappe;
    const points = Array.from({ length: 25 }, (_, i) => [tx + Math.cos((i / 24) * Math.PI * 2) * tr, ty + Math.sin((i / 24) * Math.PI * 2) * tr]);
    coller(c, 'sombre', k.trait(points, 0.005, { miroir: false }), '#050505');
  }
}

/** Sur la serre : essuie-glaces, troisième feu, antenne, becquet, barres de toit. */
export function dessus(c, k, m, n) {
  if (!n) return;
  const s = m.serre;
  const point = (phi, t, e) => {
    const { p } = k.repereVitre(Math.abs(phi), t, e);
    return [p.x, p.y, Math.sign(phi || 1) * p.z];
  };
  const av = (z) => Math.sign(z) * k.bas.phiDeZ(Math.abs(z), true);
  const ar = (z) => Math.sign(z || 1) * k.bas.phiDeZ(Math.abs(z), false);
  const barre = (a, b, r, matiere = 'plastique', teinte = '#0e0f11') => c.forme(matiere, membre(a, b, r, { cotes: n === 2 ? 6 : 4, rangs: 1 }), 0, 0, 0, { teinte, ...libre });
  if (n === 2) {
    // Balais posés en bas du pare-brise
    for (const [z0, z1, t1] of [[0.5, -0.06, 0.1], [-0.02, -0.56, 0.13]]) {
      barre(point(av(z0), 0.02, 0.012), point(av((z0 + z1) / 2), t1 * 0.7, 0.026), [0.007, 0.005]);
      barre(point(av(z0 - 0.03), 0.075, 0.012), point(av(z1), t1 + 0.03, 0.012), [0.005, 0.004]);
    }
    if (m.dos.essuie) {
      barre(point(ar(0.02), 0.03, 0.012), point(ar(0.3), 0.14, 0.022), [0.012, 0.005]);
      barre(point(ar(0.05), 0.12, 0.012), point(ar(0.42), 0.17, 0.012), [0.005, 0.004]);
    }
    // Vignette au pare-brise
    c.forme('imprime', fixer(image('vignette', { l: 0.06 }), k.repereVitre(k.bas.phiDeZ(0.55, true), 0.13, 0.002)), 0, 0, 0, libre);
  }
  const { toit } = s;
  if (m.becquet) {
    const [long, z, chute] = m.becquet;
    const x0 = toit.arriere + 0.05;
    const y0 = k.toitHaut(toit.arriere) - 0.004;
    const f = (u, v, q) => {
      const a = u * Math.PI * 2;
      const large = z * (1 - 0.04 * v);
      const e = mixer(0.034, 0.009, v);
      return q.set(x0 - long * v, y0 - chute * v ** 1.5 + Math.sin(a) * e, Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.25 * large);
    };
    c.forme('peinture', surface(f, n === 2 ? 24 : 12, n === 2 ? 4 : 2), 0, 0, 0, { teinte: '#ffffff', ...libre });
    c.forme('sombre', boite(n, 0.05, 0.012, z * 1.7, 0.004), x0 - long * 0.55, y0 - chute * 0.55 - 0.026, 0, { teinte: '#121315', ...libre });
    c.forme('frein', boite(n, 0.012, 0.016, 0.3, 0.003), x0 - long * 0.93, y0 - chute * 0.93 - 0.022, 0, { teinte: '#a80d14', ...libre });
  } else {
    surCaisse(c, 'frein', boite(n, 0.3, 0.016, 0.012, 0.003), k.repereVitre(Math.PI, s.hauteurs[1] - 0.03, 0.004), '#a80d14', false);
  }
  // Aileron de requin
  if (m.antenne) {
    const x = m.antenne;
    const y = k.dessusToit(x, 0, 0.6);
    c.forme(n === 2 ? 'peinture' : 'plastique', surface((u, v, q) => {
      const a = u * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - v ** 2.4));
      return q.set(x - 0.05 * v + Math.cos(a) * 0.075 * r, y - 0.006 + v * 0.062, Math.sin(a) * 0.021 * r);
    }, n === 2 ? 14 : 6, n === 2 ? 6 : 3), 0, 0, 0, { teinte: '#ffffff', ...libre });
  }
  if (m.barres) {
    const { z, de, a } = m.barres;
    for (const s1 of [-1, 1]) {
      const y = (x) => k.dessusToit(x, z, k.toit.largeur(x)) + 0.045;
      const pts = [de, mixer(de, a, 0.33), mixer(de, a, 0.66), a];
      for (let i = 0; i < 3; i += 1) barre([pts[i], y(pts[i]), s1 * z], [pts[i + 1], y(pts[i + 1]), s1 * z], [0.014, 0.014], 'alu', '#b9bfc4');
      for (const x of [de, a]) barre([x, y(x) - 0.06, s1 * z], [x, y(x), s1 * z], [0.02, 0.014], 'plastique', '#1a1c1f');
    }
  }
}

/** Lanterne de taxi, posée sur le toit en x. */
export function lanterne(c, k, x) {
  const y = k.dessusToit(x, 0, 0.6);
  c.forme('plastique', biseau(0.17, 0.03, 0.5, 0.01), x, y + 0.012, 0, { teinte: '#141518', ...libre });
  c.forme('enseigne', blanc(biseau(0.13, 0.125, 0.46, 0.02)), x, y + 0.088, 0, { teinte: '#ffffff', ...libre });
  for (const s of [-1, 1]) c.forme('enseigne', image('taxi', { l: 0.42 }), x + s * 0.0655, y + 0.088, 0, { ry: s * DEMI, ...libre });
}

/** Habitacle vu à travers les vitres : planche de bord, volant, sièges. */
export function habitacle(c, k, m, n) {
  const { plancher, bord, avant: xs, arriere: xb, siege = '#2a2d31', cloison, tetes = true } = m.habitacle;
  coller(c, 'sombre', k.cuve(n, plancher), '#131416');
  if (cloison) c.forme('sombre', boite(n, 0.03, 1.2, m.serre.large * 1.8, 0.005), cloison, plancher + 0.62, 0, { teinte: '#1d1f22', ...libre });
  if (!n) return;
  const w = m.serre.large;
  // Planche de bord
  c.forme('sombre', boite(n, bord[0] - bord[1], 0.42, w * 1.86, 0.05), (bord[0] + bord[1]) / 2, bord[2] - 0.21, 0, { teinte: '#1b1d20', ...libre });
  if (n === 2) {
    c.forme('sombre', biseau(0.16, 0.1, 0.36, 0.03), bord[1] + 0.05, bord[2] + 0.02, -0.36, { teinte: '#151719', ...libre });
    c.forme('noir', biseau(0.012, 0.13, 0.24, 0.004), bord[1] + 0.005, bord[2] + 0.04, 0.02, { teinte: '#0b0c0e', ...libre });
    c.forme('imprime', image('ecran', { l: 0.22 }), bord[1] - 0.0025, bord[2] + 0.04, 0.02, { ry: -DEMI, ...libre });
    c.forme('plastique', new TorusGeometry(0.178, 0.014, 8, 26), bord[1] - 0.12, bord[2] - 0.01, -0.36, { ry: DEMI, rx: 0, rz: -0.38, teinte: '#121315', ...libre });
    c.forme('plastique', biseau(0.03, 0.05, 0.33, 0.01), bord[1] - 0.115, bord[2] - 0.015, -0.36, { teinte: '#1b1d20', ...libre });
    c.forme('plastique', biseau(0.03, 0.06, 0.2, 0.01), m.serre.toit.avant + 0.09, k.toitHaut(m.serre.toit.avant) - 0.1, 0, { teinte: '#141518', ...libre });
  }
  const baquet = (x, z, large, tetes) => {
    c.forme('tissu', boite(n, 0.5, 0.16, large, 0.05), x + 0.14, plancher + 0.2, z, { teinte: siege, ...libre });
    c.forme('tissu', boite(n, 0.14, 0.62, large, 0.05), x - 0.17, plancher + 0.52, z, { rz: 0.24, teinte: siege, ...libre });
    for (const t of tetes) c.forme('tissu', boite(n, 0.09, 0.17, 0.26, 0.04), x - 0.285, plancher + 0.93, z + t, { rz: 0.2, teinte: siege, ...libre });
  };
  for (const s of [-1, 1]) baquet(xs, s * 0.37, 0.48, [0]);
  if (xb !== null) baquet(xb, 0, w * 1.62, !tetes ? [] : n === 2 ? [-0.42, 0, 0.42] : [-0.42, 0.42]);
}
