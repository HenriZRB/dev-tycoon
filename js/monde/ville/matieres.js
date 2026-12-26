import { CanvasTexture, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from '../../lib/three.js';
import { AMBIANCE } from '../matieres.js';
import { imprimesVille, preparerImprimes } from './imprimes.js';
import { preparerFlottin } from './imprimes-flottin.js';
import { preparerImprimesPlace } from './imprimes-place.js';
import { preparerImprimesMarche } from './marche/imprimes.js';
import { preparerGourmandises } from './gourmandises.js';
import { preparerFerronnerie } from './ferronnerie.js';

/** Matières des boutiques : carreaux de ciment, faïence, osier, marbre, ardoise. Dessinées au démarrage. */

const toile = (n) => {
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  return [c, c.getContext('2d')];
};

const hasard = (graine) => {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
};

function poser(c, metres, couleur = false) {
  const t = new CanvasTexture(c);
  if (couleur) t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  t.anisotropy = 8;
  return t;
}

/** Relief à partir d'une fonction de hauteur (i, j) sur n points, raccordable bord à bord. */
function relief(n, hauteur, force, metres) {
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) h[j * n + i] = hauteur(i / n, j / n);
  const [c, x] = toile(n);
  const image = x.createImageData(n, n);
  const lire = (i, j) => h[((j + n) % n) * n + ((i + n) % n)];
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const dx = (lire(i + 1, j) - lire(i - 1, j)) * force;
    const dy = (lire(i, j + 1) - lire(i, j - 1)) * force;
    const l = Math.hypot(dx, dy, 1);
    image.data.set([127.5 - (dx / l) * 127.5, 127.5 + (dy / l) * 127.5, 127.5 + 127.5 / l, 255], (j * n + i) * 4);
  }
  x.putImageData(image, 0, 0);
  return poser(c, metres);
}

/** Carreaux de ciment : quatre carreaux de 20 cm forment une rosace. */
function carreaux() {
  const n = 512;
  const [c, x] = toile(n);
  const r = hasard(5);
  const [creme, vert, ocre, nuit] = ['#ece3d0', '#58806f', '#d59a4c', '#2f4650'];
  x.fillStyle = creme;
  x.fillRect(0, 0, n, n);
  const m = n / 2;
  const rosace = (cx, cy) => {
    x.save();
    x.translate(cx, cy);
    x.fillStyle = vert;
    for (let i = 0; i < 4; i += 1) {
      x.rotate(Math.PI / 2);
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(m * 0.3, m * 0.05, m * 0.46, m * 0.46);
      x.quadraticCurveTo(m * 0.05, m * 0.3, 0, 0);
      x.fill();
    }
    x.fillStyle = nuit;
    for (let i = 0; i < 4; i += 1) {
      x.rotate(Math.PI / 2);
      x.beginPath();
      x.moveTo(m * 0.09, 0);
      x.lineTo(m * 0.27, m * 0.055);
      x.lineTo(m * 0.4, 0);
      x.lineTo(m * 0.27, -m * 0.055);
      x.fill();
    }
    x.fillStyle = ocre;
    x.beginPath();
    x.arc(0, 0, m * 0.085, 0, 7);
    x.fill();
    x.restore();
  };
  for (const cx of [0, n]) for (const cy of [0, n]) rosace(cx, cy);
  rosace(m, m);
  // Losanges entre les rosaces
  for (const [cx, cy] of [[m, 0], [m, n], [0, m], [n, m]]) {
    x.fillStyle = nuit;
    x.beginPath();
    x.moveTo(cx, cy - m * 0.22);
    x.lineTo(cx + m * 0.22, cy);
    x.lineTo(cx, cy + m * 0.22);
    x.lineTo(cx - m * 0.22, cy);
    x.fill();
    x.fillStyle = creme;
    x.beginPath();
    x.arc(cx, cy, m * 0.075, 0, 7);
    x.fill();
  }
  // Chaque carreau a sa nuance, et le ciment vieillit
  for (let i = 0; i < 2; i += 1) for (let j = 0; j < 2; j += 1) {
    x.fillStyle = `rgba(${r() < 0.5 ? '40, 30, 20' : '255, 250, 235'}, ${0.03 + r() * 0.06})`;
    x.fillRect(i * m, j * m, m, m);
  }
  for (let i = 0; i < 1500; i += 1) {
    x.fillStyle = `rgba(${r() < 0.5 ? '52, 40, 28' : '255, 252, 240'}, ${r() * 0.07})`;
    x.beginPath();
    x.arc(r() * n, r() * n, 0.6 + r() * 3.4, 0, 7);
    x.fill();
  }
  x.strokeStyle = 'rgba(96, 84, 70, 0.6)';
  x.lineWidth = 2.6;
  for (const k of [0, m, n]) {
    x.beginPath();
    x.moveTo(k, 0);
    x.lineTo(k, n);
    x.moveTo(0, k);
    x.lineTo(n, k);
    x.stroke();
  }
  return c;
}

const joint = (t, e) => Math.min(1, Math.min(t, 1 - t) / e);

/** Faïence blanche biseautée, posée en quinconce : carreaux de 15 x 7,5 cm. */
function faience() {
  const n = 256;
  const hauteur = (u, v) => {
    const rang = Math.floor(v * 4);
    const a = (u * 2 + (rang % 2) * 0.5) % 1;
    const b = (v * 4) % 1;
    return Math.min(1, Math.min(joint(a, 0.075), joint(b, 0.15)));
  };
  const [c, x] = toile(n);
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, n, n);
  const r = hasard(19);
  for (let rang = 0; rang < 4; rang += 1) for (let i = -1; i < 3; i += 1) {
    const px = ((i + (rang % 2) * 0.5) * n) / 2;
    const v = 246 + Math.round(r() * 9);
    x.fillStyle = `rgb(${v}, ${v}, ${v - 3})`;
    x.fillRect(px, (rang * n) / 4, n / 2, n / 4);
    x.strokeStyle = '#b9b3a8';
    x.lineWidth = 2.6;
    x.strokeRect(px, (rang * n) / 4, n / 2, n / 4);
  }
  return [c, hauteur];
}

/** Osier : brins horizontaux qui passent devant et derrière les montants. */
function osier() {
  const n = 128;
  const hauteur = (u, v) => {
    const brin = Math.abs(Math.sin(v * Math.PI * 8));
    const passe = Math.sin(u * Math.PI * 8 + (Math.floor(v * 8) % 2) * Math.PI);
    return brin * (0.55 + 0.45 * passe);
  };
  const [c, x] = toile(n);
  const image = x.createImageData(n, n);
  const r = hasard(3);
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const k = 0.42 + 0.58 * hauteur(i / n, j / n) + (r() - 0.5) * 0.08;
    image.data.set([255 * k, 255 * k * 0.985, 255 * k * 0.95, 255], (j * n + i) * 4);
  }
  x.putImageData(image, 0, 0);
  return [c, hauteur];
}

function marbre() {
  const n = 512;
  const [c, x] = toile(n);
  x.fillStyle = '#f5f3ef';
  x.fillRect(0, 0, n, n);
  const r = hasard(61);
  for (let k = 0; k < 26; k += 1) {
    let [px, py] = [r() * n, r() * n];
    let a = 0.6 + r() * 0.5;
    x.lineWidth = 0.6 + r() * 2.6;
    x.strokeStyle = `rgba(120, 122, 130, ${0.08 + r() * 0.2})`;
    for (const [ox, oy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) {
      const g = hasard(100 + k);
      let [qx, qy, b] = [px + ox, py + oy, a];
      x.beginPath();
      x.moveTo(qx, qy);
      for (let i = 0; i < 26; i += 1) {
        b += (g() - 0.5) * 0.7;
        qx += Math.cos(b) * 15;
        qy += Math.sin(b) * 15;
        x.lineTo(qx, qy);
      }
      x.stroke();
    }
    a += 1;
    px += py;
  }
  return c;
}

/** Pavés de granit en rangs décalés : une tuile fait 2,4 m, avec seize rangs de pavés tous un peu différents. */
function paves() {
  const n = 1024;
  const rangs = 16;
  const r = hasard(83);
  const liste = [];
  for (let j = 0; j < rangs; j += 1) {
    let x = -r() * 0.05;
    const debut = x;
    while (x < 1 + debut - 0.02) {
      let l = 0.062 + r() * 0.034;
      if (1 + debut - x - l < 0.05) l = 1 + debut - x;
      liste.push({ j, x0: x, x1: x + l, h: 0.72 + r() * 0.28, dx: (r() - 0.5) * 0.5, dy: (r() - 0.5) * 0.5, ton: r(), clair: r() });
      x += l;
    }
  }
  const parRang = Array.from({ length: rangs }, (_, j) => liste.filter((p) => p.j === j));
  const lire = (u, v) => {
    const j = Math.min(rangs - 1, Math.floor(v * rangs));
    const p = parRang[j].find((q) => (u >= q.x0 && u < q.x1) || (u - 1 >= q.x0 && u - 1 < q.x1) || (u + 1 >= q.x0 && u + 1 < q.x1)) ?? parRang[j][0];
    let a = (u - p.x0) / (p.x1 - p.x0);
    if (a < 0) a = (u + 1 - p.x0) / (p.x1 - p.x0);
    if (a > 1) a = (u - 1 - p.x0) / (p.x1 - p.x0);
    return [p, a, v * rangs - j];
  };
  const m = 512;
  const hauteur = (u, v) => {
    const [p, a, b] = lire(u, v);
    const bord = Math.min(1, joint(a, 0.16)) * Math.min(1, joint(b, 0.18));
    return Math.sqrt(bord) * (p.h + (a - 0.5) * p.dx * 0.3 + (b - 0.5) * p.dy * 0.3);
  };
  const [c, x] = toile(n);
  const image = x.createImageData(n, n);
  const tons = [[156, 148, 138], [138, 134, 130], [170, 158, 143], [124, 121, 120], [161, 146, 132]];
  for (let k = 0; k < n; k += 1) for (let i = 0; i < n; i += 1) {
    const [p, a, b] = lire((i + 0.5) / n, (k + 0.5) / n);
    const bord = Math.min(joint(a, 0.075), joint(b, 0.085));
    const t = tons[Math.floor(p.ton * tons.length)];
    const f = (0.84 + p.clair * 0.24) * (0.93 + r() * 0.14);
    const e = bord ** 0.7;
    image.data.set([(66 + (t[0] - 66) * e) * f, (60 + (t[1] - 60) * e) * f, (53 + (t[2] - 53) * e) * f, 255], (k * n + i) * 4);
  }
  x.putImageData(image, 0, 0);
  return [c, relief(m, hauteur, 3.4, 2.4)];
}

/** Gazon court : des milliers de brins peints, du plus sombre au plus clair. */
function gazon() {
  const n = 512;
  const [c, x] = toile(n);
  x.fillStyle = '#33521f';
  x.fillRect(0, 0, n, n);
  const r = hasard(47);
  const verts = ['#3c6125', '#4a742c', '#578434', '#6b9440', '#86a84e', '#3f6a2b'];
  x.lineCap = 'round';
  for (let i = 0; i < 15000; i += 1) {
    const [px, py] = [r() * n, r() * n];
    const a = r() * Math.PI * 2;
    const l = 5 + r() * 9;
    x.strokeStyle = verts[Math.min(5, Math.floor((i / 15000) * 3 + r() * 3))];
    x.globalAlpha = 0.55 + r() * 0.45;
    x.lineWidth = 0.9 + r() * 1.3;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      if (px + ox < -16 || px + ox > n + 16 || py + oy < -16 || py + oy > n + 16) continue;
      x.beginPath();
      x.moveTo(px + ox, py + oy);
      x.lineTo(px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l);
      x.stroke();
    }
  }
  x.globalAlpha = 1;
  return c;
}

/** La nuit, ce qui est posé sous les ampoules d'un étal en prend la lumière dorée. Pour ce que la lumière cuite ne connaît pas. */
export function sousAmpoules(matiere) {
  matiere.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 0.42, 0.36, 0.28 ) * uNuit;');
  };
  return matiere;
}

/** Ajoute les matières de la ville. À appeler avant de construire le décor. */
export function preparerVille(matieres) {
  const standard = (o) => new MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o });
  matieres.carreaux = standard({ map: poser(carreaux(), 0.4, true), roughness: 0.42 });
  const [blanc, hf] = faience();
  matieres.faience = standard({ map: poser(blanc, 0.3, true), normalMap: relief(256, hf, 5, 0.3), roughness: 0.16 });
  matieres.faience.normalScale.set(0.6, 0.6);
  const [brins, ho] = osier();
  matieres.osier = standard({ map: poser(brins, 0.11, true), normalMap: relief(128, ho, 2.4, 0.11), roughness: 0.74 });
  const [pierres, bosses] = paves();
  matieres.paves = standard({ map: poser(pierres, 2.4, true), normalMap: bosses, roughness: 0.82 });
  matieres.paves.normalScale.set(0.9, 0.9);
  matieres.gazon = standard({ map: poser(gazon(), 1.1, true), roughness: 1 });
  matieres.marbre = standard({ map: poser(marbre(), 0.9, true), roughness: 0.14 });
  preparerGourmandises(matieres);
  preparerFerronnerie(matieres);
  preparerImprimes();
  preparerFlottin(matieres);
  const imprime = { map: imprimesVille().texture, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false };
  matieres.imprimeVille = standard({ ...imprime, roughness: 0.66 });
  // Enseignes en lettres claires : lisibles le jour, allumées la nuit.
  const enseigne = (options) => {
    const m = new MeshBasicMaterial(options);
    m.onBeforeCompile = (programme) => {
      programme.uniforms.uNuit = AMBIANCE.uNuit;
      programme.fragmentShader = programme.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNuit;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.78 + 0.75 * uNuit;');
    };
    return m;
  };
  matieres.enseigneVille = enseigne(imprime);
  // Les mêmes, pour ce qui est écrit sur la place
  const surPlace = { ...imprime, map: preparerImprimesPlace().texture };
  matieres.imprimePlace = standard({ ...surPlace, roughness: 0.7 });
  matieres.enseignePlace = enseigne(surPlace);
  matieres.imprimeMarche = sousAmpoules(standard({ ...imprime, map: preparerImprimesMarche().texture, roughness: 0.75 }));
  // Verre des vitrines : presque rien, un reflet.
  matieres.vitrine = standard({ color: new Color('#dcebf2'), transparent: true, opacity: 0.1, roughness: 0.03, depthWrite: false, side: DoubleSide });
  matieres.vitrine.envMapIntensity = 1.7;
  // La chaleur du four, qui respire
  matieres.braise = new MeshBasicMaterial({ vertexColors: true });
  matieres.braise.onBeforeCompile = (programme) => {
    programme.uniforms.uTemps = AMBIANCE.uTemps;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTemps;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.9 + 0.07 * sin( uTemps * 2.1 ) + 0.05 * sin( uTemps * 5.3 );');
  };
  for (const nom of ['imprimeVille', 'enseigneVille', 'imprimePlace', 'enseignePlace', 'imprimeMarche', 'vitrine', 'braise']) matieres[nom].userData.sansOmbre = true;
}
