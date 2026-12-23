import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../lib/three.js';

/** Textures des pièces, dessinées au démarrage : circuits, métal brossé, plastique grainé, gaines tressées. */

const toile = (l, h = l) => {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: false })];
};

const hasard = (graine) => {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
};

function poser(c, metres = null, couleur = false) {
  const t = new CanvasTexture(c);
  if (couleur) t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  if (metres) t.repeat.set(1 / metres, 1 / metres);
  t.anisotropy = 8;
  return t;
}

/** Carte des normales à partir d'une hauteur, raccordable bord à bord. */
function normales(n, hauteur, force) {
  const [c, x] = toile(n);
  const image = x.createImageData(n, n);
  const lire = (i, j) => hauteur[((j + n) % n) * n + ((i + n) % n)];
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const dx = (lire(i + 1, j) - lire(i - 1, j)) * force;
      const dy = (lire(i, j + 1) - lire(i, j - 1)) * force;
      const l = Math.hypot(dx, dy, 1);
      const k = (j * n + i) * 4;
      image.data[k] = 127.5 - (dx / l) * 127.5;
      image.data[k + 1] = 127.5 + (dy / l) * 127.5;
      image.data[k + 2] = 127.5 + (1 / l) * 127.5;
      image.data[k + 3] = 255;
    }
  }
  x.putImageData(image, 0, 0);
  return c;
}

/** Métal brossé : de fines rayures horizontales de longueurs différentes. */
export function brosse() {
  const n = 256;
  const r = hasard(41);
  const h = new Float32Array(n * n);
  for (let k = 0; k < 2600; k += 1) {
    const j = Math.floor(r() * n);
    const debut = Math.floor(r() * n);
    const long = 20 + Math.floor(r() * 150);
    const f = (r() - 0.5) * 0.9;
    for (let i = 0; i < long; i += 1) h[j * n + ((debut + i) % n)] += f * Math.sin((i / long) * Math.PI);
  }
  return poser(normales(n, h, 0.55), 0.045);
}

/** Plastique moulé : un grain fin et régulier. */
export function grain() {
  const n = 256;
  const r = hasard(97);
  const h = new Float32Array(n * n);
  for (let k = 0; k < 5200; k += 1) {
    const cx = r() * n;
    const cy = r() * n;
    const rayon = 1.1 + r() * 1.9;
    const f = 0.4 + r() * 0.6;
    for (let j = -3; j <= 3; j += 1) for (let i = -3; i <= 3; i += 1) {
      const d = Math.hypot(i, j) / rayon;
      if (d < 1) h[((Math.floor(cy) + j + n) % n) * n + ((Math.floor(cx) + i + n) % n)] += f * (1 - d * d);
    }
  }
  return poser(normales(n, h, 0.9), 0.013);
}

/** Gaine tressée des câbles : petits brins croisés. */
export function tresse() {
  const n = 64;
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const a = ((i + j) / n) * Math.PI * 4;
    const b = ((i - j) / n) * Math.PI * 4;
    h[j * n + i] = Math.max(Math.abs(Math.sin(a)) * (Math.sin(b / 2) > 0 ? 1 : 0.55), Math.abs(Math.sin(b)) * (Math.sin(a / 2) > 0 ? 0.55 : 1));
  }
  return poser(normales(n, h, 2.2));
}

/** Tôle percée en nid d'abeille, blanche où il y a du métal. pas : écart entre deux trous, en mètres. */
export function nid(pas = 0.0052) {
  const l = 192;
  const h = Math.round(l * Math.sqrt(3));
  const [c, x] = toile(l, h);
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, l, h);
  x.fillStyle = '#000000';
  const r = (l / Math.sqrt(3)) * 0.86;
  for (const [cx, cy] of [[0, 0], [l, 0], [0, h], [l, h], [l / 2, h / 2]]) {
    x.beginPath();
    for (let i = 0; i < 6; i += 1) x[i ? 'lineTo' : 'moveTo'](cx + r * Math.sin((i * Math.PI) / 3), cy + r * Math.cos((i * Math.PI) / 3));
    x.fill();
  }
  const t = poser(c);
  t.repeat.set(1 / pas, 1 / (pas * Math.sqrt(3)));
  return t;
}

const POLICE = 'Barlow, "Arial Narrow", Arial, sans-serif';

/** Faisceau de pistes parallèles, avec des coudes à 45 degrés. */
function faisceau(x, points, nombre, pas, couleur, large) {
  x.strokeStyle = couleur;
  x.lineWidth = large;
  x.lineJoin = 'round';
  for (let k = 0; k < nombre; k += 1) {
    const d = (k - (nombre - 1) / 2) * pas;
    x.beginPath();
    points.forEach(([px, py, nx, ny], i) => (i ? x.lineTo(px + nx * d, py + ny * d) : x.moveTo(px + nx * d, py + ny * d)));
    x.stroke();
  }
}

/** Dessine couleur et relief métallique en même temps. m : rugosité (vert) et métal (bleu). */
function paire(l, h, peindre) {
  const [c, x] = toile(l, h);
  const [cm, m] = toile(l, h);
  const vernis = 'rgb(0, 118, 0)';
  m.fillStyle = vernis;
  m.fillRect(0, 0, l, h);
  /** Trace la même forme dans les deux images. */
  const double = (couleur, matiere, tracer) => {
    for (const [ctx, teinte] of [[x, couleur], [m, matiere]]) {
      ctx.fillStyle = teinte;
      ctx.strokeStyle = teinte;
      tracer(ctx);
    }
  };
  peindre(x, double, l, h);
  return [c, cm];
}

const ETAIN = 'rgb(0, 82, 240)';
const DORE = 'rgb(0, 66, 255)';

function via(double, px, py, r) {
  double('#a98444', DORE, (t) => {
    t.beginPath();
    t.arc(px, py, r, 0, 7);
    t.fill();
  });
  double('#050607', 'rgb(0, 200, 0)', (t) => {
    t.beginPath();
    t.arc(px, py, r * 0.46, 0, 7);
    t.fill();
  });
}

/** Petit composant soudé : pastilles, corps, repère imprimé. */
function composant(x, double, px, py, l, h, corps, nom) {
  double('#c9ccce', ETAIN, (t) => {
    t.fillRect(px - l / 2, py - h / 2, l * 0.24, h);
    t.fillRect(px + l / 2 - l * 0.24, py - h / 2, l * 0.24, h);
  });
  double(corps, 'rgb(0, 130, 0)', (t) => t.fillRect(px - l * 0.29, py - h * 0.5, l * 0.58, h));
  x.fillStyle = 'rgba(255, 255, 255, 0.16)';
  x.fillRect(px - l * 0.29, py - h * 0.5, l * 0.58, h * 0.26);
  x.strokeStyle = 'rgba(226, 232, 236, 0.5)';
  x.lineWidth = 1;
  x.strokeRect(px - l / 2 - 2.5, py - h / 2 - 2.5, l + 5, h + 5);
  if (nom) {
    x.fillStyle = 'rgba(226, 232, 236, 0.72)';
    x.font = `500 9px ${POLICE}`;
    x.textAlign = 'left';
    x.fillText(nom, px - l / 2, py - h / 2 - 5);
  }
}

/** Circuit générique raccordable : sert aux cartes graphiques, barrettes et palettes. */
export function circuit() {
  const t = 1024;
  const r = hasard(1234);
  const [c, cm] = paire(t, t, (x, double) => {
    x.fillStyle = '#10151a';
    x.fillRect(0, 0, t, t);
    // Zones de cuivre sous le vernis
    for (let i = 0; i < 26; i += 1) {
      x.fillStyle = r() > 0.5 ? '#141b21' : '#0d1115';
      x.fillRect(Math.floor(r() * 16) * 64, Math.floor(r() * 16) * 64, 64 + Math.floor(r() * 4) * 48, 64 + Math.floor(r() * 4) * 48);
    }
    const dir = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
    for (let i = 0; i < 64; i += 1) {
      let [px, py] = [r() * t, r() * t];
      let d = Math.floor(r() * 4) * 2;
      const points = [];
      for (let k = 0; k < 4; k += 1) {
        const [dx, dy] = dir[d];
        points.push([px, py, -dy, dx]);
        const long = 50 + r() * 150;
        px += dx * long;
        py += dy * long;
        d = (d + (r() > 0.5 ? 1 : 7)) % 8;
      }
      points.push([px, py, points.at(-1)[2], points.at(-1)[3]]);
      const n = 2 + Math.floor(r() * 9);
      faisceau(x, points, n, 5, r() > 0.4 ? '#1d272f' : '#26323b', 2);
      for (const [vx, vy, nx, ny] of [points[0], points.at(-1)]) for (let k = 0; k < n; k += 1) via(double, vx + nx * (k - (n - 1) / 2) * 7, vy + ny * (k - (n - 1) / 2) * 7, 2.7);
    }
    for (let i = 0; i < 260; i += 1) via(double, r() * t, r() * t, 2.2 + r() * 1.2);
    for (let i = 0; i < 170; i += 1) {
      const petit = r() > 0.35;
      const [l, h] = petit ? [15, 8] : [22, 12];
      composant(x, double, r() * t, r() * t, l, h, ['#0b0c0e', '#8b6a48', '#3a3f45', '#0b0c0e'][Math.floor(r() * 4)], r() > 0.72 ? `${'RCLU'[Math.floor(r() * 4)]}${100 + Math.floor(r() * 800)}` : null);
    }
  });
  return [poser(c, 0.17, true), poser(cm, 0.17)];
}

/**
 * Circuit de la carte mère, dessiné aux vraies places des composants.
 * ombres : [x, y, l, h] des gros blocs. noms : [texte, x, y, taille, angle]. Tout en mètres, centre de la carte à zéro.
 */
export function circuitMere({ l, h, socket: [sx, sy], ram, pcie, slot, trous, ombres, noms }) {
  const largeur = 1024;
  const k = largeur / l;
  const hauteur = Math.round(h * k);
  const X = (v) => (v + l / 2) * k;
  const Y = (v) => (h / 2 - v) * k;
  const r = hasard(77);
  const [c, cm] = paire(largeur, hauteur, (x, double) => {
    x.fillStyle = '#0e1215';
    x.fillRect(0, 0, largeur, hauteur);
    // Plans de cuivre devinés sous le vernis noir
    x.fillStyle = '#141a1f';
    for (const [a, b, d, e] of [[-0.118, 0.148, 0.09, 0.1], [0.035, 0.148, 0.085, 0.155], [-0.118, 0.01, 0.2, 0.03], [-0.118, -0.06, 0.13, 0.085], [0.03, -0.045, 0.088, 0.1]]) x.fillRect(X(a), Y(b), d * k, e * k);
    // Du processeur à la mémoire : faisceaux serrés, avec les zigzags qui égalisent les longueurs
    for (let g = 0; g < 9; g += 1) {
      const y0 = sy + 0.03 - g * 0.0078;
      const y1 = sy + 0.056 - g * 0.0142;
      faisceau(x, [[X(sx + 0.028), Y(y0), 0, 1], [X(sx + 0.036), Y(y0), 0, 1], [X(sx + 0.036 + Math.abs(y1 - y0)), Y(y1), 0, 1], [X(ram + 0.034), Y(y1), 0, 1]], 9, 4, '#212c34', 1.7);
      x.strokeStyle = '#2a3740';
      x.lineWidth = 1.6;
      for (let q = 0; q < 2; q += 1) {
        x.beginPath();
        for (let i = 0; i < 22; i += 1) x.lineTo(X(sx + 0.043) + i * 3.4, Y(y1) - 24 + q * 8 + (i % 2 ? 3.2 : -3.2));
        x.stroke();
      }
    }
    // Du processeur aux cartes d'extension
    for (let g = 0; g < 6; g += 1) {
      const a = sx - 0.02 + g * 0.0075;
      faisceau(x, [[X(a), Y(sy - 0.03), 1, 0], [X(a), Y(pcie[0] + 0.014 + g * 0.003), 1, 0], [X(a - 0.012), Y(pcie[0] + 0.002), 1, 0], [X(a - 0.012), Y(pcie[1] + 0.006), 1, 0]], 7, 4.2, '#202a32', 1.8);
    }
    faisceau(x, [[X(0.03), Y(-0.03), 0, 1], [X(0.1), Y(-0.03), 0, 1], [X(0.112), Y(-0.045), 0.7, 0.7], [X(0.112), Y(-0.09), 1, 0]], 12, 5, '#202a32', 2);
    const dir = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
    for (let i = 0; i < 70; i += 1) {
      let [px, py] = [r() * largeur, hauteur * (0.45 + r() * 0.55)];
      let d = Math.floor(r() * 8);
      const points = [];
      for (let q = 0; q < 3; q += 1) {
        points.push([px, py, -dir[d][1], dir[d][0]]);
        const long = 30 + r() * 110;
        px += dir[d][0] * long;
        py += dir[d][1] * long;
        d = (d + (r() > 0.5 ? 1 : 7)) % 8;
      }
      points.push([px, py, points.at(-1)[2], points.at(-1)[3]]);
      faisceau(x, points, 1 + Math.floor(r() * 6), 4.4, r() > 0.5 ? '#1f2930' : '#27333c', 1.8);
      via(double, px, py, 2.6);
    }
    for (let i = 0; i < 620; i += 1) via(double, r() * largeur, r() * hauteur, 1.7 + r() * 1.1);
    // Nuages de petits composants autour des zones actives
    const semer = (cx, cy, dx, dy, n) => {
      for (let i = 0; i < n; i += 1) {
        const [w, q] = r() > 0.4 ? [11, 6] : [16, 9];
        composant(x, double, X(cx + (r() - 0.5) * dx), Y(cy + (r() - 0.5) * dy), w, q, ['#0b0c0e', '#87684a', '#2f343a'][Math.floor(r() * 3)], r() > 0.8 ? `${'RCLQ'[Math.floor(r() * 4)]}${10 + Math.floor(r() * 890)}` : null);
      }
    };
    semer(sx, sy + 0.037, 0.05, 0.008, 34);
    semer(sx, sy - 0.037, 0.05, 0.01, 40);
    semer(0.03, 0.02, 0.05, 0.03, 34);
    semer(-0.07, -0.03, 0.08, 0.02, 40);
    semer(-0.09, -0.12, 0.05, 0.05, 40);
    semer(0.02, -0.12, 0.05, 0.05, 46);
    semer(0.1, -0.02, 0.03, 0.04, 26);
    // Ligne qui isole la partie audio
    x.strokeStyle = '#b08a48';
    x.lineWidth = 3;
    x.beginPath();
    [[-0.122, -0.052], [-0.093, -0.052], [-0.088, -0.057], [-0.088, -0.1525]].forEach(([a, b], i) => (i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b))));
    x.stroke();
    // Sérigraphie
    x.strokeStyle = 'rgba(224, 230, 234, 0.62)';
    x.lineWidth = 1.6;
    x.strokeRect(X(sx - 0.0305), Y(sy + 0.0315), 0.061 * k, 0.063 * k);
    x.fillStyle = 'rgba(224, 230, 234, 0.82)';
    x.textAlign = 'center';
    for (const [texte, px, py, taille = 11, angle = 0] of noms) {
      x.save();
      x.translate(X(px), Y(py));
      x.rotate(angle);
      x.font = `600 ${taille}px ${POLICE}`;
      x.fillText(texte, 0, 0);
      x.restore();
    }
    // Trous de fixation cerclés
    for (const [px, py] of trous) {
      double('#b7bcc0', ETAIN, (t) => { t.beginPath(); t.arc(X(px), Y(py), 0.0048 * k, 0, 7); t.fill(); });
      for (let q = 0; q < 8; q += 1) via(double, X(px) + Math.cos(q * 0.785) * 0.0041 * k, Y(py) + Math.sin(q * 0.785) * 0.0041 * k, 1.6);
    }
    // Ombres douces au pied des gros blocs
    x.shadowColor = 'rgba(0, 0, 0, 0.95)';
    x.shadowBlur = 18;
    x.fillStyle = '#06080a';
    for (const [cx, cy, a, b] of ombres) for (let q = 0; q < 2; q += 1) x.fillRect(X(cx - a / 2), Y(cy + b / 2), a * k, b * k);
    x.shadowBlur = 0;
    x.fillStyle = 'rgba(224, 230, 234, 0.5)';
    x.fillRect(X(slot[0]), Y(pcie[0] - 0.0062), (slot[1] - slot[0]) * k, 1.4);
  });
  return [poser(c, null, true), poser(cm, null)];
}
