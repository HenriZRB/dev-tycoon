import {
  AdditiveBlending, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Path, PlaneGeometry, RepeatWrapping, Shape, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
} from '../lib/three.js';
import { CONFIG } from '../config.js';
import { Constructeur } from './constructeur.js';
import { Etiquettes } from './etiquettes.js';

/**
 * Modèles détaillés des pièces, des boîtiers et des colis.
 * Repère d'une pièce montée : x vers la droite du boîtier ouvert, y vers le haut, z vers le joueur.
 */

const NOIR = '#17191d';
const ACIER = '#c4c9ce';
const OR = '#e2b455';
const CUIVRE = '#c77b4a';

let matieres = null;
let planche = null;
const reserve = new Map();

/* Textures dessinées : circuit imprimé et tôle perforée */

function textureCircuit() {
  const t = 512;
  const c = document.createElement('canvas');
  c.width = t;
  c.height = t;
  const x = c.getContext('2d');
  x.fillStyle = '#12161b';
  x.fillRect(0, 0, t, t);
  let a = 1234;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  x.lineWidth = 2;
  for (let i = 0; i < 260; i += 1) {
    x.strokeStyle = r() > 0.5 ? '#1f272f' : '#27313a';
    let px = r() * t;
    let py = r() * t;
    x.beginPath();
    x.moveTo(px, py);
    for (let k = 0; k < 4; k += 1) {
      const d = Math.floor(r() * 8) * (Math.PI / 4);
      const l = 14 + r() * 70;
      px += Math.cos(d) * l;
      py += Math.sin(d) * l;
      x.lineTo(px, py);
    }
    x.stroke();
    x.fillStyle = '#b98d45';
    x.beginPath();
    x.arc(px, py, 2.4, 0, 7);
    x.fill();
  }
  for (let i = 0; i < 150; i += 1) {
    const px = r() * t;
    const py = r() * t;
    x.fillStyle = ['#0a0c0f', '#3b3f45', '#6a5237'][Math.floor(r() * 3)];
    x.fillRect(px, py, 7 + r() * 8, 4 + r() * 4);
    x.fillStyle = '#9aa2a9';
    x.fillRect(px - 2, py, 2, 4);
  }
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / 0.24, 1 / 0.24);
  texture.anisotropy = 8;
  return texture;
}

function texturePerforee() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#000000';
  for (const [px, py] of [[16, 16], [48, 48], [-16, 48], [80, 16]]) {
    x.beginPath();
    x.arc(px, py, 12.5, 0, 7);
    x.fill();
  }
  const texture = new CanvasTexture(c);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / 0.013, 1 / 0.013);
  texture.anisotropy = 8;
  return texture;
}

function preparerEtiquettes() {
  const e = new Etiquettes();
  for (const { nom, pro } of CONFIG.pieces.carteGraphique.modeles) {
    e.texte(nom, nom, { px: 96, italique: !pro, espace: 2 });
    e.texte(`${nom}/s`, nom, { px: 44, couleur: '#cfd6dd' });
  }
  for (const { nom } of CONFIG.pieces.processeur.modeles) e.texte(nom, nom.replace('Processeur ', ''), { px: 120, couleur: '#4a4f55' });
  for (const { nom } of CONFIG.pieces.memoire.modeles) e.texte(nom, nom, { px: 60 });
  for (const { nom } of CONFIG.pieces.boitier.modeles) e.texte(nom, nom.replace('Boîtier ', 'CUBE '), { px: 48, couleur: '#dfe4e8', espace: 4 });
  for (const { nom } of CONFIG.pieces.carteMere.modeles) e.texte(nom, nom.replace('Carte mère ', ''), { px: 84, couleur: '#e8ecef' });
  for (const { nom, watts } of CONFIG.pieces.alimentation.modeles) {
    e.dessin(nom, 420, 230, (x, l, h, police) => {
      x.fillStyle = '#f2f3f0';
      x.fillRect(0, 0, l, h);
      x.fillStyle = '#16191d';
      x.font = `900 92px ${police}`;
      x.fillText(`${watts} W`, 18, 98);
      x.font = `600 24px ${police}`;
      x.fillText('Alimentation 80+ Or', 20, 138);
      x.fillStyle = '#d9a441';
      x.fillRect(0, 160, l, 10);
      x.fillStyle = '#5b6167';
      x.font = `500 17px ${police}`;
      x.fillText('+12 V   +5 V   +3,3 V      230 V ~ 50 Hz', 20, 200);
    });
  }
  for (const { nom } of CONFIG.pieces.tour.modeles) e.texte(nom, nom.toUpperCase(), { px: 60, espace: 5, couleur: '#e9eef2' });
  for (const { nom } of CONFIG.pieces.palette.modeles) e.texte(nom, nom, { px: 44, couleur: '#dfe6ec' });
  for (let i = 1; i <= 4; i += 1) e.texte(`n${i}`, String(i), { px: 60, marge: 6 });
  e.texte('cube', 'CUBE', { px: 70, espace: 14, couleur: '#c9d0d6' });
  e.texte('neura', 'NEURA', { px: 80, espace: 12, couleur: '#3a2f1c' });
  e.texte('vent', 'AIR', { px: 60, espace: 6, couleur: '#d7dce0' });
  e.texte('eau', '27°', { px: 90, couleur: '#e6fbff', graisse: 600 });
  e.texte('livraison', 'LIVRAISON', { px: 90, espace: 8 });
  for (const nom of ['CAFÉ DU QUAI', 'LIBRAIRIE', 'FLEURS', 'BOULANGERIE', 'ÉPICERIE', 'BISTROT', 'CAFÉ DES ARTS']) e.texte(nom, nom, { px: 62, espace: 9, graisse: 700 });
  e.texte('TRAVAUX', 'TRAVAUX', { px: 90, espace: 10 });
  e.texte('livreur', 'EXPRESS 24', { px: 110, espace: 6, couleur: '#e2583e', italique: true });
  e.texte('IA FACTORY', 'IA FACTORY', { px: 150, espace: 18 });
  // Écrans de contrôle : courbes, barres, jauges
  for (let n = 0; n < 4; n += 1) {
    e.dessin(`ecran${n}`, 330, 194, (x, l, h, police) => {
      let k = 77 + n * 991;
      const r = () => {
        k = (k * 16807) % 2147483647;
        return k / 2147483647;
      };
      x.fillStyle = '#0a141b';
      x.fillRect(0, 0, l, h);
      const teintes = ['#5fe0ff', '#5dffb0', '#ffb35c', '#ff7a6a'];
      x.fillStyle = teintes[n];
      x.font = `700 20px ${police}`;
      x.fillText(['Puissance', 'Température', 'Contrats', 'Réseau'][n], 14, 28);
      x.strokeStyle = 'rgba(255,255,255,0.13)';
      for (let i = 0; i < 5; i += 1) x.strokeRect(14, 44 + i * 28, l - 28, 28);
      if (n % 2 === 0) {
        x.strokeStyle = teintes[n];
        x.lineWidth = 4;
        x.beginPath();
        let v = 150;
        for (let i = 0; i <= 24; i += 1) {
          v = Math.max(54, Math.min(170, v - 3.4 + (r() - 0.5) * 26));
          x.lineTo(14 + (i * (l - 28)) / 24, v);
        }
        x.stroke();
      } else {
        for (let i = 0; i < 15; i += 1) {
          const b = 20 + r() * 100;
          x.fillStyle = r() > 0.85 ? '#ffb35c' : teintes[n];
          x.fillRect(18 + i * 20, 184 - b, 13, b);
        }
      }
    });
  }
  e.dessin('expedition', 380, 250, (x, l, h, police) => {
    x.fillStyle = '#fbfaf6';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#17181a';
    x.font = `900 40px ${police}`;
    x.fillText('EXPRESS', 18, 52);
    x.font = `600 21px ${police}`;
    x.fillText('IA Factory', 18, 90);
    x.font = `400 18px ${police}`;
    x.fillText('1er étage, porte droite', 18, 116);
    x.fillText('Rue du Quai', 18, 140);
    let p = 18;
    let k = 5;
    while (p < l - 24) {
      k = (k * 16807) % 2147483647;
      const w = 2 + (k % 5);
      x.fillRect(p, 162, w, 66);
      p += w + 2 + (k % 4);
    }
    x.fillStyle = '#d8452e';
    x.fillRect(l - 92, 18, 74, 74);
    x.fillStyle = '#ffffff';
    x.font = `900 46px ${police}`;
    x.fillText('24', l - 82, 72);
  });
  e.dessin('haut', 150, 130, (x, l, h) => {
    x.strokeStyle = '#3a2a1a';
    x.lineWidth = 9;
    x.lineCap = 'round';
    for (const dx of [40, 105]) {
      x.beginPath();
      x.moveTo(dx, 104);
      x.lineTo(dx, 24);
      x.moveTo(dx - 20, 46);
      x.lineTo(dx, 22);
      x.lineTo(dx + 20, 46);
      x.stroke();
    }
    x.fillStyle = '#3a2a1a';
    x.fillRect(12, 116, l - 24, 9);
  });
  e.dessin('recyclage', 200, 200, (x, l) => {
    x.strokeStyle = '#ffffff';
    x.fillStyle = '#ffffff';
    x.lineWidth = 18;
    for (let i = 0; i < 3; i += 1) {
      x.save();
      x.translate(l / 2, 108);
      x.rotate((i * Math.PI * 2) / 3);
      x.beginPath();
      x.moveTo(-34, -52);
      x.lineTo(24, -52);
      x.stroke();
      x.beginPath();
      x.moveTo(20, -80);
      x.lineTo(52, -52);
      x.lineTo(20, -26);
      x.fill();
      x.restore();
    }
  });
  e.dessin('danger', 180, 160, (x, l, h, police) => {
    x.fillStyle = '#ffcf33';
    x.beginPath();
    x.moveTo(l / 2, 6);
    x.lineTo(l - 6, h - 8);
    x.lineTo(6, h - 8);
    x.fill();
    x.fillStyle = '#16181b';
    x.beginPath();
    x.moveTo(98, 42);
    x.lineTo(66, 98);
    x.lineTo(88, 98);
    x.lineTo(78, 140);
    x.lineTo(116, 80);
    x.lineTo(94, 80);
    x.fill();
  });
  return e;
}

/** À appeler une fois au démarrage, avec les matières du monde. */
export function preparerObjets(mat) {
  matieres = mat;
  planche = preparerEtiquettes();
  const circuit = textureCircuit();
  matieres.circuit = new MeshStandardMaterial({ map: circuit, vertexColors: true, roughness: 0.42, metalness: 0.15 });
  matieres.grille = new MeshStandardMaterial({ alphaMap: texturePerforee(), alphaTest: 0.5, vertexColors: true, roughness: 0.45, metalness: 0.7, side: DoubleSide });
  matieres.etiquette = new MeshStandardMaterial({ map: planche.texture, transparent: true, vertexColors: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  matieres.neon = new MeshBasicMaterial({ map: planche.texture, transparent: true, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  matieres.verreFume = new MeshStandardMaterial({ color: new Color('#0c0f13'), transparent: true, opacity: 0.32, roughness: 0.03, metalness: 0.1, depthWrite: false, vertexColors: true });
  matieres.verreFume.envMapIntensity = 2;
  const lueur = document.createElement('canvas');
  lueur.width = 128;
  lueur.height = 128;
  const xl = lueur.getContext('2d');
  // Baisse très douce, pour ne jamais voir le bord du disque.
  const degrade = xl.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let t = 0; t <= 1; t += 0.1) {
    const gris = Math.round(255 * (1 - t * t) ** 3.4);
    degrade.addColorStop(t, `rgb(${gris}, ${gris}, ${gris})`);
  }
  degrade.addColorStop(1, '#000000');
  xl.fillStyle = degrade;
  xl.fillRect(0, 0, 128, 128);
  matieres.halo = new MeshBasicMaterial({ map: new CanvasTexture(lueur), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false });
  matieres.pale = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, side: DoubleSide });
  for (const nom of ['etiquette', 'neon', 'verreFume', 'halo']) matieres[nom].userData.sansOmbre = true;
  return planche;
}

export const etiquettes = () => planche;

/* Outils de modelage */

const atelier = () => new Constructeur(matieres);

function finir(c) {
  const groupe = new Group();
  for (const maillages of Object.values(c.terminer())) for (const m of maillages) groupe.add(m);
  return groupe;
}

const libre = (o) => ({ solide: false, ...o });

/** Pales d'hélice, axe de rotation z. */
export function helice(rayon, nombre, { moyeu = 0.36, corde = 0.8, hauteur = 0.34, balayage = 0.5 } = {}) {
  const positions = [];
  const indices = [];
  const R = 6;
  const C = 4;
  for (let b = 0; b < nombre; b += 1) {
    const debut = positions.length / 3;
    for (let i = 0; i <= R; i += 1) {
      const t = i / R;
      const r = rayon * (moyeu * 0.92 + (0.965 - moyeu * 0.92) * t);
      const large = ((Math.PI * 2) / nombre) * corde * (0.82 + 0.3 * Math.sin(t * Math.PI));
      for (let j = 0; j <= C; j += 1) {
        const s = j / C - 0.5;
        const a = (b / nombre) * Math.PI * 2 + s * large + balayage * t * t;
        const bombe = (0.25 - s * s) * 0.32;
        const z = rayon * hauteur * (s * (1.05 - 0.45 * t) + bombe);
        positions.push(Math.cos(a) * r, Math.sin(a) * r, z);
      }
    }
    for (let i = 0; i < R; i += 1) {
      for (let j = 0; j < C; j += 1) {
        const p = debut + i * (C + 1) + j;
        indices.push(p, p + C + 1, p + 1, p + 1, p + C + 1, p + C + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Hélice prête à tourner, avec son moyeu. */
function rotor(rayon, { teinte = '#22262b', nombre = 9, logo = '#8d959c', ...forme } = {}) {
  const c = atelier();
  c.forme('pale', helice(rayon, nombre, forme), 0, 0, 0, { teinte });
  const m = rayon * (forme.moyeu ?? 0.36);
  c.cylindre('plastique', 0, -rayon * 0.17, 0, m, rayon * 0.34, libre({ rx: Math.PI / 2, teinte, segments: 24 }));
  c.cylindre('metal', 0, -0.0006, rayon * 0.172, m * 0.72, 0.0012, libre({ rx: Math.PI / 2, teinte: logo, segments: 24 }));
  const g = finir(c);
  g.userData.tourne = true;
  return g;
}

/** Cadre carré percé d'un cercle. */
function cadreRond(cote, rayon, epaisseur) {
  const forme = new Shape();
  const d = cote / 2;
  const r = cote * 0.09;
  forme.moveTo(-d + r, -d);
  forme.lineTo(d - r, -d);
  forme.quadraticCurveTo(d, -d, d, -d + r);
  forme.lineTo(d, d - r);
  forme.quadraticCurveTo(d, d, d - r, d);
  forme.lineTo(-d + r, d);
  forme.quadraticCurveTo(-d, d, -d, d - r);
  forme.lineTo(-d, -d + r);
  forme.quadraticCurveTo(-d, -d, -d + r, -d);
  const trou = new Path();
  trou.absarc(0, 0, rayon, 0, Math.PI * 2, true);
  forme.holes.push(trou);
  const g = new ExtrudeGeometry(forme, { depth: epaisseur, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -epaisseur / 2);
  return g;
}

/** Ventilateur de 12 cm complet, axe z. couleur : anneau lumineux. */
export function ventilateur(cote = 0.12, { niveau = 0, couleur = null, sens = 1 } = {}) {
  const e = cote * 0.21;
  const r = cote * 0.465;
  const c = atelier();
  const teinte = niveau === 2 ? '#e9ecee' : NOIR;
  c.forme('plastique', cadreRond(cote, r, e * 0.22), 0, 0, e * 0.39, { teinte });
  c.forme('plastique', cadreRond(cote, r, e * 0.22), 0, 0, -e * 0.39, { teinte });
  c.forme('plastique', cadreRond(cote * 0.965, r, e * 0.6), 0, 0, 0, { teinte: niveau === 2 ? '#d5dadd' : '#0f1114' });
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      const p = cote * 0.4375;
      c.cylindre('metalSombre', dx * p, dy * p - e * 0.52, 0, cote * 0.02, e * 1.04, libre({ rx: Math.PI / 2, teinte: '#3a3e44', segments: 10 }));
      c.cylindre('mat', dx * p, dy * p - 0.0005, e * 0.51, cote * 0.026, 0.001, libre({ rx: Math.PI / 2, teinte: '#2c3035', segments: 12 }));
    }
  }
  // Bras arrière du moteur
  for (let i = 0; i < 4; i += 1) c.boite('plastique', 0, -cote * 0.012, -e * 0.44, cote * 0.94, cote * 0.024, e * 0.08, libre({ teinte: '#0f1114', rz: (i * Math.PI) / 4 + 0.2 }));
  if (couleur) c.forme('lumineux', new TorusGeometry(r * 0.985, cote * 0.011, 6, 48), 0, 0, e * 0.44, { teinte: couleur });
  const g = finir(c);
  const h = rotor(r, { teinte: couleur ? '#cfd8df' : (niveau === 2 ? '#c8cfd4' : '#24282d'), nombre: niveau === 2 ? 9 : 7, corde: niveau === 2 ? 0.92 : 0.84 });
  h.userData.vitesse = 9 * sens;
  g.add(h);
  return g;
}

/** Barrette de contacts dorés, le long de x. */
function contacts(c, x, y, z, longueur, nombre, options = {}) {
  const pas = longueur / nombre;
  for (let i = 0; i < nombre; i += 1) c.boite('metal', x - longueur / 2 + pas * (i + 0.5), y, z, pas * 0.62, options.h ?? 0.0014, options.p ?? 0.006, libre({ teinte: OR }));
}

/* Cartes graphiques. Longueur selon x, ventilateurs vers le bas (-y), connecteur vers l'arrière (-z). */

const GX = [
  { l: 0.2, e: 0.036, p: 0.112, ventilos: 1, coque: '#1b1e22', accent: '#3a3f46' },
  { l: 0.235, e: 0.038, p: 0.116, ventilos: 2, coque: '#1a1d21', accent: '#7c858d' },
  { l: 0.265, e: 0.043, p: 0.122, ventilos: 2, coque: '#23272c', accent: '#b8c0c7', lueur: '#6fe3ff' },
  { l: 0.3, e: 0.05, p: 0.13, ventilos: 3, coque: '#202329', accent: '#cfd5da', lueur: '#ff5a3c' },
  { l: 0.33, e: 0.058, p: 0.136, ventilos: 3, coque: '#e8eaec', accent: '#2a2e34', lueur: '#b98cff' },
];

function carteGamer(niveau) {
  const { nom } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const g = GX[niveau];
  const { l, e, p, ventilos } = g;
  const c = atelier();
  const haut = e / 2;
  // Circuit et connecteur
  c.boite('circuit', 0, haut - 0.006, -0.003, l - 0.012, 0.0018, p - 0.012, libre({ teinte: '#ffffff' }));
  c.boite('circuit', -l * 0.12, haut - 0.006, -p / 2 - 0.003, 0.088, 0.0018, 0.012, libre({ teinte: '#ffffff' }));
  contacts(c, -l * 0.12, haut - 0.0045, -p / 2 - 0.004, 0.084, 22);
  contacts(c, -l * 0.12, haut - 0.0072, -p / 2 - 0.004, 0.084, 22);
  // Plaque arrière nervurée avec ouïes
  c.boite('metalSombre', 0, haut - 0.0035, 0, l - 0.004, 0.0035, p - 0.004, libre({ teinte: niveau === 4 ? '#d9dde0' : '#2b2f35', arrondi: 0.0015 }));
  for (let i = 0; i < 9; i += 1) c.boite('mat', l * 0.2 + i * 0.0085, haut - 0.0002, 0, 0.0036, 0.0006, p * 0.62, libre({ teinte: '#0c0d0f' }));
  c.boite('metal', -l * 0.18, haut - 0.0003, p * 0.31, l * 0.42, 0.0008, 0.0016, libre({ teinte: g.accent }));
  c.boite('metal', -l * 0.18, haut - 0.0003, -p * 0.31, l * 0.42, 0.0008, 0.0016, libre({ teinte: g.accent }));
  for (const [dx, dz] of [[-0.44, -0.4], [-0.44, 0.4], [0.44, -0.4], [0.44, 0.4], [-0.02, -0.4], [-0.02, 0.4]]) c.cylindre('metal', l * dx, haut, p * dz, 0.0026, 0.0009, libre({ teinte: ACIER, segments: 10 }));
  c.forme('etiquette', planche.plan(nom, { h: 0.024 }), -l * 0.18, haut + 0.0006, 0, { rx: -Math.PI / 2, rz: Math.PI, uvMonde: false, teinte: niveau === 4 ? '#23272c' : '#f4f6f7' });
  // Ailettes et caloducs
  const ailettes = Math.round(l / 0.0052);
  for (let i = 0; i < ailettes; i += 1) c.boite('metal', -l / 2 + 0.008 + i * ((l - 0.016) / ailettes), -haut + 0.009, 0, 0.0009, e - 0.022, p - 0.016, libre({ teinte: '#aab1b7' }));
  for (const dz of [-0.24, -0.08, 0.08, 0.24]) c.cylindre('metal', -(l - 0.02) / 2 + (l - 0.02) / 2, haut - 0.0125 - (l - 0.02) / 2, p * dz, 0.003, l - 0.02, libre({ teinte: CUIVRE, rz: Math.PI / 2, segments: 8 }));
  // Coque percée autour des hélices
  const pas = (l - 0.014) / ventilos;
  const rayon = Math.min(pas * 0.47, p * 0.44);
  for (let i = 0; i < ventilos; i += 1) {
    const x = -l / 2 + 0.007 + pas * (i + 0.5);
    const forme = new Shape();
    forme.moveTo(-pas / 2, -p / 2);
    forme.lineTo(pas / 2, -p / 2);
    forme.lineTo(pas / 2, p / 2);
    forme.lineTo(-pas / 2, p / 2);
    const trou = new Path();
    trou.absarc(0, 0, rayon, 0, Math.PI * 2, true);
    forme.holes.push(trou);
    const plaque = new ExtrudeGeometry(forme, { depth: 0.007, bevelEnabled: false, curveSegments: 24 });
    c.forme('plastique', plaque, x, -haut + 0.007, 0, { rx: Math.PI / 2, teinte: g.coque });
    c.forme('metal', new TorusGeometry(rayon * 1.012, 0.0014, 6, 44), x, -haut + 0.0004, 0, { rx: Math.PI / 2, teinte: g.accent });
  }
  // Flancs de la coque, biseaux et ligne lumineuse
  for (const s of [-1, 1]) {
    c.boite('plastique', 0, -haut + 0.001, s * (p / 2 - 0.0025), l - 0.01, e * 0.4, 0.006, libre({ teinte: g.coque, arrondi: 0.0022 }));
    c.boite('plastique', s * (l / 2 - 0.005), -haut + 0.001, 0, 0.007, e * 0.62, p - 0.004, libre({ teinte: g.coque, arrondi: 0.0024 }));
  }
  c.boite('plastique', 0, haut - 0.0175, p / 2 - 0.0045, l * 0.6, 0.0135, 0.0095, libre({ teinte: g.coque, arrondi: 0.0025 }));
  c.forme('neon', planche.plan(nom, { h: 0.0125 }), -l * 0.08, haut - 0.0108, p / 2 + 0.0006, { uvMonde: false, teinte: g.lueur ?? '#e9eef2' });
  if (g.lueur) c.boite('lumineux', 0, -haut + e * 0.4 + 0.002, p / 2 - 0.0012, l * 0.86, 0.0016, 0.0016, libre({ teinte: g.lueur }));
  // Alimentation 12 broches
  c.boite('plastique', l * 0.27, haut - 0.013, p / 2 - 0.008, 0.021, 0.011, 0.016, libre({ teinte: '#0b0c0e' }));
  for (let i = 0; i < 6; i += 1) for (const dy of [0.0025, 0.0065]) c.boite('metal', l * 0.27 - 0.008 + i * 0.0032, haut - 0.013 + dy, p / 2 + 0.0002, 0.0016, 0.0022, 0.0006, libre({ teinte: OR }));
  // Équerre et sorties vidéo
  c.boite('metal', -l / 2 - 0.0012, -haut - 0.004, 0.004, 0.0014, e + 0.006, p + 0.01, libre({ teinte: ACIER }));
  c.boite('metal', -l / 2 - 0.006, haut + 0.0006, 0.004, 0.011, 0.0014, p + 0.01, libre({ teinte: ACIER }));
  for (let i = 0; i < 4; i += 1) {
    c.boite('mat', -l / 2 - 0.0021, haut - 0.0125, -p * 0.33 + i * 0.0235, 0.0008, 0.0062, i === 3 ? 0.0155 : 0.0175, libre({ teinte: '#050506' }));
    c.boite('metal', -l / 2 - 0.0019, haut - 0.0132, -p * 0.33 + i * 0.0235, 0.0006, 0.0076, 0.0195, libre({ teinte: '#8f969c' }));
  }
  for (let i = 0; i < 12; i += 1) c.boite('mat', -l / 2 - 0.0021, -haut + 0.003, -p * 0.4 + i * 0.0088, 0.0006, e * 0.42, 0.0042, libre({ teinte: '#0a0b0c' }));
  const groupe = finir(c);
  for (let i = 0; i < ventilos; i += 1) {
    const h = rotor(rayon * 0.985, { nombre: 11, corde: 0.86, hauteur: 0.2, moyeu: 0.3, teinte: niveau === 4 ? '#3a3f46' : '#2a2e33', logo: g.accent, balayage: 0.75 });
    h.rotation.x = Math.PI / 2;
    h.position.set(-l / 2 + 0.007 + pas * (i + 0.5), -haut + 0.007, 0);
    const pivot = new Group();
    pivot.add(h);
    h.userData.vitesse = i === 1 ? -11 : 11;
    groupe.add(pivot);
  }
  return groupe;
}

/** Modules professionnels : longs blocs de métal sans ventilateur, faits pour les palettes. */
function cartePro(niveau) {
  const { nom } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const style = [
    { coque: '#cbb78f', bord: '#a18a5c', texte: '#3a2f1c' },
    { coque: '#2c3036', bord: '#d9b45f', texte: '#f0d798' },
    { coque: '#e6e9eb', bord: '#4fd6a0', texte: '#1c2a26' },
  ][niveau - 5];
  const l = 0.27;
  const e = 0.04;
  const p = 0.115;
  const c = atelier();
  c.boite('circuit', 0, e / 2 - 0.006, -0.003, l - 0.01, 0.002, p - 0.008, libre({ teinte: '#ffffff' }));
  c.boite('circuit', -l * 0.12, e / 2 - 0.006, -p / 2 - 0.003, 0.088, 0.002, 0.012, libre({ teinte: '#ffffff' }));
  contacts(c, -l * 0.12, e / 2 - 0.0042, -p / 2 - 0.004, 0.084, 22);
  c.boite('metal', 0, -e / 2, 0, l - 0.05, e - 0.007, p, libre({ teinte: style.coque, arrondi: 0.004, segments: 3 }));
  c.boite('metalSombre', 0, e / 2 - 0.004, 0, l, 0.004, p, libre({ teinte: '#24282d', arrondi: 0.0015 }));
  // Rainures longues
  for (const i of [-2, -1, 1, 2]) c.boite('metalSombre', 0, -e / 2 - 0.0004, i * p * 0.17, l * 0.66, 0.0014, 0.0032, libre({ teinte: style.bord }));
  for (const s of [-1, 1]) c.boite('metalSombre', s * l * 0.26, -e / 2 - 0.0004, 0, l * 0.14, 0.0014, 0.0032, libre({ teinte: style.bord }));
  // Ailettes visibles aux deux bouts
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i += 1) c.boite('metal', s * (l / 2 - 0.0135), -e / 2 + 0.0015, -p / 2 + 0.005 + i * ((p - 0.01) / 23), 0.024, e - 0.011, 0.0011, libre({ teinte: '#b9c0c6' }));
    c.boite('metal', s * (l / 2 - 0.0135), -e / 2 - 0.0002, 0, 0.026, 0.0016, p, libre({ teinte: style.coque }));
  }
  // Boulons
  for (const dx of [-0.36, 0.36]) for (const dz of [-0.42, 0.42]) c.cylindre('metal', l * dx, -e / 2 - 0.0012, p * dz, 0.003, 0.0014, libre({ teinte: style.bord, segments: 6 }));
  c.forme('etiquette', planche.plan(nom, { h: 0.03 }), 0, -e / 2 - 0.0016, 0, { rx: Math.PI / 2, uvMonde: false, teinte: style.texte });
  c.forme('etiquette', planche.plan(nom, { h: 0.016 }), 0, 0.0002, p / 2 + 0.0008, { uvMonde: false, teinte: style.texte });
  c.boite('lumineux', 0, -e / 2 + 0.0035, p / 2 + 0.0002, l * 0.62, 0.0016, 0.0012, libre({ teinte: style.bord === '#4fd6a0' ? '#5dffc0' : '#ffd27a' }));
  c.boite('plastique', l * 0.38, e / 2 - 0.013, p / 2 - 0.006, 0.02, 0.01, 0.014, libre({ teinte: '#0b0c0e' }));
  return finir(c);
}

const carteGraphique = (niveau) => (CONFIG.pieces.carteGraphique.modeles[niveau].pro ? cartePro(niveau) : carteGamer(niveau));

/* Carte mère : plan xy, composants vers +z. 24,4 x 30,5 cm. */

export const CM = { l: 0.244, h: 0.305, socket: [-0.022, 0.066], ram: 0.049, pcie: [-0.012, -0.072] };

function carteMere(niveau) {
  const { nom } = CONFIG.pieces.carteMere.modeles[niveau];
  const c = atelier();
  const { l, h } = CM;
  const z = 0.0016;
  const radiateur = niveau ? '#c3c9ce' : '#2a2e33';
  const accent = niveau ? '#8f7bff' : '#5f676e';
  c.boite('circuit', 0, -h / 2, 0, l, h, 0.0024, libre({ teinte: niveau ? '#ffffff' : '#c8d8d0' }));
  // Support de processeur : cadre, broches, levier
  const [sx, sy] = CM.socket;
  c.boite('metal', sx, sy - 0.029, z + 0.0016, 0.056, 0.058, 0.0034, libre({ teinte: '#aeb4b9', arrondi: 0.0012 }));
  c.boite('plastique', sx, sy - 0.022, z + 0.0034, 0.042, 0.044, 0.0016, libre({ teinte: '#1a1c1f' }));
  for (let i = 0; i < 9; i += 1) for (let j = 0; j < 9; j += 1) c.boite('metal', sx - 0.0176 + i * 0.0044, sy - 0.0186 + j * 0.0044, z + 0.0043, 0.0016, 0.0016, 0.0005, libre({ teinte: OR }));
  c.cylindre('metal', sx + 0.0305, sy - 0.03, z + 0.004, 0.0009, 0.058, libre({ teinte: ACIER, segments: 8 }));
  // Étages d'alimentation : deux radiateurs à ailettes
  const bloc = (x, y, bl, bh, vertical) => {
    c.boite('metalSombre', x, y - bh / 2, z + 0.007, bl, bh, 0.012, libre({ teinte: radiateur, arrondi: 0.002 }));
    const n = Math.floor((vertical ? bh : bl) / 0.0062);
    for (let i = 0; i < n; i += 1) {
      const d = -(vertical ? bh : bl) / 2 + 0.004 + i * (((vertical ? bh : bl) - 0.008) / Math.max(1, n - 1));
      if (vertical) c.boite('metalSombre', x, y + d - 0.0011, z + 0.017, bl * 0.94, 0.0022, 0.009, libre({ teinte: radiateur }));
      else c.boite('metalSombre', x + d, y - bh * 0.47, z + 0.017, 0.0022, bh * 0.94, 0.009, libre({ teinte: radiateur }));
    }
  };
  bloc(sx - 0.049, sy + 0.004, 0.026, 0.086, true);
  bloc(sx + 0.002, sy + 0.062, 0.072, 0.024, false);
  for (let i = 0; i < 11; i += 1) c.cylindre('metal', sx - 0.031, sy - 0.046 + i * 0.0085, z + 0.0045, 0.0032, 0.007, libre({ teinte: '#aab1b8', rx: Math.PI / 2, segments: 12 }));
  for (let i = 0; i < 7; i += 1) c.cylindre('metal', sx - 0.024 + i * 0.0095, sy + 0.0405, z + 0.0045, 0.0032, 0.007, libre({ teinte: '#aab1b8', rx: Math.PI / 2, segments: 12 }));
  // Quatre emplacements de mémoire
  for (let i = 0; i < 4; i += 1) {
    const x = CM.ram + i * 0.0098;
    c.boite('plastique', x, sy - 0.072, z + 0.0045, 0.0064, 0.142, 0.008, libre({ teinte: i % 2 ? '#0e0f11' : '#3a3f45' }));
    c.boite('mat', x, sy - 0.066, z + 0.0088, 0.0018, 0.13, 0.001, libre({ teinte: '#000000' }));
    c.boite('plastique', x, sy + 0.071, z + 0.006, 0.0066, 0.007, 0.012, libre({ teinte: '#d8dde1' }));
  }
  // Emplacements d'extension blindés
  for (const [y, long] of [[CM.pcie[0], 1], [CM.pcie[0] - 0.026, 0.4], [CM.pcie[1], 1], [CM.pcie[1] - 0.034, 0.4]]) {
    const large = 0.09 * long;
    c.boite(long === 1 ? 'metal' : 'plastique', -0.052 + large / 2 - 0.045, y - 0.0042, z + 0.0055, large, 0.0084, 0.01, libre({ teinte: long === 1 ? '#c7ccd0' : '#0e0f11' }));
    c.boite('mat', -0.052 + large / 2 - 0.045, y - 0.001, z + 0.0109, large - 0.006, 0.002, 0.001, libre({ teinte: '#000000' }));
    if (long === 1) c.boite('plastique', -0.052 + large + 0.0, y - 0.005, z + 0.007, 0.009, 0.01, 0.013, libre({ teinte: '#24282c' }));
  }
  // Couvre-disques et jeu de composants
  c.boite('metalSombre', 0.012, -0.0505, z + 0.004, 0.092, 0.02, 0.006, libre({ teinte: radiateur, arrondi: 0.0015 }));
  c.boite('metalSombre', 0.068, -0.118, z + 0.005, 0.066, 0.062, 0.008, libre({ teinte: radiateur, arrondi: 0.003 }));
  c.forme('etiquette', planche.plan(nom, { h: 0.022 }), 0.068, -0.087, z + 0.0096, { uvMonde: false, teinte: niveau ? '#23262b' : '#e8ecef' });
  c.boite('lumineux', 0.068, -0.115, z + 0.0092, 0.05, 0.0018, 0.0006, libre({ teinte: niveau ? accent : '#3d4650' }));
  // Capot des entrées et sorties
  c.boite('plastique', -l / 2 + 0.017, sy - 0.05, z + 0.015, 0.034, 0.132, 0.028, libre({ teinte: niveau ? '#dfe3e6' : '#1c1f23', arrondi: 0.004 }));
  if (niveau) c.boite('lumineux', -l / 2 + 0.022, sy - 0.03, z + 0.0293, 0.002, 0.09, 0.0006, libre({ teinte: accent }));
  // Connecteurs d'alimentation et de données
  c.boite('plastique', l / 2 - 0.007, 0.006, z + 0.006, 0.0095, 0.053, 0.0115, libre({ teinte: '#111316' }));
  for (let i = 0; i < 12; i += 1) for (const dx of [-0.0022, 0.0022]) c.boite('mat', l / 2 - 0.007 + dx, 0.008 + i * 0.0041, z + 0.0119, 0.0028, 0.0028, 0.0006, libre({ teinte: '#33383d' }));
  c.boite('plastique', sx - 0.05, h / 2 - 0.013, z + 0.006, 0.019, 0.0095, 0.0115, libre({ teinte: '#111316' }));
  for (let i = 0; i < 3; i += 1) c.boite('plastique', l / 2 - 0.006, -0.05 - i * 0.019, z + 0.005, 0.0105, 0.0155, 0.009, libre({ teinte: '#2b3036' }));
  // Pile, condensateurs audio, broches du bas, vis
  c.cylindre('metal', -0.028, -0.045, z + 0.0025, 0.0095, 0.003, libre({ teinte: '#cfd4d8', rx: Math.PI / 2, segments: 28 }));
  for (let i = 0; i < 6; i += 1) c.cylindre('metal', -0.108 + (i % 2) * 0.009, -0.146 + Math.floor(i / 2) * 0.012, z + 0.0045, 0.0031, 0.0085, libre({ teinte: '#d3a95a', rx: Math.PI / 2, segments: 12 }));
  for (let i = 0; i < 5; i += 1) c.boite('plastique', -0.07 + i * 0.024, -h / 2 + 0.003, z + 0.004, 0.017, 0.005, 0.006, libre({ teinte: '#111316' }));
  for (const x of [-l / 2 + 0.006, 0.0, l / 2 - 0.03]) for (const y of [-h / 2 + 0.006, -0.012, h / 2 - 0.006]) c.cylindre('metal', x, y - 0.0008, z + 0.0004, 0.0033, 0.0016, libre({ teinte: '#d9dde0', rx: Math.PI / 2, segments: 12 }));
  return finir(c);
}

/* Processeur : face gravée vers +z. */

function processeur(niveau) {
  const { nom } = CONFIG.pieces.processeur.modeles[niveau];
  const c = atelier();
  c.boite('circuit', 0, -0.02, 0, 0.04, 0.04, 0.0016, libre({ teinte: '#9fe0b4' }));
  for (let i = 0; i < 10; i += 1) for (let j = 0; j < 10; j += 1) c.boite('metal', -0.0171 + i * 0.0038, -0.0178 + j * 0.0038, -0.0012, 0.0022, 0.0022, 0.0008, libre({ teinte: OR }));
  c.boite('metal', 0, -0.0175, 0.0014, 0.035, 0.035, 0.0014, libre({ teinte: '#d3d7da', arrondi: 0.0006 }));
  c.boite('metal', 0, -0.0148, 0.0028, 0.0296, 0.0296, 0.0022, libre({ teinte: niveau === 3 ? '#e8cf96' : '#e2e5e7', arrondi: 0.0009 }));
  c.forme('etiquette', planche.plan(nom, { h: 0.0135 }), 0, 0.002, 0.0042, { uvMonde: false });
  c.boite('mat', 0, -0.0085, 0.00395, 0.018, 0.0006, 0.0002, libre({ teinte: '#7d8287' }));
  c.boite('mat', 0, -0.0105, 0.00395, 0.013, 0.0006, 0.0002, libre({ teinte: '#7d8287' }));
  c.boite('metal', -0.0172, -0.0182, 0.0009, 0.002, 0.002, 0.0004, libre({ teinte: OR }));
  const g = finir(c);
  g.scale.setScalar(1.12);
  return g;
}

/* Refroidisseurs : base contre le processeur, vers -z. */

function tourAiles(c, z0, largeur, hauteur, profondeur, nombre) {
  for (let i = 0; i < nombre; i += 1) c.boite('metal', 0, -hauteur / 2, z0 + 0.026 + i * ((profondeur - 0.004) / (nombre - 1)), largeur, hauteur, 0.0007, libre({ teinte: '#c9cfd3' }));
}

function ventirad(niveau) {
  if (niveau === 2) return watercooling();
  const c = atelier();
  const duo = niveau === 1;
  const teinte = duo ? '#24282d' : '#c9cfd3';
  c.boite('metal', 0, -0.02, 0, 0.042, 0.04, 0.008, libre({ teinte: CUIVRE, arrondi: 0.001 }));
  c.boite('metal', 0, -0.024, 0.008, 0.05, 0.048, 0.007, libre({ teinte: ACIER, arrondi: 0.002 }));
  const corps = duo ? [-0.036, 0.036] : [0];
  const largeur = 0.112;
  for (const dx of corps) {
    // Ailettes empilées vers le joueur, chapeau et caloducs
    const n = 30;
    for (let i = 0; i < n; i += 1) c.boite('metal', dx, -0.056, 0.03 + i * 0.0031, duo ? 0.04 : 0.046, largeur, 0.0007, libre({ teinte: duo ? '#8f979e' : '#c9cfd3' }));
    c.boite('metalSombre', dx, -0.057, 0.125, duo ? 0.042 : 0.048, largeur + 0.002, 0.004, libre({ teinte, arrondi: 0.0016 }));
    for (const dy of [-0.036, -0.012, 0.012, 0.036]) {
      c.cylindre('metal', dx, dy - 0.05, 0.078, 0.0032, 0.1, libre({ teinte: duo ? '#30353a' : CUIVRE, rx: Math.PI / 2, segments: 10 }));
      c.cylindre('metal', dx, dy, 0.1288, 0.0036, 0.0026, libre({ teinte: ACIER, rx: Math.PI / 2, segments: 10 }));
      c.cylindre('metal', dx * 0.5, dy * 0.6, 0.021, 0.0032, Math.max(0.012, Math.abs(dx)), libre({ teinte: duo ? '#30353a' : CUIVRE, rz: Math.PI / 2, segments: 10 }));
    }
  }
  c.forme('etiquette', planche.plan('vent', { h: 0.012 }), corps[0], 0.004, 0.1296, { uvMonde: false, rz: Math.PI / 2, teinte: duo ? '#e7ebee' : '#3a3f45' });
  const g = finir(c);
  const pose = (x, sens) => {
    const v = ventilateur(0.12, { niveau: 0, sens });
    v.rotation.y = Math.PI / 2;
    v.position.set(x, 0.0, 0.077);
    g.add(v);
  };
  if (duo) {
    pose(0, 1);
    pose(0.072, 1);
  } else {
    pose(0.037, 1);
  }
  return g;
}

function tube(points, rayon, matiere, teinte, segments = 28) {
  const c = atelier();
  c.forme(matiere, new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), segments, rayon, 8), 0, 0, 0, { teinte });
  return c;
}

/** Position du radiateur par rapport au processeur : sous le toit du boîtier. */
const RADIATEUR = [0.064, 0.097, 0.112];

function watercooling() {
  const c = atelier();
  c.boite('metal', 0, -0.022, 0, 0.044, 0.044, 0.006, libre({ teinte: CUIVRE }));
  c.cylindre('metalSombre', 0, -0.013, 0.019, 0.033, 0.026, libre({ teinte: '#1c1f23', rx: Math.PI / 2, segments: 40 }));
  c.forme('metal', new TorusGeometry(0.0325, 0.0016, 8, 48), 0, 0, 0.0322, { teinte: '#c9cfd3' });
  c.cylindre('laque', 0, -0.0005, 0.0322, 0.031, 0.001, libre({ teinte: '#05070a', rx: Math.PI / 2, segments: 40 }));
  c.forme('lumineux', new TorusGeometry(0.0262, 0.0011, 6, 48), 0, 0, 0.033, { teinte: '#5fe0ff' });
  c.forme('neon', planche.plan('eau', { h: 0.017 }), 0, 0, 0.0334, { uvMonde: false, teinte: '#bff4ff' });
  const [rx, ry, rz] = RADIATEUR;
  // Radiateur de 36 cm couché sous le toit
  c.boite('metalSombre', rx, ry - 0.0135, rz, 0.385, 0.027, 0.12, libre({ teinte: '#1c1f23', arrondi: 0.003 }));
  for (let i = 0; i < 58; i += 1) c.boite('metal', rx - 0.17 + i * 0.006, ry - 0.0145, rz, 0.0008, 0.0008, 0.104, libre({ teinte: '#6c747b' }));
  for (const [dx, x2] of [[-0.02, rx - 0.176], [0.008, rx - 0.15]]) {
    const t = tube([[dx * 0.6, 0.026, 0.02], [dx * 0.6 - 0.04, 0.052, 0.045], [x2 + 0.03, 0.04, rz + 0.01], [x2, ry - 0.02, rz + dx]], 0.0062, 'mat', '#17191c');
    for (const lot of t.lots.values()) c.lots.set(`tube${dx}|mat`, { ...lot, zone: `tube${dx}` });
  }
  const g = finir(c);
  for (let i = 0; i < 3; i += 1) {
    const v = ventilateur(0.12, { niveau: 1, couleur: '#5fe0ff', sens: i % 2 ? -1 : 1 });
    v.rotation.x = Math.PI / 2;
    v.position.set(rx - 0.121 + i * 0.121, ry - 0.027, rz);
    g.add(v);
  }
  return g;
}

/* Mémoire : deux barrettes verticales, contacts vers -z. */

function memoire(niveau) {
  const { nom } = CONFIG.pieces.memoire.modeles[niveau];
  const c = atelier();
  const coque = ['#2a4a3a', '#2a2e34', '#c9ced2', '#17191d'][niveau];
  const lueur = [null, null, '#6fe3ff', '#ff6ad5'][niveau];
  for (const dx of [-0.0098, 0.0098]) {
    c.boite('circuit', dx, -0.0665, 0, 0.0014, 0.133, 0.031, libre({ teinte: '#a8d6bb' }));
    for (let i = 0; i < 26; i += 1) c.boite('metal', dx, -0.0635 + i * 0.0049, -0.0143, 0.0018, 0.003, 0.0034, libre({ teinte: OR }));
    if (niveau === 0) {
      for (let i = 0; i < 8; i += 1) for (const s of [-1, 1]) c.boite('plastique', dx + s * 0.0014, -0.059 + i * 0.0152, 0.001, 0.0014, 0.0112, 0.0135, libre({ teinte: '#0d0e10' }));
    } else {
      for (const s of [-1, 1]) {
        c.boite('metal', dx + s * 0.0022, -0.0665, 0.004, 0.0022, 0.133, 0.029, libre({ teinte: coque, arrondi: 0.0008 }));
        for (let i = 0; i < 5; i += 1) c.boite('metalSombre', dx + s * 0.0034, -0.055 + i * 0.024, 0.004, 0.0006, 0.013, 0.02, libre({ teinte: '#5a6169', rx: 0.35 }));
      }
      for (let i = 0; i < 13; i += 1) c.boite('metal', dx, -0.062 + i * 0.0098, 0.02, 0.0064, 0.0064, 0.004, libre({ teinte: coque }));
    }
    if (lueur) c.boite('lumineux', dx, -0.064, 0.0225, 0.0052, 0.128, 0.0042, libre({ teinte: lueur }));
    c.forme('etiquette', planche.plan(nom, { h: 0.012 }), dx + 0.0041, 0, 0.004, { ry: Math.PI / 2, rx: 0, rz: Math.PI / 2, uvMonde: false, teinte: niveau === 2 ? '#22262b' : '#f0f3f5' });
  }
  return finir(c);
}

/* Alimentation : 15 x 8,6 x 16 cm. Grille vers le haut, prises modulaires vers +x. */

function alimentation(niveau) {
  const { nom } = CONFIG.pieces.alimentation.modeles[niveau];
  const c = atelier();
  const l = 0.16;
  const h = 0.086;
  const p = 0.15;
  const teinte = ['#2a2d31', '#1b1e22', '#15171a'][niveau];
  c.boite('metalSombre', 0, -h / 2, 0, l, h, p, libre({ teinte, arrondi: 0.003 }));
  // Ouverture ronde, hélice et grille de fils
  c.cylindre('mat', 0, h / 2 - 0.001, 0, 0.064, 0.0016, libre({ teinte: '#040405', segments: 48 }));
  for (const r of [0.014, 0.024, 0.034, 0.044, 0.054, 0.064]) c.forme('metal', new TorusGeometry(r, 0.0011, 6, 48), 0, h / 2 + 0.003, 0, { rx: Math.PI / 2, teinte: '#3b4046' });
  for (let i = 0; i < 4; i += 1) c.boite('metal', 0, h / 2 + 0.0024, 0, 0.128, 0.0016, 0.0016, libre({ teinte: '#3b4046', ry: (i * Math.PI) / 4 }));
  c.cylindre('metal', 0, h / 2 + 0.003, 0, 0.011, 0.0018, libre({ teinte: ['#8b9298', '#e2b455', '#e2b455'][niveau], segments: 28 }));
  // Face arrière : interrupteur, prise secteur, nid d'abeille
  c.boite('grille', -l / 2 - 0.0008, -h / 2 + 0.006, 0.012, 0.0008, h - 0.012, p * 0.72, libre({ teinte: '#4b5157' }));
  c.boite('plastique', -l / 2 - 0.002, -0.026, -p * 0.36, 0.004, 0.024, 0.03, libre({ teinte: '#08090a' }));
  c.boite('mat', -l / 2 - 0.0044, -0.021, -p * 0.36, 0.001, 0.014, 0.02, libre({ teinte: '#1f2327' }));
  c.boite('plastique', -l / 2 - 0.003, 0.012, -p * 0.36, 0.005, 0.016, 0.022, libre({ teinte: '#c43a2c', rz: 0.12 }));
  // Prises modulaires
  for (let j = 0; j < 2; j += 1) for (let i = 0; i < 4; i += 1) {
    c.boite('plastique', l / 2 + 0.001, -0.026 + j * 0.026, -0.05 + i * 0.032, 0.003, 0.014, 0.024, libre({ teinte: '#0b0c0e' }));
    for (let k = 0; k < 4; k += 1) c.boite('metal', l / 2 + 0.0026, -0.0205 + j * 0.026, -0.0586 + i * 0.032 + k * 0.0056, 0.0006, 0.0026, 0.0026, libre({ teinte: OR }));
  }
  c.forme('etiquette', planche.plan(nom, { l: 0.13 }), 0, 0, p / 2 + 0.0008, { uvMonde: false });
  c.boite('metal', 0, -h / 2 + 0.002, p / 2 + 0.0002, l - 0.008, 0.002, 0.0008, libre({ teinte: ['#5f666c', '#e2b455', '#e2b455'][niveau] }));
  const g = finir(c);
  const v = rotor(0.058, { nombre: 9, teinte: '#1e2125' });
  v.rotation.x = -Math.PI / 2;
  v.position.y = h / 2 - 0.004;
  v.userData.vitesse = 5;
  const pivot = new Group();
  pivot.add(v);
  g.add(pivot);
  return g;
}

/* Trio de ventilateurs : empilés en main, alignés en façade une fois montés. */

const LUEUR_VENTILO = [null, '#7d6bff', '#5fe0ff'];

function ventilateurs(niveau, monte = false) {
  const g = new Group();
  for (let i = 0; i < 3; i += 1) {
    const v = ventilateur(0.12, { niveau, couleur: LUEUR_VENTILO[niveau] });
    if (monte) {
      v.position.set(0, 0.123 * (i - 1), 0);
      v.rotation.y = Math.PI / 2;
    } else {
      v.position.set((i - 1) * 0.022, (i - 1) * 0.012, (i - 1) * 0.034);
      v.rotation.z = (i - 1) * 0.12;
    }
    g.add(v);
  }
  return g;
}

/* Boîtiers. Origine au centre du dessous, face ouverte vers +z. */

export const BOITIER = { l: 0.46, h: 0.475, p: 0.225 };

const STYLE_BOITIER = [
  { coque: '#1f2226', interieur: '#2c3035', facade: '#24282d', liseres: '#4b525a' },
  { coque: '#17191c', interieur: '#24282c', facade: '#17191c', liseres: '#8f9aa4', lueur: '#7d6bff' },
  { coque: '#e9ebec', interieur: '#dfe3e5', facade: '#f3f4f5', liseres: '#aab2b9', lueur: '#5fe0ff' },
];

/** Repères de montage dans le boîtier, pour chaque type de pièce. */
export const SUPPORTS = {
  carteMere: { x: -0.062, y: 0.294, z: -0.092 },
  processeur: { x: -0.062 + CM.socket[0], y: 0.294 + CM.socket[1], z: -0.092 + 0.0065 },
  ventirad: { x: -0.062 + CM.socket[0], y: 0.294 + CM.socket[1], z: -0.092 + 0.0125 },
  memoire: { x: -0.062 + CM.ram + 0.0049 + 0.0098, y: 0.294 + CM.socket[1], z: -0.092 + 0.026 },
  carteGraphique: [
    { x: -0.052, y: 0.294 + CM.pcie[0] - 0.021, z: -0.0175 },
    { x: -0.052, y: 0.294 + CM.pcie[1] - 0.021, z: -0.0175 },
  ],
  alimentation: { x: -0.142, y: 0.062, z: -0.02 },
  ventilateurs: { x: 0.2, y: 0.275, z: -0.004 },
};

function boitier(niveau) {
  const { nom } = CONFIG.pieces.boitier.modeles[niveau];
  const s = STYLE_BOITIER[niveau];
  const { l, h, p } = BOITIER;
  const c = atelier();
  const pied = 0.012;
  const t = 0.004;
  // Patins, socle, toit, fond, dos
  for (const dx of [-0.19, 0.19]) for (const dz of [-0.085, 0.085]) {
    c.cylindre('metalSombre', dx, 0, dz, 0.013, pied, libre({ teinte: '#0e0f11', segments: 20 }));
    c.cylindre('metal', dx, pied - 0.003, dz, 0.0142, 0.0022, libre({ teinte: s.liseres, segments: 20 }));
  }
  c.boite('metalSombre', 0, pied, 0, l, t, p, libre({ teinte: s.coque, arrondi: 0.0015 }));
  c.boite('metalSombre', 0, h - t, 0, l, t, p, libre({ teinte: s.coque, arrondi: 0.0015 }));
  c.boite('grille', 0.02, h - 0.0015, 0, l * 0.78, 0.002, p * 0.62, libre({ teinte: s.liseres }));
  c.boite('metalSombre', 0, pied, -p / 2 + t / 2, l, h - pied, t, libre({ teinte: s.interieur }));
  // Dos : cadre, sortie d'air, équerres d'extension, ouverture de l'alimentation
  const xd = -l / 2 + t / 2;
  c.boite('metalSombre', xd, pied, -p / 2 + 0.006, t, h - pied, 0.012, libre({ teinte: s.coque }));
  c.boite('metalSombre', xd, pied, p / 2 - 0.006, t, h - pied, 0.012, libre({ teinte: s.coque }));
  c.boite('metalSombre', xd, 0.108, 0, t, 0.012, p, libre({ teinte: s.coque }));
  c.boite('metalSombre', xd, h - 0.02, 0, t, 0.02, p, libre({ teinte: s.coque }));
  c.boite('grille', xd, 0.302, 0.03, 0.0012, 0.135, 0.13, libre({ teinte: s.liseres }));
  c.boite('metal', xd, 0.302, -0.068, 0.0016, 0.14, 0.046, libre({ teinte: ACIER }));
  for (let i = 0; i < 7; i += 1) {
    c.boite('metal', xd, 0.128 + i * 0.0236, 0.012, 0.0016, 0.0195, 0.13, libre({ teinte: '#9ba2a8' }));
    for (let k = 0; k < 5; k += 1) c.boite('mat', xd - 0.001, 0.134 + i * 0.0236, -0.035 + k * 0.024, 0.0006, 0.0075, 0.017, libre({ teinte: '#0a0b0c' }));
  }
  // Plateau : passe-câbles, entretoises, découpe derrière le processeur
  const zt = -p / 2 + t + 0.0006;
  for (const [x, y, bl, bh] of [[0.098, 0.39, 0.02, 0.062], [0.098, 0.29, 0.02, 0.062], [0.098, 0.19, 0.02, 0.062], [-0.06, 0.128, 0.11, 0.016]]) {
    c.boite('plastique', x, y - bh / 2, zt, bl + 0.008, bh + 0.008, 0.002, libre({ teinte: '#0c0d0f', arrondi: 0.0009 }));
    c.boite('mat', x, y - bh / 2 + 0.004, zt + 0.0012, bl, bh, 0.001, libre({ teinte: '#000000' }));
  }
  for (const dx of [-0.178, -0.062, 0.03]) for (const y of [0.148, 0.282, 0.44]) c.cylindre('metal', dx, y - 0.004, zt + 0.004, 0.0034, 0.0075, libre({ teinte: OR, rx: Math.PI / 2, segments: 6 }));
  // Cache de l'alimentation avec aérations et marque
  c.boite('metalSombre', -0.032, 0.112, 0.0, l - 0.07, 0.003, p - 0.01, libre({ teinte: s.interieur }));
  c.boite('metalSombre', 0.075, pied + t, p / 2 - 0.009, 0.17, 0.094, 0.003, libre({ teinte: s.interieur }));
  for (let i = 0; i < 9; i += 1) c.boite('mat', 0.01 + i * 0.013, 0.1148, 0.03, 0.006, 0.0006, 0.07, libre({ teinte: '#08090a' }));
  c.forme('etiquette', planche.plan('cube', { h: 0.022 }), 0.075, 0.064, p / 2 - 0.0068, { uvMonde: false, teinte: niveau === 2 ? '#30353b' : '#c9d0d6' });
  // Cage à disques
  for (let i = 0; i < 3; i += 1) c.boite('metalSombre', 0.075, 0.026 + i * 0.026, -0.02, 0.13, 0.0016, 0.13, libre({ teinte: '#5f666d' }));
  // Façade : montants, grille, filtre, boutons
  const xf = l / 2 - 0.006;
  for (const dz of [-1, 1]) c.boite('plastique', xf, pied, dz * (p / 2 - 0.009), 0.014, h - pied, 0.018, libre({ teinte: s.facade, arrondi: 0.004 }));
  c.boite('plastique', xf, h - 0.026, 0, 0.014, 0.026, p, libre({ teinte: s.facade, arrondi: 0.004 }));
  c.boite('plastique', xf, pied, 0, 0.014, 0.03, p, libre({ teinte: s.facade, arrondi: 0.004 }));
  c.boite('grille', xf + 0.004, pied + 0.02, 0, 0.0016, h - 0.058, p - 0.03, libre({ teinte: s.facade }));
  if (s.lueur) {
    c.boite('lumineux', xf + 0.0072, pied + 0.03, p / 2 - 0.019, 0.0014, h - 0.08, 0.0022, libre({ teinte: s.lueur }));
    c.boite('lumineux', xf + 0.0072, pied + 0.03, -p / 2 + 0.019, 0.0014, h - 0.08, 0.0022, libre({ teinte: s.lueur }));
  }
  c.forme('etiquette', planche.plan(nom, { h: 0.012 }), xf + 0.0076, pied + 0.014, 0, { ry: Math.PI / 2, uvMonde: false, teinte: niveau === 2 ? '#30353b' : '#ffffff' });
  // Bandeau supérieur : bouton rond, USB, USB-C, audio
  const yt = h + 0.0006;
  c.cylindre('metal', l / 2 - 0.03, h - 0.001, 0.045, 0.0092, 0.0034, libre({ teinte: ACIER, segments: 28 }));
  c.forme('lumineux', new TorusGeometry(0.0108, 0.0008, 6, 32), l / 2 - 0.03, yt + 0.0004, 0.045, { rx: Math.PI / 2, teinte: s.lueur ?? '#eaf2f7' });
  for (const [dz, bl] of [[0.018, 0.0135], [-0.002, 0.0135]]) {
    c.boite('metal', l / 2 - 0.03, yt - 0.001, dz, 0.0068, 0.0014, bl + 0.0016, libre({ teinte: ACIER }));
    c.boite('plastique', l / 2 - 0.03, yt, dz, 0.0048, 0.0007, bl, libre({ teinte: '#2456a8' }));
  }
  c.boite('mat', l / 2 - 0.03, yt - 0.0004, -0.02, 0.0034, 0.0009, 0.0092, libre({ teinte: '#050506', arrondi: 0.0004 }));
  for (const dz of [-0.036, -0.049]) c.cylindre('mat', l / 2 - 0.03, yt - 0.0004, dz, 0.0025, 0.0009, libre({ teinte: '#050506', segments: 14 }));
  // Cadre de la vitre
  for (const [x, y, bl, bh] of [[0, pied + t, l, 0.006], [0, h - t - 0.006, l, 0.006]]) c.boite('metalSombre', x, y, p / 2 - 0.003, bl, bh, 0.005, libre({ teinte: s.coque }));
  return finir(c);
}

/** Vitre latérale, posée quand la machine tourne. */
export function vitreBoitier(niveau) {
  const { l, h, p } = BOITIER;
  const c = atelier();
  c.boite('verreFume', 0, 0.016, p / 2 + 0.0015, l - 0.004, h - 0.022, 0.003, libre({ teinte: '#ffffff' }));
  for (const dx of [-0.21, 0.21]) for (const y of [0.04, h - 0.03]) c.cylindre('metal', dx, y, p / 2 + 0.0045, 0.0058, 0.005, libre({ teinte: STYLE_BOITIER[niveau].liseres, rx: Math.PI / 2, segments: 18 }));
  // Rubans de lumière et halos à l'intérieur du boîtier
  const teinte = STYLE_BOITIER[niveau].lueur ?? '#dfe9ff';
  const force = STYLE_BOITIER[niveau].lueur ? 1.15 : 0.12;
  c.boite('lumineux', 0, h - 0.019, p / 2 - 0.012, l - 0.05, 0.003, 0.004, libre({ teinte, force: 1.6 }));
  if (STYLE_BOITIER[niveau].lueur) c.boite('lumineux', 0.02, 0.1165, p / 2 - 0.014, l - 0.12, 0.002, 0.003, libre({ teinte, force: 1.6 }));
  c.forme('halo', new PlaneGeometry(0.46, 0.44), 0.01, 0.29, -p / 2 + 0.0068, { uvMonde: false, teinte, force: 0.75 * force });
  c.forme('halo', new PlaneGeometry(0.44, 0.24), 0.0, 0.1158, 0.0, { rx: -Math.PI / 2, uvMonde: false, teinte, force: 0.8 * force });
  c.forme('halo', new PlaneGeometry(0.44, 0.26), 0.0, 0.34, 0.045, { uvMonde: false, teinte, force: 0.22 * force });
  return finir(c);
}

/* Colis en carton */

export function colis(l, h, p) {
  const c = atelier();
  c.boite('carton', 0, 0, 0, l, h, p, libre({ arrondi: 0.006 }));
  c.boite('mat', 0, h - 0.0006, 0, 0.052, 0.0016, p + 0.001, libre({ teinte: '#c9a26d' }));
  for (const s of [-1, 1]) c.boite('mat', 0, h - 0.07, s * (p / 2 + 0.0004), 0.052, 0.07, 0.0012, libre({ teinte: '#c9a26d' }));
  c.boite('mat', 0, h - 0.0002, 0, 0.0016, 0.0014, p - 0.004, libre({ teinte: '#7b5a38' }));
  c.forme('etiquette', planche.plan('expedition', { l: Math.min(0.2, l * 0.46) }), l * 0.2, h * 0.52, p / 2 + 0.0014, { uvMonde: false });
  c.forme('etiquette', planche.plan('haut', { h: Math.min(0.075, h * 0.24) }), -l * 0.32, h * 0.55, p / 2 + 0.0014, { uvMonde: false });
  c.forme('etiquette', planche.plan('haut', { h: Math.min(0.075, h * 0.24) }), l / 2 + 0.0014, h * 0.55, 0, { ry: Math.PI / 2, uvMonde: false });
  return finir(c);
}

/* Fabrique commune */

const FABRIQUES = { boitier, carteMere, processeur, ventirad, memoire, carteGraphique, alimentation, ventilateurs };

/**
 * Un exemplaire d'une pièce. Les géométries sont partagées entre exemplaires.
 * « monte » : version installée dans une machine quand elle diffère de la version tenue en main.
 */
export function modele(type, niveau, monte = false) {
  const cle = `${type}/${niveau}/${monte}`;
  if (!reserve.has(cle)) reserve.set(cle, FABRIQUES[type](niveau, monte));
  const copie = reserve.get(cle).clone(true);
  copie.traverse((o) => { o.matrixAutoUpdate = true; });
  return copie;
}

/** Fait tourner toutes les hélices d'un objet. */
export function tourner(objet, dt, allure = 1) {
  objet.traverse((o) => { if (o.userData.tourne) o.rotateZ(dt * (o.userData.vitesse ?? 8) * allure); });
}

/** Ajoute une fabrique (tours, palettes...). */
export const declarerModele = (type, fabrique) => { FABRIQUES[type] = fabrique; };
export { atelier, finir, GX, libre, rotor, contacts, STYLE_BOITIER };
