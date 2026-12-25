import { CONFIG } from '../../../config.js';
import { Etiquettes } from '../../etiquettes.js';
import * as dessins from './dessins.js';
import * as mer from './dessins-mer.js';
import * as pro from './dessins-pro.js';
import { FICHES, MODULES } from './fiches.js';

/**
 * Noms, dessins et petits textes des cartes des fabricants, sur une planche à elles.
 * Les noms sont blancs : c'est la pose qui leur donne leur couleur.
 */

const TAU = Math.PI * 2;

/** Mémoire inscrite au dos de chaque carte. */
export const MEMOIRES = {
  'Mini 10': '2 Go GDDR5', 'Rétro 95': '1 Mo, extensible', 'Silence 20': '4 Go GDDR5', 'Plume 35': '6 Go GDDR6', 'Pop 45': '8 Go GDDR6', 'Domino 55': '10 Go GDDR6',
  N150: '96 Go HBM3', 'Bain 350': '256 Go HBM4', N500: '512 Go HBM4', 'Pile 600': '768 Go HBM4', 'Galette 800': '2 To HBM5', 'Photon 900': '4 To optique', N1000: '8 To HBM5',
  Bonsaï: '12 To de sève', Quantum: '4 096 qubits', Cristal: '40 To de quartz', Plasma: '90 To ionisés', Antimatière: '200 To négatifs', Étoile: '1 Po de lumière', 'Trou noir': 'Mémoire sans fond',
  'Lagon 80': '16 Go GDDR7', 'Lagon 90': '24 Go GDDR7', 'Corail 95': '32 Go GDDR7', 'Bocal 95': '32 Go GDDR7', 'Abysse 110': '64 Go GDDR7',
  'Ciné 85': '24 Go GDDR7', 'Requin 90': '24 Go GDDR7', 'Tornade 95': '32 Go GDDR7', 'Samouraï 100': '48 Go GDDR7', 'Néon 100': '48 Go GDDR7', 'Lingot 110': '64 Go GDDR7',
  'Givre 70': '16 Go GDDR7', 'Bolide 75': '12 Go GDDR6', 'Onyx 75': '16 Go GDDR7', 'Cuivre 80': '16 Go GDDR7', 'Bulle 85': '20 Go GDDR7',
};

/** Ce qui rend une carte reconnaissable même de loin, peint sur sa coque avant les ventilateurs. */
const FONDS = {
  'Rétro 95': (x, l, h) => { x.fillStyle = '#2f7a43'; x.fillRect(0, 0, l, h * 0.36); ['#d8432f', '#f1c232', '#4f9a4a', '#2f6fb5'].forEach((t, i) => { x.fillStyle = t; x.fillRect(l * 0.78 + i * 2.4, h * 0.38, 2.4, h * 0.6); }); },
  'Silence 20': (x, l, h) => { x.fillStyle = '#c77b4a'; for (const a of [0.12, 0.3, 0.62, 0.8]) x.fillRect(l * a, 0, l * 0.07, h); x.fillStyle = '#2c3239'; for (let i = 0; i < 24; i += 1) x.fillRect(0, (i * h) / 24, l, h / 48); x.fillStyle = '#3f6385'; x.fillRect(l * 0.4, h * 0.12, l * 0.2, h * 0.76); },
  'Domino 55': (x, l, h) => { x.fillRect(0, h / 2, l, h / 2); for (const [t, y] of [['#f3f1ea', 0.25], ['#141518', 0.75]]) { x.fillStyle = t; for (const a of [0.12, 0.88]) for (const b of [-0.19, 0.19]) { x.beginPath(); x.arc(a * l, (y + b) * h, 3.6, 0, TAU); x.fill(); } } },
  'Bolide 75': (x, l, h) => { x.beginPath(); [[0.72, 0.02], [0.78, 0.98], [0.3, 0.98], [0.2, 0.72], [0.04, 0.6], [0.04, 0.44], [0.24, 0.3], [0.38, 0.03]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * l, b * h)); x.fill(); },
  'Ciné 85': (x, l, h) => { x.fillStyle = '#e9e6dc'; for (const a of [0.02, 0.9]) for (let i = 0; i < 22; i += 1) x.fillRect(a * l, (i * h) / 22 + 1, l * 0.08, h / 34); },
  'Requin 90': (x, l, h) => { x.save(); x.translate(0, h); x.rotate(-Math.PI / 2); x.fillStyle = '#4f6b80'; x.beginPath(); [[0.98, 0.5], [0.8, 0.2], [0.5, 0.08], [0.14, 0.3], [0, 0.08], [0.06, 0.5], [0, 0.9], [0.14, 0.7], [0.5, 0.92], [0.78, 0.84], [0.8, 0.6]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * h, b * l)); x.fill(); x.restore(); },
};

/** De loin, une carte se résume à ses couleurs et à ses ventilateurs. */
function lointaine(x, large, haut, { l, p, coque, second, accent, pale, lueur, fans }, fond) {
  x.fillStyle = coque;
  x.fillRect(0, 0, large, haut);
  x.fillStyle = second;
  if (fond) fond(x, large, haut);
  else x.fillRect(large * 0.1, haut * 0.1, large * 0.8, haut * 0.8);
  // La carte est debout : sa longueur monte, sa tranche passe à gauche.
  for (const [cx, cz, r] of fans) {
    const [px, py, q] = [large * (0.5 - cz / p), haut * (0.5 - cx / l), (r / l) * haut];
    x.fillStyle = '#0b0c0e';
    x.beginPath();
    x.arc(px, py, q, 0, TAU);
    x.fill();
    x.strokeStyle = pale;
    x.lineWidth = q * 0.17;
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      x.beginPath();
      x.moveTo(px + Math.cos(a) * q * 0.3, py + Math.sin(a) * q * 0.3);
      x.quadraticCurveTo(px + Math.cos(a + 0.2) * q * 0.7, py + Math.sin(a + 0.2) * q * 0.7, px + Math.cos(a + 0.6) * q * 0.92, py + Math.sin(a + 0.6) * q * 0.92);
      x.stroke();
    }
    x.strokeStyle = lueur ?? accent;
    x.lineWidth = 1.6;
    x.beginPath();
    x.arc(px, py, q, 0, TAU);
    x.stroke();
  }
}

export function preparerImprimesCartes() {
  const e = new Etiquettes(2048, 1024);
  const modeles = new Map(CONFIG.pieces.carteGraphique.modeles.map((m) => [m.nom, m]));

  // Un nom pour la tranche et la coque, une ligne de caractéristiques pour le dos, et une face pour les tours lointaines
  for (const [nom, fiche] of Object.entries({ ...FICHES, ...MODULES })) {
    e.texte(`logo-${nom}`, nom, { px: 50, graisse: 600, marge: 4 });
    e.texte(`detail-${nom}`, `${MEMOIRES[nom]}   ${modeles.get(nom)?.watts ?? 0} W`, { px: 22, graisse: 500, marge: 3 });
    if (FICHES[nom]) e.dessin(`loin-${nom}`, 62, 148, (x, l, h) => lointaine(x, l, h, fiche, FONDS[nom]));
  }

  e.dessin('retro-95', 96, 66, dessins.compteur);
  e.texte('retro-turbo', 'Turbo', { px: 24, graisse: 600, couleur: '#5b5542', marge: 3 });
  e.dessin('retro-circuit', 300, 220, dessins.circuitVert);
  e.dessin('retro-note', 210, 112, dessins.garantie);
  e.texte('silence', '0 dB', { px: 54, graisse: 400, marge: 4 });
  e.dessin('plume', 400, 168, dessins.plume);
  e.dessin('flocon', 128, 128, dessins.flocon);
  e.texte('bolide-75', '75', { px: 88, graisse: 600, couleur: '#17191d', marge: 2, italique: true });
  e.dessin('pellicule', 512, 20, dessins.pellicule);
  e.dessin('clap', 40, 170, dessins.clap);
  e.dessin('requin', 300, 122, dessins.requin);
  e.dessin('eclair', 44, 72, dessins.eclair);
  e.texte('vent', 'Vent : 118 km/h', { px: 26, graisse: 500, marge: 3 });
  e.dessin('tourbillon', 200, 200, dessins.tourbillon);
  e.dessin('mon', 128, 128, dessins.mon);
  e.dessin('vagues', 300, 88, dessins.vagues);
  e.dessin('grille-neon', 60, 56, dessins.quadrillage);
  e.dessin('couchant', 380, 190, dessins.couchant);
  e.dessin('poincon', 150, 208, dessins.poincon);
  e.texte('or-fin', 'Or fin 999,9', { px: 26, graisse: 500, marge: 3 });

  e.dessin('corail', 340, 160, mer.corail);
  e.dessin('fond-marin', 160, 160, mer.fondMarin);
  e.dessin('meduse', 170, 170, mer.meduse);
  e.dessin('lanterne', 170, 170, mer.lanterne);
  e.dessin('plancton', 120, 120, mer.plancton);
  e.dessin('manometre', 84, 84, mer.manometre);
  e.texte('bocal-note', 'Une pincée de paillettes par jour', { px: 22, graisse: 500, marge: 3 });
  e.texte('abysse-note', 'Étanche jusqu’à 11 000 m', { px: 26, graisse: 500, marge: 3 });

  e.dessin('puce-n500', 128, 160, pro.puce);
  e.dessin('galette', 200, 200, pro.galette);
  e.dessin('guides', 170, 240, pro.guides);
  e.dessin('danger', 200, 22, pro.danger);
  e.dessin('feuilles', 84, 70, pro.feuilles);
  e.texte('quantum-note', '0,01 degré au-dessus du zéro absolu', { px: 22, graisse: 500, marge: 3 });
  e.texte('plasma-note', '150 millions de degrés', { px: 24, graisse: 600, marge: 3 });
  e.texte('antimatiere-note', 'Ne pas toucher. Vraiment.', { px: 24, graisse: 600, marge: 3 });
  e.texte('trou-note', 'Horizon des événements : 2 cm', { px: 22, graisse: 500, marge: 3 });
  return e;
}
