// Les lieux où installer des machines, et leurs quartiers : node --test tests/lieux.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { puissance, tourPleine, watts } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';
import { CORPS, devant, ecart, LARGE, obstacles, pauses, seuil, Sols } from '../js/logique/trajets.js';
import { HANGARS, LIVRAISONS, OBJETS, QUARTIERS, quartierDe, quartierDuLieu, TOUR } from '../js/monde/plan.js';
import { activite, auLieu } from '../js/textes-robots.js';

const LIEUX = Object.keys(CONFIG.lieux);
const TOURS = LIEUX.filter((id) => id !== 'appart');
/** Les lieux bâtis au premier voyage (voir js/monde/quartiers/). */
const LOIN = TOURS.filter((id) => quartierDuLieu(id) !== 'centre');

test('chaque lieu a son plan, dans l’ordre des prix, avec une place par emplacement', () => {
  assert.deepEqual(Object.keys(HANGARS), TOURS);
  let avant = -1;
  for (const id of LIEUX) {
    const { prix, emplacements, electricite, nom, court, le, au, texte } = CONFIG.lieux[id];
    assert.ok(prix > avant, `${id} : plus cher que le précédent`);
    avant = prix;
    for (const mot of [nom, court, le, au, texte]) assert.ok(mot && !/[—–·]/.test(mot), id);
    assert.match(au, /^(au|à la|à l’|aux|sur la|dans la) ?/, id);
    assert.equal(auLieu(id), au);
    assert.ok(emplacements.every((p, i) => i === 0 ? p === 0 : p >= emplacements[i - 1]), `${id} : des emplacements de plus en plus chers`);
    assert.ok(electricite.every((e, i) => i === 0 ? e.prix === 0 : e.watts > electricite[i - 1].watts && e.prix > electricite[i - 1].prix), `${id} : du courant de plus en plus fort`);
    assert.ok(QUARTIERS[quartierDuLieu(id)], id);
    if (id !== 'appart') assert.equal(HANGARS[id].places.length, emplacements.length, id);
  }
});

test('le dernier palier de courant fait tourner un lieu plein de belles tours', () => {
  const belle = watts(tourPleine(CONFIG.packsTour[2]));
  for (const id of TOURS) assert.ok(CONFIG.lieux[id].electricite.at(-1).watts >= belle * CONFIG.lieux[id].emplacements.length * 0.6, id);
});

test('un lieu sans façade a un sas pour rentrer, et l’on s’y pose derrière sa porte', () => {
  for (const id of LOIN.filter((l) => !HANGARS[l].facade)) {
    const { sortie, arrivee } = HANGARS[id];
    assert.ok(sortie.texte && arrivee[1] > sortie.v + 1, id);
    assert.ok(new Sols().tient(id, HANGARS[id].point(...arrivee), CORPS), `${id} : la place où l’on arrive`);
  }
});

test('chaque lieu est dans son quartier, et deux lieux ne se touchent pas', () => {
  const boites = TOURS.map((id) => ({ id, ...HANGARS[id] }));
  for (const h of boites) {
    for (const [x, z] of [[h.x0, h.z0], [h.x1, h.z1]]) assert.equal(quartierDe({ x, z }), quartierDuLieu(h.id), h.id);
    for (const o of boites) if (o !== h) assert.ok(h.x0 >= o.x1 || h.x1 <= o.x0 || h.z0 >= o.z1 || h.z1 <= o.z0, `${h.id} et ${o.id}`);
  }
});

test('on circule partout : chaque tour, chaque coin de pause, la borne et le carré du livreur sont à portée de robot', () => {
  const sols = new Sols();
  const touche = (a, b) => a[0] < b[1] - 0.01 && a[1] > b[0] + 0.01 && a[2] < b[3] - 0.01 && a[3] > b[2] + 0.01;
  for (const id of TOURS) {
    const h = HANGARS[id];
    const boites = obstacles(id);
    h.places.forEach(([u, v], i) => {
      assert.ok(Math.abs(u) + TOUR.l / 2 < h.l / 2 - 0.2 && v > 3.4 && v < h.p - 1, `${id} : tour ${i} hors des murs`);
      assert.ok(!boites.some((b, j) => j > i && touche(boites[i], b)), `${id} : tour ${i} dans autre chose`);
      const point = devant(id, i, 1.02);
      assert.ok(sols.tient(id, point, CORPS) && ecart(sols.libre(id, point, LARGE), point) < 0.75, `${id} : pas de place devant la tour ${i}`);
      assert.ok(sols.chemin(id, seuil(id), point, [], LARGE), `${id} : la tour ${i} est hors d’atteinte`);
    });
    pauses(id).forEach((p, i) => assert.ok(sols.tient(id, p, CORPS), `${id} : coin ${i}`));
    const { x, z, piles } = LIVRAISONS[id];
    for (const [dx, dz] of piles) assert.ok(sols.tient(id, { x: x + dx, z: z + dz }, 0.4), `${id} : le livreur ne peut rien poser`);
    const { ordi } = OBJETS[id];
    assert.ok(sols.tient(id, { x: ordi.x + Math.sin(ordi.cap) * 0.78, z: ordi.z + Math.cos(ordi.cap) * 0.78 }, CORPS), `${id} : devant la borne`);
  }
});

/** La tour la plus forte du catalogue. */
const FORTE = CONFIG.packsTour.reduce((a, b) => (puissance(tourPleine(b)) > puissance(tourPleine(a)) ? b : a));

/** Une partie où tout ce qui est plus près est déjà acheté, plein et au sommet, et où les colis se posent à leur place. */
function riche(jusqua, robots) {
  const e = nouvelEtat();
  Object.assign(e, { argent: 1e13, defis: Object.keys(CONFIG.defis) });
  e.stats.contrats = 1;
  const p = new Partie({ etat: e, alea: () => 0.5 });
  for (const id of LIEUX.slice(0, LIEUX.indexOf(jusqua))) {
    p.acheterLieu(id);
    e.lieux[id].electricite = CONFIG.lieux[id].electricite.length - 1;
    e.lieux[id].emplacements.forEach((x) => {
      x.ouvert = true;
      if (id !== 'appart') x.machine = Object.assign(tourPleine(FORTE), { courant: true, reseau: true, marche: true });
      else x.machine = { genre: 'pc', pieces: { ...CONFIG.packs.at(-1).pieces, carteGraphique: undefined }, gpu: [CONFIG.packs.at(-1).pieces.carteGraphique], courant: true, reseau: true, marche: true };
    });
  }
  Object.keys(CONFIG.robots.noms).slice(0, robots).forEach((id) => e.robots.push({ id, lieu: 'grandHangar', actif: true, role: 'agrandir', poste: null, main: null, chantier: null, bilan: { montes: 0, contrats: 0 } }));
  p.sur('livraison', ({ lieu, articles }) => {
    const { x, y, z, piles } = LIVRAISONS[lieu];
    const [dx, dz] = piles[e.numero % piles.length];
    p.poserColis(articles, { x: x + dx, y, z: z + dz, cap: 0 });
  });
  return p;
}

test('l’équipe qui agrandit l’affaire sait acheter un lieu au loin, y aller, et y monter une tour', () => {
  const p = riche('remise', 2);
  const vers = [];
  p.sur('robot-voyage', (v) => vers.push(v.vers));
  p.etat.argent = CONFIG.lieux.remise.prix * 6;
  for (let t = 0; t < 900 && !p.machines('remise').some((m) => m.marche); t += 0.5) p.avancer(0.5);
  assert.ok(p.etat.lieux.remise.achete, 'ils ont acheté la remise');
  assert.ok(p.machines('remise').some((m) => m.marche), 'et une tour y tourne');
  assert.ok(vers.includes('remise'));
  for (const r of p.etat.robots) assert.ok(activite(p, r.id));
});

test('une partie sauvegardée au loin revient au même endroit, avec tout ce qu’on y a', () => {
  for (const id of LOIN) {
    const p = riche(id, 0);
    p.acheterLieu(id);
    p.etat.lieux[id].emplacements[0].machine = tourPleine(CONFIG.packsTour[1]);
    const h = HANGARS[id];
    p.etat.joueur = { x: h.cx, y: 0, z: (h.z0 + h.z1) / 2, cap: 1, tangage: 0 };
    const e = restaurerEtat(JSON.parse(JSON.stringify(p.etat)));
    assert.equal(quartierDe(e.joueur), quartierDuLieu(id));
    assert.ok(e.lieux[id].achete && e.lieux[id].emplacements[0].machine.genre === 'tour');
  }
});

test('une partie d’avant le port s’ouvre, avec ses lieux et rien de plus', () => {
  const p = riche('remise', 0);
  const vieille = JSON.parse(JSON.stringify(p.etat));
  for (const id of LOIN) delete vieille.lieux[id];
  const e = restaurerEtat(vieille);
  assert.deepEqual(LIEUX.filter((id) => e.lieux[id].achete), LIEUX.slice(0, 4));
  assert.equal(e.lieux.remise.emplacements.length, CONFIG.lieux.remise.emplacements.length);
});

test('chaque décor lointain se bâtit, sans trou ni nombre faux, et reste léger', async () => {
  // Ce qu'il faut de navigateur pour peindre des étiquettes que personne ne lira.
  const x = new Proxy({}, { get: (_, k) => ({ measureText: () => ({ width: 10 }), createImageData: (l, h) => ({ data: new Uint8ClampedArray(4 * l * h) }), getImageData: (a, b, l, h) => ({ data: new Uint8ClampedArray(4 * l * h) }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) })[k] ?? (() => {}), set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => x, width: 1, height: 1, style: {} }) };
  const matieres = new Proxy({}, { get: (t, k) => (t[k] ??= { name: k, userData: {} }) });
  const [{ Constructeur, avecAnglesVifs }, { DECORS }, { preparerObjets }] = await Promise.all([import('../js/monde/constructeur.js'), import('../js/monde/quartiers/decors.js'), import('../js/monde/objets.js')]);
  preparerObjets(matieres);
  const batir = (faire) => {
    const c = new Constructeur(matieres);
    c.blocs = {};
    const fait = avecAnglesVifs(0.05, () => faire(c));
    for (const l of c.lots.values()) for (const liste of [l.positions, l.normales, l.uv, l.couleurs]) assert.ok(liste.every(Number.isFinite), `${l.zone}/${l.matiere}`);
    return { fait, triangles: [...c.lots.values()].reduce((s, l) => s + l.indices.length / 3, 0), matieres: c.lots.size };
  };
  for (const [quartier, decor] of Object.entries(DECORS)) assert.ok(batir((c) => decor.batir(c)).triangles < 160000, quartier);
  for (const id of LOIN) {
    const { fait, triangles, matieres: n } = batir((c) => DECORS[quartierDuLieu(id)].amenager(c, id));
    assert.ok(triangles < 45000 && n <= 17, `${id} : ${triangles} triangles, ${n} matières`);
    assert.ok(fait.lumiere.lampes.length && fait.meubles.ordi && fait.meubles.tableau, id);
  }
});
