// Fabrique les images des produits de la boutique : node vignettes.mjs [filtre]. « icone » refait l'icône du jeu.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ouvrir, RACINE } from '../navigateur.mjs';

const { onglet, fermer } = await ouvrir('outils/vignettes/vignettes.html');
const ecrire = (chemin, url) => writeFile(join(RACINE, 'assets', chemin), Buffer.from(url.split(',')[1], 'base64'));
if (process.argv[2] === 'icone') {
  await ecrire('icone.png', await onglet.evaluate(async () => {
    const image = new Image();
    image.src = window.rendre('pack-monstre', [512, 512]);
    await image.decode();
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const x = c.getContext('2d');
    const fond = x.createLinearGradient(0, 0, 256, 256);
    fond.addColorStop(0, '#16343c');
    fond.addColorStop(0.6, '#c4553a');
    fond.addColorStop(1, '#ffb35c');
    x.fillStyle = fond;
    x.fillRect(0, 0, 256, 256);
    x.drawImage(image, 18, 16, 220, 220);
    return c.toDataURL('image/png');
  }));
} else {
  const filtre = new RegExp(process.argv[2] ?? '.');
  await mkdir(join(RACINE, 'assets/vignettes'), { recursive: true });
  const liste = (await onglet.evaluate('window.liste')).filter((nom) => filtre.test(nom));
  for (const nom of liste) await ecrire(`vignettes/${nom}.webp`, await onglet.evaluate((n) => window.rendre(n), nom));
  console.log(`${liste.length} images`);
}
await fermer();
