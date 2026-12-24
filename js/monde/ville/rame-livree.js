import { CanvasTexture, SRGBColorSpace } from '../../lib/three.js';
import { hasard } from './batiments.js';

/**
 * Livrée du métro : les flancs et le nez de la rame, dessinés en mètres sur une seule image.
 * La transparence de l'image ne perce rien : elle dit où il y a une vitre, éclairée de l'intérieur (voir rame.js).
 */

const [L, H] = [2048, 512];
/** Ce que couvre chaque dessin : [x, y, largeur, hauteur] en pixels, et sa largeur en mètres. */
const CASES = {
  voiture: { px: [0, 0, 1480, 256], metres: 13.5 },
  motrice: { px: [0, 256, 1480, 256], metres: 13.5 },
  nez: { px: [1484, 0, 564, 256], metres: 4.7 },
  numero: { px: [1484, 260, 128, 128], metres: 0.5 },
};
/** Bas et haut des flancs, en mètres au-dessus du rail. */
export const FLANC = { bas: 0.42, haut: 2.92 };
/** Milieu des portes, d'un bout à l'autre de la voiture. */
const PORTES = { voiture: [-4.4, 0, 4.4], motrice: [-4.9, -1.1, 2.7] };

const BLEU = '#1f6f76';
const FONCE = '#16565d';
const CREME = '#efe6d2';
const SAFRAN = '#eaa233';
const NOIR = '#14181b';
const PEAUX = ['#f2c9a8', '#d39c74', '#b57a52', '#8a5636', '#6b4029'];
const HABITS = ['#7d2f2a', '#2f5663', '#b98634', '#4d5b7c', '#5d6f4d', '#6d4a63', '#3b4048', '#c9bfa9'];
const CHEVEUX = ['#241915', '#4a3122', '#7a5230', '#8a8580', '#1c1a1c'];

/** Position dans l'image d'un point d'un dessin. u, v de 0 à 1, v vers le haut. */
export function dansImage(nom, u, v) {
  const [x, y, l, h] = CASES[nom].px;
  // Un demi-pixel de marge : les voisins ne débordent pas.
  return [(x + 1 + u * (l - 2)) / L, 1 - (y + 1 + (1 - v) * (h - 2)) / H];
}
/** Largeur en mètres du nez déroulé. */
export const NEZ = CASES.nez.metres;
/** Point blanc et opaque : pour tout ce qui n'a que sa couleur. */
export const BLANC = [(1484 + 200) / L, 1 - 400 / H];

const arrondi = (x, x0, y0, l, h, r) => {
  x.beginPath();
  x.roundRect(x0, y0, l, h, r);
};

/** Texte posé en un point du dessin, taille en pixels : les très petites lettres se dessinent mal en mètres. */
function ecrire(x, texte, px, py, taille, teinte) {
  const { a, d, e, f } = x.getTransform();
  x.save();
  x.setTransform(1, 0, 0, 1, a * px + e, d * py + f);
  x.fillStyle = teinte;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `700 ${taille}px Barlow, sans-serif`;
  x.fillText(texte, 0, 1);
  x.restore();
}

/** Une personne derrière la vitre, coupée à la taille. y : hauteur des épaules. */
function voyageur(x, r, cx, y) {
  const tirer = (liste) => liste[Math.floor(r() * liste.length)];
  const k = 0.94 + r() * 0.12;
  x.fillStyle = tirer(HABITS);
  x.beginPath();
  x.moveTo(cx - 0.23 * k, 1.2);
  x.quadraticCurveTo(cx - 0.24 * k, y, cx - 0.09, y + 0.03);
  x.lineTo(cx + 0.09, y + 0.03);
  x.quadraticCurveTo(cx + 0.24 * k, y, cx + 0.23 * k, 1.2);
  x.fill();
  x.fillStyle = tirer(PEAUX);
  x.fillRect(cx - 0.04, y, 0.08, 0.1);
  x.beginPath();
  x.ellipse(cx, y + 0.17, 0.085, 0.112, 0, 0, 7);
  x.fill();
  const long = r() < 0.4;
  x.fillStyle = tirer(CHEVEUX);
  x.beginPath();
  x.ellipse(cx + (r() - 0.5) * 0.02, y + 0.215, 0.1, 0.085, 0, 0, 7);
  x.fill();
  if (long) for (const s of [-1, 1]) x.fillRect(cx + s * 0.085 - 0.025, y + 0.02, 0.05, 0.2);
}

/** Peint une vitre et ce qu'on voit derrière, puis la marque comme transparente. tracer : son contour. */
function vitre(x, tracer, peindre) {
  x.save();
  tracer();
  x.clip();
  peindre();
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = 'rgba(0, 0, 0, 0.5)';
  x.fillRect(-20, -5, 40, 12);
  x.restore();
}

/** L'intérieur : plafond lumineux, vitres d'en face, dossiers, barres et voyageurs, de x0 à x1. */
function interieur(x, r, x0, x1, monde, debout = false) {
  const g = x.createLinearGradient(0, 1.2, 0, 2.45);
  g.addColorStop(0, '#8d7a62');
  g.addColorStop(0.55, '#d8c6a2');
  g.addColorStop(0.86, '#fff0cc');
  g.addColorStop(1, '#fffaf0');
  x.fillStyle = g;
  x.fillRect(x0, 1.1, x1 - x0, 1.4);
  x.fillStyle = 'rgba(58, 72, 84, 0.75)';
  for (let p = x0 + 0.1; p < x1 - 0.3; p += 1.15) x.fillRect(p, 1.62, Math.min(0.98, x1 - p - 0.1), 0.56);
  if (!debout) for (let p = x0 + 0.05; p < x1 - 0.2; p += 0.52) {
    x.fillStyle = p % 1.04 < 0.52 ? '#9a4336' : '#8a3a30';
    arrondi(x, p, 1.1, 0.47, 0.62, 0.08);
    x.fill();
  }
  x.fillStyle = '#c9c4b8';
  for (let p = x0 + 0.42; p < x1; p += 1.36) x.fillRect(p, 1.1, 0.035, 1.35);
  for (let p = x0 + 0.2; p < x1 - 0.1; p += debout ? 0.34 : 0.4) if (r() < monde) voyageur(x, r, p + (r() - 0.5) * 0.12, debout || r() < 0.25 ? 1.84 + r() * 0.1 : 1.56 + r() * 0.07);
}

function porte(x, r, centre) {
  const [l, bas, haut] = [1.44, 0.68, 2.62];
  x.fillStyle = '#8a5f1f';
  x.fillRect(centre - l / 2 - 0.035, bas - 0.02, l + 0.07, haut - bas + 0.05);
  for (const s of [-1, 1]) {
    const x0 = centre + (s < 0 ? -l / 2 : 0.012);
    const large = l / 2 - 0.012;
    const g = x.createLinearGradient(0, bas, 0, haut);
    g.addColorStop(0, '#c98422');
    g.addColorStop(0.4, SAFRAN);
    g.addColorStop(1, '#f2b04a');
    x.fillStyle = g;
    x.fillRect(x0, bas, large, haut - bas);
    x.fillStyle = NOIR;
    arrondi(x, x0 + 0.075, 1.24, large - 0.15, 1.2, 0.1);
    x.fill();
    vitre(x, () => arrondi(x, x0 + 0.105, 1.27, large - 0.21, 1.14, 0.08), () => interieur(x, r, x0, x0 + large, 0.45, true));
  }
  // Voyant au-dessus de la porte
  x.fillStyle = '#d8432e';
  x.fillRect(centre - 0.09, haut + 0.05, 0.18, 0.045);
}

function flanc(x, nom, graine) {
  const r = hasard(graine);
  const demi = CASES[nom].metres / 2;
  const tout = (y0, y1, teinte) => {
    x.fillStyle = teinte;
    x.fillRect(-demi - 0.1, y0, demi * 2 + 0.2, y1 - y0);
  };
  const g = x.createLinearGradient(0, 0.6, 0, 1.45);
  g.addColorStop(0, FONCE);
  g.addColorStop(1, BLEU);
  tout(FLANC.bas, FLANC.haut, g);
  // Bas de caisse : trappes et ouïes
  tout(FLANC.bas - 0.05, 0.64, '#2a3033');
  x.fillStyle = '#1b2023';
  for (let p = -demi + 0.3; p < demi - 0.8; p += 1.12) {
    x.fillRect(p, 0.45, 0.02, 0.18);
    if (r() < 0.45) for (let k = 0; k < 5; k += 1) x.fillRect(p + 0.2, 0.47 + k * 0.03, 0.62, 0.014);
  }
  // Filets, joints de tôle, et le bandeau des vitres
  tout(1.37, 1.42, CREME);
  tout(2.7, 2.735, CREME);
  x.fillStyle = 'rgba(8, 40, 44, 0.5)';
  for (let p = -demi + 1.1; p < demi; p += 1.5) x.fillRect(p, 0.66, 0.012, 0.7);
  const portes = PORTES[nom];
  const bout = nom === 'motrice' ? 4.35 : demi - 0.28;
  x.fillStyle = NOIR;
  arrondi(x, -demi + 0.28, 1.5, bout + demi - 0.28, 0.98, 0.16);
  x.fill();
  const bords = [-demi + 0.28, ...portes.flatMap((p) => [p - 0.78, p + 0.78]), bout];
  for (let i = 0; i < bords.length; i += 2) {
    const [a, b] = [bords[i] + 0.06, bords[i + 1] - 0.06];
    const n = Math.max(1, Math.round((b - a) / 1.35));
    const l = (b - a) / n;
    if (b - a < 0.4) continue;
    for (let k = 0; k < n; k += 1) {
      const x0 = a + k * l + 0.025;
      vitre(x, () => arrondi(x, x0, 1.56, l - 0.05, 0.86, 0.09), () => interieur(x, r, x0, x0 + l - 0.05, 0.55));
    }
  }
  for (const p of portes) porte(x, r, p);
  if (nom === 'motrice') {
    // Porte de la cabine
    x.strokeStyle = 'rgba(8, 40, 44, 0.7)';
    x.lineWidth = 0.018;
    x.strokeRect(4.42, 0.68, 0.62, 1.96);
    x.fillStyle = CREME;
    x.fillRect(4.5, 1.12, 0.05, 0.16);
  }
}

/** Le nez, déroulé d'un flanc à l'autre : x = 0 est le milieu du pare-brise. */
function nez(x) {
  const r = hasard(29);
  const g = x.createLinearGradient(0, 0.6, 0, 1.45);
  g.addColorStop(0, FONCE);
  g.addColorStop(1, BLEU);
  x.fillStyle = g;
  x.fillRect(-2.4, FLANC.bas - 0.05, 4.8, 2.7);
  x.fillStyle = '#2a3033';
  x.fillRect(-2.4, FLANC.bas - 0.05, 4.8, 0.27);
  x.fillStyle = CREME;
  x.fillRect(-2.4, 1.37, 4.8, 0.05);
  x.fillRect(-2.4, 2.7, 4.8, 0.035);
  // Bande claire qui s'élargit vers le milieu, sous le pare-brise
  x.fillStyle = SAFRAN;
  x.beginPath();
  x.moveTo(-1.5, 1.37);
  x.quadraticCurveTo(-0.8, 0.98, 0, 0.92);
  x.quadraticCurveTo(0.8, 0.98, 1.5, 1.37);
  x.fill();
  // Masque noir et pare-brise
  x.fillStyle = NOIR;
  arrondi(x, -1.24, 1.42, 2.48, 1.34, 0.24);
  x.fill();
  vitre(x, () => arrondi(x, -1.12, 1.54, 2.24, 0.84, 0.14), () => {
    const fond = x.createLinearGradient(0, 1.5, 0, 2.4);
    fond.addColorStop(0, '#2b3338');
    fond.addColorStop(1, '#50493c');
    x.fillStyle = fond;
    x.fillRect(-1.2, 1.4, 2.4, 1.1);
    x.fillStyle = '#3d464c';
    x.fillRect(-1.2, 1.5, 2.4, 0.16);
    voyageur(x, r, -0.42, 1.74);
  });
  // Girouette : la destination en points orange
  vitre(x, () => arrondi(x, -0.66, 2.46, 1.32, 0.2, 0.03), () => {
    x.fillStyle = '#1a1206';
    x.fillRect(-0.7, 2.4, 1.4, 0.3);
    ecrire(x, 'GRAND LAC', 0, 2.555, 17, '#ffb43a');
  });
  // Essuie-glace, vitres de côté, attelage
  x.strokeStyle = '#0a0c0d';
  x.lineWidth = 0.03;
  x.beginPath();
  x.moveTo(0.18, 1.5);
  x.lineTo(0.62, 2.18);
  x.stroke();
  for (const s of [-1, 1]) {
    x.fillStyle = NOIR;
    arrondi(x, s * 1.76 - 0.27, 1.5, 0.54, 0.98, 0.12);
    x.fill();
    vitre(x, () => arrondi(x, s * 1.76 - 0.22, 1.56, 0.44, 0.86, 0.09), () => {
      x.fillStyle = '#5a5244';
      x.fillRect(s * 1.76 - 0.3, 1.4, 0.6, 1.1);
    });
  }
  x.fillStyle = '#15181a';
  arrondi(x, -0.3, 0.4, 0.6, 0.28, 0.06);
  x.fill();
}

let texture = null;

export function livree() {
  if (texture) return texture;
  const c = document.createElement('canvas');
  c.width = L;
  c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, L, H);
  // Chaque dessin se fait en mètres, y vers le haut, x = 0 au milieu.
  const dans = (nom, dessiner) => {
    const { px: [x0, y0, l, h], metres } = CASES[nom];
    x.save();
    x.beginPath();
    x.rect(x0, y0, l, h);
    x.clip();
    const ky = h / (FLANC.haut - FLANC.bas);
    x.transform(l / metres, 0, 0, -ky, x0 + l / 2, y0 + FLANC.haut * ky);
    dessiner();
    x.restore();
  };
  dans('voiture', () => flanc(x, 'voiture', 11));
  dans('motrice', () => flanc(x, 'motrice', 23));
  dans('nez', () => nez(x));
  {
    // Le numéro de la ligne, dans son rond
    const { px: [x0, y0, l] } = CASES.numero;
    x.fillStyle = CREME;
    x.fillRect(x0, y0, l, l);
    x.fillStyle = FONCE;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '700 92px Barlow, sans-serif';
    x.fillText('4', x0 + l / 2, y0 + l / 2 + 6);
  }
  texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
