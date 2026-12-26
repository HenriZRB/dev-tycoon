import { BufferAttribute, Matrix4 } from '../../lib/three.js';
import { Atelier, biseau } from '../pieces/atelier.js';
import { mixer } from '../surfaces.js';
import { Carrosserie, fixer, Maille } from '../ville/vehicules/carrosserie.js';
import { fondre, joindre } from '../ville/vehicules/fondre.js';
import { MODELES } from '../ville/vehicules/modeles.js';

/** Les morceaux d'une voiture qui se défait, découpés dans sa vraie tôle : portière, capot, toit et pare-chocs. */

const suite = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

/** Une tôle a deux faces : l'envers est sombre, un peu en retrait. */
function doubler(g, epaisseur = 0.028) {
  const dos = g.clone();
  const { position, normal, color, aSurface } = dos.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    position.setXYZ(i, position.getX(i) - x * epaisseur, position.getY(i) - y * epaisseur, position.getZ(i) - z * epaisseur);
    normal.setXYZ(i, -x, -y, -z);
    color.setXYZ(i, 0.05, 0.053, 0.06);
  }
  // Plastique mat : ni peinture, ni feu
  for (let i = 0; i < aSurface.count; i += 1) aSurface.array.set([190, 0, 0, 0], i * 4);
  const { array } = dos.index;
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
  return joindre(g, dos);
}

/** Ramène la forme autour de son milieu : { geometrie, place, demi } ; place : où était ce milieu dans la voiture. */
function centrer(g) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const place = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2];
  g.applyMatrix4(new Matrix4().makeTranslation(-place[0], -place[1], -place[2]));
  g.computeBoundingBox();
  return { geometrie: g, place, demi: [(max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2] };
}

function morceau(remplir) {
  const c = new Atelier({});
  remplir((matiere, geometrie, teinte = '#ffffff') => c.forme(matiere, geometrie, 0, 0, 0, { teinte, uvMonde: false }));
  const g = doubler(fondre(c).corps);
  // Les plaques et les livrées ont leur dessin ailleurs : ici, tout est uni.
  g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.uv.count * 2).map((_, i) => (i % 2 ? 0.998 : 0.002)), 2));
  return centrer(g);
}

/** Tous les morceaux d'un modèle : { portiere, capot, toit, parechocs }. Côté droit, avant de la voiture. */
export function morceaux(nom) {
  const modele = MODELES[nom];
  const k = new Carrosserie(modele);
  const { long: [av], serre, sol } = modele;
  const { hauteurs: [t0, t1] } = serre;
  const [xa, xb] = [modele.portes[0][0][0], modele.portes[2][0][0]];
  const portiere = morceau((poser) => {
    poser('peinture', new Maille().nappe((u, v, p, n) => {
      const x = mixer(xa, xb, u);
      const phi = k.plan.phiDeX(x);
      const y = mixer((modele.jupe ?? sol) + 0.02, k.haut(x), v);
      k.normale(phi, y, n);
      k.point(phi, y, p);
    }, suite(7), suite(7), { miroir: false }).geometrie());
    // L'encadrement et sa vitre
    const [pa, pb] = [k.bas.phiDeX(Math.min(xa, serre.avant - 0.1) - 0.05), k.bas.phiDeX(xb + 0.02)];
    poser('peinture', k.traitVitre([[pa, 0], [mixer(pa, pb, 0.05), t1 + 0.04], [pb, t1 + 0.04], [pb, 0]], 0.055, { miroir: false }));
    poser('noir', new Maille().nappe((u, v, p, n) => {
      k.normaleVitrage(mixer(pa, pb, u), mixer(t0, t1, v), n);
      k.vitrage(mixer(pa, pb, u), mixer(t0, t1, v), p);
      p.addScaledVector(n, -0.012);
    }, suite(4), suite(2), { miroir: false }).geometrie(), '#1b2328');
    const [px, py] = modele.poignees[0];
    poser('chrome', fixer(biseau(0.2, 0.03, 0.03, 0.008), k.repere(k.plan.phiDeX(px), py, 0.014)), '#d7dbdf');
  });
  const capot = morceau((poser) => {
    const [x0, x1] = [serre.avant - 0.02, av - 0.12];
    poser('peinture', new Maille().nappe((u, v, p, n) => {
      const x = mixer(x0, x1, v);
      const z = (u - 0.5) * 2 * (k.plan.largeur(x) - 0.07);
      const d = 0.012;
      p.set(x, k.pont(x, z), z);
      n.set((k.pont(x - d, z) - k.pont(x + d, z)) / (2 * d), 1, (k.pont(x, z - d) - k.pont(x, z + d)) / (2 * d)).normalize();
    }, suite(10), suite(7), { miroir: false }).geometrie());
  });
  const toit = morceau((poser) => poser('peinture', k.toiture(1)));
  const parechocs = morceau((poser) => {
    const [bas, haut] = [sol + 0.02, sol + 0.32];
    poser('peinture', k.bande(0, k.plan.phiDeX(av - 0.4), [bas, bas], [haut, haut], { centre: true, coins: 0, ecart: 0.02, nu: 9, nv: 3 }));
    poser('plastique', k.bande(0, k.plan.phiDeX(av - 0.36), [bas - 0.02, bas - 0.02], [bas + 0.07, bas + 0.07], { centre: true, coins: 0, ecart: 0.03, nu: 8, nv: 2 }), '#191b1e');
  });
  return { portiere, capot, toit, parechocs };
}
