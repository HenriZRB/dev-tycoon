// Défis, cerveau et événements, sans affichage : node --test tests/mecaniques.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { BRANCHES } from '../js/logique/cerveau.js';
import { DEFIS } from '../js/logique/defis.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { tourPleine } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';
import { BRANCHES as TEXTES_BRANCHES, DEFIS as TEXTES_DEFIS } from '../js/textes-mecaniques.js';

const pc = () => ({ genre: 'pc', pieces: { boitier: 0, carteMere: 0, processeur: 0, ventirad: 0, memoire: 0, alimentation: 0, ventilateurs: 0 }, gpu: [0], courant: true, reseau: true, marche: true });

function monde({ defis = [], machines = 1, ...reste } = {}) {
  const etat = nouvelEtat();
  Object.assign(etat, { defis, ...reste });
  for (let i = 0; i < machines; i += 1) etat.lieux.appart.emplacements[i] = { ouvert: true, machine: pc() };
  etat.contrats.prochain = 1e9;
  const p = new Partie({ etat, alea: () => 0.4 });
  p.vus = [];
  for (const s of ['defi', 'neurones', 'cerveau', 'evenement', 'evenement-fini', 'etoile', 'nouvelle-partie']) p.sur(s, (d) => p.vus.push([s, d]));
  return p;
}
const relire = (p) => new Partie({ etat: restaurerEtat(JSON.parse(JSON.stringify(p.etat))), alea: () => 0.4 });
const TOUS = Object.keys(CONFIG.defis);

test('chaque défi a un but, une récompense, un texte et une mesure', () => {
  const p = monde({ machines: 0 });
  assert.deepEqual(Object.keys(TEXTES_DEFIS).sort(), [...DEFIS].sort());
  for (const id of DEFIS) {
    const d = p.defis.lire(id);
    assert.ok(d.but > 0 && d.euros + d.neurones > 0 && Number.isInteger(d.neurones), id);
    assert.equal(d.fait, 0, `${id} : une partie neuve commence à zéro`);
    assert.ok(TEXTES_DEFIS[id].every((t) => t.length > 2 && !/[—–]/.test(t)), id);
  }
});

test('un défi réussi paie une seule fois, et un seul tombe à la fois', () => {
  const p = monde();
  const { argent } = p.etat;
  p.avancer(0.6);
  assert.deepEqual(p.vus.map(([s, d]) => [s, d.ids]), [['defi', ['demarrage']]]);
  assert.ok(p.etat.argent - argent >= 100 && p.etat.argent - argent < 105);
  p.compter('kick');
  p.compter('claque');
  p.avancer(0.5);
  assert.equal(p.vus.length, 2);
  p.avancer(0.5);
  assert.deepEqual(p.vus.flatMap(([, d]) => d.ids), ['demarrage', 'kick', 'claque']);
  p.avancer(20);
  assert.equal(p.vus.filter(([s]) => s === 'defi').length, 3, 'plus rien à gagner deux fois');
  assert.deepEqual(relire(p).etat.defis, ['demarrage', 'kick', 'claque']);
});

test('une partie d’avant les défis touche tout d’un coup ce qu’elle avait déjà réussi', () => {
  const p = monde({ machines: 1 });
  Object.assign(p.etat.stats, { contrats: 30, gagne: 2e6 });
  p.avancer(0.6);
  assert.equal(p.vus.filter(([s]) => s === 'defi').length, 1);
  const [, { ids, euros, neurones }] = p.vus.find(([s]) => s === 'defi');
  assert.ok(ids.length > 3 && ids.includes('contrat') && ids.includes('commercial'));
  assert.equal(euros, ids.reduce((s, id) => s + CONFIG.defis[id][1], 0));
  assert.equal(neurones, ids.reduce((s, id) => s + CONFIG.defis[id][2], 0));
});

test('les robots ne comptent pas à la place du joueur', () => {
  const p = monde({ defis: TOUS });
  p.emettre('monte', { poses: [1, 2], par: 'boulon' });
  assert.equal(p.etat.compteurs.pieces, undefined);
  p.emettre('monte', { poses: [1, 2] });
  assert.equal(p.etat.compteurs.pieces, 2);
});

test('les neurones viennent des versions et des défis, et chaque branche fait ce qu’elle dit', () => {
  const p = monde({ defis: TOUS });
  p.etat.neurones = 0;
  p.emettre('ia-amelioree', { version: {} });
  assert.equal(p.etat.neurones, CONFIG.cerveau.versions[0]);
  assert.equal(p.cerveau.placer('flair'), false, 'sans neurone, rien');
  p.etat.neurones = 60;
  const avant = { plein: p.revenuPlein(), capacite: p.capacite('appart') };
  assert.ok(p.cerveau.placer('flair'));
  assert.equal(p.etat.neurones, 60 - CONFIG.cerveau.cout[0]);
  assert.ok(Math.abs(p.revenuPlein() / avant.plein - 1.05) < 1e-9);
  assert.ok(p.cerveau.placer('jus'));
  assert.equal(p.capacite('appart'), Math.round(avant.capacite * 1.1));
  p.cerveau.placer('fidelite');
  p.etat.argent = 1000;
  p.commander('appart', [{ type: 'ventirad', niveau: 0, qte: 1 }], 1000);
  assert.equal(p.etat.argent, 30, '3 % reviennent');
  for (const id of BRANCHES) while (p.cerveau.prix(id) !== null) { p.etat.neurones = 10; assert.ok(p.cerveau.placer(id)); }
  assert.ok(BRANCHES.every((id) => p.cerveau.niveau(id) === CONFIG.cerveau.cout.length && p.cerveau.effet(id) > 0 && TEXTES_BRANCHES[id]));
  assert.equal(p.cerveau.placer('flair'), false, 'plein, c’est plein');
  assert.deepEqual(relire(p).etat.cerveau, p.etat.cerveau);
});

test('assez de neurones pour remplir le cerveau, mais pas avant la fin de la partie', () => {
  const total = BRANCHES.length * CONFIG.cerveau.cout.reduce((a, b) => a + b, 0);
  const sources = CONFIG.cerveau.versions.reduce((a, b) => a + b, 0) + Object.values(CONFIG.defis).reduce((s, [, , n]) => s + n, 0);
  assert.ok(sources >= total * 0.6 && sources <= total, `${sources} neurones à gagner pour ${total} places : il faut choisir`);
});

test('une ancienne partie reçoit les neurones de ses versions déjà entraînées', () => {
  const p = monde();
  p.etat.ia.version = 3;
  const brut = JSON.parse(JSON.stringify(p.etat));
  for (const cle of ['compteurs', 'defis', 'neurones', 'cerveau']) delete brut[cle];
  const relu = restaurerEtat(brut);
  assert.equal(relu.neurones, 3);
  assert.deepEqual([relu.compteurs, relu.defis, relu.cerveau.flair], [{}, [], 0]);
  // Abîmé : on garde ce qui se lit.
  const casse = restaurerEtat({ ...JSON.parse(JSON.stringify(p.etat)), compteurs: { kick: 'beaucoup', claque: 4 }, defis: ['kick', 'inconnu', 'kick'], neurones: -3, cerveau: { flair: 99, bagou: 2 } });
  assert.deepEqual([casse.compteurs, casse.defis, casse.neurones, casse.cerveau.flair, casse.cerveau.bagou], [{ claque: 4 }, ['kick'], 0, 0, 2]);
});

test('les événements : un buzz double les gains, la rue ne sert que si on peut y aller', () => {
  const p = monde({ defis: TOUS });
  p.avancer(CONFIG.evenements.premier + 0.2);
  assert.equal(p.vus[0][0], 'evenement');
  assert.equal(p.vus[0][1].nom, 'buzz', 'loin de la rue, seulement un buzz');
  assert.ok(Math.abs(p.revenu() / p.revenuPlein() - CONFIG.evenements.buzz.gain) < 1e-9);
  p.avancer(CONFIG.evenements.buzz.duree + 0.2);
  assert.equal(p.evenements.actif, null);
  assert.equal(p.revenu(), p.revenuPlein());
  p.evenements.rue = true;
  const vus = new Set();
  let dernier = 'buzz';
  for (let i = 0; i < 40; i += 1) {
    p.evenements.prochain = 0;
    p.avancer(0.1);
    const { nom } = p.evenements.actif;
    assert.notEqual(nom, dernier, 'jamais deux fois de suite');
    vus.add(nom);
    dernier = nom;
    p.evenements.finir();
  }
  assert.deepEqual([...vus].sort(), ['buzz', 'largage', 'pluie']);
});

test('la pluie de billets et la caisse rapportent à la mesure de ce que gagne l’IA', () => {
  const p = monde({ defis: TOUS });
  p.evenements.lancer('pluie');
  const { argent } = p.etat;
  const valeur = p.evenements.attraper();
  assert.ok(valeur >= 10);
  assert.equal(p.etat.argent, argent + valeur);
  while (p.evenements.actif) p.evenements.attraper();
  assert.equal(p.etat.compteurs.billet, CONFIG.evenements.pluie.billets);
  assert.equal(p.evenements.attraper(), 0, 'il n’y en a plus');

  const contenus = new Set();
  for (let i = 0; i < 60; i += 1) {
    p.etat.main = null;
    p.evenements.lancer('largage');
    const avant = p.etat.argent;
    const contenu = p.evenements.ouvrir();
    contenus.add(Object.keys(contenu)[0]);
    if (contenu.euros) assert.equal(p.etat.argent, avant + contenu.euros);
    if (contenu.carte !== undefined) assert.equal(CONFIG.pieces.carteGraphique.modeles[contenu.carte].pro, undefined);
  }
  assert.deepEqual([...contenus].sort(), ['carte', 'euros', 'neurones']);
  p.etat.main = { cable: 'reseau' };
  p.evenements.lancer('largage');
  assert.equal(p.evenements.ouvrir(), null, 'les mains prises, elle reste fermée');
});

/* Étoiles */

const empire = () => {
  const p = monde({ defis: TOUS, machines: 2, argent: 90000, neurones: 3, robots: [{ id: 'boulon', lieu: 'appart', actif: true, role: 'agrandir', poste: null, main: null, chantier: 0, bilan: { montes: 4, contrats: 2 } }] });
  const { etat } = p;
  etat.stats.gagne = CONFIG.etoiles.seuil * 1.25;
  etat.ia.version = 3;
  etat.cerveau.flair = 2;
  etat.chats.push(Object.keys(CONFIG.chats.liste)[0]);
  etat.lieux.petitHangar.achete = true;
  etat.capital.parts.push({ qui: Object.keys(CONFIG.investisseurs.liste)[0], part: 5, montant: 1000, objectif: null });
  return p;
};

test('sans étoile, rien ne change ; il faut avoir assez gagné pour revendre', () => {
  const p = monde({ defis: TOUS });
  assert.equal(p.etoiles.gain(), 1);
  p.etat.stats.gagne = CONFIG.etoiles.seuil - 1;
  assert.equal(p.etoiles.renaitre(), false);
  assert.equal(p.machines().length, 1);
  assert.equal(relire(p).etat.etoiles.nombre, 0);
});

test('tout revendre : l’entreprise s’en va, le joueur garde ce qui est à lui, et tout rapporte plus', () => {
  const p = empire();
  const deco = Object.keys(CONFIG.deco)[0];
  p.etat.enRoute.push({ lieu: 'petitHangar', reste: 5, articles: [{ deco }, { type: 'carteGraphique', niveau: 2, qte: 1 }] });
  const { gagne } = p.etat.stats;
  assert.equal(p.etoiles.renaitre(), true);
  const { etat } = p;
  assert.equal(p.machines().length, 0);
  assert.equal(etat.lieux.petitHangar.achete, false);
  assert.equal(etat.lieux.appart.achete, true);
  assert.deepEqual([etat.ia.version, etat.argent, etat.capital.parts.length], [0, CONFIG.etoiles.pactole[0], 0]);
  assert.deepEqual([etat.cerveau.flair, etat.neurones, etat.chats.length, etat.robots.length, etat.defis.length], [2, 3, 1, 1, TOUS.length]);
  assert.deepEqual([etat.robots[0].lieu, etat.robots[0].role, etat.robots[0].chantier, etat.robots[0].bilan.montes], ['appart', 'agrandir', null, 4]);
  assert.deepEqual(etat.enRoute.map((c) => [c.lieu, c.articles]), [['appart', [{ deco }]]], 'sa déco le suit, pas la carte graphique');
  assert.deepEqual(etat.etoiles, { nombre: 1, depuis: gagne, seuil: CONFIG.etoiles.seuil * CONFIG.etoiles.pas });
  assert.deepEqual(p.vus.slice(-2).map(([s]) => s), ['nouvelle-partie', 'etoile']);
  // La même machine rapporte maintenant une fois et demie plus.
  etat.lieux.appart.emplacements[0].machine = pc();
  const avec = p.revenuPlein();
  etat.etoiles.nombre = 0;
  assert.ok(Math.abs(avec / p.revenuPlein() - CONFIG.etoiles.gains[0]) < 1e-9);
});

test('la suivante coûte plus cher, l’étoile reste après une sauvegarde, et rien ne casse après', () => {
  const p = empire();
  p.etoiles.renaitre();
  assert.equal(p.etoiles.gagne(), 0);
  assert.equal(p.etoiles.seuil(), CONFIG.etoiles.seuil * CONFIG.etoiles.pas);
  assert.equal(p.etoiles.renaitre(), false);
  const q = relire(p);
  assert.deepEqual(q.etat.etoiles, p.etat.etoiles);
  // Le robot qui agrandit l'affaire repart de zéro avec le pactole : un premier PC tourne vite.
  q.sur('livraison', ({ articles }) => q.poserColis(articles, { x: 2.4, y: 3.2, z: -12, cap: 0 }));
  for (let i = 0; i < 300 && !q.machines().some((m) => m.marche); i += 1) q.avancer(1);
  assert.ok(q.machines().some((m) => m.marche), 'l’équipe a rebâti un PC');
  const e = JSON.parse(JSON.stringify(p.etat));
  e.etoiles = { nombre: 99, depuis: -4 };
  assert.deepEqual(restaurerEtat(e).etoiles, nouvelEtat().etoiles, 'une étoile illisible ne bloque rien');
  q.etat.etoiles.nombre = CONFIG.etoiles.gains.length;
  q.etat.stats.gagne = 1e15;
  assert.equal(q.etoiles.seuil(), null);
  assert.equal(q.etoiles.renaitre(), false);
  assert.equal(CONFIG.etoiles.gains.length, CONFIG.etoiles.pactole.length);
});

/* Les parties d'avant la hausse des prix et du seuil des étoiles */

/** Une partie enregistrée par la version en ligne le 26 décembre 2026 : ni seuil d'étoile, ni compte des cartes. */
function deLigne(faire) {
  const e = JSON.parse(JSON.stringify(nouvelEtat()));
  delete e.anciennes;
  delete e.etoiles.seuil;
  faire(e);
  return new Partie({ etat: restaurerEtat(e), alea: () => 0.5 });
}

test('une ancienne partie garde l’étoile qu’on lui avait promise, puis suit la nouvelle règle', () => {
  const { avant, seuil, pas } = CONFIG.etoiles;
  // Il voyait le bouton « Tout revendre » avec 5 M€ : il l'a toujours, et le compte affiché reste le même.
  const p = deLigne((e) => { e.stats.gagne = 5e6; });
  assert.deepEqual([p.etoiles.seuil(), p.etoiles.gagne(), p.etoiles.prete()], [avant.seuil, 5e6, true]);
  assert.equal(p.etoiles.renaitre(), true);
  assert.deepEqual([p.etoiles.seuil(), p.etoiles.gagne()], [seuil * pas, 0], 'la vie suivante est à la nouvelle règle');
  // Déjà une étoile, et 6 M€ sur les 8 annoncés : rien n'a reculé.
  const q = deLigne((e) => { e.stats.gagne = 9e6; e.etoiles = { nombre: 1, depuis: 3e6 }; });
  assert.deepEqual([q.etoiles.gain(), q.etoiles.seuil(), q.etoiles.gagne(), q.etoiles.prete()], [CONFIG.etoiles.gains[0], avant.seuil * avant.pas, 6e6, false]);
  // Enregistrée puis relue, elle ne change plus.
  assert.deepEqual(restaurerEtat(JSON.parse(JSON.stringify(q.etat))).etoiles, q.etat.etoiles);
  // D'avant les étoiles : il n'a rien vu, il prend la nouvelle règle. Toutes les étoiles : rien à attendre.
  assert.equal(deLigne((e) => { delete e.etoiles; }).etoiles.seuil(), seuil);
  assert.equal(deLigne((e) => { e.stats.gagne = 1e14; e.etoiles = { nombre: 10, depuis: 0 }; }).etoiles.seuil(), null);
});

test('une carte payée à l’ancien prix se revend d’après lui, partout, et la hausse ne crée pas un euro', () => {
  const { modeles } = CONFIG.pieces.carteGraphique;
  const trou = modeles.findIndex((m) => m.nom === 'Trou noir');
  const { avant, prix } = modeles[trou];
  for (const m of modeles) if (m.avant) assert.ok(m.avant < m.prix, m.nom);
  const carte = (qte) => ({ type: 'carteGraphique', niveau: trou, qte });
  const sol = { x: 12, y: 0, z: -12, cap: 0 };
  const p = deLigne((e) => {
    e.lieux.petitHangar.achete = true;
    e.lieux.petitHangar.emplacements[0].machine = tourPleine({ tour: 3, palette: 0, carte: trou });
    e.pieces.push({ id: 1, ...carte(2), ...sol });
    e.colis.push({ id: 2, articles: [carte(3)], ...sol });
    e.enRoute.push({ lieu: 'petitHangar', reste: 9, articles: [carte(4)] });
    e.main = carte(1);
  });
  assert.deepEqual(p.etat.anciennes, { [trou]: 16 + 2 + 3 + 4 + 1 }, 'montées, par terre, en carton, en route et en main');
  assert.deepEqual(restaurerEtat(JSON.parse(JSON.stringify(p.etat))).anciennes, p.etat.anciennes, 'une seule fois');
  // Au bac, puis au comptoir : le prix affiché est celui qu'on touche.
  const { argent } = p.etat;
  assert.equal(p.valeurReprise(), Math.floor(avant * CONFIG.reprise));
  p.recycler();
  assert.equal(p.etat.argent, argent + Math.floor(avant * CONFIG.reprise));
  p.etat.main = carte(25);
  p.reprendre();
  assert.equal(p.etat.argent, argent + Math.floor(avant * CONFIG.reprise) + Math.floor(25 * avant * CONFIG.boutique.reprise));
  assert.deepEqual(p.etat.anciennes, {});
  // Toutes sorties : les suivantes, payées au nouveau prix, se revendent au nouveau prix.
  p.etat.main = carte(1);
  assert.equal(p.valeurReprise(), Math.floor(prix * CONFIG.reprise));
  // Remplacées dans une tour, elles sont aussi reprises à l'ancien prix.
  const n1000 = modeles.findIndex((m) => m.nom === 'N1000');
  const q = deLigne((e) => {
    e.lieux.petitHangar.achete = true;
    e.lieux.petitHangar.emplacements[0].machine = tourPleine({ tour: 3, palette: 0, carte: n1000 });
  });
  q.etat.main = carte(16);
  const debut = q.etat.argent;
  assert.ok(q.monter('petitHangar', 0));
  assert.equal(q.etat.argent - debut, Math.floor(16 * modeles[n1000].avant * CONFIG.reprise));
  // Tout revendre emporte aussi ce compte, et une nouvelle partie commence sans.
  q.etat.anciennes = { [trou]: 5 };
  q.etat.stats.gagne = 1e12;
  assert.ok(q.etoiles.renaitre());
  assert.deepEqual([q.etat.anciennes, nouvelEtat().anciennes], [{}, {}]);
});
