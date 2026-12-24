import { CONFIG } from '../../../config.js';
import { euros, prixTexte } from '../../../ui/dom.js';
import { Etiquettes } from '../../etiquettes.js';
import { hasard } from '../commun.js';

/** Ce qui est écrit ou peint au marché : ardoises, enseignes, et tout le bric-à-brac de la brocante. Rien de vrai, sauf les prix. */

let planche = null;
export const imprimesMarche = () => planche;

const TAU = Math.PI * 2;
const CRAIE = '#f4f0e4';
const OCRE = '#f3c66b';

/** Fond d'ardoise, avec des traces de chiffon. */
function fondArdoise(x, l, h, graine) {
  x.fillStyle = '#1e2624';
  x.fillRect(0, 0, l, h);
  const r = hasard(graine);
  for (let i = 0; i < 26; i += 1) {
    x.strokeStyle = `rgba(255, 255, 255, ${0.012 + r() * 0.025})`;
    x.lineWidth = 8 + r() * 22;
    x.beginPath();
    const y = r() * h;
    x.moveTo(-10, y);
    x.quadraticCurveTo(l / 2, y + (r() - 0.5) * 60, l + 10, y + (r() - 0.5) * 30);
    x.stroke();
  }
}

/** Écrit au milieu, en serrant si le mot est trop long. */
function centrer(x, texte, cx, y, large, taille, police, graisse = 600) {
  x.textAlign = 'center';
  x.font = `${graisse} ${taille}px ${police}`;
  x.fillText(texte, cx, y, large);
}

/** Petite ardoise : un nom, et son prix s'il se vend au joueur. */
const ardoise = (e, cle, nom, prix = null) => e.dessin(cle, prix ? 196 : 168, prix ? 116 : 60, (x, l, h, police) => {
  fondArdoise(x, l, h, cle.length * 31 + 7);
  x.fillStyle = CRAIE;
  if (!prix) {
    centrer(x, nom, l / 2, h / 2 + 11, l - 18, 32, police);
    return;
  }
  centrer(x, nom, l / 2, 41, l - 18, 32, police);
  x.fillStyle = OCRE;
  centrer(x, prix, l / 2, 96, l - 24, 50, police);
}, 0.8);

const LEGUMES = { oranges: 'Oranges', tomates: 'Tomates', citrons: 'Citrons', poivrons: 'Poivrons', carottes: 'Carottes', salades: 'Salades', radis: 'Radis', courgettes: 'Courgettes', poireaux: 'Poireaux' };
const EN_RAYON = { pomme: 'Pommes', banane: 'Bananes', fraises: 'Fraises' };

function menuCrepes(e) {
  e.dessin('menu-crepes', 400, 330, (x, l, h, police) => {
    fondArdoise(x, l, h, 91);
    x.fillStyle = OCRE;
    centrer(x, 'Nos crêpes', l / 2, 62, l - 40, 50, police);
    x.strokeStyle = 'rgba(244, 240, 228, 0.6)';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(70, 82);
    x.quadraticCurveTo(l / 2, 92, l - 70, 80);
    x.stroke();
    Object.values(CONFIG.repas).filter((r) => r.etal === 'crepier').forEach(({ nom, prix }, i) => {
      const y = 142 + i * 58;
      x.font = `500 37px ${police}`;
      x.textAlign = 'left';
      x.fillStyle = CRAIE;
      const court = nom.replace(/^Crêpe (au|aux) /, '');
      const titre = court.charAt(0).toUpperCase() + court.slice(1);
      x.fillText(titre, 34, y);
      const [a, b] = [34 + x.measureText(titre).width + 12, l - 34 - x.measureText(prixTexte(prix)).width - 10];
      x.fillStyle = 'rgba(244, 240, 228, 0.45)';
      for (let d = a; d < b; d += 12) x.fillRect(d, y - 5, 4, 4);
      x.textAlign = 'right';
      x.fillStyle = OCRE;
      x.fillText(prixTexte(prix), l - 34, y);
    });
    x.fillStyle = 'rgba(244, 240, 228, 0.8)';
    centrer(x, 'faites devant vous', l / 2, h - 20, l - 40, 25, police, 500);
  }, 0.85);
}

/** Une crêpe vue de dessus : dorée, avec sa dentelle brune. */
function crepe(e, cle, fond, graine) {
  e.dessin(cle, 220, 220, (x, l) => {
    const r = hasard(graine);
    x.translate(l / 2, l / 2);
    const contour = (k) => {
      x.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const a = (i / 60) * TAU;
        const d = (l / 2 - 5) * k * (1 + 0.018 * Math.sin(a * 5 + graine) + 0.012 * Math.sin(a * 11) + 0.008 * Math.sin(a * 23));
        x.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      x.closePath();
    };
    contour(1);
    x.fillStyle = '#a4621f';
    x.fill();
    contour(0.975);
    x.fillStyle = fond;
    x.fill();
    x.clip();
    // Des dizaines d'anneaux bruns qui se touchent : la marque des bulles
    for (let i = 0; i < 330; i += 1) {
      const [a, d] = [r() * TAU, Math.sqrt(r()) * (l / 2)];
      const q = 2 + r() * 7.5;
      x.strokeStyle = `rgba(${150 + r() * 30}, ${82 + r() * 26}, 28, ${0.14 + r() * 0.34})`;
      x.lineWidth = 0.8 + r() * 2.6;
      x.beginPath();
      x.ellipse(Math.cos(a) * d, Math.sin(a) * d, q, q * (0.6 + r() * 0.4), r() * 3, 0, TAU);
      x.stroke();
    }
    for (let i = 0; i < 90; i += 1) {
      const [a, d] = [r() * TAU, (0.55 + 0.45 * Math.sqrt(r())) * (l / 2)];
      x.fillStyle = `rgba(150, 84, 26, ${0.08 + r() * 0.22})`;
      x.beginPath();
      x.arc(Math.cos(a) * d, Math.sin(a) * d, 2 + r() * 6, 0, TAU);
      x.fill();
    }
  }, 0.85);
}

/* Brocante */

/** Mappemonde à l'ancienne : des mers claires, des terres à peu près à leur place. */
function mappemonde(e) {
  e.dessin('mappemonde', 340, 170, (x, l, h) => {
    x.fillStyle = '#7fa9a6';
    x.fillRect(0, 0, l, h);
    x.strokeStyle = 'rgba(255, 250, 225, 0.35)';
    x.lineWidth = 0.8;
    for (let i = 0; i <= 12; i += 1) {
      x.beginPath();
      x.moveTo((i / 12) * l, 0);
      x.lineTo((i / 12) * l, h);
      if (i <= 6) {
        x.moveTo(0, (i / 6) * h);
        x.lineTo(l, (i / 6) * h);
      }
      x.stroke();
    }
    const terres = [
      ['#d9b36a', [[30, 30], [62, 22], [98, 24], [112, 40], [96, 58], [84, 62], [80, 76], [66, 70], [52, 56], [38, 44]]],
      ['#c98f56', [[88, 84], [108, 86], [122, 100], [114, 122], [102, 146], [96, 140], [94, 112], [84, 96]]],
      ['#e0c98a', [[158, 32], [186, 24], [198, 36], [190, 50], [176, 54], [160, 52], [152, 44]]],
      ['#cf9f58', [[154, 62], [184, 60], [204, 72], [208, 88], [196, 104], [188, 128], [176, 128], [172, 100], [156, 88], [148, 74]]],
      ['#d8a765', [[196, 26], [240, 16], [296, 22], [318, 36], [296, 56], [280, 72], [262, 74], [250, 86], [238, 70], [214, 62], [200, 48]]],
      ['#c98f56', [[276, 104], [304, 102], [314, 118], [298, 130], [278, 122]]],
      ['#efe6d0', [[0, 160], [80, 154], [180, 160], [270, 153], [340, 160], [340, 170], [0, 170]]],
    ];
    for (const [teinte, points] of terres) {
      x.beginPath();
      points.forEach(([a, b], i) => {
        const [c, d] = points[(i + 1) % points.length];
        if (!i) x.moveTo((a + c) / 2, (b + d) / 2);
        else x.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
      });
      const [a, b] = points[0];
      const [c, d] = points[1];
      x.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
      x.fillStyle = teinte;
      x.fill();
      x.strokeStyle = 'rgba(90, 58, 26, 0.55)';
      x.lineWidth = 1.2;
      x.stroke();
    }
  });
}

/** Tapis à franges : un médaillon, des bordures. */
function tapis(e) {
  e.dessin('tapis-persan', 330, 220, (x, l, h) => {
    const cadre = (m, teinte) => {
      x.fillStyle = teinte;
      x.fillRect(m, m, l - m * 2, h - m * 2);
    };
    cadre(0, '#5e1d1f');
    cadre(7, '#d9b77a');
    cadre(10, '#25364c');
    for (let i = 0; i < 26; i += 1) for (const y of [21, h - 21]) {
      x.fillStyle = i % 2 ? '#c9553a' : '#e0c58c';
      x.beginPath();
      x.arc(20 + (i * (l - 40)) / 25, y, 4.6, 0, TAU);
      x.fill();
    }
    for (let i = 0; i < 14; i += 1) for (const px of [21, l - 21]) {
      x.fillStyle = i % 2 ? '#c9553a' : '#e0c58c';
      x.beginPath();
      x.arc(px, 34 + (i * (h - 68)) / 13, 4.6, 0, TAU);
      x.fill();
    }
    cadre(32, '#d9b77a');
    cadre(35, '#8c2b26');
    const r = hasard(12);
    for (let i = 0; i < 150; i += 1) {
      const [a, b] = [42 + r() * (l - 84), 42 + r() * (h - 84)];
      x.fillStyle = ['#d9b77a', '#25364c', '#c9764a', '#3f5f55'][Math.floor(r() * 4)];
      x.beginPath();
      x.ellipse(a, b, 1.6 + r() * 2.6, 1.4 + r() * 1.6, r() * 3, 0, TAU);
      x.fill();
    }
    x.translate(l / 2, h / 2);
    for (const [k, teinte] of [[1, '#25364c'], [0.86, '#d9b77a'], [0.8, '#a33a2c'], [0.5, '#25364c'], [0.4, '#e0c58c'], [0.2, '#a33a2c']]) {
      x.fillStyle = teinte;
      x.beginPath();
      for (let i = 0; i <= 64; i += 1) {
        const a = (i / 64) * TAU;
        const d = k * (1 + 0.09 * Math.cos(a * 8));
        x.lineTo(Math.cos(a) * d * 84, Math.sin(a) * d * 54);
      }
      x.fill();
    }
  });
}

/** Petits tableaux sans prétention : un voilier, un vase, une colline, un chat. */
function tableaux(e) {
  const toile = (cle, l, h, peindre) => e.dessin(cle, l, h, peindre);
  const remplir = (x, teinte, points) => {
    x.fillStyle = teinte;
    x.beginPath();
    points.forEach(([a, b]) => x.lineTo(a, b));
    x.fill();
  };
  toile('tableau-voilier', 120, 90, (x, l, h) => {
    const d = x.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, '#d9c79a');
    d.addColorStop(0.55, '#f0d9a8');
    d.addColorStop(0.56, '#3f6f7a');
    d.addColorStop(1, '#22434f');
    x.fillStyle = d;
    x.fillRect(0, 0, l, h);
    remplir(x, '#f6eedc', [[58, 12], [58, 56], [34, 56]]);
    remplir(x, '#e6d5b0', [[62, 18], [62, 56], [82, 56]]);
    remplir(x, '#5a3324', [[30, 59], [88, 59], [78, 68], [40, 68]]);
    x.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 9; i += 1) {
      x.beginPath();
      x.moveTo(8 + i * 12, 74 + (i % 3) * 5);
      x.lineTo(20 + i * 12, 74 + (i % 3) * 5);
      x.stroke();
    }
  });
  toile('tableau-vase', 80, 104, (x, l, h) => {
    x.fillStyle = '#5a4632';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#7a5f41';
    x.fillRect(0, h * 0.72, l, h);
    remplir(x, '#c9d3cf', [[30, 58], [50, 58], [56, 74], [50, 92], [30, 92], [24, 74]]);
    const r = hasard(5);
    for (let i = 0; i < 34; i += 1) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * 24;
      x.fillStyle = ['#e8d9c0', '#d9685a', '#e8a33d', '#a8465a', '#5f7a45'][i % 5];
      x.beginPath();
      x.arc(l / 2 + Math.cos(a) * d, 38 + Math.sin(a) * d * 0.9, 3 + r() * 4, 0, TAU);
      x.fill();
    }
  });
  toile('tableau-colline', 120, 80, (x, l, h) => {
    x.fillStyle = '#e9cf9a';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#d9713f';
    x.beginPath();
    x.arc(86, 26, 11, 0, TAU);
    x.fill();
    remplir(x, '#8a9a6a', [[0, 44], [36, 30], [80, 46], [120, 34], [120, 80], [0, 80]]);
    remplir(x, '#4f6f52', [[0, 60], [50, 48], [120, 62], [120, 80], [0, 80]]);
    remplir(x, '#efe4cf', [[30, 44], [44, 44], [44, 54], [30, 54]]);
    remplir(x, '#a5432f', [[27, 44], [37, 35], [47, 44]]);
  });
  toile('tableau-chat', 80, 100, (x, l, h) => {
    x.fillStyle = '#31475a';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#1d2128';
    x.beginPath();
    x.ellipse(l / 2, 74, 22, 28, 0, 0, TAU);
    x.ellipse(l / 2, 38, 17, 15, 0, 0, TAU);
    x.fill();
    remplir(x, '#1d2128', [[24, 34], [26, 12], [38, 26]]);
    remplir(x, '#1d2128', [[56, 34], [54, 12], [42, 26]]);
    x.fillStyle = '#f0c93d';
    for (const s of [-1, 1]) {
      x.beginPath();
      x.ellipse(l / 2 + s * 7, 38, 4.4, 3, s * 0.2, 0, TAU);
      x.fill();
    }
    x.fillStyle = '#1d2128';
    for (const s of [-1, 1]) x.fillRect(l / 2 + s * 7 - 0.8, 35.5, 1.6, 5);
  });
}

function bibelots(e) {
  e.dessin('cadran-radio', 190, 62, (x, l, h, police) => {
    x.fillStyle = '#f4dca0';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#5a2f16';
    x.font = `600 11px ${police}`;
    [['Lyon', 14, 17], ['Brest', 62, 17], ['Lille', 112, 17], ['Nice', 156, 17], ['Bordeaux', 24, 36], ['Rome', 90, 36], ['Oslo', 140, 36]].forEach(([t, a, b]) => x.fillText(t, a, b));
    x.fillStyle = '#8a5a2c';
    for (let i = 0; i < 36; i += 1) x.fillRect(8 + i * 5, 46, 1.2, i % 5 ? 5 : 9);
    x.fillStyle = '#d3291f';
    x.fillRect(l * 0.58, 3, 2.4, h - 6);
  });
  e.dessin('cadran-reveil', 96, 96, (x, l, h, police) => {
    x.translate(l / 2, l / 2);
    x.fillStyle = '#fbf6e8';
    x.beginPath();
    x.arc(0, 0, l / 2 - 1, 0, TAU);
    x.fill();
    x.fillStyle = '#23262b';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `600 14px ${police}`;
    for (let i = 1; i <= 12; i += 1) x.fillText(String(i), Math.sin((i / 12) * TAU) * 35, -Math.cos((i / 12) * TAU) * 35);
    x.strokeStyle = '#23262b';
    x.lineCap = 'round';
    for (const [a, d, e2] of [[5.25, 20, 5], [1.05, 29, 3.4]]) {
      x.lineWidth = e2;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(Math.sin(a) * d, -Math.cos(a) * d);
      x.stroke();
    }
  });
  // Pochettes de disques : des ronds, ou des barres
  [['#d9552f', '#f3e2bd'], ['#23475a', '#e2ab3f']].forEach(([fond, encre], i) => e.dessin(`pochette-${i}`, 74, 74, (x, l) => {
    x.fillStyle = fond;
    x.fillRect(0, 0, l, l);
    x.fillStyle = encre;
    x.strokeStyle = encre;
    x.lineWidth = 5;
    for (let k = 0; k < 4; k += 1) {
      x.beginPath();
      if (i) x.rect(12 + k * 13, 22 + k * 7, 8, 40 - k * 7);
      else x.arc(l / 2, l * 0.56, 7 + k * 8, 0, TAU);
      if (i) x.fill();
      else x.stroke();
    }
    x.fillRect(8, 8, l * 0.5, 4);
  }));
  for (const [cle, teinte, nom] of [['fraise', '#b3202c', 'Fraise'], ['abricot', '#dd8426', 'Abricot'], ['mure', '#4a2147', 'Mûre']]) {
    e.dessin(`confiture-${cle}`, 104, 52, (x, l, h, police) => {
      x.fillStyle = '#fffaf0';
      x.fillRect(0, 0, l, h);
      x.strokeStyle = teinte;
      x.lineWidth = 4;
      x.strokeRect(4, 4, l - 8, h - 8);
      x.fillStyle = teinte;
      centrer(x, nom, l / 2, 34, l - 18, 24, police);
    });
  }
}

/** À appeler avant de construire le décor. */
export function preparerImprimesMarche() {
  if (planche) return planche;
  const e = new Etiquettes(1024);
  planche = e;
  for (const [cle, titre] of [['primeur', 'LE POTAGER'], ['fleuriste', 'AU BOUQUET'], ['crepier', 'CRÊPES'], ['brocante', 'BROCANTE']]) e.texte(`enseigne-${cle}`, titre, { px: 34, espace: 5, graisse: 700, couleur: '#fbf6ea', marge: 5 });
  for (const [id, r] of Object.entries(CONFIG.repas)) if (EN_RAYON[id]) ardoise(e, `prix-${id}`, EN_RAYON[id], prixTexte(r.prix));
  for (const [id, r] of Object.entries(CONFIG.repas)) if (r.etal === 'crepier') ardoise(e, `prix-${id}`, r.nom.replace(/^Crêpe (au|aux) /, '').replace(/^./, (m) => m.toUpperCase()), prixTexte(r.prix));
  for (const [id, d] of Object.entries(CONFIG.deco)) if (d.etal) ardoise(e, `prix-${id}`, d.court ?? d.nom, euros(d.prix));
  for (const [cle, nom] of Object.entries(LEGUMES)) ardoise(e, `nom-${cle}`, nom);
  menuCrepes(e);
  crepe(e, 'crepe-doree', '#efc47a', 3);
  crepe(e, 'crepe-claire', '#f6dfa6', 8);
  mappemonde(e);
  tapis(e);
  tableaux(e);
  bibelots(e);
  return e;
}
