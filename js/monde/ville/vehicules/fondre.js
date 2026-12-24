import { BufferAttribute, BufferGeometry } from '../../../lib/three.js';

/**
 * Toutes les matières d'une voiture dans un seul maillage : chaque sommet dit s'il est peint,
 * brillant, métallique ou lumineux. Une voiture entière se dessine alors d'un coup.
 */

/** Feux, dans l'ordre lu par la carte graphique (voir voitures3d.js). */
export const FEUX = ['', 'phare', 'jour', 'arriere', 'frein', 'cligno', 'enseigne'];

/** rugosité, métal, peinture (0 ou 1), feu */
const MATIERES = {
  peinture: [0.2, 0.35, 1, ''],
  noir: [0.12, 0.1, 0, ''],
  sombre: [0.9, 0, 0, ''],
  plastique: [0.55, 0, 0, ''],
  caoutchouc: [0.86, 0, 0, ''],
  chrome: [0.12, 1, 0, ''],
  alu: [0.3, 0.9, 0, ''],
  metalBrut: [0.42, 0.9, 0, ''],
  tissu: [0.95, 0, 0, ''],
  etoffe: [0.95, 0, 1, ''],
  peau: [0.7, 0, 0, ''],
  imprime: [0.5, 0, 0, ''],
  livree: [0.2, 0.35, 1, ''],
  phare: [0.1, 0, 0, 'phare'],
  jour: [0.2, 0, 0, 'jour'],
  arriere: [0.16, 0, 0, 'arriere'],
  frein: [0.2, 0, 0, 'frein'],
  cligno: [0.2, 0, 0, 'cligno'],
  enseigne: [0.4, 0, 0, 'enseigne'],
};

/** Ajoute une géométrie déjà fondue à une autre. */
export function joindre(a, b) {
  const g = new BufferGeometry();
  for (const [nom, attribut] of Object.entries(a.attributes)) {
    const autre = b.attributes[nom];
    const suite = new attribut.array.constructor(attribut.array.length + autre.array.length);
    suite.set(attribut.array);
    suite.set(autre.array, attribut.array.length);
    g.setAttribute(nom, new BufferAttribute(suite, attribut.itemSize, attribut.normalized));
  }
  const n = a.attributes.position.count;
  const total = n + b.attributes.position.count;
  const indices = new (total > 65535 ? Uint32Array : Uint16Array)(a.index.count + b.index.count);
  indices.set(a.index.array);
  for (let i = 0; i < b.index.count; i += 1) indices[a.index.count + i] = b.index.array[i] + n;
  g.setIndex(new BufferAttribute(indices, 1));
  return g;
}

/** c : un atelier rempli. Renvoie { corps, glace } ; glace est null s'il n'y a pas de vitre. */
export function fondre(c) {
  const lots = [...c.lots.values()];
  const assembler = (choix) => {
    const n = choix.reduce((s, l) => s + l.sommets, 0);
    if (!n) return null;
    const position = new Float32Array(n * 3);
    const normal = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const color = new Float32Array(n * 3);
    const surface = new Uint8Array(n * 4);
    const indices = [];
    let base = 0;
    for (const l of choix) {
      position.set(l.positions, base * 3);
      normal.set(l.normales, base * 3);
      color.set(l.couleurs, base * 3);
      const [rugosite, metal, peinture, feu] = MATIERES[l.matiere] ?? MATIERES.noir;
      // Sans image, un point blanc de la planche.
      if (['imprime', 'livree', 'enseigne'].includes(l.matiere)) uv.set(l.uv, base * 2);
      else for (let i = 0; i < l.sommets; i += 1) uv.set([0.002, 0.998], (base + i) * 2);
      for (let i = 0; i < l.sommets; i += 1) surface.set([rugosite * 255, metal * 255, peinture * 255, FEUX.indexOf(feu) * 16], (base + i) * 4);
      for (const i of l.indices) indices.push(base + i);
      base += l.sommets;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(position, 3));
    g.setAttribute('normal', new BufferAttribute(normal, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setAttribute('color', new BufferAttribute(color, 3));
    g.setAttribute('aSurface', new BufferAttribute(surface, 4, true));
    g.setIndex(n > 65535 ? new BufferAttribute(new Uint32Array(indices), 1) : new BufferAttribute(new Uint16Array(indices), 1));
    return g;
  };
  return { corps: assembler(lots.filter((l) => l.matiere !== 'glace')), glace: assembler(lots.filter((l) => l.matiere === 'glace')) };
}
