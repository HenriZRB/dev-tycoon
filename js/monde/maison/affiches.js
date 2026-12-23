/** Dessins imprimés des décorations : affiches, cadrans, cible, tapis, enseigne de la borne. Tous originaux. */

const TAU = Math.PI * 2;

const hasard = (graine) => {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
};

function grain(x, l, h, force, graine) {
  const r = hasard(graine);
  for (let i = 0; i < (l * h) / 60; i += 1) {
    x.fillStyle = `rgba(${r() > 0.5 ? '255, 255, 255' : '0, 0, 0'}, ${r() * force})`;
    x.fillRect(r() * l, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

function poly(x, points) {
  x.beginPath();
  points.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b));
  x.closePath();
  x.fill();
}

function afficheFusee(x, l, h, police) {
  const ciel = x.createLinearGradient(0, 0, 0, h);
  [[0, '#101b3f'], [0.45, '#2a3f7a'], [0.75, '#d9694a'], [1, '#f2b05e']].forEach(([t, c]) => ciel.addColorStop(t, c));
  x.fillStyle = ciel;
  x.fillRect(0, 0, l, h);
  const r = hasard(41);
  for (let i = 0; i < 130; i += 1) {
    x.fillStyle = `rgba(255, 248, 230, ${0.3 + r() * 0.7})`;
    const t = r() ** 3 * 2.6 + 0.6;
    x.beginPath();
    x.arc(r() * l, r() * h * 0.62, t, 0, TAU);
    x.fill();
  }
  // Lune
  x.fillStyle = '#f6ecd2';
  x.beginPath();
  x.arc(l * 0.72, h * 0.2, l * 0.17, 0, TAU);
  x.fill();
  x.fillStyle = 'rgba(190, 172, 140, 0.55)';
  for (const [a, b, c] of [[0.66, 0.17, 0.035], [0.77, 0.23, 0.045], [0.73, 0.14, 0.02], [0.68, 0.25, 0.022], [0.81, 0.17, 0.018]]) {
    x.beginPath();
    x.arc(l * a, h * b, l * c, 0, TAU);
    x.fill();
  }
  // Traînée puis fusée
  x.save();
  x.translate(l * 0.42, h * 0.5);
  x.rotate(0.42);
  const fumee = x.createLinearGradient(0, 60, 0, 420);
  fumee.addColorStop(0, 'rgba(255, 240, 205, 0.95)');
  fumee.addColorStop(1, 'rgba(255, 240, 205, 0)');
  x.fillStyle = fumee;
  poly(x, [[-16, 66], [16, 66], [74, 430], [-74, 430]]);
  x.fillStyle = '#ffd35c';
  poly(x, [[-19, 62], [19, 62], [0, 150]]);
  x.fillStyle = '#ff7a3d';
  poly(x, [[-12, 62], [12, 62], [0, 116]]);
  x.fillStyle = '#c23b2a';
  poly(x, [[-24, 14], [-62, 70], [-60, 84], [-22, 58]]);
  poly(x, [[24, 14], [62, 70], [60, 84], [22, 58]]);
  x.fillStyle = '#f7f1e3';
  x.beginPath();
  x.moveTo(0, -140);
  x.bezierCurveTo(44, -84, 40, 10, 24, 64);
  x.lineTo(-24, 64);
  x.bezierCurveTo(-40, 10, -44, -84, 0, -140);
  x.fill();
  x.fillStyle = 'rgba(20, 30, 60, 0.16)';
  x.beginPath();
  x.moveTo(0, -140);
  x.bezierCurveTo(44, -84, 40, 10, 24, 64);
  x.lineTo(6, 64);
  x.bezierCurveTo(22, 6, 24, -84, 0, -140);
  x.fill();
  x.fillStyle = '#c23b2a';
  x.beginPath();
  x.moveTo(0, -140);
  x.bezierCurveTo(16, -120, 24, -100, 29, -82);
  x.lineTo(-29, -82);
  x.bezierCurveTo(-24, -100, -16, -120, 0, -140);
  x.fill();
  for (const [t, c] of [[17, '#24365f'], [12, '#7fd0ff']]) {
    x.fillStyle = c;
    x.beginPath();
    x.arc(0, -38, t, 0, TAU);
    x.fill();
  }
  x.fillStyle = '#24365f';
  x.fillRect(-26, 40, 52, 9);
  x.restore();
  // Collines
  x.fillStyle = '#3a2238';
  x.beginPath();
  x.moveTo(0, h * 0.86);
  x.quadraticCurveTo(l * 0.28, h * 0.76, l * 0.56, h * 0.86);
  x.quadraticCurveTo(l * 0.8, h * 0.79, l, h * 0.84);
  x.lineTo(l, h);
  x.lineTo(0, h);
  x.fill();
  x.fillStyle = '#f7f1e3';
  x.textAlign = 'center';
  x.font = `700 ${l * 0.092}px ${police}`;
  x.fillText('Direction la lune', l / 2, h * 0.935);
  x.font = `500 ${l * 0.04}px ${police}`;
  x.fillText('départ tous les soirs, 21 h', l / 2, h * 0.968);
  grain(x, l, h, 0.05, 7);
}

function afficheVille(x, l, h, police) {
  x.fillStyle = '#0e1530';
  x.fillRect(0, 0, l, h);
  const lueur = x.createRadialGradient(l * 0.5, h * 0.62, 10, l * 0.5, h * 0.62, l * 0.72);
  lueur.addColorStop(0, '#35508f');
  lueur.addColorStop(1, 'rgba(14, 21, 48, 0)');
  x.fillStyle = lueur;
  x.fillRect(0, 0, l, h);
  const r = hasard(91);
  for (let i = 0; i < 70; i += 1) {
    x.fillStyle = `rgba(255, 255, 255, ${0.25 + r() * 0.6})`;
    x.fillRect(r() * l, r() * h * 0.42, 1.6, 1.6);
  }
  const rang = (y, haut, teinte, pas, allume) => {
    for (let px = -10; px < l;) {
      const w = pas * (0.6 + r() * 0.8);
      const t = haut * (0.45 + r() * 0.75);
      x.fillStyle = teinte;
      x.fillRect(px, y - t, w, h - y + t);
      if (r() > 0.6) x.fillRect(px + w * 0.45, y - t - 26, 3, 26);
      for (let a = px + 6; a < px + w - 9; a += 12) {
        for (let b = y - t + 9; b < y + 60; b += 15) {
          if (r() > allume) continue;
          x.fillStyle = r() > 0.25 ? '#ffd27a' : '#9fd8ff';
          x.fillRect(a, b, 6, 8);
        }
      }
      px += w + 2;
    }
  };
  rang(h * 0.66, h * 0.36, '#1b2a55', 52, 0.18);
  rang(h * 0.74, h * 0.27, '#131f42', 66, 0.26);
  rang(h * 0.83, h * 0.17, '#0b1229', 84, 0.36);
  // Une fenêtre, un petit bonhomme et ses écrans
  x.fillStyle = '#05080f';
  x.fillRect(0, h * 0.8, l, h * 0.2);
  x.fillStyle = '#ffb35c';
  x.fillRect(l * 0.36, h * 0.835, l * 0.28, h * 0.075);
  x.fillStyle = '#2a1610';
  x.beginPath();
  x.arc(l * 0.45, h * 0.868, l * 0.021, 0, TAU);
  x.fill();
  x.fillRect(l * 0.425, h * 0.882, l * 0.052, h * 0.028);
  x.fillStyle = '#7fe3ff';
  x.fillRect(l * 0.51, h * 0.862, l * 0.05, h * 0.024);
  x.fillRect(l * 0.565, h * 0.862, l * 0.05, h * 0.024);
  x.strokeStyle = '#05080f';
  x.lineWidth = 4;
  x.strokeRect(l * 0.36, h * 0.835, l * 0.28, h * 0.075);
  x.fillStyle = '#eef2ff';
  x.textAlign = 'left';
  x.font = `700 ${l * 0.17}px ${police}`;
  x.fillText('Nuit', l * 0.075, h * 0.135);
  x.fillText('blanche', l * 0.075, h * 0.23);
  grain(x, l, h, 0.045, 13);
}

function affichePlan(x, l, h, police) {
  x.fillStyle = '#1b4a86';
  x.fillRect(0, 0, l, h);
  x.strokeStyle = 'rgba(190, 220, 255, 0.16)';
  x.lineWidth = 1;
  for (let i = 0; i <= l; i += 20) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i, h);
    x.stroke();
  }
  for (let i = 0; i <= h; i += 20) {
    x.beginPath();
    x.moveTo(0, i);
    x.lineTo(l, i);
    x.stroke();
  }
  x.strokeStyle = '#e9f3ff';
  x.fillStyle = '#e9f3ff';
  x.lineWidth = 3;
  x.strokeRect(16, 16, l - 32, h - 32);
  const iso = (a, b, c) => [l * 0.49 + (a - b) * 0.8, h * 0.455 + (a + b) * 0.315 - c * 0.92];
  const dalle = (z, a, b, e, fond) => {
    const c = [[-a, -b], [a, -b], [a, b], [-a, b]];
    const haut = c.map(([p, q]) => iso(p, q, z + e));
    const bas = c.map(([p, q]) => iso(p, q, z));
    x.fillStyle = fond;
    poly(x, [bas[3], bas[2], bas[1], haut[1], haut[0], haut[3]]);
    x.lineWidth = 2.4;
    x.beginPath();
    haut.forEach(([p, q], i) => x[i ? 'lineTo' : 'moveTo'](p, q));
    x.closePath();
    x.moveTo(...haut[3]);
    x.lineTo(...bas[3]);
    x.lineTo(...bas[2]);
    x.lineTo(...bas[1]);
    x.lineTo(...haut[1]);
    x.moveTo(...haut[2]);
    x.lineTo(...bas[2]);
    x.stroke();
  };
  const cercle = (a, b, z, rayon) => {
    x.beginPath();
    for (let i = 0; i <= 48; i += 1) x[i ? 'lineTo' : 'moveTo'](...iso(a + Math.cos((i / 48) * TAU) * rayon, b + Math.sin((i / 48) * TAU) * rayon, z));
    x.stroke();
  };
  // Plaque arrière, circuit, radiateur, carénage et ses trois ventilateurs
  dalle(-150, 170, 62, 6, '#235a9c');
  dalle(-88, 170, 62, 4, '#28639f');
  for (const [a, b, c] of [[0, 0, 26], [62, 14, 13], [62, -22, 13], [-60, 14, 13], [-60, -22, 13]]) {
    x.lineWidth = 1.8;
    x.fillStyle = '#3a78b8';
    poly(x, [iso(a - c, b - c, -80), iso(a + c, b - c, -80), iso(a + c, b + c, -80), iso(a - c, b + c, -80)]);
    x.beginPath();
    [[-c, -c], [c, -c], [c, c], [-c, c]].forEach(([p, q], i) => x[i ? 'lineTo' : 'moveTo'](...iso(a + p, b + q, -80)));
    x.closePath();
    x.stroke();
  }
  dalle(-28, 164, 58, 30, '#235a9c');
  x.lineWidth = 1.2;
  for (let i = -15; i <= 15; i += 1) {
    x.beginPath();
    x.moveTo(...iso(i * 10.4, 58, -28));
    x.lineTo(...iso(i * 10.4, 58, 2));
    x.stroke();
  }
  dalle(54, 172, 64, 16, '#2a68a9');
  x.lineWidth = 2;
  for (const a of [-112, 0, 112]) {
    cercle(a, 0, 70, 50);
    cercle(a, 0, 70, 14);
    for (let i = 0; i < 9; i += 1) {
      const t = (i / 9) * TAU;
      x.beginPath();
      x.moveTo(...iso(a + Math.cos(t) * 14, Math.sin(t) * 14, 70));
      x.quadraticCurveTo(...iso(a + Math.cos(t + 0.32) * 34, Math.sin(t + 0.32) * 34, 70), ...iso(a + Math.cos(t + 0.42) * 49, Math.sin(t + 0.42) * 49, 70));
      x.stroke();
    }
  }
  x.setLineDash([5, 6]);
  x.lineWidth = 1.6;
  for (const [a, b] of [[-170, 62], [170, -62], [170, 62]]) {
    x.beginPath();
    x.moveTo(...iso(a, b, -150));
    x.lineTo(...iso(a, b, 70));
    x.stroke();
  }
  x.setLineDash([]);
  x.fillStyle = '#e9f3ff';
  x.textAlign = 'left';
  x.font = `600 17px ${police}`;
  [['ventilateurs', 0.12, 0.15, [-112, -40, 70]], ['radiateur', 0.08, 0.36, [-164, 0, -10]], ['circuit', 0.07, 0.55, [-170, 20, -86]], ['plaque arrière', 0.06, 0.76, [-170, 40, -148]]].forEach(([t, a, b, cible]) => {
    x.fillText(t, l * a, h * b);
    x.lineWidth = 1.4;
    x.beginPath();
    x.moveTo(l * a + x.measureText(t).width + 6, h * b - 5);
    x.lineTo(...iso(...cible));
    x.stroke();
  });
  x.textAlign = 'right';
  x.font = `700 44px ${police}`;
  x.fillText('GX 90', l - 34, h - 62);
  x.font = `500 18px ${police}`;
  x.fillText('vue éclatée, échelle 1/2', l - 34, h - 36);
}

function cadran(x, l, h, police) {
  const c = l / 2;
  x.fillStyle = '#fbf8f1';
  x.beginPath();
  x.arc(c, c, c - 1, 0, TAU);
  x.fill();
  x.strokeStyle = '#20252b';
  x.lineCap = 'round';
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * TAU;
    const gros = i % 5 === 0;
    x.lineWidth = gros ? 6 : 2;
    x.beginPath();
    x.moveTo(c + Math.sin(a) * c * 0.92, c - Math.cos(a) * c * 0.92);
    x.lineTo(c + Math.sin(a) * c * (gros ? 0.82 : 0.88), c - Math.cos(a) * c * (gros ? 0.82 : 0.88));
    x.stroke();
  }
  x.fillStyle = '#20252b';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `600 ${l * 0.125}px ${police}`;
  for (let i = 1; i <= 12; i += 1) x.fillText(String(i), c + Math.sin((i / 12) * TAU) * c * 0.67, c - Math.cos((i / 12) * TAU) * c * 0.67 + l * 0.008);
  x.font = `500 ${l * 0.05}px ${police}`;
  x.fillText('Atelier', c, c + l * 0.14);
}

function cible(x, l, h, police) {
  const c = l / 2;
  const ordre = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  x.fillStyle = '#14161a';
  x.beginPath();
  x.arc(c, c, c, 0, TAU);
  x.fill();
  const part = (i, r0, r1, teinte) => {
    const [a, b] = [((i - 0.5) / 20) * TAU - TAU / 4, ((i + 0.5) / 20) * TAU - TAU / 4];
    x.fillStyle = teinte;
    x.beginPath();
    x.arc(c, c, c * r1, a, b);
    x.arc(c, c, c * r0, b, a, true);
    x.fill();
  };
  for (let i = 0; i < 20; i += 1) {
    const pair = i % 2 === 0;
    part(i, 0.06, 0.76, pair ? '#1d1f23' : '#efe2c4');
    part(i, 0.44, 0.49, pair ? '#c8352b' : '#2c7a4b');
    part(i, 0.71, 0.76, pair ? '#c8352b' : '#2c7a4b');
    x.fillStyle = '#f4efe2';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `600 ${l * 0.07}px ${police}`;
    x.fillText(String(ordre[i]), c + Math.sin((i / 20) * TAU) * c * 0.88, c - Math.cos((i / 20) * TAU) * c * 0.88);
  }
  for (const [t, teinte] of [[0.075, '#2c7a4b'], [0.035, '#c8352b']]) {
    x.fillStyle = teinte;
    x.beginPath();
    x.arc(c, c, c * t, 0, TAU);
    x.fill();
  }
}

function tapis(x, l) {
  const c = l / 2;
  const rond = (r, teinte) => {
    x.fillStyle = teinte;
    x.beginPath();
    x.arc(c, c, c * r, 0, TAU);
    x.fill();
  };
  rond(1, '#e9dcc3');
  rond(0.93, '#27505a');
  rond(0.8, '#e9dcc3');
  // Couronne de triangles, puis rosace
  for (const [n, r0, r1, teinte] of [[36, 0.8, 0.9, '#e9dcc3'], [24, 0.6, 0.76, '#c8603f'], [12, 0.3, 0.55, '#e0a94a'], [12, 0.12, 0.34, '#27505a']]) {
    x.fillStyle = teinte;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU;
      const d = TAU / n / 2;
      poly(x, [[c + Math.cos(a - d * 0.92) * c * r0, c + Math.sin(a - d * 0.92) * c * r0], [c + Math.cos(a) * c * r1, c + Math.sin(a) * c * r1], [c + Math.cos(a + d * 0.92) * c * r0, c + Math.sin(a + d * 0.92) * c * r0]]);
    }
  }
  rond(0.12, '#c8603f');
  rond(0.06, '#e9dcc3');
  // Trame du tissage
  x.strokeStyle = 'rgba(60, 40, 25, 0.1)';
  x.lineWidth = 1;
  for (let r = 4; r < c; r += 4) {
    x.beginPath();
    x.arc(c, c, r, 0, TAU);
    x.stroke();
  }
}

function enseigne(x, l, h, police) {
  const d = x.createLinearGradient(0, 0, l, 0);
  [[0, '#ff4d6d'], [0.5, '#ff9e3d'], [1, '#ffd23e']].forEach(([t, c]) => d.addColorStop(t, c));
  x.fillStyle = d;
  x.fillRect(0, 0, l, h);
  x.fillStyle = 'rgba(40, 10, 60, 0.28)';
  for (let i = 0; i < 12; i += 1) poly(x, [[i * 50 - 20, h], [i * 50 + 4, h], [i * 50 + 34, 0], [i * 50 + 10, 0]]);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `italic 700 ${h * 0.62}px ${police}`;
  x.lineWidth = 14;
  x.lineJoin = 'round';
  x.strokeStyle = '#2a0f4a';
  x.strokeText('PIXEL RUSH', l / 2, h * 0.54);
  x.fillStyle = '#ffffff';
  x.fillText('PIXEL RUSH', l / 2, h * 0.54);
}

/** Flanc de la borne : des vaisseaux et des éclats, dans la découpe du panneau. */
function flanc(x, l, h) {
  const d = x.createLinearGradient(0, 0, 0, h);
  [[0, '#ff4d6d'], [0.55, '#7a2fd0'], [1, '#1b1240']].forEach(([t, c]) => d.addColorStop(t, c));
  x.fillStyle = d;
  x.fillRect(0, 0, l, h);
  const r = hasard(77);
  for (let i = 0; i < 26; i += 1) {
    const [a, b, t] = [r() * l, r() * h, 6 + r() * 26];
    x.fillStyle = ['#ffd23e', '#30e3ff', '#ffffff', '#ff9e3d'][Math.floor(r() * 4)];
    x.globalAlpha = 0.35 + r() * 0.6;
    x.fillRect(a, b, t, 5);
  }
  x.globalAlpha = 1;
  const pixel = (dessin, px, py, t, teinte) => {
    x.fillStyle = teinte;
    dessin.forEach((ligne, j) => [...ligne].forEach((k, i) => { if (k === '#') x.fillRect(px + i * t, py + j * t, t + 0.5, t + 0.5); }));
  };
  const vaisseau = ['....#....', '...###...', '...#.#...', '..#####..', '.#######.', '##.###.##', '#..#.#..#'];
  const monstre = ['..#...#..', '...#.#...', '..#####..', '.##.#.##.', '#########', '#.#####.#', '#.#...#.#', '...#.#...'];
  pixel(vaisseau, l * 0.26, h * 0.62, l * 0.056, '#ffffff');
  pixel(monstre, l * 0.3, h * 0.24, l * 0.048, '#30e3ff');
  pixel(monstre, l * 0.08, h * 0.42, l * 0.028, '#ffd23e');
  pixel(monstre, l * 0.62, h * 0.45, l * 0.032, '#ff9e3d');
  x.fillStyle = '#ffd23e';
  for (let i = 0; i < 4; i += 1) x.fillRect(l * 0.5, h * (0.5 + i * 0.03), l * 0.024, h * 0.014);
}

/** Surface de la lune, déroulée. */
function lune(x, l, h) {
  x.fillStyle = '#d9d3c4';
  x.fillRect(0, 0, l, h);
  const r = hasard(2026);
  for (let i = 0; i < 16; i += 1) {
    const [a, b, t] = [r() * l, h * (0.2 + r() * 0.6), 30 + r() * 60];
    const d = x.createRadialGradient(a, b, 0, a, b, t);
    d.addColorStop(0, 'rgba(128, 122, 112, 0.6)');
    d.addColorStop(1, 'rgba(128, 122, 112, 0)');
    x.fillStyle = d;
    x.fillRect(a - t, b - t, t * 2, t * 2);
  }
  for (let i = 0; i < 150; i += 1) {
    const t = 2 + r() ** 3 * 17;
    const [a, b] = [r() * l, t + r() * (h - t * 2)];
    // Près des pôles, le dessin s'étire.
    const s = 1 / Math.max(0.35, Math.sin((b / h) * Math.PI));
    x.fillStyle = 'rgba(105, 100, 92, 0.42)';
    x.beginPath();
    x.ellipse(a, b, t * s, t, 0, 0, TAU);
    x.fill();
    x.fillStyle = 'rgba(244, 239, 226, 0.7)';
    x.beginPath();
    x.ellipse(a + t * 0.14 * s, b + t * 0.16, t * 0.84 * s, t * 0.84, 0, 0, TAU);
    x.fill();
    x.fillStyle = 'rgba(168, 161, 148, 0.75)';
    x.beginPath();
    x.ellipse(a + t * 0.05 * s, b + t * 0.06, t * 0.74 * s, t * 0.74, 0, 0, TAU);
    x.fill();
  }
}

export function preparerAffiches(e) {
  e.dessin('aff-fusee', 480, 672, afficheFusee);
  e.dessin('aff-ville', 480, 672, afficheVille);
  e.dessin('aff-plan', 672, 480, affichePlan);
  e.dessin('cadran', 320, 320, cadran);
  e.dessin('cible', 400, 400, cible);
  e.dessin('tapis', 460, 460, tapis);
  e.dessin('enseigne', 560, 120, enseigne);
  e.dessin('flanc', 260, 560, flanc);
  e.dessin('lune', 512, 256, lune);
}
