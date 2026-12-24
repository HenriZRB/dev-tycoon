import { N, ossature, pose } from './squelette.js';

/** Les poses du chat. Angles en radians, longueurs en mètres ; pieds : [écart, hauteur, avance, bascule]. */

const TALONS = { arriereG: [0.012, 0.022, 0.062, -1.28], arriereD: [-0.012, 0.022, 0.062, -1.28] };

export const POSES = {
  debout: pose({ couX: 0.05, teteX: 0.02, queue: [-0.95, -1.2, -1.05, -0.6, -0.1] }),
  /** Assis bien droit, la queue autour des pattes. */
  assis: pose({ y: 0.08, z: 0.012, bassin: -0.72, ventre: -0.12, torse: 0.08, couX: 0.3, teteX: 0.46, ...TALONS, avantG: [0.004, 0, -0.052, 0], avantD: [-0.004, 0, -0.052, 0], queue: [-1.45, -0.55, -0.35, -0.36, -0.34], qCote: 2.2, qBout: 0.7 }),
  /** Couché, les pattes de devant rentrées. */
  pain: pose({ y: 0.08, bassin: -0.04, ventre: 0.02, torse: 0, couX: -0.16, teteX: 0.14, avantG: [-0.016, 0.03, -0.045, -1.5], avantD: [0.016, 0.03, -0.045, -1.5], arriereG: [0.018, 0.03, 0.058, -1.4], arriereD: [-0.018, 0.03, 0.058, -1.4], queue: [-1.7, -1.05, -0.42, -0.36, -0.34], qCote: 1.9, qBout: 0.9 }),
  /** Roulé en boule. */
  boule: pose({ y: 0.09, bassin: 0.02, ventre: 0.05, torse: 0.1, courbe: 2.05, couX: 0.46, couY: 0.62, couZ: 0.3, teteX: 0.22, teteY: 0.36, teteZ: 0.32, roulis: -0.16, avantG: [-0.02, 0.026, 0.02, -1.4], avantD: [0, 0.026, -0.02, -1.4], arriereG: [0.022, 0.03, 0.075, -1.4], arriereD: [-0.01, 0.03, 0.07, -1.4], queue: [-1.6, -0.8, -0.36, -0.3, -0.26], qCote: -2.1, qBout: -0.9, paupieres: 1, oreilles: 0.12 }),
  /** Il s'étire : l'arrière en l'air, les pattes loin devant. */
  etire: pose({ y: 0.2, z: -0.035, bassin: 0.34, ventre: 0.26, torse: 0.06, couX: -0.72, teteX: -0.12, avantG: [0.004, 0, 0.115, 0], avantD: [-0.004, 0, 0.105, 0], queue: [0.7, 0.95, 1.05, 0.9, 0.5], paupieres: 0.85, oreilles: 0.3 }),
  /** Ramassé avant un saut. */
  tapi: pose({ y: 0.132, z: -0.03, bassin: -0.1, ventre: 0.02, torse: 0.05, couX: -0.24, teteX: -0.05, queue: [-0.9, -0.95, -0.7, -0.4, -0.2] }),
  /** En l'air. */
  vol: pose({ y: 0.2, bassin: 0, ventre: -0.06, torse: -0.06, couX: -0.05, avantG: [0, 0.05, 0.1, -0.7], avantD: [0, 0.045, 0.085, -0.7], arriereG: [0, 0.03, -0.13, 0.9], arriereD: [0, 0.035, -0.115, 0.9], queue: [-0.5, -0.55, -0.45, -0.3, -0.1], pattesLibres: 1 }),
  /** Le nez dans la gamelle. */
  manger: pose({ y: 0.178, bassin: 0.17, ventre: 0.12, torse: 0.1, couX: 0.86, teteX: 0.1, queue: [-0.8, -1.05, -0.95, -0.55, -0.1] }),
  /** Il se frotte ou reçoit une caresse : tête haute, queue en l'air. */
  calin: pose({ y: 0.2, bassin: 0.05, ventre: -0.02, torse: -0.03, couX: -0.32, teteX: -0.22, queue: [0.85, 1.12, 1.18, 0.95, 0.45], paupieres: 0.85, oreilles: 0.1 }),
  /** Assis, il se lave une patte. */
  toilette: pose({ y: 0.078, z: 0.03, bassin: -0.8, ventre: -0.08, torse: 0.2, couX: 0.75, couY: 0.25, teteX: 0.75, ...TALONS, avantG: [-0.03, 0.125, -0.03, -1.5], avantD: [0, 0, -0.082, 0], queue: [-1.45, -0.55, -0.35, -0.36, -0.34], qCote: 2.2, qBout: 0.7, paupieres: 0.7 }),
  /** Assis et penché vers un point, une patte levée. */
  jouer: pose({ y: 0.09, z: 0.02, bassin: -0.6, ventre: -0.1, torse: 0.1, couX: 0.45, teteX: 0.45, ...TALONS, avantG: [0, 0.07, 0.03, -0.5], avantD: [0, 0, -0.05, 0], queue: [-1.4, -0.6, -0.35, -0.36, -0.3], qCote: 0.9, qBout: 0.9 }),
};

const entre = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
/** Décalage de chaque patte dans le cycle : au pas, puis au trot (diagonales ensemble). */
const PAS = [0.25, 0.75, 0, 0.5];
const TROT = [0.5, 0, 0, 0.5];

/** Longueur d'un cycle, selon la vitesse. */
export const foulee = (v) => 0.3 + 0.17 * v;

/** Écrit dans p l'allure à la phase f (0 à 1 par cycle) et à la vitesse v. humeur : 1, queue en l'air. */
export function marcher(p, f, v, humeur = 0) {
  const k = entre(v, 0.02, 0.3);
  const trot = entre(v, 0.75, 1.2);
  const appui = 0.64 - 0.18 * trot;
  const demi = (foulee(v) * appui) / 2;
  const s2 = Math.sin(f * Math.PI * 4);
  p.set(POSES.debout);
  p[N.y] += -0.006 * k - 0.012 * trot + (0.004 + 0.007 * trot) * s2 * k;
  p[N.bassin] = 0.02 * Math.sin(f * Math.PI * 4 + 1) * k;
  p[N.roulis] = 0.035 * Math.sin(f * Math.PI * 2) * k;
  p[N.courbe] = 0.1 * Math.sin(f * Math.PI * 2 + 0.6) * k * (1 - trot * 0.5);
  p[N.couX] += -0.05 * trot + 0.03 * Math.sin(f * Math.PI * 4 + 0.7) * k;
  p[N.teteX] += 0.04 - 0.03 * Math.sin(f * Math.PI * 4 + 0.7) * k;
  for (let i = 0; i < 4; i += 1) {
    const phase = (f + PAS[i] + (TROT[i] - PAS[i]) * trot + 1) % 1;
    const j = N.avantGX + i * 4;
    const arriere = i > 1;
    if (phase < appui) {
      const t = phase / appui;
      p[j + 2] = demi * (1 - 2 * t) * k;
      // Le talon se lève juste avant de quitter le sol.
      p[j + 3] = (arriere ? 0.12 : 0.05) * k + (arriere ? 0.5 : 0.65) * entre(t, 0.72, 1) ** 2 * k;
    } else {
      const t = (phase - appui) / (1 - appui);
      const doux = t * t * (3 - 2 * t);
      p[j + 2] = demi * (2 * doux - 1) * k;
      p[j + 1] = Math.sin(Math.PI * t ** 0.85) * (0.026 + 0.022 * trot) * k;
      p[j + 3] = ((arriere ? 0.62 : 0.7) * (1 - t) ** 1.4 - 0.32 * Math.sin(Math.PI * t) * t + 0.12 * t * (arriere ? 1 : 0.4)) * k;
    }
  }
  // Content : la queue dressée, le bout en crosse.
  for (let q = N.q1; q < N.q1 + 5; q += 1) p[q] += (POSES.calin[q] - p[q]) * humeur;
  p[N.qCote] = 0.2 * Math.sin(f * Math.PI * 2 + 2) * k;
  p[N.qBout] = 0.4 * Math.sin(f * Math.PI * 2 + 0.8) * k;
}

/** Photo : « assis », ou « marche-0.3-0.6 » (phase, vitesse). */
export function poserEssai(os, nom) {
  const [quoi, phase, vitesse] = nom.split('-');
  const p = new Float32Array(POSES.debout);
  if (quoi === 'marche') marcher(p, +phase, +vitesse, vitesse > 0.9 ? 0 : 1);
  else p.set(POSES[quoi]);
  ossature(p, os);
}
