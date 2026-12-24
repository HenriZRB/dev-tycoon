/** Sert le dossier du jeu en local et ouvre une page de travail dans Chromium (Playwright). */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.gz': 'application/gzip' };

export async function ouvrir(page, taille = { width: 960, height: 720 }) {
  const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
  const serveur = createServer(async (demande, reponse) => {
    const fichier = normalize(join(RACINE, decodeURIComponent(new URL(demande.url, 'http://x').pathname)));
    try {
      if (!fichier.startsWith(RACINE)) throw new Error('hors du dossier');
      reponse.writeHead(200, { 'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream' }).end(await readFile(fichier));
    } catch {
      reponse.writeHead(404).end();
    }
  });
  await new Promise((pret) => { serveur.listen(0, '127.0.0.1', pret); });
  const navigateur = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const onglet = await navigateur.newPage({ viewport: taille });
  onglet.on('pageerror', (e) => console.error(e.message));
  await onglet.goto(`http://127.0.0.1:${serveur.address().port}/${page}`);
  await onglet.waitForFunction('window.pret === true', null, { timeout: 400000 });
  return {
    onglet,
    fermer: async () => {
      await navigateur.close();
      serveur.close();
    },
  };
}
