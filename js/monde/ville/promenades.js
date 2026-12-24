import { RUE } from '../plan.js';
import { boucles, PASSAGES, PLACE, TRAVERSEES, tracer } from './carte.js';

/**
 * Par où marchent les passants. Chaque boucle de carte.js donne deux lignes fermées, une par sens. Elles contournent
 * toutes seules les arbres, les bancs et les terrasses, d'après les volumes du décor.
 */

/** Écart entre deux points d'une ligne. */
export const PAS = 0.25;
/** Écarts possibles de chaque côté du milieu du trottoir : de -DEMI à DEMI, tous les LARGE mètres. */
const [DEMI, LARGE] = [1.2, 0.12];
/** On marche plutôt à droite : deux personnes qui se croisent ne se gênent pas. */
const DROITE = 0.4;
/** À quelle distance du milieu de la rue on attend pour traverser. */
export const ATTENTE = RUE.chaussee + 0.5;

const [CASE, X0, X1, Z0, Z1] = [0.1, PLACE.x0 - 1, RUE.x1 + 1, PLACE.z0 - 1, PLACE.z1 + 1];
const [COLS, RANGS] = [Math.ceil((X1 - X0) / CASE), Math.ceil((Z1 - Z0) / CASE)];

/** Damier du quartier : 2 là où l'on se cognerait, 1 là où l'on préfère ne pas passer. */
function damier(collisions) {
  const cases = new Uint8Array(COLS * RANGS);
  const remplir = (x0, x1, z0, z1, valeur) => {
    const [i0, i1] = [Math.max(0, Math.floor((x0 - X0) / CASE)), Math.min(COLS - 1, Math.floor((x1 - X0) / CASE))];
    const [j0, j1] = [Math.max(0, Math.floor((z0 - Z0) / CASE)), Math.min(RANGS - 1, Math.floor((z1 - Z0) / CASE))];
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) cases[j * COLS + i] = Math.max(cases[j * COLS + i], valeur);
  };
  // La chaussée, sauf aux passages piétons
  const bord = RUE.chaussee + 0.42;
  [RUE.x0, ...PASSAGES.map((p) => p.x), X1].forEach((x, i, liste) => { if (i) remplir(liste[i - 1] + (i > 1 ? 1 : 0), x - 1, -bord, bord, 2); });
  for (const b of collisions.autour(X0, X1, Z0, Z1)) {
    if (collisions.mobiles.has(b) || b.y1 < 0.2 || b.y0 > 1.7) continue;
    const [large, haut] = [b.x1 - b.x0, b.y1 - b.y0];
    // Un guéridon prend aussi la place de ses deux chaises, un arbre celle de son carré de terre.
    const chaises = b.y0 > 0.6 && b.y0 < 0.8 && haut < 0.04 ? 0.46 : 0;
    const terre = large > 0.2 && large < 0.32 && haut > 2.2 && haut < 3.2 ? 0.5 : 0;
    remplir(b.x0 - 0.3 - chaises, b.x1 + 0.3 + chaises, b.z0 - 0.3, b.z1 + 0.3, 2);
    const marge = 0.46 + terre;
    remplir(b.x0 - marge - chaises, b.x1 + marge + chaises, b.z0 - marge, b.z1 + marge, 1);
  }
  return (x, z) => cases[Math.floor((z - Z0) / CASE) * COLS + Math.floor((x - X0) / CASE)] ?? 2;
}

/** Ce que coûte un pas de côté de 0 à 3 cases. */
const PAS_DE_COTE = [0, 0.5, 1.4, 2.6];

/**
 * Écart au milieu, rang après rang, pour ne rien heurter et marcher droit. La ligne se referme sur elle-même.
 * croise : écarts déjà pris par ceux qui viennent en face, pour ne pas leur rentrer dedans là où c'est étroit.
 */
function contourner(milieu, gene, croise = null) {
  const n = milieu.length;
  const m = Math.round((DEMI * 2) / LARGE) + 1;
  const cotes = milieu.map((_, i) => {
    const [a, b] = [milieu[(i + n - 1) % n], milieu[(i + 1) % n]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // La droite du sens de marche
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  const cout = (i, j) => {
    const e = -DEMI + j * LARGE;
    const g = gene(milieu[i][0] + cotes[i][0] * e, milieu[i][1] + cotes[i][1] * e);
    const serre = croise ? Math.max(0, 0.7 - Math.abs(e + croise[n - 1 - i])) * 5 : 0;
    return Math.abs(e - DROITE) * 0.6 + (g === 2 ? 60 : g * 1.6) + serre;
  };
  let depart = 0;
  for (let j = 1; j < m; j += 1) if (cout(0, j) < cout(0, depart)) depart = j;
  let total = new Float64Array(m).fill(Infinity);
  total[depart] = 0;
  const venu = [];
  for (let i = 1; i <= n; i += 1) {
    const ligne = new Float64Array(m);
    const d = new Uint8Array(m);
    for (let j = 0; j < m; j += 1) {
      let mieux = Infinity;
      for (let k = Math.max(0, j - 3); k <= Math.min(m - 1, j + 3); k += 1) {
        const v = total[k] + PAS_DE_COTE[k > j ? k - j : j - k];
        if (v < mieux) {
          mieux = v;
          d[j] = k;
        }
      }
      ligne[j] = mieux + cout(i % n, j);
    }
    total = ligne;
    venu.push(d);
  }
  const ecarts = new Array(n);
  for (let i = n, j = depart; i > 0; i -= 1) {
    j = venu[i - 1][j];
    ecarts[i - 1] = -DEMI + j * LARGE;
  }
  // On arrondit les virages.
  const doux = ecarts.map((_, i) => [-2, -1, 0, 1, 2].reduce((s, k) => s + (ecarts[(i + k + n) % n] * (3 - Math.abs(k))) / 9, 0));
  return { ecarts: doux, points: milieu.map(([x, z], i) => [x + cotes[i][0] * doux[i], z + cotes[i][1] * doux[i]]) };
}

/** Là où une ligne traverse la rue : { passage, sens, de, a }, en mètres depuis son début. sens : 1 vers le sud. */
function traversees({ x, z }) {
  const n = x.length;
  const liste = [];
  for (let i = 0; i < n; i += 1) {
    const [avant, ici] = [z[(i + n - 1) % n], z[i]];
    if (Math.abs(avant) < ATTENTE || Math.abs(ici) >= ATTENTE) continue;
    const passage = TRAVERSEES.findIndex(({ de, l }) => Math.abs(de[0] - x[i]) < l);
    let k = i;
    while (Math.abs(z[(k + 1) % n]) < ATTENTE) k += 1;
    if (passage >= 0) liste.push({ passage, sens: Math.sign(-ici), de: i * PAS, a: k * PAS });
  }
  return liste;
}

/**
 * Toutes les lignes : { boucle, sens, nombre, x, z, long, traversees }. x et z : un point tous les PAS mètres.
 * gene(x, z) : 2 si l'on s'y cogne, 1 si l'on préfère ne pas y passer, 0 si c'est libre.
 */
export function tracerPromenades(collisions) {
  const gene = damier(collisions);
  const lignes = boucles().flatMap(({ points, nombre }, boucle) => {
    const milieu = tracer(points, 0.5, true);
    milieu.pop();
    let croise = null;
    return [1, -1].map((sens) => {
      const { ecarts, points: chemin } = contourner(sens > 0 ? milieu : [...milieu].reverse(), gene, croise);
      croise = ecarts;
      const suivi = tracer(chemin, PAS, true);
      // Le dernier point rejoint le premier : on l'oublie.
      const n = suivi.length - 1;
      const ligne = { boucle, sens, nombre, x: Float32Array.from({ length: n }, (_, i) => suivi[i][0]), z: Float32Array.from({ length: n }, (_, i) => suivi[i][1]), long: n * PAS };
      return { ...ligne, traversees: traversees(ligne) };
    });
  });
  return { lignes, gene };
}

/** Point d'une ligne à s mètres de son début, décalé de « ecart » vers la droite. Donne aussi la direction. */
export function lire({ x, z, long }, s, ecart, sortie) {
  const n = x.length;
  const t = (((s % long) + long) % long) / PAS;
  const i = Math.min(n - 1, Math.floor(t));
  const j = (i + 1) % n;
  const [a, b] = [(i + n - 2) % n, (j + 2) % n];
  let [dx, dz] = [x[b] - x[a], z[b] - z[a]];
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  sortie.x = x[i] + (x[j] - x[i]) * (t - i) - dz * ecart;
  sortie.z = z[i] + (z[j] - z[i]) * (t - i) + dx * ecart;
  sortie.dx = dx;
  sortie.dz = dz;
  return sortie;
}
