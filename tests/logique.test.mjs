// Tests de la logique, sans navigateur : node --test tests/logique.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { Partie } from '../js/logique/partie.js';
import { nouvelEtat, restaurerEtat, niveauMax } from '../js/logique/etat.js';
import * as eco from '../js/logique/economie.js';
import { charger, enregistrer } from '../js/sauvegarde.js';
import { FAUX_CODE, lignesDe } from '../js/faux-code.js';

const faussePartie = (modif = {}) => new Partie({ etat: Object.assign(nouvelEtat(), modif) });
const stockage = (contenu = null) => {
  const donnees = new Map(contenu === null ? [] : [[CONFIG.sauvegarde.cle, contenu]]);
  return { getItem: (c) => donnees.get(c) ?? null, setItem: (c, v) => donnees.set(c, String(v)) };
};

test('un clic ajoute une ligne de code', () => {
  const partie = faussePartie();
  assert.equal(partie.coder().lignes, 1);
  assert.equal(partie.etat.lignesProjet, 1);
});

test('publier demande une jauge pleine, donne la prime puis un revenu passif', () => {
  const partie = faussePartie();
  const [bot] = CONFIG.projets;
  assert.equal(partie.publier(), false);
  for (let i = 0; i < bot.lignes; i += 1) partie.coder();
  assert.equal(partie.coder().lignes, 0, 'une jauge pleine ne déborde pas');
  assert.equal(partie.publier(), true);
  assert.equal(partie.etat.argent, bot.prime);
  partie.avancer(10);
  assert.ok(Math.abs(partie.etat.argent - (bot.prime + 10 * bot.revenu)) < 1e-6);
});

test('chaque niveau de chaise ajoute une ligne par clic', () => {
  const partie = faussePartie({ argent: 1e6 });
  for (let niveau = 1; niveau <= niveauMax('chaise'); niveau += 1) {
    assert.ok(partie.acheter('chaise'));
    assert.equal(eco.lignesParClic(partie.etat), 1 + niveau);
  }
  assert.equal(partie.acheter('chaise'), false, 'pas de niveau au-delà du maximum');
});

test('un achat trop cher est refusé et l’argent ne devient jamais négatif', () => {
  const partie = faussePartie({ argent: 29 });
  for (const article of ['ram', 'cpu', 'chaise', 'ecran', 'codeur']) assert.equal(partie.acheter(article), false);
  assert.equal(partie.etat.argent, 29);
});

test('le café double la production 30 s, se recharge en 120 s et coûte 20 s de revenu', () => {
  const partie = faussePartie({ argent: 100 });
  assert.equal(eco.prixCafe(partie.etat), 15);
  assert.ok(partie.acheter('cafe'));
  assert.equal(partie.etat.argent, 85);
  assert.equal(eco.lignesParClic(partie.etat), 2);
  assert.equal(partie.acheter('cafe'), false, 'recharge en cours');
  partie.avancer(30.05);
  assert.equal(eco.lignesParClic(partie.etat), 1);
  partie.avancer(90);
  assert.ok(partie.acheter('cafe'));
});

test('premier achat en moins de 2 minutes à 2 clics par seconde', () => {
  const partie = faussePartie();
  let temps = 0;
  while (!partie.acheter('chaise')) {
    partie.avancer(0.5);
    temps += 0.5;
    partie.coder();
    partie.publier();
    assert.ok(temps < 120, 'premier achat trop tardif');
  }
  console.log(`  premier achat après ${temps} s`);
});

test('une sauvegarde rechargée est identique', () => {
  const memoire = stockage();
  const partie = faussePartie({ argent: 5000 });
  for (const article of ['ram', 'cpu', 'chaise', 'ecran', 'codeur', 'cafe']) partie.acheter(article);
  for (let i = 0; i < 7; i += 1) partie.coder();
  partie.avancer(3.3);
  assert.ok(enregistrer(partie.etat, memoire));
  assert.deepEqual(charger(memoire), partie.etat);
});

test('une sauvegarde corrompue relance une partie sans planter', () => {
  const bon = nouvelEtat();
  const abimees = [
    '', '{', 'null', '42', '"texte"', '[]', '{}',
    JSON.stringify({ ...bon, version: 999 }),
    JSON.stringify({ ...bon, argent: -5 }),
    JSON.stringify({ ...bon, argent: 'beaucoup' }),
    JSON.stringify({ ...bon, argent: null }),
    JSON.stringify({ ...bon, publies: 1.5 }),
    JSON.stringify({ ...bon, publies: 99 }),
    JSON.stringify({ ...bon, lignesProjet: 1e9 }),
    JSON.stringify({ ...bon, materiel: { ...bon.materiel, ram: 12 } }),
    JSON.stringify({ ...bon, materiel: null }),
    JSON.stringify({ ...bon, cafe: { effet: 5000, recharge: 0 } }),
    JSON.stringify({ ...bon, stats: { clics: 'mille' } }),
  ];
  for (const texte of abimees) assert.equal(charger(stockage(texte)), null, texte);
  assert.equal(charger({ getItem() { throw new Error('bloqué'); } }), null);
  assert.equal(enregistrer(bon, { setItem() { throw new Error('plein'); } }), false);
  assert.equal(restaurerEtat(undefined), null);
});

test('le faux code tient sur un petit écran : 40 caractères par ligne au plus', () => {
  for (const [id, source] of Object.entries(FAUX_CODE)) {
    for (const ligne of source.split('\n')) assert.ok(ligne.length <= 40, `${id} : « ${ligne} » (${ligne.length})`);
    assert.ok(lignesDe(id).every((l) => l.morceaux.map(([, t]) => t).join('').length === l.longueur));
  }
});
