import { N, pose } from './squelette.js';

/** Ce que fait le corps d'un robot. bras : [devant (négatif), écart, rotation, coude, poignet] ; pied : [écart, hauteur, avance, bascule]. */

export const POSES = {
  debout: pose({ bras: [0.04, 0.09, 0, -0.18, 0], buste: [0.02, 0, 0] }),
  /** Les bras devant, sous ce qu'il porte. */
  porter: pose({ bras: [-0.72, 0.16, 0, -0.82, 0], buste: [-0.08, 0, 0], tete: [0.06, 0, 0] }),
  /** Accroupi, les mains au sol. */
  ramasser: pose({ y: 0.42, z: -0.09, bassin: [0.42, 0, 0], buste: [0.5, 0, 0], tete: [-0.42, 0, 0], bras: [-1.52, 0.1, 0, -0.12, 0], piedG: [0.03, 0, 0.05, 0], piedD: [-0.03, 0, -0.03, 0] }),
  /** Les deux mains dans un PC ou une tour. */
  monter: pose({ buste: [0.12, 0, 0], tete: [0.16, 0, 0], bras: [-1.02, 0.02, 0, -0.62, 0] }),
  /** Les bras en l'air, à brancher derrière. */
  brancher: pose({ y: 0.655, buste: [0.22, 0, 0], tete: [-0.06, 0, 0], bras: [-1.5, 0.02, 0, -0.2, 0] }),
  /** Un doigt sur le bouton. */
  appuyer: pose({ buste: [0.06, 0.24, 0], tete: [0.04, -0.12, 0], brasD: [-1.32, -0.02, 0, -0.16, 0], brasG: [0.1, 0.12, 0, -0.3, 0] }),
  /** Les mains sur un clavier. */
  taper: pose({ buste: [0.1, 0, 0], tete: [0.12, 0, 0], bras: [-0.62, 0.04, 0, -1.0, 0] }),
  /** Les deux bras tendus, il tient la machine pendant que les autres la remplissent. */
  tenir: pose({ buste: [0.07, 0, 0], tete: [-0.04, 0, 0], brasG: [-1.34, 0.26, 0, -0.24, 0], brasD: [-1.34, -0.26, 0, -0.24, 0], piedG: [0.03, 0, 0.07, 0], piedD: [-0.03, 0, -0.07, 0] }),
  /** Commande passée : le poing serré, ramené vers lui. */
  victoire: pose({ buste: [-0.07, -0.16, 0], tete: [-0.1, 0.12, 0.08], brasD: [-0.42, -0.12, 0, -2.05, 0], brasG: [0.12, 0.16, 0, -0.45, 0] }),
  /** Un chiffon à la main. */
  nettoyer: pose({ buste: [0.06, 0.12, 0], tete: [0.04, 0, 0], brasD: [-1.2, -0.05, 0, -0.5, 0], brasG: [0.2, 0.3, 0, -1.1, 0] }),
  /** Les poings sur les hanches. */
  hanches: pose({ buste: [-0.04, 0, 0], brasG: [0.28, 0.62, 0, -1.25, 0], brasD: [0.28, -0.62, 0, -1.25, 0] }),
  /** Maintenance : penché sur la machine qu'il inspecte, les mains sur les cuisses. */
  inspecter: pose({ y: 0.655, z: -0.03, bassin: [0.12, 0, 0], buste: [0.2, 0, 0], tete: [-0.12, 0, 0], brasG: [-0.34, 0.12, 0, -0.42, 0], brasD: [-0.34, -0.12, 0, -0.42, 0] }),
  /** La clé dans la main droite, l'autre appuyée sur la machine. */
  visser: pose({ y: 0.65, buste: [0.14, 0.2, 0], tete: [0.1, -0.24, 0.06], brasD: [-1.2, -0.02, 0, -0.42, 0], brasG: [-1.36, 0.2, 0, -0.1, 0] }),
  /** Le plumeau en l'air, un poing sur la hanche. */
  depoussierer: pose({ buste: [-0.02, 0.1, 0], tete: [-0.1, 0, 0.08], brasD: [-1.62, -0.12, 0, -0.42, 0], brasG: [0.28, 0.62, 0, -1.25, 0] }),
  /** C'est bon : le bras plié, le pouce levé. */
  valider: pose({ buste: [-0.05, -0.12, 0], tete: [0, 0.12, 0.14], brasD: [-0.86, -0.2, 0, -1.42, 0], brasG: [0.28, 0.62, 0, -1.25, 0] }),
  /** Éteint : debout, plié en deux, les bras qui pendent. */
  eteint: pose({ y: 0.655, z: -0.05, bassin: [0.14, 0, 0], buste: [0.46, 0, 0], tete: [0.52, 0, 0.05], bras: [-0.66, 0.02, 0, -0.02, 0] }),
  saluer: pose({ tete: [0, 0, 0.12], brasD: [-2.5, -0.5, 0, -0.5, 0], brasG: [0.06, 0.1, 0, -0.2, 0] }),
  /** Assis par terre, sonné : on passe par là pour se relever. */
  assis: pose({ y: 0.12, z: -0.06, bassin: [-0.12, 0, 0], buste: [0.22, 0, 0], tete: [0.1, 0, 0.1], bras: [0.42, 0.3, 0, -0.1, 0], piedG: [0.06, 0.02, 0.46, -1.35], piedD: [-0.06, 0.02, 0.44, -1.35] }),
  /** Accroupi avant de se redresser. */
  accroupi: pose({ y: 0.36, z: -0.1, bassin: [0.42, 0, 0], buste: [0.42, 0, 0], tete: [-0.3, 0, 0], bras: [-0.5, 0.18, 0, -0.5, 0], piedG: [0.03, 0, 0.02, 0], piedD: [-0.03, 0, 0.02, 0] }),
  /** Rangé dans sa caisse : assis, les genoux remontés, le menton sur la poitrine. */
  caisse: pose({ y: 0.13, z: -0.125, bassin: [-0.18, 0, 0], buste: [0.44, 0, 0], tete: [0.2, 0, 0.06], bras: [-0.5, 0.0, 0, -0.75, 0], piedG: [0, 0.015, 0.075, -0.1], piedD: [0, 0.015, 0.075, -0.1] }),
  /** Plié, au moment d'en sortir. */
  plie: pose({ y: 0.2, z: -0.05, bassin: [0.1, 0, 0], buste: [0.5, 0, 0], tete: [0.5, 0, 0], bras: [-1.0, 0.0, 0, -1.3, 0], piedG: [0, 0, 0.09, 0], piedD: [0, 0, 0.09, 0] }),
};

const entre = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/** Longueur d'un cycle de deux pas. */
export const foulee = (v) => 0.62 + 0.22 * v;

/** Ajoute la marche à une pose, à la phase f (0 à 1) et à la vitesse v. charge : les bras sont pris. */
export function marcher(p, f, v, charge = false) {
  const k = entre(v, 0.05, 0.7);
  const vite = entre(v, 1.6, 3);
  const appui = 0.6 - 0.14 * vite;
  const demi = (foulee(v) * appui) / 2;
  const tau = Math.PI * 2;
  p[N.y] += (-0.012 - 0.02 * vite + (0.012 + 0.02 * vite) * Math.sin(f * tau * 2 + 0.6)) * k;
  p[N.bassinX] += 0.05 * vite * k;
  p[N.bassinY] += 0.12 * Math.sin(f * tau) * k;
  p[N.bassinZ] += 0.045 * Math.sin(f * tau + 0.4) * k;
  p[N.busteX] += 0.09 * vite * k;
  p[N.busteY] -= 0.24 * Math.sin(f * tau) * k;
  p[N.teteY] += 0.12 * Math.sin(f * tau) * k;
  p[N.teteX] += 0.035 * Math.sin(f * tau * 2) * k - 0.1 * vite * k;
  p[N.teteZ] += 0.05 * Math.sin(f * tau + 0.9) * k;
  for (const [c, decalage, s] of [['G', 0, 1], ['D', 0.5, -1]]) {
    const phase = (f + decalage) % 1;
    const j = N[`pied${c}X`];
    if (phase < appui) {
      const t = phase / appui;
      p[j + 2] += demi * (1 - 2 * t) * k;
      p[j + 3] += (-0.32 * (1 - entre(t, 0, 0.18)) + 0.75 * entre(t, 0.66, 1) ** 1.6) * k;
      p[j + 1] += 0.055 * entre(t, 0.66, 1) ** 1.6 * k;
    } else {
      const t = (phase - appui) / (1 - appui);
      const doux = t * t * (3 - 2 * t);
      p[j + 2] += demi * (2 * doux - 1) * k;
      p[j + 1] += (0.055 * (1 - t) ** 2 + Math.sin(Math.PI * t) * (0.07 + 0.05 * vite)) * k;
      p[j + 3] += (0.75 * (1 - t) ** 1.5 - 0.32 * t ** 2) * k;
    }
    if (charge) continue;
    const b = N[`bras${c}X`];
    p[b] += Math.sin(f * tau) * s * (0.42 + 0.3 * vite) * k;
    p[b + 3] -= (0.25 + 0.55 * vite) * k;
  }
}
