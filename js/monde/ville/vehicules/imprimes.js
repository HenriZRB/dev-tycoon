import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from '../../../lib/three.js';

/** Planche des choses imprimées sur les véhicules : plaques, lanterne de taxi, logos, écran de bord. */

const L = 1024;
const H = 512;
/** [x, y, largeur, hauteur] en pixels. Le coin en haut à gauche reste blanc : il sert à tout ce qui n'est pas imprimé. */
const CASES = {
  plaque: [16, 16, 312, 66],
  vignette: [16, 440, 60, 60],
  ecran: [96, 440, 108, 60],
  taxi: [360, 16, 240, 66],
  livree: [360, 100, 640, 200],
};
/** Les plaques se suivent vers le bas : chaque voiture lit la sienne. */
export const PLAQUES = ['GK-482-RT', 'FX-107-LB', 'HA-935-MQ', 'EV-260-CN', 'GR-718-DK', 'HB-041-ZP'];
export const PAS_PLAQUE = 68 / H;

let texture = null;

export function planche() {
  if (texture) return texture;
  const c = document.createElement('canvas');
  c.width = L;
  c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, L, H);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  PLAQUES.forEach((numero, i) => {
    const [px, py, l, h] = [CASES.plaque[0], CASES.plaque[1] + i * 68, CASES.plaque[2], CASES.plaque[3]];
    x.fillStyle = '#f2f2ee';
    x.fillRect(px, py, l, h);
    x.fillStyle = '#1e4fa3';
    x.fillRect(px, py, 28, h);
    x.fillRect(px + l - 28, py, 28, h);
    x.fillStyle = '#ffffff';
    x.font = '600 20px Barlow, sans-serif';
    x.fillText('F', px + 14, py + 50);
    x.fillStyle = '#f7d038';
    for (let k = 0; k < 12; k += 1) x.fillRect(px + 13 + Math.cos((k * Math.PI) / 6) * 8, py + 19 + Math.sin((k * Math.PI) / 6) * 8, 2, 2);
    x.fillStyle = '#15171a';
    x.font = '600 47px Barlow, sans-serif';
    x.fillText(numero, px + l / 2, py + h / 2 + 3);
    x.strokeStyle = '#3a3d40';
    x.lineWidth = 2;
    x.strokeRect(px + 1, py + 1, l - 2, h - 2);
  });
  {
    const [px, py, l] = CASES.vignette;
    x.fillStyle = '#5b9a3c';
    x.beginPath();
    x.arc(px + l / 2, py + l / 2, l / 2 - 1, 0, 7);
    x.fill();
    x.fillStyle = '#ffffff';
    x.font = '600 34px Barlow, sans-serif';
    x.fillText('1', px + l / 2, py + l / 2 + 2);
  }
  {
    const [px, py, l, h] = CASES.ecran;
    x.fillStyle = '#10161d';
    x.fillRect(px, py, l, h);
    x.strokeStyle = '#4aa3e8';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(px + 12, py + h);
    x.bezierCurveTo(px + 30, py + 20, px + 60, py + 60, px + 74, py);
    x.stroke();
    x.fillStyle = '#e8eef4';
    x.font = '500 15px Barlow, sans-serif';
    x.fillText('18°', px + l - 18, py + 14);
  }
  {
    const [px, py, l, h] = CASES.taxi;
    x.fillStyle = '#fbfaf5';
    x.fillRect(px, py, l, h);
    x.fillStyle = '#16181b';
    x.font = '600 56px Barlow, sans-serif';
    x.fillText('TAXI', px + l / 2, py + h / 2 + 4);
  }
  {
    // Livrée du livreur : trois bandes et le nom
    const [px, py, l, h] = CASES.livree;
    x.fillStyle = '#ffffff';
    x.fillRect(px, py, l, h);
    x.save();
    x.beginPath();
    x.rect(px, py, l, h);
    x.clip();
    ['#e2583e', '#efb54a', '#2f7f86'].forEach((teinte, i) => {
      x.fillStyle = teinte;
      x.beginPath();
      x.moveTo(px + 30 + i * 34, py + h);
      x.lineTo(px + 90 + i * 34, py);
      x.lineTo(px + 116 + i * 34, py);
      x.lineTo(px + 56 + i * 34, py + h);
      x.fill();
    });
    x.restore();
    x.textAlign = 'left';
    x.fillStyle = '#1d2024';
    x.font = '600 92px Barlow, sans-serif';
    x.fillText('vite livré', px + 226, py + 82);
    x.fillStyle = '#5b6167';
    x.font = '500 34px Barlow, sans-serif';
    x.fillText('chez toi avant la fin du café', px + 228, py + 150);
    x.textAlign = 'center';
  }
  texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Panneau montrant une case de la planche. taille : { l } ou { h } en mètres. parts : en combien de morceaux le découper. */
export function plan(cle, taille, parts = [1, 1]) {
  const [px, py, l, h] = CASES[cle];
  const large = taille.l ?? (taille.h * l) / h;
  const g = new PlaneGeometry(large, taille.h ?? (large * h) / l, ...parts);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (px + uv.getX(i) * l) / L, 1 - (py + (1 - uv.getY(i)) * h) / H);
  return g;
}
