import { CylinderGeometry, Euler, Quaternion, Vector3 } from '../../lib/three.js';
import * as equipement from '../hangars-outils.js';
import { bacRecyclage, borne, placer, tableauElectrique } from '../mobilier.js';
import { OBJETS } from '../plan.js';
import { fenetre, lampe } from './eclairage.js';

/** De quoi bâtir les lieux des quartiers lointains : le repère d'une salle, qui retient ses lampes, et de petites choses à poser partout. */

const HAUT = new Vector3(0, 1, 0);
const [va, vb, vm] = [new Vector3(), new Vector3(), new Vector3()];
const angles = new Euler();
const q = new Quaternion();

/** Tube droit entre deux points du monde. tranches : en combien de morceaux le couper, si l'on sait mieux. */
export function tube(c, matiere, a, b, rayon, { segments = 10, haut = rayon, ouvert = false, tranches = null, ...o } = {}) {
  vb.set(...b).sub(va.set(...a));
  angles.setFromQuaternion(q.setFromUnitVectors(HAUT, vm.copy(vb).normalize()));
  c.forme(matiere, new CylinderGeometry(haut, rayon, vb.length(), segments, tranches ?? c.tranches(vb.length()), ouvert), a[0] + vb.x / 2, a[1] + vb.y / 2, a[2] + vb.z / 2, { rx: angles.x, ry: angles.y, rz: angles.z, ...o });
}

/** Fond un objet dans le décor : ses formes se dessinent avec celles de la salle. Il ne garde à lui que ses écrans, qui changent. */
function absorber(c, objet) {
  objet.updateMatrixWorld(true);
  const corps = [];
  objet.traverse((o) => { if (o.isMesh && c.matieres[o.name.split('/')[1]] === o.material) corps.push(o); });
  for (const m of corps) {
    c.forme(nomDe(m), m.geometry.clone().applyMatrix4(m.matrixWorld), 0, 0, 0, { couleurs: true, uvMonde: false });
    m.removeFromParent();
  }
  return objet;
}
const nomDe = (m) => m.name.split('/')[1];

/**
 * Une salle : le constructeur dans le repère du hangar (u à droite en entrant, y en haut, v vers le fond), avec ses lampes et ses fenêtres.
 * À la fin, « lumiere » dit à eclairage.js tout ce qu'il lui faut.
 */
export function salle(c, id, h, maille = 0.9) {
  const r = equipement.repere(c, h);
  const monde = (u, y, v) => { const p = h.point(u, v, y); return [p.x, p.y, p.z]; };
  const [lampes, fenetres] = [[], []];
  c.dans(id, maille);
  return Object.assign(r, {
    c, id, h, monde,
    tube: (m, a, b, rayon, o) => tube(c, m, monde(...a), monde(...b), rayon, o),
    /** Une lampe qui éclaire : l le long de u, p le long de v. sens : vers le bas si rien n'est dit. */
    eclairer: (u, y, v, l, p, o) => lampes.push(lampe(...monde(u, y, v), l, p, o)),
    /** Par ici entre le jour. sens : vers où regarde l'ouverture, en [u, y, v]. */
    jour(u, y, v, l, p, [su, sy, sv]) { fenetres.push(fenetre(...monde(u, y, v), l, p, [su * h.vers, sy, -sv * h.vers])); },
    /** Une réglette suspendue, et sa lumière. */
    neon(u, y, v, long, plafond, o = {}) {
      equipement.neon(r, u, y, v, long, plafond, o);
      const [l, p] = o.enV === false ? [long, 0.11] : [0.11, long];
      this.eclairer(u, y - 0.03, v, l, p, { teinte: o.teinte ?? '#fff3dc', force: o.force ?? 5 });
    },
    /** La borne, le tableau électrique et le bac vert. Renvoie leurs écrans, pour hangars3d.js. */
    meubler() {
      const { ordi, tableau, bac } = OBJETS[id];
      absorber(c, placer(bacRecyclage(), bac));
      return { ordi: absorber(c, placer(borne(), ordi)), tableau: absorber(c, placer(tableauElectrique(), tableau)) };
    },
    /** Tout ce que la lumière doit savoir de cette salle. */
    lumiere: (o) => ({ lampes, fenetres, surface: 2 * (h.l * h.p + h.l * h.h + h.p * h.h), ...o }),
  });
}

/* Équipement */

/** Gaine de ventilation ronde, avec ses colliers et ses bouches. points : [u, y, v] de coude en coude. bouches : tous les tant de mètres. */
export function gaine(r, points, rayon, { teinte = '#b9c0c5', matiere = 'metal', bouches = 0, colliers = 1.5 } = {}) {
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const en = (d) => a.map((x, k) => x + ((b[k] - x) * d) / long);
    r.tube(matiere, a, b, rayon, { teinte, segments: 16, ouvert: true });
    for (let d = 0.3; d < long; d += colliers) r.tube(matiere, en(d), en(Math.min(long, d + 0.05)), rayon + 0.018, { teinte: '#d3d8db', segments: 16 });
    if (bouches) for (let d = bouches / 2; d < long; d += bouches) {
      const [u, y, v] = en(d);
      r.boite('peint', u, y - rayon - 0.07, v, 0.34, 0.09, 0.34, { teinte: '#eceeee', solide: false });
      for (const k of [-0.1, 0, 0.1]) r.boite('mat', u + k, y - rayon - 0.073, v, 0.06, 0.006, 0.28, { teinte: '#2a2d31', solide: false });
    }
    // Un coude rond entre deux tronçons
    if (i < points.length - 1) r.c.sphere(matiere, ...r.monde(...b), rayon * 1.03, { teinte, segments: 14 });
  }
}

/** Armoire de batteries de secours : quatre étages, leurs voyants, et sa porte entrouverte. cap : vers où elle regarde. */
export function batteries(r, u, v, n = 2, cap = 0, teinte = '#2b3036') {
  const [s, k] = [Math.sin(cap), Math.cos(cap)];
  const pose = (m, du, y, dv, l, h, p, o) => r.boite(m, u + du * k + dv * s, y, v + du * s - dv * k, l, h, p, { ry: cap, solide: false, ...o });
  for (let i = 0; i < n; i += 1) {
    const du = (i - (n - 1) / 2) * 0.82;
    pose('peint', du, 0, 0, 0.8, 1.96, 0.6, { teinte, solide: true });
    pose('mat', du, 0.1, 0.3, 0.7, 1.72, 0.012, { teinte: '#101214' });
    for (let e = 0; e < 4; e += 1) {
      for (const d of [-0.17, 0.17]) pose('plastique', du + d, 0.14 + e * 0.42, 0.31, 0.3, 0.32, 0.02, { teinte: '#3d454d' });
      pose('laque', du - 0.17, 0.4 + e * 0.42, 0.322, 0.05, 0.03, 0.01, { teinte: '#d8452e' });
      pose('laque', du + 0.17, 0.4 + e * 0.42, 0.322, 0.05, 0.03, 0.01, { teinte: '#2f7de0' });
    }
    pose('lumineux', du + 0.29, 1.88, 0.302, 0.05, 0.03, 0.006, { teinte: '#5dffa0' });
    pose('lumineux', du + 0.2, 1.88, 0.302, 0.05, 0.03, 0.006, { teinte: '#ffcf5a' });
  }
}

/** Climatiseur de salle : grande armoire claire, sa grille et son écran. */
export function climatiseur(r, u, v, { l = 1.5, teinte = '#d9dee1', cap = 0 } = {}) {
  const [s, k] = [Math.sin(cap), Math.cos(cap)];
  const pose = (m, du, y, dv, a, h, p, o) => r.boite(m, u + du * k + dv * s, y, v + du * s - dv * k, a, h, p, { ry: cap, solide: false, ...o });
  pose('peint', 0, 0, 0, l, 2.1, 0.8, { teinte, solide: true });
  pose('mat', 0, 1.25, 0.401, l - 0.3, 0.7, 0.01, { teinte: '#1c2126' });
  for (let i = 0; i < 8; i += 1) pose('metalSombre', 0, 1.29 + i * 0.082, 0.41, l - 0.32, 0.028, 0.014, { teinte: '#5c666e' });
  pose('mat', 0, 0.16, 0.401, l - 0.3, 0.8, 0.008, { teinte: '#c6ccd0' });
  pose('lumineux', l / 2 - 0.25, 1.06, 0.404, 0.2, 0.08, 0.01, { teinte: '#5dffb0' });
}

/** Échelle à crinoline le long d'un mur. face : 1 si le mur est à droite (u grand), -1 à gauche. */
export function echelle(r, u, v, y0, y1, face = 1, teinte = '#e0b040') {
  for (const d of [-0.22, 0.22]) r.boite('metalSombre', u, y0, v + d, 0.05, y1 - y0, 0.03, { teinte, solide: false });
  for (let y = y0 + 0.28; y < y1; y += 0.3) r.boite('metalSombre', u, y, v, 0.03, 0.03, 0.44, { teinte, solide: false });
  for (let y = y0 + 2.3; y < y1; y += 0.9) {
    r.boite('metalSombre', u - face * 0.62, y, v, 0.03, 0.05, 0.5, { teinte, solide: false });
    for (const d of [-0.3, 0.3]) r.boite('metalSombre', u - face * 0.31, y, v + d, 0.64, 0.05, 0.03, { teinte, solide: false });
  }
}

/** Coin de travail : un plan, deux écrans, une chaise. cap : vers où regarde celui qui s'assoit. */
export function bureau(r, u, v, { l = 2.2, teinte = '#e9edef', bois = false, ecrans = 2 } = {}) {
  r.boite(bois ? 'bois' : 'peint', u, 0.72, v, l, 0.05, 0.75, { teinte: bois ? '#b98a54' : teinte });
  for (const a of [-l / 2 + 0.1, l / 2 - 0.1]) r.boite('metalSombre', u + a, 0, v, 0.06, 0.72, 0.62, { teinte: '#33424f', solide: false });
  r.mur(u, 0, v, l, 0.78, 0.75);
  for (let i = 0; i < ecrans; i += 1) {
    const du = (i - (ecrans - 1) / 2) * 0.72;
    r.boite('plastique', u + du, 1.0, v + 0.12, 0.62, 0.37, 0.03, { teinte: '#111316', solide: false });
    r.boite('lumineux', u + du, 1.02, v + 0.102, 0.58, 0.33, 0.004, { teinte: i % 2 ? '#8fd8ff' : '#ffd9a0', force: 0.8, solide: false });
    r.boite('metalSombre', u + du, 0.77, v + 0.14, 0.05, 0.25, 0.04, { teinte: '#33424f', solide: false });
    r.boite('plastique', u + du, 0.772, v - 0.14, 0.42, 0.018, 0.14, { teinte: '#1c1f23', solide: false });
  }
}

export * from '../hangars-outils.js';
