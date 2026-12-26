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
import { after, afterEach, before, test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat } from '../js/logique/etat.js';
import { tourPleine } from '../js/logique/machines.js';
import { COMMERCES, EMPLACEMENTS, HANGARS, OBJETS, VENTES } from '../js/monde/plan.js';
import { QUAI } from '../js/monde/quartiers/plan.js';
import { PLACE, VIADUC } from '../js/monde/ville/carte.js';
import { ETALS } from '../js/monde/ville/marche/plan.js';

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
// Un test raté laisserait sa page ouverte, et la mémoire se remplirait.
afterEach(async () => {
  for (const ctx of navigateur?.contexts() ?? []) await ctx.close().catch(() => {});
});

after(async () => {
  await navigateur?.close();
  serveur?.close();
});

/** Ouvre le jeu, avec une horloge que le test fait avancer lui-même. */
async function ouvrir({ l = 1280, h = 720, tactile = false, manette = false, sauvegarde = null, jouer = true, contexte = null, url = adresse, avant = null, date = '2026-06-15T12:00:00' } = {}) {
  const ctx = contexte ?? await navigateur.newContext({ viewport: { width: l, height: h }, hasTouch: tactile, isMobile: tactile, locale: 'fr-FR' });
  // Le jeu se décore à Noël : hors de ce test-là, c'est toujours un jour de juin.
  await ctx.addInitScript((debut) => {
    const Vraie = Date;
    const ecart = new Vraie(debut).getTime() - Vraie.now();
    globalThis.Date = class extends Vraie {
      constructor(...a) { super(...(a.length ? a : [Vraie.now() + ecart])); }

      static now() { return Vraie.now() + ecart; }
    };
  }, date);
  const page = await ctx.newPage();
  // Une machine chargée met parfois plus de trente secondes à tout préparer.
  page.setDefaultTimeout(120000);
  const journal = [];
  // « GL Driver Message » vient de la carte graphique simulée, pas du jeu.
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) journal.push(`${m.type()} : ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => journal.push(`exception : ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) journal.push(`${r.status()} : ${r.url()}`); });
  await page.route(/\/js\/main\.js/, async (r) => {
    const code = await readFile(join(RACINE, 'js/main.js'), 'utf8');
    await r.fulfill({ contentType: 'text/javascript', body: `${code}\n;globalThis.jeu = { partie, joueur, collisions, quartiers, rue, metro, commerces, entretien, portable, sauver, camera, machines, portables, frigo, actions, couette, chats, calin, robots3d, coups, bagarre, etourdi, pouvoirs, pluie, largage, etoiles3d, get choix() { return choix; }, get mode() { return mode; }, get lieu() { return lieu; }, get but() { return guide(partie, lieu, { porteOuverte: porte.ouverte, dedans: dedans() }).cible; } };\nmoteur.dessiner = () => {};` });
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
  // Une DualSense simulée, telle que Safari la présente.
  if (manette) {
    await page.addInitScript(() => {
      const pad = { id: 'DualSense Wireless Controller Extended Gamepad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), secousses: 0 };
      pad.vibrationActuator = { playEffect: () => { pad.secousses += 1; return Promise.resolve('complete'); } };
      Object.assign(window, { pad, padBranche: true });
      navigator.getGamepads = () => [window.padBranche ? pad : null, null, null, null];
    });
  }
  if (avant) await page.addInitScript(avant);
  await page.goto(url);
  await page.waitForFunction(() => document.body.classList.contains('pret') && globalThis.jeu, null, { timeout: 90000, polling: 100 });
  const BOUTONS = ['croix', 'rond', 'carre', 'triangle', 'l1', 'r1', 'l2', 'r2', 'creer', 'options', 'l3', 'r3', 'haut', 'bas', 'gauche', 'droite'];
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
    /** Un appui sur un bouton de la manette. */
    bouton: (nom) => page.evaluate((i) => {
      window.pad.buttons[i] = { pressed: true, value: 1 };
      window.avancer(0.03);
      window.pad.buttons[i] = { pressed: false, value: 0 };
      window.avancer(0.03);
    }, BOUTONS.indexOf(nom)),
    /** Texte du bouton choisi à la manette. */
    choisi: () => page.evaluate(() => document.querySelector('.choisi')?.textContent.trim()),
    /** Où se trouve ce point du monde sur l'écran ? */
    ecran: (p) => page.evaluate((q) => {
      const v = globalThis.jeu.joueur.yeux.clone().set(q.x, q.y, q.z).project(globalThis.jeu.camera);
      return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight];
    }, p),
    agir: async () => {
      if (manette) await o.bouton('carre');
      else await page.keyboard.press('KeyE');
      await o.avancer(1.4);
      // Quelques actions s'enchaînent avec un petit délai réel.
      await page.waitForTimeout(320);
      await o.avancer(0.2);
    },
    /** Marche pour de vrai, touche Z ou stick en avant, jusqu'à la distance voulue. */
    aller: async (x, z, distance = 0.25) => {
      if (manette) await page.evaluate(() => { window.pad.axes[1] = -1; });
      else await page.keyboard.down('KeyW');
      const fin = await page.evaluate(([cx, cz, d]) => {
        const { joueur } = globalThis.jeu;
        for (let i = 0; i < 700 && Math.hypot(cx - joueur.position.x, cz - joueur.position.z) > d; i += 1) {
          joueur.cap = Math.atan2(cx - joueur.position.x, cz - joueur.position.z);
          window.avancer(0.03);
        }
        return Math.hypot(cx - joueur.position.x, cz - joueur.position.z);
      }, [x, z, distance]);
      if (manette) await page.evaluate(() => { window.pad.axes[1] = 0; });
      else await page.keyboard.up('KeyW');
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
    if (manette) await o.bouton('croix');
    else if (tactile) await page.tap('#jouer');
    else await page.click('#jouer');
    await o.avancer(0.2);
  }
  return o;
}

const pcAllume = () => ({ genre: 'pc', pieces: { boitier: 0, carteMere: 0, processeur: 0, ventirad: 0, memoire: 0, alimentation: 0, ventilateurs: 0 }, gpu: [0], courant: true, reseau: true, marche: true });

const robot = (id, reglages = {}) => ({ id, lieu: 'appart', actif: true, role: 'tout', poste: null, main: null, chantier: null, bilan: { montes: 0, contrats: 0 }, ...reglages });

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

test('toute l’installation à la manette, sans clavier ni écran tactile', async () => {
  const j = await ouvrir({ l: 844, h: 390, tactile: true, manette: true });
  assert.equal(await j.lire(() => jeu.mode), 'jeu', 'croix lance la partie');
  assert.equal(await j.lire(() => document.body.dataset.mode), 'manette');
  await j.bouton('croix');
  assert.ok(await j.lire(() => jeu.joueur.position.y > 3.2), 'croix fait sauter');
  await j.avancer(1);

  // Laptop : Navigateur, puis le premier pack.
  await j.aller(-0.35, -8.6);
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.avancer(0.1);
  assert.equal(await j.choisi(), 'Navigateur');
  await j.bouton('droite');
  assert.equal(await j.choisi(), 'Mail');
  await j.bouton('gauche');
  await j.bouton('croix');
  await j.avancer(0.1);
  await j.bouton('r1');
  await j.avancer(0.1);
  assert.equal(await j.lire(() => document.querySelector('.rayons .actif').textContent), 'Cartes graphiques', 'R1 change de rayon');
  await j.bouton('l1');
  await j.avancer(0.1);
  assert.match(await j.choisi(), /^En pièces/);
  await j.bouton('croix');
  assert.equal(await j.lire(() => jeu.partie.etat.enRoute.length), 1, 'commande passée');
  await j.avancer(CONFIG.livraison.delai + 1);
  await j.suivre(/Ton IA gagne|mail/);
  assert.ok(await j.lire(() => jeu.partie.revenu() > 0));
  assert.ok(await j.lire(() => window.pad.secousses > 8), 'la manette vibre à chaque pièce posée');

  await j.bouton('options');
  assert.equal(await j.lire(() => jeu.mode), 'menu');
  await j.bouton('rond');
  assert.equal(await j.lire(() => jeu.mode), 'jeu');
  await j.lire(() => { window.padBranche = false; });
  await j.avancer(0.1);
  assert.equal(await j.lire(() => jeu.mode), 'menu', 'une manette éteinte met en pause');
  assert.match(await j.page.textContent('#menu-note'), /déconnectée/);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('au doigt, on touche directement les objets', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: 0.4, y: 3.2, z: -8.8, cap: 0, tangage: 0 } });
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat });
  const toucher = async (p) => {
    await j.page.touchscreen.tap(...await j.ecran(p));
    await j.avancer(1);
    await j.page.waitForTimeout(320);
    await j.avancer(0.2);
  };
  const placer = async (x, z, vers) => {
    await j.page.evaluate(([a, b]) => jeu.joueur.placer({ x: a, y: 3.2, z: b }), [x, z]);
    await j.avancer(0.2);
    await j.viser(vers);
  };
  const laptop = { x: -0.35, y: 4.1, z: -7.72 };
  await placer(1.9, -11, { x: 0.3, y: 4.2, z: -7.7 });
  await toucher(laptop);
  assert.equal(await j.lire(() => jeu.mode), 'jeu', 'trop loin pour le laptop');
  assert.match(await j.page.textContent('#messages'), /Approche-toi/);
  await placer(0.4, -8.8, { x: 0.1, y: 4.3, z: -7.7 });
  await toucher(laptop);
  assert.equal(await j.lire(() => jeu.mode), 'ordi');
  await j.page.tap('.appli-navigateur');
  await j.page.tap('[data-pack="debutant"]');
  await j.avancer(CONFIG.livraison.delai + 1);
  await placer(1.6, -12.2, { x: 3.4, y: 4.2, z: -11.9 });
  await toucher({ x: 3.4, y: 4.3, z: -12.5 });
  await placer(2.7, -12.3, { x: 4.4, y: 3.8, z: -12.1 });
  await toucher({ x: 4.35, y: 3.45, z: -12.45 });
  assert.ok(await j.lire(() => jeu.partie.main?.colis), 'colis en main');
  await placer(0.9, -10.6, { x: 0.6, y: 3.9, z: -12.6 });
  await j.page.touchscreen.tap(215, 690);
  await j.avancer(1);
  assert.equal(await j.lire(() => jeu.partie.etat.pieces.length), CONFIG.montage.length, 'colis ouvert');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('le laptop s’ouvre toujours sur le bureau, même si le doigt reste sur l’écran', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: -0.35, y: 3.2, z: -8.7, cap: 0, tangage: -0.55 } });
  for (const [l, h] of [[734, 331], [844, 390], [390, 664]]) {
    const j = await ouvrir({ l, h, tactile: true, sauvegarde: etat });
    const doigt = await j.ctx.newCDPSession(j.page);
    await j.avancer(0.3);
    for (const cible of ['#bouton-action', '#invite', '#bouton-action']) {
      await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
      const b = await j.page.locator(cible).boundingBox();
      const point = { x: Math.round(b.x + b.width * 0.35), y: Math.round(b.y + b.height / 2), id: 1 };
      await doigt.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await j.avancer(0.2);
      await j.page.waitForTimeout(450);
      await j.avancer(0.2);
      await doigt.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await j.page.waitForTimeout(120);
      assert.equal(await j.lire(() => jeu.mode), 'ordi', `${l}x${h}, ${cible}`);
      assert.equal(await j.lire(() => document.getElementById('portable').dataset.appli), 'accueil', `${l}x${h}, ${cible} : une application s’est ouverte toute seule`);
      await j.page.tap('#portable-fermer');
      assert.equal(await j.lire(() => jeu.mode), 'jeu');
      await j.avancer(0.2);
    }
    assert.deepEqual(j.journal, []);
    await j.ctx.close();
  }
});

test('un câble en main montre en blanc où il va se brancher', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, main: { cable: 'courant' }, joueur: { x: -0.6, y: 3.2, z: -11.4, cap: Math.PI, tangage: 0 } });
  etat.lieux.appart.emplacements[0].machine = { ...pcAllume(), courant: false, reseau: false, marche: false };
  const j = await ouvrir({ sauvegarde: etat });
  const trajet = () => j.lire(() => {
    const { fantome, matieres } = jeu.machines;
    return fantome ? { maillages: fantome.children.length, blanc: fantome.children.every((m) => [matieres.fantomeCable, matieres.fantomeCableCache].includes(m.material)) } : null;
  });
  const pc = await j.lire(() => { const { x, y, z } = jeu.machines.vue('appart', 0).place; return { x, y: y + 0.28, z }; });
  await j.viser({ x: 3, y: 4, z: -9 });
  assert.equal(await trajet(), null);
  assert.equal((await j.viser(pc)).texte, 'BRANCHER');
  const courant = await trajet();
  assert.ok(courant?.maillages >= 2 && courant.blanc);
  await j.agir();
  assert.equal(await j.lire(() => jeu.partie.emplacement('appart', 0).machine.courant), true);
  // Le câble Ethernet arrive en main tout seul, avec son propre aperçu.
  assert.equal(await j.lire(() => jeu.partie.main?.cable), 'reseau');
  await j.viser(pc);
  assert.ok((await trajet())?.blanc);
  await j.agir();
  assert.equal(await trajet(), null);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('se pencher sur un PC : toucher une pièce la retire, la retoucher la remet, et le PC entier se prend', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 500 });
  etat.stats.contrats = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const [place] = EMPLACEMENTS.appart;
  etat.joueur = { x: place.x, y: 3.2, z: place.z + 1.5, cap: Math.PI, tangage: -0.2 };
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  const toucher = async (dx, dy, dz) => {
    await j.page.touchscreen.tap(...await j.ecran({ x: place.x + dx, y: place.y + dy, z: place.z + dz }));
    await j.avancer(1);
  };
  const etatPC = () => j.lire(() => {
    const { machine } = jeu.partie.emplacement('appart', 0);
    return { mode: jeu.mode, main: jeu.partie.main?.type ?? (jeu.partie.main?.pc ? 'pc' : null), gpu: machine?.gpu.length ?? null, marche: machine?.marche ?? null, sol: jeu.partie.etat.pieces.length };
  });
  await j.viser({ x: place.x, y: place.y + 0.3, z: place.z });
  await toucher(0, 0.3, 0.12);
  assert.deepEqual(await etatPC(), { mode: 'penche', main: null, gpu: 1, marche: true, sol: 0 }, 'toucher le PC : on se penche dessus');
  assert.ok((await j.lire(() => [...document.querySelectorAll('.piece b')].map((b) => b.textContent))).includes('GX 50'), 'chaque pièce porte son nom');

  await toucher(-0.15, 0.308, 0.05);
  assert.deepEqual(await etatPC(), { mode: 'penche', main: 'carteGraphique', gpu: 0, marche: false, sol: 0 }, 'la carte est en main');
  await toucher(-0.15, 0.308, 0.05);
  assert.deepEqual(await etatPC(), { mode: 'penche', main: null, gpu: 1, marche: false, sol: 0 }, 'la carte est remise');
  await j.page.tap('[data-geste="allumer"]');
  await j.avancer(0.2);
  assert.equal((await etatPC()).marche, true);

  // Glisser fait le tour du PC, sans rien retirer.
  const angle = () => j.lire(() => jeu.camera.position.x);
  const avant = await angle();
  await j.lire(() => {
    const toile = document.getElementById('jeu');
    const doigt = (type, x) => (type === 'pointerdown' ? toile : window).dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: 190, bubbles: true }));
    doigt('pointerdown', 420);
    for (let x = 420; x >= 320; x -= 10) doigt('pointermove', x);
    doigt('pointerup', 320);
  });
  await j.avancer(1);
  assert.ok(Math.abs(await angle() - avant) > 0.25, 'la caméra tourne autour');
  assert.equal((await etatPC()).main, null);

  // Les mains pleines, prendre une autre pièce pose la première par terre.
  for (const type of ['ventirad', 'memoire']) {
    await j.page.tap(`.piece[data-piece="${type}"]`);
    await j.avancer(0.6);
    assert.equal((await etatPC()).main, type);
  }
  assert.equal((await etatPC()).sol, 1);
  await j.page.tap('.piece.fit');
  await j.avancer(1);
  await j.page.waitForTimeout(320);
  await j.avancer(0.6);
  assert.equal((await etatPC()).main, 'ventirad', 'la pièce posée à côté revient toute seule en main');
  await j.page.tap('.piece.fit');
  await j.avancer(0.8);

  await j.page.tap('[data-geste="retirer"]');
  await j.avancer(1);
  assert.deepEqual(await etatPC(), { mode: 'jeu', main: 'pc', gpu: null, marche: null, sol: 0 }, 'le PC entier est en main, et l’on recule');
  assert.equal((await j.viser({ x: place.x, y: place.y + 0.3, z: place.z })).texte, 'FIT');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('se pencher sur un PC à la manette', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 500 });
  etat.stats.contrats = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const [place] = EMPLACEMENTS.appart;
  etat.joueur = { x: place.x, y: 3.2, z: place.z + 1.5, cap: Math.PI, tangage: -0.2 };
  const j = await ouvrir({ l: 844, h: 390, tactile: true, manette: true, sauvegarde: etat });
  assert.equal((await j.viser({ x: place.x, y: place.y + 0.3, z: place.z })).texte, 'Regarder dedans');
  await j.bouton('carre');
  await j.avancer(1);
  assert.equal(await j.lire(() => jeu.mode), 'penche');
  const vues = new Set([await j.choisi()]);
  for (const sens of ['bas', 'droite', 'haut', 'bas', 'bas', 'bas', 'gauche', 'gauche']) {
    await j.bouton(sens);
    vues.add(await j.choisi());
  }
  assert.ok(vues.size >= 6, `la croix passe de pièce en pièce (${[...vues].join(', ')})`);
  while (!/Carte graphique/.test(await j.choisi())) {
    await j.bouton('haut');
    if (!/Carte graphique/.test(await j.choisi())) await j.bouton('droite');
  }
  await j.bouton('croix');
  await j.avancer(0.6);
  assert.equal(await j.lire(() => jeu.partie.main?.type), 'carteGraphique');
  assert.match(await j.choisi(), /^FIT/, 'le bouton choisi propose de la remettre');
  await j.bouton('croix');
  await j.avancer(0.6);
  assert.equal(await j.lire(() => jeu.partie.main), null);
  await j.bouton('rond');
  await j.avancer(0.8);
  assert.equal(await j.lire(() => jeu.mode), 'jeu');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('toutes les pièces du catalogue ont leur image et une forme saine, seules, montées ou dans une tour', async () => {
  const p = await ouvrir({ jouer: false });
  const defauts = await p.page.evaluate(async (config) => {
    const { cablesInternes, modele, vitreBoitier } = await import(new URL('js/monde/objets.js', document.baseURI).href);
    const liste = [];
    // Un seul nombre invalide suffit à noircir tous les reflets de la scène.
    const verifier = (nom, objet) => {
      let triangles = 0;
      objet.traverse((o) => {
        if (!o.geometry) return;
        triangles += o.geometry.index.count / 3;
        for (const [k, { array }] of Object.entries(o.geometry.attributes)) if (!array.every(Number.isFinite)) liste.push(`${nom} : ${k}`);
      });
      if (!triangles) liste.push(`${nom} : vide`);
    };
    for (const [type, { modeles }] of Object.entries(config.pieces)) {
      for (const n of modeles.keys()) {
        if (!(await fetch(`assets/vignettes/${type}-${n}.webp`)).ok) liste.push(`${type}-${n} : pas d’image`);
        for (const monte of [false, true]) verifier(`${type}-${n}`, modele(type, n, monte));
        const autres = { carteGraphique: ['cartePalette', 'carteVoisine', 'carteLoin'], tour: ['tourLoin'], palette: ['paletteLoin'] }[type] ?? [];
        for (const nom of autres) verifier(`${nom}-${n}`, modele(nom, n, true));
      }
    }
    for (const { id, pieces: { carteGraphique, ...pieces } } of config.packs) {
      if (!(await fetch(`assets/vignettes/pack-${id}.webp`)).ok) liste.push(`pack ${id} : pas d’image`);
      verifier(`câbles de ${id}`, cablesInternes({ genre: 'pc', pieces, gpu: [carteGraphique], marche: true }));
      verifier(`vitre de ${id}`, vitreBoitier(pieces.boitier));
    }
    for (const { id } of config.packsTour) if (!(await fetch(`assets/vignettes/packtour-${id}.webp`)).ok) liste.push(`tour ${id} : pas d’image`);
    return liste;
  }, CONFIG);
  assert.deepEqual(defauts, []);
  assert.deepEqual(p.journal, []);
  await p.ctx.close();
});

test('cinquante cartes sur un petit téléphone : la meilleure pour son budget, les familles au doigt, et un achat', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 5000, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 500;
  etat.lieux.petitHangar.achete = true;
  const j = await ouvrir({ l: 360, h: 740, tactile: true, sauvegarde: etat });
  const { modeles } = CONFIG.pieces.carteGraphique;
  const toucher = async (quoi) => {
    await j.page.waitForTimeout(350);
    await j.page.tap(quoi);
    await j.avancer(0.1);
  };
  const vu = () => j.lire(() => {
    const fenetre = document.querySelector('.fenetre');
    const { right } = document.getElementById('portable-fenetre').getBoundingClientRect();
    return {
      noms: [...document.querySelectorAll('.carte h3')].map((e) => e.textContent),
      vedette: document.querySelector('.vedette h3')?.textContent ?? null,
      deborde: fenetre.scrollWidth > fenetre.clientWidth || [...document.querySelectorAll('#portable-retour, #portable-solde, .carte .achat, .vedette .achat')].some((e) => e.getBoundingClientRect().right > right),
      petits: [...document.querySelectorAll('.gammes button, .carte .achat, .vedette .achat')].filter((e) => e.offsetHeight < 44).length,
      images: [...document.querySelectorAll('.carte img')].filter((e) => e.complete && e.naturalWidth).length,
    };
  });
  const parPrix = (garder) => modeles.filter(garder).sort((a, b) => a.prix - b.prix).map((m) => m.nom);
  const meilleure = (garder, somme) => modeles.filter((m) => garder(m) && m.prix <= somme).reduce((a, b) => (b.tf > a.tf ? b : a)).nom;
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await toucher('.appli-navigateur');
  await toucher('.rayons button:nth-child(2)');
  let rayon = await vu();
  assert.deepEqual(rayon.noms, parPrix((m) => !m.pro), 'toutes les cartes qui vont dans un PC, de la moins chère à la plus chère');
  assert.equal(rayon.vedette, meilleure((m) => !m.pro, 5000));
  assert.ok(rayon.images < rayon.noms.length / 2, `${rayon.images} images chargées pour ce qui se voit`);
  assert.deepEqual([rayon.deborde, rayon.petits], [false, 0]);
  await toucher('[data-gamme="eau"]');
  rayon = await vu();
  assert.deepEqual(rayon.noms, parPrix((m) => m.gamme === 'eau'));
  assert.equal(rayon.vedette, meilleure((m) => m.gamme === 'eau', 5000));

  // Pour un hangar, les modules d'abord. Trop chers : on sait combien il manque.
  await toucher('[data-rayon="tour"]');
  await toucher('.rayons button:last-child');
  await toucher('[data-quantite="1"]');
  await toucher('[data-gamme="folle"]');
  rayon = await vu();
  assert.deepEqual(rayon.noms, parPrix((m) => m.gamme === 'folle'));
  assert.equal(rayon.vedette, null);
  assert.match(await j.page.textContent('.fenetre .conseil'), /^Il te manque 2,39\s?M€/);
  assert.equal(rayon.deborde, false);
  await toucher('[data-gamme="jeu"]');
  const achat = modeles.findIndex((m) => m.nom === 'Requin 90');
  await toucher(`[data-produit="carteGraphique-${achat}"]`);
  assert.deepEqual(await j.lire(() => jeu.partie.etat.enRoute.map(({ lieu, articles }) => ({ lieu, articles }))), [{ lieu: 'petitHangar', articles: [{ type: 'carteGraphique', niveau: achat, qte: 1 }] }]);
  assert.equal(await j.lire(() => jeu.mode), 'jeu', 'le laptop se referme sur la commande');
  assert.deepEqual(j.journal, []);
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

test('allongé sur le lit, tout va deux fois plus vite', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: -1.6, y: 3.2, z: -9.5, cap: -Math.PI / 2, tangage: -0.35 } });
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  etat.contrats.prochain = 500;
  for (const manette of [false, true]) {
    const j = await ouvrir({ l: 844, h: 390, tactile: true, manette, sauvegarde: etat });
    await j.avancer(0.2);
    assert.equal(await j.lire(() => jeu.choix?.texte), 'T’allonger');
    if (manette) await j.bouton('carre');
    else await j.page.tap('#bouton-action');
    await j.avancer(1.5);
    assert.equal(await j.lire(() => jeu.mode), 'lit');
    const mesurer = () => j.lire(() => {
      const { temps, argent } = jeu.partie.etat;
      window.avancer(4);
      return { temps: jeu.partie.etat.temps - temps, gains: (jeu.partie.etat.argent - argent) / jeu.partie.revenu() };
    });
    const couche = await mesurer();
    assert.ok(Math.abs(couche.temps - 8) < 0.1 && Math.abs(couche.gains - 8) < 0.1, `8 secondes attendues : ${JSON.stringify(couche)}`);
    assert.match(await j.page.textContent('#revenu'), /temps ×2/);
    // On se lève avec le bouton, ou en poussant le stick.
    if (manette) await j.lire(() => { window.pad.axes[1] = -1; window.avancer(0.1); window.pad.axes[1] = 0; });
    else await j.page.tap('#bouton-action');
    await j.avancer(1.2);
    assert.equal(await j.lire(() => jeu.mode), 'jeu');
    const debout = await mesurer();
    assert.ok(Math.abs(debout.temps - 4) < 0.1);
    assert.doesNotMatch(await j.page.textContent('#revenu'), /×2/);
    assert.deepEqual(j.journal, []);
    await j.ctx.close();
  }
});

test('ouvrir le frigo, prendre une canette et la boire', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: -1.0, y: 3.2, z: -11.9, cap: Math.PI, tangage: 0 } });
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat });
  const toucher = async (p) => {
    await j.page.touchscreen.tap(...await j.ecran(p));
    await j.avancer(1.2);
  };
  const porte = await j.lire(() => jeu.frigo.cibles.porte);
  await j.viser(porte);
  await toucher(porte);
  assert.equal(await j.lire(() => jeu.frigo.ouvert), true);
  const the = await j.lire(() => jeu.frigo.cibles.boissons.find((b) => b.genre === 'the'));
  await j.viser(the);
  await toucher(the);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { boisson: 'the' });
  assert.equal(await j.lire(() => jeu.choix.texte), 'Boire');
  await j.page.tap('#bouton-action');
  await j.avancer(4);
  assert.equal(await j.lire(() => jeu.partie.main), null);
  assert.match(await j.page.textContent('#messages'), /plus vite/);
  // On s'éloigne : la porte se referme toute seule.
  await j.page.evaluate(() => jeu.joueur.placer({ x: 1.5, y: 3.2, z: -10 }));
  await j.avancer(1);
  assert.equal(await j.lire(() => jeu.frigo.ouvert), false);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('entrer à la boulangerie, toucher un croissant et le manger', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: 5.7, y: 0, z: 5.0, cap: 0, tangage: 0 } });
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  const { porte, produits } = COMMERCES.boulangerie;
  // La porte s'ouvre toute seule : on marche jusqu'au comptoir.
  assert.ok(await j.aller(porte.x, 8.4) < 0.3, 'on entre');
  assert.match(await j.page.textContent('#parole-texte'), /Bonjour/);
  const croissant = produits.find((p) => p.repas === 'croissant');
  assert.ok(await j.aller(croissant.x, 10.35) < 0.4, 'on atteint la vitrine');
  const vise = await j.viser(croissant);
  assert.match(vise.texte, /^Croissant, 1,30/);
  const argent = await j.lire(() => jeu.partie.etat.argent);
  await j.page.touchscreen.tap(...await j.ecran(croissant));
  await j.avancer(0.5);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { repas: 'croissant' });
  assert.ok(await j.lire(() => jeu.partie.etat.argent) < argent + 5);
  assert.notEqual(await j.page.textContent('#parole-texte'), 'Bonjour ! Servez-vous, touchez ce qui vous fait envie.');
  await j.page.tap('#bouton-action');
  await j.avancer(3.4);
  assert.equal(await j.lire(() => jeu.partie.main), null);
  assert.match(await j.page.textContent('#regal'), /Croissant : \+5/);
  assert.match(await j.page.textContent('#messages'), /régal/);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('adopter un chat au doigt : la caisse arrive, il en sort chez soi, et il aime les caresses', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 500, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 } });
  etat.stats.machines = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await j.page.waitForTimeout(500);
  await j.page.tap('.appli-navigateur');
  await j.page.tap('[data-rayon="refuge"]');
  assert.equal(await j.page.locator('[data-chat]').count(), Object.keys(CONFIG.chats.liste).length);
  await j.page.tap('[data-chat="nuage"]');
  assert.equal(await j.lire(() => jeu.mode), 'jeu', 'le laptop se referme');
  assert.equal(await j.lire(() => jeu.partie.chat('nuage')), 'enRoute');
  await j.avancer(CONFIG.livraison.delai + 2);
  const faits = await j.suivre(/Ouvre la caisse/, 6);
  assert.deepEqual(faits, ['Ouvrir la porte', 'Prendre la caisse']);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { colis: [{ chat: 'nuage' }] });
  // Sur le palier, elle reste fermée.
  await j.aller(5, -12.4, 0.3);
  await j.page.evaluate(() => { jeu.joueur.cap = 0; jeu.joueur.tangage = 0.3; window.avancer(0.1); });
  assert.equal(await j.lire(() => jeu.choix.texte), 'Ramène la caisse chez toi');
  await j.aller(3, -12.4, 0.3);
  await j.aller(1, -11.4, 0.3);
  await j.page.evaluate(() => { jeu.joueur.cap = -0.3; jeu.joueur.tangage = -0.5; window.avancer(0.1); });
  assert.equal(await j.lire(() => jeu.choix.texte), 'Ouvrir la caisse');
  await j.agir();
  assert.deepEqual(await j.lire(() => [jeu.partie.etat.chats, jeu.partie.main]), [['nuage'], null]);
  assert.match(await j.page.textContent('#messages'), /Bienvenue chez toi, Nuage/);
  await j.avancer(5);

  // Une caresse : on se penche, il ronronne, les gains montent un peu, et on se relève.
  const ou = await j.lire(() => { const { x, y, z } = jeu.chats.cibles()[0]; return { x, y, z }; });
  await j.aller(ou.x, ou.z, 1);
  const cible = await j.lire(() => { const { x, y, z } = jeu.chats.cibles()[0]; return { x, y, z }; });
  assert.equal((await j.viser(cible)).texte, 'Caresser Nuage');
  const avant = await j.lire(() => jeu.partie.revenu());
  await j.page.touchscreen.tap(...await j.ecran(cible));
  assert.equal(await j.lire(() => jeu.mode), 'calin');
  await j.avancer(3);
  assert.ok(await j.lire(() => jeu.camera.position.y) < 4.4, 'on s’est penché');
  assert.ok(Math.abs(await j.lire(() => jeu.partie.revenu()) - avant * (1 + CONFIG.chats.calin.gain)) < 1e-6);
  assert.match(await j.page.textContent('#calin'), /^Ronron : \+5/);
  await j.page.tap('#bouton-action');
  await j.avancer(1);
  assert.equal(await j.lire(() => jeu.mode), 'jeu');
  assert.ok(Math.abs(await j.lire(() => jeu.camera.position.y) - 4.82) < 0.05, 'et relevé');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('deux chats vivent leur vie dans le vrai appartement, sans traverser les meubles', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, chats: ['reglisse', 'pixel'], joueur: { x: 1.6, y: 3.2, z: -11.4, cap: 0, tangage: 0 } });
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  etat.deco = [{ id: 40, modele: 'arbreChat', x: 2.7, y: 3.2, z: -10.95, cap: -1.2 }, { id: 41, modele: 'gamelle', x: 0.9, y: 3.2, z: -8.6, cap: 3.1 }, { id: 42, modele: 'pouf', x: -1.6, y: 3.2, z: -11.6, cap: 0 }];
  etat.numero = 50;
  const j = await ouvrir({ sauvegarde: etat });
  const vie = await j.lire(() => {
    const { chats, joueur, camera, collisions, partie } = jeu;
    const boites = [...collisions.autour(-3.4, 3.4, -13.4, -7.2)].filter((b) => b.y0 < 3.4 && b.y1 > 3.3 && b.y1 - b.y0 < 2);
    const bilan = { dans: 0, perchoirs: new Set(), poses: new Set(), distance: 0, ensemble: 0 };
    for (let t = 0; t < 1500; t += 1 / 30) {
      partie.etat.heure += 1 / 600;
      const avant = chats.liste.map(({ esprit: e }) => [e.x, e.z]);
      chats.avancer(1 / 30, { joueur, camera, chezSoi: true, visible: true, allonge: false, repas: false });
      chats.liste.forEach(({ esprit: e }, i) => {
        bilan.distance += Math.hypot(e.x - avant[i][0], e.z - avant[i][1]);
        bilan.poses.add(e.pose);
        if (e.sur) bilan.perchoirs.add(e.sur);
        else if (!e.bond && boites.some((b) => e.x > b.x0 && e.x < b.x1 && e.z > b.z0 && e.z < b.z1)) bilan.dans += 1;
      });
      const [a, b] = chats.liste.map((c) => c.esprit);
      if (a.sur && a.sur === b.sur) bilan.ensemble += 1;
    }
    return { ...bilan, perchoirs: [...bilan.perchoirs], poses: [...bilan.poses] };
  });
  assert.equal(vie.dans, 0, 'jamais dans un meuble');
  assert.equal(vie.ensemble, 0, 'chacun son perchoir');
  assert.ok(vie.perchoirs.length >= 6, vie.perchoirs.join());
  assert.ok(vie.perchoirs.includes('pc-0'), 'le PC allumé est chaud');
  for (const p of ['marche', 'vol', 'boule', 'pain', 'assis', 'manger', 'toilette']) assert.ok(vie.poses.includes(p), `jamais « ${p} »`);
  assert.ok(vie.distance > 80, `${vie.distance.toFixed()} m`);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('à la manette : acheter une baguette, la poser, la reprendre, sortir la manger', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: 7.4, y: 0, z: 9.4, cap: 0, tangage: 0 } });
  const j = await ouvrir({ manette: true, sauvegarde: etat });
  const baguette = COMMERCES.boulangerie.produits.find((p) => p.repas === 'baguette');
  assert.match((await j.viser(baguette)).texte, /^Baguette/);
  await j.bouton('carre');
  await j.avancer(0.5);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { repas: 'baguette' });
  await j.page.evaluate(() => { jeu.joueur.cap = Math.PI; jeu.joueur.tangage = -0.7; });
  await j.avancer(0.1);
  await j.bouton('rond');
  assert.equal(await j.lire(() => jeu.partie.main), null);
  const pose = await j.lire(() => { const { x, y, z } = jeu.partie.etat.colis[0]; return { x, y: y + 0.03, z }; });
  assert.equal((await j.viser(pose)).texte, 'Prendre une baguette');
  await j.bouton('carre');
  await j.avancer(0.4);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { repas: 'baguette' });
  assert.ok(await j.aller(COMMERCES.boulangerie.porte.x, 8.2) < 0.3);
  assert.ok(await j.aller(COMMERCES.boulangerie.porte.x, 5.2) < 0.3, 'on ressort');
  await j.bouton('carre');
  await j.avancer(3.4);
  assert.equal(await j.lire(() => jeu.partie.etat.regal.nom), 'baguette');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('entrer chez composants.shop, acheter une carte au doigt, la faire reprendre et saisir l’occasion du jour', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 3000, joueur: { x: -11.7, y: 0, z: 5.2, cap: 0, tangage: 0 } });
  etat.occasion = { jour: 1, type: 'memoire', niveau: 2, vendue: false };
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  const { porte, produits, reprise } = COMMERCES.composants;
  assert.ok(await j.aller(porte.x, 8.6) < 0.3, 'on entre');
  assert.match(await j.page.textContent('#parole-texte'), /Salut/);
  // La deuxième de l'étagère : rien ne barre le chemin depuis la porte.
  const carte = produits.filter((p) => p.piece === 'carteGraphique')[1];
  const { nom, prix } = CONFIG.pieces.carteGraphique.modeles[carte.niveau];
  assert.ok(await j.aller(carte.x, 12.7, 0.3) < 0.4, 'on va jusqu’au mur de cartes');
  assert.equal((await j.viser(carte)).texte, nom);
  // Toucher la carte ne dépense rien : il faut le bouton.
  await j.page.touchscreen.tap(...await j.ecran(carte));
  await j.avancer(0.3);
  assert.equal(await j.lire(() => jeu.partie.main), null);
  await j.page.tap('#bouton-action');
  await j.avancer(0.8);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { type: 'carteGraphique', niveau: carte.niveau, qte: 1 });
  assert.equal(await j.lire(() => jeu.partie.etat.argent), 3000 - prix);
  // Au comptoir, le vendeur la reprend.
  assert.ok(await j.aller(-7.3, 11.95) < 0.4, 'on va au comptoir');
  assert.match((await j.viser(reprise)).texte, /^Faire reprendre/);
  await j.agir();
  assert.equal(await j.lire(() => jeu.partie.main), null);
  assert.equal(await j.lire(() => jeu.partie.etat.argent), 3000 - prix + Math.floor(prix * CONFIG.boutique.reprise));
  // L'occasion du jour, sur son socle
  const socle = produits.find((p) => p.occasion);
  assert.ok(await j.aller(socle.x, 7.9) < 0.4, 'on va au socle');
  assert.match((await j.viser(socle)).texte, /occasion du jour/);
  await j.agir();
  assert.deepEqual(await j.lire(() => jeu.partie.main), { type: 'memoire', niveau: 2, qte: 1 });
  assert.ok(await j.aller(porte.x, 8.2) < 0.3);
  assert.ok(await j.aller(porte.x, 5.2) < 0.3, 'on ressort avec');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('au marché : une pomme au doigt, un bouquet à poser chez soi et une trouvaille à la brocante', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 3000, joueur: { x: -77.6, y: 0, z: -11.9, cap: Math.PI, tangage: -0.2 } });
  etat.brocante = { jour: 1, lots: [{ modele: 'horloge', vendu: false }, { modele: 'arcade', vendu: false }, { modele: 'robot', vendu: false }] };
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  const produit = (etal, f) => ETALS[etal].produits.find(f);
  const montre = (zone) => j.page.evaluate((z) => jeu.commerces.visibilite.montre(z), zone);
  const choix = () => j.lire(() => jeu.choix && { texte: jeu.choix.texte, detail: jeu.choix.detail });

  // Le primeur salue. Toucher les pommes les amène au milieu et dit leur prix ; c'est le bouton qui achète.
  const pomme = produit('primeur', (p) => p.repas === 'pomme');
  assert.ok(await j.aller(pomme.x, -14.1) < 0.4, 'on va jusqu’à l’étal');
  assert.match(await j.page.textContent('#parole-texte'), /Bonjour/);
  assert.deepEqual([await montre('marche'), await montre('primeur'), await montre('brocante')], [true, true, false], 'seul l’étal devant soi montre sa marchandise');
  assert.match((await j.viser(produit('primeur', (p) => p.repas === 'banane'))).texte, /^Banane/);
  await j.page.touchscreen.tap(...await j.ecran(pomme));
  await j.avancer(1);
  assert.match((await choix()).texte, /^Pomme, 0,80/);
  assert.equal(await j.lire(() => jeu.partie.main), null, 'rien n’est acheté sans le bouton');
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { repas: 'pomme' });
  assert.doesNotMatch(await j.page.textContent('#parole-texte'), /Bonjour/);
  await j.page.tap('#bouton-action');
  await j.avancer(3.4);
  assert.equal(await j.lire(() => jeu.partie.main), null);
  assert.match(await j.page.textContent('#regal'), /Pomme : \+3/);

  // Un bouquet, qu'on rapporte chez soi
  const tulipes = produit('fleuriste', (p) => p.deco === 'tulipes');
  assert.ok(await j.aller(-80.6, tulipes.z) < 0.4, 'on passe chez la fleuriste');
  assert.equal((await j.viser(tulipes)).texte, 'Bouquet de tulipes');
  await j.agir();
  assert.deepEqual(await j.lire(() => jeu.partie.main), { deco: 'tulipes' });
  await j.lire(() => jeu.joueur.placer({ x: -0.35, y: 3.2, z: -8.7, cap: 0, tangage: -0.3 }));
  await j.avancer(0.3);
  assert.equal(await montre('marche'), false, 'de chez soi, le marché ne se dessine pas');
  assert.deepEqual(await j.viser({ x: 0.45, y: 3.99, z: -7.72 }), { texte: 'Poser ici', ok: true, agir: true });
  await j.agir();
  assert.deepEqual(await j.lire(() => jeu.partie.etat.deco.map((d) => d.modele)), ['tulipes']);

  // Le robot de la brocante, moins cher que neuf, et parti une fois vendu
  const robot = produit('brocante', (p) => p.lot === 2);
  await j.page.evaluate(({ x }) => jeu.joueur.placer({ x, y: 0, z: 13.4, cap: 0, tangage: -0.2 }), robot);
  await j.avancer(0.3);
  assert.equal((await j.viser(robot)).texte, 'Robot');
  assert.match((await choix()).detail, /^20\s€ au lieu de 29\s€$/);
  await j.agir();
  assert.deepEqual(await j.lire(() => jeu.partie.main), { deco: 'robot' });
  await j.lire(() => jeu.partie.viderMain());
  assert.equal((await j.viser(robot)).texte, 'Vendu');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('à la manette : repartir avec un PC de démonstration et le poser chez soi', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 20000, joueur: { x: -11.7, y: 0, z: 9.4, cap: 0, tangage: 0 } });
  const j = await ouvrir({ manette: true, sauvegarde: etat });
  const demo = COMMERCES.composants.produits.find((p) => p.pack === 2);
  assert.match((await j.viser(demo)).texte, /déjà monté/);
  await j.bouton('carre');
  await j.avancer(0.8);
  assert.equal(await j.lire(() => jeu.partie.main.pc.gpu.length), 1);
  assert.equal(await j.lire(() => jeu.partie.etat.argent), 20000 - Math.round(Object.entries(CONFIG.packs[2].pieces).reduce((s, [t, n]) => s + CONFIG.pieces[t].modeles[n].prix, 0) * (1 + CONFIG.montageInclus)));
  await j.page.evaluate(() => { jeu.joueur.placer({ x: 0.1, y: 3.2, z: -11.6, cap: Math.PI, tangage: -0.2 }); });
  await j.avancer(0.3);
  const { x, y, z } = EMPLACEMENTS.appart[0];
  assert.equal((await j.viser({ x, y: y + 0.3, z })).texte, 'FIT');
  await j.bouton('carre');
  await j.avancer(1);
  assert.equal(await j.lire(() => jeu.partie.emplacement('appart', 0).machine.pieces.boitier), CONFIG.packs[2].pieces.boitier);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('les passants font le tour du quartier et traversent aux passages, sans entrer dans le décor ni bloquer le joueur', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, joueur: { x: -9, y: 0, z: 5.6, cap: Math.PI / 2, tangage: 0 } });
  const j = await ouvrir({ sauvegarde: etat });
  await j.lire(() => { window.bilan = { dedans: [], route: [], air: 0, chemin: 0, traversees: 0, contact: 9 }; });
  // Trois minutes, en rendant la main à la page de temps en temps.
  for (let tour = 0; tour < 9; tour += 1) {
    await j.lire(() => {
      const { bilan, jeu: { rue: { passants, circulation }, collisions } } = window;
      for (let i = 0; i < 40; i += 1) {
        const avant = passants.liste.map((q) => [q.personne.x, q.personne.z]);
        window.avancer(0.5);
        passants.liste.forEach((q, k) => {
          const { personne: p, boite } = q;
          bilan.chemin += Math.hypot(p.x - avant[k][0], p.z - avant[k][1]);
          if (q.engage) bilan.traversees += 1;
          const surRoute = p.x > -47 ? Math.abs(p.z) < 3.95 : Math.hypot(p.x + 66, p.z) < 13.4;
          if (surRoute && ![-45.4, 8.4, 39.4].some((x) => Math.abs(p.x - x) < 1.6)) bilan.route.push([p.x, p.z]);
          // Les pieds sur le sol, trottoir ou chaussée
          if (Math.abs(collisions.sol(p.x, p.z, 0.3, 0.02) - p.y) > 0.13) bilan.air += 1;
          for (const b of collisions.autour(p.x - 0.05, p.x + 0.05, p.z - 0.05, p.z + 0.05)) {
            if (b !== boite && !collisions.mobiles.has(b) && b.y1 > 0.3 && b.y0 < 1.5 && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) bilan.dedans.push([p.x, p.z]);
          }
          for (const v of circulation.enRoute) bilan.contact = Math.min(bilan.contact, Math.hypot(v.vue.x - p.x, v.vue.z - p.z));
        });
      }
    });
  }
  const bilan = await j.lire(() => ({ ...window.bilan, n: jeu.rue.passants.liste.length, fini: jeu.rue.passants.liste.every((q) => Number.isFinite(q.personne.x + q.personne.z)) }));
  assert.deepEqual(bilan.dedans, [], 'personne dans un arbre ou un banc');
  assert.deepEqual(bilan.route, [], 'personne sur la route, sauf aux passages');
  assert.equal(bilan.air, 0, 'les pieds sur le sol');
  assert.ok(bilan.traversees > 10, 'ils traversent');
  assert.ok(bilan.contact > 1.2, 'jamais sous une voiture');
  assert.ok(bilan.fini && bilan.chemin > bilan.n * 120, `ils avancent (${bilan.chemin.toFixed(0)} m)`);
  // Même entouré, le joueur peut repartir.
  assert.ok(await j.aller(2, 5.6, 0.5) < 0.6);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('traverser la rue dix fois au hasard : les voitures s’arrêtent, jamais de contact, jamais coincé', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, joueur: { x: -6, y: 0, z: 5.2, cap: Math.PI, tangage: 0 } });
  const j = await ouvrir({ sauvegarde: etat });
  await j.page.keyboard.down('KeyW');
  await j.lire(() => { window.bilan = { traversees: 0, contact: 9, serre: 0, graine: 4242 }; });
  for (let k = 0; k < 10; k += 1) {
    await j.page.evaluate((nord) => {
      const { bilan, jeu: { rue: { circulation }, joueur } } = window;
      const r = () => {
        bilan.graine = (bilan.graine * 16807) % 2147483647;
        return bilan.graine / 2147483647;
      };
      const ecart = ({ vue, m }) => {
        const [s, c] = [Math.sin(vue.cap), Math.cos(vue.cap)];
        const [dx, dz] = [joueur.position.x - vue.x, joueur.position.z - vue.z];
        const [l, w] = [dx * s + dz * c, Math.abs(dx * c - dz * s)];
        return Math.hypot(Math.max(0, l - m.long[0], -m.long[1] - l), Math.max(0, w - m.large));
      };
      const but = { x: -26 + r() * 60, z: nord ? -5 : 5 };
      let t = 0;
      for (; t < 40 && (joueur.position.z - but.z) * (nord ? 1 : -1) > 0.4; t += 0.03) {
        // Il zigzague sans regarder les voitures. Contre une voiture garée, il cherche un autre chemin.
        const bloque = joueur.vitesse.length() < 0.4 && t > 1;
        joueur.cap = bloque ? r() * 6.28 : Math.atan2(but.x - joueur.position.x, but.z - joueur.position.z) + (r() - 0.5) * 0.5;
        window.avancer(bloque ? 0.4 : 0.03);
        for (const v of circulation.enRoute) {
          const d = ecart(v);
          if (joueur.position.y < 0.3) bilan.contact = Math.min(bilan.contact, d);
          if (d < 0.45 && v.v > 0) bilan.serre += 1;
        }
      }
      if (t < 40) bilan.traversees += 1;
    }, k % 2 === 0);
  }
  const bilan = await j.lire(() => {
    // La circulation reprend derrière lui, et tout ce qui roule se dessine.
    const { rue: { circulation, voitures }, joueur } = jeu;
    joueur.placer({ x: -9, y: 0, z: 5.8 });
    const reparties = new Set();
    for (let t = 0; t < 8; t += 0.5) {
      window.avancer(0.5);
      for (const v of circulation.enRoute) if (v.v > 1) reparties.add(v);
    }
    return { ...window.bilan, roulent: reparties.size, dessinees: [...voitures.lots.values()].filter((l) => l.n > 0).length };
  });
  await j.page.keyboard.up('KeyW');
  assert.equal(bilan.traversees, 10, 'il arrive toujours en face');
  assert.ok(bilan.contact > 0.23, `au plus près : ${bilan.contact.toFixed(2)} m`);
  assert.equal(bilan.serre, 0, 'une voiture contre lui ne bouge plus');
  assert.ok(bilan.roulent >= 2 && bilan.dessinees > 2, JSON.stringify(bilan));
  // Debout sur un capot garé, il redescend sans peine.
  assert.ok(await j.page.evaluate(() => {
    const { joueur } = jeu;
    joueur.placer({ x: 0.9, y: 1.2, z: 2.9, cap: Math.PI });
    window.avancer(1);
    return joueur.position.y > 0.4 && joueur.position.y < 1;
  }), 'le capot porte');
  // Un passant peut se trouver juste là : il s'écarte, on repart.
  assert.ok(await j.aller(3, 5.4, 0.5) < 0.6 || await j.aller(3, 5.4, 0.5) < 0.6);
  // Chez soi, dos à la fenêtre : plus rien ne se calcule ni ne se dessine. Au retour, la rue a continué sans nous.
  const absence = await j.lire(() => {
    const { rue: { circulation, passants, voitures }, joueur, collisions } = jeu;
    joueur.placer({ x: 1, y: 3.2, z: -11, cap: Math.PI, tangage: 0 });
    window.avancer(0.2);
    const places = () => [...circulation.enRoute.map((v) => v.s), ...passants.liste.map((q) => q.s)];
    const avant = places();
    window.avancer(4);
    const fige = places().every((s, i) => s === avant[i]);
    const vide = [...voitures.lots.values()].every((l) => !l.maille.visible) && passants.liste.every((q) => !q.personne.visible) && [...collisions.mobiles].every((b) => !b.touche || !b.active);
    joueur.placer({ x: -0.3, y: 3.2, z: -8.4, cap: 0, tangage: -0.3 });
    window.avancer(0.03);
    return { fige, vide, repart: places().filter((s, i) => s !== avant[i]).length };
  });
  assert.ok(absence.fige && absence.vide && absence.repart > 8, JSON.stringify(absence));
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('au bout de la rue, on ne passe pas sous le viaduc, et le métro roule au-dessus', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, joueur: { x: 41, y: 0, z: 0.4, cap: Math.PI / 2, tangage: 0.1 } });
  const j = await ouvrir({ sauvegarde: etat });
  const messages = () => j.lire(() => [...document.querySelectorAll('#messages .message')].filter((m) => /réservé aux voitures/.test(m.textContent)).length);
  // On avance vers l'arche, touche Z tenue : une seule phrase, même en insistant.
  await j.page.keyboard.down('KeyW');
  await j.avancer(4);
  assert.ok(await j.lire(() => jeu.joueur.position.x) < VIADUC.x0, 'arrêté à l’entrée');
  assert.equal(await messages(), 1);
  await j.avancer(4);
  assert.equal(await messages(), 1, 'pas de répétition');
  await j.avancer(4);
  assert.equal(await messages(), 2, 'on peut le redire dix secondes plus tard');
  await j.page.keyboard.up('KeyW');
  // En courant et en sautant, de tous les côtés.
  const loin = await j.page.evaluate(({ x0, arche }) => {
    const { joueur } = jeu;
    const passes = [];
    for (let z = -8.5; z <= 25; z += 0.6) for (const biais of [-0.7, 0, 0.7]) {
      joueur.placer({ x: x0 - 2.2, y: 0, z, cap: Math.PI / 2 + biais });
      for (let i = 0; i < 90; i += 1) joueur.avancer(1 / 30, { avant: 1, course: true, saut: i % 9 === 0, elan: 1.4 });
      const { x, z: fin } = joueur.position;
      if (x > x0 + 0.5 || (Math.abs(fin) < arche && x > x0)) passes.push([z, biais, x, fin].map((v) => v.toFixed(1)).join(' '));
    }
    return passes;
  }, VIADUC);
  assert.deepEqual(loin, []);

  // La rame : elle sort d'un côté, entre de l'autre, et revient dans l'autre sens. On ne la dessine que si on la regarde.
  await j.lire(() => { jeu.joueur.placer({ x: 20, y: 0, z: 0, cap: Math.PI / 2, tangage: 0.05 }); });
  const passage = () => j.page.evaluate(() => {
    const { metro, joueur } = jeu;
    metro.attente = 0;
    const vus = [];
    for (let i = 0; i < 900; i += 1) {
      // Un coup d'œil derrière soi, au milieu du passage
      const dos = Math.abs(metro.z) < 6;
      joueur.cap = dos ? -Math.PI / 2 : Math.PI / 2;
      window.avancer(1 / 30);
      if (metro.t === null) return { secondes: i / 30, vus, attente: metro.attente, visible: metro.visible };
      vus.push([Math.round(metro.z), metro.visible, dos]);
    }
    return null;
  });
  const [aller, retour] = [await passage(), await passage()];
  for (const p of [aller, retour]) {
    assert.ok(p && p.secondes > 8 && p.secondes < 25, 'elle traverse le quartier');
    assert.ok(p.vus.some(([, visible]) => visible) && p.vus.every(([, visible, dos]) => !(visible && dos)), 'visible seulement quand on la regarde');
    assert.equal(p.visible, false);
    assert.ok(p.attente >= 60 && p.attente <= 100, `la suivante dans ${p.attente} s`);
    assert.ok(Math.abs(p.vus[0][0]) > 90 && Math.abs(p.vus.at(-1)[0]) > 90, 'cachée aux deux bouts');
  }
  assert.ok(aller.vus[0][0] * retour.vus[0][0] < 0, 'dans un sens, puis dans l’autre');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('entrer chez Horizon Capital, défendre son projet au doigt et toucher l’argent', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 1, joueur: { x: -11.7, y: 0, z: -4.6, cap: Math.PI, tangage: 0 } });
  etat.stats.contrats = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  etat.capital.sommet = 30;
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat });
  assert.match(await j.objectif(), /Horizon Capital/);
  assert.ok(await j.aller(-11.7, -8.8) < 0.4, 'on entre');
  assert.doesNotMatch(await j.objectif(), /Horizon Capital/, 'une fois entré, la consigne change');
  assert.ok(await j.aller(-12.6, -10.3) < 0.5);
  const claire = await j.lire(() => { const p = jeu.commerces.investisseurs.claire; return { x: p.x, y: 1.0, z: p.z }; });
  assert.equal((await j.viser(claire)).texte, 'Parler à Claire Vasseur');
  await j.page.touchscreen.tap(...await j.ecran(claire));
  await j.avancer(0.8);
  assert.equal(await j.lire(() => jeu.mode), 'dialogue');
  // Trois bonnes réponses, touchées pour de vrai.
  for (let i = 0; i < 3; i += 1) {
    const bonne = await j.lire(() => jeu.entretien.pitch.choix.findIndex((c) => c.points === 1));
    await j.page.tap(`#dialogue-choix button:nth-child(${bonne + 1})`);
    await j.avancer(0.2);
  }
  const avant = await j.lire(() => jeu.partie.etat.argent);
  assert.match(await j.page.textContent('#dialogue-phrase'), /contre 10.% de ce que gagne ton IA/);
  await j.page.tap('#dialogue-choix button:nth-child(2)');
  assert.match(await j.page.textContent('#dialogue-phrase'), /je monte/);
  await j.page.tap('#dialogue-choix .fort');
  const { argent, parts } = await j.lire(() => ({ argent: jeu.partie.etat.argent, parts: jeu.partie.etat.capital.parts }));
  assert.equal(parts.length, 1);
  assert.ok(Math.abs(argent - avant - parts[0].montant) < 5 && parts[0].montant > 1000, `${parts[0].montant} €`);
  await j.page.tap('#dialogue-choix button');
  await j.avancer(0.6);
  assert.equal(await j.lire(() => jeu.mode), 'jeu');
  // Le laptop montre à qui est l'entreprise.
  await j.lire(() => { jeu.joueur.placer({ x: -0.35, y: 3.2, z: -8.8, cap: 0, tangage: -0.2 }); jeu.portable.ouvrir('ia'); });
  await j.avancer(0.2);
  assert.match(await j.page.textContent('#portable-corps'), /À toi90 %.*Claire Vasseur10 % de tes gainsObjectif/s);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('une rencontre à la manette, qu’on peut quitter à tout moment', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: -13.6, y: 0, z: -9.3, cap: -0.8, tangage: 0 } });
  etat.capital.sommet = 30;
  const j = await ouvrir({ manette: true, sauvegarde: etat });
  const viktor = await j.lire(() => { const p = jeu.commerces.investisseurs.viktor; return { x: p.x, y: 1.35, z: p.z }; });
  assert.equal((await j.viser(viktor)).texte, 'Parler à Viktor Lenoir');
  await j.bouton('carre');
  await j.avancer(0.8);
  assert.match(await j.page.textContent('#dialogue-phrase'), /Reviens quand ton IA gagnera 600/);
  await j.bouton('croix');
  await j.avancer(0.6);
  assert.equal(await j.lire(() => jeu.mode), 'jeu');
  await j.viser(viktor);
  await j.bouton('carre');
  await j.avancer(0.8);
  await j.bouton('rond');
  await j.avancer(0.6);
  assert.equal(await j.lire(() => jeu.mode), 'jeu');
  // La vue est revenue à la hauteur des yeux, et l'on marche à nouveau.
  assert.ok(await j.lire(() => jeu.camera.position.distanceTo(jeu.joueur.yeux) < 0.05));
  assert.ok(await j.aller(-11.7, -8.8) < 0.4);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('acheter une lampe, la poser sur le bureau, l’éteindre du doigt, et la retrouver plus tard', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 500, joueur: { x: -0.35, y: 3.2, z: -8.7, cap: 0, tangage: -0.3 } });
  Object.assign(etat.stats, { contrats: 1, machines: 1 });
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.agir();
  await j.page.waitForTimeout(300);
  await j.page.tap('.appli-navigateur');
  await j.page.tap('[data-rayon="deco"]');
  await j.page.tap('.rayons button:nth-child(3)');
  await j.page.tap('[data-deco="lune"]');
  assert.equal(await j.lire(() => jeu.partie.etat.enRoute.length), 1);
  assert.equal(await j.lire(() => jeu.mode), 'ordi', 'la boutique reste ouverte pour continuer');
  await j.page.tap('#portable-fermer');
  await j.avancer(CONFIG.livraison.delai + 1);
  await j.suivre(/Ouvre le colis chez toi/);
  await j.aller(0.4, -9.0);
  await j.agir();
  assert.deepEqual(await j.lire(() => jeu.partie.main), { deco: 'lune' }, 'la lampe est en main');
  const bureau = { x: 0.45, y: 3.99, z: -7.72 };
  assert.deepEqual(await j.viser(bureau), { texte: 'Poser ici', ok: true, agir: true });
  await j.agir();
  const [lampe] = await j.lire(() => jeu.partie.etat.deco);
  assert.ok(lampe.y > 3.9 && lampe.y < 4.05, `posée sur le bureau (${lampe.y})`);
  await j.viser({ x: lampe.x, y: lampe.y + 0.12, z: lampe.z });
  await j.page.touchscreen.tap(...await j.ecran({ x: lampe.x, y: lampe.y + 0.12, z: lampe.z }));
  await j.avancer(0.2);
  assert.equal(await j.lire(() => jeu.partie.etat.deco[0]?.eteint), true, 'toucher la lampe l’éteint, sans la déplacer');

  await j.lire(() => jeu.sauver());
  await j.page.reload();
  await j.page.waitForFunction(() => document.body.classList.contains('pret') && globalThis.jeu, null, { timeout: 90000, polling: 100 });
  const [relue] = await j.lire(() => jeu.partie.etat.deco);
  assert.deepEqual(relue, { ...lampe, eteint: true });
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('un fauteuil se tourne et se pose, à la manette, sans jamais enfermer le joueur', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 500, main: { deco: 'fauteuil' }, joueur: { x: 0.4, y: 3.2, z: -9.8, cap: Math.PI, tangage: -0.6 } });
  Object.assign(etat.stats, { contrats: 1, machines: 1 });
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, manette: true, sauvegarde: etat });
  await j.avancer(0.2);
  const cap = () => j.lire(() => jeu.choix?.fantome?.cap);
  const avant = await cap();
  await j.bouton('triangle');
  await j.avancer(0.1);
  assert.ok(Math.abs(Math.abs(await cap() - avant) - Math.PI / 4) < 1e-6, 'un huitième de tour');
  await j.bouton('carre');
  await j.avancer(0.3);
  const [fauteuil] = await j.lire(() => jeu.partie.etat.deco);
  assert.equal(fauteuil.modele, 'fauteuil');
  // On bute dessus au lieu de le traverser.
  const reste = await j.lire(() => {
    const [f] = jeu.partie.etat.deco;
    window.pad.axes[1] = -1;
    for (let i = 0; i < 60; i += 1) {
      jeu.joueur.cap = Math.atan2(f.x - jeu.joueur.position.x, f.z - jeu.joueur.position.z);
      window.avancer(0.03);
    }
    window.pad.axes[1] = 0;
    window.avancer(0.2);
    return Math.hypot(f.x - jeu.joueur.position.x, f.z - jeu.joueur.position.z);
  });
  assert.ok(reste > 0.5, `arrêté devant le fauteuil (${reste})`);
  // Le reprendre passe par le bouton, puis « Ranger » le remet dans son carton.
  await j.viser({ x: fauteuil.x, y: fauteuil.y + 0.65, z: fauteuil.z });
  await j.bouton('carre');
  await j.avancer(0.3);
  assert.deepEqual(await j.lire(() => jeu.partie.main), { deco: 'fauteuil' });
  await j.bouton('rond');
  await j.avancer(0.3);
  assert.deepEqual(await j.lire(() => jeu.partie.etat.colis.map((c) => c.articles)), [[{ deco: 'fauteuil' }]]);
  // Un meuble à l'endroit où l'on arrive : on apparaît à côté, libre de marcher.
  await j.lire(() => {
    jeu.partie.etat.colis = [];
    jeu.partie.prendreDeco('aquarium');
    jeu.partie.poserDeco({ x: 1.9, y: 3.2, z: -10.9, cap: 0 });
    jeu.joueur.placer({ x: 1.9, y: 3.2, z: -10.9 });
    jeu.joueur.degager();
  });
  const libre = await j.lire(() => ({ x: jeu.joueur.position.x, z: jeu.joueur.position.z }));
  assert.ok(Math.hypot(libre.x - 1.9, libre.z + 10.9) > 0.4, 'à côté de l’aquarium');
  await j.aller(libre.x + (libre.x > 1.9 ? 0.2 : -0.6), libre.z + (libre.z > -10.9 ? 0.6 : -0.4), 0.2);
  const apres = await j.lire(() => ({ x: jeu.joueur.position.x, z: jeu.joueur.position.z }));
  assert.ok(Math.hypot(apres.x - libre.x, apres.z - libre.z) > 0.2, 'le joueur n’est pas coincé');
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

test('le port : on achète un hangar au laptop, on s’y retrouve, le chariot livre, une tour tourne, et la partie y revient', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: CONFIG.lieux.remise.prix + 60000, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 } });
  etat.stats.contrats = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 360, h: 740, tactile: true, sauvegarde: etat });
  /** Le temps de bâtir le quartier, sous le fondu. */
  const arriver = async (lieu) => {
    for (let i = 0; i < 400 && await j.lire(() => jeu.lieu) !== lieu; i += 1) {
      await j.page.waitForTimeout(250);
      await j.avancer(0.1);
    }
    assert.equal(await j.lire(() => jeu.lieu), lieu);
    await j.avancer(1);
  };
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-lieux');
  assert.deepEqual(await j.lire(() => [...document.querySelectorAll('.quartier')].map((s) => s.querySelectorAll('.lieu').length)), [4, 8, Object.values(HANGARS).filter((h) => !h.facade).length]);
  assert.equal(await j.lire(() => document.querySelectorAll('.lieu.prochain').length), 1, 'un seul en grand : le prochain');
  await j.page.click('.rayons button:nth-child(2)');
  await j.page.click('[data-demenager="remise"]');
  await arriver('remise');
  assert.ok(await j.lire(() => jeu.partie.etat.argent) < 65000, 'payé une fois');

  // On commande une tour à la borne : c'est le chariot du port qui l'apporte, jusque dans le hangar.
  const { ordi } = OBJETS.remise;
  await j.aller(ordi.x, ordi.z, 1.4);
  assert.equal((await j.viser({ x: ordi.x, y: 1.2, z: ordi.z })).texte, 'Utiliser la borne');
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-navigateur');
  await j.page.click('[data-tour="gx"]');
  await j.avancer(CONFIG.livraison.delai - 2);
  const chariot = () => j.lire(() => { const { arrivages: { course, porteur } } = jeu.quartiers.ici.vie; return { phase: course?.phase ?? null, visible: porteur.groupe.visible, x: porteur.groupe.position.x, z: porteur.groupe.position.z }; });
  assert.deepEqual([(await chariot()).phase, (await chariot()).visible], ['aller', true]);
  let entre = false;
  for (let i = 0; i < 16; i += 1) {
    await j.avancer(0.25);
    const { x, z } = await chariot();
    entre ||= x > HANGARS.remise.x0 && x < HANGARS.remise.x1 && z < HANGARS.remise.z1;
  }
  assert.ok(entre, 'il passe la porte');
  assert.equal(await j.lire(() => jeu.partie.etat.colis.length), 1, 'le colis est là');
  await j.avancer(8);
  assert.equal((await chariot()).phase, null, 'et il est reparti');
  await j.suivre(/^(?!.*(colis|FIT|tour|palettes|cartes graphiques|livreur))/i);
  assert.equal(await j.lire(() => jeu.partie.emplacement('remise', 0).machine.marche), true);

  // Où qu'on coure, on ne tombe pas à l'eau et on ne sort pas du port.
  const soucis = await j.page.evaluate(({ x0, x1, z0, z1 }) => {
    let a = 20261225;
    const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    const { joueur } = globalThis.jeu;
    const trouves = [];
    for (let i = 0; i < 40; i += 1) {
      const [x, z] = [[344.5, 18.5], [380, 28], [456, 20], [456, -30], [410, -30], [352, -30], [405, 12], [440, 28]][i % 8];
      joueur.placer({ x, y: 0, z, cap: r() * 6.28, tangage: 0 });
      let virage = 0;
      for (let t = 0; t < 40; t += 1 / 30) {
        virage -= 1 / 30;
        if (virage <= 0) {
          joueur.cap += (r() - 0.5) * 3.4;
          virage = 0.3 + r() * 2.2;
        }
        joueur.avancer(1 / 30, { avant: 1, cote: 0, course: r() < 0.5, saut: r() < 0.04 });
        const p = joueur.position;
        if (p.y < -0.45 || p.x < x0 - 0.5 || p.x > x1 + 0.1 || p.z < z0 - 0.5 || p.z > z1 + 0.1) {
          trouves.push(`parti de ${[x, z]}, arrivé en ${[p.x, p.y, p.z].map((v) => v.toFixed(1))}`);
          break;
        }
      }
    }
    joueur.placer({ x: 352.5, y: 0, z: -45, cap: 0, tangage: 0 });
    return trouves;
  }, QUAI);
  assert.deepEqual(soucis, []);

  // Devant un rideau fermé, on achète sur place : il se lève, et l'intérieur est là.
  await j.lire(() => { jeu.partie.etat.argent = 2e7; jeu.joueur.placer({ x: 372.5, y: 0, z: -38, cap: Math.PI, tangage: 0 }); });
  await j.avancer(0.3);
  assert.equal((await j.viser({ x: 372.5, y: 1.5, z: -40 })).texte, 'Déménager ici : chambre froide');
  await j.agir();
  for (let i = 0; i < 200 && await j.lire(() => !jeu.quartiers.amenages.has('chambreFroide')); i += 1) await j.page.waitForTimeout(100);
  await j.page.waitForTimeout(1500);
  await j.avancer(4);
  await j.aller(372.5, -45, 0.4);
  assert.equal(await j.lire(() => jeu.lieu), 'chambreFroide', 'on entre par la porte');
  await j.lire(() => jeu.joueur.placer({ x: 352.5, y: 0, z: -45, cap: 0, tangage: 0 }));

  // On quitte la page : la partie reprend au même endroit, le port déjà bâti.
  await j.avancer(0.3);
  await j.lire(() => jeu.sauver());
  await j.page.reload();
  await j.page.waitForFunction(() => document.body.classList.contains('pret') && globalThis.jeu, null, { timeout: 90000, polling: 100 });
  await j.page.click('#jouer');
  await arriver('remise');
  assert.ok(await j.lire(() => jeu.quartiers.ici && jeu.partie.emplacement('remise', 0).machine.marche));
  // Et le menu ramène chez soi.
  await j.lire(() => document.getElementById('bouton-menu').click());
  await j.page.click('#menu-lieux button');
  await arriver('appart');
  assert.equal(await j.lire(() => jeu.quartiers.ici), null);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('visiter la Lune sans un sou : on se promène, on saute, rien à commander, et l’on rentre', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 0, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 } });
  const j = await ouvrir({ l: 360, h: 740, tactile: true, sauvegarde: etat });
  const arriver = async (lieu) => {
    for (let i = 0; i < 400 && await j.lire(() => jeu.lieu) !== lieu; i += 1) {
      await j.page.waitForTimeout(250);
      await j.avancer(0.1);
    }
    assert.equal(await j.lire(() => jeu.lieu), lieu);
    await j.avancer(1);
  };
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-lieux');
  const lien = await j.lire(() => { const { offsetWidth, offsetHeight } = document.querySelector('[data-visiter="lune"]'); return [offsetWidth, offsetHeight]; });
  assert.ok(lien.every((d) => d >= 44), `assez grand pour un doigt (${lien})`);
  await j.page.click('[data-visiter="lune"]');
  await arriver('baseLunaire');
  // Devant le panneau : le prix, et ce qui manque. Aucun emplacement, aucun tableau électrique.
  const { x, z } = VENTES.baseLunaire;
  await j.aller(x, z, 1.7);
  const panneau = await j.viser({ x, y: 1.75, z });
  assert.deepEqual([panneau.texte, panneau.ok], ['Acheter : base lunaire', false]);
  const { places, point } = HANGARS.baseLunaire;
  const place = point(places[0][0], places[0][1]);
  await j.page.evaluate((p) => jeu.joueur.placer({ ...p, cap: 0, tangage: 0 }), { x: place.x - 1.6, y: 0, z: place.z });
  await j.avancer(0.3);
  assert.equal(await j.viser({ x: place.x, y: 1.25, z: place.z }), null, 'rien à poser ici');
  assert.equal(await j.lire(() => jeu.partie.commander('baseLunaire', [{ type: 'carteGraphique', niveau: 0, qte: 1 }], 0)), false);
  // Au milieu du dôme, là où le plafond est loin.
  await j.page.evaluate((p) => jeu.joueur.placer({ ...p, y: 0, cap: 0, tangage: 0 }), point(...HANGARS.baseLunaire.arrivee));
  await j.avancer(0.3);
  const haut = await j.lire(() => {
    let y = 0;
    jeu.joueur.avancer(1 / 30, { saut: true });
    for (let i = 0; i < 90; i += 1) { jeu.joueur.avancer(1 / 30, {}); y = Math.max(y, jeu.joueur.position.y); }
    return y;
  });
  assert.ok(haut > 3, `un saut de ${haut.toFixed(1)} m`);
  // La partie s'arrête là-haut, et reprend là-haut.
  await j.lire(() => jeu.sauver());
  await j.page.reload();
  await j.page.waitForFunction(() => document.body.classList.contains('pret') && globalThis.jeu, null, { timeout: 90000, polling: 100 });
  await j.page.tap('#jouer');
  await arriver('baseLunaire');
  assert.equal(await j.lire(() => jeu.partie.etat.lieux.baseLunaire.achete), false);
  // La borne ouvre le laptop : la page Lieux propose d'acheter, ou de rentrer.
  const { ordi } = OBJETS.baseLunaire;
  await j.page.evaluate((p) => jeu.joueur.placer({ ...p, cap: 0, tangage: 0 }), { x: ordi.x + 0.9, y: 0, z: ordi.z + 0.9 });
  await j.avancer(0.3);
  await j.viser({ x: ordi.x, y: 1.2, z: ordi.z });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-lieux');
  assert.ok(await j.lire(() => document.querySelector('[data-demenager="baseLunaire"]') !== null));
  assert.equal(await j.lire(() => document.querySelector('[data-aller="appart"]').textContent), 'Rentrer');
  await j.page.click('.rayons button:first-child');
  await j.page.waitForTimeout(500);
  await j.page.click('[data-aller="appart"]');
  await arriver('appart');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

// Les lieux du bout du monde : on y arrive depuis le laptop, on n'en sort que par leur sas.
for (const [id, { sortie, cx, zf, vers }] of Object.entries(HANGARS).filter(([, h]) => h.sortie)) test(`ailleurs, ${CONFIG.lieux[id].nom.toLowerCase()} : on l’achète, on s’y retrouve, on y est livré, une tour y tourne, et l’on rentre`, async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: CONFIG.lieux[id].prix + 60000, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 } });
  etat.stats.contrats = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 740, h: 360, tactile: true, sauvegarde: etat });
  const arriver = async (lieu) => {
    for (let i = 0; i < 400 && await j.lire(() => jeu.lieu) !== lieu; i += 1) {
      await j.page.waitForTimeout(250);
      await j.avancer(0.1);
    }
    assert.equal(await j.lire(() => jeu.lieu), lieu);
    await j.avancer(1);
  };
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-lieux');
  await j.page.click(`[data-demenager="${id}"]`);
  await arriver(id);
  const { ordi } = OBJETS[id];
  await j.aller(ordi.x, ordi.z, 1.4);
  assert.equal((await j.viser({ x: ordi.x, y: 1.2, z: ordi.z })).texte, 'Utiliser la borne');
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-navigateur');
  await j.page.click('[data-tour="gx"]');
  // Le livreur d'ici se montre, puis s'en va.
  const vu = new Set();
  for (let i = 0; i < (CONFIG.livraison.delai + 9) * 4; i += 1) {
    await j.avancer(0.25);
    vu.add(await j.lire(() => jeu.quartiers.ici.vie.arrivages.course?.phase ?? null));
  }
  assert.deepEqual([...vu], [null, 'aller', 'poser', 'retour']);
  assert.equal(await j.lire(() => jeu.partie.etat.colis.length), 1, 'le colis est là');
  await j.suivre(/^(?!.*(colis|FIT|tour|palettes|cartes graphiques|livreur))/i);
  assert.equal(await j.page.evaluate((l) => jeu.partie.emplacement(l, 0).machine.marche, id), true);
  // On court et on saute partout : jamais dehors.
  const h = HANGARS[id];
  const soucis = await j.page.evaluate(({ x0, x1, z0, z1, depart }) => {
    let a = 31;
    const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    const { joueur } = globalThis.jeu;
    let haut = 0;
    const trouves = [];
    for (let i = 0; i < 24; i += 1) {
      joueur.placer({ ...depart, cap: r() * 6.28, tangage: 0 });
      let virage = 0;
      for (let t = 0; t < 40; t += 1 / 30) {
        virage -= 1 / 30;
        if (virage <= 0) {
          joueur.cap += (r() - 0.5) * 3.4;
          virage = 0.3 + r() * 2.2;
        }
        joueur.avancer(1 / 30, { avant: 1, cote: 0, course: r() < 0.5, saut: r() < 0.08 });
        const p = joueur.position;
        haut = Math.max(haut, p.y);
        if (p.y < -0.1 || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) {
          trouves.push([p.x, p.y, p.z].map((v) => v.toFixed(1)).join(', '));
          break;
        }
      }
    }
    return { trouves, haut };
  }, { x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, depart: h.point(...h.arrivee) });
  assert.deepEqual(soucis.trouves, []);
  if (id === 'baseLunaire') assert.ok(soucis.haut > 3, `des sauts de trois mètres (${soucis.haut.toFixed(1)})`);
  // Par le sas, on rentre chez soi, et l'on retrouve son poids.
  const z = zf - vers * sortie.v;
  await j.page.evaluate((p) => jeu.joueur.placer({ ...p, cap: 0, tangage: 0 }), { x: cx, y: 0, z: z - vers * 1.6 });
  await j.avancer(0.3);
  assert.equal((await j.viser({ x: cx, y: 1.5, z })).texte, sortie.texte);
  await j.agir();
  await arriver('appart');
  assert.equal(await j.lire(() => jeu.joueur.pesanteur), 1);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('commandé dans un hangar, livré dans ce hangar ; ce qu’on prend quitte le sol', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 90000 });
  etat.stats.contrats = 1;
  etat.lieux.petitHangar.achete = true;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const { ordi } = OBJETS.petitHangar;
  etat.joueur = { x: ordi.x + 0.9, y: 0, z: ordi.z + 0.9, cap: 0, tangage: 0 };
  const j = await ouvrir({ sauvegarde: etat });
  const colis = () => j.lire(() => jeu.partie.etat.colis.map(({ x, z, articles }) => ({ x, z, articles })));
  const auSol = () => j.lire(() => jeu.portables.vues.size);
  await j.viser({ x: ordi.x, y: 1.2, z: ordi.z });
  await j.agir();
  await j.page.waitForTimeout(250);
  await j.page.click('.appli-navigateur');
  await j.page.click('#portable-onglets button:first-child');
  await j.page.click('.rayons button:nth-child(2)');
  assert.match(await j.lire(() => document.querySelector('.livrer .actif').textContent), /^Petit hangar/, 'on livre là où l’on est');
  await j.page.click('.vedette .achat');
  await j.avancer(CONFIG.livraison.delai + 1);
  const [arrive] = await colis();
  const h = HANGARS.petitHangar;
  assert.ok(arrive.x > h.x0 && arrive.x < h.x1 && arrive.z > h.z0 && arrive.z < h.z1, `colis dans le hangar, pas à l’appartement (${JSON.stringify(arrive)})`);

  await j.aller(arrive.x, arrive.z, 1.2);
  assert.equal((await j.viser({ x: arrive.x, y: 0.1, z: arrive.z })).texte, 'Prendre le colis');
  await j.page.keyboard.press('KeyE');
  await j.avancer(0.1);
  assert.equal(await auSol(), 0, 'le colis en main n’est plus par terre');
  await j.page.keyboard.press('KeyE');
  await j.avancer(0.6);
  assert.equal(await auSol(), 1, 'la pièce sort du colis');
  const piece = await j.lire(() => jeu.partie.etat.pieces[0]);
  await j.viser({ x: piece.x, y: piece.y + 0.3, z: piece.z });
  await j.page.keyboard.press('KeyE');
  await j.avancer(0.1);
  assert.equal(await j.lire(() => jeu.partie.main?.type), 'carteGraphique');
  assert.equal(await auSol(), 0, 'la pièce en main n’est plus par terre');
  await j.page.keyboard.press('KeyG');
  await j.avancer(0.1);
  assert.equal(await auSol(), 1, 'reposée, elle revient au sol');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('un robot acheté au doigt : sa caisse arrive, on l’ouvre chez soi, et il monte le PC suivant tout seul', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 6000, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 500;
  etat.lieux.appart.electricite = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  etat.lieux.appart.emplacements[1].ouvert = true;
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  assert.equal(await j.objectif(), 'Achète un robot : il montera tes PC à ta place');
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await j.page.waitForTimeout(500);
  await j.page.tap('.appli-robots');
  await j.page.waitForTimeout(400);
  const avant = await j.lire(() => jeu.partie.etat.argent);
  await j.page.tap('[data-robot]');
  await j.avancer(0.1);
  assert.ok(Math.abs(avant - await j.lire(() => jeu.partie.etat.argent) - CONFIG.robots.prix) < 50, 'le prix, et rien d’autre');
  assert.match(await j.page.textContent('.robot'), /^BoulonArrive à l’appartement dans \d+ s$/);
  await j.page.waitForTimeout(400);
  await j.page.tap('#portable-fermer');
  await j.avancer(CONFIG.livraison.delai + 2);
  assert.deepEqual(await j.suivre(/Ouvre la caisse/, 6), ['Ouvrir la porte', 'Prendre la caisse']);
  await j.aller(3, -12.4, 0.3);
  await j.aller(1, -11.4, 0.3);
  await j.page.evaluate(() => { jeu.joueur.cap = -0.3; jeu.joueur.tangage = -0.5; window.avancer(0.1); });
  assert.equal(await j.lire(() => jeu.choix.texte), 'Ouvrir la caisse');
  await j.agir();
  assert.deepEqual(await j.lire(() => [jeu.partie.robots.liste.map((r) => r.id), jeu.partie.main]), [['boulon'], null]);

  // Le reste se fait sans le joueur, qui n'a plus qu'à regarder.
  await j.aller(1.6, -9.2, 0.4);
  await j.page.evaluate(async () => {
    const { CONFIG: C } = await import(new URL('js/config.js', location.href));
    jeu.partie.commanderPack('appart', C.packs[0], false);
  });
  const consignes = new Set();
  for (let i = 0; i < 75 && !await j.lire(() => jeu.partie.emplacement('appart', 1).machine?.marche); i += 1) {
    await j.avancer(1);
    consignes.add(await j.objectif());
  }
  assert.equal(await j.lire(() => jeu.partie.emplacement('appart', 1).machine?.marche), true, 'le PC tourne');
  assert.ok(![...consignes].some((c) => /colis|Prends|Branche|Allume|livreur/i.test(c)), `on ne demande rien au joueur : ${[...consignes].join(' / ')}`);
  assert.match(await j.page.textContent('#messages'), /Boulon a allumé un PC à l’appartement/);
  assert.deepEqual(await j.lire(() => jeu.partie.robots.robot('boulon').bilan), { montes: 1, contrats: 0 });
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('régler ses robots au laptop : tâche, lieu, maintenance à un seul par lieu, tout éteindre, et la sauvegarde suit', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 9000, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 }, robots: [robot('boulon'), robot('rivet')] });
  Object.assign(etat.stats, { machines: 2, contrats: 1 });
  etat.contrats.prochain = 500;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  etat.lieux.petitHangar.achete = true;
  etat.lieux.petitHangar.emplacements[0].machine = Object.assign(tourPleine(CONFIG.packsTour[0]), { courant: true, reseau: true, marche: true });
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat });
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await j.page.waitForTimeout(500);
  await j.page.tap('.appli-robots');
  const toucher = async (quoi) => {
    // Un appui juste après un changement de page ne compte pas.
    await j.page.waitForTimeout(350);
    await j.page.tap(quoi);
    await j.avancer(0.1);
  };
  const consignes = () => j.lire(() => [...document.querySelectorAll('.robot .consigne')].map((e) => e.textContent));
  const gain = () => j.lire(() => jeu.partie.robots.gain());
  assert.deepEqual(await consignes(), ['Tout faire, partout', 'Tout faire, partout']);
  assert.equal(await gain(), 1);

  await toucher('[data-regler="boulon"]');
  await toucher('[data-choix="maintenance"]');
  assert.deepEqual(await consignes(), ['Maintenance, appartement', 'Tout faire, partout']);
  assert.equal(await gain(), 1 + CONFIG.robots.maintenance);
  assert.match(await j.page.textContent('.robot-bonus'), /^\+1,5\s%$/);
  assert.equal(await j.page.locator('[data-choix="partout"]').count(), 0, 'la maintenance, c’est dans un seul lieu');
  await j.avancer(6);
  assert.equal(await j.page.textContent('.robot .activite'), 'Fait la maintenance');

  // Le second va là où il n'y a personne, puis prend la place du premier.
  await toucher('[data-regler="rivet"]');
  await toucher('[data-choix="maintenance"]');
  assert.deepEqual(await consignes(), ['Maintenance, appartement', 'Maintenance, petit hangar']);
  assert.equal(await j.page.textContent('[data-choix="appart"]'), 'Appartement (Boulon)');
  await toucher('[data-choix="appart"]');
  assert.deepEqual(await consignes(), ['Tout faire, partout', 'Maintenance, appartement']);

  await toucher('[data-basculer="boulon"]');
  assert.equal(await j.page.getAttribute('[data-basculer="boulon"]', 'aria-checked'), 'false');
  await j.avancer(8);
  assert.equal(await j.page.textContent('.robot .activite'), 'Éteint');
  await toucher('[data-tous]');
  assert.equal(await j.page.textContent('[data-tous]'), 'Tout allumer');
  assert.equal(await gain(), 1);
  assert.equal(await j.lire(() => jeu.partie.machines().every((m) => m.marche)), true, 'les machines, elles, tournent toujours');
  const sauvees = await j.lire(() => { jeu.sauver(); const { robots, equipe } = JSON.parse(localStorage.getItem('ia-factory:partie')); return [robots.map((r) => [r.id, r.actif, r.role, r.poste]), equipe]; });
  assert.deepEqual(sauvees, [[['boulon', false, 'tout', null], ['rivet', false, 'maintenance', 'appart']], { garder: 0, cote: 0, achats: [], vu: true }]);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('avec douze lieux, un robot se règle toujours en deux gestes : les lieux utiles, puis tous sur demande', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 9000, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 }, robots: [robot('boulon')] });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 500;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const lieux = Object.keys(etat.lieux);
  for (const id of lieux) etat.lieux[id].achete = true;
  const j = await ouvrir({ l: 360, h: 740, tactile: true, sauvegarde: etat });
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await j.page.waitForTimeout(500);
  await j.page.tap('.appli-robots');
  const choix = () => j.lire(() => [...document.querySelectorAll('.robot-reglages .livrer:last-of-type button')].map((b) => b.textContent));
  const toucher = async (quoi) => { await j.page.waitForTimeout(350); await j.page.tap(quoi); await j.avancer(0.1); };
  assert.deepEqual(await choix(), ['Partout', 'Appart', 'Ailleurs'], 'un seul robot : ses réglages sont déjà dépliés');
  await toucher('[data-lieux]');
  assert.equal((await choix()).length, lieux.length + 1);
  await toucher(`[data-choix="${lieux.at(-1)}"]`);
  assert.equal(await j.lire(() => jeu.partie.robots.robot('boulon').poste), lieux.at(-1));
  assert.deepEqual(await choix(), ['Partout', 'Appart', CONFIG.lieux[lieux.at(-1)].court, 'Ailleurs'], 'la liste se replie');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('confier « Agrandir » à deux robots : prochain achat en direct, part gardée de côté, et ils achètent et montent tout seuls', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 700, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 }, robots: [robot('boulon'), robot('rivet')] });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 500;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat });
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await j.page.waitForTimeout(500);
  await j.page.tap('.appli-robots');
  const toucher = async (quoi) => {
    await j.page.waitForTimeout(350);
    await j.page.tap(quoi);
    await j.avancer(0.1);
  };
  assert.equal(await j.page.locator('.robot-projets').count(), 0, 'rien tant que personne n’a ce rôle');
  for (const id of ['boulon', 'rivet']) {
    await toucher(`[data-regler="${id}"]`);
    await toucher('[data-choix="agrandir"]');
  }
  assert.match(await j.page.textContent('.prochain'), /^Prochain achat\s: .+€, (encore \d+\s(s|min)|l’un d’eux passe la commande)$/);
  await toucher('[data-choix="0.5"]');
  assert.match(await j.page.textContent('.robot-projets'), /\d{3}\s€ de côté pour toi/);
  assert.equal(await j.lire(() => jeu.partie.etat.equipe.garder), 0.5);
  await toucher('[data-choix="0"]');
  assert.equal(await j.page.isVisible('.robot-projets h3'), false, 'pas encore d’achat');
  // De l'argent rentre : ils commandent, montent et allument, sans que le joueur bouge.
  await j.lire(() => { jeu.partie.etat.argent = 6000; });
  for (let i = 0; i < 150 && await j.lire(() => jeu.partie.machines('appart').filter((m) => m.marche).length < 2); i += 1) await j.avancer(1);
  assert.equal(await j.lire(() => jeu.partie.machines('appart').filter((m) => m.marche).length >= 2), true, 'un deuxième PC tourne');
  assert.ok(await j.page.locator('.robot-projets li:visible').count() >= 2);
  assert.match(await j.page.textContent('.robot-projets ul'), /à l’appartement\d/);
  const { achats, notes } = await j.lire(() => ({ achats: jeu.partie.etat.equipe.achats, notes: document.querySelector('#messages').textContent }));
  // Au moins l'emplacement et la machine ; la page n'en montre jamais plus de trois.
  assert.ok(achats.length >= 2 && achats.length <= 3, `${achats.length} achats`);
  assert.ok(!/undefined|NaN/.test(notes + await j.page.textContent('.robot-projets')));
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('chez Flottin, au doigt : essayer un pouvoir dehors, l’acheter, faire sauter une voiture qui revient plus tard, puis voler et se poser', async () => {
  const etat = nouvelEtat();
  const zap = COMMERCES.flottin.produits.find((p) => p.pouvoir === 'zap');
  Object.assign(etat, { temps: 60, heure: 34, argent: 20000, joueur: { x: zap.x, y: 0, z: zap.z + 1.5, cap: Math.PI, tangage: -0.1 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  const { page } = j;
  const suivi = () => j.lire(() => ({ essai: jeu.partie.pouvoirs.essai?.id ?? null, niveaux: jeu.partie.etat.pouvoirs.niveaux, argent: Math.floor(jeu.partie.etat.argent), y: jeu.joueur.position.y, dehors: jeu.joueur.position.z > -7, bouton: document.getElementById('bouton-pouvoir').offsetHeight }));
  /** Appuie sur « Pouvoir », avance, et relâche. */
  const cdp = await page.context().newCDPSession(page);
  const presser = async (duree) => {
    const { x, y } = await page.$eval('#bouton-pouvoir', (e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await j.avancer(duree);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  /** Le fondu au noir s'ouvre : on est arrivé. */
  const arriver = async () => {
    await page.waitForTimeout(100);
    await page.waitForFunction(() => !document.getElementById('voile').classList.contains('ferme'), null, { polling: 50 });
    await j.avancer(0.4);
  };
  await j.avancer(1);
  assert.equal((await suivi()).bouton, 0, 'sans pouvoir, pas de bouton');
  assert.equal(await j.lire(() => jeu.choix?.texte), 'Gros zap');

  // L'essai : dehors, quelques secondes, puis retour devant le bocal. Il ne coûte rien.
  await page.tap('#bouton-poser');
  await arriver();
  let vu = await suivi();
  assert.deepEqual([vu.essai, vu.dehors, vu.bouton, vu.argent >= 20000], ['zap', true, 66, true]);
  assert.match(await j.objectif(), /« Pouvoir »/);
  await j.avancer(CONFIG.pouvoirs.essai);
  await arriver();
  vu = await suivi();
  assert.deepEqual([vu.essai, vu.dehors, vu.bouton], [null, false, 0]);
  await page.tap('#bouton-action');
  await j.avancer(0.3);
  vu = await suivi();
  assert.deepEqual([vu.niveaux, vu.bouton], [{ zap: 1 }, 66]);
  assert.ok(vu.argent < 17500, `payé, il reste ${vu.argent} €`);

  // Une voiture garée en face : on charge, on lâche, elle saute. Elle revient quand on ne regarde plus.
  const garees = () => j.lire(() => jeu.rue.garees.filter((g) => g.voiture.visible).length);
  const avant = await garees();
  await j.lire(() => {
    jeu.joueur.placer({ x: -16.4, y: 0, z: -4.6 });
    window.avancer(0.03);
    const { voiture } = jeu.rue.garees.find((g) => Math.abs(g.voiture.x + 16.9) < 0.5);
    const { yeux } = jeu.joueur;
    jeu.joueur.cap = Math.atan2(voiture.x - yeux.x, voiture.z - yeux.z);
    jeu.joueur.tangage = Math.atan2(voiture.y + 0.7 - yeux.y, Math.hypot(voiture.x - yeux.x, voiture.z - yeux.z));
  });
  await presser(1.6);
  await j.avancer(2.5);
  assert.equal(await garees(), avant - 1, 'elle a sauté');
  assert.equal(await j.lire(() => jeu.partie.etat.compteurs.voiture), 1);
  await j.lire(() => { jeu.joueur.placer({ x: 1.9, y: 3.2, z: -10.9, cap: Math.PI / 2 }); });
  await j.avancer(50);
  assert.equal(await garees(), avant, 'une autre a pris sa place');

  // Poids plume : un appui pour décoller, on avance vers le ciel, un appui pour redescendre.
  await j.lire(() => { jeu.partie.etat.argent = 1e6; });
  assert.ok(await j.lire(() => jeu.partie.pouvoirs.acheter('plume')));
  await j.lire(() => { jeu.joueur.placer({ x: -10.8, y: 0, z: -5, cap: 0.6, tangage: 1.1 }); });
  await j.avancer(0.3);
  await presser(0.1);
  await j.avancer(0.9);
  assert.ok((await suivi()).y > 2, 'en l’air');
  const manche = await page.$eval('#manche', (e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [manche] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: manche.x, y: manche.y - 50 }] });
  await j.avancer(2.2);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const haut = (await suivi()).y;
  assert.ok(haut > 12, `monté à ${haut.toFixed(1)} m`);
  const energie = await j.lire(() => jeu.partie.etat.pouvoirs.energie);
  assert.ok(energie < 95 && energie > 50, `énergie ${energie}`);
  // Droit devant, au-dessus d'un toit : on s'y pose, et on y marche.
  await j.lire(() => { jeu.joueur.placer({ x: -10.8, y: 18, z: 13 }); jeu.pouvoirs.actions.plume.avant.copy(jeu.joueur.position); });
  await presser(0.1);
  await j.avancer(5);
  const pose = await j.lire(() => ({ y: jeu.joueur.position.y, sol: jeu.joueur.auSol, etat: jeu.pouvoirs.actions.plume.etat }));
  assert.deepEqual([pose.etat, pose.sol], ['sol', true]);
  assert.ok(Math.abs(pose.y - 12.52) < 0.05, `posé sur le toit, à ${pose.y.toFixed(2)} m`);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('café, clin d’œil, bulle, pêche et apesanteur : chacun fait son effet, puis la rue et le robot reprennent leur vie', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 500, joueur: { x: -20, y: 0, z: -4.6, cap: Math.PI / 2, tangage: 0 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 900;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  etat.robots = [robot('boulon', { role: 'montage' })];
  etat.pouvoirs = { niveaux: Object.fromEntries(Object.keys(CONFIG.pouvoirs.liste).map((id) => [id, 1])), choisi: 'cafe', energie: 100, vu: true };
  const j = await ouvrir({ sauvegarde: etat });
  const prendre = (id) => j.page.evaluate((x) => { jeu.partie.etat.pouvoirs.energie = 100; jeu.partie.pouvoirs.choisir(x); window.avancer(0.6); }, id);
  const presser = (oui) => j.page.keyboard[oui ? 'down' : 'up']('KeyQ');
  const { duree } = CONFIG.pouvoirs.liste.cafe;

  // Triple café : la rue ralentit, le joueur file, puis tout redevient normal.
  await j.avancer(0.5);
  await presser(true);
  await presser(false);
  await j.avancer(1.6);
  assert.ok(await j.lire(() => jeu.pouvoirs.tempo) < 0.5, 'la rue ralentit');
  await j.page.keyboard.down('KeyW');
  await j.avancer(0.8);
  await j.page.keyboard.up('KeyW');
  assert.ok(await j.lire(() => jeu.joueur.position.x) > -16, 'il court bien plus vite');
  await j.avancer(duree[0] + 2);
  assert.deepEqual(await j.lire(() => [jeu.pouvoirs.tempo, jeu.pouvoirs.elan]), [1, 1]);

  // Clin d'œil : on vise le trottoir d'en face, on y est, debout.
  await prendre('clin');
  await j.lire(() => { jeu.joueur.placer({ x: -14, y: 0, z: -5.2 }); });
  await j.viser({ x: -14.2, y: 0.05, z: 5.6 });
  await presser(true);
  await j.avancer(0.3);
  await presser(false);
  await j.avancer(0.5);
  const la = await j.lire(() => jeu.joueur.position.toArray());
  assert.ok(Math.hypot(la[0] + 14.2, la[2] - 5.6) < 0.8 && Math.abs(la[1]) < 0.05, `arrivé en ${la.map((v) => v.toFixed(1))}`);

  // Grosse bulle : une voiture qui arrive passe par-dessus, et la bulle éclate toute seule.
  await prendre('bulle');
  let venue = false;
  for (let i = 0; i < 160 && !venue; i += 1) {
    await j.avancer(0.5);
    venue = await j.lire(() => {
      const c = jeu.rue.circulation.enRoute.find((q) => Math.abs(q.vue.z - 0.31) < 0.2 && q.vue.x > -42 && q.vue.x < -9 && q.v > 4 && !q.course);
      if (c) jeu.joueur.placer({ x: c.vue.x + 13, y: -0.12, z: 0.31, cap: -Math.PI / 2, tangage: 0 });
      return Boolean(c);
    });
  }
  assert.ok(venue, 'une voiture passe');
  await presser(true);
  await presser(false);
  let haut = 0;
  for (let i = 0; i < 56 && haut < 1.5; i += 1) {
    await j.avancer(0.15);
    haut = Math.max(haut, await j.lire(() => Math.max(0, ...jeu.rue.circulation.enRoute.filter((c) => Math.hypot(c.vue.x - jeu.joueur.position.x, c.vue.z - jeu.joueur.position.z) < 4).map((c) => c.vue.y))));
  }
  assert.ok(haut > 1.5, `elle est montée à ${haut.toFixed(2)} m`);
  await j.lire(() => { jeu.joueur.placer({ x: -14, y: 0, z: -5.2 }); });
  await j.avancer(CONFIG.pouvoirs.liste.bulle.duree[0] + 1);
  assert.equal(await j.lire(() => jeu.joueur.bulle), 0);

  // Zéro kilo : les voitures garées décollent, puis retrouvent leur place exacte.
  const places = () => j.lire(() => jeu.rue.garees.map(({ voiture: v }) => [v.x, v.y, v.z, v.cap, v.visible, v.libre === null]));
  const avant = await places();
  await prendre('zero');
  await presser(true);
  await presser(false);
  await j.avancer(2.5);
  const leves = (await places()).filter((v) => !v[5]).length;
  assert.ok(leves >= 1, `${leves} voitures en l’air`);
  await j.avancer(CONFIG.pouvoirs.liste.zero.duree[0] + 2);
  assert.deepEqual(await places(), avant);

  // Pêche au gros : le robot pend au bout de la ligne, on le relance, il se relève et reprend son travail.
  await prendre('peche');
  const corps = () => j.lire(() => jeu.robots3d.vues.get('boulon').corps.etat);
  await j.lire(() => {
    jeu.joueur.placer({ x: 0.35, y: 3.2, z: -8.6, cap: Math.PI, tangage: -0.1 });
    const place = { x: 0.35, z: -11.2, cap: 0 };
    Object.assign(jeu.partie.robots.vie('boulon'), place, { trajet: [], allure: 0, t: 1, agi: false, ko: 0, tache: { faire: 'attendre', point: place, duree: 99, moment: 99, cles: [] } });
    window.avancer(0.1);
  });
  await presser(true);
  await j.avancer(1.2);
  assert.deepEqual([await corps(), await j.lire(() => jeu.pouvoirs.actions.peche.etat)], ['pantin', 'tient']);
  await presser(false);
  await j.avancer(14);
  assert.deepEqual([await corps(), await j.lire(() => jeu.partie.robots.debout())], ['debout', 1]);
  // Une pièce posée au loin vient toute seule dans les mains.
  await prendre('peche');
  await j.lire(() => {
    jeu.joueur.placer({ x: -18.6, y: 0, z: -4.9 });
    jeu.partie.poserPiece({ type: 'boitier', niveau: 0, qte: 1 }, { x: -24.6, y: 0, z: -5, cap: 0 });
  });
  await j.avancer(0.3);
  await j.viser({ x: -24.6, y: 0.24, z: -5 });
  await presser(true);
  await j.avancer(0.5);
  await presser(false);
  await j.avancer(0.8);
  assert.deepEqual(await j.lire(() => [jeu.partie.main?.type, jeu.partie.etat.pieces.length]), ['boitier', 0]);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('Kick et Slap au doigt : le robot s’écroule, lâche ce qu’il tient, se relève et retourne travailler', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 500, joueur: { x: 0.35, y: 3.2, z: -9.2, cap: Math.PI, tangage: -0.1 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 500;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  etat.robots = [robot('boulon', { role: 'montage', main: { type: 'boitier', niveau: 0, qte: 1 } })];
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  const suivi = () => j.lire(() => ({ corps: jeu.robots3d.vues.get('boulon').corps.etat, ko: jeu.partie.robots.vie('boulon').ko > 0, main: jeu.partie.robots.robot('boulon').main, pieces: jeu.partie.etat.pieces.length, debout: jeu.partie.robots.debout() }));
  const visibles = () => j.lire(() => ['bouton-kick', 'bouton-slap'].map((id) => document.getElementById(id).offsetHeight));
  // Il vient se planter devant le joueur, un boîtier dans les bras.
  const placer = () => j.lire(() => {
    const { x, z } = jeu.joueur.position;
    const place = { x, z: z - 1.3, cap: 0 };
    Object.assign(jeu.partie.robots.vie('boulon'), place, { trajet: [], allure: 0, t: 1, agi: false, ko: 0, tache: { faire: 'attendre', point: place, duree: 99, moment: 99, cles: [] } });
    jeu.joueur.cap = Math.PI;
    window.avancer(0.03);
  });
  await placer();
  assert.deepEqual(await visibles(), [66, 66], 'les deux boutons sont là, assez grands pour le pouce');
  const action = await j.page.$eval('#bouton-saut', (e) => e.getBoundingClientRect().top);
  assert.ok(await j.page.$eval('#bouton-kick', (e) => e.getBoundingClientRect().bottom) < action, 'au-dessus des autres');

  await j.page.tap('#bouton-kick');
  await j.avancer(0.35);
  let vu = await suivi();
  assert.deepEqual([vu.corps, vu.ko, vu.main, vu.pieces, vu.debout], ['pantin', true, null, 1, 0], 'par terre, les mains vides, rien de perdu');
  await j.avancer(1);
  const loin = await j.lire(() => { const { milieu } = jeu.robots3d.vues.get('boulon').corps.pantin; return jeu.joueur.position.z - milieu.z; });
  assert.ok(loin > 1.8, `il a volé jusqu’à ${loin.toFixed(1)} m`);
  await j.avancer(12);
  vu = await suivi();
  assert.deepEqual([vu.corps, vu.ko, vu.debout], ['debout', false, 1], 'relevé');

  // Une claque suffit, et on peut le frapper encore quand il est par terre.
  await placer();
  await j.page.tap('#bouton-slap');
  await j.avancer(0.35);
  assert.equal((await suivi()).corps, 'pantin');
  await j.avancer(0.9);
  await j.lire(() => { const { milieu } = jeu.robots3d.vues.get('boulon').corps.pantin; const { position } = jeu.joueur; jeu.joueur.cap = Math.atan2(milieu.x - position.x, milieu.z - position.z); });
  await j.avancer(0.6);
  await j.page.tap('#bouton-kick');
  await j.avancer(14);
  assert.equal((await suivi()).corps, 'debout');
  // Les mains prises, il reste le pied.
  await j.lire(() => { jeu.partie.prendrePiece(jeu.partie.etat.pieces[0].id); });
  await placer();
  assert.deepEqual(await visibles(), [66, 0]);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('chercher la bagarre, au doigt : un passant tombe, rend la claque, s’avoue vaincu et paie ; un autre s’enfuit ; une voiture tapée trois fois saute', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 500, defis: Object.keys(CONFIG.defis), joueur: { x: 0, y: 0, z: 5.4, cap: 0, tangage: 0 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 500;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  await j.avancer(1);
  /** Se plante devant un passant de ce caractère, à portée de main. */
  const accoster = (de, a) => j.lire(`(() => {
    const { bagarre, joueur, rue } = jeu;
    const q = rue.passants.liste.find((x, i) => { const r = (i * 0.618 + 0.21) % 1; return x.present && !x.hors && !x.traverse && r >= ${de} && r < ${a} && Math.abs(x.personne.z) > 4.6; });
    globalThis.lui = q;
    const g = q.personne;
    joueur.placer({ x: g.x - 1.3, y: 0, z: g.z, cap: Math.PI / 2, tangage: -0.1 });
    window.avancer(0.03);
    joueur.cap = Math.atan2(g.x - joueur.position.x, g.z - joueur.position.z);
    window.avancer(0.03);
    return bagarre.aPortee(joueur)?.q === q;
  })()`);
  const viser = () => j.lire(() => { const g = globalThis.lui.personne; jeu.joueur.cap = Math.atan2(g.x - jeu.joueur.position.x, g.z - jeu.joueur.position.z); });
  const voir = () => j.lire(() => { const f = jeu.bagarre.fiches.get(globalThis.lui); return { etat: f?.etat ?? null, chute: f?.chute.etat ?? null, reste: f?.souffle, recues: jeu.bagarre.recues, presse: globalThis.lui.presse }; });
  const { bagarreurs, peureux, min } = CONFIG.bagarre;

  assert.ok(await accoster(0, bagarreurs), 'il est à portée');
  assert.equal(await j.page.$eval('#bouton-slap', (e) => e.offsetHeight), 66, 'le bouton est là');
  await j.page.tap('#bouton-slap');
  await j.avancer(0.35);
  assert.equal((await voir()).chute, 'tombe', 'par terre');
  // Il se relève fâché, son souffle au-dessus de la tête, et rend la claque à qui l'attend.
  for (let i = 0; i < 60 && (await voir()).recues < 1; i += 1) {
    await viser();
    await j.avancer(0.2);
    if ((await voir()).etat === 'garde') assert.equal(await j.lire(() => document.querySelectorAll('#souffle:not([hidden]) i.plein').length), 2);
  }
  assert.ok((await voir()).recues >= 1, 'il a rendu la claque');
  // On frappe avant lui jusqu'à ce qu'il demande grâce.
  const avant = await j.lire(() => jeu.partie.etat.argent);
  for (let i = 0; i < 90 && !await j.lire(() => jeu.partie.etat.compteurs.bagarre); i += 1) {
    await viser();
    const { chute } = await voir();
    if (chute === null && await j.lire(() => jeu.bagarre.aPortee(jeu.joueur)?.q === globalThis.lui)) await j.page.tap('#bouton-slap');
    await j.avancer(0.25);
  }
  assert.equal(await j.lire(() => jeu.partie.etat.compteurs.bagarre), 1, 'il s’avoue vaincu');
  assert.ok(await j.lire(() => jeu.partie.etat.argent) >= avant + min, 'et il paie');
  await j.avancer(5);
  assert.equal((await voir()).etat, null, 'puis il reprend sa promenade');

  // Un peureux file en courant dès qu'il est debout.
  assert.ok(await accoster(bagarreurs, bagarreurs + peureux));
  await j.page.tap('#bouton-slap');
  for (let i = 0; i < 50 && !((await voir()).presse > 0); i += 1) await j.avancer(0.2);
  assert.ok((await voir()).presse > 0, 'il s’enfuit');

  // Trois claques sur une voiture garée : elle se balance, l'alarme sonne, puis elle saute.
  await j.lire(() => {
    const { voiture } = jeu.pouvoirs.carambolage.cibles().find((c) => c.garee && Math.abs(c.voiture.x) < 20);
    const cote = Math.sign(voiture.z);
    jeu.joueur.placer({ x: voiture.x, y: 0, z: voiture.z + cote * 1.7, cap: cote > 0 ? Math.PI : 0, tangage: -0.3 });
    window.avancer(0.1);
  });
  for (let i = 0; i < 3; i += 1) {
    assert.equal(await j.lire(() => jeu.partie.etat.compteurs.voiture ?? 0), 0);
    await j.page.tap('#bouton-slap');
    await j.avancer(0.7);
  }
  assert.equal(await j.lire(() => jeu.partie.etat.compteurs.voiture), 1, 'la troisième la fait sauter');
  await j.avancer(6);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('il pleut des billets, puis une caisse tombe du ciel : on les attrape en courant, on l’ouvre au doigt', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 500, defis: Object.keys(CONFIG.defis), joueur: { x: 4, y: 0, z: 5.2, cap: Math.PI, tangage: 0 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 900;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 844, h: 390, tactile: true, sauvegarde: etat });
  const vu = () => j.lire(() => ({ billets: jeu.partie.etat.compteurs.billet ?? 0, argent: jeu.partie.etat.argent, ligne: document.getElementById('evenement').hidden ? null : document.getElementById('evenement').textContent, consigne: document.getElementById('objectif-texte').textContent }));
  // Dehors, tout peut arriver : au bout d'un moment, quelque chose arrive.
  assert.equal(await j.lire(() => jeu.partie.evenements.rue), true);
  await j.avancer(CONFIG.evenements.premier + 2);
  assert.notEqual(await j.lire(() => jeu.partie.evenements.actif), null);

  await j.lire(() => { const { evenements } = jeu.partie; evenements.finir(); evenements.lancer('pluie'); });
  await j.avancer(9);
  const { argent } = await vu();
  // On court d'un billet à l'autre ; celui qui résiste plus d'une seconde et demie est derrière un arbre, on passe au suivant.
  await j.page.keyboard.down('KeyW');
  await j.lire(() => {
    const ignores = new Set();
    let [vise, depuis] = [null, 0];
    for (let i = 0; i < 900 && (jeu.partie.etat.compteurs.billet ?? 0) < 12; i += 1) {
      const { x, z } = jeu.joueur.position;
      const [b] = jeu.pluie.billets.filter((o) => ['vole', 'pose'].includes(o.etat) && o.y < 1.9 && !ignores.has(o)).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
      depuis = b === vise ? depuis + 1 : 0;
      vise = b;
      if (depuis > 45) ignores.add(b);
      if (b) jeu.joueur.cap = Math.atan2(b.x - x, b.z - z);
      window.avancer(0.03);
    }
  });
  await j.page.keyboard.up('KeyW');
  const apres = await vu();
  assert.ok(apres.billets >= 7, `${apres.billets} billets attrapés`);
  assert.ok(apres.argent >= argent + apres.billets * 8, 'chacun vaut quelque chose');
  assert.match(apres.ligne, new RegExp(`^Billets : ${apres.billets}, encore \\d+\\ss$`));
  assert.match(apres.consigne, /billets/);
  await j.avancer(CONFIG.evenements.pluie.duree);
  assert.equal(await j.lire(() => jeu.partie.evenements.actif), null);
  assert.equal((await vu()).ligne, null);

  // Une caisse pleine d'argent : elle descend, se pose sur un trottoir, on la touche.
  await j.lire(() => {
    const { evenements } = jeu.partie;
    evenements.lancer('largage');
    evenements.hasard = () => 0.9;
  });
  await j.avancer(3);
  assert.equal(await j.lire(() => jeu.largage.cible), null, 'encore en l’air');
  await j.avancer(CONFIG.evenements.largage.descente);
  const caisse = await j.lire(() => { const { x, y, z } = jeu.largage.cible; return { x, y, z }; });
  assert.ok(Math.abs(caisse.z) > 4.6, 'sur un trottoir, pas au milieu des voitures');
  await j.aller(caisse.x, caisse.z - Math.sign(caisse.z) * 0.4, 1.5);
  assert.equal((await j.viser(caisse)).texte, 'Ouvrir la caisse');
  const avant = (await vu()).argent;
  await j.page.touchscreen.tap(...await j.ecran(caisse));
  await j.avancer(0.3);
  assert.ok((await vu()).argent > avant + 600, 'pleine de billets');
  assert.equal((await vu()).ligne, null);
  await j.avancer(5);
  assert.equal(await j.lire(() => jeu.largage.cible), null, 'la caisse a disparu');
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('un défi réussi paie tout de suite, et son neurone se place dans le cerveau', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 5000, joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 } });
  Object.assign(etat.stats, { machines: 1, contrats: 1 });
  etat.contrats.prochain = 900;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat });
  await j.avancer(2);
  const faits = await j.lire(() => jeu.partie.etat.defis.length);
  assert.ok(faits > 0, 'ce qui était déjà fait compte');
  await j.lire(() => { jeu.partie.compter('claque', 50); });
  await j.avancer(1.6);
  assert.match(await j.lire(() => document.getElementById('messages').textContent), /Défi réussi/);
  const [neurones, revenu] = await j.lire(() => [jeu.partie.etat.neurones, jeu.partie.revenu()]);
  assert.ok(neurones >= 1);
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await j.page.waitForTimeout(500);
  await j.page.tap('.appli-ia');
  const toucher = async (quoi) => {
    await j.page.waitForTimeout(350);
    await j.page.tap(quoi);
    await j.avancer(0.1);
  };
  await toucher('.onglets button:nth-child(2)');
  assert.match(await j.page.textContent('.reserve strong'), new RegExp(`^${neurones} neurone`));
  await toucher('[data-branche="flair"]');
  assert.deepEqual(await j.lire(() => [jeu.partie.etat.neurones, jeu.partie.etat.cerveau.flair]), [neurones - 1, 1]);
  assert.ok(await j.lire(() => jeu.partie.revenu()) > revenu, 'l’IA gagne plus');
  assert.equal(await j.page.locator('[data-branche="flair"] ~ *, .branche:first-child .fil .pris').count() > 0, true);
  await toucher('.onglets button:nth-child(3)');
  assert.match(await j.page.textContent('.reserve strong'), new RegExp(`^\\d+ défis réussis sur ${Object.keys(CONFIG.defis).length}$`));
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('tout revendre contre une étoile, au doigt : l’appartement se vide, le robot reste, et l’étoile pend au plafond', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, heure: 34, argent: 70000, defis: Object.keys(CONFIG.defis), joueur: { x: -0.35, y: 3.2, z: -8.6, cap: 0, tangage: 0 }, robots: [robot('boulon', { lieu: 'petitHangar', role: 'maintenance', poste: 'petitHangar' })] });
  Object.assign(etat.stats, { machines: 4, contrats: 3, gagne: CONFIG.etoiles.seuil + 10 });
  etat.contrats.prochain = 900;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  Object.assign(etat.lieux.petitHangar, { achete: true });
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat });
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  await j.page.tap('#bouton-action');
  await j.avancer(0.6);
  await j.page.waitForTimeout(500);
  await j.page.tap('.appli-ia');
  const toucher = async (quoi) => {
    await j.page.waitForTimeout(350);
    await j.page.tap(quoi);
    await j.avancer(0.1);
  };
  await toucher('[data-volet="etoiles"]');
  assert.match(await j.page.textContent('.jauge'), /20\sM€ sur 20\sM€/);
  await toucher('[data-revendre]');
  assert.equal(await j.lire(() => jeu.partie.etoiles.nombre), 0, 'une seule touche ne suffit pas');
  assert.match(await j.page.textContent('[data-revendre]'), /Sûr/);
  await toucher('[data-revendre]');
  await j.page.waitForTimeout(1300);
  await j.avancer(3);
  const vu = await j.lire(() => ({ mode: jeu.mode, etoiles: jeu.partie.etat.etoiles.nombre, machines: jeu.partie.machines().length, hangar: jeu.partie.etat.lieux.petitHangar.achete, argent: Math.floor(jeu.partie.etat.argent), pendues: jeu.etoiles3d.liste.filter((e) => e.visible).length, robot: jeu.partie.etat.robots[0], voile: document.getElementById('voile').className, message: document.getElementById('messages').textContent }));
  assert.deepEqual([vu.mode, vu.etoiles, vu.machines, vu.hangar, vu.pendues], ['jeu', 1, 0, false, 1]);
  assert.ok(vu.argent >= CONFIG.etoiles.pactole[0]);
  assert.deepEqual([vu.robot.lieu, vu.robot.role], ['appart', 'tout']);
  assert.doesNotMatch(vu.voile, /ferme/);
  assert.match(vu.message, /multipliés par 1,5/);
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

test('sur iPhone, la partie suit le jeu jusqu’à l’écran d’accueil', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 4321 });
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  // Comme dans Safari sur iPhone : pas de plein écran pour une page.
  const avant = () => { for (const nom of ['requestFullscreen', 'webkitRequestFullscreen']) delete Element.prototype[nom]; };
  const j = await ouvrir({ l: 390, h: 844, tactile: true, sauvegarde: etat, avant });
  await j.page.tap('#bouton-menu');
  await j.page.tap('#menu-plein');
  assert.ok(await j.page.isVisible('#menu-plein-aide'), 'la marche à suivre s’affiche');
  const url = j.page.url();
  assert.match(url, /#partie=/);
  await j.ctx.close();
  // Un stockage tout neuf, comme celui de l'icône : la partie arrive par l'adresse.
  const k = await ouvrir({ l: 390, h: 844, tactile: true, url, avant });
  assert.ok(await k.lire(() => jeu.partie.etat.argent) >= 4321);
  assert.equal(await k.lire(() => jeu.partie.etat.lieux.appart.emplacements[0].machine.marche), true);
  assert.deepEqual(k.journal, []);
  await k.ctx.close();
});

test('tout tient à l’écran, du petit téléphone au grand moniteur', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 1234567, main: { type: 'boitier', niveau: 0, qte: 1 }, joueur: { x: -0.28, y: 3.2, z: -11.6, cap: Math.PI, tangage: -0.2 } });
  etat.lieux.appart.emplacements[1] = { ouvert: true, machine: pcAllume() };
  etat.capital = { parts: [{ qui: 'claire', part: 10, montant: 4200, objectif: { revenu: 1400, reste: 500 } }, { qui: 'viktor', part: 12, montant: 450000, objectif: null }], sommet: 700, attentes: {}, vu: true };
  // Un robot éteint : ses réglages sont dépliés, et il ne vient pas dans nos pieds.
  etat.robots = [robot('boulon', { actif: false, role: 'maintenance', poste: 'appart' })];
  for (const id of Object.keys(HANGARS)) etat.lieux[id].achete = true;
  for (const [l, h, tactile] of [[360, 640, true], [375, 553, true], [390, 844, true], [667, 320, true], [844, 390, true], [768, 1024, true], [1280, 720, false], [1920, 1080, false]]) {
    const j = await ouvrir({ l, h, tactile, sauvegarde: etat });
    await j.avancer(0.5);
    const nom = `${l}x${h}`;
    const verifier = async (quoi, selecteurs, attendu) => {
      const boites = await j.page.evaluate((liste) => liste.flatMap((s) => [...document.querySelectorAll(s)]).map((e) => {
        const { left, top, right, bottom, width, height } = e.getBoundingClientRect();
        return { id: e.id || e.textContent, bouton: e.tagName === 'BUTTON', left, top, right, bottom, width, height, visible: width > 0 && getComputedStyle(e).visibility === 'visible' };
      }).filter((b) => b.visible), selecteurs);
      assert.ok(boites.length >= attendu, `${nom}, ${quoi} : ${boites.map((b) => b.id).join(', ')}`);
      for (const b of boites) assert.ok(b.left >= 0 && b.top >= 0 && b.right <= l && b.bottom <= h, `${nom}, ${quoi} : ${b.id} sort de l’écran`);
      for (const b of boites.filter((x) => x.bouton)) assert.ok(b.width >= 44 && b.height >= 44, `${nom}, ${quoi} : ${b.id} trop petit`);
      for (const [i, a] of boites.entries()) for (const b of boites.slice(i + 1)) assert.ok(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5, `${nom}, ${quoi} : ${a.id} recouvre ${b.id}`);
    };
    const anneaux = ['#chiffres', '#bouton-menu', '#objectif', '#invite', '#bouton-action', '#bouton-poser', '#bouton-tourner', '#bouton-saut'];
    await verifier('une pièce en main', anneaux, tactile ? 7 : 4);
    // Un meuble à poser ajoute un bouton pour le tourner.
    await j.lire(() => { jeu.partie.viderMain(); jeu.partie.prendreDeco('fauteuil'); jeu.joueur.placer({ x: 0.4, y: 3.2, z: -9.8, cap: Math.PI, tangage: -0.6 }); });
    await j.avancer(0.3);
    await verifier('un meuble en main', anneaux, tactile ? 8 : 4);
    // Penché sur un PC, les mains vides puis avec une pièce : les noms ne se touchent pas.
    await j.lire(() => { jeu.partie.viderMain(); jeu.joueur.placer({ x: 0.57, y: 3.2, z: -11.6, cap: Math.PI, tangage: -0.2 }); });
    await j.avancer(0.2);
    await j.lire(() => jeu.actions.pencher(1));
    await j.avancer(1);
    const penche = ['#chiffres', '#bouton-menu', '#objectif', '.piece', '#penche-actions button'];
    await verifier('penché', penche, 11);
    await j.lire(() => document.querySelector('.piece[data-piece="ventirad"]').click());
    await j.avancer(0.6);
    await verifier('penché, une pièce en main', penche, 11);
    await j.lire(() => document.querySelector('[data-geste="reculer"]').click());
    await j.avancer(1);
    // Une conversation, à sa phrase la plus longue.
    await j.lire(() => { jeu.partie.viderMain(); jeu.joueur.placer({ x: -9.6, y: 0, z: -9.9, cap: 2.3, tangage: 0 }); });
    await j.avancer(0.4);
    await j.lire(() => jeu.actions.parler('idriss'));
    await j.avancer(0.8);
    for (let i = 0; i < 2; i += 1) await j.lire(() => document.querySelector('#dialogue-choix button').click());
    await j.avancer(0.1);
    await verifier('une conversation', ['#argent', '#bouton-menu', '#dialogue-nom', '#dialogue-phrase', '#dialogue-choix button'], 7);
    await j.lire(() => jeu.entretien.fermer(true));
    // Le laptop : aucun débordement sur le côté.
    for (const appli of ['accueil', 'navigateur', 'mail', 'ia', 'robots', 'lieux']) {
      await j.page.evaluate((a) => jeu.portable.ouvrir(a), appli);
      const trop = await j.lire(() => {
        const zone = document.getElementById('portable-corps');
        const defile = [...document.querySelectorAll('.fenetre, .contenu-page')].some((e) => e.scrollWidth > e.clientWidth + 1);
        return defile || zone.scrollWidth > zone.clientWidth + 1;
      });
      assert.equal(trop, false, `${nom} : ${appli} déborde`);
      const mauvais = await j.lire(() => {
        document.getElementById('portable').hidden = false;
        const boutons = [...document.querySelectorAll('#portable > :is(nav, button), #portable .appli, #portable-fenetre, #portable-fenetre > header > :not([hidden], h2:empty)')].filter((e) => e.getClientRects().length);
        return boutons.map((e) => [e.id || e.className, e.getBoundingClientRect()]).filter(([, b]) => b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5).map(([n]) => n)
          .concat(boutons.filter((e) => e.tagName === 'BUTTON' && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => `${e.id || e.className} trop petit`));
      });
      assert.deepEqual(mauvais, [], `${nom} : ${appli}`);
      if (appli === 'robots') assert.deepEqual(await j.lire(() => [...document.querySelectorAll('.robots button')].filter((e) => e.offsetHeight < 44 || e.offsetWidth < 28).map((e) => e.textContent)), [], `${nom} : boutons trop petits`);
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
  const soucis = await j.page.evaluate(({ essais, ouest, est }) => {
    let a = 20261223;
    const r = () => {
      a = (a * 16807) % 2147483647;
      return a / 2147483647;
    };
    const { joueur } = globalThis.jeu;
    const departs = [[0, 3.2, -10], [4.2, 3.2, -12.4], [5.4, 0, -5], [0, 0, 0], [-40, 0, 0], [-44, 0, 5], [6.6, 0, -8.5], [13, 0, -12], [19, 0, 12], [30, 0, -15], [35, 0, 9], [44, 0, 0], [19.7, 0, -7], [32, 0, 18], [46, 0, -8], [46, 0, 12], [-52, 0, 14], [-82, 0, -8]];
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
        if (p.y < -0.45 || p.y > 9 || p.x < ouest || p.x > est || p.z < -33.5 || p.z > 26.8) {
          trouves.push(`parti de ${[x, y, z]}, arrivé en ${[p.x, p.y, p.z].map((v) => v.toFixed(1))}`);
          break;
        }
      }
    }
    return trouves;
  }, { essais: Number(process.env.PROMENADES ?? 162), ouest: PLACE.x0, est: VIADUC.x0 + 0.5 });
  assert.deepEqual(soucis, []);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('à Noël, un paquet arrive devant la porte, et le sapin se pose et s’allume chez soi', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, joueur: { x: 1.5, y: 3.2, z: -12.45, cap: Math.PI / 2, tangage: 0 } });
  etat.stats.machines = 1;
  const j = await ouvrir({ sauvegarde: etat, date: '2026-12-24T18:00:00' });
  await j.page.waitForFunction(() => jeu.partie.etat.colis.length === 1, null, { timeout: 20000, polling: 100 });
  assert.deepEqual(await j.lire(() => jeu.partie.etat.colis[0].articles), [{ deco: 'sapin' }]);
  await j.avancer(0.3);
  await j.suivre(/Ouvre le colis chez toi/);
  await j.aller(1.2, -11.2);
  await j.agir();
  assert.deepEqual(await j.lire(() => jeu.partie.main), { deco: 'sapin' }, 'le sapin est en main');
  await j.viser({ x: 1.2, y: 3.2, z: -9.4 });
  await j.agir();
  assert.deepEqual(await j.lire(() => jeu.partie.etat.deco.map((d) => d.modele)), ['sapin']);
  assert.deepEqual(await j.lire(() => jeu.partie.etat.cadeaux), [2026]);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('au clavier : E ouvre un PC puis le referme, le menu ne laisse personne au lit, 1 répond à un investisseur', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60 });
  etat.stats.contrats = 1;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  const [place] = EMPLACEMENTS.appart;
  etat.joueur = { x: place.x, y: 3.2, z: place.z + 1.5, cap: Math.PI, tangage: -0.2 };
  const j = await ouvrir({ sauvegarde: etat });
  assert.equal((await j.viser({ x: place.x, y: place.y + 0.3, z: place.z })).texte, 'Regarder dedans');
  await j.page.keyboard.press('KeyE');
  await j.avancer(1);
  assert.equal(await j.lire(() => jeu.mode), 'penche', 'on reste penché sur le PC');
  await j.page.keyboard.press('KeyE');
  await j.avancer(0.6);
  assert.equal(await j.lire(() => jeu.mode), 'jeu');

  await j.lire(() => jeu.joueur.placer({ x: -1.6, y: 3.2, z: -9.5, cap: -Math.PI / 2, tangage: -0.35 }));
  await j.avancer(0.2);
  await j.page.keyboard.press('KeyE');
  await j.avancer(1.5);
  assert.deepEqual(await j.lire(() => [jeu.mode, jeu.couette.visible]), ['lit', true]);
  await j.page.keyboard.press('KeyM');
  const temps = await j.lire(() => jeu.partie.etat.temps);
  await j.avancer(2);
  assert.equal(await j.lire(() => jeu.partie.etat.temps), temps, 'la pause arrête le temps');
  await j.page.keyboard.press('Escape');
  await j.avancer(0.3);
  assert.deepEqual(await j.lire(() => [jeu.mode, jeu.couette.visible]), ['jeu', false]);

  // Les mains prises, le laptop dit pourquoi il ne s'ouvre pas ; un emplacement fermé aussi.
  await j.lire(() => { jeu.partie.etat.argent = 5000; jeu.partie.acheterPiece('memoire', 0); jeu.joueur.placer({ x: -0.35, y: 3.2, z: -8.7 }); });
  await j.avancer(0.2);
  await j.viser({ x: -0.35, y: 4.06, z: -7.72 });
  assert.equal(await j.page.textContent('#invite-detail'), 'Pose d’abord ce que tu tiens');
  await j.lire(() => jeu.joueur.placer({ x: 0.57, y: 3.2, z: -11.5 }));
  await j.avancer(0.2);
  assert.deepEqual(await j.viser({ x: 0.57, y: 4.3, z: -13 }), { texte: 'Débloquer cet emplacement', ok: false, agir: false });

  // Sur un clavier français, la touche 1 écrit « & » : elle choisit quand même la première réponse.
  await j.lire(() => { jeu.partie.viderMain(); jeu.partie.etat.capital.sommet = 30; jeu.joueur.placer({ x: -13.6, y: 0, z: -11, cap: Math.PI, tangage: 0 }); });
  await j.avancer(0.3);
  await j.lire(() => jeu.actions.parler('claire'));
  await j.avancer(0.8);
  const phrase = await j.page.textContent('#dialogue-phrase');
  await j.lire(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '&', bubbles: true })));
  assert.notEqual(await j.page.textContent('#dialogue-phrase'), phrase);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('les colis s’empilent sans se recouvrir, restent à portée, et rien ne traverse les murs', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 1e6, joueur: { x: 4.2, y: 3.2, z: -11.95, cap: 2.9, tangage: 0 } });
  Object.assign(etat.stats, { contrats: 1, machines: 1 });
  etat.lieux.petitHangar.achete = true;
  etat.lieux.appart.emplacements[0].machine = pcAllume();
  // Une ancienne partie : deux colis au même endroit, un troisième qui flotte.
  etat.colis = [[1, 3.2], [2, 3.7], [3, 3.7]].map(([id, y]) => ({ id, articles: [{ deco: 'canard' }], x: 4.35, y, z: -12.45, cap: 0 }));
  etat.numero = 4;
  const j = await ouvrir({ sauvegarde: etat });
  /** Chaque colis repose sur le palier ou sur un autre, sans en recouvrir aucun. */
  const defauts = () => j.lire(() => {
    const boites = jeu.portables.cibles().map(({ chose, point }) => ({ id: chose.id, x: chose.x, z: chose.z, bas: chose.y, haut: chose.y + (point.y - jeu.portables.vues.get(`c${chose.id}`).groupe.position.y) * 2 }));
    const meme = (a, b) => a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 0.4;
    return boites.filter((a) => (a.bas > 3.21 && !boites.some((b) => meme(a, b) && Math.abs(b.haut - a.bas) < 0.01)) || boites.some((b) => meme(a, b) && a.bas < b.haut - 0.01 && b.bas < a.haut - 0.01)).map((b) => b.id);
  });
  assert.deepEqual(await defauts(), [], 'les colis d’une ancienne partie se remettent en place');
  await j.lire(() => { for (let i = 0; i < 24; i += 1) jeu.partie.commanderDeco(i % 3 ? 'canard' : 'fauteuil'); });
  await j.avancer(CONFIG.livraison.delai + 1);
  assert.equal(await j.lire(() => jeu.partie.etat.colis.length), 27);
  assert.deepEqual(await defauts(), []);
  // On les prend un par un, toujours le plus bas de sa pile : les autres descendent, aucun ne reste hors d'atteinte.
  const pris = await j.lire(() => {
    const { partie, joueur, portables } = jeu;
    let n = 0;
    while (partie.etat.colis.length) {
      window.avancer(0.7);
      const c = portables.cibles().sort((a, b) => a.point.y - b.point.y)[0];
      if (c.point.y > 4.4) break;
      const [dx, dy, dz] = [c.point.x - joueur.yeux.x, c.point.y - joueur.yeux.y, c.point.z - joueur.yeux.z];
      joueur.cap = Math.atan2(dx, dz);
      joueur.tangage = Math.atan2(dy, Math.hypot(dx, dz));
      window.avancer(0.03);
      if (jeu.choix?.texte !== 'Prendre le colis') break;
      jeu.choix.agir();
      partie.viderMain();
      n += 1;
    }
    return n;
  });
  assert.equal(pris, 27, 'tous les colis se prennent depuis la porte');

  // Une palette oubliée dans le hangar d'à côté ne vient pas en main à travers le mur.
  await j.lire(() => {
    const { partie, joueur, actions } = jeu;
    for (const rang of [1, 2, 3]) partie.debloquer('petitHangar', rang);
    joueur.placer({ x: 16.5, y: 0, z: -12, cap: Math.PI / 2, tangage: 0 });
    partie.poserPiece({ type: 'palette', niveau: 0, qte: 1 }, { x: 21, y: 0, z: -12, cap: 0 });
    partie.etat.main = { type: 'tour', niveau: 0, qte: 1 };
    actions.monter('petitHangar', 3);
  });
  await j.page.waitForTimeout(320);
  await j.avancer(0.3);
  assert.equal(await j.lire(() => jeu.partie.main), null);

  // Un colis ouvert le nez contre un mur, dans l'escalier ou devant un comptoir : chaque pièce se voit d'où l'on est.
  const cachees = await j.page.evaluate((montage) => {
    const { partie, joueur, collisions, portables, actions } = jeu;
    const perdues = [];
    for (const [x, y, z, cap] of [[-34.2, 0, -5.95, 2.61], [-15.32, 0, 4.33, 2.51], [7.68, 0, 12.87, 0.81], [-6.35, 0, 8.64, 5.77], [-11.81, 0, 13.2, 5.51], [-10.45, 0, 12.41, 0.5], [5.52, 2, -9.73, 6.09], [3, 3.2, -7.7, 0.7]]) {
      partie.etat.pieces = [];
      portables.synchroniser();
      joueur.placer({ x, y, z, cap, tangage: -0.3 });
      joueur.degager();
      joueur.avancer(0, {});
      partie.etat.main = { colis: montage.map((type) => ({ type, niveau: 0, qte: 1 })) };
      actions.ouvrirColis();
      for (const c of portables.cibles()) if (collisions.coupe(joueur.yeux, c.point, c.rayon + 0.12)) perdues.push([x, z, c.chose.type]);
    }
    return perdues;
  }, CONFIG.montage);
  assert.deepEqual(cachees, []);
  assert.deepEqual(j.journal, []);
  await j.ctx.close();
});

test('le jeu ouvert dans deux onglets : celui qu’on retrouve reprend la partie la plus avancée', async () => {
  const etat = nouvelEtat();
  Object.assign(etat, { temps: 60, argent: 1000 });
  const j = await ouvrir({ sauvegarde: etat });
  const cacher = (oui) => j.page.evaluate((v) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
    document.dispatchEvent(new Event('visibilitychange'));
  }, oui);
  await cacher(true);
  await cacher(false);
  assert.equal(await j.lire(() => jeu.mode), 'jeu', 'sans autre onglet, on reprend où l’on en était');
  await cacher(true);
  const k = await ouvrir({ contexte: j.ctx });
  await k.lire(() => { jeu.partie.etat.argent = 5000; jeu.sauver(); });
  await Promise.all([j.page.waitForEvent('load'), cacher(false).catch(() => {})]);
  await j.page.waitForFunction(() => document.body.classList.contains('pret') && globalThis.jeu, null, { timeout: 90000, polling: 100 });
  assert.equal(await j.lire(() => jeu.partie.etat.argent), 5000);
  assert.deepEqual([...j.journal, ...k.journal], []);
  await j.ctx.close();
});
