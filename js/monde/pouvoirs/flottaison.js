import { Euler, Matrix4, Quaternion, Vector3 } from '../../lib/three.js';

/**
 * Des voitures décollées du sol sans une égratignure : elles flottent, ou pendent au bout d'une ligne, puis reprennent leur place.
 * Chacune garde la sienne : on ne la bouge pas dans la circulation, on dessine seulement son corps ailleurs.
 */

const { PI, random, sin, min, max } = Math;
const PLACES = 12;
/** Secondes pour se reposer, avec un dernier petit rebond. */
const REPOSER = 0.85;
const [p, q, e, un] = [new Vector3(), new Quaternion(), new Euler(), new Vector3(1, 1, 1)];
const lisse = (t) => t * t * (3 - 2 * t);

export class Flottaison {
  constructor({ effets, sons }) {
    Object.assign(this, { effets, sons });
    this.places = Array.from({ length: PLACES }, () => ({
      etat: null, cible: null, t: 0, haut: 0, grain: 0, matrice: new Matrix4(),
      sol: new Vector3(), solQ: new Quaternion(), p: new Vector3(), q: new Quaternion(), v: new Vector3(), de: new Vector3(), deQ: new Quaternion(),
    }));
  }

  /** Soulève cette voiture. haut : à quelle hauteur elle flotte ; retard : secondes avant. null s'il n'y a plus de place, ou si elle est déjà en l'air. */
  prendre({ voiture, c, garee }, { haut = 1.6, retard = 0 } = {}) {
    const s = this.places.find((x) => !x.etat);
    if (!s || voiture.libre || this.places.some((x) => x.etat && x.cible.voiture === voiture)) return null;
    if (c) c.leve = true;
    s.sol.set(voiture.x, voiture.y, voiture.z);
    s.solQ.setFromEuler(e.set(0, voiture.cap - PI / 2, voiture.pente));
    s.p.copy(s.sol);
    s.q.copy(s.solQ);
    s.v.set(0, 0, 0);
    return Object.assign(s, { etat: 'flotte', cible: { genre: 'voiture', voiture, c, garee }, t: -retard, haut, grain: random() * 9 });
  }

  /** Elle redescend à sa place, en douceur. */
  rendre(s) {
    if (s.etat !== 'flotte') return;
    s.de.copy(s.p);
    s.deQ.copy(s.q);
    Object.assign(s, { etat: 'pose', t: 0 });
  }

  /** On n'en veut plus : ailleurs, quelqu'un d'autre s'occupe de cette voiture. */
  oublier(s) {
    if (s.cible) s.cible.voiture.libre = null;
    Object.assign(s, { etat: null, cible: null });
  }

  rendreTout() {
    for (const s of this.places) if (s.etat === 'flotte' && !s.tenue) this.rendre(s);
  }

  avancer(dt) {
    for (const s of this.places) {
      if (!s.etat) continue;
      s.t += dt;
      const { voiture, c } = s.cible;
      if (s.t < 0) continue;
      if (s.etat === 'flotte' && !s.tenue) {
        // Elle monte comme un bouchon dans l'eau, dépasse un peu, puis dérive sans se presser.
        const y = s.sol.y + s.haut + 0.14 * sin(s.t * 1.3 + s.grain);
        s.v.y += ((y - s.p.y) * 7 - s.v.y * 2.6) * dt;
        s.p.y += s.v.y * dt;
        const k = min(1, s.t / 1.6);
        q.setFromEuler(e.set(0.2 * k * sin(s.t * 0.8 + s.grain), 0.35 * k * sin(s.t * 0.31 + s.grain * 2), 0.16 * k * sin(s.t * 0.93 + s.grain * 3)));
        s.q.copy(s.solQ).multiply(q);
      } else if (s.etat === 'pose') {
        const k = min(1, s.t / REPOSER);
        // Une chute de coton, et un tout petit rebond sur les ressorts
        const y = k < 0.8 ? 1 - lisse(k / 0.8) : 0.045 * sin(((k - 0.8) / 0.2) * PI) / max(0.4, s.de.y - s.sol.y);
        s.p.lerpVectors(s.de, s.sol, lisse(min(1, k / 0.8))).setY(s.sol.y + (s.de.y - s.sol.y) * y);
        s.q.slerpQuaternions(s.deQ, s.solQ, lisse(min(1, k / 0.8)));
        if (k >= 0.8 && !s.touche) {
          s.touche = true;
          this.sons.jouer('ressort');
          this.effets.poussiere(p.copy(s.sol).setY(s.sol.y + 0.05), 4, 1);
        }
        if (k >= 1) {
          if (c) {
            c.leve = false;
            c.tangue += 1.2;
          }
          voiture.libre = null;
          Object.assign(s, { etat: null, cible: null, touche: false });
          continue;
        }
      }
      voiture.libre = s.matrice.compose(s.p, s.q, un);
    }
  }
}
