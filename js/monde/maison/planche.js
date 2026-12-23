import { MeshBasicMaterial, MeshStandardMaterial } from '../../lib/three.js';
import { Etiquettes } from '../etiquettes.js';
import { preparerAffiches } from './affiches.js';

/** Tout ce qui est imprimé dans la maison : canettes, emballages, petits mots, affiches. Dessins et marques inventés. */

const TAU = Math.PI * 2;
let planche = null;

export const imprimes = () => planche;

/** Bandes ondulées, du bas vers le haut. */
function vagues(x, l, h, y0, couleurs, epais, creux, tours) {
  couleurs.forEach((teinte, i) => {
    x.fillStyle = teinte;
    x.beginPath();
    x.moveTo(0, h);
    for (let k = 0; k <= 64; k += 1) x.lineTo((k / 64) * l, y0 + i * epais + Math.sin((k / 64) * TAU * tours + i * 0.35) * creux);
    x.lineTo(l, h);
    x.fill();
  });
}

function rondelle(x, cx, cy, r, ecorce, chair, blanc) {
  x.fillStyle = ecorce;
  x.beginPath();
  x.arc(cx, cy, r, 0, TAU);
  x.fill();
  x.fillStyle = blanc;
  x.beginPath();
  x.arc(cx, cy, r * 0.9, 0, TAU);
  x.fill();
  x.fillStyle = chair;
  for (let i = 0; i < 9; i += 1) {
    const [a, b] = [(i / 9) * TAU + 0.06, ((i + 1) / 9) * TAU - 0.06];
    x.beginPath();
    x.moveTo(cx + Math.cos((a + b) / 2) * r * 0.1, cy + Math.sin((a + b) / 2) * r * 0.1);
    x.arc(cx, cy, r * 0.8, a, b);
    x.fill();
  }
}

/** Le dos d'un emballage : liste, code-barres, contenance. */
function dos(x, cx, cy, h, encre, fond, police, contenance = '33 cl') {
  x.fillStyle = encre;
  x.textAlign = 'center';
  x.font = `600 ${h * 0.1}px ${police}`;
  x.fillText(contenance, cx, cy - h * 0.2);
  x.font = `500 ${h * 0.052}px ${police}`;
  ['À boire bien frais.', 'Bien secouer… ou pas.', 'Ingrédients : eau, bulles,', 'un peu de sucre, du goût.'].forEach((t, i) => x.fillText(t, cx, cy - h * 0.08 + i * h * 0.066));
  x.fillStyle = fond;
  x.fillRect(cx - h * 0.2, cy + h * 0.2, h * 0.4, h * 0.17);
  x.fillStyle = '#101113';
  let k = 7;
  for (let i = cx - h * 0.18; i < cx + h * 0.18;) {
    k = (k * 16807) % 2147483647;
    const e = 1.4 + (k % 4);
    x.fillRect(i, cy + h * 0.215, e, h * 0.14);
    i += e + 1.4 + (k % 3);
  }
}

const CANETTES = {
  cola(x, l, h, police) {
    x.fillStyle = '#2b1510';
    x.fillRect(0, 0, l, h);
    vagues(x, l, h, h * 0.6, ['#e9a13b', '#f3e2bf', '#7a2f1a'], h * 0.055, h * 0.045, 2);
    for (const cx of [l * 0.25, l * 0.75]) {
      x.save();
      x.translate(cx, h * 0.4);
      x.rotate(-0.1);
      x.textAlign = 'center';
      x.fillStyle = '#f3e2bf';
      x.font = `italic 700 ${h * 0.36}px ${police}`;
      x.fillText('Cola', 0, h * 0.06);
      x.font = `600 ${h * 0.066}px ${police}`;
      x.letterSpacing = '5px';
      x.fillStyle = '#e9a13b';
      x.fillText('RECETTE DE QUARTIER', 0, h * 0.18);
      x.letterSpacing = '0px';
      x.restore();
    }
    dos(x, l * 0.5, h * 0.42, h * 0.9, '#f3e2bf', '#f3e2bf', police);
  },
  limonade(x, l, h, police) {
    x.fillStyle = '#ffd84a';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#fbe58b';
    for (let i = 0; i < 40; i += 1) {
      x.beginPath();
      x.arc((i * 97) % l, (i * 61) % h, 2 + ((i * 7) % 5), 0, TAU);
      x.fill();
    }
    for (const cx of [l * 0.25, l * 0.75]) {
      rondelle(x, cx - h * 0.3, h * 0.72, h * 0.2, '#f2b705', '#ffe169', '#fffbe6');
      rondelle(x, cx + h * 0.27, h * 0.78, h * 0.17, '#f2b705', '#ffe169', '#fffbe6');
      rondelle(x, cx + h * 0.36, h * 0.2, h * 0.12, '#7fae3a', '#c4e07a', '#f7ffe3');
      x.textAlign = 'center';
      x.fillStyle = '#1f5f54';
      x.font = `700 ${h * 0.21}px ${police}`;
      x.fillText('Limonade', cx, h * 0.45);
      x.font = `500 ${h * 0.07}px ${police}`;
      x.fillText('pétillante, citron pressé', cx, h * 0.555);
    }
    dos(x, l * 0.5, h * 0.42, h * 0.9, '#1f5f54', '#ffffff', police);
  },
  the(x, l, h, police) {
    const d = x.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, '#dff0df');
    d.addColorStop(1, '#f7c9a0');
    x.fillStyle = d;
    x.fillRect(0, 0, l, h);
    const feuille = (cx, cy, r, a, teinte) => {
      x.save();
      x.translate(cx, cy);
      x.rotate(a);
      x.fillStyle = teinte;
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(r * 0.42, -r * 0.5, 0, -r);
      x.quadraticCurveTo(-r * 0.42, -r * 0.5, 0, 0);
      x.fill();
      x.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      x.lineWidth = r * 0.02;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -r * 0.88);
      for (let i = 1; i < 6; i += 1) for (const s of [-1, 1]) {
        x.moveTo(0, -r * 0.14 * i);
        x.lineTo(s * r * 0.14, -r * (0.14 * i + 0.1));
      }
      x.stroke();
      x.restore();
    };
    for (const cx of [l * 0.25, l * 0.75]) {
      x.fillStyle = '#f08a4b';
      x.beginPath();
      x.arc(cx + h * 0.2, h * 0.74, h * 0.19, 0, TAU);
      x.fill();
      x.fillStyle = '#f7a865';
      x.beginPath();
      x.arc(cx + h * 0.15, h * 0.7, h * 0.13, 0, TAU);
      x.fill();
      feuille(cx + h * 0.12, h * 0.62, h * 0.3, 0.6, '#3d7f56');
      feuille(cx - h * 0.2, h * 0.98, h * 0.42, -0.5, '#2f6a49');
      feuille(cx - h * 0.1, h * 0.99, h * 0.34, 0.25, '#4f9467');
      x.textAlign = 'center';
      x.fillStyle = '#234f3b';
      x.font = `600 ${h * 0.19}px ${police}`;
      x.fillText('Thé glacé', cx, h * 0.33);
      x.font = `500 ${h * 0.085}px ${police}`;
      x.fillText('pêche', cx, h * 0.44);
    }
    dos(x, l * 0.5, h * 0.42, h * 0.9, '#234f3b', '#ffffff', police);
  },
  energie(x, l, h, police) {
    const d = x.createLinearGradient(0, 0, l, h);
    d.addColorStop(0, '#12082e');
    d.addColorStop(1, '#23104e');
    x.fillStyle = d;
    x.fillRect(0, 0, l, h);
    for (const cx of [l * 0.25, l * 0.75]) {
      for (const [k, teinte] of [[1.18, '#5b2bd8'], [1, '#30e3ff']]) {
        x.fillStyle = teinte;
        x.beginPath();
        [[0.1, -0.46], [-0.2, 0.06], [-0.02, 0.06], [-0.12, 0.46], [0.22, -0.12], [0.03, -0.12]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + a * h * k, h * 0.42 + b * h * 0.8 * k));
        x.fill();
      }
      x.textAlign = 'center';
      x.fillStyle = '#ffffff';
      x.font = `italic 700 ${h * 0.24}px ${police}`;
      x.fillText('VOLT', cx, h * 0.5);
      x.font = `600 ${h * 0.06}px ${police}`;
      x.fillStyle = '#30e3ff';
      x.fillText('boisson énergisante', cx, h * 0.9);
    }
    dos(x, l * 0.5, h * 0.42, h * 0.9, '#bfb2ff', '#ffffff', police, '25 cl');
  },
  eau(x, l, h, police) {
    x.fillStyle = '#e9f6ff';
    x.fillRect(0, 0, l, h);
    for (let c = 0; c < 2; c += 1) {
      for (const [y, a, teinte] of [[0.5, 0.34, '#9fd0f2'], [0.66, 0.26, '#5da4dc'], [0.82, 0.18, '#2f74b8']]) {
        x.fillStyle = teinte;
        x.beginPath();
        x.moveTo((c * l) / 2, h);
        for (let i = 0; i <= 8; i += 1) x.lineTo((c * l) / 2 + (i / 8) * (l / 2), h * (y + (i % 2 ? -a : 0) * (0.5 + ((i * 37 + Math.round(y * 10)) % 5) / 10)));
        x.lineTo(((c + 1) * l) / 2, h);
        x.fill();
      }
      x.textAlign = 'center';
      x.fillStyle = '#12406f';
      x.font = `600 ${h * 0.24}px ${police}`;
      x.fillText('Source', l * (0.25 + c * 0.5), h * 0.3);
      x.font = `500 ${h * 0.1}px ${police}`;
      x.fillText('eau des montagnes', l * (0.25 + c * 0.5), h * 0.42);
    }
  },
  jus(x, l, h, police) {
    x.fillStyle = '#7cb342';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#f4f9e8';
    x.fillRect(0, 0, l, h * 0.36);
    x.fillStyle = '#d6402f';
    x.beginPath();
    x.arc(l * 0.36, h * 0.66, l * 0.23, 0, TAU);
    x.arc(l * 0.62, h * 0.66, l * 0.23, 0, TAU);
    x.fill();
    x.fillStyle = '#e8695a';
    x.beginPath();
    x.ellipse(l * 0.28, h * 0.6, l * 0.05, l * 0.1, 0.5, 0, TAU);
    x.fill();
    x.strokeStyle = '#5a3a22';
    x.lineWidth = l * 0.035;
    x.beginPath();
    x.moveTo(l * 0.49, h * 0.56);
    x.quadraticCurveTo(l * 0.5, h * 0.47, l * 0.57, h * 0.43);
    x.stroke();
    x.fillStyle = '#2f7d32';
    x.beginPath();
    x.ellipse(l * 0.68, h * 0.46, l * 0.13, l * 0.055, -0.5, 0, TAU);
    x.fill();
    x.textAlign = 'center';
    x.fillStyle = '#2f5d1f';
    x.font = `700 ${l * 0.26}px ${police}`;
    x.fillText('Pomme', l / 2, h * 0.2);
    x.font = `500 ${l * 0.1}px ${police}`;
    x.fillText('pur jus', l / 2, h * 0.3);
  },
};

function preparerCuisine(e) {
  for (const nom of ['cola', 'limonade', 'the', 'energie']) e.dessin(`canette-${nom}`, 640, 272, CANETTES[nom]);
  e.dessin('etiquette-eau', 560, 170, CANETTES.eau);
  e.dessin('brique-jus', 200, 330, CANETTES.jus);
  // Autres emballages du frigo
  e.dessin('lait', 200, 360, (x, l, h, police) => {
    x.fillStyle = '#f7fafc';
    x.fillRect(0, 0, l, h);
    vagues(x, l, h, h * 0.62, ['#a7d3f0', '#3f8fcf'], h * 0.1, h * 0.03, 1);
    x.fillStyle = '#1d5d97';
    x.textAlign = 'center';
    x.font = `700 ${l * 0.4}px ${police}`;
    x.fillText('Lait', l / 2, h * 0.34);
    x.font = `500 ${l * 0.12}px ${police}`;
    x.fillText('demi-écrémé', l / 2, h * 0.44);
    x.fillStyle = '#ffffff';
    x.font = `600 ${l * 0.14}px ${police}`;
    x.fillText('1 L', l / 2, h * 0.92);
  });
  e.dessin('pizza', 360, 360, (x, l, h, police) => {
    x.fillStyle = '#d9b27c';
    x.fillRect(0, 0, l, h);
    x.strokeStyle = '#b23a26';
    x.lineWidth = 7;
    x.strokeRect(18, 18, l - 36, h - 36);
    x.fillStyle = '#b23a26';
    x.beginPath();
    x.moveTo(l * 0.5, h * 0.84);
    x.lineTo(l * 0.24, h * 0.42);
    x.quadraticCurveTo(l * 0.5, h * 0.3, l * 0.76, h * 0.42);
    x.fill();
    x.fillStyle = '#e8b04a';
    x.beginPath();
    x.moveTo(l * 0.5, h * 0.8);
    x.lineTo(l * 0.28, h * 0.46);
    x.quadraticCurveTo(l * 0.5, h * 0.37, l * 0.72, h * 0.46);
    x.fill();
    x.fillStyle = '#b23a26';
    for (const [a, b] of [[0.42, 0.5], [0.58, 0.49], [0.5, 0.62]]) {
      x.beginPath();
      x.arc(l * a, h * b, l * 0.045, 0, TAU);
      x.fill();
    }
    x.textAlign = 'center';
    x.font = `italic 700 ${l * 0.16}px ${police}`;
    x.fillText('Pizza Dino', l / 2, h * 0.26);
  });
  for (const [cle, texte, fond, encre] of [['ketchup', 'Tomate', '#b3261c', '#ffffff'], ['moutarde', 'Moutarde', '#f0b91d', '#5a3b06'], ['confiture', 'Fraise', '#fff4ea', '#a3203a'], ['cornichons', 'Cornichons', '#f3f7df', '#3f6a24'], ['miel', 'Miel', '#fff3d0', '#8a5a0b']]) {
    e.dessin(cle, 300, 110, (x, l, h, police) => {
      x.fillStyle = fond;
      x.fillRect(0, 0, l, h);
      x.strokeStyle = encre;
      x.lineWidth = 3;
      x.strokeRect(l * 0.27, 9, l * 0.46, h - 18);
      x.fillStyle = encre;
      x.textAlign = 'center';
      x.font = `600 ${h * 0.29}px ${police}`;
      x.fillText(texte, l / 2, h * 0.6, l * 0.4);
    });
  }
  // Petits mots sur la porte
  const mot = (cle, fond, encre, peindre) => e.dessin(cle, 150, 150, (x, l, h, police) => {
    x.fillStyle = fond;
    x.fillRect(0, 0, l, h);
    const ombre = x.createLinearGradient(0, h * 0.75, 0, h);
    ombre.addColorStop(0, 'rgba(0, 0, 0, 0)');
    ombre.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
    x.fillStyle = ombre;
    x.fillRect(0, 0, l, h);
    x.fillStyle = encre;
    x.strokeStyle = encre;
    x.lineWidth = 4;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.textAlign = 'center';
    peindre(x, l, h, police);
  });
  mot('mot-gpu', '#ffd95e', '#2b2f36', (x, l, h, police) => {
    x.font = `italic 600 25px ${police}`;
    ['acheter', 'un GPU'].forEach((t, i) => x.fillText(t, l / 2, 48 + i * 30));
    x.beginPath();
    x.moveTo(38, 94);
    x.quadraticCurveTo(75, 86, 112, 93);
    x.stroke();
    x.font = `italic 600 20px ${police}`;
    x.fillText('(encore)', l / 2, 122);
  });
  mot('mot-dormir', '#8fd3f4', '#1d3a52', (x, l, h, police) => {
    x.font = `italic 600 27px ${police}`;
    ['dormir', 'un peu ?'].forEach((t, i) => x.fillText(t, l / 2, 62 + i * 32));
  });
  mot('mot-coeur', '#ffc2cf', '#c22f4e', (x, l, h, police) => {
    x.beginPath();
    x.moveTo(75, 92);
    x.bezierCurveTo(28, 62, 44, 26, 75, 48);
    x.bezierCurveTo(106, 26, 122, 62, 75, 92);
    x.fill();
    x.font = `italic 600 20px ${police}`;
    x.fillText('mamie', l / 2, 122);
  });
  e.texte('givre', 'Givre', { px: 92, italique: true, graisse: 600, couleur: '#eef1f3' });
}

/** À appeler une fois au chargement, police prête. */
export function preparerMaison(matieres) {
  planche = new Etiquettes(2048);
  // Les plus hauts d'abord : tout tient sur une seule planche.
  const file = [];
  const attente = {
    dessin: (cle, l, h, peindre) => file.push([h, () => planche.dessin(cle, l, h, peindre)]),
    texte: (cle, contenu, options) => file.push([options.px, () => planche.texte(cle, contenu, options)]),
  };
  preparerAffiches(attente);
  preparerCuisine(attente);
  for (const [, peindre] of file.sort((a, b) => b[0] - a[0])) peindre();
  const commun = { map: planche.texture, vertexColors: true };
  const pose = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  matieres.imprime = new MeshStandardMaterial({ ...commun, ...pose, roughness: 0.6 });
  matieres.imprimeNeon = new MeshBasicMaterial({ ...commun, ...pose });
  matieres.canette = new MeshStandardMaterial({ ...commun, roughness: 0.3, metalness: 0.55 });
  matieres.verreClair = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0, depthWrite: false });
  matieres.verreClair.envMapIntensity = 1.8;
  for (const nom of ['imprime', 'imprimeNeon', 'verreClair']) matieres[nom].userData.sansOmbre = true;
  return planche;
}
