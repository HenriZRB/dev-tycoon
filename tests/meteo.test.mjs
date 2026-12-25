// Le temps qu'il fait, sans affichage : node --test tests/meteo.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { estHiver, meteo } from '../js/logique/meteo.js';

const heures = (jusqua, pas = 0.1) => Array.from({ length: Math.round(jusqua / pas) }, (_, i) => i * pas);

test('tout reste entre 0 et 1, et rien ne saute d’un coup', () => {
  for (const mois of [0, 5, 11]) {
    let avant = null;
    for (const h of heures(600, 0.02)) {
      const m = meteo(h, mois, mois === 11);
      for (const [nom, v] of Object.entries(m)) {
        assert.ok(v >= 0 && v <= 1, `${nom} = ${v} à ${h}`);
        if (avant) assert.ok(Math.abs(v - avant[nom]) < 0.06, `${nom} saute à ${h.toFixed(2)}`);
      }
      avant = m;
    }
  }
});

test('il neige l’hiver, il pleut le reste de l’année, et il fait beau une bonne partie du temps', () => {
  for (let mois = 0; mois < 12; mois += 1) {
    const vus = heures(2400, 0.5).map((h) => meteo(h, mois));
    const part = (f) => vus.filter(f).length / vus.length;
    assert.equal(part((m) => (estHiver(mois) ? m.pluie + m.mouille + m.orage : m.neige + m.tapis) > 0), 0);
    assert.ok(part((m) => m.couvert < 0.1) > 0.35, `mois ${mois} : ${part((m) => m.couvert < 0.1)}`);
    const tombe = part((m) => m.pluie + m.neige > 0.5);
    assert.ok(tombe > 0.08 && tombe < 0.36, `mois ${mois} : ${tombe}`);
  }
});

test('le sol se mouille après le ciel, puis sèche ; à Noël il reste blanc', () => {
  const juin = heures(2400).map((h) => meteo(h, 5));
  assert.ok(juin.some((m) => m.pluie < 0.05 && m.mouille > 0.3), 'la rue reste mouillée un moment');
  assert.ok(juin.some((m) => m.mouille === 0));
  assert.ok(heures(2400).every((h) => meteo(h, 11, true).tapis >= 0.6));
  assert.ok(heures(2400).some((h) => meteo(h, 0).tapis === 0), 'en janvier, elle fond');
});

test('la toute première soirée : la neige en décembre, le beau temps l’été', () => {
  const depart = CONFIG.temps.heureDepart;
  assert.ok(meteo(depart, 11, true).neige > 0.5);
  assert.equal(meteo(depart, 6).couvert, 0);
});
