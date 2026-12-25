import { Group } from '../lib/three.js';

/**
 * Prépare la carte graphique pendant le chargement : programmes, images et formes lui sont envoyés
 * petit à petit. La barre avance, la page répond, et plus rien n'accroche ensuite, même en découvrant un lieu.
 */
const TRANCHE = 12;
const CALQUE = 5;

const souffler = () => new Promise((suite) => { setTimeout(suite, 0); });

/** Fait passer une liste par petits paquets, sans jamais bloquer la page longtemps. */
async function parPaquets(liste, faire, avancer) {
  let debut = performance.now();
  for (const [i, element] of liste.entries()) {
    faire(element);
    if (performance.now() - debut < TRANCHE) continue;
    avancer((i + 1) / liste.length);
    await souffler();
    debut = performance.now();
  }
  avancer(1);
}

/** Toutes les images utilisées par une matière. */
function images(matiere) {
  const valeurs = [...Object.values(matiere), ...Object.values(matiere.uniforms ?? {}).map((u) => u?.value)];
  return valeurs.filter((v) => v?.isTexture && !v.isRenderTargetTexture && v.image);
}

/**
 * echantillons : objets qui n'existent pas encore dans la scène mais serviront plus tard.
 * avancer : reçoit la part faite, de 0 à 1. racines : ne préparer que ces parties de la scène.
 */
export async function echauffer({ moteur, scene, reflets, echantillons = [], avancer = () => {}, racines = [scene] }) {
  const { rendu, camera } = moteur;
  const [oeil] = reflets.photographe.children;
  const banc = new Group();
  if (echantillons.length) banc.add(...echantillons);
  scene.add(banc);

  // Le temps de la préparation, tout est visible, et chaque objet se dessine seul sur un calque à part.
  const caches = [];
  const objets = [];
  scene.traverse((o) => { if (o.isLight) o.layers.enable(CALQUE); });
  for (const racine of racines) racine.traverse((o) => {
    if (!o.visible) {
      caches.push(o);
      o.visible = true;
    }
    if (o.material && o.geometry) objets.push(o);
  });
  const uniques = (cle) => [...new Map(objets.map((o) => [cle(o), o])).values()];
  const genre = (o) => `${o.material.uuid}/${o.isInstancedMesh ? 1 : 0}${o.instanceColor ? 1 : 0}`;

  // Les programmes dépendent de la taille des reflets : on en met de provisoires, tout noirs.
  const ancien = scene.environment;
  const provisoire = moteur.pmrem.fromCubemap(reflets.cible.texture);
  const pourEcran = (action) => {
    scene.environment = provisoire.texture;
    rendu.setRenderTarget(null);
    action(camera);
  };
  const pourReflets = (action) => {
    scene.environment = null;
    rendu.setRenderTarget(reflets.cible, 0);
    action(oeil);
  };

  try {
    await parPaquets(uniques(genre), (o) => {
      for (const passe of [pourEcran, pourReflets]) passe((vue) => rendu.compile(o, vue, scene));
    }, (t) => avancer(t * 0.2));
    rendu.setRenderTarget(null);

    // Les programmes se fabriquent en parallèle quand l'appareil sait le faire : on attend sans bloquer.
    const { programs } = rendu.info;
    const limite = Date.now() + 20000;
    for (let prets = 0; prets < programs.length && Date.now() < limite;) {
      prets = programs.filter((p) => p.isReady()).length;
      avancer(0.2 + (prets / programs.length) * 0.4);
      if (prets < programs.length) await new Promise((suite) => { setTimeout(suite, 30); });
    }
    await parPaquets([...programs], (p) => p.getUniforms(), (t) => avancer(0.6 + t * 0.1));
    await parPaquets([...new Set(uniques((o) => o.material.uuid).flatMap((o) => images(o.material)))], (t) => rendu.initTexture(t), (t) => avancer(0.7 + t * 0.1));

    // Un triangle de chaque objet : ses formes partent en mémoire, sans rien montrer.
    rendu.setScissorTest(true);
    rendu.setScissor(0, 0, 1, 1);
    const refletes = new Set();
    await parPaquets(uniques((o) => `${genre(o)}/${o.geometry.uuid}`), (o) => {
      const passes = refletes.has(genre(o)) ? [pourEcran] : [pourEcran, pourReflets];
      refletes.add(genre(o));
      const { drawRange } = o.geometry;
      const avant = [drawRange.count, o.frustumCulled, o.count];
      drawRange.count = 3;
      o.frustumCulled = false;
      if (o.isInstancedMesh) o.count = 1;
      o.layers.enable(CALQUE);
      for (const passe of passes) {
        passe((vue) => {
          const { mask } = vue.layers;
          vue.layers.set(CALQUE);
          rendu.render(scene, vue);
          vue.layers.mask = mask;
        });
      }
      o.layers.disable(CALQUE);
      [drawRange.count, o.frustumCulled] = avant;
      if (o.isInstancedMesh) [, , o.count] = avant;
    }, (t) => avancer(0.8 + t * 0.2));
  } finally {
    rendu.setScissorTest(false);
    rendu.setRenderTarget(null);
    scene.environment = ancien;
    provisoire.dispose();
    for (const o of caches) o.visible = false;
    banc.removeFromParent();
  }
}
