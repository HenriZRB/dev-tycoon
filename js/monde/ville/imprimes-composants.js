import { CONFIG } from '../../config.js';
import { euros } from '../../ui/dom.js';
import { pointsForts } from '../../ui/fiches.js';
import { COMMERCES } from '../plan.js';

/** Boutique de composants : enseigne, étiquettes de prix, affiches et petits panneaux. */

const ENCRE = '#17191c';
const ORANGE = '#e2583e';

export function imprimesComposants(e) {
  // Enseigne et rappel à l'intérieur
  e.texte('composants', 'composants.shop', { px: 150, graisse: 600, espace: 2, couleur: '#ffffff' });
  e.texte('neon-tf', 'Jamais assez de TF', { px: 92, graisse: 400, espace: 2, couleur: '#ffffff' });

  // Une étiquette de prix par pièce en rayon : le nom, ce qu'elle fait, le vrai prix du jeu
  const etiquette = (cle, nom, detail, prix) => e.dessin(cle, 236, 92, (x, l, h, police) => {
    x.fillStyle = '#fbfbf9';
    x.fillRect(0, 0, l, h);
    x.fillStyle = ENCRE;
    x.font = `600 27px ${police}`;
    x.fillText(nom, 12, 33, l - 24);
    x.fillStyle = '#6a7177';
    x.font = `500 17px ${police}`;
    x.fillText(detail, 12, 76, 112);
    x.fillStyle = ORANGE;
    x.textAlign = 'right';
    x.font = `600 30px ${police}`;
    x.fillText(prix, l - 11, 78, 116);
  }, 0.78);
  for (const { piece, niveau } of COMMERCES.composants.produits) {
    if (!piece) continue;
    const m = CONFIG.pieces[piece].modeles[niveau];
    etiquette(`prix-${piece}-${niveau}`, m.nom, pointsForts(piece, m)[0].replace(' de chaleur', '').replace('cartes graphiques', 'cartes').replace('carte graphique', 'carte'), euros(m.prix));
  }
  CONFIG.packs.forEach((p, i) => etiquette(`prix-pack-${i}`, p.nom, 'Monté, prêt', euros(Math.round(Object.entries(p.pieces).reduce((s, [t, n]) => s + CONFIG.pieces[t].modeles[n].prix, 0) * (1 + CONFIG.montageInclus)))));

  // Affiches : la plus grosse carte, et le service
  e.dessin('affiche-gx', 330, 470, (x, l, h, police) => {
    x.fillStyle = '#121417';
    x.fillRect(0, 0, l, h);
    // Trois hélices l'une au-dessus de l'autre, coupées par le bord
    [['#ff7ab8', 92], ['#9d8bff', 242], ['#5fe0ff', 392]].forEach(([teinte, cy]) => {
      const [cx, r] = [l * 0.78, 84];
      x.fillStyle = '#23272c';
      for (let i = 0; i < 13; i += 1) {
        const a = (i / 13) * Math.PI * 2;
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
        x.quadraticCurveTo(cx + Math.cos(a + 0.2) * 58, cy + Math.sin(a + 0.2) * 58, cx + Math.cos(a + 0.62) * r * 0.95, cy + Math.sin(a + 0.62) * r * 0.95);
        x.lineTo(cx + Math.cos(a + 0.92) * r * 0.95, cy + Math.sin(a + 0.92) * r * 0.95);
        x.quadraticCurveTo(cx + Math.cos(a + 0.55) * 54, cy + Math.sin(a + 0.55) * 54, cx + Math.cos(a + 0.4) * 22, cy + Math.sin(a + 0.4) * 22);
        x.fill();
      }
      x.strokeStyle = teinte;
      x.lineWidth = 6;
      x.beginPath();
      x.arc(cx, cy, r, 0, 7);
      x.stroke();
    });
    const g = x.createLinearGradient(0, 0, l, 0);
    g.addColorStop(0, 'rgba(18,20,23,1)');
    g.addColorStop(0.45, 'rgba(18,20,23,0.92)');
    g.addColorStop(0.85, 'rgba(18,20,23,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#ffffff';
    x.font = `600 86px ${police}`;
    x.fillText('GX', 24, 106);
    x.font = `400 86px ${police}`;
    x.fillText('95', 24, 188);
    x.font = `500 25px ${police}`;
    x.fillText('88 TF.', 26, 392);
    x.fillStyle = 'rgba(255,255,255,0.72)';
    x.fillText('Prévois une', 26, 422);
    x.fillText('bonne alim.', 26, 450);
  }, 0.85);
  e.dessin('affiche-reprise', 330, 470, (x, l, h, police) => {
    x.fillStyle = ORANGE;
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#ffffff';
    x.font = `600 118px ${police}`;
    x.fillText(`${Math.round(CONFIG.boutique.reprise * 100)}`, 20, 132);
    x.font = `400 62px ${police}`;
    x.fillText('%', 168, 132);
    x.font = `500 31px ${police}`;
    ['On reprend', 'tes pièces', 'au comptoir.'].forEach((t, i) => x.fillText(t, 24, 188 + i * 37));
    // Un boîtier et la flèche du retour
    x.strokeStyle = '#ffffff';
    x.lineWidth = 7;
    x.lineJoin = 'round';
    x.strokeRect(l * 0.42, 336, 92, 104);
    x.beginPath();
    x.arc(l * 0.42 + 34, 388, 22, 0, 7);
    x.moveTo(l * 0.42 + 72, 356);
    x.lineTo(l * 0.42 + 72, 420);
    x.stroke();
    x.beginPath();
    x.moveTo(116, 388);
    x.lineTo(32, 388);
    x.moveTo(58, 362);
    x.lineTo(32, 388);
    x.lineTo(58, 414);
    x.stroke();
  }, 0.85);
  // Cartons de la réserve et panneau du comptoir
  e.dessin('carton-gx', 250, 150, (x, l, h, police) => {
    x.fillStyle = '#1b1e22';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#ffffff';
    x.font = `600 62px ${police}`;
    x.fillText('GX', 16, 74);
    x.font = `400 24px ${police}`;
    x.fillText('Carte graphique', 17, 128);
    x.strokeStyle = '#ff7a4a';
    x.lineWidth = 8;
    x.beginPath();
    x.arc(l - 56, 56, 32, 0, 7);
    x.stroke();
  });
  e.dessin('carton-cube', 250, 150, (x, l, h, police) => {
    x.fillStyle = '#e8e4da';
    x.fillRect(0, 0, l, h);
    x.fillStyle = ENCRE;
    x.font = `600 50px ${police}`;
    x.fillText('CUBE', 16, 66);
    x.font = `500 23px ${police}`;
    x.fillText('Boîtier, 12 kg', 17, 128);
  });
  e.dessin('panneau-reprise', 260, 120, (x, l, h, police) => {
    x.fillStyle = '#17191c';
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#ffffff';
    x.font = `600 40px ${police}`;
    x.fillText('Reprise', 16, 52);
    x.fillStyle = '#ff9b7a';
    x.font = `500 27px ${police}`;
    x.fillText(`${Math.round(CONFIG.boutique.reprise * 100)} % du prix neuf`, 17, 94);
  });
  e.dessin('banniere-occasion', 400, 210, (x, l, h, police) => {
    x.fillStyle = ORANGE;
    x.fillRect(0, 0, l, h);
    x.fillStyle = '#ffffff';
    x.font = `600 102px ${police}`;
    x.fillText(`-${Math.round(CONFIG.boutique.remise * 100)} %`, 22, 108);
    x.font = `500 40px ${police}`;
    x.fillText('Occasion du jour', 26, 172);
  }, 0.8);
  // Autocollants de la porte
  e.dessin('horaires', 230, 170, (x, l, h, police) => {
    x.fillStyle = '#ffffff';
    x.font = `600 40px ${police}`;
    x.fillText('Ouvert', 6, 42);
    x.font = `400 27px ${police}`;
    x.fillText('tous les jours,', 6, 82);
    x.fillText('même la nuit', 6, 114);
  });
}
