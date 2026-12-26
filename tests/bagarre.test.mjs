/** La bagarre, côté règles : les coups du dojo, ce que rapporte une victoire, et ce qui en reste dans la sauvegarde. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { Partie } from '../js/logique/partie.js';
import { COUPS_DOJO } from '../js/logique/bagarre.js';
import { COUPS_TEXTES, REPLIQUES } from '../js/textes-bagarre.js';
import { DEFIS, RUBRIQUES } from '../js/textes-mecaniques.js';

/** Ce que la sauvegarde rend. */
const relire = (etat) => restaurerEtat(JSON.parse(JSON.stringify(etat)));

const partie = (reglages = {}) => {
  const etat = nouvelEtat();
  etat.defis = Object.keys(CONFIG.defis);
  Object.assign(etat, reglages);
  return new Partie({ etat, alea: () => 0.5 });
};

test('un coup s’apprend une seule fois, au prix du dojo, et reste dans la sauvegarde', () => {
  const p = partie({ argent: 5000 });
  assert.equal(p.bagarre.a('moufle'), false);
  assert.equal(p.bagarre.acheter('ressort'), false, 'trop cher pour l’instant');
  assert.equal(p.etat.argent, 5000);
  assert.equal(p.bagarre.acheter('moufle'), true);
  assert.equal(p.etat.argent, 5000 - CONFIG.bagarre.coups.moufle.prix);
  assert.equal(p.bagarre.acheter('moufle'), false, 'déjà appris');
  assert.equal(p.bagarre.prix('moufle'), null);
  assert.deepEqual(relire(p.etat).coups, ['moufle']);
});

test('une sauvegarde d’avant la bagarre, ou abîmée, garde seulement les coups qui existent', () => {
  const vieille = nouvelEtat();
  delete vieille.coups;
  assert.deepEqual(relire(vieille).coups, []);
  vieille.coups = ['acier', 'laser', 'moufle', 'moufle', 7, null];
  assert.deepEqual(relire(vieille).coups, ['moufle', 'acier']);
  vieille.coups = 'tous';
  assert.deepEqual(relire(vieille).coups, []);
});

test('une victoire rapporte quelques secondes de gains, jamais moins que le minimum, et compte pour les défis', () => {
  const p = partie();
  p.etat.defis = Object.keys(CONFIG.defis).filter((id) => id !== 'bagarre');
  const avant = p.etat.argent;
  assert.equal(p.bagarre.gagner(), CONFIG.bagarre.min);
  assert.equal(p.etat.argent, avant + CONFIG.bagarre.min);
  assert.equal(p.etat.compteurs.bagarre, 1);
  for (let i = 0; i < 40; i += 1) p.avancer(0.1);
  assert.ok(p.etat.defis.includes('bagarre'), 'le premier round est fait');
  p.revenu = () => 1000;
  assert.equal(p.bagarre.gagner(), 1000 * CONFIG.bagarre.secondes);
});

test('chaque coup a son texte, chaque défi sa rubrique, et personne ne manque de répartie', () => {
  assert.deepEqual(Object.keys(COUPS_TEXTES), COUPS_DOJO);
  const rubriques = RUBRIQUES.flatMap(([, ids]) => ids);
  assert.deepEqual([...rubriques].sort(), Object.keys(CONFIG.defis).sort());
  assert.deepEqual(Object.keys(DEFIS).sort(), Object.keys(CONFIG.defis).sort());
  for (const [nom, phrases] of Object.entries(REPLIQUES)) assert.ok(phrases.length >= 3 && phrases.every((x) => x.length < 48), nom);
});
