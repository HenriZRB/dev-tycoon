import { Pantin as Corps, patron } from '../pantin.js';
import { PIVOTS, rang } from './corps.js';

/** Le robot en pantin (voir ../pantin.js). */

const PATRON = patron({
  rang, pivots: PIVOTS,
  points: {
    tete: ['tete', [0, 1.305, 0], 0.15, 0.8], cou: ['buste', [0, 1.1, 0], 0.09, 0.55],
    epauleG: ['buste', [0.205, 1.03, 0], 0.085, 0.55], epauleD: ['buste', [-0.205, 1.03, 0], 0.085, 0.55],
    coudeG: ['avantG', null, 0.045, 1.1], coudeD: ['avantD', null, 0.045, 1.1],
    mainG: ['mainG', [0.236, 0.545, 0], 0.045, 1.2], mainD: ['mainD', [-0.236, 0.545, 0], 0.045, 1.2],
    hancheG: ['bassin', [0.09, 0.63, 0], 0.085, 0.5], hancheD: ['bassin', [-0.09, 0.63, 0], 0.085, 0.5],
    genouG: ['jambeG', null, 0.052, 1], genouD: ['jambeD', null, 0.052, 1],
    piedG: ['piedG', null, 0.075, 0.9], piedD: ['piedD', null, 0.075, 0.9],
    ventre: ['buste', [0, 0.87, 0.075], 0.1, 0.6],
  },
  raides: ['bassin', 'buste', 'clef'], hauts: ['tete', 'antenne'],
  membres: ['G', 'D'].flatMap((c) => [
    [`bras${c}`, `epaule${c}`, `coude${c}`, []], [`avant${c}`, `coude${c}`, `main${c}`, [`main${c}`]],
    [`cuisse${c}`, `hanche${c}`, `genou${c}`, []], [`jambe${c}`, `genou${c}`, `pied${c}`, [`pied${c}`]],
  ]),
});

export class Pantin extends Corps {
  constructor() {
    super(PATRON);
  }
}
