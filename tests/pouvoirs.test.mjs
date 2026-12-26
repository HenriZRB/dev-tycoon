// Les pouvoirs, côté règles : node --test tests/pouvoirs.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { Partie } from '../js/logique/partie.js';
import { POUVOIRS } from '../js/logique/pouvoirs.js';

const { liste, energie, essai } = CONFIG.pouvoirs;

function riche(argent = 1e9) {
  const partie = new Partie({ alea: () => 0.4 });
  partie.etat.argent = argent;
  partie.signaux = [];
  for (const nom of ['pouvoir', 'pouvoir-choisi', 'essai', 'essai-fini', 'refus']) partie.sur(nom, (detail) => partie.signaux.push([nom, detail.id ?? detail.raison]));
  return partie;
}

test('sept pouvoirs, trois niveaux, des prix qui montent de 3 000 € à quelques millions', () => {
  assert.equal(POUVOIRS.length, 7);
  let avant = 0;
  for (const id of POUVOIRS) {
    const { prix, nom, texte } = liste[id];
    assert.equal(prix.length, 3, id);
    assert.ok(prix[0] > avant && prix[0] < prix[1] && prix[1] < prix[2], `${id} : ${prix}`);
    assert.ok(nom && texte.length < 110, `${id} a un nom et une phrase courte`);
    // À chaque niveau, on fait mieux pour moins cher en énergie.
    for (const [cle, valeur] of Object.entries(liste[id])) if (Array.isArray(valeur) && cle !== 'prix') assert.equal(valeur.length, 3, `${id}.${cle}`);
    assert.ok(liste[id].cout[0] > liste[id].cout[2] && liste[id].cout[0] <= energie.max, `${id} se lance avec une réserve pleine`);
    avant = prix[0];
  }
  assert.equal(liste.zap.prix[0], 3000);
  assert.ok(liste.zero.prix[2] < 1e7);
});

test('acheter prend l’argent, donne le pouvoir en main, puis l’améliore jusqu’au troisième niveau', () => {
  const partie = riche(3000 + 25000);
  const { pouvoirs } = partie;
  assert.equal(pouvoirs.choisi, null);
  assert.equal(pouvoirs.empeche(), 'absent');
  assert.ok(pouvoirs.acheter('zap'));
  assert.deepEqual([partie.etat.argent, pouvoirs.niveau('zap'), pouvoirs.choisi], [25000, 1, 'zap']);
  assert.equal(pouvoirs.prix('zap'), 25000);
  const petit = pouvoirs.reglage('zap', 'souffle');
  assert.ok(pouvoirs.acheter('zap'));
  assert.ok(pouvoirs.reglage('zap', 'souffle') > petit);
  assert.equal(pouvoirs.acheter('zap'), false, 'plus un sou');
  assert.equal(pouvoirs.niveau('zap'), 2);
  assert.equal(partie.signaux.at(-1)[0], 'refus');
  partie.etat.argent = 1e9;
  assert.ok(pouvoirs.acheter('zap'));
  assert.equal(pouvoirs.prix('zap'), null);
  assert.equal(pouvoirs.acheter('zap'), false, 'il n’y a pas de quatrième niveau');
});

test('un lancer coûte de l’énergie et demande un court repos ; la réserve remonte toute seule', () => {
  const partie = riche();
  const { pouvoirs } = partie;
  pouvoirs.acheter('zap');
  assert.ok(pouvoirs.lancer());
  assert.equal(partie.etat.pouvoirs.energie, energie.max - liste.zap.cout[0]);
  assert.equal(pouvoirs.empeche(), 'repos');
  assert.equal(pouvoirs.lancer(), false);
  partie.avancer(liste.zap.repos + 0.05);
  assert.equal(pouvoirs.empeche(), null);
  let n = 1;
  while (pouvoirs.lancer()) {
    n += 1;
    partie.avancer(liste.zap.repos + 0.02);
  }
  assert.equal(n, 3, 'trois gros zaps d’affilée, pas plus');
  assert.equal(pouvoirs.empeche(), 'energie');
  partie.avancer(energie.max / energie.regagne + energie.calme + 0.5);
  assert.equal(partie.etat.pouvoirs.energie, energie.max);
});

test('voler dure tant qu’il reste de l’énergie, et rien ne remonte en l’air', () => {
  const partie = riche();
  const { pouvoirs } = partie;
  pouvoirs.acheter('plume');
  assert.ok(pouvoirs.lancer());
  assert.equal(partie.etat.pouvoirs.energie, energie.max, 'décoller ne coûte rien');
  let t = 0;
  while (pouvoirs.tenir('plume', 0.1)) {
    partie.avancer(0.1);
    t += 0.1;
  }
  assert.ok(Math.abs(t - energie.max / liste.plume.cout[0]) < 1, `${t.toFixed(1)} s de vol`);
  assert.equal(partie.etat.pouvoirs.energie, 0);
});

test('on passe de l’un à l’autre en boucle, parmi ceux qu’on a', () => {
  const partie = riche();
  const { pouvoirs } = partie;
  assert.equal(pouvoirs.tourner(), false);
  for (const id of ['bulle', 'zap', 'clin']) pouvoirs.acheter(id);
  assert.deepEqual(pouvoirs.acquis, ['zap', 'clin', 'bulle'], 'dans l’ordre des touches');
  assert.equal(pouvoirs.choisi, 'clin');
  assert.deepEqual([1, 1, 1].map((sens) => pouvoirs.tourner(sens) && pouvoirs.choisi), ['bulle', 'zap', 'clin']);
  assert.ok(pouvoirs.tourner(-1));
  assert.equal(pouvoirs.choisi, 'zap');
  assert.equal(pouvoirs.choisir('peche'), false, 'pas celui qu’on n’a pas');
});

test('un essai prête le pouvoir quelques secondes, sans rien coûter, puis le reprend', () => {
  const partie = riche(0);
  const { pouvoirs } = partie;
  assert.ok(pouvoirs.essayer('zero'));
  assert.equal(pouvoirs.choisi, 'zero');
  assert.ok(pouvoirs.lancer());
  assert.equal(pouvoirs.jauge, 1);
  assert.equal(partie.etat.pouvoirs.energie, energie.max);
  assert.equal(pouvoirs.tourner(), false, 'on n’en change pas pendant l’essai');
  partie.avancer(essai + 0.3);
  assert.equal(pouvoirs.essai, null);
  assert.equal(pouvoirs.choisi, null);
  assert.equal(pouvoirs.empeche('zero'), 'absent');
  assert.deepEqual(partie.signaux.filter(([nom]) => nom.startsWith('essai')), [['essai', 'zero'], ['essai-fini', 'zero']]);
});

test('les pouvoirs se sauvegardent ; une ancienne partie n’en a pas, une abîmée garde ce qui est bon', () => {
  const partie = riche();
  partie.pouvoirs.acheter('zap');
  partie.pouvoirs.acheter('plume');
  partie.pouvoirs.acheter('plume');
  partie.pouvoirs.choisir('zap');
  partie.pouvoirs.lancer();
  partie.etat.pouvoirs.vu = true;
  const relire = (e) => restaurerEtat(JSON.parse(JSON.stringify(e)));
  assert.deepEqual(relire(partie.etat).pouvoirs, { niveaux: { zap: 1, plume: 2 }, choisi: 'zap', energie: 74, vu: true });

  const vieux = JSON.parse(JSON.stringify(nouvelEtat()));
  delete vieux.pouvoirs;
  assert.deepEqual(restaurerEtat(vieux).pouvoirs, { niveaux: {}, choisi: null, energie: energie.max, vu: false });

  const drole = relire({ ...vieux, pouvoirs: { niveaux: { zap: 9, plume: 2, inconnu: 1, clin: '1' }, choisi: 'inconnu', energie: -4, vu: 'oui' } });
  assert.deepEqual(drole.pouvoirs, { niveaux: { plume: 2 }, choisi: 'plume', energie: energie.max, vu: false });
  for (const pouvoirs of [null, 3, [], 'zap', { niveaux: null }]) assert.deepEqual(relire({ ...vieux, pouvoirs }).pouvoirs.niveaux, {});
});
