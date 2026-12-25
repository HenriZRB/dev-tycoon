import { CONFIG } from '../../config.js';
import { Etiquettes } from '../etiquettes.js';

/** Tout ce qui est imprimé ou gravé sur les pièces : logos, étiquettes de caractéristiques, numéros de série. */

const POLICE = 'Barlow, "Arial Narrow", Arial, sans-serif';

/** Mémoire des cartes GX et N, dans l'ordre du catalogue. Les autres fabricants ont leur propre planche : voir cartes/imprimes.js. */
export const MEMOIRES = ['8 Go GDDR6', '12 Go GDDR6', '16 Go GDDR7', '16 Go GDDR7', '32 Go GDDR7', '80 Go HBM2', '96 Go HBM3', '192 Go HBM3', '6 Go GDDR6', '16 Go GDDR7', '24 Go GDDR7', '48 Go GDDR7', '48 Go HBM2', '288 Go HBM4'];

const melange = (graine) => {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
};

/** Texte avec un espacement précis, même dans les navigateurs sans letterSpacing. Renvoie la fin. */
function ecrire(x, texte, px, py, { taille = 20, graisse = 500, espace = 0, aligne = 'left', couleur = null, penche = 0 } = {}) {
  x.save();
  x.font = `${graisse} ${taille}px ${POLICE}`;
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  if (couleur) x.fillStyle = couleur;
  const large = [...texte].reduce((s, c) => s + x.measureText(c).width + espace, -espace);
  let position = aligne === 'centre' ? px - large / 2 : aligne === 'droite' ? px - large : px;
  for (const c of texte) {
    x.save();
    x.translate(position, py);
    if (penche) x.transform(1, 0, -penche, 1, 0, 0);
    x.fillText(c, 0, 0);
    x.restore();
    position += x.measureText(c).width + espace;
  }
  x.restore();
  return position;
}

function codeBarres(x, px, py, l, h, graine) {
  const r = melange(graine);
  let p = px;
  while (p < px + l - 2) {
    const w = 1 + Math.floor(r() * 4);
    x.fillRect(p, py, w, h);
    p += w + 1 + Math.floor(r() * 3);
  }
}

/** Petit carré de points, comme sur les vraies puces. */
function matriceDePoints(x, px, py, cote, n, graine) {
  const r = melange(graine);
  const pas = cote / n;
  for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) if (i === 0 || j === n - 1 || r() > 0.52) x.fillRect(px + i * pas, py + j * pas, pas * 0.92, pas * 0.92);
}

export function preparerGravures() {
  const e = new Etiquettes(2048);
  const { pieces } = CONFIG;

  // Cartes graphiques : logo de tranche, impression au dos, pastille de ventilateur
  pieces.carteGraphique.modeles.slice(0, MEMOIRES.length).forEach(({ nom, watts, pro }, i) => {
    const [serie, numero] = pro ? [nom[0], nom.slice(1)] : [nom.slice(0, 2), nom.slice(3)];
    e.dessin(`logo-${nom}`, pro ? 250 : numero.length > 2 ? 400 : 330, 84, (x) => {
      const fin = ecrire(x, serie, 8, 68, { taille: 78, graisse: 600, couleur: '#ffffff', penche: pro ? 0 : 0.16 });
      ecrire(x, numero, fin + (pro ? 2 : 14), 68, { taille: 78, graisse: pro ? 600 : 400, couleur: '#ffffff', penche: pro ? 0 : 0.16 });
    });
    e.dessin(`dos-${nom}`, 620, 190, (x, l) => {
      x.fillStyle = '#ffffff';
      const fin = ecrire(x, serie, 8, 92, { taille: 104, graisse: 600, couleur: '#ffffff', penche: pro ? 0 : 0.16 });
      ecrire(x, numero, fin + 16, 92, { taille: 104, graisse: 400, couleur: '#ffffff', penche: pro ? 0 : 0.16 });
      x.globalAlpha = 0.55;
      x.fillRect(10, 118, l - 20, 2);
      x.globalAlpha = 0.85;
      ecrire(x, MEMOIRES[i], 10, 156, { taille: 28, graisse: 500, espace: 0.5 });
      ecrire(x, `${watts} W`, l - 12, 156, { taille: 28, graisse: 500, espace: 0.5, aligne: 'droite' });
    }, 0.75);
  });
  // Pastille au centre des ventilateurs : des cercles seulement, pour qu'elle paraisse tourner avec eux
  for (const [nom, fond, bord, trait] of [['sombre', '#1c1f23', '#0c0e10', '#8d959c'], ['clair', '#f4f5f6', '#cfd4d8', '#5d646b'], ['acier', '#b4bbc1', '#7d858c', '#22262b'], ['cuivre', '#2a2420', '#14100e', '#d99a63']]) {
    e.dessin(`moyeu-${nom}`, 200, 200, (x) => {
      const d = x.createRadialGradient(100, 100, 4, 100, 100, 98);
      d.addColorStop(0, fond);
      d.addColorStop(1, bord);
      x.fillStyle = d;
      x.beginPath();
      x.arc(100, 100, 98, 0, 7);
      x.fill();
      x.strokeStyle = trait;
      for (const [r, a, w] of [[91, 0.95, 3], [80, 0.4, 1.4], [70, 0.3, 1.4], [60, 0.22, 1.4], [30, 0.8, 2.4]]) {
        x.globalAlpha = a;
        x.lineWidth = w;
        x.beginPath();
        x.arc(100, 100, r, 0, 7);
        x.stroke();
      }
      x.globalAlpha = 0.9;
      x.fillStyle = trait;
      x.beginPath();
      x.arc(100, 100, 9, 0, 7);
      x.fill();
    });
  }

  // Processeurs : gravure du capot
  pieces.processeur.modeles.forEach(({ nom }, i) => {
    e.dessin(`cpu-${i}`, 300, 300, (x) => {
      const gris = ['#565c62', '#565c62', '#565c62', '#6a5a34', '#ecd2a0'][i];
      ecrire(x, nom.replace('Processeur ', ''), 150, 142, { taille: 112, graisse: 600, aligne: 'centre', couleur: gris });
      ecrire(x, ['4 cœurs   3,6 GHz', '6 cœurs   4,4 GHz', '12 cœurs   5,0 GHz', '24 cœurs   5,7 GHz', '32 cœurs   6,2 GHz'][i], 150, 184, { taille: 25, graisse: 500, aligne: 'centre', couleur: gris });
      x.fillStyle = gris;
      matriceDePoints(x, 26, 232, 44, 14, 71 + i);
      ecrire(x, `L${428 + i * 17}C2${i}7`, 84, 250, { taille: 20, couleur: gris });
      ecrire(x, `X${9031 + i * 1207}8`, 84, 274, { taille: 20, couleur: gris });
      x.beginPath();
      x.moveTo(12, 288);
      x.lineTo(12, 268);
      x.lineTo(32, 288);
      x.fill();
    });
  });

  // Mémoire
  pieces.memoire.modeles.forEach(({ nom }, i) => {
    if (i === 0) {
      e.dessin('ram-0', 420, 110, (x, l, h) => {
        x.fillStyle = '#f3f4f2';
        x.fillRect(0, 0, l, h);
        x.fillStyle = '#17191c';
        ecrire(x, '16 Go', 16, 50, { taille: 44, graisse: 600 });
        ecrire(x, '2 x 8 Go   DDR5 4800', 16, 84, { taille: 23 });
        codeBarres(x, 280, 18, 124, 48, 9);
        ecrire(x, 'S/N 40F2 8812', 282, 88, { taille: 17 });
      });
      return;
    }
    e.dessin(`ram-${i}`, 420, 92, (x, l) => {
      const c = i === 2 ? '#22262b' : i === 4 ? '#2a2118' : '#ffffff';
      ecrire(x, nom.replace(' Go', ''), 10, 70, { taille: 78, graisse: 600, couleur: c });
      ecrire(x, 'Go', nom.length > 5 ? 138 : 100, 70, { taille: 40, graisse: 500, couleur: c });
      ecrire(x, 'DDR5', l - 12, 42, { taille: 28, graisse: 600, aligne: 'droite', couleur: c });
      ecrire(x, ['', '5600', '6000', '7200', '8000'][i], l - 12, 72, { taille: 28, graisse: 400, aligne: 'droite', couleur: c });
    });
  });

  // Cartes mères
  for (const [i, nom, c] of [[0, 'B6', '#e4e8eb'], [1, 'Z9', '#2a2e33'], [2, 'X1', '#f0d9ae']]) {
    e.dessin(`mere-${i}`, 260, 150, (x) => {
      ecrire(x, nom, 8, 104, { taille: 124, graisse: 600, couleur: c });
      ecrire(x, 'ATX   DDR5', 12, 138, { taille: 22, graisse: 500, couleur: c });
    });
  }
  e.texte('m2', 'M.2', { px: 44, graisse: 600, police: POLICE });
  e.texte('r47', 'R47', { px: 40, graisse: 600, couleur: '#c9ced2', police: POLICE });
  e.dessin('debug', 120, 80, (x, l, h) => {
    x.fillStyle = '#190604';
    x.fillRect(0, 0, l, h);
    x.strokeStyle = '#ff4326';
    x.lineWidth = 7;
    x.lineCap = 'round';
    // « A5 » en sept segments
    const seg = (dx, liste) => {
      const p = { a: [0, 0, 26, 0], b: [26, 0, 26, 24], c: [26, 28, 26, 52], d: [0, 52, 26, 52], e: [0, 28, 0, 52], f: [0, 0, 0, 24], g: [0, 26, 26, 26] };
      for (const s of liste) {
        x.beginPath();
        x.moveTo(dx + p[s][0], 14 + p[s][1]);
        x.lineTo(dx + p[s][2], 14 + p[s][3]);
        x.stroke();
      }
    };
    seg(20, 'abcefg');
    seg(74, 'acdfg');
  });

  // Alimentations : étiquette avec son tableau
  pieces.alimentation.modeles.forEach(({ watts }, i) => {
    e.dessin(`alim-${i}`, 640, 350, (x, l, h) => {
      const sombre = i > 0;
      x.fillStyle = sombre ? '#16181b' : '#eceeed';
      x.fillRect(0, 0, l, h);
      const c = sombre ? '#e9ecee' : '#17191c';
      const or = '#d3a24c';
      const fin = ecrire(x, String(watts), 26, 98, { taille: 96, graisse: 600, couleur: c });
      ecrire(x, 'W', fin + 12, 98, { taille: 50, graisse: 500, couleur: c });
      x.strokeStyle = or;
      x.lineWidth = 3;
      x.strokeRect(l - 156, 30, 128, 66);
      ecrire(x, '80 PLUS', l - 92, 58, { taille: 22, graisse: 600, aligne: 'centre', couleur: or });
      ecrire(x, ['Bronze', 'Or', 'Platine', 'Titane'][i], l - 92, 84, { taille: 22, graisse: 500, aligne: 'centre', couleur: or });
      x.strokeStyle = sombre ? 'rgba(255,255,255,0.34)' : 'rgba(0,0,0,0.42)';
      x.lineWidth = 1.5;
      const y0 = 132;
      const lignes = [['Entrée CA', '230 V ~', '50 Hz', `${Math.round(watts / 100)} A`, ''], ['Sortie CC', '+3,3 V', '+5 V', '+12 V', '-12 V'], ['Courant max.', '20 A', '20 A', `${Math.round(watts / 12)} A`, '0,3 A'], ['Puissance', '100 W', '', `${watts} W`, '3,6 W']];
      lignes.forEach((ligne, j) => {
        x.strokeRect(26, y0 + j * 36, l - 52, 36);
        ligne.forEach((t, k) => {
          const px = k ? 200 + (k - 1) * 104 : 38;
          if (k) x.strokeRect(190 + (k - 1) * 104, y0 + j * 36, 0.1, 36);
          ecrire(x, t, px, y0 + 25 + j * 36, { taille: 20, graisse: k ? 500 : 600, couleur: c });
        });
      });
      ecrire(x, 'Ne pas ouvrir. Débrancher avant toute intervention.', 26, 310, { taille: 18, couleur: c });
      x.fillStyle = c;
      codeBarres(x, 26, 320, 210, 20, 31 + i);
      ecrire(x, `S/N 7${i}04 3391 00${i + 2}`, 250, 336, { taille: 17, couleur: c });
    }, 0.82);
  });

  // Boîtiers et refroidisseurs
  for (const [i, couleur] of [[0, '#c9d0d6'], [1, '#e4e8eb'], [2, '#30353b'], [3, '#e2bb7a']]) {
    e.dessin(`cube-${i}`, i === 3 ? 366 : 330, 66, (x) => {
      x.strokeStyle = couleur;
      x.lineWidth = 4;
      // Un cube vu de coin, à côté du nom
      const [cx, cy, r] = [34, 33, 25];
      const p = [0, 1, 2, 3, 4, 5].map((k) => [cx + r * Math.sin((k * Math.PI) / 3), cy - r * Math.cos((k * Math.PI) / 3)]);
      x.beginPath();
      p.forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b)));
      x.closePath();
      for (const k of [1, 3, 5]) {
        x.moveTo(cx, cy);
        x.lineTo(...p[k]);
      }
      x.stroke();
      ecrire(x, 'CUBE', 80, 52, { taille: 54, graisse: 500, espace: 9, couleur });
      ecrire(x, ['S', 'M', 'L', 'XL'][i], 262, 52, { taille: 54, graisse: 600, couleur });
    });
  }
  e.dessin('ssd', 480, 300, (x, l, h) => {
    x.fillStyle = '#1b1e22';
    x.fillRect(0, 0, l, h);
    ecrire(x, 'SSD', 26, 78, { taille: 62, graisse: 600, couleur: '#eef1f3' });
    ecrire(x, '1 To', 170, 78, { taille: 62, graisse: 400, couleur: '#eef1f3' });
    x.fillStyle = '#c98a5a';
    x.fillRect(26, 102, l - 52, 3);
    ecrire(x, '2,5 pouces   560 Mo/s', 26, 142, { taille: 27, couleur: '#aeb5bb' });
    x.fillStyle = '#eef1f3';
    x.fillRect(26, 178, 250, 92);
    x.fillStyle = '#17191c';
    codeBarres(x, 38, 190, 224, 44, 77);
    ecrire(x, 'S/N 6620 1175 94', 38, 258, { taille: 20 });
    x.fillStyle = '#eef1f3';
    matriceDePoints(x, 372, 178, 82, 16, 55);
  });
  e.dessin('air', 260, 64, (x) => { ecrire(x, 'AIR 120', 130, 50, { taille: 50, graisse: 500, espace: 6, aligne: 'centre', couleur: '#ffffff' }); });
  e.dessin('airduo', 260, 64, (x) => { ecrire(x, 'AIR DUO', 130, 50, { taille: 50, graisse: 500, espace: 6, aligne: 'centre', couleur: '#ffffff' }); });
  // Écran de la pompe : jauge ronde et température
  for (const [i, vif, eteint, clair, doux] of [[2, '#5fe0ff', 'rgba(150, 200, 220, 0.2)', '#e9fbff', '#7fb9cc'], [3, '#ffb35c', 'rgba(220, 190, 150, 0.2)', '#fff3e0', '#d3a878']]) {
    e.dessin(`jauge-${i}`, 300, 300, (x) => {
      const d = x.createRadialGradient(150, 150, 20, 150, 150, 148);
      d.addColorStop(0, i === 2 ? '#0d1a22' : '#1c140c');
      d.addColorStop(1, '#04070a');
      x.fillStyle = d;
      x.beginPath();
      x.arc(150, 150, 148, 0, 7);
      x.fill();
      for (let k = 0; k < 48; k += 1) {
        const a = 2.36 + (k / 47) * 4.71;
        x.strokeStyle = k < (i === 2 ? 21 : 16) ? vif : eteint;
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(150 + Math.cos(a) * 112, 150 + Math.sin(a) * 112);
        x.lineTo(150 + Math.cos(a) * 130, 150 + Math.sin(a) * 130);
        x.stroke();
      }
      ecrire(x, i === 2 ? '27°' : '24°', 156, 178, { taille: 94, graisse: 400, aligne: 'centre', couleur: clair });
      ecrire(x, 'CPU', 150, 222, { taille: 28, graisse: 500, espace: 3, aligne: 'centre', couleur: doux });
    });
  }
  // Petites étiquettes de série collées sous ou derrière les pièces
  for (let i = 0; i < 4; i += 1) {
    e.dessin(`serie-${i}`, 260, 90, (x, l, h) => {
      x.fillStyle = '#f6f6f3';
      x.fillRect(0, 0, l, h);
      x.fillStyle = '#1b1d20';
      codeBarres(x, 12, 12, 168, 34, 101 + i * 7);
      matriceDePoints(x, 200, 12, 46, 14, 13 + i);
      ecrire(x, `S/N ${['0417 2093 11', '8830 5521 07', '2215 9047 63', '9406 1180 25'][i]}`, 12, 68, { taille: 20 });
      ecrire(x, 'Fabriqué en 2026', 12, 84, { taille: 14 });
    });
  }
  return e;
}
