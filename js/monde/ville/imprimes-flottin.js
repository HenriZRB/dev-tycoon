import { Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { Etiquettes } from '../etiquettes.js';
import { AMBIANCE } from '../matieres.js';

/** Chez Flottin : ce qui est écrit sur les bocaux et sur l'enseigne, le verre qui les entoure et ce qui luit dedans. */

const ENCRE = '#3b2a3a';
const PAPIER = '#f6ead0';
const SERIF = 'Georgia, "Times New Roman", serif';

let planche = null;
export const imprimesFlottin = () => planche;

/** Ce qu'il y a dans les petits bocaux, d'après leurs étiquettes. */
export const PETITS = [
  ['Rire de', 'mouette'], ['Lundi matin,', 'ne pas ouvrir'], ['Air de', '1998'], ['Silence', '(neuf)'], ['Chaussette', 'gauche'], ['Odeur', 'de pluie'],
  ['Bâillement', 'de chat'], ['Fin de', 'vacances'], ['Courant d’air,', 'doux'], ['Bisou', 'de mamie'],
];

/** Une étiquette de papier collée à la main : un filet, une ou deux lignes. */
function papier(e, cle, l, h, lignes, px) {
  e.dessin(cle, l, h, (x) => {
    x.fillStyle = PAPIER;
    x.fillRect(0, 0, l, h);
    x.strokeStyle = '#a4687c';
    x.lineWidth = 2;
    x.strokeRect(6, 6, l - 12, h - 12);
    x.fillStyle = ENCRE;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `italic 600 ${px}px ${SERIF}`;
    lignes.forEach((t, i) => x.fillText(t, l / 2, h / 2 + (i - (lignes.length - 1) / 2) * px * 1.12 + 2));
  });
}

function consignes(e) {
  e.dessin('consignes', 330, 400, (x, l, h) => {
    x.fillStyle = PAPIER;
    x.fillRect(0, 0, l, h);
    x.strokeStyle = ENCRE;
    x.lineWidth = 3;
    x.strokeRect(12, 12, l - 24, h - 24);
    x.fillStyle = ENCRE;
    x.textAlign = 'center';
    x.font = `italic 700 34px ${SERIF}`;
    x.fillText('Avant d’ouvrir', l / 2, 66);
    x.fillRect(l / 2 - 46, 84, 92, 2);
    x.font = `500 25px ${SERIF}`;
    ['Lire l’étiquette.', 'La relire.', 'Reculer un peu.', 'Encore.', 'Tenir sa casquette.', 'Dévisser.'].forEach((t, i) => x.fillText(t, l / 2, 132 + i * 42));
  });
}

function preparerPlanche() {
  const e = new Etiquettes(1024);
  e.texte('enseigne', 'BOCAUX FLOTTIN', { px: 52, espace: 9, graisse: 700, couleur: '#f7dfa6', police: SERIF, marge: 8 });
  e.texte('depuis', 'pouvoirs en bocal, depuis 1987', { px: 27, espace: 1, graisse: 500, italique: true, couleur: '#e9c98f', police: SERIF, marge: 6 });
  for (const [id, { nom }] of Object.entries(CONFIG.pouvoirs.liste)) papier(e, `pouvoir-${id}`, 292, 82, [nom], 40);
  PETITS.forEach((lignes, i) => papier(e, `petit-${i}`, 190, 96, lignes, 26));
  papier(e, 'essai', 260, 128, ['Essai gratuit,', 'c’est dehors'], 33);
  consignes(e);
  return e;
}

/** Ajoute les matières de la boutique. À appeler avec celles de la ville. */
export function preparerFlottin(matieres) {
  planche ??= preparerPlanche();
  const papiers = { map: planche.texture, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false };
  matieres.imprimeFlottin = new MeshStandardMaterial({ ...papiers, metalness: 0, roughness: 0.8 });
  // L'enseigne dorée : lisible le jour, allumée la nuit
  matieres.enseigneFlottin = new MeshBasicMaterial(papiers);
  matieres.enseigneFlottin.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.8 + 0.7 * uNuit;');
  };
  // Le verre d'un bocal : on voit au travers de face, et son bord prend la lumière.
  matieres.verreBocal = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.04, color: new Color('#f2f7f6'), transparent: true, depthWrite: false, side: DoubleSide });
  matieres.verreBocal.envMapIntensity = 1.5;
  matieres.verreBocal.onBeforeCompile = (programme) => {
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat bord = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );\ndiffuseColor.a = 0.07 + 0.62 * pow( bord, 3.0 );');
  };
  // Ce qui luit dans un bocal : plus clair au cœur, comme une lampe à travers du miel
  matieres.bocal = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.09 });
  matieres.bocal.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat coeur = pow( saturate( dot( normal, normalize( vViewPosition ) ) ), 1.6 );\ntotalEmissiveRadiance += diffuseColor.rgb * mix( 0.12, 0.78, coeur ) * ( 0.75 + 0.35 * uNuit );');
  };
  for (const nom of ['imprimeFlottin', 'enseigneFlottin', 'verreBocal', 'bocal']) matieres[nom].userData.sansOmbre = true;
}
