/**
 * Le vrai jeu dans un vrai navigateur (Chromium, avec Playwright) :
 *   npm install playwright && npx playwright install chromium
 *   node --test tests/navigateur.test.mjs
 * L'horloge est pilotée par le test : des minutes de jeu passent en quelques secondes.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat } from '../js/logique/etat.js';
import { OBJETS } from '../js/monde/plan.js';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const RACINE = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.gz': 'application/gzip', '.woff2': 'font/woff2' };

let serveur;
let navigateur;
let adresse;

before(async () => {
  // Le jeu est servi dans un sous-dossier, comme sur GitHub Pages.
  serveur = createServer(async (demande, reponse) => {
    const chemin = decodeURIComponent(new URL(demande.url, 'http://x').pathname).replace(/^\/jeu\//, '/');
    const fichier = normalize(join(RACINE, chemin.endsWith('/') ? `${chemin}index.html` : chemin));
    try {
      if (!demande.url.startsWith('/jeu/') || !fichier.startsWith(RACINE)) throw new Error('hors du jeu');
      const contenu = await readFile(fichier);
      reponse.writeHead(200, { 'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream' }).end(contenu);
    } catch {
      reponse.writeHead(404).end();
    }
  });
  await new Promise((pret) => { serveur.listen(0, '127.0.0.1', pret); });
  adresse = `http://127.0.0.1:${serveur.address().port}/jeu/`;
  navigateur = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

/** Ouvre le jeu, avec une horloge que le test fait avancer lui-même. */
async function ouvrir({ l = 1280, h = 720, tactile = false, sauvegarde = null, jouer = true, contexte = null } = {}) {
  const ctx = contexte ?? await navigateur.newContext({ viewport: { width: l, height: h }, hasTouch: tactile, isMobile: tactile, locale: 'fr-FR' });
  const page = await ctx.newPage();
  const journal = [];
  // « GL Driver Message » vient de la carte graphique simulée, pas du jeu.
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) journal.push(`${m.type()} : ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => journal.push(`exception : ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) journal.push(`${r.status()} : ${r.url()}`); });
  await page.route(/\/js\/main\.js/, async (r) => {
    const code = await readFile(join(RACINE, 'js/main.js'), 'utf8');
    await r.fulfill({ contentType: 'text/javascript', body: `${code}\n;globalThis.jeu = { partie, joueur, collisions, portable, sauver, get choix() { return choix; }, get mode() { return mode; }, get lieu() { return lieu; }, get but() { return guide(partie, lieu, { porteOuverte: porte.ouverte, dedans: dedans() }).cible; } };\nmoteur.dessiner = () => {};` });
  });
  await page.addInitScript((texte) => {
    let horloge = 1000;
    let file = [];
    performance.now = () => horloge;
    window.requestAnimationFrame = (f) => file.push(f);
    window.avancer = (secondes) => {
      for (let i = 0; i < Math.max(1, Math.round(secondes * 30)); i += 1) {
        horloge += 1000 / 30;
        const f = file;
        file = [];
        for (const g of f) g(horloge);
      }
    };
    if (texte !== null && !sessionStorage.getItem('pose')) {
      localStorage.setItem('ia-factory:partie', texte);
      sessionStorage.setItem('pose', '1');
    }
  }, sauvegarde === null || typeof sauvegarde === 'string' ? sauvegarde : JSON.stringify(sauvegarde));
  await page.goto(adresse);
  await page.waitForFunction(() => document.body.classList.contains('pret') && globalThis.jeu, null, { timeout: 90000, polling: 100 });
  const o = {
    ctx, page, journal,
    avancer: (s) => page.evaluate((x) => window.avancer(x), s),
    lire: (f) => page.evaluate(f),
    objectif: () => page.evaluate(() => (document.getElementById('objectif').hidden ? '' : document.getElementById('objectif-texte').textContent)),
    viser: (p) => page.evaluate((c) => {
      const { joueur } = globalThis.jeu;
      const [dx, dy, dz] = [c.x - joueur.yeux.x, c.y - joueur.yeux.y, c.z - joueur.yeux.z];
      joueur.cap = Math.atan2(dx, dz);
      joueur.tangage = Math.atan2(dy, Math.hypot(dx, dz));
      window.avancer(0.03);
      return globalThis.jeu.choix ? { texte: globalThis.jeu.choix.texte, ok: globalThis.jeu.choix.ok, agir: Boolean(globalThis.jeu.choix.agir) } : null;
    }, p),
    agir: async () => {
      await page.keyboard.press('KeyE');
      await o.avancer(1.4);
      // Quelques actions s'enchaînent avec un petit délai réel.
      await page.waitForTimeout(320);
      await o.avancer(0.2);
    },
    /** Marche pour de vrai, touche Z enfoncée, jusqu'à la distance voulue. */
    aller: async (x, z, distance = 0.25) => {
      await page.keyboard.down('KeyW');
      const fin = await page.evaluate(([cx, cz, d]) => {
        const { joueur } = globalThis.jeu;
        for (let i = 0; i < 700 && Math.hypot(cx - joueur.position.x, cz - joueur.position.z) > d; i += 1) {
          joueur.cap = Math.atan2(cx - joueur.position.x, cz - joueur.position.z);
          window.avancer(0.03);
        }
        return Math.hypot(cx - joueur.position.x, cz - joueur.position.z);
      }, [x, z, distance]);
      await page.keyboard.up('KeyW');
      await o.avancer(0.3);
      return fin;
    },
    /** Suit les consignes du jeu, comme un joueur qui débute, jusqu'à la phrase donnée. */
    suivre: async (fin, max = 30) => {
      const faits = [];
      for (let i = 0; i < max; i += 1) {
        const phrase = await o.objectif();
        if (fin.test(phrase)) return faits;
        const but = await page.evaluate(() => globalThis.jeu.but);
        if (!but) {
          await o.avancer(1);
          continue;
        }
        const pos = await page.evaluate(() => ({ x: globalThis.jeu.joueur.position.x, z: globalThis.jeu.joueur.position.z }));
        const d = Math.hypot(but.x - pos.x, but.z - pos.z);
        if (d > 1.9) await o.aller(but.x, but.z, 1.5);
        const vise = await o.viser({ x: but.x, y: but.y - 0.45, z: but.z });
        assert.ok(vise?.agir, `« ${phrase} » : rien à faire en visant (${JSON.stringify(vise)})`);
        faits.push(vise.texte);
        if (process.env.TRACE) console.log(`${phrase.padEnd(52)} ${vise.texte} (${d.toFixed(1)} m)`);
        await o.agir();
      }
      assert.fail(`consigne « ${await o.objectif()} » toujours affichée après ${max} actions`);
    },
  };
  if (jouer) {
    await page.click('#jouer');
    await o.avancer(0.2);
  }
  return o;
}

const pcAllume = () => ({ genre: 'pc', pieces: { boitier: 0, carteMere: 0, processeur: 0, ventirad: 0, memoire: 0, alimentation: 0, ventilateurs: 0 }, gpu: [0], courant: true, reseau: true, marche: true });

const commander = async (j, bouton) => {
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-navigateur');
  await j.page.click(bouton);
  await j.avancer(CONFIG.livraison.delai + 1);
};

test('du laptop au premier PC allumé, en suivant les consignes', async () => {
  const j = await ouvrir();
  assert.match(await j.objectif(), /laptop/);
  await j.aller(-0.35, -8.6);
  assert.equal((await j.viser({ x: -0.35, y: 4.06, z: -7.72 })).texte, 'Utiliser le laptop');
  await commander(j, '[data-pack="debutant"]');
  const faits = await j.suivre(/Ton IA gagne|mail/);
  assert.equal(faits.filter((t) => t === 'FIT').length, CONFIG.montage.length, 'un FIT par pièce');
  assert.equal(faits.filter((t) => t === 'BRANCHER').length, 2, 'courant et Ethernet');
  assert.ok(await j.lire(() => jeu.partie.revenu() > 0));
  assert.deepEqual(j.journal, []);

  // Recharger la page rend la même partie.
  const avant = await j.lire(() => { jeu.sauver(); return JSON.stringify(jeu.partie.etat); });
  await j.page.reload();
  await j.page.waitForFunction(() => document.body.classList.contains('pret') && globalThis.jeu, null, { timeout: 90000, polling: 100 });
  assert.equal(await j.page.textContent('#jouer'), 'Continuer');
  assert.deepEqual(JSON.parse(await j.lire(() => JSON.stringify(jeu.partie.etat))), JSON.parse(avant));
  await j.ctx.close();
});

test('un contrat s’accepte depuis le mail et rapporte à la fin', async () => {
  const etat = nouvelEtat();
  etat.temps = 60;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ sauvegarde: etat });
  await j.avancer(CONFIG.contrats.premier + 1);
  assert.match(await j.objectif(), /mail/);
  await j.aller(-0.35, -8.6);
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-mail');
  await j.page.click('[data-contrat]');
  const { heures, paie } = await j.lire(() => jeu.partie.etat.contrats.actifs[0]);
  const avant = await j.lire(() => jeu.partie.etat.argent);
  await j.avancer(heures * CONFIG.temps.secondesParHeure + 1);
  assert.ok(await j.lire(() => jeu.partie.etat.argent) >= avant + paie);
  assert.equal(await j.lire(() => jeu.partie.etat.stats.contrats), 1);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('déménager au petit hangar et y monter une tour', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: CONFIG.lieux.petitHangar.prix + 40000 });
  etat.stats.contrats = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ sauvegarde: etat });
  const avant = await j.lire(() => jeu.partie.revenu());
  await j.aller(-0.35, -8.6);
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-lieux');
  await j.page.click('[data-demenager="petitHangar"]');
  await j.page.waitForTimeout(400);
  await j.avancer(2);
  assert.equal(await j.lire(() => jeu.lieu), 'petitHangar', 'on arrive directement dans le hangar');
  assert.equal(await j.lire(() => jeu.partie.revenu()), avant, 'le PC de l’appartement continue de tourner');

  const { ordi } = OBJETS.petitHangar;
  await j.aller(ordi.x, ordi.z, 1.4);
  assert.equal((await j.viser({ x: ordi.x, y: 1.2, z: ordi.z })).texte, 'Utiliser la borne');
  await commander(j, '[data-tour="gx"]');
  await j.suivre(/^(?!.*(colis|FIT|tour|palettes|cartes graphiques|livreur))/i);
  const tour = await j.lire(() => jeu.partie.emplacement('petitHangar', 0).machine);
  assert.equal(tour.marche, true);
  assert.ok(tour.palettes.every((p) => p.gpu.length === 4));
  assert.ok(await j.lire(() => jeu.partie.revenu()) > avant);

  // Le menu ramène à l'appartement.
  await j.page.keyboard.press('KeyM');
  await j.page.click('#menu-lieux button');
  await j.page.waitForTimeout(400);
  await j.avancer(0.2);
  assert.equal(await j.lire(() => jeu.lieu), 'appart');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('une sauvegarde abîmée laisse jouer, une nouvelle partie demande confirmation', async () => {
  const j = await ouvrir({ sauvegarde: '{"version":1,"argent":' });
  assert.equal(await j.lire(() => jeu.partie.etat.argent), CONFIG.depart.argent);
  await j.lire(() => { jeu.partie.etat.argent = 5; });
  await j.page.keyboard.press('KeyM');
  await j.page.click('#menu-nouvelle');
  assert.equal(await j.lire(() => jeu.partie.etat.argent), 5, 'un seul clic ne suffit pas');
  await j.page.click('#menu-nouvelle');
  assert.equal(await j.lire(() => jeu.partie.etat.argent), CONFIG.depart.argent);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('tout tient à l’écran, du petit téléphone au grand moniteur', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 1234567, main: { type: 'boitier', niveau: 0, qte: 1 }, joueur: { x: -0.28, y: 3.2, z: -11.6, cap: Math.PI, tangage: -0.2 } });
  for (const [l, h, tactile] of [[360, 640, true], [390, 844, true], [844, 390, true], [768, 1024, true], [1280, 720, false], [1920, 1080, false]]) {
    const j = await ouvrir({ l, h, tactile, sauvegarde: etat });
    await j.avancer(0.5);
    const nom = `${l}x${h}`;
    const boites = await j.lire(() => ['chiffres', 'bouton-menu', 'objectif', 'invite', 'bouton-action', 'bouton-poser', 'bouton-saut'].map((id) => {
      const e = document.getElementById(id);
      const { left, top, right, bottom, width, height } = e.getBoundingClientRect();
      return { id, left, top, right, bottom, width, height, visible: width > 0 && getComputedStyle(e).visibility === 'visible' };
    }).filter((b) => b.visible));
    for (const b of boites) assert.ok(b.left >= 0 && b.top >= 0 && b.right <= l && b.bottom <= h, `${nom} : ${b.id} sort de l’écran`);
    for (const b of boites.filter((x) => x.id.startsWith('bouton'))) assert.ok(b.width >= 44 && b.height >= 44, `${nom} : ${b.id} trop petit`);
    for (const [i, a] of boites.entries()) for (const b of boites.slice(i + 1)) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${nom} : ${a.id} recouvre ${b.id}`);
    // Le laptop : aucun débordement sur le côté.
    for (const appli of ['accueil', 'navigateur', 'mail', 'ia', 'lieux']) {
      await j.page.evaluate((a) => jeu.portable.ouvrir(a), appli);
      const trop = await j.lire(() => {
        const zone = document.getElementById('portable-corps');
        const defile = [...document.querySelectorAll('.fenetre, .contenu-page')].some((e) => e.scrollWidth > e.clientWidth + 1);
        return defile || zone.scrollWidth > zone.clientWidth + 1;
      });
      assert.equal(trop, false, `${nom} : ${appli} déborde`);
    }
    assert.deepEqual(j.journal, [], nom);
    await j.ctx.close();
  }
});

test('marcher et sauter au hasard ne fait jamais sortir du décor', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 1000 });
  for (const lieu of Object.values(etat.lieux)) lieu.achete = true;
  const j = await ouvrir({ sauvegarde: etat });
  // Le temps que les rideaux des hangars s'ouvrent.
  await j.avancer(4);
  const soucis = await j.page.evaluate((essais) => {
    let a = 20261223;
    const r = () => {
      a = (a * 16807) % 2147483647;
      return a / 2147483647;
    };
    const { joueur } = globalThis.jeu;
    const departs = [[0, 3.2, -10], [4.2, 3.2, -12.4], [5.4, 0, -5], [0, 0, 0], [-40, 0, 0], [-44, 0, 5], [6.6, 0, -8.5], [13, 0, -12], [19, 0, 12], [30, 0, -15], [35, 0, 9], [44, 0, 0], [19.7, 0, -7], [32, 0, 18]];
    const trouves = [];
    for (let i = 0; i < essais; i += 1) {
      const [x, y, z] = departs[i % departs.length];
      joueur.placer({ x, y, z, cap: r() * 6.28, tangage: 0 });
      let virage = 0;
      for (let t = 0; t < 60; t += 1 / 30) {
        virage -= 1 / 30;
        if (virage <= 0) {
          joueur.cap += (r() - 0.5) * 3.4;
          virage = 0.3 + r() * 2.2;
        }
        joueur.avancer(1 / 30, { avant: 1, cote: 0, course: r() < 0.5, saut: r() < 0.04 });
        const p = joueur.position;
        if (p.y < -0.45 || p.y > 9 || p.x < -47.6 || p.x > 46.8 || p.z < -33.5 || p.z > 26.8) {
          trouves.push(`parti de ${[x, y, z]}, arrivé en ${[p.x, p.y, p.z].map((v) => v.toFixed(1))}`);
          break;
        }
      }
    }
    return trouves;
  }, Number(process.env.PROMENADES ?? 140));
  assert.deepEqual(soucis, []);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});
