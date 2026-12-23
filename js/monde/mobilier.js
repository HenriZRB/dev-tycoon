import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from '../lib/three.js';
import { APPART as A, ETABLI, OBJETS, PORTE } from './plan.js';
import { atelier, etiquettes, finir, libre } from './objets.js';

/** Objets fixes et utilisables : laptop, porte, tableau électrique, bac, câbles, box. */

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
  const toile = document.createElement('canvas');
  toile.width = 960;
  toile.height = 600;
  const texture = new CanvasTexture(toile);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const ecran = new Mesh(new PlaneGeometry(0.322, 0.201), new MeshBasicMaterial({ map: texture }));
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
  const { x, y, z } = OBJETS.tableau;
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
  const toile = document.createElement('canvas');
  toile.width = 256;
  toile.height = 96;
  const texture = new CanvasTexture(toile);
  texture.colorSpace = SRGBColorSpace;
  const ecran = new Mesh(new PlaneGeometry(0.19, 0.0705), new MeshBasicMaterial({ map: texture }));
  ecran.position.set(-0.0568, 0.2275, 0.02);
  ecran.rotation.y = -Math.PI / 2;
  g.add(ecran);
  g.position.set(x, y, z);
  g.userData = { toile, texture };
  return g;
}

/** Bac de recyclage : on y revend les pièces. */
export function bacRecyclage() {
  const { x, y, z } = OBJETS.bac;
  const c = atelier();
  c.boite('plastique', 0, 0.03, 0, 0.44, 0.56, 0.4, libre({ teinte: '#2f8f5b', arrondi: 0.035, segments: 4 }));
  c.boite('plastique', 0, 0.56, 0, 0.48, 0.05, 0.44, libre({ teinte: '#26794c', arrondi: 0.02, segments: 4 }));
  c.boite('mat', 0, 0.606, 0, 0.38, 0.006, 0.34, libre({ teinte: '#0d1712' }));
  c.boite('plastique', 0.2, 0.6, 0, 0.03, 0.03, 0.34, libre({ teinte: '#26794c', arrondi: 0.01 }));
  for (const dz of [-0.15, 0.15]) c.cylindre('mat', 0.17, 0.0, dz, 0.045, 0.05, libre({ teinte: '#17181a', rx: Math.PI / 2, segments: 18 }));
  c.forme('etiquette', etiquettes().plan('recyclage', { h: 0.24 }), -0.2215, 0.31, 0, { ry: -Math.PI / 2, uvMonde: false });
  const g = finir(c);
  g.position.set(x, y, z);
  return g;
}

/** Deux patères avec les câbles : courant (noir) et Ethernet (bleu). */
export function cables() {
  const { x, y, z } = OBJETS.cables;
  const g = new Group();
  const rouleau = (dx, teinte, prise) => {
    const c = atelier();
    c.cylindre('metal', 0, 0.115, 0.045, 0.008, 0.07, libre({ teinte: '#d9b45f', rx: Math.PI / 2, segments: 12 }));
    for (let i = 0; i < 5; i += 1) c.forme('mat', new TorusGeometry(0.078 + (i % 2) * 0.006, 0.0062, 8, 36), (i - 2) * 0.002, 0.06 - (i % 3) * 0.006, 0.026 + i * 0.0085, { teinte, sy: 1.18, rz: i * 0.4 });
    c.boite('plastique', 0.0, -0.055, 0.05, 0.016, 0.034, 0.024, libre({ teinte: prise, arrondi: 0.003 }));
    c.boite('metal', 0.0, -0.066, 0.05, 0.009, 0.012, 0.012, libre({ teinte: '#e2b455' }));
    const o = finir(c);
    o.position.x = dx;
    return o;
  };
  const courant = rouleau(-0.115, '#1b1d20', '#2b2f34');
  const reseau = rouleau(0.115, '#2f7de0', '#dfe6ec');
  g.add(courant, reseau);
  g.position.set(x, y, z);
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
  g.userData = { box: { x: xb, y: yb + 0.02, z: zb - 0.08 }, multiprise: { y: ym + 0.0275, z: zm + 0.02 } };
  return g;
}

/** Dessine le bureau du laptop sur son écran. */
export function peindreEcran({ toile, texture }, { heure, argent, mails }) {
  const x = toile.getContext('2d');
  const { width: l, height: h } = toile;
  const police = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const fond = x.createLinearGradient(0, 0, l, h);
  fond.addColorStop(0, '#16343c');
  fond.addColorStop(0.55, '#b4553b');
  fond.addColorStop(1, '#f0b45c');
  x.fillStyle = fond;
  x.fillRect(0, 0, l, h);
  x.fillStyle = 'rgba(255, 236, 205, 0.9)';
  x.beginPath();
  x.arc(l * 0.87, h * 0.5, 78, 0, 7);
  x.fill();
  x.fillStyle = 'rgba(22, 52, 60, 0.92)';
  for (const [cx, cy, r] of [[120, 640, 220], [430, 700, 240], [760, 660, 230], [960, 620, 180]]) {
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.fill();
  }
  x.fillStyle = 'rgba(8, 16, 20, 0.55)';
  x.fillRect(0, 0, l, 40);
  x.fillStyle = '#ffffff';
  x.font = `600 22px ${police}`;
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  x.fillText('IA Factory', 20, 21);
  x.textAlign = 'right';
  x.fillText(`${argent}     ${heure}`, l - 20, 21);
  const applis = [['Navigateur', '#f2f4f5', '#d8573d'], ['Mail', '#e3574a', '#ffffff'], ['Mon IA', '#17212b', '#5fe0ff']];
  applis.forEach(([nom, couleur, motif], i) => {
    const px = 252 + i * 176;
    const py = 236;
    x.fillStyle = couleur;
    x.beginPath();
    x.roundRect(px, py, 104, 104, 26);
    x.fill();
    x.strokeStyle = motif;
    x.fillStyle = motif;
    x.lineWidth = 7;
    x.lineJoin = 'round';
    x.beginPath();
    if (i === 0) {
      x.arc(px + 52, py + 52, 28, 0, 7);
      x.moveTo(px + 24, py + 52);
      x.lineTo(px + 80, py + 52);
      x.moveTo(px + 52, py + 24);
      x.ellipse(px + 52, py + 52, 12, 28, 0, 0, 7);
      x.stroke();
    } else if (i === 1) {
      x.roundRect(px + 22, py + 31, 60, 43, 7);
      x.moveTo(px + 24, py + 35);
      x.lineTo(px + 52, py + 57);
      x.lineTo(px + 80, py + 35);
      x.stroke();
    } else {
      x.arc(px + 52, py + 52, 26, 0, 7);
      x.stroke();
      x.beginPath();
      x.arc(px + 52, py + 52, 11, 0, 7);
      x.fill();
    }
    if (i === 1 && mails > 0) {
      x.fillStyle = '#ffcf33';
      x.beginPath();
      x.arc(px + 98, py + 8, 20, 0, 7);
      x.fill();
      x.fillStyle = '#1c1c1c';
      x.font = `800 24px ${police}`;
      x.textAlign = 'center';
      x.fillText(String(mails), px + 98, py + 10);
    }
    x.fillStyle = '#ffffff';
    x.font = `600 21px ${police}`;
    x.textAlign = 'center';
    x.fillText(nom, px + 52, py + 134);
  });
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
