import { Etiquettes } from '../etiquettes.js';

/** Ce qui est écrit sur la place et au viaduc : enseignes, mairie, horloge, panneaux, affiches. Marques et spectacles inventés. */

let planche = null;
export const imprimesPlace = () => planche;

const CREME = '#fbf6ea';
const TAU = Math.PI * 2;

function horloge(e) {
  e.dessin('horloge', 300, 300, (x, l) => {
    const r = l / 2;
    x.translate(r, r);
    x.fillStyle = '#f7f2e4';
    x.beginPath();
    x.arc(0, 0, r - 2, 0, TAU);
    x.fill();
    x.strokeStyle = '#2b3138';
    x.lineWidth = 6;
    x.beginPath();
    x.arc(0, 0, r - 7, 0, TAU);
    x.stroke();
    x.lineWidth = 2;
    x.beginPath();
    x.arc(0, 0, r * 0.66, 0, TAU);
    x.stroke();
    x.fillStyle = '#23282e';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `600 ${l * 0.105}px Georgia, "Times New Roman", serif`;
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
      x.save();
      x.rotate((i / 12) * TAU);
      x.fillText(n, 0, -r * 0.785);
      x.restore();
    });
    for (let i = 0; i < 60; i += 1) {
      x.save();
      x.rotate((i / 60) * TAU);
      x.fillRect(i % 5 ? -0.8 : -2, -r * 0.655, i % 5 ? 1.6 : 4, i % 5 ? r * 0.03 : r * 0.055);
      x.restore();
    }
  });
}

/** Une affiche de spectacle : deux couleurs, une forme simple, un titre. */
function affiche(e, cle, { fond, encre, titre, sous, dessin }) {
  e.dessin(cle, 210, 300, (x, l, h, police) => {
    x.fillStyle = fond;
    x.fillRect(0, 0, l, h);
    x.save();
    x.translate(l / 2, h * 0.4);
    x.fillStyle = encre;
    x.strokeStyle = encre;
    dessin(x, l);
    x.restore();
    x.fillStyle = encre;
    x.textAlign = 'center';
    x.font = `700 31px ${police}`;
    titre.forEach((t, i) => x.fillText(t, l / 2, h * 0.78 + i * 30));
    x.font = `500 14px ${police}`;
    x.fillText(sous, l / 2, h - 13);
  });
}

function affiches(e) {
  affiche(e, 'affiche-robot', {
    fond: '#e2ab3f', encre: '#1f2a33', titre: ['LE ROBOT', 'QUI RÊVAIT'], sous: 'au cinéma Lumen dès mercredi',
    dessin: (x) => {
      x.fillRect(-46, -46, 92, 76);
      x.fillRect(-3, -70, 6, 26);
      x.beginPath();
      x.arc(0, -72, 9, 0, TAU);
      x.fill();
      x.fillStyle = '#e2ab3f';
      for (const s of [-1, 1]) {
        x.beginPath();
        x.arc(s * 20, -14, 12, 0, TAU);
        x.fill();
      }
      x.fillRect(-20, 11, 40, 6);
    },
  });
  affiche(e, 'affiche-bal', {
    fond: '#23475a', encre: '#f3e2bd', titre: ['BAL', 'DE LA PLACE'], sous: 'samedi, 20 h, entrée libre',
    dessin: (x) => {
      x.lineWidth = 4;
      for (let i = 0; i < 3; i += 1) {
        x.beginPath();
        x.moveTo(-105, -64 + i * 34);
        x.quadraticCurveTo(0, -20 + i * 34, 105, -64 + i * 34);
        x.stroke();
        for (let k = -4; k <= 4; k += 1) {
          x.beginPath();
          x.arc(k * 22, -34 + i * 34 - (k * k) * 1.35, 6, 0, TAU);
          x.fill();
        }
      }
    },
  });
  affiche(e, 'affiche-course', {
    fond: '#efe7d6', encre: '#c4482f', titre: ['20 KM', 'DU QUARTIER'], sous: 'inscription à la mairie',
    dessin: (x) => {
      for (let i = 0; i < 5; i += 1) {
        x.globalAlpha = 1 - i * 0.18;
        x.beginPath();
        x.moveTo(-90 + i * 8, 40 - i * 22);
        x.lineTo(60 + i * 8, 40 - i * 22);
        x.lineTo(84 + i * 8, 26 - i * 22);
        x.lineTo(-66 + i * 8, 26 - i * 22);
        x.fill();
      }
    },
  });
}

function panneaux(e) {
  // Interdit aux piétons
  e.dessin('interdit-pietons', 200, 200, (x, l) => {
    x.translate(l / 2, l / 2);
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(0, 0, l / 2 - 2, 0, TAU);
    x.fill();
    x.strokeStyle = '#c62f2c';
    x.lineWidth = 20;
    x.beginPath();
    x.arc(0, 0, l / 2 - 15, 0, TAU);
    x.stroke();
    x.strokeStyle = '#17191c';
    x.fillStyle = '#17191c';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.arc(4, -50, 11, 0, TAU);
    x.fill();
    x.lineWidth = 17;
    x.beginPath();
    x.moveTo(2, -28);
    x.lineTo(-2, 8);
    x.stroke();
    x.lineWidth = 11;
    for (const p of [[[0, 6], [18, 32], [22, 58]], [[-4, 6], [-14, 32], [-32, 54]], [[4, -24], [24, -6], [30, 6]], [[-2, -26], [-20, -10], [-24, 8]]]) {
      x.beginPath();
      p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
      x.stroke();
    }
  });
  e.dessin('hauteur', 200, 200, (x, l, h, police) => {
    x.translate(l / 2, l / 2);
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(0, 0, l / 2 - 2, 0, TAU);
    x.fill();
    x.strokeStyle = '#c62f2c';
    x.lineWidth = 20;
    x.beginPath();
    x.arc(0, 0, l / 2 - 15, 0, TAU);
    x.stroke();
    x.fillStyle = '#17191c';
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(-14, s * 62);
      x.lineTo(14, s * 62);
      x.lineTo(0, s * 40);
      x.fill();
    }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `700 48px ${police}`;
    x.fillText('4,8 m', 0, 3);
  });
  // Zone 30 peinte sur la chaussée : allongée, elle se lit de loin
  e.dessin('trente', 150, 300, (x, l, h, police) => {
    x.strokeStyle = '#efece3';
    x.lineWidth = 11;
    x.beginPath();
    x.ellipse(l / 2, h / 2, l / 2 - 8, h / 2 - 10, 0, 0, TAU);
    x.stroke();
    x.fillStyle = '#efece3';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.save();
    x.translate(l / 2, h / 2 + 4);
    x.scale(1, 2.1);
    x.font = `700 74px ${police}`;
    x.fillText('30', 0, 0);
    x.restore();
  });
}

/** Au viaduc : enseignes peintes, plaque de rue, et l'année gravée sur la clef de la grande arche. */
function viaduc(e) {
  for (const nom of ['LE TERMINUS', 'GARAGE DU VIADUC', 'CYCLES BASTIEN']) e.texte(nom, nom, { px: 46, espace: 5, graisse: 700, couleur: CREME, marge: 6 });
  e.texte('1904', '1904', { px: 46, espace: 5, couleur: '#6d6049', police: 'Georgia, "Times New Roman", serif', marge: 4 });
  e.dessin('rue-du-viaduc', 300, 94, (x, l, h, police) => {
    x.fillStyle = '#23407c';
    x.fillRect(0, 0, l, h);
    x.strokeStyle = '#f4f1ea';
    x.lineWidth = 3;
    x.strokeRect(6, 6, l - 12, h - 12);
    x.fillStyle = '#f4f1ea';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `600 36px ${police}`;
    x.letterSpacing = '2px';
    x.fillText('Rue du Viaduc', l / 2, h / 2 + 2);
    x.letterSpacing = '0px';
  });
}

export function preparerImprimesPlace() {
  if (planche) return planche;
  const e = new Etiquettes(1024);
  planche = e;
  for (const nom of ['PHARMACIE', 'BRASSERIE', 'FROMAGERIE', 'CINÉMA LUMEN', 'COIFFURE', 'OPTIQUE', 'HÔTEL DE LA PLACE', 'TABAC PRESSE']) e.texte(nom, nom, { px: 46, espace: 6, graisse: 700, couleur: CREME, marge: 6 });
  e.texte('devise', 'LIBERTÉ   ÉGALITÉ   FRATERNITÉ', { px: 40, espace: 9, couleur: '#5c5344', police: 'Georgia, "Times New Roman", serif', marge: 6 });
  e.texte('hotel-de-ville', 'HÔTEL DE VILLE', { px: 44, espace: 9, couleur: '#4d4638', police: 'Georgia, "Times New Roman", serif', marge: 6 });
  horloge(e);
  affiches(e);
  panneaux(e);
  viaduc(e);
  return e;
}
