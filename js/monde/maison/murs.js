import { BoxGeometry, Color, TorusGeometry } from '../../lib/three.js';
import { entier, euros, nombre } from '../../ui/dom.js';
import { atelier, finir, teinteRGB } from '../pieces/atelier.js';
import { imprimes } from './planche.js';
import { arrondi, cercle, DEMI, ecran, groupe, lueur, neon, support, TAU, vivant } from './outils.js';

/** Sur un mur clair, une lueur compte moins : elle ne doit pas devenir une tache. */
export const MUR_CLAIR = 0.4;

/** Décorations accrochées. Repère : le mur est en z = 0, y = 0 en bas de l'objet, la face vers +z. */

function eclair() {
  const c = atelier();
  const p = [[0.055, 0.3], [-0.15, -0.02], [-0.022, -0.02], [-0.075, -0.3], [0.155, 0.055], [0.022, 0.055]].map(([x, y]) => [x, y + 0.32]);
  support(c, 0.38, 0.62, 0.32, arrondi(0.38, 0.62, 0.03));
  neon(c, p, '#ffc21a', { ferme: true, rond: 0.012 });
  // Un second trait plus fin, à l'intérieur
  neon(c, [[0.018, 0.235], [-0.09, 0.02], [0.0, 0.02], [-0.03, -0.165], [0.095, 0.02]].map(([x, y]) => [x * 0.9, y * 0.9 + 0.325]), '#ff8a1f', { r: 0.0038, rond: 0.01, force: 1.3 });
  lueur(c, 0, 0.32, 0.004, 1.35, 1.55, '#ff9d14', 0.6);
  c.cable('plastique', [[0.12, 0.03, 0.02], [0.13, -0.02, 0.012], [0.128, -0.1, 0.008]], 0.0026, '#e9ecee', { segments: 10, cotes: 6 });
  return finir(c);
}

function neonIA() {
  const c = atelier();
  const y = 0.22;
  support(c, 0.58, 0.42, y, arrondi(0.58, 0.42, 0.03));
  neon(c, [[-0.19, -0.13], [0.19, -0.13], [0.19, 0.13], [-0.19, 0.13]].map(([a, b]) => [a, b + y]), '#ff3f97', { ferme: true, rond: 0.035 });
  for (let i = -2; i <= 2; i += 1) for (const s of [-1, 1]) neon(c, [[i * 0.066, y + s * 0.142], [i * 0.066, y + s * 0.176]], '#ff3f97', { r: 0.0045, lisse: true });
  for (let i = -1; i <= 1; i += 1) for (const s of [-1, 1]) neon(c, [[s * 0.202, y + i * 0.07], [s * 0.24, y + i * 0.07]], '#ff3f97', { r: 0.0045, lisse: true });
  neon(c, [[-0.088, y - 0.075], [-0.088, y + 0.075]], '#27c8ff', { r: 0.0078, lisse: true, z: 0.033 });
  neon(c, [[-0.032, y - 0.075], [0.032, y + 0.078], [0.096, y - 0.075]], '#27c8ff', { r: 0.0078, rond: 0.012, z: 0.033 });
  neon(c, [[-0.004, y - 0.022], [0.068, y - 0.022]], '#27c8ff', { r: 0.0062, lisse: true, z: 0.033 });
  lueur(c, 0, y, 0.004, 1.5, 1.15, '#ff2f86', 0.4);
  lueur(c, 0, y, 0.005, 0.5, 0.44, '#1fb4ff', 0.24);
  return finir(c);
}

function manette() {
  const c = atelier();
  const y = 0.235;
  support(c, 0.64, 0.42, 0.22, arrondi(0.64, 0.42, 0.03));
  const droite = [[0.062, 0.104], [0.1, 0.128], [0.172, 0.13], [0.226, 0.09], [0.262, 0], [0.282, -0.1], [0.262, -0.158], [0.215, -0.156], [0.162, -0.098], [0.112, -0.052], [0.05, -0.046]];
  const tour = [...droite, ...[...droite].reverse().map(([a, b]) => [-a, b])].map(([a, b]) => [a, b + y]);
  neon(c, tour, '#3f7bff', { ferme: true, lisse: true });
  const k = 0.0125;
  const croix = [[k, k], [k, 0.034], [-k, 0.034], [-k, k], [-0.034, k], [-0.034, -k], [-k, -k], [-k, -0.034], [k, -0.034], [k, -k], [0.034, -k], [0.034, k]];
  neon(c, croix.map(([a, b]) => [a - 0.162, b + y + 0.05]), '#ff4f9a', { ferme: true, r: 0.0042, rond: 0.005 });
  for (const [dx, dy, t] of [[0, 0.032, '#3ff0b0'], [0.032, 0, '#ff5a5a'], [0, -0.032, '#5aa8ff'], [-0.032, 0, '#ff6fd0']]) neon(c, cercle(0.162 + dx, y + 0.05 + dy, 0.0115, 14), t, { ferme: true, lisse: true, r: 0.0038 });
  for (const s of [-1, 1]) neon(c, cercle(s * 0.072, y - 0.002, 0.027, 20), '#ff4f9a', { ferme: true, lisse: true, r: 0.0042 });
  lueur(c, 0, y - 0.01, 0.004, 1.5, 1.0, '#2f62ff', 0.7);
  return finir(c);
}

/** Cadre en bois ou en métal autour d'une affiche. */
function affiche(cle, l, h, bois) {
  const c = atelier();
  const e = 0.02;
  const [H, L] = [h + e * 2, l + e * 2];
  c.grain('peint', 0, H / 2, 0.005, L - 0.004, H - 0.004, 0.009, '#3a2f27');
  for (const s of [-1, 1]) {
    c.bloc('bois', s * (l / 2 + e / 2), 0, 0.0125, e, H, 0.025, bois, 0.0025);
    c.bloc('bois', 0, s > 0 ? H - e : 0, 0.0125, l + 0.002, e, 0.025, bois, 0.0025);
  }
  c.forme('imprime', imprimes().plan(cle, { l, h }), 0, H / 2, 0.0115, { uvMonde: false });
  // Coupe d'onglet aux quatre coins
  c.fin(() => { for (const sx of [-1, 1]) for (const sy of [-1, 1]) c.grain('mat', sx * (l / 2 + e / 2), H / 2 + sy * (h / 2 + e / 2), 0.02505, 0.0006, e * 1.36, 0.0003, '#1a120c', { rz: sx * sy * -Math.PI / 4 }); });
  return finir(c);
}

function horloge() {
  const c = atelier();
  const y = 0.18;
  c.rond('laque', 0, y, 0.001, 'z', [[0.165, 0], [0.177, 0.004], [0.18, 0.016], [0.178, 0.036], [0.17, 0.045], [0.161, 0.044], [0.1595, 0.036]], '#23272c', 56);
  c.forme('imprime', imprimes().disque('cadran', 0.16, 56), 0, y, 0.0355, { uvMonde: false });
  c.rond('mat', 0, y, 0.001, 'z', [[0.161, 0.03], [0, 0.03]], '#fbf8f1', 40);
  const aiguilles = [
    [0.0115, 0.088, 0.0375, '#20252b', (h) => (h / 12) * TAU],
    [0.0082, 0.13, 0.0395, '#20252b', (h) => h * TAU],
    [0.003, 0.142, 0.0415, '#d3291f', (h) => h * 60 * TAU],
  ].map(([l, long, z, teinte, angle]) => {
    const a = atelier();
    a.bloc('plastique', 0, -long * 0.16, 0, l, long * 1.16, 0.0016, teinte, 0.0004);
    if (l < 0.005) a.rond('plastique', 0, 0, 0, 'z', [[0.009, 0], [0.0085, 0.0028], [0, 0.0028]], teinte, 18);
    const o = groupe(finir(a));
    o.position.set(0, y, z);
    return vivant(o, ({ heure }) => { o.rotation.z = -angle(heure); });
  });
  return groupe(finir(c), ...aiguilles);
}

function barre() {
  const c = atelier();
  const h = 1.1;
  c.bloc('metalSombre', 0, 0, 0.012, 0.046, h, 0.024, '#30353b', 0.004);
  for (const y of [0, h - 0.012]) c.bloc('plastique', 0, y, 0.017, 0.05, 0.012, 0.034, '#1c1f23', 0.003);
  c.cable('plastique', [[0, 0.002, 0.014], [0.002, -0.05, 0.01], [0.001, -0.14, 0.006]], 0.0024, '#1c1f23', { segments: 8, cotes: 6 });
  const n = 24;
  const tube = new BoxGeometry(0.034, h - 0.03, 0.012, 1, n, 1);
  const a = atelier();
  a.forme('lumineux', tube, 0, h / 2, 0.028, { uvMonde: false });
  const lueurs = [0, 1, 2, 3].map((i) => [i, h * (0.14 + i * 0.24)]);
  for (const [, y] of lueurs) lueur(a, 0, y, 0.004, 0.62, 0.72, '#ffffff', 1);
  const g = finir(a);
  const couleur = new Color();
  const parties = g.children.map((m) => ({ m, lampe: m.name.endsWith('halo') ? 0.42 : 1.5 }));
  let attente = 0;
  vivant(g, ({ temps, dt, clair }) => {
    attente -= dt;
    if (attente > 0) return;
    attente = 0.05;
    for (const { m, lampe } of parties) {
      const { position, color } = m.geometry.attributes;
      for (let i = 0; i < position.count; i += 1) {
        // Une lueur garde une seule couleur, celle de son centre.
        const y = lampe < 1 ? lueurs[Math.floor(i / 4)][1] : position.getY(i);
        couleur.copy(teinteRGB(y * 0.34 - temps * 0.06)).multiplyScalar(lampe < 1 && clair ? lampe * MUR_CLAIR : lampe);
        color.setXYZ(i, couleur.r, couleur.g, couleur.b);
      }
      color.needsUpdate = true;
    }
  });
  return groupe(finir(c), g);
}

function etagere() {
  const c = atelier();
  c.bloc('bois', 0, 0.172, 0.115, 0.9, 0.028, 0.22, '#c08a52', 0.003);
  for (const s of [-1, 1]) {
    const x = s * 0.31;
    c.bloc('metalSombre', x, 0, 0.004, 0.026, 0.172, 0.006, '#1f2226', 0.001);
    c.bloc('metalSombre', x, 0.165, 0.1, 0.026, 0.006, 0.19, '#1f2226', 0.001);
    c.cable('metalSombre', [[x, 0.012, 0.007], [x, 0.045, 0.05], [x, 0.1, 0.12], [x, 0.164, 0.18]], 0.0055, '#1f2226', { segments: 14, cotes: 8 });
    c.fin(() => { for (const y of [0.03, 0.13]) c.vis(x, y, 0.007, 'z', 0.0045); });
  }
  return finir(c);
}

function flechettes() {
  const c = atelier();
  const y = 0.24;
  const r = 0.228;
  c.rond('mat', 0, y, 0.001, 'z', [[r + 0.004, 0], [r + 0.012, 0.004], [r + 0.012, 0.03], [r + 0.006, 0.036], [r, 0.036]], '#111317', 56);
  c.rond('mat', 0, y, 0.001, 'z', [[r, 0.0355], [0, 0.0355]], '#1d1f23', 40);
  c.forme('imprime', imprimes().disque('cible', r, 64), 0, y, 0.0372, { uvMonde: false });
  // Fil d'acier des secteurs
  for (const k of [0.075, 0.44, 0.49, 0.71, 0.76]) c.forme('metal', new TorusGeometry(r * k, 0.0008, 5, 60), 0, y, 0.0378, { teinte: '#d9dde0', uvMonde: false });
  c.fin(() => {
    for (let i = 0; i < 20; i += 1) {
      const a = ((i + 0.5) / 20) * TAU;
      c.grain('metal', Math.sin(a) * r * 0.418, y + Math.cos(a) * r * 0.418, 0.0378, 0.0011, r * 0.685, 0.0011, '#d9dde0', { rz: -a });
    }
  });
  const dards = [[0.012, 0.006, 0.1, 0.12, '#c8352b'], [-0.034, 0.078, -0.06, -0.1, '#2f74b8'], [0.092, -0.03, 0.16, 0.18, '#e0a92a']].map(([px, py, rx, ry, teinte]) => {
    const d = atelier();
    d.rond('metal', 0, 0, 0, 'z', [[0, -0.004], [0.0011, 0.004], [0.0011, 0.024], [0.0032, 0.027], [0.0036, 0.034], [0.003, 0.036], [0.0036, 0.038], [0.003, 0.04], [0.0036, 0.042], [0.0036, 0.066], [0.0026, 0.072]], '#c9a14b', 12);
    d.rond('plastique', 0, 0, 0.07, 'z', [[0.0025, 0], [0.0021, 0.05], [0, 0.05]], '#1c1f23', 10);
    for (let i = 0; i < 4; i += 1) d.grain('plastique', Math.cos((i * TAU) / 4) * 0.009, Math.sin((i * TAU) / 4) * 0.009, 0.107, i % 2 ? 0.0006 : 0.018, i % 2 ? 0.018 : 0.0006, 0.034, teinte);
    const o = groupe(finir(d));
    o.position.set(px, y + py, 0.032);
    o.rotation.set(rx, ry, 0);
    return o;
  });
  return groupe(finir(c), ...dards);
}

/** Écran mural : ce que gagne l'IA, en direct. */
function ecranControle() {
  const c = atelier();
  const [l, h] = [1.0, 0.58];
  c.bloc('metalSombre', 0, 0.16, 0.012, 0.4, 0.26, 0.024, '#15171a', 0.004);
  c.bloc('plastique', 0, 0, 0.036, l, h, 0.026, '#101215', 0.005);
  c.grain('metal', 0, 0.007, 0.0495, 0.09, 0.0035, 0.0006, '#8d9499');
  c.fin(() => { c.grain('lumineux', l / 2 - 0.03, 0.008, 0.0495, 0.005, 0.0025, 0.0004, '#5dffa0', { force: 2 }); });
  const { toile, texture, plan } = ecran(l - 0.024, h - 0.034, 640, 366);
  plan.position.set(0, h / 2 + 0.006, 0.0494);
  const releves = [];
  let attente = 0;
  const police = 'Barlow, system-ui, sans-serif';
  const peindre = (partie) => {
    const x = toile.getContext('2d');
    const { width: L, height: H } = toile;
    x.fillStyle = '#0b1016';
    x.fillRect(0, 0, L, H);
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    x.fillStyle = '#8fa1b3';
    x.font = `500 22px ${police}`;
    x.fillText('Ton IA gagne', 30, 46);
    x.fillStyle = '#ffffff';
    x.font = `600 66px ${police}`;
    x.fillText(`${nombre(partie.revenu())} €/s`, 28, 110);
    x.textAlign = 'right';
    x.font = `600 28px ${police}`;
    const { etat } = partie;
    [[euros(etat.argent), 'en banque'], [`${nombre(partie.puissance())} TF`, 'de puissance'], [`${etat.contrats.actifs.length}`, etat.contrats.actifs.length > 1 ? 'contrats' : 'contrat']].forEach(([v, t], i) => {
      x.fillStyle = '#ffffff';
      x.fillText(v, L - 158, 50 + i * 34);
      x.save();
      x.textAlign = 'left';
      x.fillStyle = '#8fa1b3';
      x.font = `500 20px ${police}`;
      x.fillText(t, L - 148, 49 + i * 34);
      x.restore();
    });
    // Courbe des deux dernières minutes
    const [x0, y0, lc, hc] = [30, 160, L - 60, H - 196];
    x.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    x.lineWidth = 1.5;
    for (let i = 0; i <= 3; i += 1) {
      x.beginPath();
      x.moveTo(x0, y0 + (hc * i) / 3);
      x.lineTo(x0 + lc, y0 + (hc * i) / 3);
      x.stroke();
    }
    const max = Math.max(0.1, ...releves) * 1.12;
    x.beginPath();
    releves.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](x0 + lc - ((releves.length - 1 - i) * lc) / 59, y0 + hc - (v / max) * hc));
    x.strokeStyle = '#4aa3ff';
    x.lineWidth = 5;
    x.lineJoin = 'round';
    x.stroke();
    if (releves.length > 1) {
      x.lineTo(x0 + lc, y0 + hc);
      x.lineTo(x0 + lc - ((releves.length - 1) * lc) / 59, y0 + hc);
      x.fillStyle = 'rgba(74, 163, 255, 0.18)';
      x.fill();
    }
    x.textAlign = 'left';
    x.fillStyle = '#8fa1b3';
    x.font = `500 18px ${police}`;
    x.fillText(`${entier(partie.charge('appart'))} W dans l’appartement`, 30, H - 12);
    texture.needsUpdate = true;
  };
  return groupe(finir(c), vivant(plan, ({ dt, partie }) => {
    attente -= dt;
    if (attente > 0) return;
    attente = 1;
    if (partie) {
      releves.push(partie.revenu());
      if (releves.length > 60) releves.shift();
      peindre(partie);
    }
  }));
}

function panier() {
  const c = atelier();
  const orange = '#e8622a';
  c.bloc('plastique', 0, 0.17, 0.024, 0.5, 0.35, 0.014, '#f6f7f8', 0.004);
  for (const s of [-1, 1]) c.bloc('metalSombre', s * 0.13, 0.22, 0.009, 0.03, 0.2, 0.018, '#24272c', 0.002);
  const trait = (x, y, l, h) => c.grain('plastique', x, y, 0.0312, l, h, 0.0006, orange);
  for (const s of [-1, 1]) {
    trait(s * 0.241, 0.345, 0.009, 0.34);
    trait(0, 0.345 + s * 0.166, 0.49, 0.009);
    trait(s * 0.075, 0.3, 0.007, 0.115);
    trait(0, 0.3 + s * 0.054, 0.157, 0.007);
  }
  const [y, z, r] = [0.205, 0.172, 0.112];
  c.forme('metal', new TorusGeometry(r, 0.0058, 10, 48), 0, y, z, { rx: DEMI, teinte: orange, uvMonde: false });
  c.bloc('metal', 0, y - 0.02, 0.046, 0.075, 0.032, 0.03, orange, 0.003);
  for (const s of [-1, 1]) c.cable('metal', [[s * 0.026, y - 0.018, 0.05], [s * 0.05, y - 0.02, 0.085], [s * 0.074, y - 0.004, 0.094]], 0.0036, orange, { segments: 10, cotes: 7 });
  // Filet : douze cordes qui se croisent, retenues par de petits crochets
  const n = 12;
  const point = (i, k) => {
    const a = (i / n) * TAU;
    const t = k / 5;
    const q = r * (1 - 0.42 * Math.sin(t * 1.45));
    return [Math.cos(a) * q, y - 0.008 - t * 0.17, z + Math.sin(a) * q];
  };
  for (let i = 0; i < n; i += 1) {
    for (const s of [-0.5, 0.5]) c.cable('mat', [0, 1, 2, 3, 4, 5].map((k) => point(i + (k % 2 ? s : 0), k)), 0.0015, '#f4f4f1', { segments: 15, cotes: 4 });
  }
  c.fin(() => {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU;
      c.cable('metal', [[Math.cos(a) * r, y - 0.003, z + Math.sin(a) * r], [Math.cos(a) * r * 1.01, y - 0.012, z + Math.sin(a) * r * 1.01], [Math.cos(a) * r * 0.97, y - 0.013, z + Math.sin(a) * r * 0.97]], 0.0011, orange, { segments: 5, cotes: 4 });
    }
    for (const s of [-1, 1]) for (const v of [0.235, 0.4]) c.vis(s * 0.13, v, 0.0312, 'z', 0.0045);
  });
  return finir(c);
}

export const MURAUX = {
  eclair,
  neonIA,
  manette,
  affFusee: () => affiche('aff-fusee', 0.5, 0.7, '#2b2f35'),
  affVille: () => affiche('aff-ville', 0.5, 0.7, '#c9975f'),
  affPlan: () => affiche('aff-plan', 0.7, 0.5, '#e9e4da'),
  horloge,
  barre,
  etagere,
  cible: flechettes,
  ecran: ecranControle,
  panier,
};
