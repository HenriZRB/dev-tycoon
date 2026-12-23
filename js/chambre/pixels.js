/**
 * Petit atelier de pixel art : tout est dessiné au pixel près dans des canvas 2D,
 * puis éclairé avec un tramage ordonné pour garder un rendu net et rétro.
 */

export function toile(largeur, hauteur) {
  const canvas = document.createElement('canvas');
  canvas.width = largeur;
  canvas.height = hauteur;
  return canvas.getContext('2d', { willReadFrequently: true });
}

export function rect(ctx, couleur, x, y, l, h) {
  ctx.fillStyle = couleur;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(l), Math.round(h));
}

/** Rectangle aux coins rognés d'un pixel ou plus. */
export function bloc(ctx, couleur, x, y, l, h, rogne = 1) {
  ctx.fillStyle = couleur;
  for (let i = 0; i < h; i += 1) {
    const bord = Math.max(0, rogne - Math.min(i, h - 1 - i));
    ctx.fillRect(x + bord, y + i, l - 2 * bord, 1);
  }
}

export function ellipse(ctx, couleur, cx, cy, rx, ry) {
  ctx.fillStyle = couleur;
  const x = Math.round(cx);
  const y = Math.round(cy);
  for (let dy = -ry; dy <= ry; dy += 1) {
    const demi = Math.round(rx * Math.sqrt(1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5))));
    ctx.fillRect(x - demi, y + dy, demi * 2 + 1, 1);
  }
}

/** Trait de Bresenham, tracé avec un pinceau carré. */
export function trait(ctx, couleur, x0, y0, x1, y1, epaisseur = 1) {
  ctx.fillStyle = couleur;
  let x = Math.round(x0);
  let y = Math.round(y0);
  const fx = Math.round(x1);
  const fy = Math.round(y1);
  const dx = Math.abs(fx - x);
  const dy = -Math.abs(fy - y);
  const sx = x < fx ? 1 : -1;
  const sy = y < fy ? 1 : -1;
  const marge = Math.floor(epaisseur / 2);
  let erreur = dx + dy;
  for (;;) {
    ctx.fillRect(x - marge, y - marge, epaisseur, epaisseur);
    if (x === fx && y === fy) break;
    const double = 2 * erreur;
    if (double >= dy) { erreur += dy; x += sx; }
    if (double <= dx) { erreur += dx; y += sy; }
  }
}

/** Dessin en texte : un caractère par pixel, la palette donne les couleurs, « . » est transparent. */
export function dessin(ctx, palette, lignes, x = 0, y = 0, miroir = false) {
  lignes.forEach((ligne, j) => {
    for (let i = 0; i < ligne.length; i += 1) {
      const couleur = palette[ligne[i]];
      if (couleur) {
        ctx.fillStyle = couleur;
        ctx.fillRect(x + (miroir ? ligne.length - 1 - i : i), y + j, 1, 1);
      }
    }
  });
}

/** Générateur pseudo-aléatoire à graine : le décor est identique à chaque lancement. */
export function graine(n) {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** Arrondit une intensité à un petit nombre de paliers, avec tramage entre deux paliers. */
export function tramer(valeur, x, y, niveaux) {
  const v = valeur * niveaux;
  const bas = Math.floor(v);
  return (bas + (v - bas > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)) / niveaux;
}

/** Intensité d'une lampe au point (x, y), de 0 à 1. */
function intensite(lampe, x, y) {
  const dx = (x - lampe.x) / lampe.rx;
  const dy = (y - lampe.y) / lampe.ry;
  const d = 1 - Math.sqrt(dx * dx + dy * dy);
  return d <= 0 ? 0 : d * d * (3 - 2 * d);
}

/**
 * Multiplie les couleurs d'un dessin par la lumière qu'il reçoit.
 * (x, y) est la position du dessin dans la chambre.
 * « contreJour » éclaircit les bords supérieurs et latéraux des objets placés devant l'écran.
 */
export function eclairer(ctx, { ambiance, lampes, x = 0, y = 0, niveaux = 8, contreJour = null }) {
  const { width: l, height: h } = ctx.canvas;
  const image = ctx.getImageData(0, 0, l, h);
  const d = image.data;
  const alpha = contreJour ? Uint8Array.from({ length: l * h }, (_, i) => d[i * 4 + 3]) : null;
  const plein = (i, j) => i >= 0 && j >= 0 && i < l && j < h && alpha[j * l + i] > 0;

  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < l; i += 1) {
      const p = (j * l + i) * 4;
      if (d[p + 3] === 0) continue;
      const mx = x + i;
      const my = y + j;
      let r = ambiance[0];
      let v = ambiance[1];
      let b = ambiance[2];
      for (const lampe of lampes) {
        const force = tramer(intensite(lampe, mx, my), mx, my, niveaux);
        if (force > 0) {
          r += lampe.couleur[0] * force;
          v += lampe.couleur[1] * force;
          b += lampe.couleur[2] * force;
        }
      }
      if (contreJour) {
        let bord = 0;
        if (!plein(i, j - 1)) bord = 1;
        else if (!plein(i - 1, j) || !plein(i + 1, j)) bord = 0.7;
        if (bord > 0) {
          const force = tramer(bord * intensite(contreJour, mx, my), mx, my, 4);
          r += contreJour.couleur[0] * force;
          v += contreJour.couleur[1] * force;
          b += contreJour.couleur[2] * force;
        }
      }
      d[p] = Math.min(255, d[p] * r);
      d[p + 1] = Math.min(255, d[p + 1] * v);
      d[p + 2] = Math.min(255, d[p + 2] * b);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** Halo tramé, à afficher en mode additif. */
export function halo(largeur, hauteur, [r, v, b], niveaux = 6) {
  const ctx = toile(largeur, hauteur);
  const image = ctx.createImageData(largeur, hauteur);
  const lampe = { x: largeur / 2, y: hauteur / 2, rx: largeur / 2, ry: hauteur / 2 };
  for (let j = 0; j < hauteur; j += 1) {
    for (let i = 0; i < largeur; i += 1) {
      const force = tramer(intensite(lampe, i + 0.5, j + 0.5), i, j, niveaux);
      const p = (j * largeur + i) * 4;
      image.data[p] = r;
      image.data[p + 1] = v;
      image.data[p + 2] = b;
      image.data[p + 3] = Math.round(255 * force);
    }
  }
  ctx.putImageData(image, 0, 0);
  return ctx;
}
