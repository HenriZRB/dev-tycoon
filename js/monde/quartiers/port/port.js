import { HANGARS } from '../../plan.js';
import { salle } from '../outils.js';
import { CARGO, QUAI } from '../plan.js';
import * as bateaux from './bateaux.js';
import * as conteneurs from './conteneurs.js';
import * as chambreFroide from './froid.js';
import { preparerImprimesPort } from './imprimes.js';
import { construireNavires } from './navires.js';
import { construireQuai } from './quai.js';
import * as remise from './remise.js';
import * as silo from './silo.js';
import * as terminal from './terminal.js';
import * as tonneau from './tonneau.js';
import * as verriere from './verriere.js';
import { ViePort } from './vie.js';

/** Le port : son quai, ses huit hangars, et tout ce qui y bouge. */

/** Chaque hangar sait bâtir sa façade (dehors) et son intérieur (dedans). */
const PLANS = { remise, chambreFroide, tonneau, bateaux, conteneurs, verriere, silo, terminal };

/** Le décor se dessine en trois morceaux, du sud au nord : on ne paie que ceux qu'on a sous les yeux. */
const ALLEE = -20;

function batir(c) {
  preparerImprimesPort(c.matieres);
  const lampes = [];
  // Ce qui fait de l'ombre dehors : les hangars, les conteneurs, le bateau
  const masses = [{ x0: QUAI.x0, x1: QUAI.x1, y0: 0, y1: 2.4, z0: QUAI.z0, z1: QUAI.z0 + 0.3 }, { x0: CARGO.x - 34, x1: CARGO.x + 26, y0: -3, y1: CARGO.pont, z0: CARGO.z - 5.9, z1: CARGO.z + 5.9 }];
  for (const [id, { dehors }] of Object.entries(PLANS)) {
    const h = HANGARS[id];
    dehors(salle(c, h.z1 < ALLEE ? 'portNord' : 'portHangars', h, 2.7), h, lampes);
    masses.push({ x0: h.x0, x1: h.x1, y0: 0, y1: h.h, z0: h.z0, z1: h.z1 });
  }
  construireQuai(c, { lampes, masses });
  c.dans('portQuai', 2.9);
  construireNavires(c);
  const lumiere = { dehors: true, lampes, blocs: masses, niveau: 0.95, jour: 1.15, veille: 0, surface: 14000 };
  return { portQuai: lumiere, portHangars: lumiere, portNord: lumiere };
}

function amenager(c, id) {
  const h = HANGARS[id];
  const r = salle(c, id, h, 0.95);
  const lumiere = PLANS[id].dedans(r, h);
  return { lumiere, meubles: r.meubler() };
}

export const port = { batir, amenager, vivre: (outils) => new ViePort(outils) };
