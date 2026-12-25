import { ecrire, suite } from './dessins.js';

/** Dessins des cartes à eau : le corail, le fond du bocal et ce qui vit derrière les hublots. */

const TAU = Math.PI * 2;

/** Disque peint d'un bord à l'autre, le reste transparent. */
function rond(x, l, peindre) {
  x.save();
  x.beginPath();
  x.arc(l / 2, l / 2, l / 2 - 1, 0, TAU);
  x.clip();
  peindre();
  x.restore();
}

const lueur = (x, cx, cy, r, couleur) => {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, couleur);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  x.fillStyle = g;
  x.fillRect(cx - r, cy - r, r * 2, r * 2);
};

/** Des branches qui se divisent, de plus en plus fines. */
export function corail(x, l, h) {
  const r = suite(777);
  x.lineCap = 'round';
  const pousser = (px, py, a, long, epais, reste) => {
    const [qx, qy] = [px + Math.cos(a) * long, py + Math.sin(a) * long];
    x.strokeStyle = ['#ff9fb0', '#ff8198', '#ff6d84', '#f4506c'][Math.min(3, reste)];
    x.lineWidth = epais;
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo((px + qx) / 2 + (r() - 0.5) * long * 0.4, (py + qy) / 2 + (r() - 0.5) * long * 0.4, qx, qy);
    x.stroke();
    if (!reste) {
      x.fillStyle = '#ffd3da';
      x.beginPath();
      x.arc(qx, qy, epais * 0.75, 0, TAU);
      x.fill();
      return;
    }
    const n = 2 + (r() > 0.6 ? 1 : 0);
    for (let i = 0; i < n; i += 1) pousser(qx, qy, a + (i - (n - 1) / 2) * 0.62 + (r() - 0.5) * 0.3, long * (0.72 + r() * 0.16), epais * 0.72, reste - 1);
  };
  for (const [px, a, long] of [[0.1, -1.35, 0.24], [0.3, -1.6, 0.27], [0.52, -1.45, 0.25], [0.72, -1.7, 0.27], [0.91, -1.8, 0.23]]) pousser(px * l, h * 1.01, a, h * long, 8.5, 3);
}

/** Le plafond du bocal : de l'eau claire et des reflets qui dansent. */
export function fondMarin(x, l) {
  rond(x, l, () => {
    const g = x.createRadialGradient(l * 0.42, l * 0.36, l * 0.04, l / 2, l / 2, l * 0.52);
    g.addColorStop(0, '#8fe4f6');
    g.addColorStop(0.55, '#2ba9cf');
    g.addColorStop(1, '#0b5f86');
    x.fillStyle = g;
    x.fillRect(0, 0, l, l);
    const r = suite(31);
    x.strokeStyle = 'rgba(226, 251, 255, 0.4)';
    x.lineWidth = 2.2;
    for (let i = 0; i < 26; i += 1) {
      const [cx, cy, q] = [r() * l, r() * l, 9 + r() * 17];
      x.beginPath();
      for (let k = 0; k <= 7; k += 1) {
        const a = (k / 7) * TAU;
        const d = q * (0.74 + 0.4 * Math.sin(a * 3 + i));
        x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      x.stroke();
    }
  });
}

const nuit = (x, l, haut) => {
  const g = x.createLinearGradient(0, 0, 0, l);
  g.addColorStop(0, haut);
  g.addColorStop(1, '#01060b');
  x.fillStyle = g;
  x.fillRect(0, 0, l, l);
};

/** Une méduse : une ombrelle qui luit et ses longs filaments. */
export function meduse(x, l) {
  rond(x, l, () => {
    nuit(x, l, '#0a2a4a');
    lueur(x, l * 0.5, l * 0.4, l * 0.42, 'rgba(120, 90, 255, 0.55)');
    x.lineCap = 'round';
    for (let i = 0; i < 9; i += 1) {
      x.strokeStyle = i % 2 ? 'rgba(255, 150, 230, 0.8)' : 'rgba(130, 235, 255, 0.75)';
      x.lineWidth = i % 2 ? 2.4 : 1.4;
      const px = l * (0.31 + i * 0.0475);
      x.beginPath();
      x.moveTo(px, l * 0.44);
      x.bezierCurveTo(px + (i % 3 - 1) * 9, l * 0.58, px - (i % 2 ? 11 : -11), l * 0.7, px + (i - 4) * 2.4, l * (0.8 + (i % 3) * 0.045));
      x.stroke();
    }
    const g = x.createRadialGradient(l * 0.5, l * 0.36, 2, l * 0.5, l * 0.38, l * 0.24);
    g.addColorStop(0, '#ffe3fb');
    g.addColorStop(0.5, '#d98cff');
    g.addColorStop(1, '#5a5cff');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(l * 0.27, l * 0.45);
    x.bezierCurveTo(l * 0.27, l * 0.13, l * 0.73, l * 0.13, l * 0.73, l * 0.45);
    for (let i = 0; i < 6; i += 1) x.quadraticCurveTo(l * (0.7 - i * 0.0767 + 0.0), l * 0.5, l * (0.73 - (i + 1) * 0.0767), l * 0.45);
    x.fill();
    x.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (const [a, b, q] of [[0.42, 0.29, 3], [0.54, 0.25, 2.2], [0.6, 0.34, 2.6], [0.47, 0.37, 2]]) { x.beginPath(); x.arc(a * l, b * l, q, 0, TAU); x.fill(); }
  });
}

/** Un poisson des abysses, plutôt content : il a trouvé la lumière. */
export function lanterne(x, l) {
  rond(x, l, () => {
    nuit(x, l, '#07202b');
    lueur(x, l * 0.76, l * 0.3, l * 0.36, 'rgba(255, 226, 120, 0.75)');
    x.fillStyle = '#28505c';
    x.beginPath();
    x.moveTo(l * 0.1, l * 0.4);
    x.lineTo(l * 0.24, l * 0.54);
    x.lineTo(l * 0.1, l * 0.72);
    x.bezierCurveTo(l * 0.24, l * 0.66, l * 0.28, l * 0.66, l * 0.34, l * 0.7);
    x.bezierCurveTo(l * 0.5, l * 0.86, l * 0.76, l * 0.78, l * 0.82, l * 0.6);
    x.bezierCurveTo(l * 0.82, l * 0.42, l * 0.56, l * 0.32, l * 0.38, l * 0.42);
    x.bezierCurveTo(l * 0.28, l * 0.48, l * 0.22, l * 0.5, l * 0.1, l * 0.4);
    x.fill();
    x.fillStyle = '#3d7180';
    x.beginPath();
    x.ellipse(l * 0.52, l * 0.66, l * 0.1, l * 0.045, 0.5, 0, TAU);
    x.fill();
    // Un grand sourire, l'œil rond, et la lanterne au bout de sa tige
    x.strokeStyle = '#0a1c22';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(l * 0.81, l * 0.56);
    x.quadraticCurveTo(l * 0.74, l * 0.69, l * 0.62, l * 0.66);
    x.stroke();
    x.fillStyle = '#f4fbf2';
    x.beginPath();
    x.arc(l * 0.68, l * 0.5, l * 0.048, 0, TAU);
    x.fill();
    x.fillStyle = '#0a1c22';
    x.beginPath();
    x.arc(l * 0.695, l * 0.49, l * 0.025, 0, TAU);
    x.fill();
    x.strokeStyle = '#3d7180';
    x.lineWidth = 3.4;
    x.beginPath();
    x.moveTo(l * 0.58, l * 0.4);
    x.quadraticCurveTo(l * 0.58, l * 0.2, l * 0.75, l * 0.27);
    x.stroke();
    x.fillStyle = '#fff3b8';
    x.beginPath();
    x.arc(l * 0.765, l * 0.3, l * 0.042, 0, TAU);
    x.fill();
  });
}

/** Rien, ou presque : quelques lueurs dans le noir. */
export function plancton(x, l) {
  rond(x, l, () => {
    nuit(x, l, '#06263a');
    const r = suite(4);
    for (let i = 0; i < 9; i += 1) lueur(x, r() * l, r() * l, 12 + r() * 26, ['rgba(80, 255, 220, 0.4)', 'rgba(90, 170, 255, 0.4)'][i % 2]);
    for (let i = 0; i < 40; i += 1) {
      x.fillStyle = `rgba(200, 255, 245, ${0.3 + r() * 0.5})`;
      x.beginPath();
      x.arc(r() * l, r() * l, 0.6 + r() * 1.3, 0, TAU);
      x.fill();
    }
  });
}

/** Cadran de pression : tout va bien, pour l'instant. */
export function manometre(x, l, h, police) {
  rond(x, l, () => {
    x.fillStyle = '#f4efe0';
    x.fillRect(0, 0, l, l);
    const angle = (t) => 2.3 + t * 4.82;
    for (let i = 0; i <= 20; i += 1) {
      const a = angle(i / 20);
      x.strokeStyle = i > 15 ? '#c4392c' : '#2b2a24';
      x.lineWidth = i % 5 ? 1.4 : 3;
      x.beginPath();
      x.moveTo(l / 2 + Math.cos(a) * l * 0.43, l / 2 + Math.sin(a) * l * 0.43);
      x.lineTo(l / 2 + Math.cos(a) * l * (i % 5 ? 0.37 : 0.33), l / 2 + Math.sin(a) * l * (i % 5 ? 0.37 : 0.33));
      x.stroke();
    }
    ecrire(x, police, 'bar', l / 2, l * 0.78, 13, '#2b2a24', { aligne: 'center' });
    const a = angle(0.71);
    x.strokeStyle = '#c4392c';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(l / 2 - Math.cos(a) * l * 0.09, l / 2 - Math.sin(a) * l * 0.09);
    x.lineTo(l / 2 + Math.cos(a) * l * 0.35, l / 2 + Math.sin(a) * l * 0.35);
    x.stroke();
    x.fillStyle = '#2b2a24';
    x.beginPath();
    x.arc(l / 2, l / 2, l * 0.05, 0, TAU);
    x.fill();
  });
}
