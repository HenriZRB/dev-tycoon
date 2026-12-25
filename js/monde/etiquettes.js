import { CanvasTexture, CircleGeometry, CylinderGeometry, PlaneGeometry, SRGBColorSpace } from '../lib/three.js';

/**
 * Tous les petits textes et autocollants du jeu dans une seule image.
 * Un objet peut ainsi porter dix étiquettes sans coûter un dessin de plus.
 */
const POLICE = 'Barlow, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export class Etiquettes {
  constructor(taille = 2048, haut = taille) {
    this.taille = taille;
    this.haut = haut;
    this.canvas = document.createElement('canvas');
    this.canvas.width = taille;
    this.canvas.height = haut;
    this.ctx = this.canvas.getContext('2d');
    // Profil du bord occupé, de gauche à droite : { x, y, l }. Tout ce qui est sous y est libre.
    this.profil = [{ x: 4, y: 4, l: taille - 8 }];
    this.attente = [];
    this.rects = new Map();
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  /** Pose un rectangle le plus haut possible contre le bord déjà occupé, et met ce bord à jour. null s'il n'y a plus la place. */
  #place(l, h) {
    const [large, haut] = [l + 6, h + 6];
    const { profil, taille, haut: bas } = this;
    let meilleur = null;
    for (let i = 0; i < profil.length; i += 1) {
      const { x } = profil[i];
      if (x + l + 4 > taille) break;
      let y = 0;
      for (let k = i, reste = large; k < profil.length && reste > 0; k += 1) {
        y = Math.max(y, profil[k].y);
        reste -= profil[k].l;
      }
      if (y + h + 4 <= bas && (!meilleur || y < meilleur.y)) meilleur = { x, y };
    }
    if (!meilleur) return null;
    const { x, y } = meilleur;
    const fin = x + large;
    this.profil = [
      ...profil.filter((p) => p.x < x),
      { x, y: y + haut, l: large },
      ...profil.filter((p) => p.x + p.l > fin && p.x >= x).map((p) => (p.x >= fin ? p : { x: fin, y: p.y, l: p.x + p.l - fin })),
    ];
    return { x, y, l, h };
  }

  /** Dessine un texte simple. « fond » ajoute un rectangle de couleur derrière. */
  texte(cle, contenu, { px = 72, couleur = '#ffffff', fond = null, graisse = 600, espace = 0, marge = 10, italique = false, police: famille = POLICE } = {}) {
    const { ctx } = this;
    const police = `${italique ? 'italic ' : ''}${graisse} ${px}px ${famille}`;
    ctx.font = police;
    ctx.letterSpacing = `${espace}px`;
    const large = Math.ceil(ctx.measureText(contenu).width) + marge * 2;
    ctx.letterSpacing = '0px';
    return this.dessin(cle, large, Math.ceil(px * 1.12) + marge, (x, l, h) => {
      if (fond) {
        x.fillStyle = fond;
        x.fillRect(0, 0, l, h);
      }
      x.fillStyle = couleur;
      x.font = police;
      x.letterSpacing = `${espace}px`;
      x.textBaseline = 'middle';
      x.textAlign = 'center';
      x.fillText(contenu, l / 2, h / 2 + px * 0.04);
      x.letterSpacing = '0px';
    });
  }

  /** Dessin libre : la fonction reçoit le contexte déjà placé et la taille. « echelle » réduit la place prise dans l'image. */
  dessin(cle, l, h, peindre, echelle = 1) {
    this.attente.push({ cle, l, h, peindre, echelle, place: [Math.round(l * echelle), Math.round(h * echelle)] });
    return this;
  }

  /** La place de chaque dessin en attente, tous réduits d'autant. null si ça ne tient pas. */
  #ranger(reduction) {
    const avant = this.profil;
    const places = [];
    for (const { place } of this.attente) {
      const p = this.#place(Math.round(place[0] * reduction), Math.round(place[1] * reduction));
      if (!p) {
        this.profil = avant;
        return null;
      }
      places.push(p);
    }
    return places;
  }

  /** Range tout ce qui attend, les très larges puis du plus haut au plus bas pour ne rien gâcher, et le dessine. */
  #composer() {
    const { ctx, taille: t, haut: b } = this;
    this.attente.sort((a, b) => (b.place[0] > t / 2) - (a.place[0] > t / 2) || b.place[1] - a.place[1]);
    // Sans la police du jeu, les textes sont plus larges : on dessine tout un peu plus petit plutôt que de s'arrêter.
    let reduction = 1;
    let places = this.#ranger(reduction);
    while (!places) places = this.#ranger(reduction *= 0.92);
    for (const [i, { cle, l, h, peindre, echelle }] of this.attente.entries()) {
      const { x, y, l: L, h: H } = places[i];
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.rect(0, 0, L, H);
      ctx.clip();
      ctx.scale(echelle * reduction, echelle * reduction);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      peindre(ctx, l, h, POLICE);
      ctx.restore();
      this.rects.set(cle, { u0: (x + 0.5) / t, u1: (x + L - 0.5) / t, v0: 1 - (y + H - 0.5) / b, v1: 1 - (y + 0.5) / b, ratio: l / h });
    }
    this.attente = [];
    this.texture.needsUpdate = true;
  }

  /** Cette étiquette est-elle sur cette planche ? */
  connait(cle) {
    return this.rects.has(cle) || this.attente.some((d) => d.cle === cle);
  }

  /** Place d'une étiquette dans l'image. */
  rect(cle) {
    if (this.attente.length) this.#composer();
    const r = this.rects.get(cle);
    if (!r) throw new Error(`Étiquette inconnue : ${cle}`);
    return r;
  }

  /** Plan texturé avec l'étiquette, de la hauteur demandée (ou largeur si l'autre manque). */
  plan(cle, { h, l }) {
    const r = this.rect(cle);
    const largeur = l ?? h * r.ratio;
    const hauteur = h ?? l / r.ratio;
    const g = new PlaneGeometry(largeur, hauteur);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) ? r.u1 : r.u0, uv.getY(i) ? r.v1 : r.v0);
    return g;
  }

  #coller(g, cle) {
    const r = this.rect(cle);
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
