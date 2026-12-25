import { CylinderGeometry, TorusGeometry } from '../../../lib/three.js';
import { surface } from '../../surfaces.js';
import { cheminU, cheminV, extincteur, marquages, rayonnage, sortie } from '../outils.js';
import { devanture, facade } from './facades.js';

/** La vieille remise : brique, trois dents de scie vitrées sur le toit, planchers, et une barque pendue au plafond. */

const VERT = '#3f6f5c';
/** Trois dents : leur hauteur, et un pan de toit. */
const [n, DENT] = [3, 2.1];
const dent = (l) => ({ pente: Math.atan2(DENT, l / n), long: Math.hypot(l / n, DENT) });

export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const pas = l / n;
  const { pente, long } = dent(l);
  const brique = { teinte: '#d9a68e' };
  const fenetres = [-4.15, 4.15].map((u) => [u, 1.05, 1.7, 2.55, true]);
  const toit = Array.from({ length: n }, (_, i) => [[-l / 2 + i * pas, H + DENT], [-l / 2 + (i + 1) * pas, H]]).flat();
  r.forme('briques', facade(toit, h.porte, fenetres, 0.24, 8), 0, 0, 0.12, brique);
  r.forme('briques', facade(toit, null, [], 0.24), 0, 0, p - 0.12, brique);
  for (const s of [-1, 1]) {
    r.boite('briques', s * (l / 2 - 0.12), 0, p / 2, 0.24, H + (s < 0 ? DENT : 0), p, brique);
    r.boite('beton', s * (l / 2 - 0.12), 0, p / 2, 0.34, 0.35, p + 0.1, { teinte: '#b7b0a4', solide: false });
  }
  r.mur(0, 0, p - 0.12, l, H, 0.24);
  for (const s of [-1, 1]) r.mur((s * (h.porte.l + l)) / 4, 0, 0.12, (l - h.porte.l) / 2, H, 0.24);
  // Chaînages de pierre, corniche, arcs des fenêtres et leurs petits carreaux
  for (const s of [-1, 1]) for (let y = 0.35; y < H; y += 0.62) r.boite('beton', s * (l / 2 - 0.16), y, 0.1, 0.4, 0.3, 0.3, { teinte: '#d8cfbf', solide: false });
  for (const [u, bas, large, haut] of fenetres) {
    r.boite('beton', u, bas - 0.12, 0, large + 0.3, 0.12, 0.36, { teinte: '#d8cfbf', solide: false });
    r.forme('briques', new TorusGeometry(large / 2 + 0.11, 0.1, 4, 14, Math.PI), u, haut, 0.02, { teinte: '#b8745a' });
    r.boite('fenetres', u, bas, 0.13, large, haut - bas + large / 2 - 0.12, 0.03, { teinte: '#ffca80', solide: false });
    for (const d of [-0.42, 0, 0.42]) r.boite('peint', u + d, bas, 0.09, 0.045, haut - bas + (d ? 0.68 : 0.84), 0.05, { teinte: VERT, solide: false });
    for (let y = bas; y < haut + 0.3; y += 0.5) r.boite('peint', u, y, 0.09, large, 0.045, 0.05, { teinte: VERT, solide: false });
  }
  // Les trois pans de toit, et la verrière de chaque dent, tournée vers l'ouest
  for (let i = 0; i < n; i += 1) {
    const u = -l / 2 + i * pas;
    r.boite('bardage', u + pas / 2 + 0.03, H + DENT / 2 - 0.02, p / 2, long + 0.1, 0.09, p + 0.3, { teinte: '#5b646b', rz: -pente, solide: false });
    r.boite('vitre', u + 0.06, H + 0.32, p / 2, 0.03, DENT - 0.42, p - 0.5, { solide: false });
    r.boite('peint', u + 0.05, H - 0.02, p / 2, 0.16, 0.34, p, { teinte: VERT, solide: false });
    r.boite('peint', u + 0.05, H + DENT - 0.12, p / 2, 0.2, 0.16, p + 0.2, { teinte: VERT, solide: false });
    for (let v = 0.3; v < p; v += 1.1) r.boite('peint', u + 0.06, H + 0.3, v, 0.07, DENT - 0.4, 0.06, { teinte: VERT, solide: false });
  }
  r.cylindre('briques', 4.6, H, p - 1.4, 0.36, 2.9, { ...brique, solide: false, segments: 12 });
  devanture(r, h, lampes, { cadre: VERT, appliques: [[-2.9, 3.35], [2.9, 3.35]], nom: { cle: 'remise', l: 3.0, y: 4.02, u: -4.3, teinte: '#f3e9d2' }, numero: [1, 5.2, 3.9, 0.7, '#f3e9d2'] });
}

/** Dedans : brique blanchie en bas, plancher de chêne. */
export function dedans(r, h) {
  const { l, p, h: H } = h;
  const pas = l / n;
  const { pente, long } = dent(l);
  r.boite('parquet', 0, -0.2, p / 2, l - 0.4, 0.2, p - 0.3, { teinte: '#c9a37c' });
  const chaux = { teinte: '#efe6d8', solide: false };
  for (const s of [-1, 1]) {
    r.boite('briques', s * (l / 2 - 0.26), 0, p / 2, 0.05, 1.5, p - 0.5, chaux);
    r.boite('briques', s * (l / 2 - 0.26), 1.5, p / 2, 0.04, H - 1.5, p - 0.5, { teinte: '#d8a48c', solide: false });
  }
  r.boite('briques', 0, 0, p - 0.27, l - 0.5, 1.5, 0.05, chaux);
  r.boite('briques', 0, 1.5, p - 0.27, l - 0.5, H - 1.5, 0.04, { teinte: '#d8a48c', solide: false });
  r.largeur('briques', 0.27, 0.05, 0, 1.0, l - 0.5, [{ de: -h.porte.l / 2, a: h.porte.l / 2, bas: 0, haut: h.porte.h }], chaux);
  for (let i = 0; i < n; i += 1) {
    const u = -l / 2 + i * pas;
    r.boite('bois', u + pas / 2 - 0.05, H + DENT / 2 - 0.12, p / 2, long - 0.2, 0.05, p - 0.5, { teinte: '#d9b283', rz: -pente, solide: false });
    r.jour(u + 0.2, H + 1.1, p / 2, p - 1, DENT - 0.5, [0.8, -0.6, 0]);
    // Fermes de fonte sous chaque dent
    for (let v = 2.4; v < p; v += 2.8) {
      r.boite('metalSombre', u + pas / 2, H + DENT / 2 - 0.22, v, long - 0.2, 0.1, 0.07, { teinte: VERT, rz: -pente, solide: false });
      r.boite('metalSombre', u + pas / 2, H - 0.06, v, pas, 0.08, 0.07, { teinte: VERT, solide: false });
      r.boite('metalSombre', u + pas * 0.34, H, v, 0.05, DENT * 0.64, 0.05, { teinte: VERT, solide: false });
    }
  }
  // Quatre colonnes de fonte, chapiteau et base
  for (const u of [-l / 2 + pas, l / 2 - pas]) for (const v of [5.6, 11.2]) {
    r.c.tour('metalSombre', ...r.monde(u, 0, v), [[0.17, 0], [0.17, 0.08], [0.1, 0.16], [0.085, H - 0.5], [0.13, H - 0.36], [0.2, H - 0.1], [0.2, H]], { teinte: VERT, segments: 14 });
    r.mur(u, 0, v, 0.26, H, 0.26);
  }
  // Suspensions émaillées
  for (const u of [-3.3, 3.3]) for (const v of [3.8, 8.2, 12.6]) {
    r.cylindre('metalSombre', u, 3.62, v, 0.008, H - 3.6, { teinte: '#1d2024', solide: false, segments: 5 });
    r.forme('laque', new CylinderGeometry(0.05, 0.3, 0.2, 20, 1, true), u, 3.55, v, { teinte: '#2f5a4c' });
    r.boite('lumineux', u, 3.46, v, 0.2, 0.06, 0.2, { teinte: '#ffdca0', force: 5, solide: false });
    r.eclairer(u, 3.42, v, 0.5, 0.5, { teinte: '#ffd298', force: 5 });
  }
  marquages(r, h, '#f3e9d2');
  for (const s of [-1, 1]) cheminV(r, s * 5.72, 3.6, p - 0.5, 2.92, '#6f8f80');
  cheminU(r, -5.8, 5.8, p - 0.6, 2.92, '#6f8f80');
  barque(r, 0, 3.55, 8.2);
  // L'établi du charpentier, ses outils, des bouées au mur et un rayonnage
  r.boite('bois', -4.6, 0.8, p - 0.9, 2.2, 0.08, 0.75, { teinte: '#a9713f' });
  for (const a of [-0.95, 0.95]) r.boite('bois', -4.6 + a, 0, p - 0.9, 0.12, 0.8, 0.62, { teinte: '#8a5a33', solide: false });
  r.mur(-4.6, 0, p - 0.9, 2.2, 0.88, 0.75);
  r.boite('metalSombre', -5.3, 0.88, p - 1.05, 0.16, 0.16, 0.3, { teinte: '#4c6a86', solide: false });
  [['#c8281e', 0.06, 0.34], ['#d9a441', 0.09, 0.22], ['#3b3f45', 0.05, 0.4], ['#2f8f5b', 0.05, 0.3], ['#8d949b', 0.12, 0.16]].forEach(([teinte, bl, bh], i) => r.boite('metalSombre', -5.3 + i * 0.32, 2.1 - bh, p - 0.34, bl, bh, 0.03, { teinte, solide: false }));
  for (const [u, y, t] of [[-3.0, 2.2, '#e2512e'], [2.2, 3.3, '#f4f2ea'], [-1.5, 3.4, '#e9b52c']]) r.forme('laque', new TorusGeometry(0.28, 0.075, 8, 22), u, y, p - 0.38, { teinte: t });
  rayonnage(r, 4.9, p - 0.7, { l: 1.6, h: 2.1, graine: 23, teinte: '#a9713f' });
  // Filets et cordages dans le coin de l'entrée
  for (let i = 0; i < 4; i += 1) r.forme('tissu', new TorusGeometry(0.42 - i * 0.05, 0.075, 7, 20), -5.1, 0.075 + i * 0.12, 2.0, { rx: Math.PI / 2, teinte: ['#d2b98c', '#4f8f86', '#d2b98c', '#c8744e'][i] });
  r.mur(-5.1, 0, 2.0, 1, 0.55, 1);
  extincteur(r, l / 2 - 0.42, 3.0, 1);
  sortie(r, 0, h.porte.h + 0.62, 0.32);
  return r.lumiere({ niveau: 1.05, jour: 2.6, clarte: 0.55 });
}

/** Une petite barque de bois pendue la tête en bas, comme on les range l'hiver. */
function barque(r, u, y, v) {
  const long = 4.3;
  const coque = surface((s, t, q) => {
    const a = Math.PI * s;
    const k = t * 2 - 1;
    const plein = Math.max(0, 1 - Math.abs(k) ** 2.6) ** 0.62;
    return q.set(Math.cos(a) * 0.62 * plein, Math.sin(a) * 0.46 * (0.55 + 0.45 * plein) + 0.16 * k * k, k * long * 0.5);
  }, 12, 16, { ferme: false });
  r.forme('bois', coque, u, y, v, { teinte: '#b9683c' });
  for (const s of [-1, 1]) r.boite('peint', u + s * 0.6, y - 0.04, v, 0.06, 0.09, long * 0.52, { teinte: '#f3e9d2', solide: false });
  for (const d of [-0.9, 0, 0.9]) r.boite('bois', u, y - 0.02, v + d, 1.1, 0.04, 0.2, { teinte: '#d9b283', solide: false });
  for (const d of [-1.3, 1.3]) for (const s of [-1, 1]) r.tube('tissu', [u + s * 0.6, y, v + d], [u + s * 0.75, 5.0, v + d], 0.014, { teinte: '#d2b98c', segments: 5 });
}
