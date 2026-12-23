import {
  Color, DoubleSide, LoadingManager, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader,
} from '../lib/three.js';

/** Valeurs partagées par toutes les matières animées par l'heure ou l'électricité. */
export const AMBIANCE = {
  // 0 le jour, 1 la nuit : fenêtres de la ville, lampadaires, enseignes.
  uNuit: { value: 0 },
  uTemps: { value: 0 },
};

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
    vitre: standard({
      color: new Color('#bfd6e6'), transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0, depthWrite: false, side: DoubleSide,
    }),
    lumineux: new MeshBasicMaterial({ vertexColors: true, color: new Color(1, 1, 1) }),
    enseigne: new MeshBasicMaterial({ vertexColors: true }),
    fenetres: standard({ roughness: 0.12, metalness: 0.2, color: new Color(1, 1, 1) }),
  };

  // Verres et lumières ne projettent pas d'ombre.
  for (const nom of ['vitre', 'lumineux', 'enseigne']) matieres[nom].userData.sansOmbre = true;
  matieres.vitre.envMapIntensity = 1.6;

  // Fenêtres de la ville : sombres le jour, allumées la nuit selon leur couleur de sommet.
  matieres.fenetres.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <color_fragment>', 'vec3 lueurFenetre = vColor.rgb;\ndiffuseColor.rgb = vec3( 0.035, 0.05, 0.075 );')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lueurFenetre * uNuit * 1.5;');
  };
  // Enseignes : visibles le jour, éclatantes la nuit.
  matieres.enseigne.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.55 + 1.9 * uNuit;');
  };

  return { matieres, gestionnaire, relief };
}
