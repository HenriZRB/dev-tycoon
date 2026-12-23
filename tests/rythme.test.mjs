// Le rythme de la partie, joué par un robot : node --test tests/rythme.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jouer } from './robot.mjs';

test('la partie avance à un bon rythme, sans blocage ni emballement', () => {
  const { jalons } = jouer();
  const minutes = (nom) => {
    assert.ok(jalons.has(nom), `étape jamais atteinte : ${nom}`);
    return jalons.get(nom).temps / 60;
  };
  const dans = (nom, de, a) => {
    const m = minutes(nom);
    assert.ok(m >= de && m <= a, `${nom} : ${m.toFixed(1)} min, attendu entre ${de} et ${a}`);
  };
  dans('PC 1', 0, 1);
  dans('PC 2', 2, 12);
  dans('petitHangar', 12, 45);
  dans('moyenHangar', 45, 150);
  dans('grandHangar', 75, 240);
  dans('fin', 95, 360);
});
