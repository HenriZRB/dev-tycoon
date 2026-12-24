// La rue sans affichage, voitures et passants : node --test tests/circulation.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { Collisions, Joueur } from '../js/jeu/joueur.js';
import { nouvelEtat } from '../js/logique/etat.js';
import { Partie } from '../js/logique/partie.js';
import { LIVRAISONS } from '../js/monde/plan.js';
import { GAREES, PLACE, TRAVERSEES } from '../js/monde/ville/carte.js';
import { Passants } from '../js/monde/ville/passants.js';
import { ADRESSES, Tournees } from '../js/monde/ville/tournees.js';
import { avancee, Circulation } from '../js/monde/ville/vehicules/circulation.js';
import { conducteur } from '../js/monde/ville/vehicules/conducteur.js';
import { carrosserie, enseigne, MODELES } from '../js/monde/ville/vehicules/modeles.js';
import { JANTES, roue } from '../js/monde/ville/vehicules/roues.js';
import { Obstacles, volumes } from '../js/monde/ville/vehicules/volumes.js';

const DT = 1 / 30;
const { hypot, sin, cos, abs, max, min } = Math;

/** Hasard reproductible. */
const alea = (graine) => () => {
  graine = (graine * 1664525 + 1013904223) >>> 0;
  return graine / 4294967296;
};

/** Une voiture à dessiner, sans rien dessiner. */
const creer = (o) => ({ ...o, x: 0, y: -0.12, z: 0, cap: 0, braquage: 0, distance: 0, tangage: 0, roulis: 0, visible: true, habiller(h) { Object.assign(this, h); } });

/** Un joueur assez loin pour ne gêner personne. */
const absent = () => ({ position: { x: 0, y: 3.2, z: -10 }, vitesse: { x: 0, y: 0, z: 0 }, cap: 0, yeux: { x: 0, y: 4.8, z: -10 } });

function route(graine = 5, options = {}) {
  const c = new Circulation({ creer, alea: alea(graine), ...options });
  const rouler = (secondes, monde, chaque = null) => {
    for (let i = 0; i < secondes / DT; i += 1) {
      c.avancer(DT, monde);
      chaque?.(i * DT);
    }
  };
  return { c, rouler };
}

/** Distance entre un point et la carrosserie d'une voiture. */
function ecart({ vue, m }, { x, z }) {
  const [s, k] = [sin(vue.cap), cos(vue.cap)];
  const [dx, dz] = [x - vue.x, z - vue.z];
  const [l, w] = [dx * s + dz * k, abs(dx * k - dz * s)];
  return hypot(max(0, l - m.long[0], -m.long[1] - l), max(0, w - m.large));
}

const coins = ({ x, z, cap }, { long: [av, ar], large }) => [[av, large], [av, -large], [-ar, large], [-ar, -large]].map(([l, w]) => [x + sin(cap) * l + cos(cap) * w, z + cos(cap) * l - sin(cap) * w]);
/** Deux rectangles tournés se touchent-ils ? */
function seTouchent(a, b) {
  for (const cap of [a[4], b[4]]) for (const angle of [cap, cap + Math.PI / 2]) {
    const long = (liste) => liste.slice(0, 4).map(([x, z]) => x * sin(angle) + z * cos(angle));
    const [u, v] = [long(a), long(b)];
    if (max(...u) < min(...v) || max(...v) < min(...u)) return false;
  }
  return true;
}

test('les voitures font des kilomètres sans se toucher, dans leur voie et à la bonne allure', () => {
  const { c, rouler } = route();
  const garees = GAREES.map((g) => [...coins(g, MODELES[g.modele]), g.cap]);
  const soucis = new Set();
  let metres = 0;
  const modeles = new Set();
  const avant = new Map();
  rouler(1500, { joueur: absent() }, (t) => {
    const caisses = c.enRoute.map((v) => [...coins(v.vue, v.m), v.vue.cap]);
    c.enRoute.forEach((v, i) => {
      metres += v.v * DT;
      modeles.add(v.habit.modele);
      const [s, vitesse] = avant.get(v) ?? [Infinity, 0];
      if (v.s > s && abs(v.v - vitesse) / DT > 3.6) soucis.add(`à-coup de ${((v.v - vitesse) / DT).toFixed(1)} m/s²`);
      avant.set(v, [v.s, v.v]);
      if (v.v > 31 / 3.6) soucis.add('trop vite dans la rue');
      if (v.s > c.trajet.place[0] + 4 && v.s < c.trajet.place[1] && v.v > 19.5 / 3.6) soucis.add('trop vite sur la place');
      for (const [x, z] of caisses[i].slice(0, 4)) {
        const r = hypot(x - PLACE.x, z - PLACE.z);
        if (x > PLACE.x + 18 && x < 46 && abs(z) > 3.95) soucis.add(`sur le trottoir en ${x.toFixed(1)}, ${z.toFixed(1)}`);
        if (r < PLACE.jardin + 0.3) soucis.add('dans le jardin');
        if (x < PLACE.x + 8 && r > PLACE.anneau - 0.3) soucis.add('sur le trottoir de la place');
      }
      for (let k = 0; k < i; k += 1) if (seTouchent(caisses[i], caisses[k])) soucis.add(`deux voitures se touchent à ${t.toFixed(1)} s`);
      for (const g of garees) if (seTouchent(caisses[i], g)) soucis.add('elle frôle une voiture garée');
    });
  });
  assert.deepEqual([...soucis], []);
  assert.ok(metres > 40000, `${(metres / 1000).toFixed(0)} km parcourus`);
  assert.equal(modeles.size, Object.keys(MODELES).length - 1, 'tous les modèles passent, sauf le fourgon : il ne vient que pour livrer');
});

test('il roule moins de voitures la nuit, phares allumés', () => {
  const { c, rouler } = route(8);
  rouler(100, { joueur: absent(), nuit: 0 });
  assert.ok(c.enRoute.length >= 5, `${c.enRoute.length} voitures le jour`);
  rouler(120, { joueur: absent(), nuit: 1 });
  assert.ok(c.enRoute.length >= 2 && c.enRoute.length <= 3, `${c.enRoute.length} voitures la nuit`);
  assert.ok(c.enRoute.every((v) => v.vue.feux === 1));
});

test('une voiture s’arrête au passage pour un passant, puis repart', () => {
  const { c, rouler } = route(3);
  const q = c.trajet.coupes.find((k) => k.passage === 1);
  const passant = { passage: 1, sens: 1, t: -0.5, bord: true, x: TRAVERSEES[1].de[0], z: -4.5 };
  rouler(1, { joueur: absent() });
  // Le passant attend : une voiture finit par s'arrêter pour lui, avant la ligne.
  let arretee = null;
  rouler(40, { joueur: absent(), marcheurs: [passant] }, () => { arretee ??= c.enRoute.find((v) => v.v === 0 && v.cede?.passage === 1 && v.s < q.s) ?? null; });
  assert.ok(arretee, 'une voiture s’arrête');
  const reste = q.s - arretee.s - arretee.avant;
  assert.ok(reste > 2 && reste < 4, `arrêtée à ${reste.toFixed(1)} m du milieu du passage`);
  assert.ok(c.libre(1, 1, 1.4), 'le passant peut y aller');
  // Il traverse : personne ne bouge tant qu'il est devant.
  passant.bord = false;
  for (; passant.t < 8; passant.t += 1.4 * DT) {
    passant.z = -4 + passant.t;
    c.avancer(DT, { joueur: absent(), marcheurs: [passant] });
    for (const v of c.enRoute) assert.ok(ecart(v, passant) > 0.8);
  }
  rouler(3, { joueur: absent() });
  assert.ok(arretee.v > 2, 'elle repart');
});

test('si le joueur se jette devant une voiture lancée, elle pile sans le toucher, puis repart', () => {
  const r = alea(21);
  let plusPres = Infinity;
  let lancees = 0;
  for (let essai = 0; essai < 160; essai += 1) {
    const { c, rouler } = route(100 + essai);
    const joueur = absent();
    rouler(2 + r() * 20, { joueur });
    const visibles = c.enRoute.filter((o) => o.s > 10 && o.s < 325);
    const v = visibles[Math.floor(r() * visibles.length)];
    if (v.v > 7) lancees += 1;
    // Il surgit de 30 cm à 6 m devant le pare-chocs, en courant ou figé.
    const devant = { x: 0, z: 0 };
    c.trajet.lire(v.s + v.avant + 0.55 + r() * 5.5, devant);
    const cote = (r() - 0.5) * 1.6;
    const [s, k] = [sin(v.vue.cap), cos(v.vue.cap)];
    joueur.position = { x: devant.x + k * cote, y: -0.12, z: devant.z - s * cote };
    if (r() < 0.5) joueur.vitesse = { x: 0, y: 0, z: r() < 0.5 ? 5 : -5 };
    rouler(3, { joueur }, () => { for (const o of c.enRoute) plusPres = min(plusPres, ecart(o, joueur.position)); });
    assert.ok(v.v < 0.5, `elle est arrêtée (${v.v.toFixed(1)} m/s)`);
    joueur.position = absent().position;
    joueur.vitesse = { x: 0, y: 0, z: 0 };
    rouler(3, { joueur });
    assert.ok(c.enRoute.some((o) => o.v > 1.5), 'la rue repart');
  }
  assert.ok(lancees > 30, `${lancees} voitures lancées à pleine vitesse`);
  assert.ok(plusPres > 0.45, `au plus près : ${plusPres.toFixed(2)} m`);
});

test('vue de loin, la voiture ralentit et s’arrête à plus d’un mètre ; le conducteur klaxonne après trois secondes, puis se fait plus rare', () => {
  const coups = [];
  let t = 0;
  const { c, rouler } = route(4, { surKlaxon: (voiture, motif) => coups.push([t, motif]) });
  const joueur = absent();
  rouler(1, { joueur });
  joueur.position = { x: -5, y: -0.12, z: -2.56 };
  let arret = null;
  let freinage = 0;
  let vitesse = null;
  rouler(80, { joueur }, () => {
    t += DT;
    const tete = c.enRoute.filter((v) => v.vue.x > -5 && abs(v.vue.z + 2.56) < 0.1).sort((a, b) => a.vue.x - b.vue.x)[0];
    if (!tete) return;
    if (vitesse?.[0] === tete) freinage = max(freinage, (vitesse[1] - tete.v) / DT);
    vitesse = [tete, tete.v];
    if (tete.v === 0) arret ??= t;
  });
  const premiere = c.enRoute.filter((v) => v.vue.x > -5 && v.v === 0).sort((a, b) => a.vue.x - b.vue.x)[0];
  const distance = ecart(premiere, joueur.position) - 0.27;
  assert.ok(distance > 1 && distance < 3, `arrêtée à ${distance.toFixed(2)} m`);
  assert.ok(freinage < 5, `freinage de ${freinage.toFixed(1)} m/s²`);
  assert.ok(coups[0][0] - arret > 2.5 && coups[0][0] - arret < 4, 'premier coup après trois secondes');
  assert.equal(coups[0][1], 'devant');
  assert.ok(coups.length > 1 && coups.every(([quand], i) => !i || quand - coups[i - 1][0] >= 10), `coups : ${coups.map(([q]) => q.toFixed(0))}`);
});

/** Le sol du quartier : chaussée et trottoirs. */
function sol(collisions) {
  collisions.ajouter([
    { x0: -90, x1: 62, y0: -0.4, y1: -0.12, z0: -40, z1: 40 },
    { x0: -46, x1: 46, y0: -0.2, y1: 0, z0: -7, z1: -4 }, { x0: -46, x1: 46, y0: -0.2, y1: 0, z0: 4, z1: 7 },
    { x0: -47, x1: 46, y0: 0, y1: 4, z0: -7.4, z1: -7 }, { x0: -47, x1: 46, y0: 0, y1: 4, z0: 7, z1: 7.4 },
    ...GAREES.flatMap(volumes),
  ]);
}

/** Dans une direction au moins, le joueur peut-il faire un pas ? */
function peutBouger(collisions, { position: { x, y, z } }) {
  for (let i = 0; i < 16; i += 1) {
    const essai = new Joueur(collisions, { x, y, z, cap: (i / 8) * Math.PI });
    for (let t = 0; t < 1; t += DT) essai.avancer(DT, { avant: 1 });
    if (hypot(essai.position.x - x, essai.position.z - z) > 0.6) return true;
  }
  return false;
}

test('courir et sauter au hasard au milieu des voitures : jamais touché, jamais coincé', () => {
  const collisions = new Collisions();
  sol(collisions);
  const { c } = route(12);
  const joueur = new Joueur(collisions, { x: 0, y: 0, z: -5, cap: 0 });
  const obstacles = new Obstacles(collisions, c.garage.map((v) => v.vue));
  const r = alea(77);
  const soucis = [];
  let [virage, course, contacts, dessus, bouges, arrets] = [0, false, 0, 0, 0, 0];
  const repere = { x: 0, z: 0, t: 0 };
  for (let t = 0; t < 1500 && soucis.length < 5; t += DT) {
    const p = joueur.position;
    virage -= DT;
    if (virage <= 0) {
      // Il reste dans la rue ou sur la place, et vise souvent une voiture.
      const v = c.enRoute[Math.floor(r() * c.enRoute.length)];
      const vise = r() < 0.4 && v ? v.vue : { x: -60 + r() * 100, z: (r() - 0.5) * 9 };
      joueur.cap = Math.atan2(vise.x - p.x, vise.z - p.z);
      virage = 0.4 + r() * 1.8;
      course = r() < 0.5;
    }
    joueur.avancer(DT, { avant: r() < 0.94 ? 1 : 0, course, saut: r() < 0.03 });
    c.avancer(DT, { joueur });
    obstacles.suivre(p);
    // En tombant le long d'un bord, on peut y entrer de trois centimètres, pas plus.
    for (const b of collisions.autour(p.x - 0.235, p.x + 0.235, p.z - 0.235, p.z + 0.235)) {
      if (b.x1 > p.x - 0.235 && b.x0 < p.x + 0.235 && b.z1 > p.z - 0.235 && b.z0 < p.z + 0.235 && b.y1 > p.y + 0.02 && b.y0 < p.y + 1.7) soucis.push(`${t.toFixed(1)} s : dans un volume en ${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}`);
    }
    for (const v of c.enRoute) {
      const d = ecart(v, p);
      if (p.y < 0.4 && d < 0.23) soucis.push(`${t.toFixed(1)} s : une voiture le touche (${d.toFixed(2)} m)`);
      if (d < 0.45) contacts += 1;
      if (d === 0 && p.y > 0.5) dessus += 1;
      if (d < 0.45 && v.v > 0) soucis.push(`${t.toFixed(1)} s : elle roule contre lui`);
    }
    // Sur place depuis un moment ? Il doit pouvoir repartir.
    if (hypot(p.x - repere.x, p.z - repere.z) > 0.5) Object.assign(repere, { x: p.x, z: p.z, t });
    else if (t - repere.t > 1.5) {
      repere.t = t;
      arrets += 1;
      if (joueur.auSol && !peutBouger(collisions, joueur)) soucis.push(`${t.toFixed(1)} s : coincé en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
    if (c.enRoute.some((v) => v.v > 1)) bouges += 1;
  }
  assert.deepEqual(soucis, []);
  assert.ok(contacts > 200 && dessus > 30 && arrets > 3, `${contacts} images contre une voiture, ${dessus} dessus, ${arrets} arrêts`);
  assert.ok(bouges > 9000, 'la circulation continue');
});

test('les passants font le tour du quartier et traversent aux passages, jamais devant une voiture', () => {
  const collisions = new Collisions();
  sol(collisions);
  const { c } = route(6);
  const gens = { ajouter: (o) => ({ ...o, x: 0, y: 0, z: 0, cap: 0, allure: 0, visible: true }) };
  const passants = new Passants({ gens, collisions, circulation: c });
  const joueur = absent();
  const vus = new Set();
  const soucis = new Set();
  let metres = 0;
  for (let t = 0; t < 600; t += DT) {
    const avant = passants.liste.map(({ personne: p }) => [p.x, p.z]);
    passants.avancer(DT, joueur, { nuit: 0 });
    c.avancer(DT, { joueur, marcheurs: passants.traversants });
    passants.liste.forEach((q, i) => {
      const { x, y, z } = q.personne;
      metres += hypot(x - avant[i][0], z - avant[i][1]);
      if (q.engage) vus.add(q.traverse.passage);
      const surRoute = x > PLACE.x1 ? abs(z) < 3.9 : hypot(x - PLACE.x, z) < PLACE.anneau;
      if (surRoute && !TRAVERSEES.slice(0, 3).some(({ de, l }) => abs(de[0] - x) < l / 2 + 0.2)) soucis.add(`sur la route en ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (surRoute && (x < PLACE.x1 || abs(z) < 3.8) && y > -0.1) soucis.add('il marche au-dessus de la chaussée');
      for (const v of c.enRoute) if (ecart(v, q.personne) < 0.4) soucis.add(`voiture contre un passant à ${t.toFixed(1)} s`);
    });
  }
  assert.deepEqual([...soucis], []);
  assert.deepEqual([...vus].sort(), [0, 1, 2], 'les trois passages servent');
  assert.ok(metres / passants.liste.length > 600, `${(metres / passants.liste.length).toFixed(0)} m par passant en dix minutes`);
  assert.ok(avancee(0, -45.4, 0) === 4);
});

test('les formes des voitures sont saines : sans quoi tous les reflets du jeu noircissent', () => {
  const formes = [conducteur(), enseigne(0)];
  for (const modele of Object.keys(MODELES)) for (const n of [0, 1, 2]) formes.push(...Object.values(carrosserie(modele, n)).filter(Boolean));
  for (const style of Object.keys(JANTES)) for (const n of [0, 1, 2]) formes.push(roue(style, n));
  for (const g of formes) {
    const { position, normal, color } = g.attributes;
    for (const a of [position, normal, color]) assert.ok(a.array.every(Number.isFinite));
    for (let i = 0; i < normal.count; i += 1) assert.ok(hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > 0.5, 'normale nulle');
  }
});

/** Une partie, sa rue et ses livreurs, sans affichage. */
function quartier(graine, { joueur = absent(), avant = 6 } = {}) {
  const etat = nouvelEtat();
  etat.argent = 1e9;
  for (const lieu of Object.values(etat.lieux)) lieu.achete = true;
  const partie = new Partie({ etat });
  const { c, rouler } = route(graine);
  const signaux = [];
  const personnes = {};
  const tournees = new Tournees({ partie, circulation: c, creer: (lieu) => (personnes[lieu] = { x: 0, y: 0, z: 0, cap: 0, allure: 0 }), signaler: (nom) => signaux.push([nom, temps]) });
  let temps = 0;
  const livraisons = [];
  partie.sur('livraison', ({ lieu }) => livraisons.push({ lieu, temps, ou: { ...personnes[lieu] } }));
  rouler(avant, { joueur });
  /** Renvoie quand ce temps est passé. chaque : à chaque image. */
  const vivre = (secondes, chaque = null) => {
    for (let i = 0; i < secondes / DT; i += 1) {
      const marcheurs = [];
      partie.avancer(DT);
      tournees.avancer(DT, joueur, { marcheurs });
      c.avancer(DT, { joueur, marcheurs });
      temps += DT;
      chaque?.();
    }
  };
  const commander = (lieu) => partie.commander(lieu, [{ type: 'memoire', niveau: 0, qte: 1 }], 10);
  return { partie, c, tournees, personnes, signaux, livraisons, vivre, commander };
}

test('le livreur monte jusqu’à la porte et la livraison prend 25 secondes, quelle que soit la circulation', () => {
  for (const lieu of Object.keys(ADRESSES)) for (const graine of [3, 40, 977, 5000]) {
    const q = quartier(graine, { avant: 5 + (graine % 9) });
    q.commander(lieu);
    q.vivre(70);
    const [livree] = q.livraisons;
    assert.ok(livree.temps > CONFIG.livraison.delai - 0.2 && livree.temps < CONFIG.livraison.delai + 3, `${lieu} : ${livree.temps.toFixed(1)} s`);
    const { x, y, z } = LIVRAISONS[lieu];
    assert.ok(hypot(livree.ou.x - x, livree.ou.z - z) < 1.9 && abs(livree.ou.y - y) < 0.05, `${lieu} : posé depuis ${JSON.stringify(livree.ou)}`);
    assert.deepEqual(q.signaux.map(([nom]) => nom), ['ouvre', 'descend', 'sonne', 'ferme']);
    assert.equal(q.tournees.actives, false, 'il est reparti');
  }
});

test('les autres voitures dépassent le fourgon garé sans le toucher, et quatre livraisons à la fois ne coincent pas la rue', () => {
  const q = quartier(12);
  const soucis = new Set();
  let depassements = 0;
  const avant = new Map();
  const verifier = () => {
    const caisses = q.c.enRoute.map((v) => [...coins(v.vue, v.m), v.vue.cap]);
    q.c.enRoute.forEach((v, i) => {
      for (let k = 0; k < i; k += 1) if (seTouchent(caisses[i], caisses[k])) soucis.add(`${v.habit.modele} et ${q.c.enRoute[k].habit.modele} en ${v.vue.x.toFixed(0)}`);
      if (!v.course) for (const l of q.c.courses) if (l.garee && avant.get(v) < l.arret && v.s >= l.arret) depassements += 1;
      avant.set(v, v.s);
    });
  };
  for (let tour = 0; tour < 6; tour += 1) {
    for (const lieu of Object.keys(ADRESSES)) q.commander(lieu);
    q.vivre(60, verifier);
  }
  assert.deepEqual([...soucis], []);
  assert.equal(q.livraisons.length, 24);
  assert.ok(depassements > 8, `${depassements} dépassements`);
  assert.ok(q.c.courses.length + q.c.fourgons.length <= 8, 'les fourgons resservent');
  q.vivre(120);
  assert.equal(q.c.courses.length, 0, 'tous les fourgons sont rentrés');
});

test('le livreur prend ce qu’on commande avant qu’il n’arrive, et remonte pour la suite', () => {
  const q = quartier(7);
  q.commander('appart');
  q.vivre(5);
  q.commander('appart');
  q.vivre(15);
  q.commander('appart');
  q.vivre(60);
  const temps = q.livraisons.map((l) => Math.round(l.temps));
  assert.deepEqual(temps.slice(0, 2), [25, 25], 'les deux premières ensemble');
  assert.ok(temps[2] >= 44 && temps[2] <= 50, `la troisième à ${temps[2]} s`);
  assert.equal(q.signaux.filter(([nom]) => nom === 'ouvre').length, 1, 'le même fourgon');
});

test('le joueur sur les marches : le livreur demande pardon, puis passe', () => {
  const joueur = { ...absent(), position: { x: 5.7, y: 1.6, z: -9.35 } };
  const q = quartier(21, { joueur });
  q.commander('appart');
  q.vivre(45);
  assert.ok(q.signaux.some(([nom]) => nom === 'pardon'));
  assert.ok(q.livraisons[0].temps < CONFIG.livraison.delai + 3, `livré à ${q.livraisons[0].temps.toFixed(1)} s`);
});
