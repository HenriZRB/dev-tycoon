import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from '../../../lib/three.js';
import { CONFIG } from '../../../config.js';
import { heureTexte, nombre } from '../../../ui/dom.js';

/** L'écran de la Ciné 85 : les gains de l'IA et leur courbe, la puissance, l'heure. Tout est vrai. Une seule image pour toutes ces cartes. */

const [L, H] = [512, 96];
const POLICE = 'Barlow, "Arial Narrow", Arial, sans-serif';
/** Un relevé par seconde, sur la dernière minute. */
const RELEVES = 60;

export class EcranCarte {
  constructor() {
    const toile = document.createElement('canvas');
    toile.width = L;
    toile.height = H;
    this.x = toile.getContext('2d');
    this.texture = new CanvasTexture(toile);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.matiere = new MeshBasicMaterial({ map: this.texture, vertexColors: true });
    this.niveau = CONFIG.pieces.carteGraphique.modeles.findIndex((m) => m.nom === 'Ciné 85');
    this.attente = 0;
    this.courbe = Array.from({ length: RELEVES }, (_, i) => 24 + i * 0.24 + Math.sin(i * 0.55) * 2.4 + Math.sin(i * 0.21) * 3);
    // De quoi remplir la vitrine en attendant la vraie partie
    this.#peindre({ gains: 38.4, tf: 214, heure: 21.75 });
  }

  /** Une de ces cartes tourne-t-elle quelque part, ou est-elle en main ? Sinon, rien à peindre. */
  #utile({ main, etat }) {
    const { niveau } = this;
    if (main?.type === 'carteGraphique' && main.niveau === niveau) return true;
    return Object.values(etat.lieux).some((l) => l.emplacements.some(({ machine: m }) => m && (m.genre === 'pc' ? m.gpu.includes(niveau) : m.palettes.some((p) => p?.gpu.includes(niveau)))));
  }

  avancer(dt, partie) {
    this.attente -= dt;
    if (this.attente > 0) return;
    this.attente = 1;
    if (!this.#utile(partie)) return;
    const gains = partie.revenu();
    this.courbe = [...this.courbe.slice(1), gains];
    this.#peindre({ gains, tf: partie.puissance(), heure: partie.etat.heure });
  }

  #peindre({ gains, tf, heure }) {
    const { x, courbe } = this;
    const ecrire = (texte, px, py, taille, graisse, couleur, aligne = 'left') => {
      x.font = `${graisse} ${taille}px ${POLICE}`;
      x.textAlign = aligne;
      x.fillStyle = couleur;
      x.fillText(texte, px, py);
    };
    x.fillStyle = '#0a0808';
    x.fillRect(0, 0, L, H);
    ecrire('Ce soir', 16, 26, 17, 500, 'rgba(255, 226, 170, 0.7)');
    ecrire(`${nombre(gains)} €/s`, 15, 72, 45, 600, '#ffe2a8');
    // La courbe de la dernière minute, comme une bande qui défile
    const [de, a] = [Math.min(...courbe), Math.max(...courbe)];
    const point = (v, i) => [218 + i * 3.02, 76 - ((v - de) / Math.max(a - de, a * 0.02, 1e-6)) * 50];
    x.beginPath();
    courbe.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](...point(v, i)));
    x.strokeStyle = '#ff5a48';
    x.lineWidth = 3;
    x.lineJoin = 'round';
    x.stroke();
    x.lineTo(218 + (RELEVES - 1) * 3.02, 84);
    x.lineTo(218, 84);
    x.fillStyle = 'rgba(255, 90, 72, 0.18)';
    x.fill();
    ecrire(`${nombre(tf)} TF`, L - 16, 72, 27, 600, '#ffffff', 'right');
    ecrire(heureTexte(heure), L - 16, 28, 21, 500, 'rgba(255, 255, 255, 0.75)', 'right');
    this.texture.needsUpdate = true;
  }
}
