import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { euros, nombre } from '../../ui/dom.js';

/** Le grand écran d'Horizon Capital : ce que vaut l'entreprise du joueur, la courbe de ses gains et à qui elle appartient. */

const [L, H] = [1024, 568];
const POINTS = 90;
const TOI = '#ffffff';
const PARTS = { claire: '#ecc583', idriss: '#7fc4b4', viktor: '#e58a6a' };

export class EcranValeur {
  constructor({ x, y, z, l, h }, partie) {
    this.partie = partie;
    this.points = [];
    this.attente = 0;
    const toile = document.createElement('canvas');
    toile.width = L;
    toile.height = H;
    this.dessin = toile.getContext('2d');
    this.texture = new CanvasTexture(toile);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.maille = new Mesh(new PlaneGeometry(l, h), new MeshBasicMaterial({ map: this.texture }));
    this.maille.position.set(x, y, z);
    this.maille.userData.sansOmbre = true;
    partie.sur('nouvelle-partie', () => { this.points = []; });
    this.#peindre();
  }

  /** Les gains se relèvent même quand personne ne regarde ; l'image, seulement si on la voit. */
  avancer(dt, visible) {
    this.maille.visible = visible;
    this.attente -= dt;
    if (this.attente > 0) return;
    this.attente = 1;
    this.points.push(this.partie.revenuPlein());
    if (this.points.length > POINTS) this.points.shift();
    if (visible) this.#peindre();
  }

  #peindre() {
    const { dessin: x, partie, points } = this;
    const police = 'Barlow, sans-serif';
    x.fillStyle = '#0f1d1f';
    x.fillRect(0, 0, L, H);
    x.textBaseline = 'alphabetic';
    x.textAlign = 'left';
    x.fillStyle = 'rgba(255, 255, 255, 0.72)';
    x.font = `500 34px ${police}`;
    x.fillText('Ton entreprise vaut', 54, 78);
    x.fillStyle = '#ffffff';
    x.font = `600 100px ${police}`;
    x.fillText(euros(partie.valeur()), 50, 178);
    x.textAlign = 'right';
    x.font = `500 34px ${police}`;
    x.fillStyle = '#ecc583';
    x.fillText(`${nombre(partie.revenuPlein())} €/s`, L - 54, 78);

    // La courbe : un trait, et une lueur dessous
    const [x0, x1, y0, y1] = [54, L - 54, 232, 420];
    x.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    x.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const y = y0 + ((y1 - y0) * i) / 2;
      x.beginPath();
      x.moveTo(x0, y);
      x.lineTo(x1, y);
      x.stroke();
    }
    const max = Math.max(1, ...points) * 1.08;
    const ou = (i) => [x0 + ((POINTS - points.length + i) / (POINTS - 1)) * (x1 - x0), y1 - (points[i] / max) * (y1 - y0)];
    if (points.length > 1) {
      x.beginPath();
      points.forEach((_, i) => x[i ? 'lineTo' : 'moveTo'](...ou(i)));
      x.strokeStyle = '#ecc583';
      x.lineWidth = 6;
      x.lineJoin = 'round';
      x.lineCap = 'round';
      x.stroke();
      x.lineTo(x1, y1);
      x.lineTo(ou(0)[0], y1);
      x.closePath();
      const d = x.createLinearGradient(0, y0, 0, y1);
      d.addColorStop(0, 'rgba(236, 197, 131, 0.32)');
      d.addColorStop(1, 'rgba(236, 197, 131, 0)');
      x.fillStyle = d;
      x.fill();
    }

    // À qui est l'entreprise
    const parts = [['Toi', 100 - partie.partInvestie(), TOI], ...partie.etat.capital.parts.map((p) => [CONFIG.investisseurs.liste[p.qui].nom.split(' ')[0], p.part, PARTS[p.qui]])];
    let px = x0;
    x.textAlign = 'left';
    for (const [nom, part, teinte] of parts) {
      const large = ((x1 - x0) * part) / 100;
      x.fillStyle = teinte;
      x.fillRect(px, 462, Math.max(4, large - 5), 16);
      x.font = `500 28px ${police}`;
      x.fillText(`${nom} ${nombre(part)} %`, px, 520);
      px += large;
    }
    this.texture.needsUpdate = true;
  }
}
