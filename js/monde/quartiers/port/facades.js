import { ExtrudeGeometry, Path, Shape } from '../../../lib/three.js';
import { lampe } from '../eclairage.js';
import { cadrePorte } from '../outils.js';
import { coller } from './imprimes.js';

/** Ce que toutes les façades du port ont en commun. */

/**
 * Le seuil, le cadre du portail, une porte de service et des appliques qui éclairent le quai la nuit.
 * service : { u, teinte }. appliques : [u, y]. nom : { cle, l, y, teinte } en grandes lettres. numero : [n, u, y].
 */
export function devanture(r, h, lampes, { cadre = '#2b2f34', avance = 0, service = null, appliques = [], nom = null, numero = null, saillie = 0.02 }) {
  r.boite('beton', 0, -0.03, -0.3, h.porte.l + 1.6, 0.036, 0.9, { teinte: '#d8d2c8', solide: false });
  if (cadre) cadrePorte(r, h, cadre, avance);
  if (service) {
    r.boite('metalSombre', service.u, 0, -0.03, 1.12, 2.2, 0.08, { teinte: '#23272c', solide: false });
    r.boite('peint', service.u, 0, -0.06, 0.98, 2.1, 0.06, { teinte: service.teinte, solide: false });
    r.boite('metal', service.u - 0.36, 1.0, -0.11, 0.12, 0.03, 0.04, { teinte: '#d5dadd', solide: false });
  }
  for (const [u, y] of appliques) {
    r.boite('metalSombre', u, y, -0.2, 0.36, 0.13, 0.42, { teinte: '#1d2024', solide: false });
    r.boite('enseigne', u, y - 0.02, -0.2, 0.28, 0.02, 0.32, { teinte: '#ffd9a0', solide: false });
    lampes.push(lampe(...r.monde(u, y - 0.05, -0.35), 0.4, 0.4, { teinte: '#ffcf90', force: 5 }));
  }
  const poser = (cle, taille, u, y, o) => { const [x, yy, z] = r.monde(u, y, -saillie); coller(r.c, cle, taille, x, yy, z, o); };
  if (nom) poser(nom.cle, { l: nom.l }, nom.u ?? 0, nom.y, { teinte: nom.teinte ?? '#ffffff', neon: nom.neon === true });
  if (numero) poser(`n${numero[0]}`, { h: numero[3] ?? 1.1 }, numero[1], numero[2], { teinte: numero[4] ?? '#ffffff' });
}

/** Une façade découpée : « haut », la ligne de toit de gauche à droite ; porte { l, h }, ou null ; trous : voir « percer ». e : son épaisseur. */
export function facade(haut, porte, trous, e, segments = 10) {
  const s = new Shape();
  const [[g], [d]] = [haut[0], haut.at(-1)];
  s.moveTo(g, 0);
  for (const [x, y] of haut) s.lineTo(x, y);
  s.lineTo(d, 0);
  // La porte fait une encoche dans le bas du contour : ce n'est pas un trou, elle touche le bord.
  if (porte) for (const [x, y] of [[porte.l / 2, 0], [porte.l / 2, porte.h], [-porte.l / 2, porte.h], [-porte.l / 2, 0]]) s.lineTo(x, y);
  s.closePath();
  for (const t of trous) s.holes.push(percer(t));
  return new ExtrudeGeometry(s, { depth: e, bevelEnabled: false, curveSegments: segments }).translate(0, 0, -e / 2);
}

/** Un trou dans une façade : [u milieu, bas, largeur, haut de la partie droite, plein cintre ?]. */
function percer([u, bas, l, haut, arc = false]) {
  const trou = new Path();
  trou.moveTo(u - l / 2, bas);
  trou.lineTo(u - l / 2, haut);
  if (arc) trou.absarc(u, haut, l / 2, Math.PI, 0, true);
  else trou.lineTo(u + l / 2, haut);
  trou.lineTo(u + l / 2, bas);
  trou.closePath();
  return trou;
}
