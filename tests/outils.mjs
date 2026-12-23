/**
 * Outils communs aux tests dans un navigateur (Playwright, à installer à part).
 *
 *   npx playwright install chromium
 *   node tests/navigateur.mjs
 *
 * Variables facultatives :
 *   PLAYWRIGHT  chemin du module playwright s'il n'est pas installé ici
 *   MODULES     dossier node_modules contenant phaser, howler et @fontsource/jetbrains-mono :
 *               les fichiers du CDN et de Google Fonts sont alors lus en local (test hors ligne)
 */
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const CAPTURES = join(tmpdir(), 'dev-tycoon-captures');
await mkdir(CAPTURES, { recursive: true });

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.wav': 'audio/wav',
};

/** Sert le jeu depuis un sous-dossier, comme GitHub Pages : /mon-compte/dev-tycoon/. */
export async function servir(prefixe = '/mon-compte/dev-tycoon/') {
  const serveur = createServer(async (requete, reponse) => {
    const chemin = decodeURIComponent(new URL(requete.url, 'http://x').pathname);
    const relatif = chemin.startsWith(prefixe) ? normalize(chemin.slice(prefixe.length) || 'index.html') : null;
    if (relatif === null || relatif.startsWith('..')) {
      reponse.writeHead(404).end();
      return;
    }
    try {
      const contenu = await readFile(join(RACINE, relatif));
      reponse.writeHead(200, { 'content-type': TYPES[extname(relatif)] ?? 'application/octet-stream' }).end(contenu);
    } catch {
      reponse.writeHead(404).end();
    }
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${serveur.address().port}${prefixe}`, fermer: () => serveur.close() };
}

const { chromium } = await import(process.env.PLAYWRIGHT ? join(process.env.PLAYWRIGHT, 'index.mjs') : 'playwright');
export const navigateur = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

/** Messages de la machine de test sans carte graphique : ils ne viennent pas du jeu. */
const BRUIT = [/GL Driver Message/, /Automatic fallback to software WebGL/];

async function lireEnLocal(page) {
  const modules = process.env.MODULES;
  if (!modules) return;
  await page.route(/cdn\.jsdelivr\.net/, (route) => {
    const [, nom, fichier] = /npm\/(phaser|howler)@[\d.]+\/(.+)$/.exec(route.request().url());
    return route.fulfill({ path: join(modules, nom, fichier), contentType: 'text/javascript' });
  });
  await page.route(/fonts\.googleapis\.com/, (route) => route.fulfill({
    contentType: 'text/css',
    body: [400, 500, 700, 800].map((g) => `@font-face { font-family: "JetBrains Mono"; font-weight: ${g};
      src: url(https://fonts.gstatic.com/${g}.woff2) format("woff2"); }`).join('\n'),
  }));
  await page.route(/fonts\.gstatic\.com/, (route) => {
    const [, graisse] = /(\d+)\.woff2/.exec(route.request().url());
    return route.fulfill({
      path: join(modules, `@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${graisse}-normal.woff2`),
      contentType: 'font/woff2',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
}

/** Ouvre le jeu. « journal » reçoit chaque erreur ou avertissement de la console. */
export async function ouvrir(url, { l = 390, h = 844, densite = 2, sauvegarde, tactile = false, horloge = false } = {}) {
  const contexte = await navigateur.newContext({
    viewport: { width: l, height: h }, deviceScaleFactor: densite, hasTouch: tactile, isMobile: tactile, locale: 'fr-FR',
  });
  const page = await contexte.newPage();
  const journal = [];
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !BRUIT.some((b) => b.test(m.text()))) journal.push(`${m.type()} : ${m.text()}`);
  });
  page.on('pageerror', (e) => journal.push(`exception : ${e.stack}`));
  page.on('response', (r) => { if (r.status() >= 400) journal.push(`HTTP ${r.status()} : ${r.url()}`); });
  await lireEnLocal(page);
  if (horloge) await page.clock.install({ time: new Date('2026-01-01T12:00:00') });
  if (sauvegarde !== undefined) {
    const texte = typeof sauvegarde === 'string' ? sauvegarde : JSON.stringify(sauvegarde);
    await contexte.addInitScript((contenu) => {
      if (sessionStorage.getItem('sauvegarde-posee')) return;
      localStorage.setItem('dev-tycoon:partie', contenu);
      sessionStorage.setItem('sauvegarde-posee', 'oui');
    }, texte);
  }
  await page.goto(url);
  await page.waitForSelector('#bouton-coder');
  return { page, contexte, journal, fermer: () => contexte.close() };
}

export const lireSauvegarde = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('dev-tycoon:partie')));

/** Un appui du doigt ou de la souris sur « Coder ». */
export const coder = (page, fois = 1) => page.evaluate((n) => {
  const bouton = document.getElementById('bouton-coder');
  const r = bouton.getBoundingClientRect();
  for (let i = 0; i < n; i += 1) {
    bouton.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + 10,
    }));
  }
}, fois);

/**
 * Cherche les défauts de mise en page : débordement, texte coupé, textes qui se chevauchent,
 * boutons de moins de 44 pixels. Renvoie la liste des problèmes.
 */
export const verifierMiseEnPage = (page) => page.evaluate(() => {
  const defauts = [];
  const L = innerWidth;
  const H = innerHeight;
  const racine = document.documentElement;
  if (racine.scrollWidth > L || racine.scrollHeight > H) defauts.push(`la page déborde : ${racine.scrollWidth}x${racine.scrollHeight}`);

  const visible = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const ignorer = '#envolees, #messages, .hors-ecran, noscript, script, style';
  const nom = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.className && typeof e.className === 'string' ? `.${e.className.trim().replace(/\s+/g, '.')}` : ''}`;
  /** Zone réellement visible d'un élément, compte tenu des parents qui défilent. */
  const defile = (e) => {
    for (let p = e.parentElement; p; p = p.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
    }
    return null;
  };

  const textes = [];
  for (const e of document.querySelectorAll('body *')) {
    if (!visible(e) || e.closest(ignorer)) continue;
    const propre = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim() !== '');
    const style = getComputedStyle(e);
    if (propre.length > 0) {
      const plage = document.createRange();
      plage.setStartBefore(propre[0]);
      plage.setEndAfter(propre[propre.length - 1]);
      const r = plage.getBoundingClientRect();
      const conteneur = defile(e);
      const texte = e.textContent.trim().slice(0, 40);
      if (r.left < -0.5 || r.right > L + 0.5) defauts.push(`hors écran en largeur : ${nom(e)} « ${texte} »`);
      if (!conteneur && (r.top < -0.5 || r.bottom > H + 0.5)) defauts.push(`hors écran en hauteur : ${nom(e)} « ${texte} »`);
      for (let p = e; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        const c = p.getBoundingClientRect();
        if (s.overflowX !== 'visible' && (r.right > c.right + 1 || r.left < c.left - 1)) defauts.push(`texte coupé en largeur par ${nom(p)} : « ${texte} »`);
        if (s.overflowY === 'hidden' && (r.bottom > c.bottom + 1 || r.top < c.top - 1)) defauts.push(`texte coupé en hauteur par ${nom(p)} : « ${texte} »`);
      }
      const bouton = e.closest('button');
      if (bouton) {
        const c = bouton.getBoundingClientRect();
        if (r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom) defauts.push(`texte plus grand que son bouton : « ${texte} »`);
      }
      if (style.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth) defauts.push(`texte abrégé : « ${texte} »`);
      const cadre = conteneur?.getBoundingClientRect();
      const montre = !cadre || (r.bottom > cadre.top + 2 && r.top < cadre.bottom - 2);
      if (montre) textes.push({ e, r, texte });
    }
    if (e.tagName === 'BUTTON') {
      const r = e.getBoundingClientRect();
      if (r.width < 43.9 || r.height < 43.9) defauts.push(`bouton trop petit : ${nom(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
  }
  for (let i = 0; i < textes.length; i += 1) {
    for (let j = i + 1; j < textes.length; j += 1) {
      const a = textes[i];
      const b = textes[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const largeur = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const hauteur = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      const calque = a.e.closest('#demarrage, #fin, dialog') !== b.e.closest('#demarrage, #fin, dialog');
      if (largeur > 1 && hauteur > 3 && !calque) defauts.push(`textes superposés : « ${a.texte} » et « ${b.texte} »`);
    }
  }
  return [...new Set(defauts)];
});
