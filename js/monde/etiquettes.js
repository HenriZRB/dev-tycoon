import { CanvasTexture, CircleGeometry, CylinderGeometry, PlaneGeometry, SRGBColorSpace } from '../lib/three.js';

/**
 * Tous les petits textes et autocollants du jeu dans une seule image.
 * Un objet peut ainsi porter dix étiquettes sans coûter un dessin de plus.
 */
const POLICE = 'Barlow, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export class Etiquettes {
  constructor(taille = 2048) {
    this.taille = taille;
    this.canvas = document.createElement('canvas');
    this.canvas.width = taille;
    this.canvas.height = taille;
    this.ctx = this.canvas.getContext('2d');
    // Rangées ouvertes : { y, h, x }, du haut vers le bas
    this.rangs = [];
    this.y = 4;
    this.rects = new Map();
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  /** Cherche la rangée la plus juste, sinon en ouvre une neuve. */
  #place(l, h) {
    const libres = this.rangs.filter((r) => r.h >= h && r.x + l + 4 <= this.taille).sort((a, b) => a.h - b.h);
    const neuve = this.y + h + 4 <= this.taille;
    let [rang] = libres;
    if (neuve && (!rang || rang.h > h * 1.5)) {
      rang = { y: this.y, h, x: 4 };
      this.rangs.push(rang);
      this.y += h + 6;
    }
    if (!rang) throw new Error('Planche d’étiquettes pleine');
    const place = { x: rang.x, y: rang.y, l, h };
    rang.x += l + 6;
    return place;
  }

  /** Dessine un texte simple. « fond » ajoute un rectangle de couleur derrière. */
  texte(cle, contenu, { px = 72, couleur = '#ffffff', fond = null, graisse = 600, espace = 0, marge = 10, italique = false, police: famille = POLICE } = {}) {
    const { ctx } = this;
    const police = `${italique ? 'italic ' : ''}${graisse} ${px}px ${famille}`;
    ctx.font = police;
    ctx.letterSpacing = `${espace}px`;
    const l = Math.ceil(ctx.measureText(contenu).width) + marge * 2;
    const h = Math.ceil(px * 1.12) + marge;
    const p = this.#place(l, h);
    if (fond) {
      ctx.fillStyle = fond;
      ctx.fillRect(p.x, p.y, l, h);
    }
    ctx.fillStyle = couleur;
    ctx.font = police;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(contenu, p.x + l / 2, p.y + h / 2 + px * 0.04);
    ctx.letterSpacing = '0px';
    return this.#noter(cle, p);
  }

  /** Dessin libre : la fonction reçoit le contexte déjà placé et la taille. */
  dessin(cle, l, h, peindre) {
    const p = this.#place(l, h);
    const { ctx } = this;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.beginPath();
    ctx.rect(0, 0, l, h);
    ctx.clip();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    peindre(ctx, l, h, POLICE);
    ctx.restore();
    return this.#noter(cle, p);
  }

  #noter(cle, { x, y, l, h }) {
    const t = this.taille;
    this.rects.set(cle, { u0: (x + 0.5) / t, u1: (x + l - 0.5) / t, v0: 1 - (y + h - 0.5) / t, v1: 1 - (y + 0.5) / t, ratio: l / h });
    this.texture.needsUpdate = true;
    return this;
  }

  /** Plan texturé avec l'étiquette, de la hauteur demandée (ou largeur si l'autre manque). */
  plan(cle, { h, l }) {
    const r = this.rects.get(cle);
    if (!r) throw new Error(`Étiquette inconnue : ${cle}`);
    const largeur = l ?? h * r.ratio;
    const hauteur = h ?? l / r.ratio;
    const g = new PlaneGeometry(largeur, hauteur);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) ? r.u1 : r.u0, uv.getY(i) ? r.v1 : r.v0);
    return g;
  }

  #coller(g, cle) {
    const r = this.rects.get(cle);
    if (!r) throw new Error(`Étiquette inconnue : ${cle}`);
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, r.u0 + (r.u1 - r.u0) * uv.getX(i), r.v0 + (r.v1 - r.v0) * uv.getY(i));
    return g;
  }

  /** Étiquette enroulée autour d'un cylindre debout. « part » : portion du tour couverte. « face » : quel point du dessin regarde +z, de 0 à 1. */
  tube(cle, rayon, hauteur, { haut = rayon, segments = 32, part = 1, face = 0.5 } = {}) {
    return this.#coller(new CylinderGeometry(haut, rayon, hauteur, segments, 1, true, -Math.PI * 2 * part * face, Math.PI * 2 * part), cle);
  }

  /** Étiquette ronde, face vers +z. */
  disque(cle, rayon, segments = 40) {
    return this.#coller(new CircleGeometry(rayon, segments), cle);
  }
}
