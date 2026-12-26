import { BoxGeometry, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from './lib/three.js';
import { fondDe } from './bureau.js';
import { CONFIG } from './config.js';
import { Partie } from './logique/partie.js';
import { manquantes, nomPiece } from './logique/machines.js';
import { charger, chargerReglages, depassee, depuisAdresse, enregistrer, enregistrerReglages, versAdresse } from './sauvegarde.js';
import { alleger } from './monde/allegement.js';
import { Moteur } from './monde/moteur.js';
import { AMBIANCE, creerMatieres } from './monde/matieres.js';
import { Constructeur } from './monde/constructeur.js';
import { echauffer } from './monde/echauffement.js';
import { construireAppartement } from './monde/appartement.js';
import { construireVille } from './monde/ville.js';
import { Ciel } from './monde/ciel.js';
import { preparerObjets } from './monde/objets.js';
import { preparerVille } from './monde/ville/matieres.js';
import { auDessus, Commerces3D } from './monde/ville/commerces3d.js';
import { ETALS, etalDe } from './monde/ville/marche/plan.js';
import { Trouvailles } from './monde/ville/marche/trouvailles.js';
import { Etalage } from './monde/ville/etalage.js';
import { Bocaux } from './monde/pouvoirs/bocaux.js';
import { Fontaine3D } from './monde/ville/fontaine3d.js';
import { Horloge } from './monde/ville/horloge.js';
import { Metro } from './monde/ville/metro.js';
import { Noel3D } from './monde/ville/noel.js';
import { Etourdi } from './jeu/etourdi.js';
import { Bagarre3D } from './monde/bagarre/bagarre3d.js';
import { Largage } from './monde/ville/largage.js';
import { Pigeons } from './monde/ville/pigeons.js';
import { Pluie } from './monde/ville/pluie.js';
import { Rue } from './monde/ville/rue.js';
import { Gens3D } from './monde/gens/gens3d.js';
import { peser } from './monde/pantin.js';
import { Robots3D } from './monde/robots/robots3d.js';
import { FORMES } from './monde/maison/boissons.js';
import { Chats3D } from './monde/chat/chat3d.js';
import { Deco3D, preparerDeco } from './monde/maison/deco3d.js';
import { Etoiles3D } from './monde/maison/etoiles3d.js';
import { Frigo } from './monde/maison/frigo.js';
import { preparerMaison } from './monde/maison/planche.js';
import * as mobilier from './monde/mobilier.js';
import { Machines3D } from './monde/machines3d.js';
import { Tours3D } from './monde/tours3d.js';
import { Hangars3D } from './monde/hangars3d.js';
import { Portables3D, tailleColis } from './monde/portables3d.js';
import { Particules } from './monde/particules.js';
import { Reflets } from './monde/reflets.js';
import { Lumiere } from './monde/lumiere.js';
import { Meteo } from './monde/meteo/meteo.js';
import { Visibilite } from './monde/visibilite.js';
import { APPART, arriveeDans, ARRIVEES, COMMERCES, commerceDe, dansAppart, DEPART, EMPLACEMENTS, HANGARS, lieuDe, LIT, LIVRAISONS, OBJETS, PORTE, quartierDe, quartierDuLieu, QUARTIERS } from './monde/plan.js';
import { Quartiers } from './monde/quartiers/quartiers.js';
import { Collisions, Joueur } from './jeu/joueur.js';
import { Controles } from './jeu/controles.js';
import { Manette } from './jeu/manette.js';
import { Veille } from './jeu/veille.js';
import { Interactions } from './jeu/interactions.js';
import { Penche } from './jeu/penche.js';
import { Entretien } from './jeu/entretien.js';
import { Calin } from './jeu/calin.js';
import { Coups } from './jeu/coups.js';
import { creerEssai } from './jeu/pouvoirs/essai.js';
import { PouvoirsJeu } from './jeu/pouvoirs/index.js';
import { Placement } from './jeu/placement.js';
import { guide } from './jeu/guide.js';
import { creerHud } from './ui/hud.js';
import { aideManette } from './ui/icones.js';
import { Navigation } from './ui/navigation.js';
import { creerPortable } from './ui/portable.js';
import { $, cache, creer, dureeTexte, euros, heureTexte, nombre, texte } from './ui/dom.js';
import { anneeNoel, cestNoel } from './saison.js';
import { client, MARCHE, MERCIS, VENTES } from './textes.js';
import { FLOTTIN } from './textes-pouvoirs.js';
import { activite, annonceAchat, auLieu, blocage, nomRobot } from './textes-robots.js';
import { DEFIS, EVENEMENTS } from './textes-mecaniques.js';
import { Sons } from './son.js';

// Les étiquettes des objets sont peintes avec la police du jeu : on l'attend, trois secondes au plus.
if (document.fonts) {
  const police = Promise.all([400, 500, 600].map((graisse) => document.fonts.load(`${graisse} 20px Barlow`)));
  await Promise.race([police, new Promise((suite) => { setTimeout(suite, 3000); })]).catch(() => {});
}

const reglages = chargerReglages();
const partie = new Partie({ etat: charger() ?? depuisAdresse(location.hash) ?? undefined });
const sons = new Sons(reglages.muet);

/* Monde */

const moteur = new Moteur($('jeu'));
const { scene, camera } = moteur;
const { matieres, gestionnaire } = creerMatieres();
preparerObjets(matieres);
preparerMaison(matieres);
preparerVille(matieres);
preparerDeco(matieres);
const constructeur = new Constructeur(matieres);
construireAppartement(constructeur);
construireVille(constructeur);
const zones = constructeur.terminer();
for (const maillages of Object.values(zones)) {
  for (const m of maillages) {
    // Seuls les feuillages projettent leur propre ombre ; le reste passe par les silhouettes.
    m.castShadow = m.name.endsWith('/feuillage');
    scene.add(m);
  }
}
const ombres = constructeur.terminerOmbres();
for (const ombre of ombres) {
  ombre.layers.set(2);
  scene.add(ombre);
}
const ciel = new Ciel(scene);
for (const source of [ciel.soleil, ciel.ambiant]) source.layers.enable(1);
ciel.soleil.layers.enable(2);
// Objets de l'appartement qu'on peut cacher d'un coup
const decorAppart = new Group();
scene.add(decorAppart);
const visibilite = new Visibilite(zones, decorAppart, ombres);

const collisions = new Collisions();
collisions.ajouter(constructeur.collisions);

// La lumière calculée d'avance arrive avec les textures.
const lumiere = new Lumiere();
gestionnaire.itemStart('lumiere');
lumiere.charger().then(() => lumiere.appliquer(zones)).catch((e) => console.warn(e.message)).finally(() => gestionnaire.itemEnd('lumiere'));

const { ordi: placeLaptop, tableau: placeTableau, bac: placeBac, cables: placeCables } = OBJETS.appart;
const laptop = mobilier.placer(mobilier.laptop(), { ...placeLaptop, cap: 0.12 });
const tableau = mobilier.placer(mobilier.tableauElectrique(), placeTableau);
const box = mobilier.boxEtMultiprise();
const battant = mobilier.porte();
decorAppart.add(laptop, tableau, box, mobilier.placer(mobilier.bacRecyclage(), placeBac), mobilier.placer(mobilier.cables(), placeCables));
scene.add(battant);
collisions.ajouter([{ x0: placeBac.x - 0.24, x1: placeBac.x + 0.24, y0: placeBac.y, y1: placeBac.y + 0.6, z0: placeBac.z - 0.22, z1: placeBac.z + 0.22 }]);

const frigo = new Frigo({ parent: decorAppart, collisions });

const porte = {
  ouverte: false,
  angle: 0,
  boite: collisions.mobile({ x0: PORTE.x - 0.02, x1: PORTE.x + 0.14, y0: APPART.y, y1: APPART.y + 2.1, z0: PORTE.de, z1: PORTE.a, active: true }),
};

const invisible = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const machines = new Machines3D(scene, partie, matieres, { ...box.userData, cube: new BoxGeometry(1, 1, 1), ombre: invisible }, decorAppart);
const deco3d = new Deco3D({ parent: decorAppart, scene, partie, matieres, collisions });
const etoiles3d = new Etoiles3D({ parent: decorAppart, partie });
const chats = new Chats3D({ parent: decorAppart, partie, matieres, collisions, dire: (nom) => { if (mode !== 'accueil') sons.jouer(nom); } });
const tours = new Tours3D(scene, partie, matieres, collisions);
const hangars = new Hangars3D(scene, partie, zones, tours, collisions);
/** Qui dessine les machines de ce lieu ? */
const vues = (lieu) => (lieu === 'appart' ? machines : tours);
for (const l of Object.keys(LIVRAISONS)) empiler(l);
const portables = new Portables3D(scene, camera, partie, matieres);
const particules = new Particules(scene);
const gens = new Gens3D(scene);
const commerces = new Commerces3D({ scene, gens, visibilite, partie, surPorte: (_, cloche) => sons.jouer(cloche ? 'clochette' : 'porte'), surParole: (...parole) => dire(...parole) });
const etalage = new Etalage(scene, partie, matieres);
const bocaux = new Bocaux(scene);
const trouvailles = new Trouvailles(scene, partie);
const fontaine = new Fontaine3D(scene);
const horloge = new Horloge(scene);
const noel = cestNoel() ? new Noel3D(scene, collisions) : null;
const pigeons = new Pigeons(scene, collisions, {
  surEnvol: (_, nombre) => {
    sons.jouer('envol');
    partie.compter('pigeon', nombre);
  },
});
const pluie = new Pluie(scene, {
  surAttrape: () => {
    if (partie.evenements.attraper()) sons.jouer('billet');
  },
});
const largage = new Largage(scene, collisions, {
  surPose: (point) => {
    sons.jouer('caisse');
    particules.cartons(point);
  },
});
const metro = new Metro({ scene, sons });
const meteo = new Meteo({ rendu: moteur.rendu, scene, ciel, sons });
// Une fois tout le décor en place : les passants en font le tour.
const rue = new Rue({ scene, gens, collisions, sons, partie, surParole: (...parole) => dire(...parole), surSonnette: (l) => annoncer(l) });
const coups = new Coups(camera);
const robots3d = new Robots3D({
  scene, partie, matieres, portables, particules, collisions, sons,
  vues: (l) => vues(l),
  seVoit: (l) => (l === 'appart' ? decorAppart.visible : hangars.vues.get(l)?.pres === true),
  ouvrirPorte: () => { if (!porte.ouverte) actions.porte(); },
  surParole: (...parole) => dire(...parole), decrire: (id) => activite(partie, id),
});
const reflets = new Reflets(moteur, scene);
const quartiers = new Quartiers({ moteur, scene, matieres, reflets, collisions, visibilite, hangars, tours, partie, ciel, gens, surParole: (...parole) => dire(...parole) });
/** La boutique de composants a sa propre photo : ses pièces restent bien éclairées, vues de la rue. */
const refletsBoutique = new Reflets(moteur, scene, { ecart: 4, surPhoto: (texture) => etalage.eclairer(texture) });

/* Joueur */

const joueur = new Joueur(collisions, partie.etat.joueur ?? DEPART);
joueur.degager();
let lieu = lieuDe(joueur.position);
/** Le quartier qu'on voit en ce moment. */
let quartier = 'centre';
let mode = 'accueil';
let choix = null;
/** Secondes d'énergie qui restent après une boisson. */
let forme = 0;
/** Moment à partir duquel on peut redire au joueur que le décor s'arrête là. */
let rappel = 0;
const dedans = () => dansAppart(joueur.position);

const agir = () => {
  if (['jeu', 'lit', 'calin'].includes(mode) && choix?.agir) choix.agir();
};

/** Le doigt touche un endroit précis : ce qui est dessous passe avant ce qui est au centre. */
const toucher = (x, y) => {
  if (mode !== 'jeu') return;
  const { l, h } = moteur.taille;
  const direction = new Vector3((x / l) * 2 - 1, 1 - (y / h) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  const dessous = interactions.choisir(lieu, direction);
  if (dessous?.agir && !dessous.achat) {
    // Une déco posée ne bouge pas par accident : au doigt, on l'allume, on l'éteint, on appuie dessus.
    if (!dessous.confirmer) dessous.agir();
    else dessous.second?.agir();
    return;
  }
  // Ce qui coûte passe par le bouton : le toucher l'amène au milieu, avec son prix.
  if (dessous?.montrer) {
    joueur.viser(dessous.point);
    return;
  }
  // Le milieu de l'écran vaut le gros bouton, et toucher le colis qu'on porte l'ouvre.
  const milieu = Math.hypot(x - l / 2, y - h / 2) < 80;
  const colisTenu = partie.main?.colis && y > h * 0.5 && Math.abs(x - l / 2) < l * 0.3;
  if ((milieu || colisTenu) && choix?.agir && !choix.achat) choix.agir();
  else if (dessous?.loin) hud.message('Approche-toi un peu.');
};

const poser = () => {
  if (mode !== 'jeu') return;
  const { main } = partie;
  if (!main) {
    choix?.second?.agir();
    return;
  }
  if (portables.geste) return;
  if (main.boisson) {
    partie.viderMain();
    frigo.ranger(main.boisson);
    sons.jouer('poser');
    return;
  }
  const gros = Boolean(main.colis || main.pc || main.deco);
  deposer(viserSol(gros) ?? degager(devant(gros ? 0.9 : 0.8), gros));
};

/** Pose à cet endroit ce qu'on tient. Une déco retourne dans son carton, un câble sur son crochet. */
function deposer(p) {
  const { main } = partie;
  partie.viderMain();
  if (main.deco) partie.poserColis([{ deco: main.deco }], p);
  else if (main.pc) partie.poserColis([{ pc: main.pc }], { ...p, nu: true });
  else if (main.repas) partie.poserColis([{ repas: main.repas }], { ...p, nu: true });
  else if (main.colis) partie.poserColis(main.colis, p);
  else if (!main.cable) partie.poserPiece(main, p);
  sons.jouer('poser');
}

/** Un huitième de tour à la déco tenue. */
const tourner = () => {
  if (mode !== 'jeu' || !choix?.tourner) return;
  interactions.tours += 1;
  sons.jouer('tourner');
};

const controles = new Controles($('jeu'), { surAction: agir, surTouche: toucher, surPoser: poser, surTourner: tourner, surKick: () => actions.kick(), surClaque: () => actions.claque(), surPouvoir: (oui) => actions.pouvoir(oui), surPouvoirNumero: (n) => { if (mode === 'jeu') pouvoirs.choisir(n); }, surMode: () => presenterCommandes() });
controles.sensibilite = reglages.sensibilite;

const hud = creerHud({
  taille: moteur.taille,
  surAction: agir,
  surPoser: poser,
  surTourner: tourner,
  surKick: () => actions.kick(),
  surClaque: () => actions.claque(),
  surPouvoirSuivant: () => { if (mode === 'jeu') pouvoirs.suivant(); },
  surMenu: () => ouvrirMenu(true),
});
controles.tenir($('bouton-pouvoir'), (oui) => actions.pouvoir(oui));
controles.tenir($('bouton-saut'), (oui) => {
  controles.monte = oui;
  if (oui) controles.saut = true;
});
const etourdi = new Etourdi();
/** Le joueur est-il dans une rue du centre-ville ? */
let aLaRue = false;
const pouvoirs = new PouvoirsJeu({ scene, camera, partie, joueur, collisions, rue, gens, robots3d, pigeons, sons, dire: (...parole) => dire(...parole), objets: () => portables.cibles(), saisir: ({ chose, estColis }) => (estColis ? actions.prendreColis(chose.id) : actions.prendrePiece(partie.bonnePiece(chose.id).id)) });
/** Première claque reçue de la partie : on explique comment l'éviter. */
let prevenu = false;
const bagarre = new Bagarre3D({
  rue, collisions, partie, sons, particules, pouvoirs, dire: (...parole) => dire(...parole),
  surPrend: (dir, tombe) => {
    etourdi.encaisser(tombe);
    joueur.vitesse.x += dir.x * 4.5;
    joueur.vitesse.z += dir.z * 4.5;
    pouvoirs.effets.etoile(joueur.regard(new Vector3()).multiplyScalar(0.75).add(joueur.yeux), 0.2, 0.18);
    if (prevenu && !tombe) return;
    prevenu = true;
    hud.message(tombe ? 'Par terre ! Recule d’un pas quand il lève le bras, puis frappe.' : 'Il rend les coups ! Recule quand il lève le bras.');
  },
});

/* Manette, vibrations et veille de l'écran */

const manette = new Manette({
  surConnexion: () => {
    controles.choisir('manette');
    presenterCommandes();
    if (mode === 'jeu') hud.message('Manette connectée');
  },
  surDeconnexion: () => {
    if (controles.mode !== 'manette') return;
    controles.choisir(controles.ecranTactile ? 'tactile' : 'clavier');
    ouvrirMenu(true, 'La manette est déconnectée.');
  },
});
manette.vibrations = reglages.vibrations;
sons.surJouer = (nom) => { if (controles.mode !== 'clavier') manette.secouer(nom, controles.mode === 'tactile'); };
const navigation = new Navigation();
const veille = new Veille();

/** Écrit partout les bons boutons : ceux de l'appareil que le joueur a en main. */
function presenterCommandes() {
  hud.mode(controles.mode, manette.famille);
  if (controles.mode !== 'manette') {
    navigation.lacher();
    return;
  }
  const aides = {
    'accueil-manette': [['croix', 'jouer'], [['stickGauche', 'stickDroit'], 'marcher et regarder'], ['carre', 'agir']],
    'menu-manette': [['stickGauche', 'marcher, enfoncé pour courir'], ['stickDroit', 'regarder'], [['carre', 'r2'], 'agir'], ['rond', 'poser'], ['croix', 'sauter'], ...(partie.robots.liste.length ? [['r1', 'kick'], ['l1', 'slap']] : []), ...(partie.pouvoirs.acquis.length ? [['l2', 'pouvoir, à garder ou à presser']] : [])],
    'penche-manette': [['croix', 'choisir'], ['stickDroit', 'tourner autour'], ['rond', 'reculer']],
    'dialogue-manette': [['croix', 'répondre'], ['rond', 'partir']],
    'portable-manette': [['croix', 'choisir'], ['rond', 'retour'], [['l1', 'r1'], 'rayons'], ['stickDroit', 'défiler']],
  };
  for (const [id, liste] of Object.entries(aides)) $(id).replaceChildren(...aideManette(liste, manette.famille));
}

/** Les mêmes boutons partout : carré ou R2 agit, croix saute ou valide, rond pose ou revient. */
function piloter(dt) {
  if (manette.lire(dt)) {
    controles.choisir('manette');
    veille.bouger();
  }
  if (controles.mode !== 'manette') return;
  if (mode === 'lit') {
    if (manette.appui('options', 'pave')) ouvrirMenu(true);
    else if (manette.appui('carre', 'r2', 'rond', 'croix')) seLever();
    return;
  }
  if (mode === 'calin') {
    if (manette.appui('options', 'pave')) ouvrirMenu(true);
    else if (manette.appui('carre', 'r2', 'rond', 'croix')) calin.fermer();
    return;
  }
  if (mode === 'penche') {
    const racine = $('penche');
    navigation.tenir(racine, penche.page, penche.depart);
    penche.tourner(-manette.regard.x * dt * 1.5, manette.regard.y * dt * 1.2);
    if (manette.direction) navigation.bouger(racine, manette.direction);
    else if (manette.appui('croix', 'carre', 'r2')) navigation.activer(racine);
    else if (manette.appui('rond')) penche.fermer();
    else if (manette.appui('options', 'pave')) ouvrirMenu(true);
    return;
  }
  if (mode === 'dialogue') {
    const racine = $('dialogue');
    if (!entretien.actif) return;
    navigation.tenir(racine, entretien.page, entretien.depart);
    if (manette.direction) navigation.bouger(racine, manette.direction);
    else if (manette.appui('croix', 'carre', 'r2')) navigation.activer(racine);
    else if (manette.appui('rond')) entretien.fermer();
    else if (manette.appui('options', 'pave')) ouvrirMenu(true);
    return;
  }
  if (mode === 'jeu') {
    if (manette.appui('options', 'pave')) ouvrirMenu(true);
    else if (manette.appui('carre', 'r2')) agir();
    else if (manette.appui('rond')) poser();
    else if (manette.appui('triangle')) tourner();
    else if (manette.appui('r1')) actions.kick();
    else if (manette.appui('l1')) actions.claque();
    if (manette.appui('l2')) actions.pouvoir(true);
    else if (pouvoirs.tenu && !manette.tenus.has('l2')) actions.pouvoir(false);
    if (manette.appui('gauche', 'droite')) pouvoirs.suivant(manette.appui('gauche') ? -1 : 1);
    if (manette.appui('croix')) controles.saut = true;
    return;
  }
  const ecran = {
    accueil: () => [$('accueil'), 'accueil', () => $('jouer'), () => {}],
    menu: () => [$('menu'), 'menu', () => $('menu-reprendre'), () => ouvrirMenu(false)],
    ordi: () => (portable.ouvert ? [$('portable'), portable.page, portable.depart, () => portable.reculer()] : null),
  }[mode]();
  if (!ecran) return;
  const [racine, page, depart, reculer] = ecran;
  navigation.tenir(racine, page, depart);
  if (manette.direction) navigation.bouger(racine, manette.direction);
  else if (manette.appui('croix')) navigation.activer(racine);
  else if (manette.appui('rond')) reculer();
  else if (manette.appui('options')) {
    if (mode === 'ordi') quitterOrdi();
    else if (mode === 'menu') ouvrirMenu(false);
    else navigation.activer(racine);
  } else if (mode === 'ordi') {
    if (manette.appui('l1', 'r1')) navigation.tourner(racine, manette.appui('l1') ? -1 : 1, 1);
    else if (manette.appui('l2', 'r2')) navigation.tourner(racine, manette.appui('l2') ? -1 : 1, 0);
    if (manette.regard.y) racine.querySelector('.fenetre')?.scrollBy(0, manette.regard.y * dt * 1500);
  }
}

/** Point libre au sol devant le joueur. */
function devant(distance) {
  const d = joueur.regard(new Vector3()).setY(0).normalize();
  const { x: jx, y: jy, z: jz } = joueur.position;
  for (let r = distance; r > 0.25; r -= 0.12) {
    const x = jx + d.x * r;
    const z = jz + d.z * r;
    if (collisions.coupe(new Vector3(jx, jy + 1.1, jz), new Vector3(x + d.x * 0.25, jy + 1.1, z + d.z * 0.25), 0)) continue;
    const y = collisions.sol(x, z, jy + 1.05, 0.12);
    // Derrière un capot ou un banc, on ne verrait plus ce qu'on vient de poser : on essaie plus près.
    if (y !== null && y > jy - 1 && !collisions.coupe(joueur.yeux, new Vector3(x, y + 0.36, z), 0.3)) return { x, y, z, cap: joueur.cap + Math.PI };
  }
  return { x: jx, y: jy, z: jz, cap: joueur.cap + Math.PI };
}

/** Ce qu'on pose ici tomberait-il dans une machine, ou sur ce qui est déjà par terre ? */
function encombre({ x, y, z }, gros) {
  const marge = gros ? 0.2 : 0.06;
  const [l, p] = lieu === 'appart' ? [0.3, 0.16] : [0.7, 0.7];
  if (EMPLACEMENTS[lieu].some((e) => Math.abs(y - e.y) < 0.4 && Math.abs(x - e.x) < l + marge && Math.abs(z - e.z) < p + marge)) return true;
  return [...partie.etat.pieces.map((o) => [o, ['boitier', 'tour', 'palette'].includes(o.type) ? 0.3 : 0.14]), ...partie.etat.colis.map((o) => [o, 0.3])]
    .some(([o, rayon]) => Math.abs(o.y - y) < 0.4 && Math.hypot(o.x - x, o.z - z) < rayon + (gros ? 0.3 : 0.14));
}

/** Le point libre le plus proche de celui-ci, à la même hauteur. */
function degager(point, gros) {
  if (!encombre(point, gros)) return point;
  const { yeux } = joueur;
  for (const r of [0.2, 0.35, 0.5, 0.7, 0.9]) {
    for (let i = 0; i < 12; i += 1) {
      const a = joueur.cap + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
      const p = { ...point, x: point.x + Math.sin(a) * r, z: point.z + Math.cos(a) * r };
      if (Math.abs((collisions.sol(p.x, p.z, point.y + 0.1, 0.14) ?? -9) - point.y) > 0.02 || encombre(p, gros)) continue;
      if (!collisions.coupe(yeux, new Vector3(p.x, p.y + 0.06, p.z), 0.08)) return p;
    }
  }
  return point;
}

/** Endroit qu'on regarde, au sol ou sur un meuble : { x, y, z, cap }, ou null s'il est trop loin. gros : un colis ou un PC. */
function viserSol(gros = false) {
  const d = joueur.regard(new Vector3());
  const { yeux } = joueur;
  const p = new Vector3();
  for (let r = 0.5; r < 3.4; r += 0.05) {
    p.copy(yeux).addScaledVector(d, r);
    if (Math.hypot(p.x - yeux.x, p.z - yeux.z) > 2.4) return null;
    const y = collisions.sol(p.x, p.z, yeux.y - 0.35, 0.1);
    if (y === null || p.y > y) continue;
    // Trop vertical : ce serait sous ses propres pieds.
    if (Math.hypot(p.x - yeux.x, p.z - yeux.z) < 0.4) return null;
    if (collisions.coupe(yeux, new Vector3(p.x, y + 0.06, p.z), 0.08)) return null;
    return degager({ x: p.x, y, z: p.z, cap: joueur.cap + Math.PI }, gros);
  }
  return null;
}

/** Place libre par terre, à côté du joueur : penché sur un PC, on n'encombre pas l'établi. */
function aCote() {
  const { x: jx, y: jy, z: jz } = joueur.position;
  for (const r of [0.8, 1.15, 1.5]) {
    for (const a of [1.1, -1.1, 1.75, -1.75, 2.4, -2.4, Math.PI]) {
      const [x, z] = [jx + Math.sin(joueur.cap + a) * r, jz + Math.cos(joueur.cap + a) * r];
      const y = collisions.sol(x, z, jy + 0.4, 0.17);
      if (y === null || Math.abs(y - jy) > 0.05) continue;
      if (collisions.coupe(new Vector3(jx, jy + 0.5, jz), new Vector3(x, jy + 0.5, z), 0)) continue;
      if ([...partie.etat.pieces, ...partie.etat.colis].some((o) => Math.hypot(o.x - x, o.z - z) < 0.46)) continue;
      return { x, y, z, cap: joueur.cap + a + Math.PI };
    }
  }
  return devant(0.8);
}

/** Garde un point dans la pièce où se trouve le joueur. */
function borner(point) {
  if (dedans()) {
    point.x = MathUtils.clamp(point.x, APPART.x0 + 0.35, APPART.x1 - 0.35);
    point.z = MathUtils.clamp(point.z, APPART.z0 + 1.05, APPART.z1 - 0.4);
  } else if (HANGARS[lieu]) {
    const h = HANGARS[lieu];
    point.x = MathUtils.clamp(point.x, h.x0 + 0.7, h.x1 - 0.7);
    point.z = MathUtils.clamp(point.z, h.z0 + 0.7, h.z1 - 0.7);
  }
  return point;
}

/* Actions */

/** Joue un son si l'action a marché. */
const avecSon = (son, action) => (...arguments_) => {
  const fait = action(...arguments_);
  if (fait) sons.jouer(son);
  return fait;
};

const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

const actions = {
  lit: () => sAllonger(),
  ordi: (l) => entrerOrdi(l === 'appart' ? laptop : hangars.vues.get(l).ordi),
  porte: () => {
    porte.ouverte = !porte.ouverte;
    sons.jouer('porte');
  },
  frigo: () => {
    frigo.basculer();
    sons.jouer('frigo');
    if (frigo.ouvert) chats.entendre('frigo');
  },
  kick: () => frapper('pied', 'kick'),
  claque: () => { if (!partie.main) frapper('main', 'claque'); },
  pouvoir: (oui) => { if (mode === 'jeu' || !oui) pouvoirs.presser(oui); },
  caresser: (id) => {
    if (mode !== 'jeu' || partie.main || !calin.ouvrir(id)) return;
    mode = 'calin';
  },
  prendreBoisson: (place) => {
    const { x, y, z } = frigo.cibles.boissons.find((b) => b.place === place) ?? {};
    if (x !== undefined) portables.origine = { position: new Vector3(x, y, z), quaternion: new Quaternion(), echelle: 1 };
    const fait = partie.prendreBoisson(frigo.places[place].genre);
    portables.origine = null;
    if (!fait) return;
    frigo.prendre(place);
    sons.jouer('prendre');
  },
  boire: () => {
    const { incline } = FORMES[partie.main.boisson];
    portables.boire((temps) => {
      if (temps === 'ouvre') sons.jouer(incline ? 'canette' : 'prendre');
      else if (temps === 'gorgee') sons.jouer(incline ? 'gorgee' : 'paille');
      else {
        partie.viderMain();
        partie.compter('boisson');
        forme = CONFIG.boissons.duree;
        hud.message('Ça fait du bien ! Tu marches plus vite pendant une minute.', 'bonne');
      }
    });
  },
  /** La caisse tombée du ciel : elle éclate, et son contenu est à lui. */
  ouvrirCaisse: () => {
    const { x, y, z } = largage.cible ?? {};
    const contenu = partie.evenements.ouvrir();
    if (!contenu) return;
    const point = new Vector3(x, y + 0.2, z);
    particules.cartons(point);
    sons.jouer('carton');
    if (contenu.euros) {
      pluie.jaillir(point);
      sons.jouer('argent');
      hud.message(`La caisse était pleine de billets : +${euros(contenu.euros)}`, 'bonne');
    } else if (contenu.neurones) {
      sons.jouer('neurone');
      hud.message('Un neurone tout neuf ! Place-le sur le laptop : Mon IA, Cerveau.', 'bonne');
    } else hud.message(`Une ${nomPiece('carteGraphique', contenu.carte)}, comme neuve. Cadeau !`, 'bonne');
  },
  parler: (qui) => {
    if (mode !== 'jeu' || partie.main) return;
    mode = 'dialogue';
    controles.activer(false);
    parole = null;
    entretien.ouvrir(qui, commerces.investisseurs[qui]);
  },
  acheterRepas: (repas) => {
    const { x, y, z } = COMMERCES.boulangerie.produits.find((p) => p.repas === repas);
    portables.origine = { position: new Vector3(x, y, z), quaternion: new Quaternion(), echelle: 1 };
    const fait = partie.acheterRepas(repas);
    portables.origine = null;
    if (!fait) return;
    sons.jouer('argent');
    commerces.servir('boulangerie', auHasard(MERCIS));
  },
  acheterAuMarche: (etal, { repas, deco, lot }) => {
    const { x, y, z } = ETALS[etal].produits.find((p) => p.repas === repas && p.deco === deco && p.lot === lot);
    portables.origine = trouvailles.depart(lot) ?? { position: new Vector3(x, y, z), quaternion: new Quaternion(), echelle: 1 };
    const fait = repas ? partie.acheterRepas(repas) : deco ? partie.acheterDeco(deco) : partie.chiner(lot);
    portables.origine = null;
    if (!fait) return;
    interactions.tours = 0;
    sons.jouer('argent');
    commerces.servir(etal, auHasard(MARCHE[etal].mercis));
  },
  acheterProduit: (produit) => {
    const { piece, niveau, pack, occasion } = produit;
    portables.origine = etalage.depart(produit);
    const avant = partie.etat.argent;
    const fait = pack === undefined ? partie.acheterPiece(piece, niveau, occasion === true) : partie.acheterPC(CONFIG.packs[pack]);
    portables.origine = null;
    if (!fait) return;
    sons.jouer('argent');
    const quoi = occasion ? 'occasion' : avant - partie.etat.argent > 9000 ? 'tresor' : pack === undefined ? piece : 'pc';
    commerces.servir('composants', auHasard(VENTES[quoi] ?? VENTES.autre));
  },
  acheterPouvoir: (id) => {
    if (!partie.pouvoirs.acheter(id)) return;
    sons.jouer('argent');
    commerces.servir('flottin', partie.pouvoirs.niveau(id) > 1 ? auHasard(FLOTTIN.mieux) : FLOTTIN.achat[id]);
  },
  essayerPouvoir: (id) => essayer(id),
  reprendre: () => {
    if (!partie.reprendre()) return;
    sons.jouer('argent');
    commerces.servir('composants', auHasard(VENTES.reprise));
  },
  manger: () => {
    const { repas } = partie.main;
    portables.manger((temps) => {
      if (temps === 'bouchee') {
        sons.jouer(CONFIG.repas[repas].mou ? 'bouchee' : 'croc');
        particules.miettes(camera.localToWorld(new Vector3(0, -0.1, -0.2)));
        return;
      }
      partie.manger();
      const { gain, reste } = partie.etat.regal;
      sons.jouer('victoire');
      hud.message(`Un vrai régal ! Ton IA gagne ${Math.round(gain * 100)} % de plus pendant ${dureeTexte(reste)}.`, 'bonne');
    });
  },
  poserDeco: (place) => {
    if (!partie.poserDeco(place)) return;
    interactions.tours = 0;
    sons.jouer('fit');
    particules.etincelles(new Vector3(place.x, place.y + 0.12, place.z), 12);
  },
  deplacerDeco: (id) => {
    interactions.tours = 0;
    if (partie.deplacerDeco(id)) sons.jouer('prendre');
  },
  basculerDeco: avecSon('interrupteur', (id) => partie.basculerDeco(id)),
  couiner: () => sons.jouer('canard'),
  prendreColis: avecSon('prendre', (id) => partie.prendreColis(id)),
  prendrePiece: avecSon('prendre', (id) => partie.prendrePiece(id)),
  prendreCable: avecSon('prendre', (cable) => {
    const { x, y, z } = placeCables;
    portables.origine = { position: new Vector3(x + (cable === 'courant' ? -0.115 : 0.115), y, z + 0.05), quaternion: new Quaternion(), echelle: 1 };
    const fait = partie.prendreCable(cable);
    portables.origine = null;
    return fait;
  }),
  pencher: (rang) => {
    if (mode !== 'jeu' || partie.main) return;
    mode = 'penche';
    controles.activer(false);
    sons.jouer('penche');
    penche.ouvrir(rang);
  },
  debloquer: avecSon('victoire', (l, r) => partie.debloquer(l, r)),
  electricite: avecSon('victoire', (l) => partie.ameliorerElectricite(l)),
  brancher: avecSon('cable', (l, r) => partie.brancher(l, r)),
  acheterLieu: avecSon('victoire', (id) => partie.acheterLieu(id)),
  rentrer: () => voyager(ARRIVEES.appart),
  allumer: (l, r) => partie.allumer(l, r),
  eteindre: (l, r) => partie.eteindre(l, r),
  recycler: () => partie.recycler(),
  monter: (l, r) => {
    const depart = portables.depart();
    const arret = partie.sur('monte', ({ lieu: lm, rang, poses }) => {
      let sonne = 0;
      vues(lm).installer(lm, rang, poses, depart, (point) => {
        // Un gros lot fait une rafale de clics, pas trente-deux sons à la fois.
        if (poses.length <= 6 || sonne % 4 === 0) sons.jouer('fit');
        sonne += 1;
        particules.etincelles(point, poses.length > 8 ? 5 : 14);
      });
    });
    const cable = Boolean(partie.main?.cable);
    // La pièce remplacée quitte la machine et vient en main.
    const essai = partie.verifier(l, r);
    if (essai.ok && l === 'appart' && (essai.remplace ?? null) !== null) portables.origine = machines.repere(l, r, partie.main.type, essai.place ?? 0);
    const fait = partie.monter(l, r);
    portables.origine = null;
    arret();
    if (!fait) return;
    if (cable) sons.jouer('cable');
    enchainer(l, r);
    ecarter(l, r);
  },
  ouvrirColis: () => {
    const { main } = partie;
    if (!main?.colis) return;
    const p = devant(1.05);
    if (main.colis[0]?.chat) {
      sons.jouer('carton');
      particules.cartons(new Vector3(p.x, p.y + 0.3, p.z));
      const id = partie.accueillir({ x: p.x, z: p.z, cap: p.cap });
      hud.message(`Bienvenue chez toi, ${CONFIG.chats.liste[id].nom} !`, 'bonne');
      return;
    }
    if (main.colis[0]?.robot) {
      if (!partie.deballerRobot(p)) return;
      sons.jouer('carton');
      particules.cartons(new Vector3(p.x, p.y + 0.3, p.z));
      return;
    }
    partie.viderMain();
    sons.jouer('carton');
    particules.cartons(new Vector3(p.x, p.y + 0.3, p.z));
    etaler(main.colis, p);
  },
};

/** Un coup part, même dans le vide. Il touche ce qui est le plus près devant quand le pied ou la main arrive : un robot, un passant, une voiture. */
function frapper(membre, quoi) {
  if (mode !== 'jeu' || etourdi.actif) return;
  const parti = coups.lancer(membre, () => {
    const vise = robots3d.aPortee(joueur, 2.4);
    const passant = aLaRue ? bagarre.aPortee(joueur, 2.2) : null;
    const auto = aLaRue ? bagarre.voiture(joueur) : null;
    const loin = (o) => (o ? o.distance ?? Math.hypot(o.x - joueur.position.x, o.z - joueur.position.z) : Infinity);
    const mieux = Math.min(loin(vise), loin(passant), loin(auto));
    if (mieux === Infinity) return;
    const { x, z } = joueur.regard(new Vector3()).setY(0).normalize();
    // La claque part de la droite : il s'écroule vers la gauche.
    const dir = quoi === 'claque' ? { x: x * 0.45 + z * 0.9, z: z * 0.45 - x * 0.9 } : { x, z };
    if (loin(auto) === mieux) {
      bagarre.cogner(auto, quoi, new Vector3(x, 0, z));
      return;
    }
    const suite = loin(vise) === mieux ? robots3d.frapper(vise.id, quoi, dir) : bagarre.frapper(passant.q, quoi, dir);
    if (!suite) return;
    partie.compter(quoi);
    partie.compter('jongle', Math.max(0, suite - (partie.etat.compteurs.jongle ?? 0)));
  });
  if (parti) sons.jouer('coup');
}

/** Tasse les colis livrés dans un lieu : dans chaque pile, l'un repose sur l'autre. Renvoie les piles : { x, z, haut }. */
function empiler(l) {
  const { x, y, z, piles } = LIVRAISONS[l];
  return piles.map(([dx, dz]) => {
    const pile = { x: x + dx, z: z + dz, haut: y };
    const colis = partie.etat.colis.filter((c) => c.y > y - 0.1 && Math.hypot(c.x - pile.x, c.z - pile.z) < 0.34).sort((a, b) => a.y - b.y || a.id - b.id);
    for (const c of colis) {
      c.y = pile.haut;
      pile.haut += tailleColis(c.articles, c.nu)[1];
    }
    return pile;
  });
}

/** Dispose les pièces d'un colis en éventail devant le joueur. */
function etaler(articles, p) {
  // Une déco arrive directement en main, prête à poser.
  if (articles.length === 1 && articles[0].deco) {
    interactions.tours = 0;
    partie.prendreDeco(articles[0].deco);
    return;
  }
  const avant = joueur.regard(new Vector3()).setY(0).normalize();
  const droite = new Vector3(-avant.z, 0, avant.x);
  const large = articles.some((a) => a.type === 'tour' || a.type === 'palette') ? 0.95 : 0.44;
  const parRang = Math.min(4, Math.ceil(articles.length / Math.ceil(articles.length / 4)));
  articles.forEach((article, i) => {
    if (article.pc) {
      partie.poserColis([article], p);
      return;
    }
    const rang = Math.floor(i / parRang);
    const col = (i % parRang) - (Math.min(parRang, articles.length - rang * parRang) - 1) / 2;
    const point = borner(new Vector3(p.x, 0, p.z).addScaledVector(droite, col * large).addScaledVector(avant, rang * 0.42 - 0.1));
    partie.poserPiece(article, { ...rapprocher(point, p, article.type === 'tour' || article.type === 'palette' ? 0.3 : 1.1), cap: joueur.cap + Math.PI });
  });
}

/**
 * Une pièce ne tombe ni derrière un mur ni dans le vide : elle revient vers le milieu du colis tant qu'on ne la voit pas.
 * haut : une petite se pose sur un meuble, une tour reste par terre.
 */
function rapprocher(point, p, haut) {
  for (const k of [1, 0.6, 0.3]) {
    const [x, z] = [p.x + (point.x - p.x) * k, p.z + (point.z - p.z) * k];
    const y = collisions.sol(x, z, p.y + 1.1, 0.1);
    if (y === null || y < p.y - 0.5 || y > p.y + haut) continue;
    if (!collisions.coupe(joueur.yeux, new Vector3(x, Math.max(y, p.y) + 0.36, z), 0.3)) return { x, y: Math.max(y, p.y), z };
  }
  return { x: p.x, y: p.y, z: p.z };
}

/** Après un FIT, ce qui vient ensuite sur la même machine arrive en main si c'est tout près. */
function enchainer(l, r) {
  if (partie.main) return;
  const { machine } = partie.emplacement(l, r);
  if (!machine) return;
  const ensuite = (action) => setTimeout(() => { if (!partie.main && (mode === 'jeu' || mode === 'penche')) action(); }, 260);
  // Un câble branché : le second vient tout seul.
  const cable = ['courant', 'reseau'].find((c) => !machine[c]);
  if (machine.genre === 'pc' && cable && (machine.courant || machine.reseau)) {
    ensuite(() => actions.prendreCable(cable));
    return;
  }
  const place = EMPLACEMENTS[l][r];
  const portee = l === 'appart' ? 5.5 : 8;
  // Dans la même pièce seulement : rien ne traverse les murs.
  const proches = partie.etat.pieces.filter((p) => lieuDe(p) === l && (l !== 'appart' || dansAppart(p)) && Math.hypot(p.x - place.x, p.z - place.z) < portee && partie.verifier(l, r, null, p).ok);
  const proche = manquantes(machine).map((type) => proches.find((p) => p.type === type)).find(Boolean);
  if (proche) ensuite(() => actions.prendrePiece(proche.id));
}

/** Si une tour vient d'être posée sur le joueur, on le remet devant elle. */
function ecarter(l, r) {
  if (l === 'appart') return;
  const place = EMPLACEMENTS[l][r];
  const { x, z } = joueur.position;
  if (Math.abs(x - place.x) > 0.95 || Math.abs(z - place.z) > 0.95) return;
  joueur.placer({ x: place.x + Math.sin(place.cap) * 1.15, y: joueur.position.y, z: place.z + Math.cos(place.cap) * 1.15 });
}

/** La consigne affichée. Elle passe tout en revue : cinq fois par seconde suffisent, et dès que les mains changent. */
const consigne = { phrase: '', cible: null, attente: 0 };
partie.sur('main', () => { consigne.attente = 0; });

/** Quelque chose tombe du ciel dans la rue : tant que ça dure, c'est la consigne. */
function aSaisir() {
  const { actif } = partie.evenements;
  if (!partie.evenements.rue || !actif) return null;
  if (actif.nom === 'pluie') {
    const but = pluie.but(joueur.position);
    return { phrase: EVENEMENTS.pluie[1], cible: but && new Vector3().copy(but) };
  }
  return actif.nom === 'largage' ? { phrase: EVENEMENTS.largage[1], cible: new Vector3().copy(largage.but) } : null;
}

const placement = new Placement({ partie, collisions, joueur });
const penche = new Penche({
  moteur, partie, machines, portables, joueur, surface: $('jeu'), actions, sons,
  deposer: () => deposer(aCote()),
  surFin: () => {
    if (mode !== 'penche') return;
    mode = 'jeu';
    navigation.lacher();
    controles.activer(true);
  },
});
const entretien = new Entretien({
  moteur, partie, joueur, sons,
  surFin: () => {
    if (mode !== 'dialogue') return;
    mode = 'jeu';
    navigation.lacher();
    controles.activer(true);
  },
});
const calin = new Calin({
  moteur, joueur, chats, sons,
  surContent: (id, nom) => {
    // Le message n'apparaît qu'au premier câlin : ensuite, on voit le compteur.
    if (!partie.etat.calin) hud.message(`${nom} ronronne, et ton IA aussi : +${Math.round(CONFIG.chats.calin.gain * 100)}\u00a0% de gains.`, 'bonne');
    partie.caresser(id);
  },
  surFin: () => {
    if (mode !== 'calin') return;
    mode = 'jeu';
  },
});
const interactions = new Interactions({ partie, joueur, collisions, portables, porte, frigo, deco: deco3d, chats, robots: robots3d, largage, placement, dedans, actions });

const essayer = creerEssai({ partie, joueur, pouvoirs, libre: () => mode === 'jeu', message: (texte) => hud.message(texte, 'bonne'), surRetour: () => commerces.servir('flottin', auHasard(FLOTTIN.retour)) });

/* Laptop et bornes */

const portable = creerPortable(partie, {
  lieu: () => lieu,
  surFermer: () => quitterOrdi(),
  surPartir: (l) => {
    quitterOrdi();
    voyager(ARRIVEES[l] ?? arriveeDans(l));
  },
  // Tout s'en va pendant que l'écran est noir : on rouvre les yeux dans l'appartement vide.
  surRevendre: () => {
    quitterOrdi();
    $('voile').classList.add('ferme');
    setTimeout(() => {
      partie.etoiles.renaitre();
      joueur.degager();
      setTimeout(() => $('voile').classList.remove('ferme'), 700);
    }, 240);
  },
});

/** On est entre deux lieux, sous le fondu au noir : rien ne bouge. */
let enVoyage = false;

/** Changement de lieu, sous un court fondu au noir. La première fois qu'on va dans un quartier, le temps de le construire. */
async function voyager(arrivee) {
  if (enVoyage) return;
  const vers = quartierDe(arrivee);
  texte($('voile-texte'), quartiers.pret(vers) ? '' : QUARTIERS[vers].route);
  $('voile').classList.add('ferme');
  await new Promise((suite) => { setTimeout(suite, 220); });
  enVoyage = true;
  try {
    await quartiers.preparer(vers);
    joueur.placer(arrivee);
    joueur.degager();
    porte.ouverte = false;
    sauverEnJeu();
  } catch (e) {
    console.warn(`Voyage impossible : ${e.message}`);
    hud.message('Impossible d’y aller pour l’instant.', 'refus');
  } finally {
    enVoyage = false;
    $('voile').classList.remove('ferme');
  }
}

const zoom = { actif: false, t: 0, de: new Vector3(), deQ: new Quaternion(), versP: new Vector3(), versQ: new Quaternion() };

function entrerOrdi(objet) {
  if (mode !== 'jeu') return;
  mode = 'ordi';
  controles.activer(false);
  sons.jouer('clavier');
  objet.updateMatrixWorld(true);
  const { ecran } = objet.userData;
  zoom.de.copy(camera.position);
  zoom.deQ.copy(camera.quaternion);
  ecran.getWorldQuaternion(zoom.versQ);
  ecran.getWorldPosition(zoom.versP).addScaledVector(new Vector3(0, 0, 1).applyQuaternion(zoom.versQ), objet === laptop ? 0.3 : 0.6);
  zoom.actif = true;
  zoom.t = 0;
  document.body.dataset.ecran = 'ordi';
  setTimeout(() => { if (mode === 'ordi') portable.ouvrir(); }, 330);
}

function quitterOrdi() {
  if (mode !== 'ordi') return;
  portable.fermer();
  mode = 'jeu';
  consigne.attente = 0;
  zoom.actif = false;
  document.body.dataset.ecran = 'jeu';
  navigation.lacher();
  controles.activer(true);
}

/*
 * Lit : on s'allonge, on regarde autour de soi, et le temps passe plus vite.
 * Le joueur attend debout à côté : c'est là qu'il se relève.
 */
const lit = { t: 0, sens: 0, de: new Vector3(), deQ: new Quaternion(), versP: new Vector3(), versQ: new Quaternion(), milieu: new Vector3() };
const couette = mobilier.corpsSousCouette();
decorAppart.add(couette);

const vue = (cap, tangage) => new Quaternion().setFromEuler(new Euler(tangage, Math.PI + cap, 0, 'YXZ'));

function sAllonger() {
  if (mode !== 'jeu' || partie.main) return;
  mode = 'lit';
  const { tete, lever } = LIT;
  lit.de.copy(camera.position);
  lit.deQ.copy(camera.quaternion);
  lit.versP.set(tete.x, tete.y, tete.z);
  lit.versQ.copy(vue(tete.cap, tete.tangage));
  lit.milieu.set(tete.x + 0.35, tete.y + 0.62, tete.z - 0.15);
  lit.t = 0;
  lit.sens = 1;
  joueur.placer({ ...lever, cap: tete.cap, tangage: tete.tangage });
  document.body.dataset.repos = 'lit';
  sons.jouer('lit');
  hud.message(`Le temps passe ${CONFIG.lit.vitesse} fois plus vite.`, 'bonne');
}

/** direct : sans se lever doucement, par exemple pour ouvrir le menu. */
function seLever(direct = false) {
  if (mode !== 'lit' || lit.sens < 0) return;
  delete document.body.dataset.repos;
  joueur.placer(LIT.lever);
  joueur.degager();
  if (direct) {
    lit.sens = 0;
    lit.t = 0;
    couette.visible = false;
    mode = 'jeu';
    return;
  }
  lit.de.copy(camera.position);
  lit.deQ.copy(camera.quaternion);
  joueur.avancer(0, {});
  lit.versP.copy(joueur.yeux);
  lit.versQ.copy(vue(joueur.cap, joueur.tangage));
  lit.t = 0;
  lit.sens = -1;
  sons.jouer('lit');
}

/** Place la caméra sur le lit, ou en chemin. */
function cadrerLit(dt) {
  lit.t = Math.min(1, lit.t + dt / (lit.sens > 0 ? 1.15 : 0.75));
  const k = lit.t * lit.t * (3 - 2 * lit.t);
  couette.scale.y = MathUtils.clamp(lit.sens > 0 ? k * 1.8 - 0.8 : 1 - k * 2.2, 0.001, 1);
  couette.visible = couette.scale.y > 0.002;
  if (lit.sens > 0 && lit.t === 1) {
    const { tete } = LIT;
    // On ne tourne que la tête : pas de quoi regarder dans son dos.
    joueur.cap = tete.cap + MathUtils.clamp(MathUtils.euclideanModulo(joueur.cap - tete.cap + Math.PI, Math.PI * 2) - Math.PI, -1.35, 1.1);
    joueur.tangage = MathUtils.clamp(joueur.tangage, -0.75, 1.35);
    // La respiration
    camera.position.set(tete.x, tete.y + Math.sin(partie.etat.temps * 0.75) * 0.004, tete.z);
    camera.rotation.set(joueur.tangage, Math.PI + joueur.cap, 0);
    return;
  }
  // Un arc : on se penche, puis on descend.
  const [a, b, c] = [(1 - k) * (1 - k), 2 * k * (1 - k), k * k];
  camera.position.set(0, 0, 0).addScaledVector(lit.de, a).addScaledVector(lit.milieu, b).addScaledVector(lit.versP, c);
  camera.quaternion.slerpQuaternions(lit.deQ, lit.versQ, k);
  if (lit.sens < 0 && lit.t === 1) {
    lit.sens = 0;
    mode = 'jeu';
  }
}

/* Paroles : une phrase au-dessus de la tête de celui qui parle. */

let parole = null;
function dire(personne, phrase, duree = 3) {
  parole = { personne, phrase, reste: duree };
}
const pointParole = new Vector3();
function rendreParole(dt) {
  if (parole) parole.reste -= dt;
  if (parole?.reste <= 0 || !parole?.personne.visible) parole = null;
  hud.parole(parole && mode === 'jeu' ? auDessus(parole.personne, pointParole) : null, parole?.phrase, camera);
  const adversaire = mode === 'jeu' && !etourdi.actif ? bagarre.adversaire : null;
  hud.souffle(adversaire ? auDessus(adversaire.personne, pointParole) : null, adversaire?.reste, camera);
}

/* Signaux de la partie */

partie.sur('refus', ({ raison }) => {
  hud.message(raison, 'refus');
  sons.jouer('refus');
});
/** « au petit hangar », « au data center », « à la porte de l'appartement ». */
const adresse = (l) => (l === 'appart' ? 'à la porte de l’appartement' : CONFIG.lieux[l].au);
partie.sur('commande', ({ lieu: l, par }) => {
  if (par) return;
  hud.message(`Commande passée. Le livreur arrive ${adresse(l)}.`);
  sons.jouer('argent');
});
/** Ce que les robots disent de leur travail : une phrase toutes les vingt secondes au plus. Un nouveau lieu mérite qu'on patiente pour le dire. */
let dernierMot = -Infinity;
function rapporter(phrase, genre, { son = null, important = false } = {}) {
  const attente = dernierMot + 20 - partie.etat.temps;
  if (attente > 0) {
    if (important) setTimeout(() => rapporter(phrase, genre, { son, important }), attente * 1000);
    return;
  }
  dernierMot = partie.etat.temps;
  hud.message(phrase, genre);
  if (son) sons.jouer(son);
}
partie.sur('nouvelle-partie', () => { dernierMot = -Infinity; });
partie.sur('robot-achat', ({ id, achat }) => {
  const important = achat.but === 'lieu';
  rapporter(annonceAchat(id, achat), important ? 'bonne' : undefined, { son: important ? 'rideau' : 'argent', important });
});
/** Pose un colis là où ce lieu les reçoit, sur la pile la plus basse : ils ne se recouvrent jamais. */
function deposerColis(l, articles) {
  const { x, z, haut } = empiler(l).sort((a, b) => a.haut - b.haut)[0];
  partie.poserColis(articles, { x, y: haut, z, cap: (LIVRAISONS[l].cap ?? 0) + ((partie.etat.numero % 3) - 1) * 0.14 });
}
/** Le coup de sonnette. */
function annoncer(l) {
  sons.jouer('sonnette');
  if (l === 'appart') chats.entendre('sonnette');
  hud.message(l === 'appart' && dedans() ? 'Ding dong ! Ton colis est à la porte.' : `Colis arrivé ${adresse(l)}.`, 'bonne');
}
partie.sur('livraison', ({ lieu: l, articles }) => {
  // Des mains du livreur jusqu'au sol. S'il n'a pas pu venir, le colis est simplement là.
  const depart = rue.livreurs.depart(l, articles) ?? quartiers.depart(l, articles);
  if (depart) portables.lache = { temps: portables.temps, type: 'colis', echelle: 1, ...depart };
  deposerColis(l, articles);
  // Ce que ses robots font venir ailleurs ne le dérange pas.
  if (!rue.livreurs.tournees.en(l) && (l === lieu || !articles[0].pour)) annoncer(l);
});
partie.sur('cadeau', ({ articles }) => {
  deposerColis('appart', articles);
  sons.jouer('sonnette');
  hud.message('Un paquet cadeau t’attend devant ta porte. Joyeux Noël !', 'bonne');
});
// Ce qui était posé dessus descend.
partie.sur('colis-pris', ({ colis }) => empiler(lieuDe(colis)));
partie.sur('robot', ({ id }) => hud.message(`${nomRobot(id)} est prêt. Il sait quoi faire !`, 'bonne'));
partie.sur('robot-bloque', (detail) => hud.message(blocage(partie, detail)));
partie.sur('allumage', ({ lieu: l, rang, par }) => {
  if (par) {
    rapporter(`${nomRobot(par)} a allumé ${l === 'appart' ? 'un PC' : 'une tour'} ${auLieu(l)}.`, 'bonne');
    return;
  }
  sons.jouer('allumer');
  hud.message('Ton IA tourne et gagne de l’argent.', 'bonne');
  const { position } = vues(l).repere(l, rang, 'boitier', 0);
  particules.etincelles(position.add(new Vector3(0, l === 'appart' ? 0.35 : 1.4, 0.2)), 26);
});
partie.sur('pouvoir', ({ id, niveau }) => {
  sons.jouer('victoire');
  hud.message(niveau > 1 ? `${CONFIG.pouvoirs.liste[id].nom} passe au niveau ${niveau}.` : `${CONFIG.pouvoirs.liste[id].nom} : c’est à toi !`, 'bonne');
});
partie.sur('extinction', () => sons.jouer('eteindre'));
partie.sur('disjoncte', () => {
  sons.jouer('disjoncte');
  coupure = 1.6;
});
partie.sur('electricite', ({ watts, par }) => { if (!par) hud.message(`Installation électrique : ${watts.toLocaleString('fr-FR')} W.`, 'bonne'); });
partie.sur('emplacement', ({ par }) => { if (!par) hud.message('Nouvel emplacement débloqué !', 'bonne'); });
partie.sur('installation', () => sons.jouer('argent'));
partie.sur('lieu-achete', ({ lieu: l, par }) => {
  if (par) return;
  sons.jouer('rideau');
  hud.message(`${CONFIG.lieux[l].nom} : c’est à toi. Tes autres machines continuent de tourner.`, 'bonne');
});
partie.sur('recyclage', ({ valeur, par }) => {
  if (par) return;
  sons.jouer(valeur ? 'argent' : 'poser');
  if (valeur) hud.message(`+${euros(valeur)}`, 'bonne');
});
partie.sur('secours', ({ montant }) => {
  sons.jouer('argent');
  hud.message(`Virement de ta grand-mère : +${euros(montant)}, « pour ton ordinateur ».`, 'bonne');
});
partie.sur('mail', ({ offre }) => {
  // Un robot va y répondre : c'est lui qui préviendra.
  if (partie.robots.signe() && partie.offresPrenables().includes(offre)) return;
  sons.jouer('mail');
  hud.message(`Mail de ${client(offre.client)[0]} : +${euros(offre.paie)}`);
});
partie.sur('contrat-accepte', ({ contrat, par }) => {
  sons.jouer(par ? 'mail' : 'argent');
  if (par) hud.message(`${nomRobot(par)} prend le contrat de ${client(contrat.client)[0]} : +${euros(contrat.paie)}`);
});
partie.sur('contrat-fini', ({ contrat }) => {
  sons.jouer('victoire');
  hud.message(`Contrat terminé pour ${client(contrat.client)[0]} : +${euros(contrat.paie)}`, 'bonne');
});
partie.sur('ia-amelioree', ({ version }) => {
  sons.jouer('victoire');
  hud.message(`Ton IA passe en ${version.nom} : gains ×${String(version.bonus).replace('.', ',')} !`, 'bonne');
});
const prenom = (qui) => CONFIG.investisseurs.liste[qui].nom.split(' ')[0];
partie.sur('investissement', ({ qui, montant, part }) => {
  sons.jouer('victoire');
  hud.message(`${prenom(qui)} investit : +${euros(montant)}, contre ${part} % des gains de ton IA.`, 'bonne');
});
partie.sur('rachat', ({ qui, part }) => {
  sons.jouer('argent');
  hud.message(`Tu as racheté les ${nombre(part)} % de ${prenom(qui)}.`, 'bonne');
});
partie.sur('objectif-atteint', ({ qui, rendu }) => {
  sons.jouer('victoire');
  hud.message(`Objectif atteint ! ${prenom(qui)} te rend ${nombre(rendu)} % de tes gains.`, 'bonne');
});
partie.sur('objectif-manque', ({ qui, part }) => hud.message(`Objectif manqué : ${prenom(qui)} garde ses ${nombre(part)} %. Sans rancune.`));
partie.sur('defi', ({ ids, euros: montant, neurones }) => {
  sons.jouer('victoire');
  const quoi = ids.length > 1 ? `${ids.length} défis déjà réussis` : `Défi réussi, ${DEFIS[ids[0]][0].toLowerCase()}`;
  const lot = [montant && `+${euros(montant)}`, neurones && `${neurones > 1 ? `${neurones} neurones` : 'un neurone'} pour ton IA`].filter(Boolean).join(' et ');
  hud.message(`${quoi} : ${lot}`, 'bonne');
});
partie.sur('bagarre-gagnee', ({ euros: gain }) => {
  sons.jouer('argent');
  hud.message(`Bagarre gagnée : +${euros(gain)}`, 'bonne');
});
partie.sur('etoile', ({ nombre: n, gain, argent }) => {
  sons.jouer('etoile');
  hud.message(`${n > 1 ? `Étoile numéro ${n}` : 'Ta première étoile'} ! Tous tes gains sont multipliés par ${nombre(gain)}, pour toujours.`, 'bonne');
  hud.message(`Tu repars de l’appartement avec ${euros(argent)}.`);
  consigne.attente = 0;
  sauverEnJeu();
});
partie.sur('cerveau', () => sons.jouer('neurone'));
partie.sur('evenement', ({ nom }) => {
  hud.message(EVENEMENTS[nom][0], 'bonne');
  sons.jouer({ buzz: 'victoire', pluie: 'pluie', largage: 'avion' }[nom]);
  if (nom === 'pluie') pluie.tomber();
  if (nom === 'largage') largage.lancer();
  consigne.attente = 0;
});
partie.sur('evenement-fini', ({ nom, attrapes, valeur, contenu }) => {
  if (nom === 'buzz') hud.message('Le buzz retombe : tes gains reprennent leur rythme.');
  if (nom === 'pluie') {
    pluie.finir();
    if (attrapes) hud.message(`${attrapes} billets attrapés : +${euros((valeur / CONFIG.evenements.pluie.billets) * attrapes)}`, 'bonne');
  }
  if (nom === 'largage') {
    largage.finir();
    if (!contenu) hud.message('Quelqu’un est revenu chercher sa caisse. Tant pis !');
  }
  consigne.attente = 0;
});
partie.sur('regal-fini', () => hud.message('Ton petit creux revient : ton IA reprend son rythme normal.'));
partie.sur('nouvelle-partie', () => {
  joueur.placer(DEPART);
  porte.ouverte = false;
});

/* Menu et accueil */

/** Un raccourci par lieu : utile pour voyager, et pour se décoincer. À partir de cinq, seulement chez soi et les voisins : le reste se déplie. */
function listerLieux(tous) {
  const siens = Object.keys(ARRIVEES).filter((id) => partie.etat.lieux[id].achete);
  const voisins = siens.filter((id) => id === 'appart' || (quartierDuLieu(id) === quartier && id !== lieu)).slice(0, 3);
  const liste = tous || siens.length <= 4 ? siens : voisins;
  const longue = liste.length > 5;
  $('menu-lieux').replaceChildren(...liste.map((id) => creer('button', {
    type: 'button',
    texte: longue ? CONFIG.lieux[id].nom : id === 'appart' ? 'Rentrer à l’appart' : `Aller ${CONFIG.lieux[id].au}`,
    clic: () => {
      ouvrirMenu(false);
      voyager(ARRIVEES[id]);
    },
  })), ...(liste.length < siens.length ? [creer('button', { type: 'button', id: 'menu-ailleurs', texte: 'Aller ailleurs', clic: () => listerLieux(true) })] : []));
  // Tous ses lieux à la fois : ils prennent la place des réglages.
  $('menu').classList.toggle('ailleurs', longue);
}

/** note : une phrase à afficher sous le titre, par exemple si la manette s'est éteinte. */
function ouvrirMenu(oui, note = '') {
  if (oui && mode === 'lit') seLever(true);
  if (oui && mode === 'penche') penche.fermer(true);
  if (oui && mode === 'calin') calin.fermer(true);
  if (oui && mode === 'dialogue') entretien.fermer(true);
  if (oui && mode !== 'jeu') return;
  if (oui) {
    listerLieux(false);
    texte($('menu-note'), note);
    cache($('menu-note'), !note);
    cache($('menu-vibrations'), !(manette.branchee || (controles.ecranTactile && navigator.vibrate)));
    libellePlein();
  } else {
    navigation.lacher();
  }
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
const libelleVibrations = () => { $('menu-vibrations').textContent = reglages.vibrations ? 'Vibrations activées' : 'Vibrations coupées'; };
libelleVibrations();
$('menu-vibrations').addEventListener('click', () => {
  reglages.vibrations = !reglages.vibrations;
  manette.vibrations = reglages.vibrations;
  enregistrerReglages(reglages);
  libelleVibrations();
  manette.secouer('fit', controles.mode === 'tactile');
});

/*
 * Plein écran. Safari sur iPhone ne le permet qu'aux jeux posés sur l'écran d'accueil :
 * on explique comment faire, et la partie en cours part dans l'adresse pour ne pas être perdue.
 */
const toutEcran = document.documentElement.requestFullscreen ?? document.documentElement.webkitRequestFullscreen;
const estPlein = () => Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
const surAccueil = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
function libellePlein() {
  const bouton = $('menu-plein');
  cache(bouton, surAccueil || !(toutEcran || controles.ecranTactile));
  bouton.textContent = estPlein() ? 'Quitter le plein écran' : 'Plein écran';
  cache($('menu-plein-aide'), true);
}
$('menu-plein').addEventListener('click', () => {
  if (!toutEcran) {
    sauver();
    history.replaceState(null, '', versAdresse(partie.etat));
    cache($('menu-plein-aide'), false);
    return;
  }
  const fait = estPlein() ? (document.exitFullscreen ?? document.webkitExitFullscreen).call(document) : toutEcran.call(document.documentElement, { navigationUI: 'hide' });
  fait?.catch?.(() => {});
  ouvrirMenu(false);
});

$('menu-vitesse').value = String(reglages.sensibilite);
$('menu-vitesse').addEventListener('input', (e) => {
  reglages.sensibilite = Number(e.target.value);
  controles.sensibilite = reglages.sensibilite;
  enregistrerReglages(reglages);
});
let confirme = false;
$('menu-nouvelle').addEventListener('click', (e) => {
  const bouton = e.currentTarget;
  if (!confirme) {
    confirme = true;
    bouton.textContent = 'Sûr ? Tout sera effacé';
    setTimeout(() => { confirme = false; bouton.textContent = 'Nouvelle partie'; }, 3000);
    return;
  }
  confirme = false;
  bouton.textContent = 'Nouvelle partie';
  partie.recommencer();
  sauver();
  ouvrirMenu(false);
});
// Avant les commandes du jeu (capture) : sinon, la touche E qui vient d'ouvrir un PC le refermerait aussitôt.
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'ordi') quitterOrdi();
    else if (mode === 'menu') ouvrirMenu(false);
    else if (mode === 'penche') penche.fermer();
    else if (mode === 'dialogue') entretien.fermer();
    else if (mode === 'calin') calin.fermer();
  }
  if (e.code === 'KeyE' && mode === 'penche' && penche.actif && !e.repeat) penche.fermer();
  if (e.code === 'KeyM' && ['jeu', 'lit', 'penche', 'dialogue', 'calin'].includes(mode)) ouvrirMenu(true);
}, true);

/* Sauvegarde */

function sauver() {
  const { x, y, z } = joueur.position;
  partie.etat.joueur = { x, y, z, cap: joueur.cap, tangage: joueur.tangage };
  enregistrer(partie.etat);
}
const sauverEnJeu = () => { if (mode !== 'accueil') sauver(); };
// Caché, l'onglet ne bouge plus : il n'écrit plus rien non plus, le jeu est peut-être ouvert dans un autre.
setInterval(() => { if (!document.hidden) sauverEnJeu(); }, CONFIG.sauvegarde.intervalle * 1000);
setInterval(() => { if (mode === 'jeu' && cestNoel()) partie.offrir('sapin', anneeNoel()); }, 6000);
for (const signal of ['commande', 'monte', 'deco', 'machine', 'emplacement', 'electricite', 'contrat-fini', 'ia-amelioree', 'recyclage', 'colis', 'lieu-achete', 'installation', 'investissement', 'rachat', 'regal', 'achat-boutique', 'achat-marche', 'reprise', 'chat', 'calin', 'robot', 'robot-voyage', 'robot-regle', 'robot-achat', 'pouvoir', 'pouvoir-choisi']) partie.sur(signal, sauverEnJeu);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sauverEnJeu();
  else if (depassee()) {
    // De retour, et la partie a avancé ailleurs : on reprend celle-là. Comme à l'accueil, plus rien ne s'écrit d'ici là.
    mode = 'accueil';
    location.reload();
  }
});
addEventListener('pagehide', () => { if (!document.hidden) sauverEnJeu(); });

/* Boucle */

let dernier = performance.now();
let coupure = 0;
let ecranPeint = '';
// Images du bureau arrivées depuis le début : les écrans se repeignent à chacune.
let imagesArrivees = 0;
const imageArrivee = () => { imagesArrivees += 1; };
let compteurPeint = '';
let interieurLisse = 1;
/** Le quartier dont on a relevé les toits, et le cadre du centre-ville : [x0, x1, z0, z1]. */
let releve = null;
const CENTRE = [-92, 66, -32, 32];
const pointReflets = new Vector3();

/** D'où photographier les reflets selon l'endroit où l'on est. */
function pointDeVue(ici) {
  if (ici === 'appart') return pointReflets.set(0, APPART.y + 1.5, -10.3);
  if (COMMERCES[ici]) {
    const { x0, x1, facade, vers } = COMMERCES[ici];
    return pointReflets.set((x0 + x1) / 2, 1.7, facade - vers * 2.7);
  }
  if (HANGARS[ici]) return pointReflets.set(HANGARS[ici].cx, 2.2, (HANGARS[ici].z0 + HANGARS[ici].z1) / 2);
  if (quartier !== 'centre') return pointReflets.copy(joueur.position).setY(joueur.position.y + 2.2);
  return pointReflets.set(joueur.position.x, joueur.position.y + 2.2, Math.max(-5, Math.min(5, joueur.position.z)));
}

function image(maintenant) {
  requestAnimationFrame(image);
  // Écrans tactiles à 120 images par seconde : une sur deux suffit, et le téléphone chauffe moins.
  // Allongé sur le lit, on peut rester longtemps : trente images par seconde.
  if (controles.ecranTactile && maintenant - dernier < (mode === 'lit' && lit.t === 1 ? 25 : 10)) return;
  if (chaud && !moteur.perdu && !enVoyage) animer(maintenant);
}

function animer(maintenant) {
  const brut = Math.max(0, maintenant - dernier) / 1000;
  dernier = maintenant;
  const dt = Math.min(brut, 0.05);
  const vitesse = mode === 'lit' ? CONFIG.lit.vitesse : 1;
  // « Pause » arrête vraiment le temps : gains, contrats et objectifs attendent.
  if (mode !== 'accueil' && mode !== 'menu') partie.avancer(Math.min(brut, CONFIG.temps.rattrapageMax) * vitesse);
  AMBIANCE.uTemps.value += dt * pouvoirs.tempo;

  piloter(dt);
  veille.avancer(brut, mode !== 'accueil', mode === 'lit');
  bouger(dt);
  const { position } = joueur;
  lieu = lieuDe(position);
  const la = mode === 'accueil' ? 'centre' : quartierDe(position);
  const change = la !== quartier && quartiers.pret(la);
  if (change) {
    quartier = la;
    quartiers.entrer(la);
    joueur.pesanteur = QUARTIERS[la].pesanteur ?? 1;
    peser(joueur.pesanteur);
  }
  const loin = quartier !== 'centre';
  const dehors = loin ? quartier : 'rue';
  const abri = mode === 'accueil' || dedans() ? 'appart' : commerceDe(position) ?? (lieu === 'appart' ? dehors : lieu);

  // Porte
  porte.angle += ((porte.ouverte ? -1.75 : 0) - porte.angle) * Math.min(1, dt * 7);
  battant.rotation.y = porte.angle;
  porte.boite.active = !porte.ouverte;
  // Le frigo se referme derrière soi.
  if (frigo.avancer(dt, camera) > 2.5 && frigo.ouvert) actions.frigo();

  cadrer(dt, maintenant);

  // Lumière
  interieurLisse += ((abri === dehors ? 0 : 1) - interieurLisse) * (change ? 1 : Math.min(1, dt * 4));
  // Le relief du quartier où l'on arrive : la pluie et la neige s'arrêtent aux toits.
  if (pret && releve !== quartier) {
    releve = quartier;
    if (!quartiers.climat) meteo.cadrer(loin ? [quartiers.ici.groupe] : Object.values(zones).flat(), QUARTIERS[quartier].cadre ?? CENTRE);
  }
  meteo.regler(partie.etat.heure, quartiers.climat !== null);
  ciel.regler(partie.etat.heure, camera.position, interieurLisse, quartiers.climat);
  ciel.dome.position.copy(camera.position);
  coupure = Math.max(0, coupure - dt);
  const lampe = coupure > 0 ? (Math.sin(coupure * 47) > 0.2 ? 0 : 0.6) : 1;
  lumiere.regler(ciel.radiance, AMBIANCE.uNuit.value, lampe, interieurLisse);
  scene.environmentIntensity = MathUtils.lerp(0.8, 1, interieurLisse);
  // L'œil s'habitue : on ouvre un peu plus en intérieur.
  moteur.rendu.toneMappingExposure = MathUtils.lerp(1.05, 1.3, interieurLisse) * (1 + 0.3 * pouvoirs.eclat);
  // Le laptop couvre tout l'écran : rien à dessiner derrière. Pareil le temps de mesurer la cadence.
  const repos = portable.ouvert || (pret && moteur.cadence === null);
  if (!repos && !change) reflets.avancer({ heure: partie.etat.heure, lieu: abri, point: pointDeVue(abri), cacher: [portables.main], force: !pret });

  visibilite.avancer(camera, abri, porte.angle < -0.01, quartier);
  battant.visible = !loin;
  quartiers.avancer(dt, { ciel: ciel.radiance, nuit: AMBIANCE.uNuit.value, courant: lampe, joueur, camera, lieu, dehors: visibilite.alentours, sons, heure: partie.etat.heure });
  meteo.avancer(mode === 'menu' ? 0 : dt * pouvoirs.tempo, camera.position, { dehors: 1 - interieurLisse, dessiner: !repos && visibilite.alentours, nuit: AMBIANCE.uNuit.value });
  if (abri === 'horizon') partie.etat.capital.vu = true;
  if (abri === 'flottin') partie.etat.pouvoirs.vu = true;
  const boutique = visibilite.montre('composants');
  if (boutique && !repos) refletsBoutique.avancer({ heure: partie.etat.heure, lieu: 'composants', point: pointDeVue('composants'), cacher: [portables.main, etalage.groupe] });
  const { large, facade } = COMMERCES.composants;
  etalage.avancer(dt, { visible: boutique, dedans: abri === 'composants', distance: Math.hypot(position.x - MathUtils.clamp(position.x, ...large), position.z - facade) });
  trouvailles.avancer(dt, camera, visibilite.montre('brocante'));
  bocaux.avancer(dt, camera, { dedans: visibilite.montre('flottin') && Math.hypot(position.x + 21, position.z + 10) < 24, dehors: visibilite.dehors });
  commerces.avancer(dt, joueur, COMMERCES[abri] ? abri : abri === 'rue' ? etalDe(position) : null, entretien.actif ? entretien.qui : null);
  if (mode !== 'jeu') pouvoirs.annuler();
  pouvoirs.avancer(mode === 'menu' ? 0 : dt);
  // Allongé, la rue aussi va deux fois plus vite ; en pause, elle attend. Un gros choc la fige un instant.
  rue.avancer(mode === 'menu' ? 0 : dt * vitesse * pouvoirs.tempo, joueur, camera, { nuit: AMBIANCE.uNuit.value, dehors: visibilite.dehors && !portable.ouvert, dedans: abri !== 'rue', calme: mode !== 'jeu' });
  aLaRue = abri === 'rue';
  bagarre.avancer(mode === 'menu' ? 0 : dt * pouvoirs.tempo, joueur, { dehors: !loin && visibilite.dehors && !portable.ouvert, calme: mode !== 'jeu' || etourdi.actif });
  etourdi.avancer(dt);
  coups.avancer(dt);
  robots3d.avancer(mode === 'menu' ? 0 : dt * pouvoirs.fige, joueur, lieu, camera, { attend: mode !== 'jeu', visiteurs: rue.livreurs.tournees.liste.filter((t) => t.sorti).map((t) => ({ x: t.personne.x, z: t.personne.z, lieu: t.lieu })) });
  gens.avancer(dt * pouvoirs.tempo, camera);
  horloge.avancer(partie.etat.heure, visibilite.dehors);
  const eau = fontaine.avancer(camera, visibilite.dehors);
  sons.fontaine(mode === 'accueil' || abri !== 'rue' ? 0 : Math.max(0, 1 - eau / 24) ** 2);
  noel?.avancer(visibilite.dehors);
  pigeons.avancer(dt * pouvoirs.tempo, joueur, visibilite.dehors, Boolean(partie.main?.repas));
  partie.evenements.rue = Math.hypot(position.x, position.z) < 90;
  pluie.avancer(mode === 'menu' ? 0 : dt, joueur, visibilite.dehors);
  largage.avancer(mode === 'menu' ? 0 : dt, joueur);
  compter(mode === 'menu' ? 0 : dt, abri);

  // Objets, cible et invite
  const { heure, argent, contrats } = partie.etat;
  const textesEcran = { heure: heureTexte(heure), argent: euros(argent), mails: contrats.offres.length, fond: fondDe(heure) };
  const etiquette = [...Object.values(textesEcran), imagesArrivees].join('|');
  machines.avancer(dt, camera);
  if (abri === 'appart') {
    deco3d.avancer(dt, camera);
    etoiles3d.avancer(dt);
  }
  chats.avancer(mode === 'menu' ? 0 : dt * vitesse, { joueur, camera, chezSoi: abri === 'appart', visible: decorAppart.visible && !portable.ouvert, allonge: mode === 'lit' && lit.sens > 0, repas: Boolean(partie.main?.repas) });
  sons.ronronner(calin.actif ? Math.min(1, calin.duree * 0.8) : mode === 'accueil' ? 0 : chats.ronron(camera.position));
  tours.avancer(dt, camera);
  hangars.avancer(dt, camera, { textes: textesEcran, etiquette, imageArrivee }, { quartier, dehors: visibilite.alentours, voit: (id, distance) => visibilite.hangar(id, abri, distance) });
  portables.avancer(dt, joueur, quartier);
  // En changeant de quartier, les reflets se refont d'un seul coup, une fois tout le décor en place.
  if (change && !repos) reflets.avancer({ heure: partie.etat.heure, lieu: abri, point: pointDeVue(abri), cacher: [portables.main], force: true });
  particules.avancer(dt);
  if (mode === 'jeu') {
    choix = interactions.choisir(lieu);
    const { fantome = null } = choix ?? {};
    machines.montrerFantome(fantome?.lieu === 'appart' ? fantome : null);
    deco3d.montrerFantome(fantome?.lieu === 'deco' ? fantome : null);
    tours.montrerFantome(HANGARS[fantome?.lieu] ? fantome : null);
    if (portables.geste) choix = null;
    const { main } = partie;
    portables.viserPose(main && !main.boisson && !main.cable && !fantome && !portables.geste ? viserSol(!main.type && !main.repas) : null);
    hud.invite(choix, portables.geste ? '' : main ? (main.boisson || main.deco ? 'Ranger' : 'Poser') : choix?.second?.court ?? '');
    hud.pouvoir(pouvoirs.affiche);
    hud.coups({
      la: !etourdi.actif && (robots3d.pres(joueur, 4.5) || (aLaRue && (bagarre.pres(joueur, 4.5) || bagarre.voiture(joueur, 2.4) !== null))),
      proche: robots3d.aPortee(joueur) !== null || (aLaRue && (bagarre.aPortee(joueur) !== null || bagarre.voiture(joueur) !== null)),
      mains: main !== null,
    });
    consigne.attente -= dt;
    if (consigne.attente <= 0) Object.assign(consigne, (pouvoirs.conseil && { phrase: pouvoirs.conseil, cible: null }) ?? aSaisir() ?? guide(partie, lieu, { porteOuverte: porte.ouverte, dedans: dedans(), quartier }), { attente: 0.2 });
    hud.objectif(consigne.phrase);
    hud.repere(consigne.cible, camera, position);
  } else if (mode === 'penche') {
    choix = null;
    portables.viserPose(null);
    deco3d.montrerFantome(null);
    tours.montrerFantome(null);
    penche.avancer();
    hud.invite(null);
    hud.objectif(penche.actif ? penche.phrase : '');
    hud.repere(null, camera, position);
  } else if (mode === 'calin') {
    choix = calin.actif && calin.t === 1 ? { ok: true, texte: 'Arrêter', court: 'Arrêter', agir: () => calin.fermer() } : null;
    hud.invite(choix);
    hud.objectif('');
    hud.repere(null, camera, position);
  } else if (mode === 'lit') {
    choix = lit.sens > 0 && lit.t > 0.6 ? { ok: true, texte: 'Te lever', court: 'Te lever', agir: () => seLever() } : null;
    hud.invite(choix);
    hud.objectif('');
    hud.repere(null, camera, position);
  } else {
    machines.montrerFantome(null);
    deco3d.montrerFantome(null);
    tours.montrerFantome(null);
    portables.viserPose(null);
    hud.invite(null);
    hud.repere(null, camera, position);
  }
  rendreParole(dt);
  hud.chiffres(partie, lieu, dt, vitesse);
  portable.rendre();

  // Écran du laptop et compteur de l'appartement
  if (etiquette !== ecranPeint) {
    ecranPeint = etiquette;
    mobilier.peindreEcran(laptop.userData, textesEcran, imageArrivee);
  }
  const charge = `${partie.charge('appart')}/${partie.capacite('appart')}`;
  if (charge !== compteurPeint) {
    compteurPeint = charge;
    mobilier.peindreCompteur(tableau.userData, partie.charge('appart'), partie.capacite('appart'));
  }
  ronronner();
  const ecoute = mode === 'accueil' || loin ? 0 : abri === 'rue' ? 1 : visibilite.dehors ? 0.3 : 0.16;
  sons.exterieur(ecoute, AMBIANCE.uNuit.value, dt);
  metro.avancer(dt * pouvoirs.tempo, { champ: visibilite.champ, dehors: visibilite.dehors, position, nuit: AMBIANCE.uNuit.value, ecoute });

  if (repos) {
    moteur.reposer(brut);
    return;
  }
  moteur.mainVisible = (portables.tient || coups.actif !== null || pouvoirs.mainVisible) && (mode === 'jeu' || mode === 'penche');
  moteur.dessiner();
  if (mode !== 'accueil') moteur.surveiller(brut);
}

/** Ce que le joueur fait de ses jambes et de ses nuits, pour les défis. */
const chemin = { x: 0, z: 0, reste: 0, sieste: 0 };
function compter(dt, abri) {
  const { x, z } = joueur.position;
  const d = Math.hypot(x - chemin.x, z - chemin.z);
  Object.assign(chemin, { x, z });
  // Un voyage n'est pas une promenade.
  if (d < 1.5) chemin.reste += d;
  if (chemin.reste >= 1) {
    partie.compter('pas', Math.floor(chemin.reste));
    chemin.reste %= 1;
  }
  if (mode === 'lit' && lit.sens > 0) chemin.sieste += dt;
  if (chemin.sieste >= 1) {
    partie.compter('sieste');
    chemin.sieste -= 1;
  }
  if (abri === 'rue' && mode === 'jeu' && !partie.etat.compteurs.nuit && Math.floor(partie.etat.heure % 24) === 3) partie.compter('nuit');
}

function bouger(dt) {
  const commandes = controles.lire(dt, manette, choix?.ok ? 0.68 : 1);
  if (mode === 'lit') {
    if (lit.sens < 0) return;
    if (lit.t === 1) joueur.tourner(commandes.dCap, commandes.dTangage);
    // Vouloir marcher ou sauter, c'est vouloir se lever.
    if (lit.t > 0.6 && (commandes.saut || Math.hypot(commandes.avant, commandes.cote) > 0.6)) seLever();
    return;
  }
  if (mode === 'calin') {
    // Repartir, c'est arrêter les caresses. Glisser le doigt, c'est caresser plus fort.
    if (calin.actif && calin.t === 1 && (commandes.saut || Math.hypot(commandes.avant, commandes.cote) > 0.6)) calin.fermer();
    return;
  }
  if (mode !== 'jeu') {
    if (!pouvoirs.deplacer(dt, null)) joueur.avancer(dt, {});
    return;
  }
  joueur.tourner(commandes.dCap, commandes.dTangage);
  if (!pouvoirs.deplacer(dt, commandes)) marcher(dt, commandes);
  // Au bout du décor, on dit pourquoi on ne passe pas, sans insister.
  if (joueur.limite && AMBIANCE.uTemps.value > rappel) {
    rappel = AMBIANCE.uTemps.value + 10;
    hud.message(joueur.limite);
  }
  if (joueur.position.y < -3) joueur.placer(arriveeDans(quartier));
}

function marcher(dt, commandes) {
  const avant = Math.floor(joueur.pas * 2);
  forme = Math.max(0, forme - dt);
  joueur.avancer(dt, etourdi.actif ? {} : { ...commandes, elan: (forme > 0 ? CONFIG.boissons.elan : 1) * pouvoirs.elan });
  if (Math.floor(joueur.pas * 2) !== avant && joueur.auSol) sons.jouer('pas');
  if (joueur.aSaute) {
    sons.jouer('saut');
    partie.compter('saut');
  }
  joueur.aSaute = false;
  if (joueur.atterrit) sons.jouer('atterrir');
}

function cadrer(dt, maintenant) {
  if (mode === 'accueil') {
    const t = maintenant / 1000;
    camera.position.set(1.7 + Math.sin(t * 0.11) * 0.35, APPART.y + 1.62, -11 + Math.cos(t * 0.09) * 0.25);
    camera.rotation.set(-0.05 + Math.sin(t * 0.13) * 0.012, Math.PI - 0.58 + Math.sin(t * 0.1) * 0.07, 0);
  } else if (mode === 'lit') {
    cadrerLit(dt);
  } else if (mode === 'penche') {
    penche.cadrer(dt);
  } else if (mode === 'calin') {
    calin.cadrer(dt);
  } else if (mode === 'dialogue') {
    entretien.cadrer(dt);
  } else if (zoom.actif) {
    zoom.t = Math.min(1, zoom.t + dt * 2.8);
    const k = zoom.t * zoom.t * (3 - 2 * zoom.t);
    camera.position.lerpVectors(zoom.de, zoom.versP, k);
    camera.quaternion.slerpQuaternions(zoom.deQ, zoom.versQ, k);
  } else {
    camera.position.copy(joueur.yeux);
    camera.rotation.set(Math.min(1.5, joueur.tangage + portables.tete + coups.secousse), Math.PI + joueur.cap, 0);
    if (mode === 'jeu') pouvoirs.cadrer(camera, moteur.champ);
    etourdi.cadrer(camera, joueur.position.y);
  }
  camera.updateMatrixWorld();
}

/** Ronron des machines selon leur nombre et leur distance. */
function ronronner() {
  const allumees = partie.machines(lieu).filter((m) => m.marche).length;
  if (!allumees) {
    sons.ambiance(0, 0);
    return;
  }
  const { x, z } = joueur.position;
  if (lieu === 'appart') {
    sons.ambiance((Math.min(1, 0.35 + allumees * 0.2) * (dedans() ? 1 : 0.15)) / (1 + Math.hypot(x - 1, z + 13) * 0.35), allumees);
  } else {
    sons.ambiance(Math.min(1, 0.45 + allumees * 0.08), 3 + allumees * 0.4);
  }
}

/* Démarrage */

/** chaud : la carte graphique est prête. pret : la première image est faite, on peut jouer. */
let chaud = false;
let pret = false;
const avancement = (part) => { $('charge').style.width = `${Math.round(part * 100)}%`; };
gestionnaire.onProgress = (_, fait, total) => avancement((fait / total) * 0.6);
gestionnaire.onLoad = async () => {
  gestionnaire.onLoad = null;
  alleger([...Object.values(zones).flat(), ...ombres]);
  const point = new BoxGeometry(0.01, 0.01, 0.01);
  point.setAttribute('color', point.attributes.normal.clone());
  const echantillons = [...Object.values(matieres), invisible, new MeshStandardMaterial()].map((m) => new Mesh(point, m));
  try {
    // La partie s'est arrêtée loin de chez soi : on construit aussi ce quartier-là.
    await quartiers.preparer(quartierDe(joueur.position));
    joueur.degager();
    await echauffer({ moteur, scene, reflets, echantillons: [...echantillons, ...tours.echantillons(point), ...trouvailles.echantillons(point, matieres)], avancer: (t) => avancement(0.6 + t * 0.4) });
    moteur.ombrer();
  } catch (e) {
    console.warn(`Préparation incomplète : ${e.message}`);
  }
  chaud = true;
  dernier = performance.now();
  animer(dernier);
  pret = true;
  document.body.classList.add('pret');
  $('jouer').disabled = false;
  $('jouer').firstElementChild.textContent = partie.etat.temps > 1 ? 'Continuer' : 'Jouer';
};
// Les textes peints dans le décor attendent leur police.
document.fonts?.ready.then(() => {
  imageArrivee();
  hangars.repeindre();
  machines.toutRafraichir();
  tours.toutRafraichir();
});

/* Si le téléphone reprend la carte graphique, on sauve et on recharge la page dès qu'on la regarde. */
moteur.surPerte = () => {
  sauverEnJeu();
  const recharger = () => {
    if (document.hidden) document.addEventListener('visibilitychange', recharger, { once: true });
    else setTimeout(() => location.reload(), 1200);
  };
  recharger();
};

$('jouer').addEventListener('click', () => {
  mode = 'jeu';
  document.body.dataset.ecran = 'jeu';
  $('accueil').hidden = true;
  controles.activer(true);
  navigation.lacher();
  if (controles.mode === 'clavier') $('jeu').requestPointerLock?.()?.catch?.(() => {});
  // Safari n'autorise le son qu'après un doigt sur l'écran : un bouton de manette ne compte pas.
  setTimeout(() => { if (controles.mode === 'manette' && !sons.pret && !reglages.muet) hud.message('Touche l’écran une fois pour avoir le son.'); }, 1500);
});
presenterCommandes();
requestAnimationFrame(image);
