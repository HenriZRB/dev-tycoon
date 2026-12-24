import { construireBrocante } from './brocante.js';
import { construireCrepier } from './crepier.js';
import { construireFleuriste } from './fleuriste.js';
import { bloquer } from './outils.js';
import { ETALS } from './plan.js';
import { construirePrimeur } from './primeur.js';

const ETALAGES = { primeur: construirePrimeur, fleuriste: construireFleuriste, crepier: construireCrepier, brocante: construireBrocante };

/** Le marché de la place. Les étals eux-mêmes vont dans la zone « marche », la marchandise de chacun dans la sienne. */
export function construireMarche(c) {
  const { zone, maille } = c;
  for (const [id, construire] of Object.entries(ETALAGES)) {
    const { x, z, ry, clients } = ETALS[id];
    c.dansRepere({ x, z, ry }, () => construire(c));
    // On ne traverse pas les clients.
    for (const p of clients) bloquer(c, p.x, p.z, 0.42, 0.42);
  }
  c.dans(zone, maille);
}
