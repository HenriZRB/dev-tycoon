import { AdditiveBlending, CanvasTexture, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { Etiquettes } from './etiquettes.js';
import { alimentation } from './pieces/alimentation.js';
import { atelier, finir, libre, preparerAtelier } from './pieces/atelier.js';
import { BOITIER, boitier, cablesInternes, STYLE_BOITIER, SUPPORTS, vitreBoitier } from './pieces/boitiers.js';
import { carteGraphique, GX } from './pieces/cartes.js';
import { carteMere, memoire, PLAN_CIRCUIT, processeur } from './pieces/mere.js';
import { ventirad } from './pieces/froid.js';
import { preparerGravures } from './pieces/gravures.js';
import { brosse, circuit, circuitMere, grain, nid, tresse } from './pieces/textures.js';
import { helice, rotor, trio } from './pieces/ventilateurs.js';

/**
 * Modèles détaillés des pièces, des boîtiers et des colis.
 * Repère d'une pièce montée : x vers la droite du boîtier ouvert, y vers le haut, z vers le joueur.
 */

let matieres = null;
let planche = null;
const reserve = new Map();

/* Textures dessinées : circuit imprimé et tôle perforée */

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
  const gravures = preparerGravures();
  const imprime = { map: gravures.texture, transparent: true, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false };
  matieres.gravure = new MeshStandardMaterial({ ...imprime, roughness: 0.42 });
  matieres.gravureNeon = new MeshBasicMaterial(imprime);
  const relief = (options, texture, force) => {
    const m = new MeshStandardMaterial({ vertexColors: true, ...options, normalMap: texture });
    m.normalScale.set(force, force);
    return m;
  };
  matieres.brosse = relief({ roughness: 0.36, metalness: 1 }, brosse(), 0.2);
  matieres.grain = relief({ roughness: 0.52, metalness: 0 }, grain(), 0.2);
  matieres.tresse = relief({ roughness: 0.72, metalness: 0 }, tresse(), 0.8);
  // Tôles percées : le lissage de l'écran dose la transparence, elles restent ajourées même vues de loin.
  matieres.nid = new MeshStandardMaterial({ alphaMap: nid(), alphaToCoverage: true, vertexColors: true, roughness: 0.45, metalness: 0.7, side: DoubleSide });
  const [pistes, pistesMetal] = circuit();
  matieres.circuit = new MeshStandardMaterial({ map: pistes, roughnessMap: pistesMetal, metalnessMap: pistesMetal, vertexColors: true, roughness: 1, metalness: 1 });
  const [plan, planMetal] = circuitMere(PLAN_CIRCUIT);
  matieres.circuitMere = new MeshStandardMaterial({ map: plan, roughnessMap: planMetal, metalnessMap: planMetal, vertexColors: true, roughness: 1, metalness: 1 });
  preparerAtelier(matieres, gravures);
  matieres.grille = new MeshStandardMaterial({ alphaMap: texturePerforee(), alphaToCoverage: true, vertexColors: true, roughness: 0.45, metalness: 0.7, side: DoubleSide });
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
  for (const nom of ['etiquette', 'neon', 'gravure', 'gravureNeon', 'verreFume', 'halo']) matieres[nom].userData.sansOmbre = true;
  return planche;
}

export const etiquettes = () => planche;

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

const FABRIQUES = { boitier, carteMere, processeur, ventirad, memoire, carteGraphique, alimentation, ventilateurs: trio };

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
export { atelier, BOITIER, cablesInternes, finir, GX, helice, libre, rotor, STYLE_BOITIER, SUPPORTS, vitreBoitier };
