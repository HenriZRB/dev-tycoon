import { BufferAttribute } from '../lib/three.js';

/**
 * Le décor fixe pèse lourd : ses normales passent dans des nombres courts, et la copie gardée par la page
 * disparaît dès que la carte graphique a la sienne. Un téléphone ferme les pages trop gourmandes.
 */

/** Quatre octets par normale au lieu de douze. Le quatrième ne sert qu'à l'alignement. */
function normalesCourtes({ array, count }) {
  const court = new Int8Array(count * 4);
  for (let i = 0; i < count; i += 1) for (let k = 0; k < 3; k += 1) court[i * 4 + k] = Math.round(array[i * 3 + k] * 127);
  return new BufferAttribute(court, 4, true);
}

function liberer() {
  this.array = null;
}

/** À appeler une fois la lumière posée : ensuite, plus personne ne relit ces formes. */
export function alleger(maillages) {
  for (const { geometry: g } of maillages) {
    // Pour savoir si le maillage est à l'écran, il faut ses dimensions avant de tout oublier.
    g.computeBoundingSphere();
    if (g.attributes.normal) g.setAttribute('normal', normalesCourtes(g.attributes.normal));
    for (const a of [...Object.values(g.attributes), g.index]) a?.onUpload(liberer);
  }
}
