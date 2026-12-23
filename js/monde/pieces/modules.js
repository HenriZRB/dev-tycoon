import { CONFIG } from '../../config.js';
import { ACIER, atelier, biseau, coupe, CUIVRE, finir, NOIR, OR, plaque } from './atelier.js';
import { DEBOUT, gamerDebout, GX, STYLE_PRO } from './cartes.js';

/**
 * Cartes dressées sur une palette. Origine au milieu du dessous, face vers +z.
 * Les modules professionnels ont leur propre forme : une pile d'ailettes sous un capot percé.
 */

const DEMI = Math.PI / 2;
/** Où arrivent les câbles : la barre de courant de la palette, vue depuis une carte. */
const BARRE = { y: 0.232, z: -0.112 };

export const MODULE = { l: 0.112, h: 0.272, p: 0.052 };

/** Câbles gainés, du haut de la carte jusqu'à la barre de courant. */
function alimenter(c, haut, z, teintes, leger = false) {
  (leger ? [-0.015, 0.015] : [-0.021, -0.009, 0.009, 0.021]).forEach((x, i) => {
    const y = Math.max(haut + 0.016, BARRE.y + 0.012);
    c.cable('tresse', [[x, haut - 0.012, z], [x, haut + 0.004, z], [x, y, z - 0.022], [x * 0.9, y + 0.003, (z + BARRE.z) / 2], [x * 0.8, BARRE.y + 0.008, BARRE.z + 0.006], [x * 0.8, BARRE.y - 0.004, BARRE.z]], leger ? 0.0056 : 0.0036, teintes[i % 2], { segments: leger ? 7 : 11, cotes: 5, trame: 0.004 });
  });
  c.bloc('plastique', 0, haut - 0.016, z, 0.056, 0.016, 0.011, '#111316', 0.0008);
  // Peigne qui tient les fils ensemble
  c.bloc('plastique', 0, Math.max(haut + 0.016, BARRE.y + 0.012) - 0.0015, (z + BARRE.z) / 2 + 0.004, 0.054, 0.0085, 0.0034, '#1b1e22', 0.0006);
}

/** Percées du capot selon le modèle, dans le bas de la façade. */
function percees(motif) {
  const trous = [];
  if (motif === 'oblique') for (let i = 0; i < 9; i += 1) { const x = -0.05 + i * 0.0104; trous.push([[x, 0.05], [x + 0.0052, 0.05], [x + 0.0152, 0.158], [x + 0.01, 0.158]].map(([a, b]) => [Math.max(-0.047, Math.min(0.047, a)), b]).reverse()); }
  else if (motif === 'large') for (let i = 0; i < 5; i += 1) trous.push(coupe(0.013, 0.112, 0.004, -0.036 + i * 0.018, 0.103).reverse());
  else if (motif === 'double') for (let i = 0; i < 6; i += 1) for (const d of [-1, 1]) trous.push(coupe(0.0036, 0.108, 0.0016, -0.0405 + i * 0.0162 + d * 0.0032, 0.104).reverse());
  else for (let i = 0; i < 7; i += 1) trous.push(coupe(0.0068, 0.11, 0.0032, -0.0405 + i * 0.0135, 0.104).reverse());
  return trous;
}

const MOTIFS = { 5: 'droit', 6: 'double', 7: 'oblique', 12: 'large', 13: 'eau' };

function module(niveau) {
  const { nom } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const s = STYLE_PRO[niveau];
  const { l, h, p } = MODULE;
  const motif = MOTIFS[niveau];
  const c = atelier();
  const zf = p / 2;

  /* Semelle : support, contacts dorés, plaque froide */
  c.bloc('plastique', 0, 0, 0, l - 0.008, 0.013, p - 0.004, NOIR, 0.001);
  for (const z of [-1, 1]) c.grain('metal', 0, 0.0032, z * (p / 2 - 0.0018), l - 0.03, 0.0022, 0.0008, OR);
  c.bloc('brosse', 0, 0.0125, 0, l, 0.0085, p, s.sombre, 0.0008);
  c.grain('metal', 0, 0.0226, 0, l - 0.003, 0.003, p - 0.002, CUIVRE);
  // Leviers de verrouillage, un de chaque côté
  for (const x of [-1, 1]) {
    c.bloc('grain', x * (l / 2 - 0.004), 0.003, zf - 0.0005, 0.0075, 0.024, 0.0042, s.bord, 0.0007);
    c.grain('grain', x * (l / 2 - 0.004), 0.0265, zf + 0.0012, 0.0075, 0.0028, 0.0072, s.bord);
  }

  if (s.eau) {
    /* Bloc à eau : corps plein, hublot où l'eau passe, raccords et tuyaux tressés */
    c.bloc('brosse', 0, 0.024, 0, l, h - 0.036, p, s.coque, 0.0032);
    c.forme('brosse', plaque(coupe(l - 0.012, 0.226, 0.01), 0.002, { biseau: 0.0006, trous: [[0, -0.03, 0.0268]] }), 0, 0.142, zf, { teinte: s.sombre });
    // Rainures fraisées qui partent du hublot
    for (const sx of [-1, 1]) for (const [y0, y1] of [[0.128, 0.182], [0.096, 0.042]]) c.forme('metal', plaque([[sx * 0.0195, y0], [sx * 0.0225, y0], [sx * 0.0385, (y0 + y1) / 2], [sx * 0.0385, y1], [sx * 0.0355, y1], [sx * 0.0355, (y0 + y1) / 2]].sort(() => 0), 0.0005, { biseau: 0 }), 0, 0, zf + 0.002, { teinte: s.bord });
    c.rond('metal', 0, 0.112, zf - 0.001, 'z', [[0.0272, 0], [0.0282, 0.0012], [0.0282, 0.0042], [0.0268, 0.0052], [0.0226, 0.0052], [0.0218, 0.0036], [0.0218, 0.0008], [0, 0.0008]], s.bord, 32);
    c.rond('lumineux', 0, 0.112, zf + 0.0002, 'z', [[0.0215, 0], [0.0215, 0.0006], [0.0186, 0.0006], [0.0186, 0]], s.lueur, 32);
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI * 2; c.grain('metal', Math.cos(a) * 0.0095, 0.112 + Math.sin(a) * 0.0095, zf + 0.0014, 0.0145, 0.0042, 0.0016, '#d9dde0', { rz: a + 0.42 }); }
    c.rond('metal', 0, 0.112, zf + 0.0005, 'z', [[0.0036, 0], [0.0036, 0.0022], [0, 0.003]], s.bord, 12);
    for (const [x, teinte] of [[-0.026, '#3aa0ff'], [0.026, '#ff5a4a']]) {
      c.rond('metal', x, h - 0.0125, -0.004, 'y', [[0.0112, 0], [0.0112, 0.0062], [0.0092, 0.0074], [0.0092, 0.0138], [0.0104, 0.0148], [0.0104, 0.0194], [0.0078, 0.0206]], ACIER, 18);
      c.rond('laque', x, h + 0.0008, -0.004, 'y', [[0.0095, 0], [0.0099, 0.0006], [0.0099, 0.0034], [0.0095, 0.004]], teinte, 18);
      c.cable('tresse', [[x, h + 0.004, -0.004], [x, h + 0.026, -0.007], [x, h + 0.046, -0.034], [x, h + 0.026, -0.071], [x, h - 0.02, BARRE.z + 0.026], [x, h - 0.07, BARRE.z + 0.016]], 0.0068, '#22252a', { segments: 18, cotes: 8, trame: 0.006 });
    }
  } else {
    /* Pile d'ailettes, visible par les fentes, les flancs et le dessus */
    c.lames('metal', 'x', -l / 2 + 0.005, l / 2 - 0.005, 24, [0, 0.142, -0.001], [0.0009, 0.236, p - 0.009], s.clair ? '#c9d0d5' : '#aeb6bc');
    c.grain('grain', 0, 0.142, -p / 2 + 0.0012, l - 0.002, 0.236, 0.0016, s.sombre);
    if (niveau === 5 || niveau === 12) {
      // Caloducs de cuivre qui ressortent des flancs
      for (const sx of [-1, 1]) for (const z of [-0.011, 0.005]) c.cable('metal', [[sx * (l / 2 - 0.014), 0.026, z], [sx * (l / 2 - 0.001), 0.032, z], [sx * (l / 2 + 0.0022), 0.05, z], [sx * (l / 2 + 0.0022), 0.225, z], [sx * (l / 2 - 0.004), 0.242, z]], 0.003, CUIVRE, { segments: 14, cotes: 6 });
    }
    // Capot percé, replié sur les flancs
    c.forme('brosse', plaque(coupe(l, 0.236, 0.007, 0, 0.142), 0.0026, { biseau: 0.0007, trous: percees(motif) }), 0, 0, zf - 0.0012, { teinte: s.coque });
    for (const sx of [-1, 1]) c.bloc('brosse', sx * (l / 2 - 0.0008), 0.032, zf - 0.0075, 0.0018, 0.22, 0.0125, s.coque, 0.0004);
  }

  /* Haut de la façade : plaque du nom, filet, mémoire, ligne de lumière */
  const y0 = s.eau ? 0.214 : 0.206;
  const relief = zf + (s.eau ? 0.0021 : 0.0014);
  if (!s.eau) {
    c.forme('brosse', plaque(coupe(l - 0.014, 0.062, 0.005), 0.0014, { biseau: 0.0005 }), 0, y0 + 0.018, zf + 0.0012, { teinte: s.coque });
    c.forme('metal', plaque(coupe(l - 0.018, 0.058, 0.0042), 0.0003, { biseau: 0, trous: [coupe(l - 0.0204, 0.0556, 0.0036).reverse()] }), 0, y0 + 0.018, zf + 0.0026, { teinte: s.bord });
  }
  const zt = s.eau ? relief + 0.0002 : zf + 0.0031;
  c.etiqueter(`face-${nom}`, { h: 0.031 }, 0, y0 + 0.026, zt, { teinte: s.texte });
  c.etiqueter(`mem-${nom}`, { h: 0.0098 }, 0, y0 + 0.0025, zt, { teinte: s.texte });
  if (!s.eau) {
    c.bloc('grain', 0, 0.1735, zf + 0.0012, l - 0.02, 0.0072, 0.0022, NOIR, 0.0006);
    c.grain('lumineux', 0, 0.1771, zf + 0.0024, l - 0.026, 0.0026, 0.001, s.lueur);
  } else c.grain('lumineux', 0, 0.194, relief + 0.0002, l - 0.034, 0.0022, 0.0008, s.lueur);
  c.fin(() => {
    for (const x of [-1, 1]) for (const y of [0.036, 0.25]) c.vis(x * (l / 2 - 0.0085), y, s.eau ? relief : zf + 0.0014, 'z', 0.0026, s.bord, { segments: 6 });
    for (const x of [-1, 1]) for (let i = 0; i < 7; i += 1) c.grain('mat', x * (l / 2 + 0.0004), 0.06 + i * 0.022, zf - 0.0075, 0.0002, 0.012, 0.0042, '#0b0c0e');
  });

  /* Dessus : plaque, nom gravé lisible d'en haut, anse */
  if (!s.eau) {
    c.bloc('brosse', 0, 0.2585, 0, l - 0.004, 0.0062, p - 0.005, s.coque, 0.0009);
    c.etiqueter(`face-${nom}`, { h: 0.017 }, 0, 0.2649, 0.0085, { rx: -DEMI, teinte: s.texte });
    c.cable('metal', [[-0.034, 0.2635, -0.0125], [-0.034, 0.272, -0.0125], [-0.029, 0.2765, -0.0125], [0.029, 0.2765, -0.0125], [0.034, 0.272, -0.0125], [0.034, 0.2635, -0.0125]], 0.0021, s.bord, { segments: 16, cotes: 5 });
    alimenter(c, h - 0.004, -p / 2 - 0.0045, ['#17191c', s.bord]);
  } else c.bloc('brosse', 0, 0.2585, 0, l - 0.006, 0.0036, p - 0.006, s.sombre, 0.0008);
  return finir(c);
}

/** Carte prête à poser sur une palette. « voisine » : version plus simple, pour les tours d'à côté. */
export function carteDebout(niveau, voisine = false) {
  if (CONFIG.pieces.carteGraphique.modeles[niveau].pro) return module(niveau);
  const g = GX[niveau];
  const groupe = gamerDebout(niveau, voisine ? 2 : 1);
  const [l, h, p] = [g.p * DEBOUT, g.l * DEBOUT, g.e * DEBOUT];
  const c = atelier();
  // Berceau d'acier qui tient la carte par le bas
  c.bloc('metal', 0, 0, 0, l * 0.82, 0.006, p + 0.004, '#8d959c', 0.0006);
  for (const z of [-1, 1]) c.bloc('metal', 0, 0, z * (p / 2 + 0.0016), l * 0.5, 0.014, 0.0014, '#9aa2a9', 0.0004);
  alimenter(c, h, -p * 0.24, g.blanc ? ['#e6eaec', '#c3cace'] : ['#17191c', g.lueur ? '#3a4047' : '#24272b'], voisine);
  groupe.add(...finir(c).children);
  return groupe;
}

/** De loin, un bloc avec sa face imprimée et sa lumière. */
export function carteLoin(niveau) {
  const { nom, pro } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const c = atelier();
  const g = pro ? null : GX[niveau];
  const [l, h, p] = pro ? [MODULE.l, MODULE.h, MODULE.p] : [g.p * DEBOUT, g.l * DEBOUT, g.e * DEBOUT];
  const s = pro ? STYLE_PRO[niveau] : { coque: g.coque, lueur: g.lueur };
  c.forme(pro ? 'metal' : 'plastique', biseau(l, h, p, 0.004), 0, h / 2, 0, { teinte: s.coque });
  c.etiqueter(`loin-${nom}`, { l: l * 0.97, h: h * 0.97 }, 0, h / 2, p / 2 + 0.0012);
  if (s.lueur) c.grain('lumineux', 0, pro ? 0.177 : h - 0.006, p / 2 + 0.0016, l * 0.78, 0.0036, 0.001, s.lueur);
  return finir(c);
}
