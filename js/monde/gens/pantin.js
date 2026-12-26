import { Pantin as Corps, patron } from '../pantin.js';
import { OS, PIVOTS } from './corps.js';

/** Un habitant en pantin (voir ../pantin.js) : il tombe, il roule, il ne se fait jamais mal. */

const PATRON = patron({
  rang: Object.fromEntries(OS.map((nom, i) => [nom, i])), pivots: PIVOTS,
  points: {
    tete: ['tete', [0, 1.57, 0], 0.115, 0.85], cou: ['buste', [0, 1.4, 0], 0.07, 0.55],
    epauleG: ['buste', [0.18, 1.31, 0], 0.075, 0.55], epauleD: ['buste', [-0.18, 1.31, 0], 0.075, 0.55],
    coudeG: ['avantG', null, 0.042, 1.1], coudeD: ['avantD', null, 0.042, 1.1],
    mainG: ['avantG', [0.236, 0.78, 0.02], 0.045, 1.2], mainD: ['avantD', [-0.236, 0.78, 0.02], 0.045, 1.2],
    hancheG: ['racine', [0.085, 0.9, 0], 0.1, 0.5], hancheD: ['racine', [-0.085, 0.9, 0], 0.1, 0.5],
    genouG: ['jambeG', null, 0.06, 1], genouD: ['jambeD', null, 0.06, 1],
    piedG: ['jambeG', [0.086, 0.07, 0.02], 0.065, 0.95], piedD: ['jambeD', [-0.086, 0.07, 0.02], 0.065, 0.95],
    ventre: ['buste', [0, 1.08, 0.06], 0.11, 0.6],
  },
  raides: ['racine', 'buste'], hauts: ['tete', 'yeux'],
  membres: ['G', 'D'].flatMap((c) => [
    [`bras${c}`, `epaule${c}`, `coude${c}`, []], [`avant${c}`, `coude${c}`, `main${c}`, []],
    [`cuisse${c}`, `hanche${c}`, `genou${c}`, []], [`jambe${c}`, `genou${c}`, `pied${c}`, []],
  ]),
});

export class PantinHabitant extends Corps {
  constructor(taille) {
    super(PATRON, taille);
  }
}
