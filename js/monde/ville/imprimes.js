import { CONFIG } from '../../config.js';
import { prixTexte } from '../../ui/dom.js';
import { Etiquettes } from '../etiquettes.js';
import { imprimesComposants } from './imprimes-composants.js';

/** Tout ce qui est écrit ou imprimé en ville : enseignes, ardoises, étiquettes de prix, affiches. Marques inventées. */

let planche = null;
export const imprimesVille = () => planche;

const CREME = '#fbf6ea';
const NUIT = '#22313a';
/** Ce que vend la boulangerie : le reste est au marché. */
const EN_BOUTIQUE = Object.entries(CONFIG.repas).filter(([, r]) => !r.etal);

/** Petite baguette dessinée au trait, pour les enseignes et les sachets. */
function epi(x, cx, cy, l, teinte) {
  x.save();
  x.translate(cx, cy);
  x.strokeStyle = teinte;
  x.fillStyle = teinte;
  x.lineWidth = l * 0.03;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(0, l / 2);
  x.lineTo(0, -l * 0.28);
  x.stroke();
  for (let i = 0; i < 5; i += 1) for (const s of [-1, 1]) {
    x.save();
    x.translate(0, l * 0.2 - i * l * 0.135);
    x.rotate(s * 0.62);
    x.beginPath();
    x.ellipse(0, -l * 0.11, l * 0.042, l * 0.098, 0, 0, 7);
    x.fill();
    x.restore();
  }
  x.beginPath();
  x.ellipse(0, -l * 0.42, l * 0.042, l * 0.1, 0, 0, 7);
  x.fill();
  x.restore();
}

function boulangerie(e) {
  e.texte('boulangerie', 'BOULANGERIE MARTIN', { px: 104, espace: 16, couleur: CREME });
  e.dessin('maison-martin', 420, 420, (x, l, h, police) => {
    x.fillStyle = NUIT;
    x.beginPath();
    x.arc(l / 2, h / 2, l * 0.48, 0, 7);
    x.fill();
    x.strokeStyle = '#e8b45a';
    x.lineWidth = 9;
    x.beginPath();
    x.arc(l / 2, h / 2, l * 0.43, 0, 7);
    x.stroke();
    epi(x, l / 2, h * 0.42, h * 0.42, '#e8b45a');
    x.fillStyle = CREME;
    x.textAlign = 'center';
    x.font = `600 46px ${police}`;
    x.fillText('Martin', l / 2, h * 0.74);
    x.font = `500 25px ${police}`;
    x.fillText('depuis 1962', l / 2, h * 0.815);
  });
  // L'ardoise : les vrais prix du jeu
  e.dessin('ardoise', 1180, 400, (x, l, h, police) => {
    x.fillStyle = '#1d2422';
    x.fillRect(0, 0, l, h);
    let a = 31;
    const r = () => {
      a = (a * 16807) % 2147483647;
      return a / 2147483647;
    };
    // Traces d'éponge
    for (let i = 0; i < 60; i += 1) {
      x.strokeStyle = `rgba(255, 255, 255, ${0.012 + r() * 0.02})`;
      x.lineWidth = 16 + r() * 34;
      x.beginPath();
      const y = r() * h;
      x.moveTo(-20, y);
      x.quadraticCurveTo(l / 2, y + (r() - 0.5) * 120, l + 20, y + (r() - 0.5) * 60);
      x.stroke();
    }
    x.fillStyle = '#f0c56a';
    x.font = `600 46px ${police}`;
    x.fillText('Aujourd’hui', 48, 66);
    x.fillText('Douceurs', l / 2 + 30, 66);
    x.strokeStyle = 'rgba(240, 236, 224, 0.5)';
    x.lineWidth = 2.5;
    for (const px of [48, l / 2 + 30]) {
      x.beginPath();
      x.moveTo(px, 84);
      x.lineTo(px + l / 2 - 90, 86);
      x.stroke();
    }
    x.font = `500 41px ${police}`;
    EN_BOUTIQUE.forEach(([, { nom, prix }], i) => {
      const [px, py] = [48 + (i % 2) * (l / 2 - 18), 142 + Math.floor(i / 2) * 62];
      x.fillStyle = '#f2eee2';
      x.textAlign = 'left';
      x.fillText(nom, px, py);
      x.textAlign = 'right';
      x.fillStyle = '#f0c56a';
      x.fillText(prixTexte(prix), px + l / 2 - 92, py);
      const large = x.measureText(nom).width;
      x.fillStyle = 'rgba(242, 238, 226, 0.4)';
      for (let d = px + large + 16; d < px + l / 2 - 92 - x.measureText(prixTexte(prix)).width - 14; d += 13) x.fillRect(d, py - 5, 4, 4);
    });
  }, 0.86);
  for (const [cle, { nom, prix }] of EN_BOUTIQUE) {
    e.dessin(`prix-${cle}`, 250, 128, (x, l, h, police) => {
      x.fillStyle = '#fffdf6';
      x.fillRect(0, 0, l, h);
      x.fillStyle = '#c9553a';
      x.fillRect(0, 0, l, 9);
      x.fillStyle = NUIT;
      x.textAlign = 'center';
      x.font = `600 ${nom.length > 13 ? 26 : 31}px ${police}`;
      x.fillText(nom, l / 2, 52);
      x.fillStyle = '#c9553a';
      x.font = `600 46px ${police}`;
      x.fillText(prixTexte(prix), l / 2, 105);
    });
  }
  e.dessin('farine', 260, 380, (x, l, h, police) => {
    x.fillStyle = '#efe5d0';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#2f5a63';
    x.fillRect(0, h * 0.1, l, 10);
    x.fillRect(0, h * 0.88, l, 10);
    epi(x, l / 2, h * 0.36, h * 0.38, '#b9762c');
    x.textAlign = 'center';
    x.font = `600 50px ${police}`;
    x.fillText('FARINE', l / 2, h * 0.7);
    x.font = `500 27px ${police}`;
    x.fillText('Moulin du Val, 25 kg', l / 2, h * 0.79);
  });
  for (const [cle, teinte, nom] of [['fraise', '#b3202c', 'Fraise'], ['abricot', '#e08a2a', 'Abricot'], ['miel', '#d69a24', 'Miel'], ['mure', '#4a2147', 'Mûre']]) {
    e.dessin(`pot-${cle}`, 200, 104, (x, l, h, police) => {
      x.fillStyle = '#fffaf0';
      x.fillRect(0, 0, l, h);
      x.strokeStyle = teinte;
      x.lineWidth = 6;
      x.strokeRect(8, 8, l - 16, h - 16);
      x.fillStyle = teinte;
      x.textAlign = 'center';
      x.font = `600 40px ${police}`;
      x.fillText(nom, l / 2, 58);
      x.font = `500 19px ${police}`;
      x.fillText('fait maison', l / 2, 83);
    });
  }
  e.dessin('affiche-pain', 420, 590, (x, l, h, police) => {
    x.fillStyle = '#e7b24f';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#d99a33';
    for (let i = 0; i < 24; i += 1) {
      x.save();
      x.translate(l / 2, h * 0.44);
      x.rotate((i / 24) * Math.PI * 2);
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(-38, -640);
      x.lineTo(38, -640);
      x.fill();
      x.restore();
    }
    // Trois pains en éventail
    for (const [r, t] of [[-0.42, '#a65b22'], [0.42, '#a65b22'], [0, '#bf7430']]) {
      x.save();
      x.translate(l / 2, h * 0.68);
      x.rotate(r);
      x.fillStyle = t;
      x.beginPath();
      x.ellipse(0, -h * 0.25, 38, 172, 0, 0, 7);
      x.fill();
      x.strokeStyle = '#f5d9a0';
      x.lineWidth = 11;
      x.lineCap = 'round';
      for (let i = 0; i < 4; i += 1) {
        x.beginPath();
        x.moveTo(-15, -h * 0.4 + i * 58);
        x.lineTo(15, -h * 0.4 + i * 58 - 26);
        x.stroke();
      }
      x.restore();
    }
    x.fillStyle = '#7a2f1c';
    x.fillRect(0, h * 0.72, l, h * 0.28);
    x.fillStyle = CREME;
    x.textAlign = 'center';
    x.font = `600 74px ${police}`;
    x.fillText('Bon pain,', l / 2, h * 0.835);
    x.fillText('bonne IA', l / 2, h * 0.945);
  }, 0.85);
  e.dessin('sachet', 200, 420, (x, l, h, police) => {
    x.fillStyle = '#d9b98a';
    x.fillRect(0, 0, l, h);
    epi(x, l / 2, h * 0.4, h * 0.3, '#7a3f1f');
    x.fillStyle = '#7a3f1f';
    x.textAlign = 'center';
    x.font = `600 46px ${police}`;
    x.fillText('Martin', l / 2, h * 0.68);
  });
  e.dessin('ouvert', 330, 150, (x, l, h, police) => {
    x.fillStyle = '#2f5a45';
    x.fillRect(0, 0, l, h);
    x.strokeStyle = CREME;
    x.lineWidth = 6;
    x.strokeRect(12, 12, l - 24, h - 24);
    x.fillStyle = CREME;
    x.textAlign = 'center';
    x.font = `600 76px ${police}`;
    x.fillText('Ouvert', l / 2, 100);
  });
  e.dessin('caisse', 220, 130, (x, l, h, police) => {
    x.fillStyle = '#0e2a2c';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#7dffd4';
    x.textAlign = 'right';
    x.font = `600 58px ${police}`;
    x.fillText('0,00 €', l - 16, 62);
    x.font = `500 25px ${police}`;
    x.fillText('Bonjour', l - 16, 104);
  });
}

/** Enseigne et tableaux d'Horizon Capital : des collines et une mer, en aplats. */
function horizon(e) {
  e.texte('horizon', 'HORIZON CAPITAL', { px: 104, espace: 17, couleur: '#f3cf92' });
  const vague = (x, l, h, y, a, f, teinte) => {
    x.fillStyle = teinte;
    x.beginPath();
    x.moveTo(0, h);
    for (let i = 0; i <= l; i += 6) x.lineTo(i, y + Math.sin((i / l) * f + y) * a);
    x.lineTo(l, h);
    x.fill();
  };
  e.dessin('toile-collines', 440, 440, (x, l, h) => {
    x.fillStyle = '#f1e2c4';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#d9703f';
    x.beginPath();
    x.arc(l * 0.66, h * 0.34, 62, 0, 7);
    x.fill();
    [[0.5, 26, 5, '#c9a45c'], [0.6, 30, 7, '#8a9a5f'], [0.72, 24, 6, '#4f7360'], [0.86, 18, 8, '#26423c']].forEach(([y, a, f, t]) => vague(x, l, h, h * y, a, f, t));
  }, 0.8);
  e.dessin('toile-mer', 440, 440, (x, l, h) => {
    x.fillStyle = '#e8d3b4';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#f6efe0';
    x.beginPath();
    x.arc(l * 0.34, h * 0.4, 54, 0, 7);
    x.fill();
    [[0.54, 5, 9, '#7ea6a8'], [0.63, 7, 11, '#4c8088'], [0.75, 9, 8, '#2f5f6b'], [0.88, 10, 10, '#1f3f4b']].forEach(([y, a, f, t]) => vague(x, l, h, h * y, a, f, t));
  }, 0.8);
}

export function preparerImprimes() {
  planche = new Etiquettes(2048);
  boulangerie(planche);
  horizon(planche);
  imprimesComposants(planche);
}
