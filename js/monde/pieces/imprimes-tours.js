import { CONFIG } from '../../config.js';
import { GX, STYLE_PRO } from './cartes.js';
import { MEMOIRES } from './gravures.js';

/** Écrans, plaques, repères et façades des tours de data center, dessinés dans la planche d'étiquettes commune. */

export const STYLE_TOUR = [
  { cadre: '#24282d', flanc: '#30353b', accent: '#ffb35c', bandeau: '#1a1d21', trait: '#ffffff', pale: '#50585f' },
  { cadre: '#3b444d', flanc: '#4c555f', accent: '#5fe0ff', bandeau: '#20262c', trait: '#ffffff', pale: '#5b656e' },
  { cadre: '#e9ecee', flanc: '#d5dade', accent: '#5dffb0', bandeau: '#dfe3e6', trait: '#2b3137', pale: '#aab3ba', clair: true },
  { cadre: '#17191c', flanc: '#1f2226', accent: '#ff9a4a', bandeau: '#111315', trait: '#f2c79a', pale: '#8a5f3c' },
];

export const STYLE_PALETTE = [
  { tole: '#31363c', facade: '#22262b', accent: '#ffb35c', trait: '#ffffff', metal: '#aeb5bb' },
  { tole: '#434d57', facade: '#2f3841', accent: '#5fe0ff', trait: '#ffffff', metal: '#b9c4cc' },
  { tole: '#d5dade', facade: '#e6eaec', accent: '#5dffb0', trait: '#2b3137', metal: '#c4c9ce', clair: true },
  { tole: '#24272b', facade: '#17191c', accent: '#ff9a4a', trait: '#f2c79a', metal: '#c08c4e', eau: true },
];

/** Suite de nombres toujours la même, pour des dessins vivants mais identiques à chaque partie. */
const suite = (graine) => {
  let k = graine;
  return () => {
    k = (k * 16807) % 2147483647;
    return k / 2147483647;
  };
};

const texte = (x, contenu, px, py, taille, couleur, { graisse = 500, aligne = 'left', police } = {}) => {
  x.font = `${graisse} ${taille}px ${police}`;
  x.textAlign = aligne;
  x.fillStyle = couleur;
  x.fillText(contenu, px, py);
  return px + x.measureText(contenu).width;
};

/** Hélice vue de face : pales courbes, moyeu, anneau. */
function helice(x, cx, cy, r, { fond, pale, moyeu, anneau, nombre = 9 }) {
  x.fillStyle = fond;
  x.beginPath();
  x.arc(cx, cy, r, 0, 7);
  x.fill();
  x.fillStyle = pale;
  for (let i = 0; i < nombre; i += 1) {
    const a = (i / nombre) * Math.PI * 2;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25);
    x.quadraticCurveTo(cx + Math.cos(a + 0.12) * r * 0.7, cy + Math.sin(a + 0.12) * r * 0.7, cx + Math.cos(a + 0.52) * r * 0.94, cy + Math.sin(a + 0.52) * r * 0.94);
    x.lineTo(cx + Math.cos(a + 0.92) * r * 0.94, cy + Math.sin(a + 0.92) * r * 0.94);
    x.quadraticCurveTo(cx + Math.cos(a + 0.62) * r * 0.6, cy + Math.sin(a + 0.62) * r * 0.6, cx + Math.cos(a + 0.6) * r * 0.25, cy + Math.sin(a + 0.6) * r * 0.25);
    x.fill();
  }
  x.fillStyle = moyeu;
  x.beginPath();
  x.arc(cx, cy, r * 0.3, 0, 7);
  x.fill();
  x.strokeStyle = anneau;
  x.lineWidth = Math.max(1.5, r * 0.07);
  x.beginPath();
  x.arc(cx, cy, r * 0.98, 0, 7);
  x.stroke();
}

/** Écran de contrôle d'une tour : charge, température, courbe et état des quatre étages. */
function ecranTour(x, l, h, police, { nom, watts }, { accent }, i) {
  const r = suite(911 + i * 37);
  x.fillStyle = '#070b0f';
  x.fillRect(0, 0, l, h);
  texte(x, nom, 18, 40, 28, '#ffffff', { graisse: 600, police });
  texte(x, `max. ${Math.round(watts / 1000)} kW`, l - 18, 40, 22, 'rgba(255,255,255,0.62)', { aligne: 'right', police });
  x.fillStyle = 'rgba(255,255,255,0.16)';
  x.fillRect(18, 54, l - 36, 1.5);
  // Courbe de charge, avec son aplat
  x.beginPath();
  let v = 128;
  const points = [];
  for (let k = 0; k <= 30; k += 1) {
    v = Math.max(78, Math.min(150, v + (r() - 0.55) * 22));
    points.push([18 + k * 7.6, v]);
  }
  points.forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.strokeStyle = accent;
  x.lineWidth = 3;
  x.stroke();
  x.lineTo(points.at(-1)[0], 160);
  x.lineTo(18, 160);
  x.globalAlpha = 0.18;
  x.fillStyle = accent;
  x.fill();
  x.globalAlpha = 1;
  // À droite, deux mesures
  texte(x, `${[24, 27, 22, 21][i]}°`, l - 18, 112, 46, '#ffffff', { graisse: 400, aligne: 'right', police });
  texte(x, 'air', l - 18, 140, 20, 'rgba(255,255,255,0.62)', { aligne: 'right', police });
  // Une barre par étage
  for (let k = 0; k < 4; k += 1) {
    const y = 180 + k * 17;
    texte(x, String(4 - k), 18, y + 8, 15, 'rgba(255,255,255,0.7)', { police });
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(38, y, l - 56, 7);
    x.fillStyle = accent;
    x.fillRect(38, y, (l - 56) * (0.52 + r() * 0.4), 7);
  }
}

/** Façade d'un commutateur réseau : 24 prises sur deux rangs, voyants, quatre ports optiques. */
function reseau(x, l, h, police) {
  x.fillStyle = '#1c2024';
  x.fillRect(0, 0, l, h);
  texte(x, 'SW 24', 12, 30, 22, '#ffffff', { graisse: 600, police });
  const r = suite(77);
  for (let i = 0; i < 12; i += 1) {
    for (const k of [0, 1]) {
      const px = 98 + i * 36 + Math.floor(i / 6) * 10;
      const py = 5 + k * 21;
      x.fillStyle = '#8b939a';
      x.fillRect(px, py, 28, 18);
      x.fillStyle = '#050607';
      x.fillRect(px + 2, py + 2, 24, 14);
      x.fillStyle = '#d9b45f';
      for (let j = 0; j < 8; j += 1) x.fillRect(px + 5 + j * 2.4, k ? py + 11 : py + 3, 1.2, 4);
      x.fillStyle = r() > 0.25 ? '#5dff8a' : '#ffcf5a';
      x.fillRect(px + 30, py + 3, 3, 5);
    }
  }
  for (let i = 0; i < 4; i += 1) {
    x.fillStyle = '#aab1b7';
    x.fillRect(560 + i * 32, 8, 26, 30);
    x.fillStyle = '#060708';
    x.fillRect(563 + i * 32, 12, 20, 22);
  }
}

export function preparerImprimesTours(e) {
  const { tour, palette, carteGraphique } = CONFIG.pieces;

  tour.modeles.forEach((m, i) => {
    const s = STYLE_TOUR[i];
    e.dessin(`ecran-tour-${i}`, 380, 252, (x, l, h, police) => ecranTour(x, l, h, police, m, s, i));
    // Nom en grand, pour les flancs
    e.texte(`flanc-tour-${i}`, m.nom.replace('Tour ', ''), { px: 120, graisse: 600 });
    e.texte(`nom-tour-${i}`, m.nom, { px: 44, graisse: 600, espace: 1 });
    // Bandeau vu de loin : six ventilateurs et l'écran allumé
    e.dessin(`bandeau-${i}`, 560, 110, (x, l, h) => {
      x.fillStyle = s.bandeau;
      x.fillRect(0, 0, l, h);
      for (let k = 0; k < 6; k += 1) helice(x, 44 + k * 65, 55, 29, { fond: '#08090a', pale: s.pale, moyeu: s.bandeau, anneau: s.accent, nombre: 7 });
      x.fillStyle = '#070b0f';
      x.fillRect(436, 16, 108, 76);
    });
    e.dessin(`plaque-tour-${i}`, 300, 150, (x, l, h, police) => {
      x.fillStyle = '#d3d7da';
      x.fillRect(0, 0, l, h);
      x.strokeStyle = '#4a5057';
      x.lineWidth = 2;
      x.strokeRect(7, 7, l - 14, h - 14);
      texte(x, m.nom, 20, 42, 30, '#17191c', { graisse: 600, police });
      texte(x, `400 V ~  50 Hz  ${Math.round(m.watts / 690)} A`, 20, 70, 19, '#2b3035', { police });
      texte(x, `Charge max. ${1200 + i * 200} kg`, 20, 94, 19, '#2b3035', { police });
      const r = suite(33 + i);
      for (let p = 20; p < 186;) {
        const w = 1 + Math.floor(r() * 4);
        x.fillStyle = '#17191c';
        x.fillRect(p, 106, w, 28);
        p += w + 1 + Math.floor(r() * 3);
      }
      texte(x, `N° ${4107 + i * 311}`, 200, 128, 19, '#2b3035', { police });
    });
  });

  // Montants : trous carrés par trois et numéros d'unité, couchés pour tenir dans la planche
  for (const [i, trait] of [[0, '#c9ced2'], [1, '#4a5259']]) {
    for (const moitie of [0, 1]) {
      e.dessin(`rail-${i}-${moitie}`, 924, 30, (x, l, h, police) => {
        for (let u = 0; u < 21; u += 1) {
          const px = u * 44;
          for (const d of [6, 20, 34]) {
            x.fillStyle = '#07080a';
            x.fillRect(px + d, 10, 9, 9);
            x.strokeStyle = trait;
            x.globalAlpha = 0.5;
            x.lineWidth = 1;
            x.strokeRect(px + d - 0.5, 9.5, 10, 10);
            x.globalAlpha = 1;
          }
          x.save();
          x.translate(px + 24, 26);
          x.rotate(-Math.PI / 2);
          texte(x, String(u + 1 + moitie * 21), -1, 0, 9, trait, { aligne: 'left', police });
          x.restore();
        }
      });
    }
  }
  e.dessin('reseau', 700, 47, reseau);
  e.dessin('tension', 220, 96, (x, l, h, police) => {
    x.fillStyle = '#ffcf33';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#16181b';
    x.beginPath();
    x.moveTo(46, 12);
    x.lineTo(82, 80);
    x.lineTo(10, 80);
    x.fill();
    x.fillStyle = '#ffcf33';
    x.beginPath();
    x.moveTo(50, 28);
    x.lineTo(36, 56);
    x.lineTo(46, 56);
    x.lineTo(41, 76);
    x.lineTo(58, 48);
    x.lineTo(48, 48);
    x.fill();
    texte(x, '400 V', 96, 48, 38, '#16181b', { graisse: 600, police });
    texte(x, 'Couper avant', 96, 72, 17, '#16181b', { graisse: 600, police });
    texte(x, 'd’ouvrir', 96, 89, 17, '#16181b', { graisse: 600, police });
  });

  palette.modeles.forEach(({ nom, gpu }, i) => {
    const s = STYLE_PALETTE[i];
    e.texte(`nom-palette-${i}`, nom, { px: 44, graisse: 600, espace: 0.5 });
    e.dessin(`ecran-palette-${i}`, 220, 74, (x, l, h, police) => {
      x.fillStyle = '#060a0e';
      x.fillRect(0, 0, l, h);
      texte(x, `${gpu} GPU`, 10, 32, 25, '#ffffff', { graisse: 600, police });
      texte(x, s.eau ? '31 °C   4,2 l/min' : '34 °C   2 100 tr/min', 10, 60, 18, 'rgba(255,255,255,0.72)', { police });
      const r = suite(501 + i * 13);
      for (let k = 0; k < 9; k += 1) {
        const v = 8 + r() * 24;
        x.fillStyle = k > 6 ? '#ffffff' : s.accent;
        x.fillRect(l - 84 + k * 8.4, 34 - v, 5.4, v);
      }
    });
    // Façade vue de loin
    e.dessin(`facade-palette-${i}`, 720, 48, (x, l, h, police) => {
      x.fillStyle = s.facade;
      x.fillRect(0, 0, l, h);
      texte(x, nom, 44, 32, 24, s.trait, { graisse: 600, police });
      for (let k = 0; k < 6; k += 1) {
        x.fillStyle = s.clair ? '#b9c0c6' : '#0c0e10';
        x.fillRect(262 + k * 42, 7, 36, 34);
        x.fillStyle = s.metal;
        x.fillRect(262 + k * 42, 7, 36, 5);
      }
      x.fillStyle = '#060a0e';
      x.fillRect(556, 8, 104, 32);
      x.fillStyle = s.metal;
      for (const a of [14, l - 24]) x.fillRect(a, 6, 10, 36);
    });
  });
  for (let i = 0; i < 8; i += 1) e.texte(`gpu-${i}`, `GPU ${i}`, { px: 26, graisse: 600, marge: 3 });
  // Tiroir de disque : grille en nid d'abeille et capacité
  e.dessin('disque', 150, 116, (x, l, h, police) => {
    x.fillStyle = '#14171a';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#030405';
    for (let j = 0; j < 7; j += 1) for (let i = 0; i < 13; i += 1) {
      x.beginPath();
      x.arc(9 + i * 11.2 + (j % 2) * 5.6, 42 + j * 9.8, 4, 0, 7);
      x.fill();
    }
    texte(x, '7,68 To', 10, 24, 20, '#dfe4e8', { graisse: 600, police });
  });

  // Cartes debout : mémoire inscrite sous le nom, et face complète pour les tours lointaines
  carteGraphique.modeles.slice(0, MEMOIRES.length).forEach(({ nom, pro }, n) => {
    if (pro) {
      e.texte(`face-${nom}`, nom, { px: 92, graisse: 600, espace: 1 });
      e.texte(`mem-${nom}`, MEMOIRES[n], { px: 26, graisse: 500, marge: 4 });
      const s = STYLE_PRO[n];
      e.dessin(`loin-${nom}`, 74, 176, (x, l, h, police) => {
        x.fillStyle = s.coque;
        x.fillRect(0, 0, l, h);
        x.strokeStyle = s.bord;
        x.lineWidth = 2;
        x.strokeRect(4, 4, l - 8, h - 8);
        texte(x, nom, l / 2, 40, 23, s.texte, { graisse: 600, aligne: 'center', police });
        for (let k = 0; k < 7 && !s.eau; k += 1) {
          x.fillStyle = s.clair ? '#59626a' : '#0a0b0d';
          x.fillRect(13 + k * 7.4, 72, 3.8, 88);
        }
        if (s.eau) {
          x.strokeStyle = s.bord;
          x.lineWidth = 4;
          x.beginPath();
          x.arc(l / 2, 116, 21, 0, 7);
          x.stroke();
        }
      });
      return;
    }
    const g = GX[n];
    e.dessin(`loin-${nom}`, 74, 176, (x, l, h) => {
      x.fillStyle = g.coque;
      x.fillRect(0, 0, l, h);
      x.fillStyle = g.second;
      x.fillRect(4, h * 0.2, l - 8, h * 0.6);
      x.fillStyle = g.coin ?? g.accent;
      if (g.haute) for (const y of [4, h - 24]) x.fillRect(4, y, l - 8, 20);
      const pas = h / g.ventilos;
      for (let k = 0; k < g.ventilos; k += 1) helice(x, l / 2, pas * (k + 0.5), Math.min(pas * 0.47, l * 0.44), { fond: '#0a0b0d', pale: g.blanc ? '#aab2b8' : '#5b646c', moyeu: '#22262b', anneau: g.lueur ?? g.accent });
    });
  });
}
