import { suite } from './dessins.js';

/** Dessins des modules : puces, galettes de silicium, guides d'onde et avertissements. */

const TAU = Math.PI * 2;

/** Le plan d'une grosse puce : des blocs irisés, un nid de pistes. */
export function puce(x, l, h) {
  const g = x.createLinearGradient(0, 0, l, h);
  [[0, '#7fd0e6'], [0.3, '#b8a6f0'], [0.55, '#f0b9d6'], [0.8, '#f3dfa0'], [1, '#9fe0c4']].forEach(([t, c]) => g.addColorStop(t, c));
  x.fillStyle = g;
  x.fillRect(0, 0, l, h);
  const r = suite(500);
  for (let j = 0; j < 10; j += 1) for (let i = 0; i < 8; i += 1) {
    const [px, py, a, b] = [(i * l) / 8 + 1.5, (j * h) / 10 + 1.5, l / 8 - 3, h / 10 - 3];
    x.fillStyle = `rgba(${40 + r() * 60}, ${50 + r() * 70}, ${90 + r() * 90}, ${0.16 + r() * 0.34})`;
    x.fillRect(px, py, a, b);
    x.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    x.lineWidth = 1;
    for (let k = 1; k < 4; k += 1) x.strokeRect(px + 2, py + (k * b) / 4, a - 4, 0.1);
  }
}

/** Une galette de silicium : un disque irisé, quadrillé de puces toutes pareilles. */
export function galette(x, l) {
  x.save();
  x.beginPath();
  x.arc(l / 2, l / 2, l / 2 - 1, 0, TAU);
  x.clip();
  const teintes = ['#ff9fc4', '#ffcf8a', '#f4f29a', '#a4eab0', '#8fdcf2', '#a9a6ff', '#e0a0f6'];
  for (let i = 0; i < 84; i += 1) {
    const a = (i / 84) * TAU;
    x.fillStyle = teintes[Math.floor((i / 84) * 21) % 7];
    x.globalAlpha = 0.78;
    x.beginPath();
    x.moveTo(l / 2, l / 2);
    x.arc(l / 2, l / 2, l / 2, a, a + TAU / 84 + 0.02);
    x.fill();
  }
  x.globalAlpha = 1;
  const g = x.createRadialGradient(l * 0.4, l * 0.36, 0, l / 2, l / 2, l / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  g.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  g.addColorStop(1, 'rgba(40, 30, 80, 0.45)');
  x.fillStyle = g;
  x.fillRect(0, 0, l, l);
  const pas = l / 13;
  for (let j = 0; j < 13; j += 1) for (let i = 0; i < 13; i += 1) {
    const [cx, cy] = [(i + 0.5) * pas, (j + 0.5) * pas];
    if (Math.hypot(cx - l / 2, cy - l / 2) > l * 0.455) continue;
    x.fillStyle = `rgba(30, 24, 60, ${0.18 + ((i * 7 + j * 5) % 4) * 0.05})`;
    x.fillRect(i * pas + 1.4, j * pas + 1.4, pas - 2.8, pas - 2.8);
    x.fillStyle = 'rgba(255, 255, 255, 0.22)';
    x.fillRect(i * pas + 3, j * pas + 3, pas * 0.32, pas - 6);
  }
  x.restore();
  // L'encoche qui donne le sens
  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.arc(l / 2, l - 1, l * 0.022, 0, TAU);
  x.fill();
  x.globalCompositeOperation = 'source-over';
}

/** Guides d'onde : des filets de lumière qui se séparent, tournent en rond et se rejoignent. */
export function guides(x, l, h) {
  x.lineCap = 'round';
  const teintes = ['#4fc3ff', '#8f6bff', '#ff5fa8', '#ffb04a', '#5dffb0'];
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.1 + i * 0.2);
    for (const [large, force] of [[7, 0.14], [2, 0.95]]) {
      x.strokeStyle = teintes[i];
      x.globalAlpha = force;
      x.lineWidth = large;
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(l * 0.16, y);
      x.bezierCurveTo(l * 0.24, y, l * 0.24, y - h * 0.045, l * 0.32, y - h * 0.045);
      x.lineTo(l * 0.62, y - h * 0.045);
      x.bezierCurveTo(l * 0.7, y - h * 0.045, l * 0.7, y, l * 0.78, y);
      x.lineTo(l, y);
      x.moveTo(l * 0.16, y);
      x.bezierCurveTo(l * 0.24, y, l * 0.24, y + h * 0.045, l * 0.32, y + h * 0.045);
      x.lineTo(l * 0.62, y + h * 0.045);
      x.bezierCurveTo(l * 0.7, y + h * 0.045, l * 0.7, y, l * 0.78, y);
      x.stroke();
      for (const [cx, cy] of [[0.12, -0.07], [0.88, 0.07]]) {
        x.beginPath();
        x.arc(l * cx, y + h * cy * (i % 2 ? 1 : -1), h * 0.042, 0, TAU);
        x.stroke();
      }
    }
  }
  x.globalAlpha = 1;
}

/** Bande jaune et noire. */
export function danger(x, l, h) {
  x.fillStyle = '#ffc62e';
  x.fillRect(0, 0, l, h);
  x.fillStyle = '#17181b';
  for (let i = -1; i < l / h + 1; i += 1) {
    x.beginPath();
    x.moveTo(i * h * 1.4, h);
    x.lineTo(i * h * 1.4 + h * 0.7, h);
    x.lineTo(i * h * 1.4 + h * 1.5, 0);
    x.lineTo(i * h * 1.4 + h * 0.8, 0);
    x.fill();
  }
}

/** Une branche et ses feuilles, d'un trait doré. */
export function feuilles(x, l, h) {
  x.strokeStyle = '#ffffff';
  x.fillStyle = '#ffffff';
  x.lineWidth = 2.6;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(l * 0.08, h * 0.9);
  x.quadraticCurveTo(l * 0.45, h * 0.62, l * 0.9, h * 0.14);
  x.stroke();
  for (const [a, b, r, s] of [[0.28, 0.72, -1.7, 1], [0.42, 0.61, 0.15, 1], [0.52, 0.5, -1.75, 1.1], [0.66, 0.38, 0.05, 0.95], [0.76, 0.27, -1.8, 0.9]]) {
    x.save();
    x.translate(a * l, b * h);
    x.rotate(r);
    x.beginPath();
    x.moveTo(0, 0);
    x.quadraticCurveTo(h * 0.14 * s, -h * 0.13 * s, h * 0.32 * s, 0);
    x.quadraticCurveTo(h * 0.14 * s, h * 0.13 * s, 0, 0);
    x.fill();
    x.restore();
  }
}
