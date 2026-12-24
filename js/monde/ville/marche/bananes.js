import { Color } from '../../../lib/three.js';
import { courbe, entre, mixer, surface } from '../../surfaces.js';
import { bruit, Fournee, melange } from '../fournee.js';
import { brin, poser, TAU } from './formes.js';

/** Bananes : une seule, qu'on épluche en la mangeant, ou toute une main. Couchée sur son arc, le côté qu'on mord vers -x. */

const c2 = new Color();
/** Rayon de l'arc, et demi-angle : la banane fait 17 cm. */
const [ARC, DEMI_ANGLE] = [0.128, 0.68];
const [PEAU, CHAIR] = ['#ffd21a', '#fbeebb'];
const EPAISSEURS = [0.0056, 0.0098, 0.0146, 0.0168, 0.0174, 0.0168, 0.0142, 0.0092, 0.0054, 0.0047, 0.0058];

/** Milieu de la banane en s (0 au bout, 1 à la queue), et direction du dehors de l'arc. */
const milieu = (s) => {
  const a = mixer(-DEMI_ANGLE, DEMI_ANGLE, s);
  return { x: Math.sin(a) * ARC, y: ARC + 0.0174 - Math.cos(a) * ARC, dehors: [Math.sin(a), -Math.cos(a)] };
};

/** Tube courbe de s0 à s1. pans : arêtes de la peau. gonfle : épaisseur par rapport à la peau. */
const troncon = (s0, s1, cotes, rangs, { gonfle = 1, pans = 0.06, envers = false } = {}) => surface((u, v, q) => {
  const s = mixer(s0, s1, v);
  const { x, y, dehors: [dx, dy] } = milieu(s);
  const a = u * TAU;
  const r = courbe(EPAISSEURS, s) * gonfle * (1 + pans * Math.cos(a * 5));
  return q.set(x + dx * Math.cos(a) * r, y + dy * Math.cos(a) * r, Math.sin(a) * r);
}, cotes, rangs, { envers: !envers });

const peau = (graine) => (p, n, u, v, s) => {
  const c = melange(PEAU, '#f2b90c', 0.75 * bruit(p.x * 40 + graine, p.y * 60, p.z * 70));
  // Arêtes un peu plus brunes, bout et queue verts puis noirs, quelques taches
  c.lerp(c2.set('#c9981a'), 0.35 * entre(Math.cos(u * TAU * 5), 0.55, 1));
  c.lerp(c2.set('#8aa53a'), 0.55 * entre(s, 0.8, 0.95) + 0.4 * entre(s, 0.14, 0.05));
  c.lerp(c2.set('#4a3518'), 0.9 * entre(s, 0.045, 0.02) + 0.6 * entre(s, 0.975, 1));
  if (bruit(p.x * 230 + graine * 3, p.y * 210, p.z * 260) > 0.93) c.lerp(c2.set('#7a5320'), 0.6);
  return c;
};

/** mange : où en est la chair (0 : entière). ouvert : jusqu'où la peau est retroussée. */
function banane({ mange = 0, ouvert = 0 } = {}) {
  const f = new Fournee();
  const peindre = peau(1);
  f.ajouter(troncon(ouvert, 1, 40, 40), (p, n, u, v) => peindre(p, n, u, v, mixer(ouvert, 1, v)));
  // Bouchon du bout et de la queue
  for (const [s, sens] of [[1, 1], ...(ouvert ? [] : [[0, -1]])]) f.ajouter(troncon(s - sens * 0.012, s, 14, 2, { gonfle: 0.9, pans: 0 }), '#3d2b14');
  if (!ouvert) return f.finir();
  f.ajouter(troncon(ouvert, ouvert + 0.03, 24, 2, { gonfle: 0.93, envers: true }), '#efe0a4');
  // La chair, un peu plus mince que la peau, avec ses trois côtes et la marque des dents
  const chair = troncon(mange, ouvert + 0.03, 30, 22, { gonfle: 0.84, pans: 0.02 });
  const { x: x0, y: y0, dehors } = milieu(mange);
  f.ajouter(chair, (p, n, u, v) => melange(CHAIR, '#ecd48c', 0.5 * bruit(p.x * 80, p.y * 60, p.z * 90) + 0.25 * entre(Math.cos(u * TAU * 3), 0.7, 1) + 0.3 * (1 - entre(v, 0, 0.06))));
  const r = courbe(EPAISSEURS, mange) * 0.84;
  f.ajouter(surface((u, v, q) => {
    const a = u * TAU;
    const d = r * (1 - v);
    // Une bouchée laisse un creux à deux bosses.
    const creux = 0.0068 * (1 - (d / r) ** 2) + 0.0014 * Math.sin(a * 2 + 0.7) * (d / r);
    return q.set(x0 + dehors[0] * Math.cos(a) * d - dehors[1] * creux, y0 + dehors[1] * Math.cos(a) * d + dehors[0] * creux, Math.sin(a) * d);
  }, 30, 9, { envers: true }), (p, n, u, v) => melange('#f3e0a2', '#cfa95a', 0.55 * entre(v, 0.6, 0.95) * (0.6 + 0.4 * Math.cos(u * TAU * 3))));
  // Quatre lanières de peau : elles partent du bord, se retournent, puis pendent le long de la banane.
  const base = milieu(ouvert);
  const [ex, ey] = base.dehors;
  const rayon = courbe(EPAISSEURS, ouvert);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + 0.6;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const long = 0.07 + ouvert * 0.045 + 0.007 * Math.sin(i * 2.3);
    const [boucle, tour] = [0.0135 + 0.002 * Math.sin(i * 1.9), 2.86 + 0.14 * Math.sin(i * 2.6)];
    const laniere = (dedans) => surface((u, v, q) => {
      const l = v * long;
      const angle = Math.min(tour, l / boucle);
      const suite = Math.max(0, l - boucle * tour);
      const avance = boucle * Math.sin(angle) + suite * Math.cos(tour);
      const x = (u - 0.5) * 2;
      const w = rayon * 0.8 * (1 - 0.22 * v - 0.7 * v ** 5) * x;
      // Un peu creusée en travers, comme quand elle entourait la chair
      const ecart = rayon + boucle * (1 - Math.cos(angle)) + suite * (Math.sin(tour) - suite * 3.2) - rayon * 0.3 * x * x * Math.cos(angle) - (dedans ? 0.0008 * Math.cos(angle) : 0);
      const [n, z] = [ca * ecart - sa * w, sa * ecart + ca * w];
      return q.set(base.x + ex * n + ey * (avance + (dedans ? 0.0008 * Math.sin(angle) : 0)), base.y + ey * n - ex * (avance + (dedans ? 0.0008 * Math.sin(angle) : 0)), z);
    }, 6, 22, { ferme: false, envers: dedans });
    f.ajouter(laniere(false), (p, n, u, v) => melange(PEAU, '#a9791c', 0.1 + 0.55 * entre(v, 0.86, 1) + 0.2 * bruit(p.x * 90, p.y * 90, p.z * 90)));
    f.ajouter(laniere(true), (p, n, u, v) => melange('#fbf1c8', '#e2cb87', 0.15 + 0.4 * v + 0.2 * Math.cos(u * 40)));
  }
  return f.finir();
}

export const bananeEntiere = () => banane();
export const bananeEntamee = (bouchees) => banane({ mange: [0, 0.2, 0.38, 0.56][bouchees], ouvert: [0, 0.42, 0.55, 0.68][bouchees] });

/** Une main de cinq ou six bananes, le dos en l'air, les bouts vers +z. */
export function main({ graine = 0, n = 5 } = {}) {
  const f = new Fournee();
  for (let i = 0; i < n; i += 1) {
    const t = i - (n - 1) / 2;
    const peindre = peau(graine + i * 1.3);
    const s0 = 0.02;
    // Le dos de la banane voit le ciel, le ventre reste dans l'ombre.
    f.ajouter(troncon(s0, 0.98, 5, 5, { pans: 0.05 }), (p, q, u, v) => peindre(p, q, u, v, mixer(s0, 0.98, v)).multiplyScalar(0.84 + 0.16 * Math.cos(u * TAU)), poser(t * 0.027, 0.053 - Math.abs(t) * 0.003, 0.01 * Math.cos(t), { ry: -Math.PI / 2 + t * 0.11, rz: Math.PI + 0.05 }));
  }
  f.ajouter(brin([[-0.03 * (n / 5), 0.012, -0.079], [0, 0.017, -0.083], [0.03 * (n / 5), 0.012, -0.079]], [0.007, 0.0095, 0.007], 5), '#7d7a2c');
  return f.finir();
}
