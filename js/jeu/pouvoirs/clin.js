import { BufferAttribute, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial, Vector3 } from '../../lib/three.js';
import { QUARTIERS, quartierDe } from '../../monde/plan.js';
import { APRES_UN_CLIN } from '../../textes-pouvoirs.js';
import { $ } from '../../ui/dom.js';
import { lancerRayon } from '../../monde/pouvoirs/rayon.js';

/**
 * Clin d'œil : on garde appuyé, deux traces de pas blanches montrent où l'on irait ; on lâche, les paupières se ferment, et l'on y est.
 * On vise le sol, un toit, ou le haut d'un mur : on se retrouve toujours debout, jamais dans un mur.
 */

/** Paupières : se fermer, puis s'ouvrir. En secondes. */
const [FERMER, OUVRIR] = [0.075, 0.17];
/** Le bord d'un toit un peu au-dessus de ce qu'on vise : on arrive dessus. */
const PRISE = 1.9;
const [d, p] = [new Vector3(), new Vector3()];

/** Une silhouette de lumière à notre taille, éteinte vers le haut : même derrière une voiture, on voit où l'on arrive. */
function silhouette() {
  const g = new CylinderGeometry(0.3, 0.3, 1.75, 20, 3, true).translate(0, 0.875, 0);
  const { count } = g.attributes.position;
  g.setAttribute('color', new BufferAttribute(new Float32Array(count * 4).map((_, i) => (i % 4 < 3 ? 1 : 1 - g.attributes.uv.getY(i >> 2) ** 2)), 4));
  const m = new Mesh(g, new MeshBasicMaterial({ color: '#ffb7cb', vertexColors: true, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, side: DoubleSide }));
  Object.assign(m, { visible: false, renderOrder: 6 });
  return m;
}
const touche = { t: 0, axe: null, boite: null };

export class Clin {
  constructor(j) {
    this.j = j;
    this.vise = false;
    this.but = new Vector3();
    this.trouve = false;
    this.repere = null;
    this.silhouette = silhouette();
    j.scene.add(this.silhouette);
    /** Le clin en cours : secondes depuis qu'il a commencé, ou null. */
    this.t = null;
    this.paupieres = $('paupieres');
  }

  appuyer() {
    this.vise = true;
  }

  annuler() {
    this.vise = false;
    this.silhouette.visible = false;
    this.j.effets.lacher(this.repere);
    this.repere = null;
  }

  lacher() {
    if (!this.vise) return;
    const { j } = this;
    this.trouve = this.#chercher(this.but);
    this.annuler();
    if (!this.trouve || !j.regles.lancer('clin')) {
      j.sons.jouer('vide');
      return;
    }
    this.t = 0;
    j.sons.jouer('clin');
    this.paupieres.hidden = false;
  }

  /** Où l'on arriverait. Faux s'il n'y a pas la place d'y tenir debout. */
  #chercher(but) {
    const { joueur, collisions, regles } = this.j;
    const { yeux } = joueur;
    joueur.regard(d);
    lancerRayon(collisions, yeux, d, regles.reglage('clin', 'portee'), touche);
    but.copy(yeux).addScaledVector(d, touche.t);
    if (touche.axe && touche.axe !== 'y') {
      const { y1 } = touche.boite;
      if (y1 > but.y - 0.1 && y1 - but.y < PRISE) but.addScaledVector(d, 0.6).setY(y1);
      else but.addScaledVector(d, -0.45);
    }
    const [x0, x1, z0, z1] = QUARTIERS[quartierDe(yeux)].ciel;
    but.x = Math.min(x1, Math.max(x0, but.x));
    but.z = Math.min(z1, Math.max(z0, but.z));
    // Pas la place ? On revient un peu vers soi, jusqu'à pouvoir y tenir.
    for (let i = 0; i < 14; i += 1) {
      const sol = collisions.sol(but.x, but.z, but.y + 0.35, 0.2);
      if (sol !== null && joueur.tient(but.x, sol, but.z)) {
        but.y = sol;
        return Math.hypot(but.x - joueur.position.x, but.y - joueur.position.y, but.z - joueur.position.z) > 1;
      }
      but.addScaledVector(d, -0.35);
    }
    return false;
  }

  #passer() {
    const { j, but } = this;
    const { joueur } = j;
    p.copy(joueur.position).setY(joueur.position.y + 0.9);
    j.effets.plat('anneau', joueur.position, 0.9, 0.15, 0.3, { force: 0.7 });
    for (let i = 0; i < 3; i += 1) j.effets.bouffee(p.set(p.x, joueur.position.y + 0.4 + i * 0.5, p.z), { taille: 0.34, vie: 0.5, vy: 0.5, teinte: '#fff8ea' });
    j.pigeons.effrayer(joueur.position, 5);
    joueur.placer({ x: but.x, y: but.y, z: but.z });
    j.effets.plat('anneau', but, 0.15, 1.3, 0.4, { force: 0.8 });
    j.effets.poussiere(but, 5, 0.9);
    j.etonner(but, APRES_UN_CLIN, 0.7);
  }

  avancer(dt) {
    const { j } = this;
    if (this.vise) {
      this.trouve = this.#chercher(this.but);
      this.repere ??= j.effets.tenir('pas', '#fffaf0');
      const { repere } = this;
      repere.force += ((this.trouve ? 0.95 : 0) - repere.force) * Math.min(1, dt * 16);
      if (this.trouve) Object.assign(repere, { x: this.but.x, y: this.but.y + 0.03, z: this.but.z, a: 0.62 + 0.03 * Math.sin(j.temps * 6), angle: j.joueur.cap });
      this.silhouette.visible = this.trouve;
      this.silhouette.position.copy(this.but);
      this.silhouette.material.opacity = 0.62 * repere.force;
    }
    if (this.t === null) return;
    const avant = this.t;
    this.t += dt;
    if (avant < FERMER && this.t >= FERMER) this.#passer();
    const ferme = this.t < FERMER ? this.t / FERMER : Math.max(0, 1 - (this.t - FERMER) / OUVRIR);
    this.paupieres.style.setProperty('--ferme', ferme.toFixed(3));
    if (this.t < FERMER + OUVRIR) return;
    this.t = null;
    this.paupieres.hidden = true;
  }
}
