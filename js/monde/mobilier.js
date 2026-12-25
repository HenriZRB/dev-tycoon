import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from '../lib/three.js';
import { adresseFond, adresseIcone, APPLIS, imageDe } from '../bureau.js';
import { APPART as A, ETABLI, LIT, PORTE } from './plan.js';
import { atelier, etiquettes, finir, libre } from './objets.js';
import { rouleau } from './pieces/cables.js';

/** Objets utilisables : laptop, borne, porte, tableau électrique, bac, câbles, box. Leur face avant regarde +z. */

/** Pose un objet à sa place du plan. */
export function placer(objet, { x, y, z, cap = 0 }) {
  objet.position.set(x, y, z);
  objet.rotation.y = cap;
  return objet;
}

/** Tourne un modèle fabriqué face à -x pour qu'il regarde +z. */
function versAvant(g) {
  const avant = new Group();
  g.rotation.y = Math.PI / 2;
  avant.add(g);
  return avant;
}

function ecranPeint(l, h, largeur = 960, hauteur = 600) {
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const texture = new CanvasTexture(toile);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { toile, texture, ecran: new Mesh(new PlaneGeometry(l, h), new MeshBasicMaterial({ map: texture })) };
}

/** Toutes les bornes affichent la même chose : une seule image pour tout le monde. */
let bureau = null;

/** Borne tactile des hangars. */
export function borne() {
  const c = atelier();
  c.boite('metalSombre', 0, 0, 0, 0.56, 0.02, 0.42, libre({ teinte: '#23272c', arrondi: 0.008 }));
  c.boite('peint', 0, 0.02, -0.02, 0.2, 0.98, 0.13, libre({ teinte: '#eef0ef', arrondi: 0.03, segments: 3 }));
  c.boite('lumineux', 0, 0.1, 0.047, 0.012, 0.76, 0.004, libre({ teinte: '#ffb35c' }));
  for (const s of [-1, 1]) c.cylindre('metal', s * 0.2, 0.02, 0.13, 0.012, 0.006, libre({ teinte: '#aab1b7', segments: 8 }));
  const g = finir(c);
  const tete = atelier();
  tete.boite('plastique', 0, -0.235, -0.024, 0.74, 0.47, 0.046, libre({ teinte: '#1b1e22', arrondi: 0.016, segments: 3 }));
  tete.boite('metal', 0, -0.25, -0.04, 0.3, 0.06, 0.05, libre({ teinte: '#c4c9ce', arrondi: 0.008 }));
  const bloc = finir(tete);
  bureau ??= ecranPeint(0.68, 0.425);
  const { toile, texture } = bureau;
  const ecran = new Mesh(bureau.ecran.geometry, bureau.ecran.material);
  ecran.position.set(0, 0, 0.0008);
  bloc.add(ecran);
  bloc.position.set(0, 1.16, 0.02);
  bloc.rotation.x = -0.62;
  g.add(bloc);
  g.userData = { toile, texture, ecran };
  return g;
}

/** Laptop en aluminium, écran vers -z (l'utilisateur est assis au nord du bureau). */
export function laptop() {
  const c = atelier();
  const alu = '#c9cdd1';
  c.boite('metal', 0, 0.004, 0, 0.345, 0.013, 0.238, libre({ teinte: alu, arrondi: 0.0055, segments: 4 }));
  for (const [dx, dz] of [[-0.15, -0.1], [0.15, -0.1], [-0.15, 0.1], [0.15, 0.1]]) c.cylindre('mat', dx, 0, dz, 0.006, 0.004, libre({ teinte: '#101113', segments: 12 }));
  // L'utilisateur est du côté -z : clavier près de la charnière, pavé tactile devant lui.
  c.boite('mat', 0, 0.0166, 0.0165, 0.278, 0.0008, 0.128, libre({ teinte: '#15171a' }));
  [14, 14, 13, 12, 11].forEach((nombre, j) => {
    const pas = 0.272 / nombre;
    for (let i = 0; i < nombre; i += 1) c.boite('plastique', -0.136 + pas * (i + 0.5), 0.0168, 0.069 - j * 0.0212, pas - 0.0028, 0.0016, 0.0178, libre({ teinte: '#23262a' }));
  });
  for (const [x, l] of [[-0.115, 0.04], [-0.075, 0.026], [0, 0.11], [0.075, 0.026], [0.115, 0.04]]) c.boite('plastique', x, 0.0168, 0.069 - 0.0212 * 5, l, 0.0016, 0.0178, libre({ teinte: '#23262a' }));
  c.boite('metalSombre', 0, 0.0167, -0.083, 0.118, 0.0006, 0.058, libre({ teinte: '#b4b9be', arrondi: 0.0002 }));
  for (const s of [-1, 1]) for (let i = 0; i < 16; i += 1) c.cylindre('mat', s * 0.156, 0.0166, -0.03 + i * 0.0062, 0.0011, 0.0005, libre({ teinte: '#0b0c0e', segments: 6 }));
  // Prises sur les flancs
  for (const s of [-1, 1]) for (const dz of [-0.09, -0.074]) c.boite('mat', s * 0.1726, 0.009, dz, 0.0006, 0.0032, 0.009, libre({ teinte: '#08090a' }));
  const g = finir(c);
  // Capot articulé
  const capot = atelier();
  capot.boite('metal', 0, 0, 0, 0.345, 0.228, 0.0055, libre({ teinte: alu, arrondi: 0.0025, segments: 3 }));
  capot.boite('laque', 0, 0.004, -0.0029, 0.337, 0.22, 0.0008, libre({ teinte: '#060708' }));
  capot.forme('neon', etiquettes().plan('cube', { h: 0.018 }), 0, 0.114, 0.0031, { uvMonde: false, teinte: '#eef2f5' });
  const charniere = finir(capot);
  const { toile, texture, ecran } = ecranPeint(0.322, 0.201);
  ecran.position.set(0, 0.116, -0.0034);
  ecran.rotation.y = Math.PI;
  charniere.add(ecran);
  charniere.position.set(0, 0.0165, 0.116);
  charniere.rotation.x = 0.32;
  g.add(charniere);
  g.userData = { toile, texture, ecran };
  return g;
}

/** Porte d'entrée : pivot sur le bord sud. */
export function porte() {
  const l = PORTE.a - PORTE.de;
  const h = PORTE.haut - 0.012;
  const c = atelier();
  const vert = '#2f5d57';
  c.boite('peint', 0, 0.006, -l / 2, 0.045, h, l - 0.008, libre({ teinte: vert, arrondi: 0.004 }));
  for (const s of [-1, 1]) {
    for (const [y, hh] of [[0.18, 0.62], [0.98, 0.92]]) {
      for (const z of [-l * 0.27, -l * 0.73]) {
        c.boite('peint', s * 0.0225, y, z, 0.008, hh, l * 0.36, libre({ teinte: '#3a6f68', arrondi: 0.003 }));
        c.boite('peint', s * 0.0255, y + 0.045, z, 0.006, hh - 0.09, l * 0.36 - 0.09, libre({ teinte: vert, arrondi: 0.002 }));
      }
    }
    // Poignée, serrure, judas
    c.boite('metal', s * 0.027, 0.92, -l + 0.075, 0.008, 0.2, 0.042, libre({ teinte: '#d9b45f', arrondi: 0.003 }));
    c.cylindre('metal', s * 0.045, 1.04, -l + 0.075, 0.0085, 0.045, libre({ teinte: '#d9b45f', rz: Math.PI / 2, segments: 14 }));
    c.boite('metal', s * 0.066, 1.052, -l + 0.13, 0.013, 0.02, 0.13, libre({ teinte: '#d9b45f', arrondi: 0.006 }));
    c.cylindre('metal', s * 0.0275, 0.945, -l + 0.075, 0.011, 0.007, libre({ teinte: '#a9853c', rz: Math.PI / 2, segments: 18 }));
    c.cylindre('metal', s * 0.027, 1.53, -l / 2, 0.011, 0.007, libre({ teinte: '#d9b45f', rz: Math.PI / 2, segments: 18 }));
  }
  for (const y of [0.25, 1.05, 1.8]) c.cylindre('metal', 0.02, y, 0, 0.009, 0.09, libre({ teinte: '#d9b45f', segments: 12 }));
  const g = finir(c);
  g.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = true; });
  g.position.set(PORTE.x + 0.06, A.y, PORTE.a);
  return g;
}

/** Tableau électrique mural avec disjoncteurs, compteur et câbles. */
export function tableauElectrique() {
  const c = atelier();
  c.boite('metalSombre', 0, -0.34, 0, 0.09, 0.68, 0.46, libre({ teinte: '#d7dadb', arrondi: 0.008 }));
  c.boite('peint', -0.047, -0.31, 0, 0.006, 0.62, 0.4, libre({ teinte: '#eceeee', arrondi: 0.002 }));
  for (const yy of [0.05, -0.13]) {
    c.boite('mat', -0.051, yy - 0.055, 0, 0.004, 0.11, 0.34, libre({ teinte: '#2a2d31' }));
    for (let i = 0; i < 9; i += 1) {
      const zz = -0.148 + i * 0.037;
      c.boite('plastique', -0.056, yy - 0.047, zz, 0.012, 0.094, 0.0335, libre({ teinte: '#f4f5f3', arrondi: 0.002 }));
      c.boite('plastique', -0.066, yy - 0.012, zz, 0.012, 0.03, 0.017, libre({ teinte: i === 0 ? '#d8452e' : '#2b2f34', arrondi: 0.002 }));
      c.boite('mat', -0.0625, yy + 0.026, zz, 0.0008, 0.006, 0.012, libre({ teinte: '#3aa76d' }));
    }
  }
  c.boite('laque', -0.053, 0.19, 0.02, 0.006, 0.075, 0.2, libre({ teinte: '#10161a', arrondi: 0.002 }));
  c.forme('etiquette', etiquettes().plan('danger', { h: 0.075 }), -0.0515, 0.228, -0.145, { ry: -Math.PI / 2, uvMonde: false });
  c.boite('metalSombre', 0.02, 0.34, 0.1, 0.035, 0.9, 0.05, libre({ teinte: '#d7dadb' }));
  for (const dz of [-0.13, 0.0]) c.cylindre('metalSombre', 0.02, 0.33, dz, 0.012, 0.9, libre({ teinte: '#bfc4c7', segments: 10 }));
  const g = finir(c);
  const { toile, texture, ecran } = ecranPeint(0.19, 0.0705, 256, 96);
  ecran.position.set(-0.0568, 0.2275, 0.02);
  ecran.rotation.y = -Math.PI / 2;
  g.add(ecran);
  const avant = versAvant(g);
  avant.userData = { toile, texture };
  return avant;
}

/** Bac de recyclage : on y revend les pièces. */
export function bacRecyclage() {
  const c = atelier();
  c.boite('plastique', 0, 0.03, 0, 0.44, 0.56, 0.4, libre({ teinte: '#2f8f5b', arrondi: 0.035, segments: 4 }));
  c.boite('plastique', 0, 0.56, 0, 0.48, 0.05, 0.44, libre({ teinte: '#26794c', arrondi: 0.02, segments: 4 }));
  c.boite('mat', 0, 0.606, 0, 0.38, 0.006, 0.34, libre({ teinte: '#0d1712' }));
  c.boite('plastique', 0.2, 0.6, 0, 0.03, 0.03, 0.34, libre({ teinte: '#26794c', arrondi: 0.01 }));
  for (const dz of [-0.15, 0.15]) c.cylindre('mat', 0.17, 0.0, dz, 0.045, 0.05, libre({ teinte: '#17181a', rx: Math.PI / 2, segments: 18 }));
  c.forme('etiquette', etiquettes().plan('recyclage', { h: 0.24 }), -0.2215, 0.31, 0, { ry: -Math.PI / 2, uvMonde: false });
  return versAvant(finir(c));
}

/** Deux patères avec les câbles : courant (noir) et Ethernet (bleu). */
export function cables() {
  const g = new Group();
  const accrocher = (dx, genre) => {
    const o = new Group();
    const c = atelier();
    c.rond('metal', 0, 0.082, 0, 'z', [[0.013, 0], [0.013, 0.002], [0.0062, 0.003], [0.0052, 0.006], [0.0052, 0.05], [0.0085, 0.052], [0.0085, 0.056], [0, 0.057]], '#d9b45f', 16);
    const bobine = rouleau(genre);
    bobine.position.set(0, 0.006, 0.026);
    o.add(finir(c), bobine);
    o.position.x = dx;
    return o;
  };
  const courant = accrocher(-0.115, 'courant');
  const reseau = accrocher(0.115, 'reseau');
  g.add(courant, reseau);
  g.userData = { courant, reseau };
  return g;
}

/** Box Internet et bloc multiprise de l'établi. */
export function boxEtMultiprise() {
  const g = new Group();
  const c = atelier();
  const xb = ETABLI.x1 - 0.22;
  const yb = A.y + 2.035;
  const zb = A.z0 + 0.15;
  c.boite('plastique', xb, yb, zb, 0.23, 0.045, 0.16, libre({ teinte: '#f2f3f4', arrondi: 0.012, segments: 4 }));
  for (const dx of [-0.09, 0.09]) c.boite('plastique', xb + dx, yb + 0.03, zb - 0.06, 0.012, 0.16, 0.02, libre({ teinte: '#e4e6e8', arrondi: 0.005 }));
  for (let i = 0; i < 5; i += 1) c.boite('lumineux', xb - 0.06 + i * 0.03, yb + 0.02, zb + 0.0805, 0.007, 0.004, 0.001, libre({ teinte: i === 4 ? '#5fe0ff' : '#5dffa0' }));
  for (let i = 0; i < 4; i += 1) c.boite('mat', xb - 0.06 + i * 0.024, yb + 0.012, zb - 0.0803, 0.016, 0.014, 0.001, libre({ teinte: '#0a0b0c' }));
  // Multiprise fixée au mur, derrière l'établi
  const cx = (ETABLI.x0 + ETABLI.x1) / 2;
  const ym = ETABLI.y + 0.05;
  const zm = A.z0 + 0.02;
  c.boite('plastique', cx, ym, zm, 2.6, 0.055, 0.036, libre({ teinte: '#f2f3f4', arrondi: 0.006 }));
  for (let i = 0; i < 12; i += 1) {
    const px = cx - 1.2 + i * 0.218;
    c.cylindre('mat', px, ym + 0.0275 - 0.001, zm + 0.0185, 0.019, 0.002, libre({ teinte: '#c9cdd0', rx: Math.PI / 2, segments: 22 }));
    for (const d of [-0.007, 0.007]) c.cylindre('mat', px + d, ym + 0.0275 - 0.001, zm + 0.0196, 0.0024, 0.0012, libre({ teinte: '#0a0b0c', rx: Math.PI / 2, segments: 8 }));
  }
  g.add(finir(c));
  g.userData = { box: { x: xb, y: yb + 0.02, z: zb - 0.08 }, multiprise: { x: cx - 1.2, pas: 0.218, y: ym + 0.0275, z: zm + 0.0195 } };
  return g;
}

/**
 * La couette quand on est dessous : le buste, les jambes et les pieds la soulèvent, et le drap est rabattu dessus.
 * Elle recouvre toute celle du lit, et s'aplatit quand on se relève (échelle verticale).
 */
export function corpsSousCouette() {
  const l = 1.15;
  const bosse = (x, z, cx, cz, rx, rz, h) => {
    const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
    return d < 1 ? h * (1 - d) ** 0.7 : 0;
  };
  // z local : 0 aux pieds du lit, 1,5 sous le menton
  const relief = (x, z) => {
    const corps = [
      bosse(x, z, 0, 1.5, 0.3, 0.6, 0.15), bosse(x, z, 0, 1.0, 0.25, 0.48, 0.125),
      bosse(x, z, -0.095, 0.55, 0.14, 0.66, 0.1), bosse(x, z, 0.1, 0.57, 0.14, 0.66, 0.108),
      bosse(x, z, -0.085, 0.16, 0.13, 0.17, 0.155), bosse(x, z, 0.095, 0.17, 0.13, 0.17, 0.165),
    ];
    // Réunion douce : le tissu se tend entre les formes.
    const tendu = corps.reduce((s, h) => s + h ** 2.4, 0) ** (1 / 2.4);
    const plis = 0.004 * Math.sin(x * 27 + z * 9 + Math.sin(z * 7) * 2.2) + 0.003 * Math.sin(z * 21 - x * 15);
    const bord = Math.min(1, (l / 2 - Math.abs(x)) / 0.1) * Math.min(1, z / 0.09);
    return tendu + plis * (0.6 + tendu * 5) * bord + 0.004;
  };
  /** Bande de tissu entre deux distances. « epaisseur » la décolle du corps, « ourlet » arrondit son bord vers le visage. */
  const drap = (de, a, epaisseur, ourlet, pas) => {
    const [nx, nz] = [46, Math.round((a - de) / pas)];
    const hauteur = (x, z) => {
      const t = Math.max(0, (z - (a - ourlet)) / ourlet);
      const rond = Math.sqrt(Math.max(0, 1 - t * t));
      return (relief(x, z) + epaisseur) * (0.25 + 0.75 * rond) - (1 - rond) * 0.05;
    };
    const g = new BufferGeometry();
    const [positions, normales, uv, index] = [[], [], [], []];
    for (let j = 0; j <= nz; j += 1) {
      for (let i = 0; i <= nx; i += 1) {
        const x = (i / nx - 0.5) * l;
        const z = de + (j / nz) * (a - de);
        const e = 0.004;
        const n = [hauteur(x - e, z) - hauteur(x + e, z), 2 * e, hauteur(x, z - e) - hauteur(x, z + e)];
        const d = Math.hypot(...n);
        positions.push(x, hauteur(x, z), z);
        normales.push(...n.map((v) => v / d));
        uv.push(x * 1.4, z * 1.4);
        if (i < nx && j < nz) {
          const k = j * (nx + 1) + i;
          index.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
        }
      }
    }
    for (const [nom, liste, taille] of [['position', positions, 3], ['normal', normales, 3], ['uv', uv, 2]]) g.setAttribute(nom, new BufferAttribute(new Float32Array(liste), taille));
    g.setIndex(index);
    return g;
  };
  const c = atelier();
  c.forme('tissu', drap(0, 1.3, 0.007, 0.01, 0.021), 0, 0, 0, { uvMonde: false, teinte: '#bb573a' });
  c.forme('tissu', drap(1.16, 1.57, 0.036, 0.05, 0.012), 0, 0, 0, { uvMonde: false, teinte: '#f1ebe0' });
  const groupe = finir(c);
  groupe.position.set(LIT.x + 0.015, A.y + 0.5, LIT.z - 1.02);
  groupe.visible = false;
  return groupe;
}

const POLICE = 'Barlow, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

let papier = null;

/** Dessine le bureau du laptop sur son écran, comme dans sa page. « fond » : le moment du jour. */
export function peindreEcran({ toile, texture }, { heure, argent, mails, fond }, surArrivee) {
  const x = toile.getContext('2d');
  const { width: l, height: h } = toile;
  // Le fond d'écran précédent reste affiché le temps que le nouveau arrive.
  papier = imageDe(adresseFond(fond), surArrivee) ?? papier;
  x.fillStyle = '#27384c';
  x.fillRect(0, 0, l, h);
  if (papier) {
    const { naturalWidth: fl, naturalHeight: fh } = papier;
    const k = Math.max(l / fl, h / fh);
    x.drawImage(papier, (l - fl * k) / 2, (h - fh * k) / 2, fl * k, fh * k);
  }
  x.fillStyle = '#ffffff';
  x.shadowColor = 'rgba(0, 0, 0, 0.45)';
  x.shadowBlur = 8;
  x.textBaseline = 'middle';
  x.font = `600 25px ${POLICE}`;
  x.textAlign = 'left';
  x.fillText(heure, 22, 28);
  x.textAlign = 'right';
  x.fillText('Quitter', l - 22, 28);
  x.fillText(argent, l - 52 - x.measureText('Quitter').width, 28);
  const cote = h * 0.215;
  APPLIS.forEach(([id, nom], i) => {
    const cx = l / 2 + (i - (APPLIS.length - 1) / 2) * cote * 1.32;
    const cy = h * 0.46;
    const icone = imageDe(adresseIcone(id), surArrivee);
    if (icone) x.drawImage(icone, cx - cote / 2, cy - cote / 2, cote, cote);
    x.fillStyle = '#ffffff';
    x.font = `500 27px ${POLICE}`;
    x.textAlign = 'center';
    x.fillText(nom, cx, cy + cote * 0.64);
    if (id === 'mail' && mails > 0) {
      x.fillStyle = '#d3291f';
      x.beginPath();
      x.arc(cx + cote * 0.4, cy - cote * 0.34, 20, 0, 7);
      x.fill();
      x.fillStyle = '#ffffff';
      x.font = `600 25px ${POLICE}`;
      x.fillText(String(mails), cx + cote * 0.4, cy - cote * 0.335);
    }
  });
  x.shadowBlur = 0;
  x.shadowColor = 'transparent';
  texture.needsUpdate = true;
}

/** Affiche la consommation sur le compteur du tableau électrique. */
export function peindreCompteur({ toile, texture }, charge, capacite) {
  const x = toile.getContext('2d');
  x.fillStyle = '#0a1412';
  x.fillRect(0, 0, 256, 96);
  const plein = charge / capacite;
  x.fillStyle = plein > 0.9 ? '#ff7a5a' : '#6dffb0';
  x.font = '700 40px ui-monospace, Menlo, Consolas, monospace';
  x.textBaseline = 'middle';
  x.textAlign = 'right';
  x.fillText(`${charge.toLocaleString('fr-FR')} W`, 242, 36);
  x.globalAlpha = 0.25;
  x.fillRect(14, 68, 228, 12);
  x.globalAlpha = 1;
  x.fillRect(14, 68, 228 * Math.min(1, plein), 12);
  texture.needsUpdate = true;
}

/** Rideau métallique d'un hangar : origine en haut, il s'enroule en rapetissant. */
export function rideauMetallique(l, h, teinte) {
  const c = atelier();
  const pas = 0.115;
  const n = Math.round(h / pas);
  for (let i = 0; i < n; i += 1) c.boite('metalSombre', 0, -h + i * (h / n) + 0.004, (i % 2) * 0.004, l, h / n - 0.008, 0.035, libre({ teinte }));
  c.boite('metalSombre', 0, -h, 0, l, 0.09, 0.06, libre({ teinte: '#2b2f34' }));
  c.boite('mat', 0, -h, 0, l, h, 0.012, libre({ teinte: '#4b5258' }));
  for (const s of [-1, 1]) c.boite('metal', s * 0.4, -h + 0.55, 0.03, 0.16, 0.025, 0.03, libre({ teinte: '#d5dadd' }));
  return finir(c);
}

/** Panneau de façade d'un hangar : à vendre, puis le nom de l'usine. */
export function panneauFacade(l, h) {
  const { toile, texture, ecran } = ecranPeint(l, h, 1024, Math.round((1024 * h) / l));
  const c = atelier();
  c.boite('metalSombre', 0, -h / 2 - 0.05, -0.05, l + 0.1, h + 0.1, 0.09, libre({ teinte: '#1d2024', arrondi: 0.02 }));
  const g = finir(c);
  g.add(ecran);
  g.userData = { toile, texture };
  return g;
}

export function peindrePanneau({ toile, texture }, { nom, prix }) {
  const x = toile.getContext('2d');
  const { width: l, height: h } = toile;
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  if (prix !== null) {
    // Panneau d'agence : blanc, une bande rouge, l'essentiel en noir.
    x.fillStyle = '#f6f5f1';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#c62a20';
    x.fillRect(0, 0, l * 0.31, h);
    x.fillStyle = '#ffffff';
    x.font = `600 ${h * 0.33}px ${POLICE}`;
    x.fillText('À vendre', l * 0.035, h * 0.52, l * 0.25);
    x.fillStyle = '#16181b';
    x.font = `500 ${h * 0.27}px ${POLICE}`;
    x.fillText(nom, l * 0.345, h * 0.52, l * 0.3);
    x.textAlign = 'right';
    x.font = `600 ${h * 0.4}px ${POLICE}`;
    x.fillText(prix, l * 0.965, h * 0.52, l * 0.32);
  } else {
    x.fillStyle = '#16181b';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#ffffff';
    x.textAlign = 'center';
    x.font = `600 ${h * 0.56}px ${POLICE}`;
    x.fillText('IA Factory', l / 2, h * 0.52, l * 0.9);
  }
  texture.needsUpdate = true;
}
