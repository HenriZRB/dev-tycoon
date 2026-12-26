/**
 * Les grands coups, calculés d'avance, échantillon par échantillon : un kick de grosse caisse sur de la tôle, une claque main ouverte.
 * Ils doivent claquer aussi sur le petit haut-parleur d'un téléphone : le grave ne suffit pas, tout se joue entre 300 et 4000 Hz.
 */

const TAU = Math.PI * 2;

/** Du bruit blanc passé dans un filtre : centre en hertz, q pour la finesse. */
function filtrer(n, sr, frequence, q, alea) {
  const w = (TAU * Math.min(frequence, sr * 0.45)) / sr;
  const a = Math.sin(w) / (2 * q);
  const [b0, a1, a2] = [a / (1 + a), (-2 * Math.cos(w)) / (1 + a), (1 - a) / (1 + a)];
  const s = new Float32Array(n);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  // Le filtre met un moment à chanter : on le lance un peu avant.
  for (let i = -400; i < n; i += 1) {
    const x = alea() * 2 - 1;
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    if (i >= 0) s[i] = y * Math.sqrt(q) * 2.4;
  }
  return s;
}

/** Ajoute une salve de bruit : debut et chute en secondes. La montée dure trois dixièmes de milliseconde : c'est elle qui claque. */
function salve(sortie, sr, { debut = 0, chute, frequence, q = 0.8, force }, alea) {
  const n = Math.min(sortie.length, Math.round((debut + chute * 7) * sr)) - Math.round(debut * sr);
  const i0 = Math.round(debut * sr);
  const bruit = filtrer(Math.max(1, n), sr, frequence, q, alea);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    sortie[i0 + i] += bruit[i] * force * Math.min(1, t / 0.0003) * Math.exp(-t / chute);
  }
}

/** Ajoute une note qui s'éteint, et qui peut plonger de « de » vers « a » en « plonge » secondes. */
function note(sortie, sr, { debut = 0, de, a = de, plonge = 0.05, chute, force, montee = 0.0006 }) {
  const i0 = Math.round(debut * sr);
  const n = Math.min(sortie.length - i0, Math.round(chute * 7 * sr));
  let phase = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    phase += (TAU * (a + (de - a) * Math.exp(-t / plonge))) / sr;
    sortie[i0 + i] += Math.sin(phase) * force * Math.min(1, t / montee) * Math.exp(-t / chute);
  }
}

/** La pièce répond : quelques murs tout de suite, puis une traîne. Renvoie deux canaux un peu différents. */
function piece(sec, sr, force, traine, alea) {
  const murs = [[0.0113, 0.62], [0.0171, -0.5], [0.0237, 0.44], [0.0311, -0.36], [0.0437, 0.28]];
  return [0, 1].map((cote) => {
    const s = Float32Array.from(sec);
    const envoi = new Float32Array(sec.length);
    // Un mur absorbe l'aigu.
    let doux = 0;
    for (let i = 0; i < sec.length; i += 1) {
      doux += (sec[i] - doux) * 0.42;
      envoi[i] = doux;
    }
    for (const [t, k] of murs) {
      const d = Math.round(t * (1 + cote * 0.13) * sr);
      for (let i = d; i < s.length; i += 1) s[i] += envoi[i - d] * k * force;
    }
    // La traîne : quatre échos qui tournent en rond, puis deux qui les brouillent.
    const flou = new Float32Array(sec.length);
    for (const t of [0.0297, 0.0371, 0.0411, 0.0437]) {
      const d = Math.round(t * (1 + cote * 0.021) * sr);
      const retour = 10 ** ((-3 * t) / traine);
      const boucle = new Float32Array(sec.length);
      for (let i = 0; i < sec.length; i += 1) {
        boucle[i] = envoi[i] + (i >= d ? boucle[i - d] * retour : 0);
        flou[i] += boucle[i] * 0.25;
      }
    }
    for (const t of [0.005, 0.0017]) {
      const d = Math.round(t * sr);
      const avant = Float32Array.from(flou);
      for (let i = d; i < flou.length; i += 1) flou[i] = -0.7 * avant[i] + avant[i - d] + 0.7 * flou[i - d];
    }
    const [d, tremble] = [Math.round(0.012 * sr), 0.9 + alea() * 0.2];
    for (let i = d; i < s.length; i += 1) s[i] += flou[i - d] * force * 0.8 * tremble;
    return s;
  });
}

/** Sature en douceur : le grave gagne des harmoniques, on l'entend même sur un téléphone. */
const chauffer = (s, k) => { for (let i = 0; i < s.length; i += 1) s[i] = Math.tanh(s[i] * k) / Math.tanh(k); };

/** Serre le son : fort partout, sans jamais dépasser. */
function serrer(canaux, sr, pousse, sommet = 0.96) {
  let max = 0;
  for (const s of canaux) for (let i = 0; i < s.length; i += 1) { s[i] = Math.tanh(s[i] * pousse); max = Math.max(max, Math.abs(s[i])); }
  const fin = Math.round(0.03 * sr);
  for (const s of canaux) for (let i = 0; i < s.length; i += 1) s[i] *= (sommet / max) * Math.min(1, (s.length - i) / fin);
  return canaux;
}

/** BAM : le pied touche, le ventre du robot fait tambour, la tôle sonne derrière. Renvoie [gauche, droite]. */
export function bam(sr, alea = Math.random) {
  const s = new Float32Array(Math.round(0.8 * sr));
  const k = 0.94 + alea() * 0.12;
  // Le coup de grosse caisse : court, il plonge d'un trait
  note(s, sr, { de: 300 * k, a: 78 * k, plonge: 0.02, chute: 0.05, force: 0.95 });
  note(s, sr, { de: 640 * k, a: 210 * k, plonge: 0.016, chute: 0.034, force: 0.6 });
  chauffer(s, 1.9);
  for (let i = 0; i < s.length; i += 1) s[i] *= 0.47;
  // Le contact : sec, large
  salve(s, sr, { chute: 0.003, frequence: 4600, q: 0.55, force: 1.05 }, alea);
  salve(s, sr, { chute: 0.013, frequence: 1900 * k, q: 0.8, force: 1.35 }, alea);
  // Le tambour : ce qu'on reçoit dans le ventre, puis le pied qui s'enfonce
  salve(s, sr, { debut: 0.001, chute: 0.03, frequence: 780 * k, q: 1.0, force: 1.75 }, alea);
  salve(s, sr, { debut: 0.013, chute: 0.032, frequence: 470 * k, q: 1.0, force: 0.95 }, alea);
  // La tôle : une poubelle qu'on renverse
  [[413, 0.1, 0.2], [667, 0.12, 0.26], [1042, 0.1, 0.22], [1688, 0.07, 0.15], [2490, 0.05, 0.1]].forEach(([f, chute, force]) => note(s, sr, { debut: 0.003, de: f * k * 1.04, a: f * k, chute, force }));
  return serrer(piece(s, sr, 0.3, 0.36, alea), sr, 1.55);
}

/** PAF : la paume, puis les doigts juste derrière, et la pièce qui répond. Renvoie [gauche, droite]. */
export function paf(sr, alea = Math.random) {
  const s = new Float32Array(Math.round(0.7 * sr));
  const k = 0.93 + alea() * 0.16;
  // La peau claque d'un coup : tout l'aigu part en quelques millièmes de seconde.
  salve(s, sr, { chute: 0.0018, frequence: 6400, q: 0.5, force: 1.3 }, alea);
  salve(s, sr, { chute: 0.0072, frequence: 2700 * k, q: 0.7, force: 1.7 }, alea);
  // L'air pris sous la paume : la note creuse qui fait qu'on reconnaît une claque
  salve(s, sr, { chute: 0.013, frequence: 1180 * k, q: 1.7, force: 1.3 }, alea);
  // Les doigts arrivent après la paume
  salve(s, sr, { debut: 0.0055, chute: 0.006, frequence: 3400 * k, q: 0.8, force: 1.1 }, alea);
  salve(s, sr, { debut: 0.0104, chute: 0.008, frequence: 2100 * k, q: 0.9, force: 0.6 }, alea);
  note(s, sr, { de: 480 * k, a: 230 * k, plonge: 0.01, chute: 0.018, force: 0.32 });
  // La tête du robot résonne à peine, comme une casserole
  [[884, 0.09, 0.035], [1507, 0.075, 0.03], [2318, 0.05, 0.02]].forEach(([f, chute, force]) => note(s, sr, { debut: 0.006, de: f * k, chute, force }));
  return serrer(piece(s, sr, 0.36, 0.45, alea), sr, 1.45);
}

/** Des grains de bruit jetés au hasard : ça craque, ça crépite. de, a : en secondes ; nombre de grains ; frequences possibles. */
function grains(s, sr, { de, a, nombre, frequences, chute = 0.004, force }, alea) {
  for (let i = 0; i < nombre; i += 1) {
    const u = alea();
    salve(s, sr, { debut: de + (a - de) * u * u, chute: chute * (0.6 + alea()), frequence: frequences[Math.floor(alea() * frequences.length)] * (0.8 + alea() * 0.4), q: 1.4, force: force * (1 - u * 0.75) * (0.5 + alea() * 0.5) }, alea);
  }
}

/** Un bruit dont le filtre glisse de « f0 » à « f1 », avec un ventre au milieu : de l'air qu'on déchire. */
function souffler(s, sr, { debut = 0, duree, f0, f1, q = 1.1, force, ventre = 0.35 }, alea) {
  const i0 = Math.round(debut * sr);
  const n = Math.min(s.length - i0, Math.round(duree * sr));
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    const w = (TAU * f0 * (f1 / f0) ** u) / sr;
    const a = Math.sin(w) / (2 * q);
    const x = alea() * 2 - 1;
    const y = (a * (x - x2) + 2 * Math.cos(w) * y1 - (1 - a) * y2) / (1 + a);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    s[i0 + i] += y * force * 2.2 * (u < ventre ? (u / ventre) ** 1.6 : ((1 - u) / (1 - ventre)) ** 1.4);
  }
}

/** BOUM : une claque, un ventre énorme, la rue qui répond, puis des miettes de tôle. Renvoie [gauche, droite]. */
export function boum(sr, alea = Math.random) {
  const s = new Float32Array(Math.round(1.9 * sr));
  const k = 0.94 + alea() * 0.12;
  // Le ventre plonge très bas ; saturé, il garde des harmoniques que même un téléphone sait rendre.
  note(s, sr, { de: 210 * k, a: 46 * k, plonge: 0.07, chute: 0.24, force: 1.1 });
  note(s, sr, { de: 460 * k, a: 118 * k, plonge: 0.05, chute: 0.12, force: 0.75 });
  chauffer(s, 3.2);
  for (let i = 0; i < s.length; i += 1) s[i] *= 0.6;
  salve(s, sr, { chute: 0.004, frequence: 4200, q: 0.5, force: 1.5 }, alea);
  salve(s, sr, { chute: 0.03, frequence: 1500 * k, q: 0.6, force: 1.7 }, alea);
  salve(s, sr, { debut: 0.004, chute: 0.095, frequence: 620 * k, q: 0.6, force: 2.1 }, alea);
  salve(s, sr, { debut: 0.02, chute: 0.21, frequence: 300 * k, q: 0.7, force: 1.5 }, alea);
  grains(s, sr, { de: 0.03, a: 0.75, nombre: 44, frequences: [700, 1300, 2200], chute: 0.012, force: 0.75 }, alea);
  // Des tôles retombent dans l'écho.
  for (let i = 0; i < 9; i += 1) note(s, sr, { debut: 0.22 + alea() * 0.75, de: (620 + alea() * 1900) * k, chute: 0.05 + alea() * 0.07, force: 0.1 });
  const canaux = piece(s, sr, 0.42, 1.1, alea);
  // La façade d'en face renvoie tout, une fois de chaque côté.
  canaux.forEach((c, cote) => {
    const d = Math.round((cote ? 0.137 : 0.103) * sr);
    for (let i = c.length - 1; i >= d; i -= 1) c[i] += c[i - d] * 0.3;
  });
  return serrer(canaux, sr, 1.9);
}

/** La pelote part : l'air se déchire et le courant saute. Renvoie [gauche, droite]. */
export function zapper(sr, alea = Math.random) {
  const s = new Float32Array(Math.round(0.62 * sr));
  const k = 0.95 + alea() * 0.1;
  salve(s, sr, { chute: 0.006, frequence: 3600, q: 0.6, force: 1.5 }, alea);
  note(s, sr, { de: 1750 * k, a: 240 * k, plonge: 0.055, chute: 0.075, force: 0.6 });
  note(s, sr, { de: 940 * k, a: 130 * k, plonge: 0.06, chute: 0.1, force: 0.6 });
  chauffer(s, 2.4);
  souffler(s, sr, { duree: 0.5, f0: 2600, f1: 620, force: 0.8, ventre: 0.12 }, alea);
  grains(s, sr, { de: 0, a: 0.4, nombre: 26, frequences: [2600, 4200, 5600], chute: 0.003, force: 1 }, alea);
  return serrer(piece(s, sr, 0.25, 0.5, alea), sr, 1.6);
}

/** Le fil fait ses tours autour d'une voiture : neuf coups de fouet, de plus en plus aigus. Renvoie [gauche, droite]. */
export function ficeler(sr, alea = Math.random) {
  const s = new Float32Array(Math.round(0.6 * sr));
  for (let i = 0; i < 9; i += 1) {
    const t = i * 0.046;
    souffler(s, sr, { debut: t, duree: 0.085, f0: 700 + i * 170, f1: 2100 + i * 260, q: 1.6, force: 0.55 + i * 0.04, ventre: 0.6 }, alea);
    note(s, sr, { debut: t, de: 180 + i * 46, a: 210 + i * 54, plonge: 0.03, chute: 0.03, force: 0.3 });
  }
  grains(s, sr, { de: 0.05, a: 0.5, nombre: 30, frequences: [3200, 4800], chute: 0.0025, force: 0.8 }, alea);
  return serrer(piece(s, sr, 0.22, 0.35, alea), sr, 1.5);
}

/** Une voiture se défait : des tôles, des ressorts, un enjoliveur qui tourne. Renvoie [gauche, droite]. */
export function defaire(sr, alea = Math.random) {
  const s = new Float32Array(Math.round(1.3 * sr));
  salve(s, sr, { chute: 0.02, frequence: 1100, q: 0.6, force: 1.5 }, alea);
  salve(s, sr, { chute: 0.055, frequence: 420, q: 0.7, force: 1.2 }, alea);
  for (let i = 0; i < 8; i += 1) {
    const [t, k] = [i ? 0.05 + alea() * 0.6 : 0, 0.7 + alea() * 0.9];
    salve(s, sr, { debut: t, chute: 0.012, frequence: 2300 * k, q: 0.7, force: 0.8 }, alea);
    [[331, 0.1, 0.24], [587, 0.13, 0.2], [913, 0.11, 0.17], [1511, 0.07, 0.1], [2377, 0.05, 0.06]].forEach(([f, chute, force]) => note(s, sr, { debut: t, de: f * k * 1.03, a: f * k, chute, force: force * (i ? 0.75 : 1) }));
  }
  return serrer(piece(s, sr, 0.3, 0.6, alea), sr, 1.5);
}

/** Résonances de la bouche pour chaque voyelle, en hertz. */
const VOYELLES = { a: [760, 1250, 2550], i: [290, 2300, 3000], ou: [330, 820, 2300], e: [430, 2000, 2750], o: [470, 900, 2500] };
/** Ce que crie un robot : [voyelles, hauteurs au début, au sommet et à la fin, durée]. */
export const CRIS = [
  [['a', 'a', 'i', 'i'], [300, 500, 235], 0.36], [['ou', 'ou', 'i', 'i'], [310, 470, 210], 0.38],
  [['o', 'o', 'ou'], [430, 455, 140], 0.44], [['e', 'e', 'a'], [360, 560, 300], 0.28],
];

/** Une voix de machine : une corde vocale en dents de scie, trois résonances qui glissent, et une hauteur en marches d'escalier. Un canal. */
export function cri(sr, [voyelles, [de, haut, fin], duree], alea = Math.random) {
  const n = Math.round(duree * sr);
  const s = new Float32Array(n);
  const h = 0.92 + alea() * 0.2;
  const etats = [0, 1, 2].map(() => [0, 0, 0, 0]);
  let phase = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const u = t / duree;
    // La hauteur saute toutes les quarante millisecondes : une machine ne glisse pas.
    const v = Math.min(1, (Math.floor(t / 0.04) * 0.04 + 0.02) / duree);
    const f0 = h * (v < 0.3 ? de + (haut - de) * (v / 0.3) : haut + (fin - haut) * ((v - 0.3) / 0.7));
    phase = (phase + f0 / sr) % 1;
    const souffle = (alea() * 2 - 1) * 0.12;
    const source = (2 * phase - 1) * (0.72 + 0.28 * Math.sign(Math.sin(TAU * 58 * t))) + souffle;
    const place = u * (voyelles.length - 1);
    const k = Math.min(voyelles.length - 2, Math.floor(place));
    const m = place - k;
    let y = 0;
    for (let j = 0; j < 3; j += 1) {
      const f = VOYELLES[voyelles[k]][j] * (1 - m) + VOYELLES[voyelles[k + 1]][j] * m;
      const w = (TAU * f) / sr;
      const a = Math.sin(w) / (2 * [5, 9, 9][j]);
      const e = etats[j];
      const r = ((a * (source - e[1])) + 2 * Math.cos(w) * e[2] - (1 - a) * e[3]) / (1 + a);
      [e[1], e[0], e[3], e[2]] = [e[0], source, e[2], r];
      y += r * [1, 0.85, 0.4][j];
    }
    s[i] = Math.tanh(y * 1.6) * 0.62 * Math.min(1, t / 0.012) * Math.min(1, (duree - t) / 0.07);
  }
  return s;
}
