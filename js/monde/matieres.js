import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, LoadingManager, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader,
} from '../lib/three.js';

/** Valeurs partagées par toutes les matières animées par l'heure ou l'électricité. */
export const AMBIANCE = {
  // 0 le jour, 1 la nuit : fenêtres de la ville, lampadaires, enseignes.
  uNuit: { value: 0 },
  uTemps: { value: 0 },
  // Le temps qu'il fait, de 0 à 1 : sol mouillé, et neige posée sur ce qui voit le ciel (voir lumiere.js).
  uMouille: { value: 0 },
  uNeige: { value: 0 },
};

/** Bouquet de feuilles sur fond transparent, dessiné au démarrage. */
function textureFeuillage() {
  const t = 512;
  const c = document.createElement('canvas');
  c.width = t;
  c.height = t;
  const x = c.getContext('2d');
  // Fond de la même couleur, transparent : pas de liseré sombre au loin.
  x.fillStyle = 'rgba(150, 160, 140, 0.004)';
  x.fillRect(0, 0, t, t);
  let a = 4242;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  for (let i = 0; i < 150; i += 1) {
    const angle = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * t * 0.4;
    const long = 34 + r() * 30;
    const clair = 0.42 + (i / 150) * 0.42 + r() * 0.16;
    x.save();
    x.translate(t / 2 + Math.cos(angle) * d, t / 2 + Math.sin(angle) * d);
    x.rotate(angle + (r() - 0.5) * 1.9);
    const g = x.createLinearGradient(0, -long * 0.25, 0, long * 0.25);
    const v = (k) => Math.round(Math.min(255, 255 * clair * k));
    g.addColorStop(0, `rgb(${v(0.96)}, ${v(1)}, ${v(0.86)})`);
    g.addColorStop(1, `rgb(${v(0.74)}, ${v(0.82)}, ${v(0.66)})`);
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(-long / 2, 0);
    x.quadraticCurveTo(-long * 0.05, -long * 0.36, long / 2, 0);
    x.quadraticCurveTo(-long * 0.05, long * 0.36, -long / 2, 0);
    x.fill();
    x.strokeStyle = `rgba(${v(1.15)}, ${v(1.2)}, ${v(0.95)}, 0.55)`;
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(-long / 2, 0);
    x.lineTo(long * 0.42, 0);
    x.stroke();
    x.restore();
  }
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Un rameau de sapin vu du dessus : la tige va de gauche à droite, chaque brin porte ses aiguilles. */
function textureAiguilles() {
  const [l, h] = [512, 256];
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(120, 140, 116, 0.004)';
  x.fillRect(0, 0, l, h);
  let a = 777;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  x.lineCap = 'round';
  const brin = (px, py, angle, long, epais) => {
    const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
    x.strokeStyle = 'rgb(118, 92, 66)';
    x.lineWidth = epais;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + ca * long, py + sa * long);
    x.stroke();
    for (let d = 2; d < long + 5; d += 3.1) {
      const t = Math.min(1, d / long);
      const aiguille = (17 - 7 * t) * (0.85 + r() * 0.3);
      for (const cote of [-1, 1]) {
        const b = angle + cote * (0.98 - 0.42 * t + r() * 0.16);
        const clair = 0.5 + 0.34 * t + r() * 0.2;
        x.strokeStyle = `rgb(${Math.round(218 * clair)}, ${Math.round(250 * clair)}, ${Math.round(212 * clair)})`;
        x.lineWidth = 2.6 + r() * 0.8;
        x.beginPath();
        x.moveTo(px + ca * d, py + sa * d);
        x.lineTo(px + ca * d + Math.cos(b) * aiguille, py + sa * d + Math.sin(b) * aiguille);
        x.stroke();
      }
    }
  };
  for (let i = 0; i < 9; i += 1) {
    const s = 0.05 + i * 0.092;
    const long = (0.94 - s * 0.72) * h * 0.52 * Math.min(1, 0.62 + i * 0.16);
    for (const cote of [-1, 1]) brin((s + (cote > 0 ? 0.03 : 0)) * l, h / 2, cote * (0.86 - 0.24 * s + r() * 0.08), long, 3);
  }
  brin(0, h / 2, 0, l * 0.955, 6);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Intérieurs vus à travers les vitres : huit pièces d'appartement (moitié haute)
 * et quatre boutiques (moitié basse). Éclairés la nuit, discrets le jour.
 */
function textureInterieurs() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const x = c.getContext('2d');
  let a = 9001;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  const fond = (l, h, haut, bas) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, haut);
    g.addColorStop(1, bas);
    x.fillStyle = g;
    x.fillRect(0, 0, l, h);
  };
  const halo = (px, py, rayon, couleur) => {
    const g = x.createRadialGradient(px, py, 2, px, py, rayon);
    g.addColorStop(0, couleur);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    x.fillStyle = g;
    x.fillRect(px - rayon, py - rayon, rayon * 2, rayon * 2);
  };
  // Pièces : mur, meuble, lampe, rideaux
  for (let i = 0; i < 8; i += 1) {
    x.save();
    x.translate((i % 4) * 256, Math.floor(i / 4) * 256);
    x.beginPath();
    x.rect(0, 0, 256, 256);
    x.clip();
    fond(256, 256, ['#c9bda6', '#b9c2c4', '#c7ae98', '#b3b79c'][i % 4], '#6d6354');
    halo(70 + r() * 110, 60 + r() * 30, 150, 'rgba(255, 244, 214, 0.95)');
    x.fillStyle = '#4a4036';
    if (i % 3 === 0) {
      x.fillRect(150, 90, 78, 150);
      for (let e = 0; e < 4; e += 1) for (let k = 0; k < 9; k += 1) {
        x.fillStyle = ['#a8553f', '#3f6673', '#c9a45c', '#d8cfbd', '#5d7350'][Math.floor(r() * 5)];
        x.fillRect(155 + k * 7.6, 97 + e * 36 + r() * 7, 6, 25);
      }
    } else if (i % 3 === 1) {
      x.fillRect(20, 170, 170, 70);
      x.fillStyle = '#8a5a48';
      x.fillRect(28, 150, 154, 44);
    } else {
      x.fillRect(120, 186, 110, 8);
      x.fillStyle = '#3f6b46';
      for (let k = 0; k < 12; k += 1) {
        x.beginPath();
        x.ellipse(174 + (r() - 0.5) * 50, 150 + (r() - 0.5) * 46, 7, 20, r() * 3, 0, 7);
        x.fill();
      }
      x.fillStyle = '#b3603f';
      x.fillRect(158, 164, 32, 24);
    }
    // Rideaux de chaque côté
    const etoffe = ['#d9cdb6', '#a9b6b8', '#c79a7a', '#dcd6c8'][i % 4];
    const large = 26 + r() * 40;
    for (const s of [0, 1]) for (let k = 0; k < large; k += 6) {
      x.fillStyle = etoffe;
      x.globalAlpha = 0.72 + 0.28 * Math.sin(k * 0.9);
      x.fillRect(s ? 256 - k - 6 : k, 0, 6.5, 256);
    }
    x.globalAlpha = 1;
    x.restore();
  }
  // Boutiques : boulangerie, librairie, fleuriste, café
  for (let i = 0; i < 4; i += 1) {
    x.save();
    x.translate((i % 2) * 512, 512 + Math.floor(i / 2) * 256);
    x.beginPath();
    x.rect(0, 0, 512, 256);
    x.clip();
    fond(512, 256, ['#d8b88c', '#bfa98c', '#b9c4ad', '#a98a6e'][i], ['#7a5638', '#5c4a3a', '#5f6f55', '#4b3527'][i]);
    for (let k = 0; k < 4; k += 1) {
      halo(64 + k * 128, 34, 92, 'rgba(255, 240, 205, 0.95)');
      x.fillStyle = '#2b241d';
      x.fillRect(62 + k * 128, 0, 3, 22);
    }
    const palette = [['#d9a05b', '#c27f3c', '#e8c48a', '#a8642f'], ['#a8453a', '#33596b', '#c9a45c', '#e0d6c2', '#4f6b4a'], ['#d85f7d', '#e8a33d', '#8d5fb0', '#e9e2d2', '#c9403a'], ['#e9dfcd', '#7a4a30', '#c98b5a', '#d9d9d2']][i];
    for (let e = 0; e < 3; e += 1) {
      const y = 100 + e * 46;
      x.fillStyle = '#4a3424';
      x.fillRect(12, y, 488, 6);
      let p = 18;
      while (p < 484) {
        const l = i === 1 ? 6 + r() * 5 : 14 + r() * 16;
        const h = i === 1 ? 26 + r() * 10 : 14 + r() * 18;
        x.fillStyle = palette[Math.floor(r() * palette.length)];
        if (i === 2) {
          x.fillRect(p + l * 0.3, y - 13, l * 0.4, 13);
          x.fillStyle = '#4d7a48';
          x.beginPath();
          x.arc(p + l / 2, y - 18, l * 0.52, 0, 7);
          x.fill();
          for (let k = 0; k < 5; k += 1) {
            x.fillStyle = palette[Math.floor(r() * palette.length)];
            x.beginPath();
            x.arc(p + l * r(), y - 14 - r() * 14, 3.4, 0, 7);
            x.fill();
          }
        } else if (i === 0) {
          x.beginPath();
          x.ellipse(p + l / 2, y - h * 0.32, l / 2, h * 0.34, 0, 0, 7);
          x.fill();
        } else {
          x.fillRect(p, y - h, l, h);
        }
        p += l + (i === 1 ? 1 : 6) + (r() > 0.9 ? 16 : 0);
      }
    }
    x.fillStyle = ['#8a5f3d', '#5a4636', '#6d7a5e', '#5a3d2b'][i];
    x.fillRect(150, 214, 230, 42);
    x.restore();
  }
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Dégradé horizontal : fort au milieu, rien sur les bords. Sert aux lueurs le long des lignes de lumière. */
function textureAura() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 4;
  const x = c.getContext('2d');
  for (let i = 0; i < 128; i += 1) {
    const t = Math.abs((i + 0.5) / 64 - 1);
    const gris = Math.round(255 * (1 - t) ** 3);
    x.fillStyle = `rgb(${gris}, ${gris}, ${gris})`;
    x.fillRect(i, 0, 1, 4);
  }
  return new CanvasTexture(c);
}

/**
 * Façades des tours au loin : une image pour le jour, une pour les fenêtres allumées la nuit.
 * Une tuile couvre seize étages de 3 m. « bureaux » : bandes vitrées, sinon fenêtres séparées.
 */
function texturesFacade(bureaux) {
  const cases = 16;
  const pas = 32;
  const toiles = [0, 1].map(() => {
    const c = document.createElement('canvas');
    c.width = cases * pas;
    c.height = cases * pas;
    return c;
  });
  const [jour, nuit] = toiles.map((c) => c.getContext('2d'));
  let a = bureaux ? 611 : 173;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  jour.fillStyle = '#ffffff';
  jour.fillRect(0, 0, cases * pas, cases * pas);
  nuit.fillStyle = '#000000';
  nuit.fillRect(0, 0, cases * pas, cases * pas);
  const lampes = ['#ffca80', '#ffdca8', '#ffb768', '#ffe9c9', '#bcd6ff'];
  for (let e = 0; e < cases; e += 1) {
    const y = e * pas;
    // Un étage de bureaux s'allume souvent en entier.
    const actif = r() < 0.2;
    if (bureaux) {
      jour.fillStyle = '#b9c0c9';
      jour.fillRect(0, y + 24, cases * pas, 8);
    }
    for (let i = 0; i < cases; i += 1) {
      const [px, py, l, h] = bureaux ? [i * pas + 1, y + 4, pas - 2, 20] : [i * pas + 9, y + 6, 14, 19];
      const v = 0.56 + r() * 0.26;
      jour.fillStyle = `rgb(${Math.round(150 * v)}, ${Math.round(185 * v)}, ${Math.round(225 * v)})`;
      jour.fillRect(px, py, l, h);
      if (!bureaux) {
        jour.fillStyle = '#dfe3e8';
        jour.fillRect(px - 1, py + h, l + 2, 2);
      }
      if (r() < (bureaux ? (actif ? 0.7 : 0.07) : 0.26)) {
        nuit.globalAlpha = 0.45 + r() * 0.55;
        nuit.fillStyle = bureaux ? lampes[3 + Math.floor(r() * 2)] : lampes[Math.floor(r() * 5)];
        nuit.fillRect(px, py, l, h);
        nuit.globalAlpha = 1;
      }
    }
  }
  return toiles.map((c) => {
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(1 / 48, 1 / 48);
    t.anisotropy = 4;
    return t;
  });
}

/** Les textures sont posées à l'échelle du monde : « metres » = taille réelle d'une tuile. */
export function creerMatieres(base = 'assets/textures/') {
  const gestionnaire = new LoadingManager();
  const chargeur = new TextureLoader(gestionnaire);
  const texture = (nom, metres, couleur = false) => {
    const t = chargeur.load(`${base}${nom}.webp`);
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(1 / metres, 1 / metres);
    t.anisotropy = 8;
    if (couleur) t.colorSpace = SRGBColorSpace;
    return t;
  };
  const standard = (options) => new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, ...options });
  const relief = (nom, metres, force) => ({ normalMap: texture(nom, metres), normalScale: { x: force, y: force } });
  const avecRelief = (options, nom, metres, force) => {
    const m = standard(options);
    m.normalMap = texture(nom, metres);
    m.normalScale.set(force, force);
    return m;
  };

  const matieres = {
    parquet: avecRelief({ map: texture('parquet', 1.6, true), roughnessMap: texture('parquet-r', 1.6), roughness: 0.95 }, 'parquet-n', 1.6, 0.7),
    briques: avecRelief({ map: texture('briques', 1, true), roughness: 0.92 }, 'briques-n', 1, 0.9),
    beton: avecRelief({ map: texture('beton', 3.2, true), roughness: 0.88 }, 'beton-n', 3.2, 0.5),
    betonPoli: avecRelief({ map: texture('beton', 5, true), roughness: 0.38 }, 'beton-n', 5, 0.18),
    bitume: avecRelief({ map: texture('bitume', 4, true), roughness: 0.93 }, 'bitume-n', 4, 0.8),
    trottoir: avecRelief({ map: texture('trottoir', 2.4, true), roughness: 0.9 }, 'trottoir-n', 2.4, 0.7),
    enduit: avecRelief({ roughness: 0.94 }, 'enduit-n', 1.7, 0.32),
    bois: avecRelief({ map: texture('bois', 0.9, true), roughness: 0.58 }, 'bois-n', 0.9, 0.35),
    tissu: avecRelief({ roughness: 1 }, 'tissu-n', 0.35, 0.8),
    bardage: avecRelief({ map: texture('bardage', 1, true), roughness: 0.5, metalness: 0.35 }, 'bardage-n', 1, 0.9),
    carton: standard({ map: texture('carton', 0.6, true), roughness: 0.95 }),
    peint: standard({ roughness: 0.55 }),
    mat: standard({ roughness: 0.92 }),
    plastique: standard({ roughness: 0.38 }),
    laque: standard({ roughness: 0.2, metalness: 0.1 }),
    metal: standard({ roughness: 0.34, metalness: 1 }),
    metalSombre: standard({ roughness: 0.5, metalness: 0.75 }),
    feuille: standard({ roughness: 0.62, side: DoubleSide }),
    feuillage: standard({ map: textureFeuillage(), roughness: 0.85, side: DoubleSide, alphaTest: 0.42 }),
    aiguilles: standard({ map: textureAiguilles(), roughness: 0.8, side: DoubleSide, alphaTest: 0.4 }),
    vitre: standard({
      color: new Color('#bfd6e6'), transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0, depthWrite: false, side: DoubleSide,
    }),
    lumineux: new MeshBasicMaterial({ vertexColors: true, color: new Color(1, 1, 1) }),
    enseigne: new MeshBasicMaterial({ vertexColors: true }),
    fenetres: standard({ roughness: 0.12, metalness: 0.2, color: new Color(1, 1, 1) }),
    interieurs: standard({ roughness: 0.1, metalness: 0.2, map: textureInterieurs() }),
    voilage: standard({ roughness: 1, side: DoubleSide }),
    // Lignes de lumière décoratives, et leur lueur sur le mur la nuit
    ligne: new MeshBasicMaterial({ vertexColors: true }),
    aura: new MeshBasicMaterial({
      map: textureAura(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
  };
  for (const [nom, bureaux] of [['tourLogements', false], ['tourBureaux', true]]) {
    const [map, emissiveMap] = texturesFacade(bureaux);
    matieres[nom] = standard({ map, emissiveMap, emissive: new Color(1, 1, 1), roughness: 0.62 });
    matieres[nom].onBeforeCompile = (programme) => {
      programme.uniforms.uNuit = AMBIANCE.uNuit;
      programme.fragmentShader = programme.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNuit;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNuit * 1.15;');
    };
  }

  // Verres et lumières ne projettent pas d'ombre.
  for (const nom of ['vitre', 'lumineux', 'enseigne', 'ligne', 'aura']) matieres[nom].userData.sansOmbre = true;
  matieres.vitre.envMapIntensity = 1.6;

  // Vitres avec un intérieur : la couleur de sommet dit si la lumière est allumée le soir.
  matieres.interieurs.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <map_fragment>', 'vec3 piece = texture2D( map, vMapUv ).rgb;')
      .replace('#include <color_fragment>', 'vec3 lueurPiece = vColor.rgb;\ndiffuseColor.rgb = piece * 0.16 + vec3( 0.012, 0.018, 0.026 );')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += piece * lueurPiece * mix( 0.05, 1.7, uNuit );');
  };
  // Fenêtres de la ville : sombres le jour, allumées la nuit selon leur couleur de sommet.
  matieres.fenetres.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <color_fragment>', 'vec3 lueurFenetre = vColor.rgb;\ndiffuseColor.rgb = vec3( 0.035, 0.05, 0.075 );')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lueurFenetre * uNuit * 1.5;');
  };
  // Enseignes : visibles le jour, éclatantes la nuit.
  for (const [nom, force] of [['enseigne', '0.55 + 1.9 * uNuit'], ['ligne', '0.55 + 1.9 * uNuit'], ['aura', 'uNuit']]) {
    matieres[nom].onBeforeCompile = (programme) => {
      programme.uniforms.uNuit = AMBIANCE.uNuit;
      programme.fragmentShader = programme.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNuit;')
        .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= ${force};`);
    };
    // Trois variantes du même programme : la clé évite de les confondre.
    matieres[nom].customProgramCacheKey = () => force;
  }

  return { matieres, gestionnaire, relief };
}
