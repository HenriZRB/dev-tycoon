import { Group } from '../../lib/three.js';
import { ACIER, atelier, coupe, finir, OR, plaque } from './atelier.js';
import { rotor } from './ventilateurs.js';

/** Alimentation : 16 x 8,6 x 15 cm. Ventilateur vers le haut, prise secteur vers -x, câbles vers +x, étiquette vers +z. */

const DEMI = Math.PI / 2;
const [L, H, P] = [0.16, 0.086, 0.15];

const STYLES = [
  { coque: '#8a9198', grille: '#c4c9ce', moyeu: 'moyeu-sombre', lisere: '#5f666c' },
  { coque: '#23272c', grille: '#3b4148', moyeu: 'moyeu-sombre', lisere: '#d3a24c' },
  { coque: '#1a1c20', grille: '#26292e', moyeu: 'moyeu-cuivre', lisere: '#d3a24c' },
  { coque: '#141619', grille: '#b98a4e', moyeu: 'moyeu-cuivre', lisere: '#e2bb7a' },
];

/** Prises modulaires de la face avant : [colonnes, rangée, place]. */
const PRISES = [
  [],
  [[4, 1, -0.05], [4, 1, -0.026], [4, 1, -0.002], [3, 1, 0.022], [4, 0, -0.05], [3, 0, -0.026]],
  [[6, 1, -0.0545], [6, 1, -0.0255], [4, 1, 0.0005], [4, 1, 0.0225], [4, 1, 0.0445], [6, 0, -0.0545], [4, 0, -0.0285], [4, 0, -0.0065], [3, 0, 0.0145], [3, 0, 0.0335], [3, 0, 0.0525]],
  [[6, 1, -0.0545], [6, 1, -0.0255], [6, 1, 0.0035], [6, 1, 0.0325], [2, 1, 0.0555], [6, 0, -0.0545], [6, 0, -0.0255], [4, 0, 0.0], [4, 0, 0.0215], [4, 0, 0.043]],
];

export function alimentation(niveau, monte = false) {
  const s = STYLES[niveau];
  const c = atelier();
  const h = H / 2;
  const R = 0.066;
  const matiere = niveau ? 'grain' : 'brosse';

  /* Coque en deux tôles : un bac et un couvercle percé, avec leur jonction */
  c.bloc(matiere, 0, -h, 0, L, H - 0.0016, P, s.coque, 0.0016);
  const trou = niveau >= 2 ? [coupe(0.128, 0.128, 0.026).reverse()] : [[0, 0, R]];
  c.forme(matiere, plaque(coupe(L - 0.0006, P - 0.0006, 0.001), 0.0016, { biseau: 0.0004, trous: trou, segments: 24 }), 0, h, 0, { rx: DEMI, teinte: s.coque });
  c.grain('mat', 0, h - 0.0185, P / 2 + 0.00005, L - 0.004, 0.0006, 0.0002, '#08090a');
  c.grain('mat', 0, h - 0.00168, 0, 0.134, 0.0002, 0.134, '#050607');
  c.fin(() => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) c.vis(x * (L / 2 - 0.0085), h, z * (P / 2 - 0.0085), 'y', 0.0024, niveau ? '#3a4047' : ACIER, { segments: 9 });
    for (const x of [-1, 1]) c.vis(x * (L / 2 - 0.0125), h - 0.0095, P / 2, 'z', 0.0022, niveau ? '#3a4047' : ACIER, { segments: 9 });
  });

  /* Grille du ventilateur, une par gamme */
  if (niveau === 0) {
    for (const r of [0.0155, 0.0265, 0.0375, 0.0485, 0.0595]) c.rond('metal', 0, h + 0.0016, 0, 'y', [[r + 0.001, 0], [r + 0.0008, 0.0008], [r, 0.0011], [r - 0.0008, 0.0008], [r - 0.001, 0]], s.grille, 44);
    for (let i = 0; i < 4; i += 1) c.grain('metal', 0, h + 0.0014, 0, 0.142, 0.0014, 0.0017, s.grille, { ry: (i * Math.PI) / 4 + 0.39 });
    for (let i = 0; i < 4; i += 1) c.vis(Math.cos((i * DEMI) + 0.785) * 0.0735, h + 0.001, Math.sin((i * DEMI) + 0.785) * 0.0735, 'y', 0.0028, ACIER, { segments: 9 });
  } else if (niveau === 1) {
    c.forme('nid', plaque(coupe(0.128, 0.128, 0.0375), 0.0002, { biseau: 0 }), 0, h + 0.0002, 0, { rx: DEMI, teinte: '#4a5159' });
    c.rond('metal', 0, h, 0, 'y', [[R + 0.0022, 0], [R + 0.0016, 0.0009], [R - 0.0002, 0.0009], [R - 0.0008, 0]], '#4a5159', 52);
  } else {
    // Lames biseautées qui convergent vers un médaillon
    for (let i = 0; i < 13; i += 1) {
      const z = -0.0585 + i * 0.00975;
      const large = Math.abs(z) > 0.04 ? 0.128 - (Math.abs(z) - 0.038) * 2 : 0.128;
      if (Math.abs(z) > 0.021) c.bloc('brosse', 0, h - 0.0014, z, large, 0.0014, 0.0042, s.grille, 0.0004);
      else for (const sx of [-1, 1]) c.bloc('brosse', sx * (0.064 + Math.sqrt(0.0225 ** 2 - z * z)) / 2, h - 0.0014, z, 0.064 - Math.sqrt(0.0225 ** 2 - z * z), 0.0014, 0.0042, s.grille, 0.0004);
    }
    c.rond('metal', 0, h - 0.0008, 0, 'y', [[0.0238, 0], [0.0238, 0.0014], [0.0225, 0.0022], [0.0212, 0.0014], [0.0212, 0]], OR, 40);
    for (const z of [-1, 1]) c.grain('metal', 0, h + 0.0001, z * 0.0645, 0.074, 0.0004, 0.0009, OR);
  }
  c.imprimer(s.moyeu, { h: 0.0385 }, 0, h - 0.0002 + (niveau >= 2 ? 0.0004 : 0.0005), 0, { rx: -DEMI });

  /* Face arrière : aération, prise secteur, interrupteur */
  const x = -L / 2;
  c.forme('nid', plaque(coupe(P - 0.054, H - 0.012, 0.004), 0.0003, { biseau: 0 }), x - 0.0004, 0, 0.0205, { ry: -DEMI, teinte: niveau ? '#565d65' : '#d2d7da' });
  c.grain('mat', x - 0.00012, 0, 0.0205, 0.0002, H - 0.014, P - 0.057, '#050607');
  const zp = -0.0525;
  const cadre = plaque(coupe(0.0335, 0.0275, 0.0055), 0.0032, { biseau: 0.0007, trous: [[[-0.0125, -0.0092], [-0.0125, 0.0045], [-0.0085, 0.0092], [0.0085, 0.0092], [0.0125, 0.0045], [0.0125, -0.0092]]] });
  c.forme('grain', cadre, x, -0.0165, zp, { ry: -DEMI, teinte: '#15171a' });
  c.grain('mat', x - 0.0002, -0.0165, zp, 0.0003, 0.019, 0.0255, '#030304');
  for (const [dz, dy] of [[-0.0068, -0.0032], [0.0068, -0.0032], [0, 0.0036]]) c.grain('metal', x - 0.0017, -0.0165 + dy, zp + dz, 0.0034, 0.0052, 0.0019, '#d9dde0');
  c.bloc('grain', x - 0.0016, 0.0085, zp, 0.0032, 0.0165, 0.0235, '#15171a', 0.0007);
  c.bloc('plastique', x - 0.0036, 0.0106, zp, 0.0028, 0.0122, 0.0188, niveau ? '#24282d' : '#b8372a', 0.0009, { rz: 0.13 });
  c.grain('mat', x - 0.0054, 0.0166, zp - 0.0046, 0.0002, 0.0048, 0.0008, '#ffffff', { rz: 0.13 });
  c.rond('mat', x - 0.0051, 0.0166, zp + 0.0046, '-x', [[0.0026, 0], [0.0026, 0.0002], [0.0019, 0.0002], [0.0019, 0]], '#ffffff', 16);
  c.fin(() => { for (const [y, z] of [[0.0345, -0.068], [0.0345, 0.068], [-0.0345, 0.068], [-0.0385, -0.034]]) c.rond('metal', x, y, z, '-x', [[0.0026, 0], [0.0026, 0.0006], [0.0016, 0.0006], [0.0014, 0]], ACIER, 10); });

  /* Face avant : prises modulaires, ou faisceau fixe pour l'entrée de gamme */
  const xa = L / 2;
  if (niveau) {
    c.forme('grain', plaque(coupe(P - 0.012, H - 0.014, 0.005), 0.0012, { biseau: 0.0004 }), xa - 0.0002, 0, 0, { ry: DEMI, teinte: '#111316' });
    for (const [n, rang, z] of PRISES[niveau]) prise(c, xa + 0.0008, rang * 0.0285 - 0.0145, z, n);
    c.grain('metal', xa + 0.0012, 0.034, 0, 0.0003, 0.0008, P - 0.03, s.lisere);
  } else {
    c.rond('plastique', xa, 0.0085, 0.022, 'x', [[0.0155, 0], [0.0155, 0.0022], [0.0135, 0.0036], [0.0128, 0.0036], [0.0128, 0]], '#111316', 26);
    if (!monte) faisceau(c, xa);
  }

  /* Étiquette, liseré, marque sur l'autre flanc */
  c.imprimer(`alim-${niveau}`, { l: 0.118 }, -0.008, -0.0088, P / 2 + 0.0002);
  if (niveau) c.grain('metal', 0, -h + 0.0042, P / 2 + 0.0002, L - 0.012, 0.0011, 0.0004, s.lisere);
  c.imprimer(`serie-${niveau}`, { h: 0.0165 }, 0.04, -0.018, -P / 2 - 0.0002, { ry: Math.PI });

  const g = finir(c);
  const v = rotor(0.0605, { nombre: 9, teinte: niveau >= 2 ? '#2a2e33' : '#1e2125', corde: 0.74, balayage: 0.6 });
  v.rotation.x = -DEMI;
  v.position.y = h - 0.0125;
  v.userData.vitesse = 5;
  const pivot = new Group();
  pivot.add(v);
  g.add(pivot);
  return g;
}

/** Prise à détrompeurs, ouverte vers +x, deux rangées de broches. */
function prise(c, x, y, z, n) {
  const pas = 0.0042;
  const l = n * pas + 0.0024;
  c.bloc('plastique', x + 0.0024, y - 0.0056, z, 0.0048, 0.0112, l, '#0c0d0f', 0.0006);
  c.bloc('plastique', x + 0.0038, y + 0.0054, z, 0.0032, 0.0018, 0.0058, '#0c0d0f', 0.0004);
  for (let i = 0; i < n; i += 1) {
    for (const s of [-1, 1]) {
      c.grain('mat', x + 0.00484, y + s * 0.0021, z + (i - (n - 1) / 2) * pas, 0.0002, 0.0032, 0.0032, '#2c3036');
      c.grain('metal', x + 0.005, y + s * 0.0021, z + (i - (n - 1) / 2) * pas, 0.0003, 0.0011, 0.0011, OR);
    }
  }
}

/** Câbles fixes : cinq brins gainés qui sortent, tombent et se lovent, avec leurs fiches. */
function faisceau(c, x) {
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const [dy, dz] = [Math.cos(a) * 0.0068, Math.sin(a) * 0.0068];
    const bout = 0.052 - i * 0.026;
    c.cable('tresse', [[x, 0.0085 + dy, 0.022 + dz], [x + 0.018, 0.0095 + dy, 0.021 + dz], [x + 0.036, -0.002 + dy, 0.016 + dz * 1.6], [x + 0.043, -0.02 + dy, bout * 0.7], [x + 0.036 - (i % 2) * 0.01, -0.0385 + (i % 3) * 0.004, bout], [x + 0.052 + i * 0.004, -0.0395, bout - 0.016]], 0.0036, '#24272c', { segments: 26, cotes: 7, trame: 0.005 });
    c.bloc('plastique', x + 0.0585 + i * 0.004, -0.043, bout - 0.0185, 0.0125, 0.0072, i === 0 ? 0.0235 : 0.0125, '#15171a', 0.0008, { ry: 0.5 });
  }
}
