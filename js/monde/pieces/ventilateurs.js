import { BufferGeometry, Float32BufferAttribute, Group, Shape, Vector2 } from '../../lib/three.js';
import { ACIER, anneauRGB, atelier, finir, plaque } from './atelier.js';

/** Hélices et ventilateurs de 12 cm. Axe de rotation z, air soufflé vers -z, face visible vers +z. */

const TAU = Math.PI * 2;

/** Pales profilées, courbées et légèrement vrillées. */
export function helice(rayon, nombre, { moyeu = 0.36, corde = 0.8, hauteur = 0.34, balayage = 0.5, bout = 0.965, finesse = 6 } = {}) {
  const positions = [];
  const indices = [];
  const R = finesse;
  const C = 4;
  for (let b = 0; b < nombre; b += 1) {
    const debut = positions.length / 3;
    for (let i = 0; i <= R; i += 1) {
      const t = i / R;
      const r = rayon * (moyeu * 0.92 + (bout - moyeu * 0.92) * t);
      const large = (TAU / nombre) * corde * (0.82 + 0.3 * Math.sin(t * Math.PI));
      for (let j = 0; j <= C; j += 1) {
        const s = j / C - 0.5;
        const a = (b / nombre) * TAU + s * large + balayage * t * t;
        const bombe = (0.25 - s * s) * 0.32;
        const z = rayon * hauteur * (s * (1.05 - 0.45 * t) + bombe);
        positions.push(Math.cos(a) * r, Math.sin(a) * r, z);
      }
    }
    for (let i = 0; i < R; i += 1) {
      for (let j = 0; j < C; j += 1) {
        const p = debut + i * (C + 1) + j;
        indices.push(p, p + C + 1, p + 1, p + 1, p + C + 1, p + C + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const reserve = new Map();

/** Hélice prête à tourner. Deux hélices pareilles partagent leur forme : elles se dessinent alors ensemble. */
export function rotor(rayon, options = {}) {
  const cle = JSON.stringify([rayon, options]);
  if (!reserve.has(cle)) reserve.set(cle, faconner(rayon, options));
  return reserve.get(cle).clone();
}

/** « anneau » relie le bout des pales, comme sur les cartes graphiques récentes. */
function faconner(rayon, { teinte = '#22262b', nombre = 9, logo = null, anneau = false, segments = 28, ...forme }) {
  const c = atelier();
  const m = rayon * (forme.moyeu ?? 0.36);
  c.forme('pale', helice(rayon, nombre, { ...forme, bout: anneau ? 0.955 : 0.968 }), 0, 0, 0, { teinte });
  const z = rayon * 0.17;
  c.rond('plastique', 0, 0, 0, 'z', [[m * 0.98, -z], [m, -z * 0.6], [m, z * 0.72], [m * 0.95, z * 0.94], [m * 0.86, z], [0, z]], teinte, segments);
  if (logo) c.rond('metal', 0, 0, 0, 'z', [[m * 0.8, z * 0.98], [m * 0.8, z * 1.08], [m * 0.74, z * 1.12], [0, z * 1.12]], logo, segments);
  if (anneau) c.rond('plastique', 0, 0, 0, 'z', [[rayon * 0.955, -z * 0.9], [rayon * 0.985, -z * 0.9], [rayon * 0.985, z * 0.8], [rayon * 0.955, z * 0.8], [rayon * 0.955, -z * 0.9]], teinte, segments + 16);
  const g = finir(c);
  g.userData.tourne = true;
  return g;
}

/** Carré aux coins ronds, en peu de points. */
export function carre(cote, r, haut = cote) {
  const [x, y] = [cote / 2 - r, haut / 2 - r];
  const points = [];
  for (const [k, sx, sy] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]]) {
    for (let i = 0; i <= 4; i += 1) {
      const a = ((k + i / 4) * Math.PI) / 2;
      points.push([sx * x + r * Math.cos(a), sy * y + r * Math.sin(a)]);
    }
  }
  return points;
}

/**
 * Quatre gammes : 0 noir simple, 1 noir à anneau lumineux, 2 blanc haut de gamme, 3 noir à pales de cuivre.
 * « arriere » : dos soigné, pour les ventilateurs qu'on tient en main.
 */
const GAMMES = [
  { cadre: '#24282d', corps: '#1a1d21', pale: '#3b4148', patin: '#14161a', vis: '#737a81', pales: 9, corde: 0.72, pastille: 'moyeu-sombre', gaine: '#17191c' },
  { cadre: '#1f2227', corps: '#17191d', pale: '#b9c4cc', patin: '#0f1114', vis: '#8b9299', pales: 9, corde: 0.74, pastille: 'moyeu-sombre', gaine: '#17191c' },
  { cadre: '#eceeef', corps: '#dfe3e5', pale: '#cfd6db', patin: '#3a4047', vis: ACIER, pales: 9, corde: 0.78, pastille: 'moyeu-clair', gaine: '#e6e9eb' },
  { cadre: '#15171a', corps: '#101214', pale: '#c08c4e', patin: '#0b0c0e', vis: '#d9ab58', pales: 11, corde: 0.7, pastille: 'moyeu-cuivre', gaine: '#17191c' },
];

export function ventilateur(cote, { niveau = 0, rgb = false, couleur = null, sens = 1, arriere = false, cable = false } = {}) {
  const s = GAMMES[niveau];
  const e = cote * 0.21;
  const r = cote * 0.468;
  const coin = cote * 0.4375;
  const c = atelier();
  const trous = [[0, 0, r]];
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) trous.push([dx * coin, dy * coin, cote * 0.0185]);
  // Deux brides percées, un conduit rond et ses renforts de coin
  c.forme('grain', plaque(carre(cote, cote * 0.075), e * 0.17, { biseau: 0.0007, trous, segments: 22 }), 0, 0, e * 0.33, { teinte: s.cadre });
  c.forme('grain', plaque(carre(cote, cote * 0.075), e * 0.15, { biseau: 0, trous: [[0, 0, r]], segments: 14 }), 0, 0, -e / 2, { teinte: s.cadre });
  c.rond('grain', 0, 0, 0, 'z', [[cote * 0.4935, -e * 0.36], [cote * 0.4935, e * 0.34]], s.corps, 40);
  c.rond('grain', 0, 0, 0, 'z', [[r * 1.002, e * 0.34], [r * 1.002, -e * 0.46]], s.corps, 40);
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      c.rond('grain', dx * coin, dy * coin, -e * 0.36, 'z', [[cote * 0.034, 0], [cote * 0.034, e * 0.7]], s.corps, 10);
      // Patin souple dans le coin, puis la vis
      const f = new Shape([[0.496, 0.43], [0.496, 0.27], [0.45, 0.25], [0.25, 0.45], [0.27, 0.496], [0.43, 0.496]].map(([a, b]) => new Vector2(a * cote * dx, b * cote * dy)));
      const patin = plaque(f, e * 0.07, { biseau: 0.0005, trous: [[dx * coin, dy * coin, cote * 0.03]] });
      c.forme('mat', patin, 0, 0, e * 0.49, { teinte: s.patin });
      c.fin(() => c.vis(dx * coin, dy * coin, e * 0.44, 'z', cote * 0.023, s.vis, { segments: 9 }));
    }
  }
  // Bras arrière et moteur
  const bras = niveau >= 2 ? 5 : 4;
  for (let i = 0; i < bras; i += 1) {
    const a = (i / bras) * TAU + 0.35;
    c.boite('grain', Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66 - cote * 0.011, -e * 0.43, r * 0.72, cote * 0.022, e * 0.12, { teinte: s.corps, rz: a + 0.22, solide: false });
  }
  c.rond('grain', 0, 0, -e * 0.5, 'z', [[0, 0], [r * 0.34, 0], [r * 0.37, e * 0.05], [r * 0.37, e * 0.22]], s.corps, 24);
  if (arriere) c.imprimer('serie-1', { h: r * 0.24 }, 0, 0, -e * 0.505, { ry: Math.PI });
  if (cable) {
    const y = -cote * 0.36;
    c.cable('mat', [[r * 0.2, -r * 0.3, -e * 0.4], [cote * 0.3, y, -e * 0.42], [cote * 0.47, y * 1.06, -e * 0.3], [cote * 0.52, y * 1.2, 0], [cote * 0.5, y * 1.5, e * 0.3], [cote * 0.42, y * 1.62, e * 0.5]], cote * 0.012, s.gaine, { segments: 22, cotes: 6 });
    c.bloc('plastique', cote * 0.385, y * 1.65 - cote * 0.018, e * 0.52, cote * 0.075, cote * 0.036, cote * 0.05, '#101214', 0.0006, { rz: 0.3 });
  }
  // Lumière : un anneau diffusant dans la bride avant
  for (const face of [1, -1]) {
    if (rgb) c.forme('lumineux', anneauRGB(r * 1.012, cote * 0.0085, 1), 0, 0, e * 0.482 * face, { couleurs: true });
    else if (couleur) c.rond('lumineux', 0, 0, e * 0.47 * face, face > 0 ? 'z' : '-z', [[r * 1.03, 0], [r * 1.02, e * 0.05], [r * 0.99, e * 0.05], [r * 0.985, 0]], couleur, 48);
  }
  // La pastille ne tourne pas, mais elle n'est faite que de cercles : on n'y voit que du feu.
  c.imprimer(s.pastille, { h: r * 0.62 }, 0, 0, r * 0.2);
  const g = finir(c);
  const h = rotor(r, { teinte: s.pale, nombre: s.pales, corde: s.corde, moyeu: 0.37, balayage: 0.62 });
  h.userData.vitesse = 9 * sens;
  g.add(h);
  return g;
}

export const LUEUR_VENTILO = [null, '#7d6bff', '#5fe0ff', '#ffb35c'];

/** Trio : empilé en main, aligné en façade une fois monté. */
export function trio(niveau, monte = false) {
  const g = new Group();
  for (let i = 0; i < 3; i += 1) {
    const v = ventilateur(0.12, { niveau, rgb: niveau === 1, couleur: niveau >= 2 ? LUEUR_VENTILO[niveau] : null, arriere: !monte, cable: !monte });
    if (monte) {
      v.position.set(0, 0.123 * (i - 1), 0);
      v.rotation.y = Math.PI / 2;
    } else {
      v.position.set((i - 1) * 0.03, (i - 1) * 0.012, (i - 1) * 0.034);
      v.rotation.z = (i - 1) * 0.1;
    }
    g.add(v);
  }
  return g;
}
