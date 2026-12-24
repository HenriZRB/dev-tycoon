import { CanvasTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from '../../lib/three.js';

/**
 * Garde-corps en fonte du viaduc, un motif de 1,26 m sur 0,86 m : frise d'anneaux, croix et volutes autour d'une rosace.
 * Peint sur une image : on le voit toujours de loin et d'en bas, l'épaisseur ne manque pas.
 */
const [L, H] = [512, 352];
const TAU = Math.PI * 2;

function motif() {
  const c = document.createElement('canvas');
  c.width = L;
  c.height = H;
  const x = c.getContext('2d');
  // Fond de la même couleur, transparent : pas de liseré au loin.
  x.fillStyle = 'rgba(190, 196, 194, 0.004)';
  x.fillRect(0, 0, L, H);
  x.lineCap = 'round';
  // Chaque barre : une ombre, le métal, puis un filet de lumière.
  const barre = (large, tracer) => {
    for (const [teinte, part, dx, dy] of [['#6f7775', 1, 0, 0], ['#c3c9c7', 0.72, -1, -1.5], ['#f2f5f4', 0.2, -2, -4]]) {
      x.strokeStyle = teinte;
      x.lineWidth = Math.max(1.5, large * part);
      x.save();
      x.translate(dx, dy);
      x.beginPath();
      tracer();
      x.stroke();
      x.restore();
    }
  };
  const droite = (large, x0, y0, x1, y1) => barre(large, () => {
    x.moveTo(x0, y0);
    x.lineTo(x1, y1);
  });
  const cercle = (large, cx, cy, r, de = 0, a = TAU) => barre(large, () => x.arc(cx, cy, r, de, a));
  const [haut, bas, cx] = [84, H - 14, L / 2];
  const cy = (haut + bas) / 2;
  // Frise
  for (let i = 0; i < 8; i += 1) cercle(9, 32 + i * 64, 48, 22);
  // Croix, légèrement courbée, qui s'arrête à l'anneau du milieu
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    barre(15, () => {
      x.moveTo(cx + sx * 34, cy + sy * 34);
      x.quadraticCurveTo(cx + sx * 130, cy + sy * 74, cx + sx * 242, cy + sy * 112);
    });
    // Volutes entre la croix et le cadre
    cercle(9, cx + sx * 112, cy + sy * 92, 22, sy > 0 ? Math.PI : 0, sy > 0 ? TAU + 1.2 : Math.PI + 1.2);
    cercle(9, cx + sx * 200, cy + sy * 38, 25, sx > 0 ? 1.2 : -1.9, sx > 0 ? 5.1 : 1.9);
  }
  for (const s of [-1, 1]) {
    droite(8, cx, cy + s * 56, cx, cy + s * 122);
    droite(8, cx + s * 58, cy, cx + s * 246, cy);
  }
  cercle(14, cx, cy, 50);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    x.fillStyle = i % 2 ? '#c3c9c7' : '#dde2e0';
    x.beginPath();
    x.ellipse(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 17, 7, a, 0, TAU);
    x.fill();
  }
  x.fillStyle = '#f2f5f4';
  x.beginPath();
  x.arc(cx, cy - 1, 9, 0, TAU);
  x.fill();
  // Cadre : deux lisses et le montant, partagé avec le motif voisin
  droite(16, -20, 14, L + 20, 14);
  droite(13, -20, haut, L + 20, haut);
  droite(20, -20, bas, L + 20, bas);
  for (const px of [0, L]) droite(24, px, 0, px, H);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function preparerFerronnerie(matieres) {
  matieres.ferronnerie = new MeshStandardMaterial({ map: motif(), vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, roughness: 0.55, metalness: 0.15 });
  matieres.ferronnerie.userData.sansOmbre = true;
}
