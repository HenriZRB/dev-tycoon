import { Color, MeshBasicMaterial, MeshStandardMaterial } from '../../../lib/three.js';
import { Etiquettes } from '../../etiquettes.js';
import { AMBIANCE } from '../../matieres.js';

/** Tout ce qui est écrit sur le port : noms des hangars, compagnies des conteneurs, bateau, panneaux. Une seule image. */

let planche = null;

/** Compagnies inventées : [nom, couleur du texte]. */
export const COMPAGNIES = ['OCÉANE', 'TRANSKRAB', 'BLOUP', 'GIGA GLACE', 'MEUH', 'ZOU !'];

const TITRES = { remise: 'VIEILLE REMISE', chambreFroide: 'CHAMBRE FROIDE', tonneau: 'TONNEAU', bateaux: 'HANGAR À BATEAUX', conteneurs: 'CONTENEURS', verriere: 'CUBE', silo: 'SILO', terminal: 'TERMINAL' };

function flocon(x, l) {
  x.translate(l / 2, l / 2);
  x.strokeStyle = '#ffffff';
  x.lineCap = 'round';
  x.lineWidth = l * 0.055;
  for (let i = 0; i < 6; i += 1) {
    x.rotate(Math.PI / 3);
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, l * 0.43);
    for (const [y, e] of [[0.2, 0.1], [0.32, 0.075]]) for (const s of [-1, 1]) {
      x.moveTo(0, l * y);
      x.lineTo(s * l * e, l * (y + e));
    }
    x.stroke();
  }
}

function ancre(x, l) {
  x.strokeStyle = '#ffffff';
  x.lineCap = 'round';
  x.lineWidth = l * 0.08;
  x.beginPath();
  x.arc(l / 2, l * 0.17, l * 0.08, 0, 7);
  x.moveTo(l / 2, l * 0.26);
  x.lineTo(l / 2, l * 0.86);
  x.moveTo(l * 0.32, l * 0.38);
  x.lineTo(l * 0.68, l * 0.38);
  x.moveTo(l * 0.14, l * 0.58);
  x.quadraticCurveTo(l * 0.2, l * 0.86, l / 2, l * 0.88);
  x.quadraticCurveTo(l * 0.8, l * 0.86, l * 0.86, l * 0.58);
  x.stroke();
}

/** Panneau en tôle : un titre, une phrase, un liseré. */
const panneau = (fond, titre, phrase) => (x, l, h, police) => {
  x.fillStyle = fond;
  x.fillRect(0, 0, l, h);
  x.strokeStyle = '#ffffff';
  x.lineWidth = 5;
  x.strokeRect(9, 9, l - 18, h - 18);
  x.fillStyle = '#ffffff';
  x.textAlign = 'center';
  x.font = `700 ${h * 0.27}px ${police}`;
  x.fillText(titre, l / 2, h * (phrase ? 0.46 : 0.6), l - 40);
  x.font = `500 ${h * 0.155}px ${police}`;
  if (phrase) x.fillText(phrase, l / 2, h * 0.74, l - 40);
};

/** Un épi de blé, sur les cuves du silo. */
function epi(x, l, h) {
  x.strokeStyle = '#ffffff';
  x.fillStyle = '#ffffff';
  x.lineWidth = l * 0.05;
  x.beginPath();
  x.moveTo(l / 2, h * 0.98);
  x.lineTo(l / 2, h * 0.3);
  x.stroke();
  for (let i = 0; i < 5; i += 1) for (const s of [-1, 1]) {
    x.save();
    x.translate(l / 2 + s * l * 0.2, h * (0.2 + i * 0.125));
    x.rotate(s * 0.85);
    x.beginPath();
    x.ellipse(0, 0, l * 0.085, h * 0.088, 0, 0, 7);
    x.fill();
    x.restore();
  }
  x.beginPath();
  x.ellipse(l / 2, h * 0.09, l * 0.085, h * 0.085, 0, 0, 7);
  x.fill();
}

export function preparerImprimesPort(matieres) {
  if (planche) return;
  planche = new Etiquettes(1024);
  for (const [id, titre] of Object.entries(TITRES)) planche.texte(id, titre, { px: 58, espace: 7, graisse: 700 });
  for (const nom of COMPAGNIES) planche.texte(nom, nom, { px: 76, espace: 4, graisse: 700, italique: nom === 'ZOU !' });
  for (let i = 1; i <= 8; i += 1) planche.texte(`n${i}`, String(i), { px: 92, graisse: 700, marge: 6 });
  planche.texte('cargo', 'MARIE-GIGA', { px: 70, espace: 9, graisse: 700 });
  planche.texte('valmont', 'VALMONT', { px: 34, espace: 6, graisse: 600 });
  planche.texte('40T', '40 T', { px: 64, graisse: 700 });
  planche.dessin('flocon', 150, 150, flocon);
  planche.dessin('ancre', 130, 130, ancre);
  planche.dessin('epi', 130, 190, epi);
  planche.dessin('eau', 330, 150, panneau('#1f5f8f', 'EAU À 11 °C', 'Et encore, en été'));
  planche.dessin('goelands', 330, 150, panneau('#c8281e', 'NE PAS NOURRIR', 'Les goélands se servent déjà'));
  planche.dessin('port', 420, 150, panneau('#1d2a36', 'PORT DE VALMONT', 'Quais 1 à 8'));
  planche.dessin('fleches', 160, 60, (x, l, h) => {
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i += 1) {
      x.beginPath();
      x.moveTo(10 + i * 50, 6);
      x.lineTo(38 + i * 50, h / 2);
      x.lineTo(10 + i * 50, h - 6);
      x.lineTo(26 + i * 50, h - 6);
      x.lineTo(54 + i * 50, h / 2);
      x.lineTo(26 + i * 50, 6);
      x.fill();
    }
  });
  const options = { map: planche.texture, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false };
  matieres.imprimePort = new MeshStandardMaterial({ ...options, roughness: 0.7 });
  // Lettres claires : lisibles le jour, allumées la nuit.
  matieres.enseignePort = new MeshBasicMaterial({ ...options, color: new Color(1, 1, 1) });
  matieres.enseignePort.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.78 + 0.75 * uNuit;');
  };
  for (const nom of ['imprimePort', 'enseignePort']) matieres[nom].userData.sansOmbre = true;
}

/** Colle une inscription. taille : { l } ou { h }. neon : allumée la nuit. */
export const coller = (c, cle, taille, x, y, z, { neon = false, ...o } = {}) => c.forme(neon ? 'enseignePort' : 'imprimePort', planche.plan(cle, taille), x, y, z, { uvMonde: false, ...o });
