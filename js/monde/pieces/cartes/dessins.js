/** Dessins des cartes : chacun remplit un rectangle de l × h, le coin en haut à gauche. Le blanc prend la couleur de la pose. */

const TAU = Math.PI * 2;

/** Suite de nombres toujours la même. */
export const suite = (graine) => {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
};

export const ecrire = (x, police, contenu, px, py, taille, couleur, { graisse = 500, aligne = 'left' } = {}) => {
  x.font = `${graisse} ${taille}px ${police}`;
  x.textAlign = aligne;
  x.fillStyle = couleur;
  x.fillText(contenu, px, py);
};

/** Une plume couchée : la hampe, puis ses barbes de chaque côté. */
export function plume(x, l, h) {
  const axe = (t) => [l * (0.04 + 0.92 * t), h * (0.78 - 0.5 * t + 0.3 * Math.sin(t * Math.PI) * (t - 0.2))];
  x.strokeStyle = '#ffffff';
  x.lineCap = 'round';
  for (let i = 0; i < 74; i += 1) {
    const t = 0.16 + (i / 74) * 0.83;
    const [px, py] = axe(t);
    const long = h * 0.46 * Math.sin(Math.min(1, (t - 0.1) * 1.35) * Math.PI * 0.86 + 0.14);
    for (const s of [-1, 1]) {
      if ((i + s * 5) % 23 === 0) continue;
      x.globalAlpha = 0.55 + 0.4 * ((i % 3) / 2);
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + long * 0.35, py + s * long * 0.5, px + long * 0.95, py + s * long * (s < 0 ? 0.72 : 0.6));
      x.stroke();
    }
  }
  x.globalAlpha = 1;
  x.lineWidth = 3;
  x.beginPath();
  for (let i = 0; i <= 20; i += 1) x[i ? 'lineTo' : 'moveTo'](...axe(i / 20));
  x.stroke();
}

/** Un flocon : six branches qui portent chacune trois paires de rameaux. */
export function flocon(x, l) {
  x.translate(l / 2, l / 2);
  x.strokeStyle = '#ffffff';
  x.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    x.rotate(TAU / 6);
    x.lineWidth = l * 0.028;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, l * 0.46);
    for (const [d, t] of [[0.17, 0.09], [0.28, 0.12], [0.38, 0.07]]) for (const s of [-1, 1]) {
      x.moveTo(0, l * d);
      x.lineTo(s * l * t, l * (d + t * 0.8));
    }
    x.stroke();
  }
}

/** Circuit vert des années 90 : pistes en escalier, pastilles étamées, sérigraphie blanche. */
export function circuitVert(x, l, h) {
  const r = suite(1995);
  x.fillStyle = '#1f7a43';
  x.fillRect(0, 0, l, h);
  x.lineJoin = 'round';
  for (let i = 0; i < 46; i += 1) {
    let [px, py] = [Math.round(r() * 40) * (l / 40), Math.round(r() * 30) * (h / 30)];
    x.strokeStyle = i % 3 ? '#2f9a58' : '#17653a';
    x.lineWidth = i % 5 ? 2 : 4;
    x.beginPath();
    x.moveTo(px, py);
    for (let k = 0; k < 4; k += 1) {
      const d = (r() - 0.5) * 90;
      if (k % 2) py += d; else px += d;
      x.lineTo(px, py);
    }
    x.stroke();
    x.fillStyle = '#c9d0cc';
    x.beginPath();
    x.arc(px, py, 2.6, 0, TAU);
    x.fill();
  }
  x.strokeStyle = 'rgba(240, 245, 240, 0.75)';
  x.lineWidth = 1.4;
  for (let i = 0; i < 12; i += 1) x.strokeRect(r() * l * 0.9, r() * h * 0.9, 16 + r() * 26, 9 + r() * 8);
}

/** Chiffres à sept segments. */
function segments(x, texte, couleur, py, pas) {
  const formes = { 9: 'abcdfg', 5: 'acdfg' };
  const traits = { a: [0, 0, 24, 0], b: [24, 0, 24, 21], c: [24, 25, 24, 46], d: [0, 46, 24, 46], e: [0, 25, 0, 46], f: [0, 0, 0, 21], g: [0, 23, 24, 23] };
  x.lineCap = 'round';
  x.lineWidth = 6;
  [...texte].forEach((chiffre, i) => {
    for (const [nom, [a, b, c, d]] of Object.entries(traits)) {
      x.strokeStyle = formes[chiffre].includes(nom) ? couleur : 'rgba(80, 255, 140, 0.1)';
      x.beginPath();
      x.moveTo(14 + i * pas + a, py + b);
      x.lineTo(14 + i * pas + c, py + d);
      x.stroke();
    }
  });
}

export function compteur(x, l, h) {
  x.fillStyle = '#04140a';
  x.fillRect(0, 0, l, h);
  segments(x, '95', '#50ff8c', 10, 44);
}

export function garantie(x, l, h, police) {
  x.fillStyle = '#f4f1e4';
  x.fillRect(0, 0, l, h);
  x.fillStyle = '#2f6fb5';
  x.fillRect(0, 0, l, 26);
  ecrire(x, police, 'Garantie 2 ans', 10, 20, 18, '#ffffff', { graisse: 600 });
  ecrire(x, police, 'Fabriquée en 1995', 10, 50, 19, '#2a2a26', { graisse: 600 });
  ecrire(x, police, 'Ne pas souffler dedans', 10, 73, 17, '#2a2a26');
  const r = suite(95);
  for (let p = 10; p < l - 14;) {
    const w = 1 + Math.floor(r() * 4);
    x.fillStyle = '#2a2a26';
    x.fillRect(p, 82, w, 22);
    p += w + 1 + Math.floor(r() * 3);
  }
}

/** Les trous d'une pellicule, coins arrondis. */
export function pellicule(x, l, h) {
  x.fillStyle = '#e9e6dc';
  const pas = l / 34;
  for (let i = 0; i < 34; i += 1) {
    x.beginPath();
    x.roundRect(i * pas + pas * 0.2, h * 0.16, pas * 0.6, h * 0.68, 2.4);
    x.fill();
  }
}

/** Les bandes d'un clap de tournage. */
export function clap(x, l, h) {
  x.fillStyle = '#0e0f11';
  x.fillRect(0, 0, l, h);
  x.fillStyle = '#f2f0e8';
  const pas = h / 6;
  for (let i = -1; i < 6; i += 1) {
    x.beginPath();
    x.moveTo(0, i * pas + pas * 0.55);
    x.lineTo(l, i * pas);
    x.lineTo(l, i * pas + pas * 0.5);
    x.lineTo(0, i * pas + pas * 1.05);
    x.fill();
  }
}

/** Un requin de profil, d'un seul trait plein. */
export function requin(x, l, h) {
  const trace = (points) => points.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * l, b * h));
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.moveTo(l * 0.99, h * 0.5);
  x.bezierCurveTo(l * 0.88, h * 0.3, l * 0.7, h * 0.26, l * 0.56, h * 0.25);
  x.bezierCurveTo(l * 0.52, h * 0.1, l * 0.47, h * 0.03, l * 0.4, h * 0.01);
  x.bezierCurveTo(l * 0.42, h * 0.12, l * 0.42, h * 0.2, l * 0.4, h * 0.28);
  x.bezierCurveTo(l * 0.28, h * 0.33, l * 0.18, h * 0.4, l * 0.12, h * 0.46);
  x.bezierCurveTo(l * 0.1, h * 0.3, l * 0.05, h * 0.16, l * 0.005, h * 0.12);
  x.bezierCurveTo(l * 0.05, h * 0.34, l * 0.06, h * 0.6, l * 0.02, h * 0.86);
  x.bezierCurveTo(l * 0.07, h * 0.78, l * 0.11, h * 0.66, l * 0.13, h * 0.58);
  x.bezierCurveTo(l * 0.28, h * 0.68, l * 0.4, h * 0.72, l * 0.5, h * 0.73);
  x.bezierCurveTo(l * 0.48, h * 0.86, l * 0.42, h * 0.95, l * 0.36, h * 0.99);
  x.bezierCurveTo(l * 0.48, h * 0.97, l * 0.57, h * 0.86, l * 0.62, h * 0.73);
  x.bezierCurveTo(l * 0.74, h * 0.72, l * 0.82, h * 0.68, l * 0.87, h * 0.63);
  x.lineTo(l * 0.8, h * 0.56);
  x.lineTo(l * 0.93, h * 0.57);
  x.fill();
  // L'œil et les ouïes se creusent
  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.arc(l * 0.855, h * 0.42, h * 0.026, 0, TAU);
  x.fill();
  x.lineWidth = 2.4;
  for (let i = 0; i < 4; i += 1) {
    x.beginPath();
    trace([[0.71 + i * 0.022, 0.4], [0.7 + i * 0.022, 0.58]]);
    x.stroke();
  }
  x.globalCompositeOperation = 'source-over';
}

export function eclair(x, l, h) {
  x.fillStyle = '#ffffff';
  x.beginPath();
  [[0.62, 0], [0.08, 0.56], [0.46, 0.56], [0.3, 1], [0.94, 0.38], [0.54, 0.38], [0.8, 0]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * l, b * h));
  x.fill();
}

/** Un cyclone vu du ciel. */
export function tourbillon(x, l) {
  x.translate(l / 2, l / 2);
  x.strokeStyle = '#ffffff';
  x.lineCap = 'round';
  for (let b = 0; b < 5; b += 1) {
    x.rotate(TAU / 5);
    for (const [de, epais, force] of [[0, 7, 0.95], [0.16, 4, 0.6], [0.3, 2.4, 0.4]]) {
      x.globalAlpha = force;
      x.lineWidth = epais;
      x.beginPath();
      for (let i = 0; i <= 30; i += 1) {
        const t = i / 30;
        const a = de + t * 2.5;
        const r = l * (0.07 + 0.41 * t ** 1.15);
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.stroke();
    }
  }
  x.globalAlpha = 1;
}

/** Un blason rond : trois feuilles dans un cercle. */
export function mon(x, l) {
  x.translate(l / 2, l / 2);
  x.fillStyle = '#ffffff';
  x.strokeStyle = '#ffffff';
  x.lineWidth = l * 0.045;
  x.beginPath();
  x.arc(0, 0, l * 0.46, 0, TAU);
  x.stroke();
  for (let i = 0; i < 3; i += 1) {
    x.rotate(TAU / 3);
    for (const [large, haut] of [[0.13, 0.36]]) {
      x.beginPath();
      x.moveTo(0, -l * 0.05);
      x.bezierCurveTo(l * large * 1.6, -l * 0.12, l * large * 1.3, -l * haut * 0.9, 0, -l * haut);
      x.bezierCurveTo(-l * large * 1.3, -l * haut * 0.9, -l * large * 1.6, -l * 0.12, 0, -l * 0.05);
      x.fill();
    }
  }
  x.globalCompositeOperation = 'destination-out';
  x.lineWidth = l * 0.018;
  for (let i = 0; i < 3; i += 1) {
    x.rotate(TAU / 3);
    x.beginPath();
    x.moveTo(0, -l * 0.08);
    x.lineTo(0, -l * 0.31);
    for (const s of [-1, 1]) for (const d of [0.14, 0.21]) { x.moveTo(0, -l * d); x.lineTo(s * l * 0.07, -l * (d + 0.06)); }
    x.stroke();
  }
  x.globalCompositeOperation = 'source-over';
}

/** Des vagues en écailles : des arcs concentriques, un rang sur deux décalé. */
export function vagues(x, l, h) {
  const r = 22;
  x.strokeStyle = '#ffffff';
  x.lineWidth = 1.8;
  for (let j = 0; j <= h / (r * 0.5) + 2; j += 1) {
    for (let i = -1; i <= l / (r * 2) + 1; i += 1) {
      const [px, py] = [i * r * 2 + (j % 2 ? r : 0), j * r * 0.5];
      x.globalCompositeOperation = 'destination-out';
      x.beginPath();
      x.arc(px, py, r, Math.PI, 0);
      x.fill();
      x.globalCompositeOperation = 'source-over';
      for (const q of [1, 0.72, 0.44]) {
        x.beginPath();
        x.arc(px, py, r * q - 1, Math.PI, 0);
        x.stroke();
      }
    }
  }
}

export function quadrillage(x, l, h) {
  x.strokeStyle = '#ffffff';
  x.lineWidth = 1.6;
  x.beginPath();
  for (let i = 0; i <= 5; i += 1) {
    x.moveTo((i / 5) * (l - 2) + 1, 0);
    x.lineTo((i / 5) * (l - 2) + 1, h);
    x.moveTo(0, (i / 5) * (h - 2) + 1);
    x.lineTo(l, (i / 5) * (h - 2) + 1);
  }
  x.stroke();
}

/** Un soleil rayé qui se couche derrière des montagnes, et une grille qui file vers l'horizon. */
export function couchant(x, l, h) {
  const ligne = h * 0.62;
  const ciel = x.createLinearGradient(0, 0, 0, ligne);
  ciel.addColorStop(0, '#1a0b3a');
  ciel.addColorStop(0.6, '#5b1a7a');
  ciel.addColorStop(1, '#ff4f9a');
  x.fillStyle = ciel;
  x.fillRect(0, 0, l, ligne);
  const r = suite(1984);
  for (let i = 0; i < 46; i += 1) {
    x.fillStyle = `rgba(255, 255, 255, ${0.35 + r() * 0.6})`;
    x.fillRect(r() * l, r() * h * 0.36, 1.6, 1.6);
  }
  const soleil = x.createLinearGradient(0, h * 0.1, 0, ligne);
  soleil.addColorStop(0, '#ffe45c');
  soleil.addColorStop(0.55, '#ff8a4a');
  soleil.addColorStop(1, '#ff3f9a');
  x.save();
  x.beginPath();
  for (let i = 0; i < 9; i += 1) x.rect(0, h * (0.08 + i * 0.066), l, h * (0.062 - i * 0.0042));
  x.clip();
  x.fillStyle = soleil;
  x.beginPath();
  x.arc(l / 2, ligne - h * 0.06, h * 0.42, 0, TAU);
  x.fill();
  x.restore();
  x.fillStyle = '#24104a';
  x.beginPath();
  x.moveTo(0, ligne);
  [[0.06, 0.12], [0.13, 0.05], [0.2, 0.2], [0.27, 0.08], [0.33, 0], [0.67, 0], [0.74, 0.1], [0.81, 0.22], [0.88, 0.07], [0.95, 0.15], [1, 0.06]].forEach(([a, b]) => x.lineTo(a * l, ligne - b * h));
  x.lineTo(l, ligne);
  x.fill();
  x.fillStyle = '#12062a';
  x.fillRect(0, ligne, l, h - ligne);
  x.strokeStyle = '#35e6ff';
  x.lineWidth = 1.8;
  x.beginPath();
  for (let i = -12; i <= 12; i += 1) {
    x.moveTo(l / 2 + i * l * 0.028, ligne);
    x.lineTo(l / 2 + i * l * 0.15, h);
  }
  for (let i = 0; i < 7; i += 1) {
    const y = ligne + (h - ligne) * (i / 6.4) ** 1.9;
    x.moveTo(0, y);
    x.lineTo(l, y);
  }
  x.stroke();
}

/** Le poinçon d'un lingot : une couronne, le titre, le poids, le numéro. */
export function poincon(x, l, h, police) {
  x.strokeStyle = '#ffffff';
  x.fillStyle = '#ffffff';
  x.lineWidth = 3;
  x.beginPath();
  x.arc(l / 2, h * 0.21, h * 0.16, 0, TAU);
  x.stroke();
  x.beginPath();
  const [cx, cy, c] = [l / 2, h * 0.215, h * 0.1];
  [[-1, 0.62], [-1.02, -0.5], [-0.5, 0.05], [0, -0.8], [0.5, 0.05], [1.02, -0.5], [1, 0.62]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + a * c, cy + b * c));
  x.fill();
  ecrire(x, police, '999,9', l / 2, h * 0.565, 47, '#ffffff', { graisse: 600, aligne: 'center' });
  ecrire(x, police, 'Or fin', l / 2, h * 0.69, 24, '#ffffff', { aligne: 'center' });
  x.fillRect(l * 0.16, h * 0.745, l * 0.68, 2);
  ecrire(x, police, '1 kg', l / 2, h * 0.865, 29, '#ffffff', { graisse: 600, aligne: 'center' });
  ecrire(x, police, 'N° 000110', l / 2, h * 0.97, 19, '#ffffff', { aligne: 'center' });
}
