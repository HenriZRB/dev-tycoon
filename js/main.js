import { CubeCamera, HalfFloatType, BoxGeometry, MathUtils, MeshBasicMaterial, PointLight, Quaternion, Vector3, WebGLCubeRenderTarget } from './lib/three.js';
import { CONFIG } from './config.js';
import { Partie } from './logique/partie.js';
import { pieceManquante } from './logique/machines.js';
import { charger, chargerReglages, enregistrer, enregistrerReglages } from './sauvegarde.js';
import { Moteur } from './monde/moteur.js';
import { AMBIANCE, creerMatieres } from './monde/matieres.js';
import { Constructeur } from './monde/constructeur.js';
import { construireAppartement } from './monde/appartement.js';
import { construireVille } from './monde/ville.js';
import { Ciel } from './monde/ciel.js';
import { preparerObjets } from './monde/objets.js';
import * as mobilier from './monde/mobilier.js';
import { Machines3D } from './monde/machines3d.js';
import { Portables3D } from './monde/portables3d.js';
import { APPART, DEPART, EMPLACEMENTS, LIVRAISONS, OBJETS, PORTE } from './monde/plan.js';
import { Collisions, Joueur } from './jeu/joueur.js';
import { Controles } from './jeu/controles.js';
import { guide, Interactions } from './jeu/interactions.js';
import { creerHud } from './ui/hud.js';
import { creerPortable } from './ui/portable.js';
import { $, euros, heureTexte } from './ui/dom.js';
import { client } from './textes.js';
import { Sons } from './son.js';
import { Particules } from './monde/particules.js';

const reglages = chargerReglages();
const partie = new Partie({ etat: charger() ?? undefined });
const sons = new Sons(reglages.muet);

/* Monde */

const moteur = new Moteur($('jeu'));
const { scene, camera } = moteur;
const { matieres, gestionnaire } = creerMatieres();
preparerObjets(matieres);
const constructeur = new Constructeur(matieres);
construireAppartement(constructeur);
construireVille(constructeur);
for (const maillages of Object.values(constructeur.terminer())) for (const m of maillages) scene.add(m);
const ciel = new Ciel(scene);
for (const lumiere of [ciel.soleil, ciel.ambiant]) lumiere.layers.enable(1);

const collisions = new Collisions();
collisions.ajouter(constructeur.collisions);

const suspension = new PointLight('#ffcf96', 7, 9, 1.7);
suspension.position.set(0.15, APPART.y + 1.95, -10.25);
suspension.layers.enable(1);
const lampadaire = new PointLight('#ffb877', 3, 5, 1.8);
lampadaire.position.set(APPART.x1 - 0.35, APPART.y + 1.55, -7.8);
lampadaire.layers.enable(1);
scene.add(suspension, lampadaire);

const laptop = mobilier.laptop();
laptop.position.set(OBJETS.laptop.x, OBJETS.laptop.y, OBJETS.laptop.z);
laptop.rotation.y = 0.12;
const tableau = mobilier.tableauElectrique();
const box = mobilier.boxEtMultiprise();
const battant = mobilier.porte();
scene.add(laptop, tableau, box, battant, mobilier.bacRecyclage(), mobilier.cables());
collisions.ajouter([{ x0: OBJETS.bac.x - 0.24, x1: OBJETS.bac.x + 0.24, y0: OBJETS.bac.y, y1: OBJETS.bac.y + 0.6, z0: OBJETS.bac.z - 0.22, z1: OBJETS.bac.z + 0.22 }]);

const porte = {
  ouverte: false,
  angle: 0,
  boite: collisions.mobile({ x0: PORTE.x - 0.02, x1: PORTE.x + 0.14, y0: APPART.y, y1: APPART.y + 2.1, z0: PORTE.de, z1: PORTE.a, active: true }),
};

const machines = new Machines3D(scene, partie, matieres, {
  ...box.userData, cube: new BoxGeometry(1, 1, 1), ombre: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
});
const portables = new Portables3D(scene, camera, partie);
const particules = new Particules(scene);

/* Joueur */

const joueur = new Joueur(collisions, partie.etat.joueur ?? DEPART);
const dedans = () => joueur.position.x < PORTE.x + 0.05 && joueur.position.x > APPART.x0 && joueur.position.z > APPART.z0 && joueur.position.z < APPART.z1 && joueur.position.y > APPART.y - 0.5;
let lieu = 'appart';
let mode = 'accueil';
let choix = null;

const agir = () => {
  if (mode === 'jeu' && choix?.agir) choix.agir();
};

const poser = () => {
  if (mode !== 'jeu') return;
  if (partie.main) {
    const { main } = partie;
    if (main.cable) partie.viderMain();
    else if (main.colis || main.pc) {
      const p = devant(0.9);
      partie.viderMain();
      partie.poserColis(main.colis ?? [{ pc: main.pc }], p);
    } else {
      const p = devant(0.8);
      partie.viderMain();
      partie.poserPiece(main, p);
    }
    sons.jouer('poser');
  } else if (choix?.eteindre) {
    choix.eteindre();
  }
};

const controles = new Controles($('jeu'), { surAction: agir, surPoser: poser });
controles.sensibilite = reglages.sensibilite;

const hud = creerHud({
  surSaut: () => { controles.saut = true; },
  surAction: agir,
  surPoser: poser,
  surMenu: () => ouvrirMenu(true),
});

/** Point libre au sol devant le joueur. */
function devant(distance) {
  const d = joueur.regard(new Vector3()).setY(0).normalize();
  for (let r = distance; r > 0.25; r -= 0.12) {
    const x = joueur.position.x + d.x * r;
    const z = joueur.position.z + d.z * r;
    const haut = joueur.position.y + 1.1;
    if (collisions.coupe(new Vector3(joueur.position.x, haut, joueur.position.z), new Vector3(x + d.x * 0.25, haut, z + d.z * 0.25), 0)) continue;
    const y = collisions.sol(x, z, joueur.position.y + 1.05, 0.12);
    if (y !== null && y > joueur.position.y - 1) return { x, y, z, cap: joueur.cap + Math.PI };
  }
  return { x: joueur.position.x, y: joueur.position.y, z: joueur.position.z, cap: joueur.cap + Math.PI };
}

/* Actions */

const actions = {
  laptop: () => entrerLaptop(),
  porte: () => {
    porte.ouverte = !porte.ouverte;
    sons.jouer('porte');
  },
  prendreColis: (id) => { if (partie.prendreColis(id)) sons.jouer('prendre'); },
  prendrePiece: (id) => { if (partie.prendrePiece(id)) sons.jouer('prendre'); },
  prendreCable: (cable) => { if (partie.prendreCable(cable)) sons.jouer('prendre'); },
  debloquer: (l, r) => { if (partie.debloquer(l, r)) sons.jouer('victoire'); },
  electricite: (l) => { if (partie.ameliorerElectricite(l)) sons.jouer('victoire'); },
  allumer: (l, r) => partie.allumer(l, r),
  eteindre: (l, r) => partie.eteindre(l, r),
  recycler: () => partie.recycler(),
  monter: (l, r) => {
    const depart = portables.depart();
    const arret = partie.sur('monte', ({ lieu: lm, rang, poses }) => {
      machines.installer(lm, rang, poses, depart, (point) => {
        sons.jouer('fit');
        particules.etincelles(point);
      });
    });
    const cable = Boolean(partie.main?.cable);
    const fait = partie.monter(l, r);
    arret();
    if (!fait) return;
    if (cable) sons.jouer('cable');
    else enchainer(l, r);
  },
  ouvrirColis: () => {
    const { main } = partie;
    if (!main?.colis) return;
    const p = devant(1.05);
    partie.viderMain();
    sons.jouer('carton');
    particules.cartons(new Vector3(p.x, p.y + 0.3, p.z));
    etaler(main.colis, p);
  },
};

/** Dispose les pièces d'un colis en éventail devant le joueur. */
function etaler(articles, p) {
  const avant = joueur.regard(new Vector3()).setY(0).normalize();
  const droite = new Vector3(-avant.z, 0, avant.x);
  const parRang = Math.min(4, Math.ceil(articles.length / Math.ceil(articles.length / 4)));
  articles.forEach((article, i) => {
    if (article.pc) {
      partie.poserColis([article], p);
      return;
    }
    const col = (i % parRang) - (Math.min(parRang, articles.length - Math.floor(i / parRang) * parRang) - 1) / 2;
    const rang = Math.floor(i / parRang);
    const point = new Vector3(p.x, 0, p.z).addScaledVector(droite, col * 0.44).addScaledVector(avant, rang * 0.42 - 0.1);
    if (lieu === 'appart' && p.y > 2) {
      point.x = MathUtils.clamp(point.x, APPART.x0 + 0.35, APPART.x1 - 0.35);
      point.z = MathUtils.clamp(point.z, APPART.z0 + 1.05, APPART.z1 - 0.4);
    }
    const y = collisions.sol(point.x, point.z, p.y + 1.1, 0.1) ?? p.y;
    partie.poserPiece(article, { x: point.x, y: Math.max(y, p.y), z: point.z, cap: joueur.cap + Math.PI });
  });
}

/** Après un FIT, la pièce suivante du même PC vient d'elle-même en main si elle est tout près. */
function enchainer(l, r) {
  if (partie.main) return;
  const { machine } = partie.emplacement(l, r);
  const manque = machine && pieceManquante(machine);
  if (!manque) return;
  const place = EMPLACEMENTS[l][r];
  const proche = partie.etat.pieces.filter((p) => p.type === manque && Math.hypot(p.x - place.x, p.z - place.z) < 4.5)[0];
  if (!proche) return;
  setTimeout(() => {
    if (!partie.main && mode === 'jeu' && partie.prendrePiece(proche.id)) sons.jouer('prendre');
  }, 260);
}

const interactions = new Interactions({ partie, joueur, collisions, portables, porte, actions });

/* Laptop */

const portable = creerPortable(partie, { lieu: () => lieu, surFermer: () => quitterLaptop() });
const zoom = { actif: false, t: 0, de: new Vector3(), deQ: new Quaternion(), versP: new Vector3(), versQ: new Quaternion() };

function entrerLaptop() {
  if (mode !== 'jeu') return;
  mode = 'laptop';
  controles.activer(false);
  sons.jouer('clavier');
  laptop.updateMatrixWorld(true);
  const ecran = laptop.userData.ecran;
  const centre = ecran.getWorldPosition(new Vector3());
  const q = ecran.getWorldQuaternion(new Quaternion());
  const normale = new Vector3(0, 0, 1).applyQuaternion(q);
  zoom.de.copy(camera.position);
  zoom.deQ.copy(camera.quaternion);
  zoom.versP.copy(centre).addScaledVector(normale, 0.3);
  zoom.versQ.copy(q);
  zoom.actif = true;
  zoom.t = 0;
  document.body.dataset.ecran = 'laptop';
  setTimeout(() => { if (mode === 'laptop') portable.ouvrir(); }, 330);
}

function quitterLaptop() {
  if (mode !== 'laptop') return;
  portable.fermer();
  mode = 'jeu';
  zoom.actif = false;
  document.body.dataset.ecran = 'jeu';
  controles.activer(true);
}

/* Signaux de la partie */

partie.sur('refus', ({ raison }) => {
  hud.message(raison, 'refus');
  sons.jouer('refus');
});
partie.sur('commande', () => {
  hud.message('Commande passée, le livreur est en route.');
  sons.jouer('argent');
});
partie.sur('livraison', ({ lieu: l, articles }) => {
  const p = LIVRAISONS[l];
  const n = partie.etat.colis.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 1.4).length;
  partie.poserColis(articles, { x: p.x + (n % 2) * 0.72, y: p.y + Math.floor(n / 2) * 0.5, z: p.z + (n % 2) * 0.1, cap: -0.15 + n * 0.2 });
  sons.jouer('sonnette');
  hud.message('Ding dong ! Ton colis est à la porte.', 'bonne');
});
partie.sur('allumage', ({ lieu: l, rang }) => {
  sons.jouer('allumer');
  hud.message('Ton IA tourne et gagne de l’argent.', 'bonne');
  particules.etincelles(machines.repere(l, rang, 'boitier', 0).position.add(new Vector3(0, 0.35, 0.2)), 26);
});
partie.sur('extinction', () => sons.jouer('eteindre'));
partie.sur('disjoncte', () => {
  sons.jouer('disjoncte');
  coupure = 1.6;
});
partie.sur('electricite', ({ watts }) => hud.message(`Installation électrique : ${watts.toLocaleString('fr-FR')} W.`, 'bonne'));
partie.sur('emplacement', () => hud.message('Nouvel emplacement débloqué !', 'bonne'));
partie.sur('recyclage', ({ valeur }) => {
  sons.jouer(valeur ? 'argent' : 'poser');
  if (valeur) hud.message(`+${euros(valeur)}`, 'bonne');
});
partie.sur('mail', ({ offre }) => {
  sons.jouer('mail');
  hud.message(`Mail de ${client(offre.client)[0]} : +${euros(offre.paie)}`);
});
partie.sur('contrat-accepte', () => sons.jouer('argent'));
partie.sur('contrat-fini', ({ contrat }) => {
  sons.jouer('victoire');
  hud.message(`Contrat terminé pour ${client(contrat.client)[0]} : +${euros(contrat.paie)}`, 'bonne');
});
partie.sur('ia-amelioree', ({ version }) => {
  sons.jouer('victoire');
  hud.message(`Ton IA passe en ${version.nom} : gains ×${String(version.bonus).replace('.', ',')} !`, 'bonne');
});
partie.sur('nouvelle-partie', () => {
  joueur.placer(DEPART);
  joueur.cap = DEPART.cap;
  joueur.tangage = DEPART.tangage;
  porte.ouverte = false;
});

/* Menu et accueil */

function ouvrirMenu(oui) {
  if (oui && mode !== 'jeu') return;
  mode = oui ? 'menu' : 'jeu';
  $('menu').hidden = !oui;
  document.body.dataset.ecran = mode;
  controles.activer(!oui);
}
$('menu-reprendre').addEventListener('click', () => ouvrirMenu(false));
const libelleSon = () => { $('menu-son').textContent = reglages.muet ? 'Son coupé' : 'Son activé'; };
libelleSon();
$('menu-son').addEventListener('click', () => {
  reglages.muet = !reglages.muet;
  sons.regler(reglages.muet);
  enregistrerReglages(reglages);
  libelleSon();
});
$('menu-vitesse').value = String(reglages.sensibilite);
$('menu-vitesse').addEventListener('input', (e) => {
  reglages.sensibilite = Number(e.target.value);
  controles.sensibilite = reglages.sensibilite;
  enregistrerReglages(reglages);
});
let confirme = false;
$('menu-nouvelle').addEventListener('click', (e) => {
  if (!confirme) {
    confirme = true;
    e.target.textContent = 'Sûr ? Tout sera effacé';
    setTimeout(() => { confirme = false; e.target.textContent = 'Nouvelle partie'; }, 3000);
    return;
  }
  confirme = false;
  e.target.textContent = 'Nouvelle partie';
  partie.recommencer();
  sauver();
  ouvrirMenu(false);
});
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'laptop') quitterLaptop();
    else if (mode === 'menu') ouvrirMenu(false);
  }
  if (e.code === 'KeyM' && mode === 'jeu') ouvrirMenu(true);
});

/* Sauvegarde */

function sauver() {
  partie.etat.joueur = { x: joueur.position.x, y: joueur.position.y, z: joueur.position.z, cap: joueur.cap, tangage: joueur.tangage };
  enregistrer(partie.etat);
}
setInterval(() => { if (mode !== 'accueil') sauver(); }, CONFIG.sauvegarde.intervalle * 1000);
for (const signal of ['commande', 'monte', 'machine', 'emplacement', 'electricite', 'contrat-fini', 'ia-amelioree', 'recyclage', 'colis']) {
  partie.sur(signal, () => { if (mode !== 'accueil') sauver(); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && mode !== 'accueil') sauver(); });
addEventListener('pagehide', () => { if (mode !== 'accueil') sauver(); });

/* Reflets : une photo à 360° du lieu, refaite quand la lumière a changé */

const cible = new WebGLCubeRenderTarget(128, { type: HalfFloatType });
const photographe = new CubeCamera(0.1, 200, cible);
scene.add(photographe);
let heureReflets = -10;
let dedansReflets = null;
let photo = null;
let face = -1;
function reflets(force = false) {
  const interieur = dedans();
  if (face < 0) {
    if (!force && Math.abs(partie.etat.heure - heureReflets) < 1.5 && interieur === dedansReflets) return;
    heureReflets = partie.etat.heure;
    dedansReflets = interieur;
    photographe.position.copy(interieur ? new Vector3(0, APPART.y + 1.5, -10.3) : new Vector3(joueur.position.x, joueur.position.y + 2.2, Math.max(-5, joueur.position.z)));
    photographe.updateMatrixWorld(true);
    if (photographe.coordinateSystem !== moteur.rendu.coordinateSystem) {
      photographe.coordinateSystem = moteur.rendu.coordinateSystem;
      photographe.updateCoordinateSystem();
      photographe.updateMatrixWorld(true);
    }
    face = 0;
  }
  // Une face par image : l'effort est étalé et ne se voit pas.
  do {
    const { rendu } = moteur;
    const ancien = scene.environment;
    const main = portables.main.visible;
    scene.environment = null;
    portables.main.visible = false;
    rendu.setRenderTarget(cible, face);
    rendu.clear();
    rendu.render(scene, photographe.children[face]);
    rendu.setRenderTarget(null);
    scene.environment = ancien;
    portables.main.visible = main;
    face += 1;
    if (face === 6) {
      face = -1;
      const nouvelle = moteur.pmrem.fromCubemap(cible.texture);
      scene.environment = nouvelle.texture;
      photo?.dispose();
      photo = nouvelle;
    }
  } while (force && face >= 0);
}

/* Boucle */

let dernier = performance.now();
let coupure = 0;
let ecranPeint = '';
let compteurPeint = '';
let interieurLisse = 1;
const surcharge = $('charge');

function image(maintenant) {
  requestAnimationFrame(image);
  const brut = Math.max(0, maintenant - dernier) / 1000;
  dernier = maintenant;
  const dt = Math.min(brut, 0.05);
  if (mode !== 'accueil') partie.avancer(Math.min(brut, CONFIG.temps.rattrapageMax));
  AMBIANCE.uTemps.value += dt;

  // Joueur
  const commandes = controles.lire();
  if (mode === 'jeu') {
    joueur.tourner(commandes.dCap, commandes.dTangage);
    const avant = Math.floor(joueur.pas * 2);
    joueur.avancer(dt, commandes);
    if (Math.floor(joueur.pas * 2) !== avant && joueur.auSol) sons.jouer('pas');
    if (joueur.aSaute) sons.jouer('saut');
    joueur.aSaute = false;
    if (joueur.atterrit) sons.jouer('atterrir');
  } else {
    joueur.avancer(dt, {});
  }

  // Porte
  const visee = porte.ouverte ? -1.75 : 0;
  porte.angle += (visee - porte.angle) * Math.min(1, dt * 7);
  battant.rotation.y = porte.angle;
  porte.boite.active = !porte.ouverte;

  // Caméra
  if (mode === 'accueil') {
    const t = maintenant / 1000;
    camera.position.set(1.7 + Math.sin(t * 0.11) * 0.35, APPART.y + 1.62, -11 + Math.cos(t * 0.09) * 0.25);
    camera.rotation.set(-0.05 + Math.sin(t * 0.13) * 0.012, Math.PI - 0.58 + Math.sin(t * 0.1) * 0.07, 0);
  } else if (zoom.actif) {
    zoom.t = Math.min(1, zoom.t + dt * 2.8);
    const k = zoom.t * zoom.t * (3 - 2 * zoom.t);
    camera.position.lerpVectors(zoom.de, zoom.versP, k);
    camera.quaternion.slerpQuaternions(zoom.deQ, zoom.versQ, k);
  } else {
    camera.position.copy(joueur.yeux);
    camera.rotation.set(joueur.tangage, Math.PI + joueur.cap, 0);
  }
  camera.updateMatrixWorld();

  // Lumière
  const interieur = mode === 'accueil' || dedans() ? 1 : 0;
  interieurLisse += (interieur - interieurLisse) * Math.min(1, dt * 4);
  ciel.regler(partie.etat.heure, camera.position, interieurLisse);
  ciel.dome.position.copy(camera.position);
  coupure = Math.max(0, coupure - dt);
  const lampe = coupure > 0 ? (Math.sin(coupure * 47) > 0.2 ? 0 : 0.6) : 1;
  suspension.intensity = 7.5 * lampe;
  lampadaire.intensity = 3.2 * lampe;
  scene.environmentIntensity = MathUtils.lerp(0.75, 0.62, interieurLisse);
  reflets();

  // Objets, cible et invite
  machines.avancer(dt, camera);
  portables.avancer(dt, joueur);
  particules.avancer(dt);
  if (mode === 'jeu') {
    choix = interactions.choisir(lieu);
    machines.montrerFantome(choix?.fantome ?? null);
    hud.invite(choix, partie.main !== null || Boolean(choix?.eteindre));
    const but = guide(partie, lieu, { porteOuverte: porte.ouverte, dedans: dedans() });
    hud.objectif(but.phrase);
    hud.repere(but.cible ? new Vector3(but.cible.x, but.cible.y, but.cible.z) : null, camera, joueur.position);
  } else {
    machines.montrerFantome(null);
    hud.invite(null, false);
    hud.repere(null, camera, joueur.position);
  }
  hud.chiffres(partie, lieu, dt);
  portable.rendre();

  // Écrans dans le décor
  const etiquette = `${heureTexte(partie.etat.heure)}|${euros(partie.etat.argent)}|${partie.etat.contrats.offres.length}`;
  if (etiquette !== ecranPeint) {
    ecranPeint = etiquette;
    mobilier.peindreEcran(laptop.userData, { heure: heureTexte(partie.etat.heure), argent: euros(partie.etat.argent), mails: partie.etat.contrats.offres.length });
  }
  const charge = `${partie.charge('appart')}/${partie.capacite('appart')}`;
  if (charge !== compteurPeint) {
    compteurPeint = charge;
    mobilier.peindreCompteur(tableau.userData, partie.charge('appart'), partie.capacite('appart'));
  }

  // Ronron des machines selon la distance
  const allumees = partie.machines(lieu).filter((m) => m.marche).length;
  const d = Math.hypot(joueur.position.x - 1, joueur.position.z + 13);
  sons.ambiance(allumees ? Math.min(1, 0.35 + allumees * 0.2) * (dedans() ? 1 : 0.15) / (1 + d * 0.35) : 0, allumees);

  moteur.mainVisible = portables.tient && mode === 'jeu';
  moteur.dessiner();
  if (mode !== 'accueil') moteur.surveiller(brut);
}

/* Démarrage */

gestionnaire.onProgress = (_, fait, total) => { surcharge.style.width = `${Math.round((fait / total) * 100)}%`; };
gestionnaire.onLoad = () => {
  document.body.classList.add('pret');
  $('jouer').disabled = false;
  $('jouer').textContent = partie.etat.temps > 1 ? 'Continuer' : 'Jouer';
};
$('jouer').addEventListener('click', () => {
  mode = 'jeu';
  document.body.dataset.ecran = 'jeu';
  $('accueil').hidden = true;
  reflets(true);
  controles.activer(true);
  if (!controles.tactile) $('jeu').requestPointerLock?.()?.catch?.(() => {});
});
requestAnimationFrame(image);
