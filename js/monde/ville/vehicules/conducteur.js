import { Atelier } from '../../pieces/atelier.js';
import { boule, empiler, membre } from '../../surfaces.js';
import { fondre } from './fondre.js';

/** Quelqu'un au volant, vu à travers le pare-brise. Origine : son bassin. Il regarde +x. Le haut du corps prend la couleur donnée. */
export function conducteur() {
  const c = new Atelier({});
  const poser = (matiere, g, teinte = '#ffffff') => c.forme(matiere, g, 0, 0, 0, { teinte, uvMonde: false });
  const vetement = 'etoffe';
  poser(vetement, empiler([[0, 0.17, 0.11], [0.14, 0.17, 0.115], [0.34, 0.2, 0.12], [0.46, 0.19, 0.1], [0.53, 0.09, 0.07]], { cotes: 12, rangs: 7, n: 2.6 }).rotateY(Math.PI / 2).rotateZ(0.16));
  for (const s of [-1, 1]) {
    poser(vetement, membre([-0.06, 0.43, s * 0.19], [0.1, 0.24, s * 0.235], [0.05, 0.042], { cotes: 8, rangs: 2 }));
    poser(vetement, membre([0.1, 0.24, s * 0.235], [0.33, 0.34, s * 0.15], [0.042, 0.032], { cotes: 8, rangs: 2 }));
    poser('peau', boule(0.36, 0.355, s * 0.14, 0.036, 0.036, 0.036, { cotes: 8, rangs: 5 }), '#d9a07a');
  }
  poser('peau', membre([-0.07, 0.52, 0], [-0.06, 0.62, 0], [0.045, 0.045], { cotes: 8, rangs: 1 }), '#d9a07a');
  poser('peau', boule(-0.035, 0.715, 0, 0.1, 0.115, 0.088, { cotes: 14, rangs: 9 }), '#d9a07a');
  poser('tissu', boule(-0.055, 0.745, 0, 0.105, 0.105, 0.098, { cotes: 14, rangs: 8 }), '#3a2a20');
  return fondre(c).corps;
}
