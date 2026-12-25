import { Color } from '../../../lib/three.js';
import { HANGARS } from '../../plan.js';
import { salle } from '../outils.js';
import { DOME, dedans } from './dome.js';
import { preparerImprimesLune } from './imprimes.js';
import { CHEMIN } from './rover.js';
import { construireSol } from './sol.js';
import { SOLEIL, VieLune } from './vie.js';

/** La Lune : une base sous un dôme de verre, des cratères, et la Terre au-dessus. */

function batir(c) {
  preparerImprimesLune(c.matieres);
  const h = HANGARS.baseLunaire;
  c.dans('solLune', 3.4);
  let lampes;
  c.dansRepere({ x: h.cx, z: h.zf - DOME.v }, () => { lampes = construireSol(c, CHEMIN); });
  // Personne ne marche là-bas, et les ombres ne se voient que de près : rien à heurter, rien à projeter.
  c.collisions.length = 0;
  c.ombres.clear();
  return { solLune: { dehors: true, lampes, niveau: 0.05, jour: 1, veille: 1, surface: 9000 } };
}

function amenager(c, id) {
  const h = HANGARS[id];
  const r = salle(c, id, h, 1.1);
  return { lumiere: dedans(r, h), meubles: r.meubler() };
}

const noir = new Color(0, 0, 0);

export const lune = {
  batir, amenager,
  vivre: (outils) => new VieLune(outils),
  // Un grand soleil dans un ciel noir : la lumière ne vient que de lui, et du sol qui la renvoie.
  climat: { zenith: noir, horizon: noir, direct: new Color('#fff6ea'), haut: new Color('#10131a'), bas: new Color('#8f8a82'), force: 3.1, ambiance: 0.5, nuit: 1, soleil: SOLEIL, brume: [260, 415], dome: false },
};
