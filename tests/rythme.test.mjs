// Le rythme de la partie, jouée par un joueur automatique : node --test tests/rythme.test.mjs
// Les bornes viennent de mesures sur trois graines (11, 3 et 29). Le joueur automatique ne se trompe jamais et ne flâne pas : un vrai joueur va moins vite.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { quartierDuLieu } from '../js/monde/plan.js';
import { jouer } from './robot.mjs';

const PORT = Object.keys(CONFIG.lieux).filter((id) => quartierDuLieu(id) === 'port');

/** De quoi vérifier une partie : quand arrive chaque étape, et la plus longue attente entre deux achats. */
function lire({ jalons, creux }) {
  const quand = (nom) => {
    assert.ok(jalons.has(nom), `jamais atteint : ${nom}`);
    return jalons.get(nom).temps / 60;
  };
  const dans = (nom, de, a) => assert.ok(quand(nom) >= de && quand(nom) <= a, `${nom} : ${quand(nom).toFixed(1)} min, attendu entre ${de} et ${a}`);
  const long = creux.reduce((a, b) => (b.duree > a.duree ? b : a));
  assert.ok(long.duree < 10 * 60, `${(long.duree / 60).toFixed(1)} min sans rien acheter, à ${(long.temps / 60).toFixed(0)} min`);
  return { quand, dans };
}

test('la partie avance à un bon rythme, seul ou avec des robots pour monter', () => {
  const [seul, aide, lent] = [{ robots: false }, {}, { robots: false, flane: 30, heuresMax: 1.6 }].map((o) => lire(jouer({ dernier: 'terminal', heuresMax: 2.2, ...o })));
  for (const { dans } of [seul, aide]) {
    dans('PC 1', 0, 1);
    dans('PC 2', 2, 12);
    dans('petitHangar', 10, 25);
    dans('moyenHangar', 25, 60);
    dans('grandHangar', 80, 130);
  }
  // La première étoile, même pour quelqu'un qui prend son temps.
  for (const { dans } of [seul, aide, lent]) dans('étoile', 42, 75);
  // Les robots épargnent des gestes, sans expédier la partie.
  const [a, b] = [aide, seul].map(({ quand }) => quand('étoile'));
  assert.ok(Math.abs(a / b - 1) < 0.15, `première étoile : ${a.toFixed(1)} min avec les robots, ${b.toFixed(1)} sans`);
});

test('l’équipe qui agrandit l’affaire s’étend jusqu’au bout du port, et le joueur garde l’avance', () => {
  const heuresMax = 2.6;
  const equipe = jouer({ auto: true, dernier: 'terminal', heuresMax });
  const { dans } = lire(equipe);
  dans('grandHangar', 40, 70);
  dans('étoile', 42, 75);
  dans('remise', 50, 90);
  dans('terminal', 105, 155);
  for (const id of PORT) assert.ok(equipe.partie.machines(id).some((m) => m.marche), `rien ne tourne : ${id}`);
  // Avec le même temps, quelqu'un qui choisit tout lui-même gagne davantage.
  const seul = jouer({ robots: false, dernier: 'terminal', heuresMax });
  const [a, b] = [equipe, seul].map(({ partie }) => partie.etat.stats.gagne);
  assert.ok(a > b * 0.3 && a < b, `${Math.round(a / 1e6)} M€ pour l’équipe, ${Math.round(b / 1e6)} M€ pour lui`);
});

test('d’étoile en étoile : chaque nouvelle vie est assez longue pour en profiter, sans traîner', () => {
  const { jalons } = jouer({ auto: true, dernier: 'terminal', etoiles: 4, heuresMax: 3.2 });
  const etoiles = ['étoile', '2/étoile', '3/étoile', '4/étoile'].map((nom) => (jalons.get(nom)?.temps ?? Infinity) / 60);
  etoiles.forEach((t, i) => { if (i) assert.ok(t - etoiles[i - 1] > 10 && t - etoiles[i - 1] < 50, `étoiles à ${etoiles.map((x) => x.toFixed(0)).join(', ')} min`); });
});
