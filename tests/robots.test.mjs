// Les robots : node --test tests/robots.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { nouveauPC, tourPleine, watts } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';
import { ecart, hauteur } from '../js/logique/trajets.js';
import { APPART, dansAppart, ETABLI, HANGARS, lieuDe, LIVRAISONS, OBJETS, PASSAGE } from '../js/monde/plan.js';

const NOMS = Object.keys(CONFIG.robots.noms);
const PAS = 1 / 30;

/** Une partie où les colis s'empilent comme dans le jeu, avec un journal des signaux. robots : combien sont déjà au travail, et où. ouvert : combien d'emplacements par lieu. */
function monde({ robots = 0, role = 'tout', lieu = 'appart', lieux = [], argent = 1e6, etat = null, graine = 5, ouvert = Infinity, courant = 2 } = {}) {
  let g = graine;
  const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  const e = etat ?? nouvelEtat();
  e.defis = Object.keys(CONFIG.defis);
  const p = new Partie({ etat: e, alea });
  p.hasard = alea;
  if (!etat) {
    e.argent = 1e12;
    e.stats.contrats = 1;
    e.contrats.prochain = 600;
    for (const id of lieux) p.acheterLieu(id);
    for (const l of Object.values(e.lieux)) {
      l.electricite = courant;
      l.emplacements.forEach((x, i) => { x.ouvert = i < ouvert; });
    }
    for (const id of NOMS.slice(0, robots)) e.robots.push({ id, lieu, actif: true, role, poste: null, main: null, chantier: null, bilan: { montes: 0, contrats: 0 } });
    e.argent = argent;
  }
  const empiler = (l) => LIVRAISONS[l].piles.map(([dx, dz]) => {
    const pile = { x: LIVRAISONS[l].x + dx, z: LIVRAISONS[l].z + dz, haut: LIVRAISONS[l].y };
    for (const c of p.etat.colis.filter((o) => ecart(o, pile) < 0.34).sort((a, b) => a.y - b.y || a.id - b.id)) {
      c.y = pile.haut;
      pile.haut += 0.5;
    }
    return pile;
  });
  p.sur('livraison', ({ lieu: l, articles }) => {
    const { x, z, haut } = empiler(l).sort((a, b) => a.haut - b.haut)[0];
    p.poserColis(articles, { x, y: haut, z, cap: 0 });
  });
  p.sur('colis-pris', ({ colis }) => { for (const l of Object.keys(LIVRAISONS)) if (ecart(LIVRAISONS[l], colis) < 3) empiler(l); });
  p.journal = [];
  for (const nom of ['colis', 'colis-pris', 'piece-posee', 'piece-prise', 'robot', 'robot-geste', 'robot-ko', 'robot-voyage', 'robot-bloque', 'monte', 'cable', 'allumage', 'contrat-accepte', 'commande', 'electricite', 'emplacement', 'lieu-achete', 'recyclage', 'robot-achat', 'refus', 'disjoncte']) p.sur(nom, (detail) => p.journal.push({ signal: nom, temps: p.etat.temps, ...detail }));
  p.combien = (signal) => p.journal.filter((s) => s.signal === signal).length;
  return p;
}

/** Tout ce qui existe dans la partie, compté : ce qui est en route, par terre, dans des mains ou monté. Rien ne doit jamais s'y perdre. */
function inventaire({ etat: e }) {
  const total = new Map();
  const plus = (cle, n = 1) => total.set(cle, (total.get(cle) ?? 0) + n);
  const article = (a) => {
    if (a.pc) machine(a.pc);
    else if (a.type) plus(`${a.type}${a.niveau}`, a.qte);
    else if (!a.cable) plus(JSON.stringify(a));
  };
  function machine(m) {
    if (m.genre === 'pc') {
      for (const [t, n] of Object.entries(m.pieces)) if (n !== null) plus(`${t}${n}`);
      for (const n of m.gpu) plus(`carteGraphique${n}`);
      return;
    }
    plus(`tour${m.niveau}`);
    for (const q of m.palettes.filter(Boolean)) {
      plus(`palette${q.niveau}`);
      for (const n of q.gpu) plus(`carteGraphique${n}`);
    }
  }
  for (const c of [...e.enRoute, ...e.colis]) c.articles.forEach(article);
  e.pieces.forEach(article);
  for (const m of [e.main, ...e.robots.map((r) => r.main)].filter(Boolean)) (m.colis ?? [m]).forEach(article);
  for (const l of Object.values(e.lieux)) for (const { machine: m } of l.emplacements) if (m) machine(m);
  for (const { id } of e.robots) plus(JSON.stringify({ robot: id }));
  return JSON.stringify([...total].sort());
}

const vies = (p) => p.etat.robots.map((r) => p.robots.vie(r.id)).filter((v) => !v.absent);

/** Avance de tant de secondes, ou jusqu'à ce que « fini » soit vrai. À chaque pas : personne dans un meuble, personne sur la même chose, personne sur les pieds d'un autre. */
function vivre(p, secondes, { fini = null, chaque = null } = {}) {
  let serres = 0;
  for (let t = 0; t < secondes; t += PAS) {
    p.avancer(PAS);
    chaque?.(t);
    const la = vies(p);
    for (const v of la) {
      const dans = p.robots.sols.boites(v.lieu).find(([x0, x1, z0, z1]) => v.x > x0 - 0.12 && v.x < x1 + 0.12 && v.z > z0 - 0.12 && v.z < z1 + 0.12);
      assert.ok(!dans, `${v.id} est dans un meuble en ${v.x.toFixed(2)}, ${v.z.toFixed(2)} (${v.lieu}, ${v.tache?.faire})`);
    }
    const cles = la.filter((v) => !v.ko).flatMap((v) => v.tache?.cles ?? []);
    assert.equal(new Set(cles).size, cles.length, `deux robots sur la même chose : ${cles}`);
    la.forEach((a, i) => { for (const b of la.slice(0, i)) if (a.lieu === b.lieu && !a.ko && !b.ko && ecart(a, b) < 0.3) serres += 1; });
    if (fini?.()) break;
  }
  assert.ok(serres * PAS <= secondes * 0.005, `les robots se sont marché dessus pendant ${(serres * PAS).toFixed(1)} s`);
}

const enMarche = (p, lieu) => p.machines(lieu).filter((m) => m.marche).length;
const pcPlein = (niveau = 0) => {
  const { carteGraphique, ...pieces } = CONFIG.packs[niveau].pieces;
  return Object.assign(nouveauPC(0), { pieces: { ...pieces }, gpu: [carteGraphique] });
};
const tourne = (m) => Object.assign(m, { courant: true, reseau: true, marche: true });

test('un robot coûte 2 000 €, une seule fois, et il y en a cinq : ceux en route et en caisse comptent', () => {
  const p = monde({ argent: 1999 });
  assert.equal(p.acheterRobot('appart'), false, 'pas assez d’argent');
  p.etat.argent = 11000;
  assert.ok(p.acheterRobot('appart'));
  assert.equal(p.etat.argent, 9000);
  assert.deepEqual(p.etat.enRoute[0].articles, [{ robot: 'boulon' }]);
  assert.equal(p.acheterRobot('petitHangar'), false, 'ce hangar n’est pas à lui');
  p.avancer(30);
  assert.equal(p.etat.colis.length, 1);
  for (let i = 0; i < 4; i += 1) assert.ok(p.acheterRobot('appart'));
  assert.deepEqual(p.etat.enRoute.map((c) => c.articles[0].robot), NOMS.slice(1));
  assert.equal(p.acheterRobot('appart'), false, 'pas de sixième');
  assert.equal(p.etat.argent, 1000);
  assert.equal(p.robots.prochain(), null);
  // Jamais de salaire.
  p.avancer(120);
  assert.equal(p.etat.argent, 1000);
});

test('on ouvre la caisse chez soi, et le robot se met au travail', () => {
  const p = monde({ argent: 5000 });
  p.acheterRobot('appart');
  p.avancer(26);
  assert.ok(p.prendreColis(p.etat.colis[0].id));
  assert.equal(p.deballerRobot({ x: 4.6, y: 3.2, z: -12.3, cap: 0 }), false, 'pas sur le palier');
  assert.equal(p.deballerRobot({ x: 0, y: 0, z: 3, cap: 0 }), false, 'ni dans la rue');
  assert.ok(p.etat.main?.colis, 'il garde la caisse');
  assert.ok(p.deballerRobot({ x: 0.5, y: 3.2, z: -10.5, cap: 1 }));
  assert.equal(p.etat.main, null);
  const { id, place } = p.journal.find((s) => s.signal === 'robot');
  assert.deepEqual([id, place.x, place.z], ['boulon', 0.5, -10.5]);
  const [r] = p.etat.robots;
  assert.deepEqual(r, { id: 'boulon', lieu: 'appart', actif: true, role: 'tout', poste: null, main: null, chantier: null, bilan: { montes: 0, contrats: 0 } });
  assert.ok(ecart(p.robots.vie('boulon'), { x: 0.5, z: -10.5 }) < 0.01);
  assert.equal(p.robots.debout(), 1);
});

test('un robot ouvre tout seul la caisse d’un autre, à l’appartement comme au hangar', () => {
  const p = monde({ robots: 1, lieux: ['petitHangar'], argent: 1e5 });
  p.acheterRobot('appart');
  vivre(p, 60, { fini: () => p.etat.robots.length === 2 });
  assert.ok(dansAppart({ ...p.robots.vie('rivet'), y: APPART.y }), 'il l’a rentrée avant de l’ouvrir');
  p.acheterRobot('petitHangar');
  vivre(p, 60, { fini: () => p.etat.robots.length === 3 });
  assert.equal(p.robots.robot('ressort').lieu, 'petitHangar');
});

test('une maintenance en place ajoute 1,5 % aux gains, et rien d’autre n’en ajoute', () => {
  const p = monde({ robots: 3, lieux: ['petitHangar'] });
  const { robots } = p;
  p.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein());
  assert.equal(robots.gain(), 1, 'trois robots qui font tout : pas de bonus');
  const sans = p.revenu();
  assert.ok(robots.regler('boulon', { role: 'maintenance', poste: 'appart' }));
  assert.ok(Math.abs(p.revenu() / sans - 1.015) < 1e-9);
  // Par terre, éteint ou sans machine allumée : plus de bonus.
  robots.renverser('boulon', 2);
  assert.equal(robots.gain(), 1);
  p.avancer(2.2);
  assert.equal(robots.gain(), 1.015);
  robots.basculer('boulon');
  assert.equal(robots.gain(), 1);
  robots.basculer('boulon');
  p.eteindre('appart', 0);
  assert.equal(robots.gain(), 1);
  p.allumer('appart', 0);
  assert.equal(robots.gain(), 1.015);
  // Un hangar vide ne rapporte rien, puis il compte dès que sa première tour tourne.
  robots.regler('rivet', { role: 'maintenance', poste: 'petitHangar' });
  assert.equal(robots.gain(), 1.015, 'pas encore arrivé');
  vivre(p, 30, { fini: () => !robots.vie('rivet').absent && robots.robot('rivet').lieu === 'petitHangar' });
  assert.equal(robots.gain(), 1.015, 'aucune machine n’y tourne');
  p.etat.lieux.petitHangar.emplacements[2].machine = tourne(tourPleine(CONFIG.packsTour[0]));
  assert.equal(robots.gain(), 1.03);
});

test('un seul robot à la maintenance par lieu : le nouveau prend la place, l’ancien fait de nouveau tout', () => {
  const p = monde({ robots: 3, lieux: ['petitHangar'] });
  const { robots } = p;
  const reglages = () => p.etat.robots.map((r) => [r.role, r.poste]);
  robots.regler('boulon', { role: 'maintenance', poste: 'petitHangar' });
  assert.equal(robots.mainteneur('petitHangar'), 'boulon');
  robots.regler('rivet', { role: 'maintenance', poste: 'petitHangar' });
  assert.equal(robots.mainteneur('petitHangar'), 'rivet');
  assert.deepEqual(reglages(), [['tout', null], ['maintenance', 'petitHangar'], ['tout', null]]);
  // Sans lieu précis : là où il est, sinon le premier qui n'a personne. Jamais « partout ».
  robots.regler('boulon', { role: 'maintenance' });
  assert.deepEqual(reglages()[0], ['maintenance', 'appart']);
  robots.regler('boulon', { poste: null });
  assert.deepEqual(reglages()[0], ['maintenance', 'appart']);
  robots.regler('ressort', { role: 'maintenance' });
  assert.deepEqual(reglages(), [['tout', null], ['maintenance', 'petitHangar'], ['maintenance', 'appart']], 'tout est pris : il prend la place là où il est');
  // En quittant la maintenance, il va de nouveau partout.
  robots.regler('rivet', { role: 'montage' });
  assert.deepEqual(reglages()[1], ['montage', null]);
  assert.equal(robots.regler('rivet', { role: 'chef' }), false);
  assert.equal(robots.regler('rivet', { poste: 'grandHangar' }), false, 'pas à lui');
  assert.equal(robots.regler('bidule', { role: 'tout' }), false, 'pas acheté');
});

test('une heure de ronde : chaque machine allumée est vue, ses quatre gestes à la suite, et rien ne s’arrête jamais', () => {
  const p = monde({ robots: 2, lieux: ['grandHangar'], lieu: 'grandHangar' });
  const { robots, etat } = p;
  etat.robots[1].lieu = 'appart';
  for (const rang of [0, 1, 3]) etat.lieux.appart.emplacements[rang].machine = tourne(pcPlein(rang));
  for (let rang = 0; rang < 17; rang += 1) etat.lieux.grandHangar.emplacements[rang].machine = tourne(tourPleine(CONFIG.packsTour[2]));
  p.eteindre('grandHangar', 5);
  robots.regler('boulon', { role: 'maintenance', poste: 'grandHangar' });
  robots.regler('rivet', { role: 'maintenance', poste: 'appart' });
  const avant = JSON.stringify(etat.lieux);
  const ronde = Object.keys(CONFIG.robots.ronde);
  const suites = { boulon: [], rivet: [] };
  vivre(p, 3600, {
    chaque: () => {
      for (const id of ['boulon', 'rivet']) {
        const { tache } = robots.vie(id);
        const suite = suites[id];
        if (tache && ronde.includes(tache.faire) && suite.at(-1)?.tache !== tache) suite.push({ tache, faire: tache.faire, rang: tache.rang });
      }
    },
  });
  assert.equal(JSON.stringify(etat.lieux), avant, 'aucune machine n’a changé');
  assert.equal(p.combien('allumage'), 0);
  for (const [id, lieu] of [['boulon', 'grandHangar'], ['rivet', 'appart']]) {
    const suite = suites[id];
    assert.ok(suite.length > 1000, `${id} : ${suite.length} gestes en une heure`);
    // Toujours les quatre, dans l'ordre, au même endroit, sur la même machine.
    suite.slice(0, suite.length - (suite.length % 4)).forEach(({ tache, faire, rang }, i) => {
      assert.equal(faire, ronde[i % 4]);
      assert.equal(tache.duree, CONFIG.robots.ronde[faire]);
      if (i % 4) assert.deepEqual([rang, tache.point], [suite[i - 1].rang, suite[i - 1].tache.point]);
    });
    // Un tour complet passe devant chaque machine allumée une seule fois.
    const allumees = etat.lieux[lieu].emplacements.flatMap((e, i) => (e.machine?.marche ? [i] : []));
    const tour = suite.filter((s) => s.faire === 'verifier').slice(0, allumees.length).map((s) => s.rang);
    assert.deepEqual(tour.sort((a, b) => a - b), allumees);
  }
});

test('à la maintenance sans machine allumée, il attend dans son coin et ne monte rien', () => {
  const p = monde({ robots: 1 });
  p.robots.regler('boulon', { role: 'maintenance' });
  p.commanderPack('appart', CONFIG.packs[0], false);
  vivre(p, 50);
  assert.equal(p.combien('robot-geste'), 0);
  assert.equal(p.robots.vie('boulon').tache.faire, 'attendre');
  assert.equal(p.robots.confie('appart'), false, 'la consigne s’adresse au joueur');
});

test('éteint, un robot finit son geste, pose ce qu’il tient et s’arrête dans son coin ; rallumé, il repart', () => {
  const p = monde({ robots: 1 });
  const { robots } = p;
  const vie = robots.vie('boulon');
  p.commanderPack('appart', CONFIG.packs[1], false);
  const avant = inventaire(p);
  vivre(p, 60, { fini: () => robots.robot('boulon').main?.type && vie.t === 0 });
  assert.ok(robots.basculer('boulon'));
  assert.deepEqual([robots.robot('boulon').actif, robots.debout(), robots.confie('appart'), robots.signe()], [false, 0, false, false]);
  vivre(p, 15);
  assert.equal(robots.robot('boulon').main, null, 'il a posé la pièce');
  assert.equal(inventaire(p), avant);
  const { faire, loisir, point } = vie.tache;
  assert.deepEqual([faire, loisir, vie.allure], ['eteint', true, 0]);
  assert.ok(ecart(vie, point) < 0.05);
  // Il ne bouge plus d'un cheveu, sauf si on le renverse : il se relève, et reste éteint.
  const { t } = vie;
  vivre(p, 20);
  assert.ok(vie.t > t + 19, 'toujours la même tâche');
  robots.renverser('boulon', 1.5);
  vivre(p, 12);
  assert.deepEqual([vie.ko, vie.tache.faire], [0, 'eteint']);
  assert.equal(p.machines('appart').length <= 1 && enMarche(p, 'appart'), 0);
  assert.ok(robots.basculer('boulon'));
  vivre(p, 60, { fini: () => enMarche(p, 'appart') === 1 });
  assert.equal(enMarche(p, 'appart'), 1);
  assert.equal(robots.basculer('boulon', true), false, 'déjà allumé');
});

test('chacun son travail : « contrats » ne fait que signer, « montage » ne signe jamais', () => {
  const p = monde({ robots: 2 });
  p.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein(3));
  p.robots.regler('boulon', { role: 'contrats' });
  p.robots.regler('rivet', { role: 'montage' });
  p.commanderPack('appart', CONFIG.packs[0], false);
  p.etat.contrats.offres = [{ id: 1, client: 1, part: 40, heures: 2, marge: 2, paie: 500, reste: 12, lu: false }];
  vivre(p, 80, { fini: () => enMarche(p, 'appart') === 2 });
  assert.equal(enMarche(p, 'appart'), 2);
  assert.deepEqual(p.etat.robots.map((r) => r.bilan), [{ montes: 0, contrats: 1 }, { montes: 1, contrats: 0 }]);
  const { ordi } = OBJETS.appart;
  assert.ok(ecart(p.robots.vie('boulon'), ordi) < 1.6, 'il patiente près du laptop');
});

test('un robot seul monte un PC de A à Z chez lui, puis part monter une tour au hangar', () => {
  const p = monde({ robots: 1, lieux: ['petitHangar'] });
  p.commanderPack('appart', CONFIG.packs[2], false);
  const avant = inventaire(p);
  vivre(p, 90, { fini: () => enMarche(p, 'appart') === 1 });
  const duree = p.etat.temps - CONFIG.livraison.delai;
  assert.equal(enMarche(p, 'appart'), 1);
  assert.ok(duree < 40, `${duree.toFixed(0)} s pour monter un PC`);
  assert.equal(inventaire(p), avant, 'rien ne manque');
  assert.deepEqual([p.etat.pieces.length, p.etat.colis.length], [0, 0]);
  assert.deepEqual(p.journal.filter((s) => s.signal === 'cable').map((s) => [s.cable, s.par]), [['courant', 'boulon'], ['reseau', 'boulon']]);
  assert.ok(p.journal.filter((s) => ['monte', 'piece-prise', 'colis-pris', 'allumage'].includes(s.signal)).every((s) => s.par === 'boulon'), 'les signaux disent qui');

  p.commanderTour('petitHangar', CONFIG.packsTour[0]);
  vivre(p, 120, { fini: () => enMarche(p, 'petitHangar') === 1 });
  assert.equal(enMarche(p, 'petitHangar'), 1);
  const { de, vers } = p.journal.find((s) => s.signal === 'robot-voyage');
  assert.deepEqual([de, vers], ['appart', 'petitHangar']);
  const [m] = p.machines('petitHangar');
  assert.equal(m.palettes.reduce((s, q) => s + q.gpu.length, 0), 16, 'les seize cartes sont en place');
  assert.deepEqual(p.etat.robots[0].bilan, { montes: 2, contrats: 0 });
  assert.equal(p.combien('refus'), 0);
});

test('un PC livré déjà monté se pose, se branche et s’allume', () => {
  const p = monde({ robots: 1 });
  p.commanderPack('appart', CONFIG.packs[1], true);
  vivre(p, 60, { fini: () => enMarche(p, 'appart') === 1 });
  assert.equal(enMarche(p, 'appart'), 1);
});

test('trois robots, trois machines : ils se partagent les chantiers sans se voler ni mélanger une pièce, dans tous les lieux', () => {
  for (const lieu of Object.keys(CONFIG.lieux)) {
    const p = monde({ robots: 3, lieu, lieux: lieu === 'appart' ? [] : [lieu] });
    for (const i of [0, 1, 2]) if (lieu === 'appart') p.commanderPack(lieu, CONFIG.packs[i + 1], false); else p.commanderTour(lieu, CONFIG.packsTour[i]);
    const avant = inventaire(p);
    vivre(p, 120, {
      fini: () => enMarche(p, lieu) === 3,
      chaque: () => {
        for (const rang of [0, 1, 2]) assert.ok(p.etat.robots.filter((r) => r.chantier === rang).length <= (lieu === 'appart' ? 2 : 3), 'on ne se marche pas dessus');
      },
    });
    assert.equal(enMarche(p, lieu), 3, lieu);
    assert.ok(p.etat.temps < 80, `${lieu} : ${p.etat.temps.toFixed(0)} s`);
    assert.equal(inventaire(p), avant);
    assert.equal(p.etat.robots.reduce((s, r) => s + r.bilan.montes, 0), 3);
    // Les pièces de chaque pack sont restées ensemble : rien n'a été mélangé.
    if (lieu === 'appart') for (const m of p.machines(lieu)) assert.ok(CONFIG.packs.some(({ pieces: { carteGraphique, ...pieces } }) => m.gpu[0] === carteGraphique && Object.entries(pieces).every(([t, n]) => m.pieces[t] === n)));
  }
});

test('contrats : le meilleur qui tient, un seul à la fois, devant l’ordinateur', () => {
  const p = monde({ robots: 3 });
  p.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein(3));
  const offre = (id, part, paie) => ({ id, client: 1, part, heures: 2, marge: 2, paie, reste: 12, lu: false });
  p.etat.contrats.offres = [offre(1, 60, 500), offre(2, 40, 900), offre(3, 30, 100)];
  p.etat.contrats.offres.forEach((o, i) => { o.marge = [2, 5, 1.5][i]; });
  vivre(p, 25, { chaque: () => assert.ok(vies(p).filter((v) => v.tache?.faire === 'contrat').length <= 1) });
  const pris = p.journal.filter((s) => s.signal === 'contrat-accepte');
  assert.equal(pris[0].contrat.id, 2, 'le mieux payé d’abord');
  assert.ok(pris.every((s) => NOMS.includes(s.par)));
  assert.ok(p.partReservee() <= CONFIG.contrats.partMax);
  assert.equal(p.etat.robots.reduce((s, r) => s + r.bilan.contrats, 0), pris.length);
});

test('un robot mis par terre au milieu de n’importe quel geste ne perd rien, et tout reprend', () => {
  const gestes = [['appart', 'chercher'], ['appart', 'apporter'], ['appart', 'ouvrir'], ['appart', 'prendre'], ['appart', 'monter'], ['appart', 'cable'], ['appart', 'brancher'], ['appart', 'allumer'],
    ['petitHangar', 'apporter'], ['petitHangar', 'monter'], ['petitHangar', 'brancher']];
  for (const [lieu, faire] of gestes) {
    for (const agi of [false, true]) {
      const p = monde({ robots: 1, lieu, lieux: lieu === 'appart' ? [] : [lieu] });
      if (lieu === 'appart') p.commanderPack(lieu, CONFIG.packs[1], false);
      else p.commanderTour(lieu, CONFIG.packsTour[0]);
      const avant = inventaire(p);
      const vie = p.robots.vie('boulon');
      vivre(p, 90, { fini: () => vie.tache?.faire === faire && vie.t > 0 && vie.agi === agi });
      assert.equal(vie.tache?.faire, faire, `${lieu} ${faire}`);
      assert.ok(p.robots.renverser('boulon', 3));
      assert.equal(inventaire(p), avant, `${faire} : rien de perdu`);
      assert.deepEqual([p.robots.robot('boulon').main, vie.tache, vie.ko, p.robots.debout()], [null, null, 3, 0]);
      // La physique l'envoie un peu plus loin, même contre un meuble.
      p.robots.placer('boulon', { x: vie.x + 0.8, z: vie.z + 0.5 });
      vivre(p, 60, { fini: () => enMarche(p, lieu) === 1 });
      assert.equal(enMarche(p, lieu), 1, `${lieu} ${faire} : il a fini son travail`);
      assert.equal(inventaire(p), avant);
      assert.equal(p.combien('robot-ko'), 1);
    }
  }
});

test('un autre coup pendant qu’il est par terre le garde par terre, et on ne frappe pas un absent', () => {
  const p = monde({ robots: 1, lieux: ['petitHangar'] });
  p.robots.renverser('boulon', 2);
  p.avancer(1);
  p.robots.renverser('boulon', 0.5);
  assert.ok(Math.abs(p.robots.vie('boulon').ko - 1) < 0.01, 'le plus long des deux');
  p.robots.renverser('boulon', 4);
  assert.equal(p.robots.vie('boulon').ko, 4);
  vivre(p, 4.5);
  p.robots.regler('boulon', { poste: 'petitHangar' });
  vivre(p, 20, { fini: () => p.robots.vie('boulon').absent > 0 });
  assert.equal(p.robots.renverser('boulon', 3), false);
});

test('il va où on l’envoie, y reste, puis repart où l’on a besoin de lui', () => {
  const p = monde({ robots: 1, lieux: ['petitHangar'] });
  assert.ok(p.robots.regler('boulon', { poste: 'petitHangar' }));
  vivre(p, 30, { fini: () => p.robots.robot('boulon').lieu === 'petitHangar' && !p.robots.vie('boulon').absent });
  const [voyage] = p.journal.filter((s) => s.signal === 'robot-voyage');
  assert.ok(p.etat.temps - voyage.temps >= CONFIG.robots.voyage[0] && p.etat.temps - voyage.temps <= CONFIG.robots.voyage[1] + 0.1);
  p.commanderPack('appart', CONFIG.packs[0], false);
  vivre(p, 60);
  assert.equal(enMarche(p, 'appart'), 0, 'on lui a dit de rester');
  p.robots.regler('boulon', { poste: null });
  vivre(p, 80, { fini: () => enMarche(p, 'appart') === 1 });
  assert.equal(enMarche(p, 'appart'), 1);
});

test('il respecte ce que fait le joueur', () => {
  const p = monde({ robots: 2 });
  const [e0, e1] = p.etat.lieux.appart.emplacements;
  e0.machine = tourne(pcPlein());
  e1.machine = tourne(pcPlein());
  // Éteint exprès : on n'y touche pas. Il coupe le bon.
  p.eteindre('appart', 1);
  // Une pièce qu'il vient de poser attend quatre secondes.
  p.poserPiece({ type: 'boitier', niveau: 2, qte: 1 }, { x: 0.4, y: 3.2, z: -10.4, cap: 0 });
  vivre(p, CONFIG.robots.respect - 0.2);
  assert.equal(p.combien('piece-prise'), 0);
  // Un PC monté posé par terre est à lui. Et une meilleure carte ne remplace jamais l'ancienne.
  p.poserColis([{ pc: pcPlein(2) }], { x: -1.2, y: 3.2, z: -10.6, cap: 0, nu: true });
  p.poserPiece({ type: 'carteGraphique', niveau: 4, qte: 1 }, { x: 1.4, y: 3.2, z: -10.2, cap: 0 });
  vivre(p, 30);
  assert.equal(p.combien('piece-prise'), 1, 'seulement le boîtier');
  assert.equal(p.combien('colis-pris'), 0);
  assert.deepEqual([e0.machine.gpu, e1.machine.marche], [[0], false]);
  assert.equal(p.etat.pieces.length, 1);
  assert.deepEqual(p.robots.blocages.get('appart')?.raison, 'pieces', 'il manque des pièces pour finir ce boîtier');
  // Rallumé par le joueur, puis coupé par une panne de place : rien ne bouge non plus.
  assert.ok(p.allumer('appart', 1));
});

test('il laisse au joueur la machine qu’il est en train de monter', () => {
  const p = monde({ robots: 1 });
  p.etat.main = { type: 'boitier', niveau: 0, qte: 1 };
  p.monter('appart', 0);
  p.etat.pieces.push({ id: 900, type: 'carteMere', niveau: 0, qte: 1, x: 0.3, y: 3.2, z: -11.2, cap: 0 });
  vivre(p, CONFIG.robots.politesse - 0.5);
  assert.equal(p.combien('piece-prise'), 0);
  vivre(p, 6);
  assert.equal(p.combien('monte'), 2, 'le joueur a laissé tomber : le robot continue');
});

test('les autres colis sont rentrés près de la porte, sans être ouverts', () => {
  const p = monde({ robots: 1 });
  p.commanderDeco('fauteuil');
  p.adopter('caramel');
  p.commanderDeco('cactus');
  vivre(p, 70);
  assert.equal(p.etat.colis.length, 3);
  for (const c of p.etat.colis) {
    assert.ok(dansAppart(c), 'à l’intérieur');
    assert.ok(!(c.x > PASSAGE[0] && c.z < PASSAGE[3]), 'pas dans le passage');
  }
  assert.equal(p.combien('robot-geste'), 6, 'trois fois prendre, trois fois poser');
  assert.deepEqual(p.etat.pieces, []);
});

test('il manque du courant, une place ou une pièce : il le dit une fois, et la consigne reprend la main', () => {
  const p = monde({ robots: 1, lieux: ['petitHangar'], lieu: 'petitHangar' });
  p.etat.lieux.petitHangar.electricite = 0;
  p.etat.lieux.petitHangar.emplacements[0].machine = tourne(tourPleine(CONFIG.packsTour[0]));
  assert.ok(p.robots.confie('petitHangar'));
  p.commanderTour('petitHangar', CONFIG.packsTour[0]);
  vivre(p, 80);
  const bloques = p.journal.filter((s) => s.signal === 'robot-bloque');
  assert.deepEqual(bloques.map((s) => [s.lieu, s.raison, s.rang]), [['petitHangar', 'courant', 1]]);
  assert.equal(p.robots.confie('petitHangar'), false);
  assert.equal(p.combien('disjoncte'), 0, 'il n’essaie pas pour voir');
  // Une pièce qui manque : on ne crie pas si elle est par terre, en route ou dans les mains du joueur.
  const q = monde({ robots: 1 });
  q.etat.lieux.appart.emplacements[0].machine = Object.assign(nouveauPC(0), { pieces: { ...pcPlein().pieces } });
  q.etat.main = { type: 'carteGraphique', niveau: 0, qte: 1 };
  vivre(q, 5);
  q.poserPiece(q.viderMain(), { x: 0, y: 3.2, z: -10.2, cap: 0 });
  vivre(q, 2);
  assert.equal(q.combien('robot-bloque'), 0);
  q.etat.pieces = [];
  vivre(q, 5);
  assert.deepEqual(q.journal.filter((s) => s.signal === 'robot-bloque').map((s) => [s.raison, s.type]), [['pieces', 'carteGraphique']]);
  p.etat.lieux.petitHangar.electricite = 1;
  vivre(p, 10, { fini: () => enMarche(p, 'petitHangar') === 2 });
  assert.equal(enMarche(p, 'petitHangar'), 2, 'dès que le courant suffit, il l’allume');
});

/* Le rôle « Agrandir » */

/** Les achats de l'équipe, dans l'ordre. */
const achats = (p) => p.journal.filter((s) => s.signal === 'robot-achat').map((s) => s.achat);

test('agrandir : un seul plan pour toute l’équipe, une commande à la fois, dès que l’argent suffit', () => {
  const p = monde({ robots: 3, role: 'agrandir', argent: 600, ouvert: 1, courant: 0 });
  p.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein());
  vivre(p, 3);
  const { plan } = p.robots;
  assert.deepEqual(Object.keys(plan).sort(), ['articles', 'but', 'cout', 'etape', 'lieu', 'rang']);
  assert.ok(plan.etape === 'economiser' ? plan.cout > p.etat.argent : achats(p).length || plan.cout <= p.etat.argent);
  // Il ne dépense que pour des machines, des emplacements, du courant ou un lieu.
  const avant = p.etat.robots.length;
  p.etat.argent = 60000;
  let seuls = 0;
  vivre(p, 240, { chaque: () => { seuls = Math.max(seuls, vies(p).filter((v) => v.tache?.faire === 'commander').length); } });
  assert.equal(seuls, 1, 'un seul passe la commande');
  assert.ok(achats(p).length > 4);
  for (const { but, articles } of achats(p)) {
    assert.ok(['machine', 'finir', 'ameliorer', 'emplacement', 'electricite', 'lieu'].includes(but));
    assert.ok(articles.every((a) => a.type && a.qte > 0 && a.pour));
  }
  assert.deepEqual([p.etat.robots.length, p.etat.deco.length, p.etat.chats.length], [avant, 0, 0]);
  assert.equal(p.etat.equipe.achats.length, 3, 'la page garde les trois derniers');
  assert.equal(p.combien('refus') + p.combien('disjoncte'), 0);
  assert.equal(p.combien('robot-bloque'), 0, 'ce qui manque, ils l’achètent');
  // Sans personne à ce poste, plus de plan ni d'achat.
  for (const { id } of p.etat.robots) p.robots.regler(id, { role: 'montage' });
  assert.equal(p.robots.plan, null);
  const n = achats(p).length;
  p.etat.argent = 1e6;
  vivre(p, 60);
  assert.equal(achats(p).length, n);
});

test('agrandir : partis de rien, ils ouvrent les emplacements, suivent pour le courant, puis achètent un hangar', () => {
  const p = new Map([1, 2].map((n) => {
    const m = monde({ robots: n, role: 'agrandir', argent: 900, ouvert: 1, courant: 0 });
    m.etat.contrats.prochain = 6;
    vivre(m, 1500, { fini: () => enMarche(m, 'petitHangar') > 0 });
    return [n, m];
  })).get(2);
  const buts = new Set(achats(p).map((a) => a.but));
  for (const but of ['machine', 'emplacement', 'electricite', 'lieu']) assert.ok(buts.has(but), but);
  assert.equal(p.combien('lieu-achete'), 1);
  assert.equal(enMarche(p, 'appart'), CONFIG.lieux.appart.emplacements.length, 'l’appartement est plein avant de déménager');
  assert.ok(enMarche(p, 'petitHangar') > 0, `une première tour en ${(p.etat.temps / 60).toFixed(0)} min`);
  const voyages = p.journal.filter((s) => s.signal === 'robot-voyage' && s.vers === 'petitHangar');
  assert.deepEqual(new Set(voyages.map((v) => v.id)).size, 2, 'ils y vont tous les deux');
  assert.ok(Math.abs(voyages[1].temps - voyages[0].temps) < 12, 'ensemble');
  assert.equal(p.combien('refus') + p.combien('disjoncte'), 0);
});

test('agrandir à deux ou trois : on se partage les cartons et les gestes, et ça va plus vite', () => {
  /** Une tour commandée par l'équipe, et une seule. Renvoie la durée du colis livré à la tour allumée. */
  const monterTour = (n) => {
    const p = monde({ robots: n, role: 'agrandir', lieu: 'moyenHangar', lieux: ['moyenHangar'], ouvert: 1 });
    for (const { id } of p.etat.robots) p.robots.regler(id, { poste: 'moyenHangar' });
    p.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein(3));
    p.etat.argent = 350000;
    vivre(p, 60, { fini: () => p.etat.enRoute.length > 0 });
    const [achat] = achats(p);
    assert.equal(achat.but, 'machine');
    assert.equal(p.etat.enRoute.length, Math.min(3, n), 'autant de cartons que de bras');
    p.etat.argent = 0;
    const avant = inventaire(p);
    vivre(p, 80, { fini: () => p.etat.colis.length > 0 });
    const debut = p.etat.temps;
    vivre(p, 60, { fini: () => enMarche(p, 'moyenHangar') === 1 });
    assert.equal(enMarche(p, 'moyenHangar'), 1);
    assert.equal(inventaire(p), avant, 'rien ne manque');
    const qui = (signal) => p.journal.filter((s) => s.signal === signal && s.par).map((s) => s.par);
    return { duree: p.etat.temps - debut, monte: new Set(qui('monte')).size, branche: qui('cable')[0], allume: qui('allumage')[0] };
  };
  const [un, deux, trois] = [1, 2, 3].map(monterTour);
  assert.ok(deux.duree < un.duree * 0.82, `à deux : ${deux.duree.toFixed(1)} s, seul : ${un.duree.toFixed(1)} s`);
  assert.ok(trois.duree < un.duree * 0.82, `à trois : ${trois.duree.toFixed(1)} s`);
  assert.deepEqual([un.monte, deux.monte, trois.monte], [1, 2, 3], 'chacun a apporté sa part');
  for (const e of [deux, trois]) assert.notEqual(e.branche, e.allume, 'l’un branche, l’autre allume');
});

test('« tout » et « montage » aident l’équipe à monter, sans rien acheter', () => {
  const p = monde({ robots: 3, role: 'agrandir', lieu: 'moyenHangar', lieux: ['moyenHangar'], ouvert: 2, argent: 700000 });
  p.robots.regler('rivet', { role: 'tout' });
  p.robots.regler('ressort', { role: 'montage' });
  p.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein(3));
  vivre(p, 150);
  assert.ok(achats(p).length > 1);
  assert.deepEqual([...new Set(p.journal.filter((s) => s.signal === 'robot-achat').map((s) => s.id))], ['boulon']);
  const monteurs = new Set(p.journal.filter((s) => s.signal === 'monte').map((s) => s.par));
  assert.ok(monteurs.size === 3, `ont monté : ${[...monteurs]}`);
});

test('« Garder de côté » : jamais un euro sous la part du joueur, et elle grossit avec ce qui rentre', () => {
  for (const part of [0.25, 0.5]) {
    const p = monde({ robots: 2, role: 'agrandir', argent: 20000, ouvert: 1, courant: 0 });
    p.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein(3));
    p.etat.contrats.prochain = 6;
    p.robots.garder(part);
    assert.equal(p.etat.equipe.cote, 20000 * part);
    let avant = p.etat.argent;
    p.sur('robot-achat', () => assert.ok(p.etat.argent >= avant * part - 1e-6, `il restait ${p.etat.argent} sur ${avant}`));
    let gagne = p.etat.stats.gagne;
    vivre(p, 400, {
      chaque: () => {
        const { argent, equipe, stats } = p.etat;
        assert.ok(argent >= equipe.cote - 1e-6, 'l’argent mis de côté est là');
        assert.ok(equipe.cote >= 20000 * part - 1e-6 && stats.gagne >= gagne);
        [avant, gagne] = [argent, stats.gagne];
      },
    });
    assert.ok(achats(p).length > 3);
    assert.ok(Math.abs(p.etat.equipe.cote - (20000 + p.etat.stats.gagne) * part) < 1, 'une part de chaque euro gagné');
    // Le joueur se sert d'abord dans ce qu'il a mis de côté.
    const { cote } = p.etat.equipe;
    p.payer(1000);
    assert.equal(p.etat.equipe.cote, cote - 1000);
    p.payer(p.etat.argent);
    assert.equal(p.etat.equipe.cote, 0);
  }
});

test('de bien meilleures cartes remplacent les plus faibles, et les anciennes sont revendues au prix de reprise', () => {
  // Une tour allumée : les cartes changent sans l'éteindre.
  const p = monde({ robots: 2, role: 'agrandir', lieu: 'petitHangar', lieux: ['petitHangar'], ouvert: 1, argent: 0 });
  for (const { id } of p.etat.robots) p.robots.regler(id, { poste: 'petitHangar' });
  const { emplacements } = p.etat.lieux.petitHangar;
  for (const e of emplacements) Object.assign(e, { ouvert: true, machine: tourne(tourPleine({ tour: 3, palette: 3, carte: 0 })) });
  p.etat.argent = 40000;
  let eteintes = 0;
  vivre(p, 90, { fini: () => p.combien('recyclage') > 0, chaque: () => { eteintes += emplacements.filter((e) => !e.machine.marche).length; } });
  const [{ but, rang, articles: [{ type, niveau, qte }] }] = achats(p);
  assert.equal(but, 'ameliorer');
  const cartes = () => emplacements[rang].machine.palettes.flatMap((q) => q.gpu);
  assert.equal(type, 'carteGraphique');
  const { modeles } = CONFIG.pieces.carteGraphique;
  assert.ok(modeles[niveau].tf >= modeles[0].tf * CONFIG.robots.mieux, 'nettement plus puissante');
  assert.equal(cartes().filter((n) => n === niveau).length, qte);
  assert.equal(p.journal.find((s) => s.signal === 'recyclage').valeur, Math.floor(qte * modeles[0].prix * CONFIG.reprise));
  assert.equal(eteintes, 0, 'elle n’a jamais cessé de tourner');
  // Un PC : l'ancienne carte passe par ses mains, puis au bac.
  const q = monde({ robots: 1, role: 'agrandir', argent: 1300 });
  // L'établi est plein : il ne reste qu'à améliorer.
  for (const e of q.etat.lieux.appart.emplacements) e.machine = tourne(pcPlein());
  q.robots.regler('boulon', { poste: 'appart' });
  vivre(q, 120, { fini: () => q.combien('recyclage') > 0 && !q.etat.pieces.length && !q.etat.robots[0].main });
  const m = q.machines('appart').find(({ gpu }) => gpu[0] !== 0);
  assert.ok(modeles[m.gpu[0]].tf >= modeles[0].tf * CONFIG.robots.mieux);
  assert.equal(q.journal.find((s) => s.signal === 'recyclage').valeur, Math.floor(modeles[0].prix * CONFIG.reprise));
  assert.ok(m.marche && !q.etat.pieces.length);
});

test('rien ne les bloque : sans argent à mi-chemin, colis pris de vitesse, rôle changé en route', () => {
  // Plus un sou, et la moitié des pièces ont disparu : dès que l'argent revient, ils rachètent juste ce qui manque.
  const p = monde({ robots: 2, role: 'agrandir', ouvert: 1, courant: 0, argent: 900 });
  vivre(p, 60, { fini: () => p.machines('appart').length > 0 });
  p.etat.argent = 0;
  p.etat.pieces = p.etat.pieces.filter((x) => !['processeur', 'carteGraphique'].includes(x.type));
  for (const r of p.etat.robots) if (['processeur', 'carteGraphique'].includes(r.main?.type)) r.main = null;
  vivre(p, 150, { fini: () => enMarche(p, 'appart') === 1 });
  assert.equal(enMarche(p, 'appart'), 1, 'un virement suffit pour repartir');
  const finir = achats(p).find((a) => a.but === 'finir');
  assert.deepEqual(finir.articles.map((a) => a.type).sort(), ['carteGraphique', 'processeur']);
  // Le joueur remplit la place avant eux : le carton sert ailleurs ou repart au bac, et personne ne reste planté.
  const q = monde({ robots: 2, role: 'agrandir', lieu: 'petitHangar', lieux: ['petitHangar'], ouvert: 1, argent: 60000 });
  for (const { id } of q.etat.robots) q.robots.regler(id, { poste: 'petitHangar' });
  q.etat.lieux.appart.emplacements[0].machine = tourne(pcPlein(3));
  vivre(q, 40, { fini: () => q.etat.enRoute.length > 0 });
  q.etat.lieux.petitHangar.emplacements.forEach((x, i) => { x.ouvert = true; if (i !== 5) x.machine = tourne(tourPleine({ tour: 3, palette: 3, carte: 13 })); });
  q.etat.lieux.petitHangar.emplacements[5].machine = tourne(tourPleine({ tour: 3, palette: 3, carte: 13 }));
  q.etat.argent = 0;
  vivre(q, 90);
  assert.deepEqual([q.etat.colis.length, q.etat.pieces.length, q.etat.robots.filter((r) => r.main).length], [0, 0, 0], 'tout est reparti au bac');
  assert.ok(q.combien('recyclage') > 0);
  // Ils passent à « montage » alors que la commande arrive : ils la montent quand même.
  const r = monde({ robots: 2, role: 'agrandir', ouvert: 1, courant: 0, argent: 900 });
  vivre(r, 30, { fini: () => r.etat.enRoute.length > 0 });
  for (const { id } of r.etat.robots) r.robots.regler(id, { role: 'montage' });
  vivre(r, 70, { fini: () => enMarche(r, 'appart') === 1 });
  assert.equal(enMarche(r, 'appart'), 1);
});

test('un emplacement ouvert qu’on ne pourra jamais alimenter n’empêche pas d’acheter le lieu suivant', () => {
  const p = monde({ robots: 2, role: 'agrandir', lieu: 'petitHangar', lieux: ['petitHangar'], argent: 5e5 });
  const { appart, petitHangar } = p.etat.lieux;
  for (const e of appart.emplacements) e.machine = tourne(Object.assign(pcPlein(4), { pieces: { ...pcPlein(4).pieces, boitier: 3 }, gpu: [11, 11] }));
  // Tout le courant du tableau, au maximum, est pris par les premières tours : le dernier emplacement restera vide.
  const pleine = tourPleine(CONFIG.packsTour.at(-1));
  petitHangar.emplacements[0].machine = tourne(pleine);
  const { emplacements } = petitHangar;
  let i = 1;
  while (p.capacite('petitHangar') - p.charge('petitHangar') > 300 && i < emplacements.length - 1) {
    const reste = p.capacite('petitHangar') - p.charge('petitHangar');
    const m = structuredClone(pleine);
    // Une tour à la mesure de ce qui reste.
    while (watts(m) > reste) {
      const q = m.palettes.findLast(Boolean);
      if (q.gpu.length) q.gpu.pop();
      else m.palettes[m.palettes.lastIndexOf(q)] = null;
      if (!m.palettes.some(Boolean)) break;
    }
    if (!m.palettes.some((q) => q?.gpu.length)) break;
    emplacements[i].machine = tourne(m);
    i += 1;
  }
  for (const e of emplacements.slice(i)) e.ouvert = true;
  assert.ok(emplacements.some((e) => e.ouvert && !e.machine), 'il reste une place vide');
  p.etat.contrats.prochain = 6;
  vivre(p, 240, { fini: () => p.combien('lieu-achete') > 0 });
  assert.ok(p.combien('lieu-achete') > 0, `toujours bloqués sur : ${JSON.stringify(p.robots.plan)}`);
});

test('une carte hors de portée n’arrête jamais l’équipe : elle achète ce qui avance tout de suite', () => {
  const { modeles } = CONFIG.pieces.carteGraphique;
  const chere = Math.max(...modeles.map((m) => m.prix));
  for (const argent of [20000, 300000]) {
    const p = monde({ robots: 2, role: 'agrandir', lieu: 'petitHangar', lieux: ['petitHangar'], ouvert: 3, argent, courant: 1 });
    for (const e of p.etat.lieux.appart.emplacements.slice(0, 3)) e.machine = tourne(pcPlein(3));
    p.etat.lieux.petitHangar.emplacements[0].machine = tourne(tourPleine(CONFIG.packsTour[0]));
    p.etat.contrats.prochain = 6;
    let long = 0;
    vivre(p, 600, { chaque: () => { if (p.robots.plan) long = Math.max(long, p.robots.attente()); } });
    assert.ok(achats(p).length >= 4, `${achats(p).length} achats en dix minutes`);
    assert.ok(long < 900, `jusqu’à ${(long / 60).toFixed(0)} min d’attente annoncées`);
    assert.ok(achats(p).every((x) => x.cout < chere), 'rien d’insensé');
  }
});

test('un lieu neuf tourne vite, et les robots se répartissent entre les lieux', () => {
  // Beaucoup d'argent, des tours faibles partout : il y a sans cesse du travail dans les premiers lieux de la liste.
  for (const n of [1, 3]) {
    const p = monde({ robots: n, role: 'agrandir', lieu: 'petitHangar', lieux: ['petitHangar', 'moyenHangar', 'grandHangar'], argent: 6e7 });
    for (const [id, l] of Object.entries(p.etat.lieux)) if (l.achete) for (const e of l.emplacements) e.machine = id === 'appart' ? tourne(pcPlein(0)) : tourne(tourPleine({ tour: 0, palette: 0, carte: 0 }));
    p.etat.contrats.prochain = 1e6;
    const vus = new Set();
    vivre(p, 900, { fini: () => enMarche(p, 'remise') > 0, chaque: () => { for (const v of vies(p)) vus.add(v.lieu); } });
    const achat = p.journal.find((s) => s.signal === 'lieu-achete' && s.lieu === 'remise');
    assert.ok(achat, 'la remise est achetée');
    assert.ok(enMarche(p, 'remise') > 0 && p.etat.temps - achat.temps < 240, `première tour ${((p.etat.temps - achat.temps) / 60).toFixed(1)} min après l’achat, à ${n}`);
    if (n > 1) assert.ok(vus.size > 1, `présents : ${[...vus]}`);
  }
});

test('le catalogue peut grandir dans n’importe quel ordre : le plan compare les cartes, pas leur rang', () => {
  const { modeles } = CONFIG.pieces.carteGraphique;
  const n = modeles.length;
  // Une affaire en or tout au bout, et une ruine juste après.
  modeles.push({ nom: 'Perle', prix: 900, tf: 60, watts: 200 }, { nom: 'Ruine', prix: 90000, tf: 61, watts: 200 });
  try {
    const p = monde({ robots: 1, role: 'agrandir', ouvert: 1, argent: 950 });
    p.etat.lieux.appart.emplacements[0].machine = tourne({ ...pcPlein(2), gpu: [8] });
    p.robots.prevoir();
    assert.deepEqual([p.robots.plan.but, p.robots.plan.articles.map((a) => a.niveau)], ['ameliorer', [n]]);
  } finally {
    modeles.length = n;
  }
});

test('le courant en plus que donne le cerveau compte dans leurs plans', () => {
  const { jus } = CONFIG.cerveau.branches;
  // Trois tours et un bout de quatrième prennent presque tout : sans lui, il faut d'abord un palier électrique.
  const but = (niveau) => {
    const p = monde({ robots: 1, role: 'agrandir', lieu: 'petitHangar', lieux: ['petitHangar'], courant: 0 });
    p.etat.cerveau.jus = niveau;
    p.robots.regler('boulon', { poste: 'petitHangar' });
    p.etat.argent = 60000;
    p.etat.lieux.petitHangar.emplacements.forEach((e, i) => {
      const m = tourPleine({ tour: 0, palette: 0, carte: 0 });
      if (i === 3) m.palettes.fill(null, 1);
      if (i < 4) e.machine = tourne(m);
    });
    p.robots.prevoir();
    assert.equal(p.capacite('petitHangar', 1), Math.round(CONFIG.lieux.petitHangar.electricite[1].watts * (1 + (jus.effets[niveau - 1] ?? 0))));
    return p.robots.plan.but;
  };
  assert.equal(but(0), 'electricite');
  assert.notEqual(but(jus.effets.length), 'electricite');
});

test('entrain : ils marchent et travaillent tant de fois plus vite', () => {
  const duree = (entrain) => {
    const p = monde({ robots: 1 });
    p.robots.entrain = entrain;
    p.commanderPack('appart', CONFIG.packs[0], false);
    vivre(p, 90, { fini: () => enMarche(p, 'appart') === 1 });
    return p.etat.temps - CONFIG.livraison.delai;
  };
  assert.equal(monde().robots.entrain, 1);
  const [normal, vite] = [duree(1), duree(1.5)];
  assert.ok(vite < normal / 1.25, `${vite.toFixed(1)} s contre ${normal.toFixed(1)} s`);
});

test('une partie relue à n’importe quel moment reprend où elle en était', () => {
  let p = monde({ robots: 2, lieux: ['petitHangar'] });
  p.commanderPack('appart', CONFIG.packs[2], false);
  p.commanderPack('appart', CONFIG.packs[1], false);
  p.commanderTour('petitHangar', CONFIG.packsTour[0]);
  p.acheterRobot('petitHangar');
  const avant = inventaire(p);
  for (let i = 0; i < 70; i += 1) {
    vivre(p, 3 + (i % 7) * 0.6);
    const brut = JSON.parse(JSON.stringify(p.etat));
    const relu = restaurerEtat(brut);
    assert.ok(relu, 'la sauvegarde est valable');
    assert.deepEqual(JSON.parse(JSON.stringify(relu)), brut, 'rien ne change en la relisant');
    p = monde({ etat: relu });
    assert.equal(inventaire(p), avant);
  }
  assert.deepEqual([enMarche(p, 'appart'), enMarche(p, 'petitHangar')], [2, 1]);
  assert.equal(p.etat.robots.length, 3);
});

test('une ancienne partie, ou des robots abîmés, ne bloquent rien', () => {
  const ancienne = JSON.parse(JSON.stringify(nouvelEtat()));
  delete ancienne.robots;
  delete ancienne.equipe;
  const e = restaurerEtat(ancienne);
  assert.deepEqual([e.robots, e.equipe], [[], { garder: 0, cote: 0, achats: [], vu: false }]);
  const abimee = JSON.parse(JSON.stringify(nouvelEtat()));
  abimee.robots = [{ id: 'boulon', lieu: 'lune', poste: 'petitHangar', main: { type: 'inconnu' }, chantier: 99, bilan: null }, { id: 'boulon' }, { id: 'robocop' }, null, 7, { id: 'rivet', lieu: 'appart', main: { cable: 'courant' }, chantier: 2, bilan: { montes: 3, contrats: -1 } }];
  assert.deepEqual(restaurerEtat(abimee).robots, [
    { id: 'boulon', lieu: 'appart', actif: true, role: 'tout', poste: null, main: null, chantier: null, bilan: { montes: 0, contrats: 0 } },
    { id: 'rivet', lieu: 'appart', actif: true, role: 'tout', poste: null, main: { cable: 'courant' }, chantier: 2, bilan: { montes: 3, contrats: 0 } },
  ], 'sans « actif » ni « role » : allumés, et ils font tout');
  // Réglages impossibles : deux à la maintenance du même lieu, ou « partout ».
  const r = (id, reglages) => ({ id, lieu: 'appart', poste: null, main: null, chantier: null, bilan: {}, ...reglages });
  abimee.robots = [r('boulon', { role: 'maintenance', poste: 'appart', actif: false }), r('rivet', { role: 'maintenance', poste: 'appart' }), r('ressort', { role: 'maintenance' }), r('piston', { role: 'balai', actif: 'oui' }), r('bidule', { role: 'contrats' })];
  assert.deepEqual(restaurerEtat(abimee).robots.map((x) => [x.role, x.poste, x.actif]), [['maintenance', 'appart', false], ['tout', 'appart', true], ['tout', null, true], ['tout', null, true], ['contrats', null, true]]);
  abimee.colis = [{ id: 3, articles: [{ robot: 'robocop' }], x: 0, y: 0, z: 0, cap: 0 }];
  assert.equal(restaurerEtat(abimee), null, 'une caisse inconnue : partie abîmée, comme les autres colis');
});

test('l’ancien interrupteur « Achats automatiques » : allumé, ceux qui faisaient tout agrandissent l’affaire', () => {
  const avec = (automatique, equipe) => {
    const brut = JSON.parse(JSON.stringify(nouvelEtat()));
    const r = (id, role) => ({ id, lieu: 'appart', actif: true, role, poste: null, main: null, chantier: null, bilan: {} });
    Object.assign(brut, { argent: 5000, automatique, robots: [r('boulon', 'tout'), r('rivet', 'montage'), r('ressort', 'tout')] });
    if (equipe === undefined) delete brut.equipe;
    else brut.equipe = equipe;
    return restaurerEtat(brut);
  };
  const oui = avec({ achats: true, vu: true });
  assert.deepEqual(oui.robots.map((r) => r.role), ['agrandir', 'montage', 'agrandir']);
  assert.equal(oui.equipe.vu, true, 'sa page est déjà connue');
  assert.ok(!('automatique' in oui), 'le réglage a disparu');
  // Relue une seconde fois, elle ne change plus : on peut remettre un robot à « tout ».
  oui.robots[0].role = 'tout';
  assert.deepEqual(restaurerEtat(JSON.parse(JSON.stringify(oui))).robots.map((r) => r.role), ['tout', 'montage', 'agrandir']);
  assert.deepEqual(avec({ achats: false, vu: false }).robots.map((r) => r.role), ['tout', 'montage', 'tout']);
  // Un réglage ou un journal abîmés ne gênent pas la partie.
  const achat = { but: 'machine', lieu: 'appart', rang: 1, articles: [{ type: 'boitier', niveau: 0, qte: 1, pour: 'appart/1' }], cout: 788, temps: 12 };
  const lu = avec(undefined, { garder: 0.5, cote: 2500, vu: true, achats: [achat, { but: 'lieu', lieu: 'lune' }, null, achat, achat] });
  assert.deepEqual(lu.equipe, { garder: 0.5, cote: 2500, vu: true, achats: [achat] });
  assert.deepEqual(avec(undefined, { garder: 0.9, cote: 1e9, achats: 'rien' }).equipe, { garder: 0, cote: 0, vu: false, achats: [] });
});

test('un appartement plein de décos : rien n’est posé dessus, et l’on contourne', () => {
  const p = monde({ robots: 3 });
  const decos = [['fauteuil', 1.75, -9.1], ['table', 0.15, -9.6], ['pouf', -1.55, -9.6], ['monstera', -2.95, -11.25], ['lampadaire', 1.35, -7.8]];
  p.etat.deco = decos.map(([modele, x, z], i) => ({ id: 500 + i, modele, x, y: 3.2, z, cap: 0, mur: null, sur: null, eteint: false }));
  for (const i of [0, 1, 2]) p.commanderPack('appart', CONFIG.packs[i], false);
  p.sur('piece-posee', ({ piece }) => {
    assert.ok(p.robots.sols.tient('appart', piece, 0.15), `${piece.type} posé sur un meuble`);
    assert.ok(!(piece.x > PASSAGE[0] && piece.z < PASSAGE[3]) && piece.z > ETABLI.z + ETABLI.profondeur / 2 + 0.6, 'ni dans le passage, ni aux pieds de l’établi');
    assert.equal(piece.y, hauteur('appart'));
    for (const o of p.etat.pieces) if (o !== piece) assert.ok(ecart(o, piece) > 0.36, 'pas l’une sur l’autre');
  });
  vivre(p, 140, { fini: () => enMarche(p, 'appart') === 3 });
  assert.equal(enMarche(p, 'appart'), 3);
});

test('le joueur se promène au milieu d’eux : ils s’écartent, et finissent quand même', () => {
  const p = monde({ robots: 3 });
  for (const i of [0, 1, 2]) p.commanderPack('appart', CONFIG.packs[i], false);
  let colles = 0;
  // Il tourne en rond devant l'établi, à son pas de marche.
  const tour = [{ x: -1.2, z: -11.9 }, { x: 2.0, z: -12.1 }, { x: 1.8, z: -10.6 }, { x: -1.0, z: -10.4 }];
  const joueur = { x: 0, y: APPART.y, z: -10, lieu: 'appart' };
  p.robots.joueur = joueur;
  let vers = 0;
  vivre(p, 170, {
    fini: () => enMarche(p, 'appart') === 3,
    chaque: () => {
      const but = tour[vers];
      const d = ecart(joueur, but);
      if (d < 0.15) vers = (vers + 1) % tour.length;
      else Object.assign(joueur, { x: joueur.x + ((but.x - joueur.x) / d) * 3.5 * PAS, z: joueur.z + ((but.z - joueur.z) / d) * 3.5 * PAS });
      for (const v of vies(p)) if (ecart(v, joueur) < 0.25) colles += PAS;
    },
  });
  assert.equal(enMarche(p, 'appart'), 3);
  assert.ok(colles < 6, `collés au joueur pendant ${colles.toFixed(1)} s`);
  // Sous le palier, dans la rue, il ne gêne personne.
  Object.assign(joueur, { x: 4.4, y: 0, z: -12.4 });
  assert.deepEqual(p.robots.passants('appart'), []);
});

test('un établi entouré de meubles : il attend sans s’acharner', () => {
  const p = monde({ robots: 1 });
  p.robots.vie('boulon');
  p.etat.deco = [-0.9, -0.1, 0.7, 1.5, 2.3].map((x, i) => ({ id: 800 + i, modele: 'aquarium', x, y: 3.2, z: -12.1, cap: 0, mur: null, sur: null, eteint: false }));
  p.poserPiece({ type: 'boitier', niveau: 0, qte: 1 }, { x: 0, y: 3.2, z: -10, cap: 0 });
  const debut = performance.now();
  vivre(p, 60);
  assert.ok(performance.now() - debut < 4000, 'pas de chemin cherché à chaque pas');
  assert.equal(p.combien('monte'), 0);
  p.etat.deco = [];
  vivre(p, 30, { fini: () => p.combien('monte') === 1 });
  assert.equal(p.combien('monte'), 1);
});

test('une porte bouchée par des meubles : il patiente, et repart dès que c’est libre', () => {
  const p = monde({ robots: 1 });
  p.robots.vie('boulon');
  p.etat.deco = [['aquarium', 2.2, -12.2], ['aquarium', 2.1, -11.6], ['arcade', 2.75, -11.5], ['arcade', 2.0, -12.0]].map(([modele, x, z], i) => ({ id: 700 + i, modele, x, y: 3.2, z, cap: 0, mur: null, sur: null, eteint: false }));
  p.commanderPack('appart', CONFIG.packs[0], false);
  vivre(p, 60);
  assert.equal(p.combien('colis-pris'), 0);
  p.etat.deco = [];
  vivre(p, 60, { fini: () => enMarche(p, 'appart') === 1 });
  assert.equal(enMarche(p, 'appart'), 1);
});

test('une heure avec cinq robots, des coups au hasard et un joueur qui se mêle de tout : personne ne reste coincé', () => {
  const p = monde({ robots: 5, lieux: ['petitHangar', 'moyenHangar'], argent: 5000 });
  const { hasard, etat } = p;
  etat.contrats.prochain = 5;
  for (const id of NOMS.slice(0, 3)) p.robots.regler(id, { role: 'agrandir' });
  etat.lieux.appart.emplacements[0].machine = tourne(pcPlein(2));
  for (const l of Object.values(etat.lieux)) l.emplacements.forEach((e, i) => { e.ouvert = i < 3; });
  const dernier = new Map(NOMS.map((id) => [id, { temps: 0, cle: '' }]));
  let coup = 20;
  let joueur = 30;
  vivre(p, 3600, {
    chaque: () => {
      const { temps } = etat;
      if (temps > coup) {
        coup = temps + 4 + hasard() * 25;
        const id = NOMS[Math.floor(hasard() * 5)];
        const avant = inventaire(p);
        if (p.robots.renverser(id, 1 + hasard() * 4)) {
          assert.equal(inventaire(p), avant);
          const v = p.robots.vie(id);
          p.robots.placer(id, { x: v.x + (hasard() - 0.5) * 4, z: v.z + (hasard() - 0.5) * 4 });
        }
      }
      if (temps > joueur) {
        joueur = temps + 8 + hasard() * 30;
        const [lieu, l] = Object.entries(etat.lieux).filter(([, x]) => x.achete)[Math.floor(hasard() * 3)];
        const rang = l.emplacements.findIndex((e) => !e.ouvert);
        if (hasard() < 0.3 && rang > 0) p.debloquer(lieu, rang);
        else if (hasard() < 0.4 && etat.pieces.length) {
          // Il prend une pièce et la repose plus loin.
          const q = etat.pieces[Math.floor(hasard() * etat.pieces.length)];
          p.prendrePiece(q.id);
          p.poserPiece(p.viderMain(), { x: q.x + 0.3, y: q.y, z: q.z + 0.2, cap: 0 });
        } else if (lieu === 'appart') p.commanderDeco('cactus');
        else p.commanderTour(lieu, CONFIG.packsTour[0]);
      }
      // Quelqu'un qui a du travail et n'avance plus : c'est qu'il est coincé.
      for (const r of etat.robots) {
        const v = p.robots.vie(r.id);
        const cle = v.tache?.loisir ? temps : `${v.lieu}/${v.x.toFixed(1)}/${v.z.toFixed(1)}/${v.tache?.faire}/${v.agi}/${v.ko > 0}/${v.absent > 0}`;
        const d = dernier.get(r.id);
        if (cle !== d.cle) Object.assign(d, { cle, temps });
        else assert.ok(temps - d.temps < 14, `${r.id} n’avance plus : ${cle}`);
      }
    },
  });
  assert.ok(achats(p).length > 20, `${achats(p).length} achats`);
  // On les laisse finir, sans plus rien acheter : tout ce qui peut tourner tourne, et plus rien d'utile ne traîne.
  for (const { id } of etat.robots) p.robots.regler(id, { role: 'tout' });
  etat.argent = 1e9;
  for (const [id, l] of Object.entries(etat.lieux)) {
    if (!l.achete) continue;
    l.electricite = CONFIG.lieux[id].electricite.length - 1;
    for (const e of l.emplacements) e.ouvert = true;
  }
  vivre(p, 300);
  assert.ok(etat.robots.reduce((s, r) => s + r.bilan.montes, 0) > 12, 'ils ont monté des machines tout du long');
  assert.ok(etat.stats.contrats > 40, `${etat.stats.contrats} contrats`);
  for (const m of p.machines()) assert.ok(m.marche || m.repos, 'aucune machine finie ne reste éteinte');
  const places = (lieu) => etat.lieux[lieu].emplacements.some((e) => e.ouvert && !e.machine);
  for (const q of etat.pieces) if (q.type === 'tour' || q.type === 'boitier') assert.ok(!q.pour && !places(lieuDe(q)), 'une base ne traîne que si le joueur l’a commandée en trop');
  assert.ok(etat.robots.every((r) => !r.main), 'les mains vides');
  assert.ok(HANGARS && etat.argent > 0);
});
