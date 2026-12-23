// Test dans un vrai navigateur, depuis un sous-dossier comme sur GitHub Pages.
// Voir tests/outils.mjs pour les variables d'environnement.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CAPTURES, coder, lireSauvegarde, navigateur, ouvrir, servir, verifierMiseEnPage } from './outils.mjs';

const { url, fermer } = await servir();
let echecs = 0;

async function essai(nom, fonction) {
  const debut = Date.now();
  try {
    await fonction();
    console.log(`ok     ${nom} (${((Date.now() - debut) / 1000).toFixed(1)} s)`);
  } catch (erreur) {
    echecs += 1;
    console.log(`ECHEC  ${nom}\n       ${erreur.message.split('\n').join('\n       ')}`);
  }
}

const sansConsole = (journal) => assert.deepEqual(journal, [], 'la console doit rester vide');

await essai('le jeu démarre depuis un sous-dossier et la chambre s’affiche', async () => {
  const { page, journal, fermer: finir } = await ouvrir(url);
  await page.waitForSelector('#chambre canvas');
  await page.waitForTimeout(600);
  sansConsole(journal);
  await finir();
});

await essai('coder, publier, acheter, recharger : tout est conservé', async () => {
  const { page, journal, fermer: finir } = await ouvrir(url);
  await page.waitForSelector('#chambre canvas');
  await coder(page, 40);
  // Le rechargement déclenche la sauvegarde de fermeture de page.
  await page.reload();
  assert.equal((await lireSauvegarde(page)).lignesProjet, 40);
  await coder(page, 20);
  await page.click('#bouton-publier');
  await page.click('#onglet-boutique');
  await page.click('[data-article="chaise"]');
  await page.waitForTimeout(300);
  await page.reload();
  const apres = await lireSauvegarde(page);
  assert.equal(apres.publies, 1);
  assert.equal(apres.materiel.chaise, 1);
  assert.ok(apres.argent >= 10 && apres.argent < 14, `argent : ${apres.argent}`);
  sansConsole(journal);
  await finir();
});

await essai('une sauvegarde corrompue relance une partie neuve', async () => {
  for (const sauvegarde of ['{"version":1,"argent":', '{"version":1,"argent":-3}', 'n’importe quoi']) {
    const { page, journal, fermer: finir } = await ouvrir(url, { sauvegarde });
    await page.waitForTimeout(200);
    assert.match(await page.textContent('#argent'), /^0\s€$/);
    await coder(page);
    await page.waitForFunction(() => document.getElementById('projet-compte').textContent.startsWith('1 / 60'));
    sansConsole(journal);
    await finir();
  }
});

await essai('« Nouvelle partie » demande confirmation avant d’effacer', async () => {
  const { page, journal, fermer: finir } = await ouvrir(url);
  await coder(page, 12);
  await page.click('#bouton-nouvelle');
  await page.click('#dialogue-non');
  assert.match(await page.textContent('#projet-compte'), /^12 /);
  await page.click('#bouton-nouvelle');
  await page.click('#dialogue-oui');
  await page.waitForTimeout(100);
  assert.match(await page.textContent('#projet-compte'), /^0 /);
  await page.reload();
  assert.equal((await lireSauvegarde(page)).lignesProjet, 0);
  sansConsole(journal);
  await finir();
});

const TAILLES = [[390, 844], [1280, 720], [360, 640], [390, 664], [844, 390], [640, 360], [768, 1024], [1920, 1080]];

await essai(`aucun débordement ni texte coupé, ${TAILLES.length} tailles d’écran`, async () => {
  const defauts = [];
  for (const [l, h] of TAILLES) {
    const { page, journal, fermer: finir } = await ouvrir(url, { l, h, densite: l < 900 ? 2 : 1 });
    await page.waitForSelector('#chambre canvas');
    for (const onglet of await page.$$eval('#onglets [data-onglet]', (b) => b.map((x) => x.dataset.onglet))) {
      await page.click(`#onglet-${onglet}`);
      await page.waitForTimeout(250);
      for (const defaut of await verifierMiseEnPage(page)) defauts.push(`${l}x${h} ${onglet} : ${defaut}`);
      await page.screenshot({ path: join(CAPTURES, `${l}x${h}-${onglet}.png`) });
    }
    sansConsole(journal);
    await finir();
  }
  assert.deepEqual(defauts, []);
});

console.log(`\nCaptures : ${CAPTURES}`);
await navigateur.close();
fermer();
console.log(echecs === 0 ? 'Tous les essais passent.' : `${echecs} essai(s) en échec.`);
process.exitCode = echecs === 0 ? 0 : 1;
