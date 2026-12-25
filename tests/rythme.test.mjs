// Le rythme de la partie, jouée par un joueur automatique : node --test tests/rythme.test.mjs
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
  // Les robots épargnent des gestes, sans expédier la partie.
  const seul = jouer({ robots: false }).jalons.get('fin').temps / 60;
  assert.ok(Math.abs(minutes('fin') / seul - 1) < 0.15, `${minutes('fin').toFixed(1)} min avec les robots, ${seul.toFixed(1)} sans`);
});

test('au port, il y a toujours un prochain achat en vue, avec ou sans l’équipe', () => {
  const { jalons, creux } = jouer({ dernier: 'terminal' });
  const quand = (nom, liste = jalons) => {
    assert.ok(liste.has(nom), `jamais atteint : ${nom}`);
    return liste.get(nom).temps / 60;
  };
  const port = ['remise', 'chambreFroide', 'tonneau', 'bateaux', 'conteneurs', 'verriere', 'silo', 'terminal'];
  port.forEach((id, i) => { if (i) assert.ok(quand(id) > quand(port[i - 1]) && quand(id) - quand(port[i - 1]) < 45, `${id} : ${quand(id).toFixed(0)} min`); });
  assert.ok(quand('terminal') > 180 && quand('terminal') < 300, `terminal : ${quand('terminal').toFixed(0)} min`);
  const long = creux.reduce((a, b) => (b.duree > a.duree ? b : a));
  assert.ok(long.duree < 11 * 60, `${(long.duree / 60).toFixed(1)} min sans rien pouvoir acheter, à ${(long.temps / 60).toFixed(0)} min`);
  // Quand ils agrandissent l'affaire et qu'il ne s'occupe que de son IA, l'affaire grandit à peu près au même pas.
  const { partie, jalons: ensemble } = jouer({ auto: true, heuresMax: 2.6 });
  for (const id of ['grandHangar', 'remise']) assert.ok(quand(id, ensemble) > quand(id) * 0.62 && quand(id, ensemble) < quand(id) * 1.3, `${id} : ${quand(id, ensemble).toFixed(1)} min quand ils achètent eux-mêmes, ${quand(id).toFixed(1)} sans eux`);
  assert.ok(partie.machines('remise').some((m) => m.marche), 'et ils y montent des tours');
});
