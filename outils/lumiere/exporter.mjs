// Décrit le décor du jeu (triangles, couleurs, lampes) dans un fichier que le calcul sait lire.
import { open, writeFile } from 'node:fs/promises';
import { ouvrir } from '../navigateur.mjs';

const [,, dossier] = process.argv;
const { onglet, fermer } = await ouvrir('outils/lumiere/exporter.html');
const lots = await onglet.evaluate('window.resume()');
const f = await open(`${dossier}/scene.bin`, 'w');
const entier = (n) => {
  const b = Buffer.alloc(4);
  b.writeInt32LE(n);
  return b;
};
await f.write(entier(lots.length));
for (const [i, l] of lots.entries()) {
  const tete = Buffer.alloc(36);
  [i, l.drapeaux, l.groupe, l.nv, l.nt].forEach((v, k) => tete.writeInt32LE(v, k * 4));
  [...l.albedo, l.emission].forEach((v, k) => tete.writeFloatLE(v, 20 + k * 4));
  await f.write(tete);
  const donnees = await onglet.evaluate((k) => window.lire(k), i);
  for (const cle of ['p', 'n', 'c', 'i']) await f.write(Buffer.from(donnees[cle], 'base64'));
}
const portails = await onglet.evaluate('window.portails');
await f.write(entier(portails.length / 10));
await f.write(Buffer.from(new Float32Array(portails).buffer));
await f.close();
await writeFile(`${dossier}/lots.json`, JSON.stringify(lots));
const somme = (g) => lots.reduce((s, l) => s + g(l), 0);
console.log(`${lots.length} lots, ${somme((l) => l.nt)} triangles, ${somme((l) => (l.drapeaux & 1 ? l.nv : 0))} sommets à éclairer`);
await fermer();
