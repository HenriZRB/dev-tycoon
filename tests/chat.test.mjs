// Les chats du refuge, sans affichage : node --test tests/chat.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { Partie } from '../js/logique/partie.js';
import { adoucir, Terrain } from '../js/logique/terrain.js';
import { Esprit } from '../js/monde/chat/esprit.js';
import { corpsChat } from '../js/monde/chat/corps.js';
import { marcher, POSES } from '../js/monde/chat/poses.js';
import { ossature } from '../js/monde/chat/squelette.js';

const alea = (graine) => () => {
  graine = (graine * 1664525 + 1013904223) >>> 0;
  return graine / 4294967296;
};
const { max, prix, calin } = CONFIG.chats;
const ids = Object.keys(CONFIG.chats.liste);

function maison(argent = 1000) {
  const partie = new Partie({ alea: alea(3) });
  partie.etat.argent = argent;
  partie.sur('livraison', ({ articles }) => partie.poserColis(articles, { x: 4, y: 3.2, z: -12, cap: 0 }));
  return partie;
}

const PIECE = { x0: -3.4, x1: 3.4, z0: -13.4, z1: -7.2, y: 3.2 };
/** Lit, établi, bureau, canapé : en gros ceux de l'appartement. */
const MEUBLES = [[-3.34, -2.22, -10.39, -8.31, 0.52], [-0.72, 2.72, -13.4, -12.6, 0.8], [-1.2, 0.5, -8.05, -7.3, 0.76], [2.5, 3.4, -9.95, -8.15, 0.5], [-3.4, -0.9, -13.4, -12.78, 0.9]]
  .map(([x0, x1, z0, z1, h]) => ({ x0, x1, z0, z1, y0: 3.2, y1: 3.2 + h }));

test('adopter un chat : on paie, il arrive en caisse, et il est chez lui dès qu’on l’ouvre', () => {
  const partie = maison(prix * 5);
  assert.ok(partie.adopter(ids[0]));
  assert.equal(partie.etat.argent, prix * 4);
  assert.equal(partie.chat(ids[0]), 'enRoute');
  assert.equal(partie.adopter(ids[0]), false, 'pas deux fois le même');
  partie.avancer(CONFIG.livraison.delai + 1);
  const [colis] = partie.etat.colis;
  assert.deepEqual(colis.articles, [{ chat: ids[0] }]);
  assert.equal(partie.chat(ids[0]), 'enRoute');
  assert.ok(partie.prendreColis(colis.id));
  assert.equal(partie.chat(ids[0]), 'enRoute');
  const vus = [];
  partie.sur('chat', (s) => vus.push(s));
  assert.equal(partie.accueillir({ x: 0, z: -10, cap: 1 }), ids[0]);
  assert.deepEqual(vus, [{ id: ids[0], place: { x: 0, z: -10, cap: 1 } }]);
  assert.equal(partie.etat.main, null);
  assert.equal(partie.chat(ids[0]), 'ici');
  assert.equal(partie.accueillir({ x: 0, z: -10, cap: 1 }), null, 'il n’y a plus rien à ouvrir');
});

test(`${max} chats au plus, ceux qui sont en route compris, et jamais sans l’argent`, () => {
  const partie = maison(prix * max + 10);
  for (const id of ids.slice(0, max)) assert.ok(partie.adopter(id));
  assert.equal(partie.peutAdopter(), false);
  partie.etat.argent = 1e6;
  assert.equal(partie.adopter(ids[max]), false);
  assert.equal(partie.adopter('dragon'), false);
  const pauvre = maison(prix - 1);
  assert.equal(pauvre.adopter(ids[0]), false);
  assert.equal(pauvre.etat.enRoute.length, 0);
});

test('un câlin fait gagner un peu plus, un moment, et ne s’empile pas', () => {
  const partie = maison();
  partie.etat.lieux.appart.emplacements[0].machine = { genre: 'pc', pieces: { ...Object.fromEntries(CONFIG.montage.filter((t) => t !== 'carteGraphique').map((t) => [t, 0])) }, gpu: [0], courant: true, reseau: true, marche: true };
  partie.etat.chats = [ids[1]];
  const avant = partie.revenu();
  assert.ok(avant > 0);
  assert.equal(partie.caresser(ids[0]), false, 'celui-là n’habite pas ici');
  assert.equal(partie.revenu(), avant);
  for (let i = 0; i < 5; i += 1) assert.ok(partie.caresser(ids[1]));
  assert.ok(Math.abs(partie.revenu() - avant * (1 + calin.gain)) < 1e-9);
  partie.avancer(calin.duree - 1);
  assert.ok(partie.revenu() > avant);
  partie.avancer(2);
  assert.equal(partie.etat.calin, 0);
  assert.ok(Math.abs(partie.revenu() - avant) < 1e-9);
});

test('la sauvegarde garde les chats, et une ancienne partie s’ouvre sans eux', () => {
  const e = nouvelEtat();
  e.chats = [ids[2], ids[4]];
  e.calin = 42;
  e.colis = [{ id: 1, articles: [{ chat: ids[0] }], x: 4, y: 3.2, z: -12, cap: 0 }];
  const relu = restaurerEtat(JSON.parse(JSON.stringify(e)));
  assert.deepEqual(relu.chats, e.chats);
  assert.equal(relu.calin, 42);
  assert.deepEqual(relu.colis[0].articles, [{ chat: ids[0] }]);
  const vieux = JSON.parse(JSON.stringify(nouvelEtat()));
  delete vieux.chats;
  delete vieux.calin;
  assert.deepEqual(restaurerEtat(vieux).chats, []);
  const drole = JSON.parse(JSON.stringify(e));
  drole.chats = ['dragon', ids[0], ids[0], 4, null, ids[1], ids[2]];
  drole.calin = -3;
  const net = restaurerEtat(drole);
  assert.deepEqual(net.chats, ids.slice(0, max));
  assert.equal(net.calin, 0);
});

test('les chemins contournent les meubles et restent dans la pièce', () => {
  const terrain = new Terrain(PIECE).poser(MEUBLES);
  const r = alea(11);
  let trouves = 0;
  for (let k = 0; k < 300; k += 1) {
    const [a, b] = [terrain.auHasard(r), terrain.auHasard(r)];
    const fil = terrain.chemin(a, b);
    if (!fil) continue;
    trouves += 1;
    const { points, long } = adoucir(fil);
    assert.ok(long < Math.hypot(a.x - b.x, a.z - b.z) * 3 + 2, 'pas de détour absurde');
    assert.ok(Math.hypot(points[0].x - a.x, points[0].z - a.z) < 1e-6 && Math.hypot(points.at(-1).x - b.x, points.at(-1).z - b.z) < 1e-6);
    for (const p of points) {
      assert.ok(p.x > PIECE.x0 && p.x < PIECE.x1 && p.z > PIECE.z0 && p.z < PIECE.z1);
      assert.ok(!MEUBLES.some((m) => p.x > m.x0 + 0.01 && p.x < m.x1 - 0.01 && p.z > m.z0 + 0.01 && p.z < m.z1 - 0.01), `(${p.x.toFixed(2)}, ${p.z.toFixed(2)}) est dans un meuble`);
    }
  }
  assert.ok(trouves > 280, `${trouves} chemins`);
});

test('une heure de vie de chat : il bouge, il dort, il grimpe, et ne traverse jamais un meuble', () => {
  for (const graine of [5, 77, 402]) {
    const r = alea(graine);
    const terrain = new Terrain(PIECE).poser(MEUBLES);
    const perchoirs = [
      { cle: 'lit-pieds', x: -2.6, y: 3.72, z: -9.95, cap: 0.6, envie: 1.6, lit: true }, { cle: 'bureau', x: 0.27, y: 3.96, z: -7.8, cap: -2.5, envie: 1, vue: true, etroit: true },
      { cle: 'canape', x: 2.74, y: 3.7, z: -9.3, cap: -1.7, envie: 1.4 }, { cle: 'pc', x: 1.4, y: 4.55, z: -13, cap: 1.57, envie: 2.4, etroit: true },
    ];
    const joueur = { x: 1.8, y: 3.2, z: -10.9, bouge: false, allonge: false, repas: false };
    let heure = 9;
    const monde = { sol: 3.2, joueur, frigo: { x: -1.26, z: -12.5 }, get heure() { return heure % 24; }, terrain: () => terrain, perchoirs: () => perchoirs, colis: () => [], gamelles: () => [{ x: 1.2, y: 3.2, z: -10.6, cap: 0.4 }] };
    const dits = [];
    const e = new Esprit({ monde, alea: r, dire: (nom) => dits.push(nom) });
    e.sinstaller();
    const [poses, places] = [new Set(), new Set()];
    let [distance, haut] = [0, 3.2];
    for (let t = 0; t < 3600; t += 1 / 30) {
      heure += 1 / 30 / CONFIG.temps.secondesParHeure;
      if (Math.floor(t) % 97 === 0) Object.assign(joueur, { ...terrain.auHasard(r), bouge: true });
      else joueur.bouge = false;
      joueur.allonge = t > 1800 && t < 2000;
      const [x, y, z, cap] = [e.x, e.y, e.z, e.cap];
      e.avancer(1 / 30);
      const pas = Math.hypot(e.x - x, e.z - z);
      assert.ok([e.x, e.y, e.z, e.cap, e.v, e.phase].every(Number.isFinite));
      assert.ok(pas < 0.2 && Math.abs(e.y - y) < 0.25, `pas de téléportation : ${pas.toFixed(2)} m, étape « ${e.plan[0]?.quoi} »`);
      assert.ok(Math.abs(Math.atan2(Math.sin(e.cap - cap), Math.cos(e.cap - cap))) < 0.4, 'il ne se retourne pas d’un coup');
      if (!e.bond && !e.sur) {
        assert.equal(e.y, 3.2);
        assert.ok(!MEUBLES.some((m) => e.x > m.x0 && e.x < m.x1 && e.z > m.z0 && e.z < m.z1), 'dans un meuble');
      }
      distance += pas;
      haut = Math.max(haut, e.y);
      poses.add(e.pose);
      if (e.sur) places.add(e.sur);
    }
    for (const p of ['marche', 'assis', 'vol', 'pain', 'boule', 'toilette', 'etire']) assert.ok(poses.has(p), `jamais « ${p} » (graine ${graine})`);
    assert.ok(places.size >= 3 && distance > 60 && haut > 4.5, `${places.size} perchoirs, ${distance.toFixed()} m`);
    assert.ok(dits.includes('atterrit') && dits.length < 900, `${dits.length} bruits`);
  }
});

test('quand son perchoir disparaît, il redescend ; quand on le caresse, il ne part pas', () => {
  const terrain = new Terrain(PIECE).poser(MEUBLES);
  let perchoirs = [{ cle: 'carton', x: 0.5, y: 3.55, z: -10, cap: 0, envie: 1 }];
  const joueur = { x: 0.5, y: 3.2, z: -11, bouge: false };
  const e = new Esprit({ monde: { sol: 3.2, joueur, heure: 12, frigo: { x: -1, z: -12 }, terrain: () => terrain, perchoirs: () => perchoirs, colis: () => [], gamelles: () => [] }, alea: alea(9) });
  e.placer(perchoirs[0]);
  e.caline = true;
  for (let i = 0; i < 300; i += 1) e.avancer(1 / 30);
  assert.equal(e.sur, 'carton');
  assert.ok(e.paupieres > 0.8);
  e.relacher();
  e.avancer(1 / 30);
  perchoirs = [];
  for (let i = 0; i < 60; i += 1) e.avancer(1 / 30);
  assert.equal(e.sur, null);
  assert.equal(e.y, 3.2);
});

test('le corps du chat est complet, et chaque pose garde ses pattes au-dessus du sol', () => {
  const g = corpsChat();
  for (const [nom, a] of Object.entries(g.attributes)) assert.ok(a.array.every(Number.isFinite), nom);
  const os = Array.from({ length: g.attributes.aOs.array.reduce((m, v, i) => (i % 3 < 2 ? Math.max(m, v) : m), 0) * 3 + 3 }, () => ({ v: [0, 0, 0, 0], set(...v) { this.v = v; } }));
  const { position, aOs, aZones } = g.attributes;
  const plusBas = (p) => {
    ossature(p, os);
    let bas = 9;
    for (let i = 0; i < position.count; i += 1) {
      if (aZones.getW(i)) continue;
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const [a, b, k] = [aOs.getX(i), aOs.getY(i), aOs.getZ(i)];
      const h = (n) => { const l = os[n * 3 + 1].v; return l[0] * x + l[1] * y + l[2] * z + l[3]; };
      bas = Math.min(bas, h(a) * (1 - k) + h(b) * k);
    }
    return bas;
  };
  for (const [nom, p] of Object.entries(POSES)) if (nom !== 'vol') assert.ok(plusBas(p) > -0.03, `${nom} : ${plusBas(p).toFixed(3)}`);
  const p = new Float32Array(POSES.debout);
  for (const v of [0.2, 0.45, 1.1, 2.3]) {
    for (let f = 0; f < 1; f += 0.05) {
      marcher(p, f, v, 0.5);
      const bas = plusBas(p);
      assert.ok(bas > -0.02 && bas < 0.02, `à ${v} m/s, phase ${f.toFixed(2)} : ${bas.toFixed(3)}`);
    }
  }
});
