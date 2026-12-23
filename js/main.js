import { BoxGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from './lib/three.js';
import { CONFIG } from './config.js';
import { Partie } from './logique/partie.js';
import { manquantes } from './logique/machines.js';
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
import { Tours3D } from './monde/tours3d.js';
import { Hangars3D } from './monde/hangars3d.js';
import { Portables3D } from './monde/portables3d.js';
import { Particules } from './monde/particules.js';
import { Reflets } from './monde/reflets.js';
import { Lumiere } from './monde/lumiere.js';
import { Visibilite } from './monde/visibilite.js';
import { APPART, ARRIVEES, dansAppart, DEPART, EMPLACEMENTS, HANGARS, lieuDe, LIVRAISONS, OBJETS, PORTE } from './monde/plan.js';
import { Collisions, Joueur } from './jeu/joueur.js';
import { Controles } from './jeu/controles.js';
import { Interactions } from './jeu/interactions.js';
import { guide } from './jeu/guide.js';
import { creerHud } from './ui/hud.js';
import { creerPortable } from './ui/portable.js';
import { $, creer, euros, heureTexte } from './ui/dom.js';
import { client } from './textes.js';
import { Sons } from './son.js';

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
const zones = constructeur.terminer();
for (const maillages of Object.values(zones)) {
  for (const m of maillages) {
    // Seuls les feuillages projettent leur propre ombre ; le reste passe par les silhouettes.
    m.castShadow = m.name.endsWith('/feuillage');
    scene.add(m);
  }
}
for (const ombre of constructeur.terminerOmbres()) {
  ombre.layers.set(2);
  scene.add(ombre);
}
const ciel = new Ciel(scene);
for (const source of [ciel.soleil, ciel.ambiant]) source.layers.enable(1);
ciel.soleil.layers.enable(2);
// Objets de l'appartement qu'on peut cacher d'un coup
const decorAppart = new Group();
scene.add(decorAppart);
const visibilite = new Visibilite(zones, decorAppart);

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

const porte = {
  ouverte: false,
  angle: 0,
  boite: collisions.mobile({ x0: PORTE.x - 0.02, x1: PORTE.x + 0.14, y0: APPART.y, y1: APPART.y + 2.1, z0: PORTE.de, z1: PORTE.a, active: true }),
};

const invisible = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const machines = new Machines3D(scene, partie, matieres, { ...box.userData, cube: new BoxGeometry(1, 1, 1), ombre: invisible }, decorAppart);
const tours = new Tours3D(scene, partie, matieres, collisions);
const hangars = new Hangars3D(scene, partie, zones, tours, collisions);
/** Qui dessine les machines de ce lieu ? */
const vues = (lieu) => (lieu === 'appart' ? machines : tours);
const portables = new Portables3D(scene, camera, partie);
const particules = new Particules(scene);
const reflets = new Reflets(moteur, scene);

/* Joueur */

const joueur = new Joueur(collisions, partie.etat.joueur ?? DEPART);
let lieu = lieuDe(joueur.position);
let mode = 'accueil';
let choix = null;
const dedans = () => dansAppart(joueur.position);

const agir = () => {
  if (mode === 'jeu' && choix?.agir) choix.agir();
};

const poser = () => {
  if (mode !== 'jeu') return;
  const { main } = partie;
  if (!main) {
    choix?.eteindre?.();
    return;
  }
  const p = devant(main.colis || main.pc ? 0.9 : 0.8);
  partie.viderMain();
  if (main.colis || main.pc) partie.poserColis(main.colis ?? [{ pc: main.pc }], p);
  else if (!main.cable) partie.poserPiece(main, p);
  sons.jouer('poser');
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
  const { x: jx, y: jy, z: jz } = joueur.position;
  for (let r = distance; r > 0.25; r -= 0.12) {
    const x = jx + d.x * r;
    const z = jz + d.z * r;
    if (collisions.coupe(new Vector3(jx, jy + 1.1, jz), new Vector3(x + d.x * 0.25, jy + 1.1, z + d.z * 0.25), 0)) continue;
    const y = collisions.sol(x, z, jy + 1.05, 0.12);
    if (y !== null && y > jy - 1) return { x, y, z, cap: joueur.cap + Math.PI };
  }
  return { x: jx, y: jy, z: jz, cap: joueur.cap + Math.PI };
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

const actions = {
  ordi: (l) => entrerOrdi(l === 'appart' ? laptop : hangars.vues.get(l).ordi),
  porte: () => {
    porte.ouverte = !porte.ouverte;
    sons.jouer('porte');
  },
  prendreColis: avecSon('prendre', (id) => partie.prendreColis(id)),
  prendrePiece: avecSon('prendre', (id) => partie.prendrePiece(id)),
  prendreCable: avecSon('prendre', (cable) => partie.prendreCable(cable)),
  debloquer: avecSon('victoire', (l, r) => partie.debloquer(l, r)),
  electricite: avecSon('victoire', (l) => partie.ameliorerElectricite(l)),
  brancher: avecSon('cable', (l, r) => partie.brancher(l, r)),
  acheterLieu: avecSon('victoire', (id) => partie.acheterLieu(id)),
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
    const fait = partie.monter(l, r);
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
    const y = collisions.sol(point.x, point.z, p.y + 1.1, 0.1) ?? p.y;
    partie.poserPiece(article, { x: point.x, y: Math.max(y, p.y), z: point.z, cap: joueur.cap + Math.PI });
  });
}

/** Après un FIT, ce qui vient ensuite sur la même machine arrive en main si c'est tout près. */
function enchainer(l, r) {
  if (partie.main) return;
  const { machine } = partie.emplacement(l, r);
  if (!machine) return;
  const ensuite = (action) => setTimeout(() => { if (!partie.main && mode === 'jeu') action(); }, 260);
  // Un câble branché : le second vient tout seul.
  const cable = ['courant', 'reseau'].find((c) => !machine[c]);
  if (machine.genre === 'pc' && cable && (machine.courant || machine.reseau)) {
    ensuite(() => actions.prendreCable(cable));
    return;
  }
  const place = EMPLACEMENTS[l][r];
  const portee = l === 'appart' ? 5.5 : 8;
  const proches = partie.etat.pieces.filter((p) => Math.hypot(p.x - place.x, p.z - place.z) < portee && partie.verifier(l, r, null, p).ok);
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

const interactions = new Interactions({ partie, joueur, collisions, portables, porte, actions });

/* Laptop et bornes */

const portable = creerPortable(partie, {
  lieu: () => lieu,
  surFermer: () => quitterOrdi(),
  surPartir: (l) => {
    quitterOrdi();
    voyager(l);
  },
});

/** Changement de lieu instantané, sous un court fondu au noir. */
function voyager(l) {
  $('voile').classList.add('ferme');
  setTimeout(() => {
    joueur.placer(ARRIVEES[l]);
    porte.ouverte = false;
    sauverEnJeu();
    $('voile').classList.remove('ferme');
  }, 220);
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
  partie.poserColis(articles, { x: p.x + (n % 2) * p.dx, y: p.y + Math.floor(n / 2) * 0.5, z: p.z + (n % 2) * p.dz, cap: (p.cap ?? 0) - 0.15 + n * 0.2 });
  sons.jouer('sonnette');
  hud.message(l === 'appart' ? 'Ding dong ! Ton colis est à la porte.' : `Colis arrivé : ${CONFIG.lieux[l].nom.toLowerCase()}.`, 'bonne');
});
partie.sur('allumage', ({ lieu: l, rang }) => {
  sons.jouer('allumer');
  hud.message('Ton IA tourne et gagne de l’argent.', 'bonne');
  const { position } = vues(l).repere(l, rang, 'boitier', 0);
  particules.etincelles(position.add(new Vector3(0, l === 'appart' ? 0.35 : 1.4, 0.2)), 26);
});
partie.sur('extinction', () => sons.jouer('eteindre'));
partie.sur('disjoncte', () => {
  sons.jouer('disjoncte');
  coupure = 1.6;
});
partie.sur('electricite', ({ watts }) => hud.message(`Installation électrique : ${watts.toLocaleString('fr-FR')} W.`, 'bonne'));
partie.sur('emplacement', () => hud.message('Nouvel emplacement débloqué !', 'bonne'));
partie.sur('installation', () => sons.jouer('argent'));
partie.sur('lieu-achete', ({ lieu: l }) => {
  sons.jouer('rideau');
  hud.message(`${CONFIG.lieux[l].nom} : c’est à toi. Tes autres machines continuent de tourner.`, 'bonne');
});
partie.sur('recyclage', ({ valeur }) => {
  sons.jouer(valeur ? 'argent' : 'poser');
  if (valeur) hud.message(`+${euros(valeur)}`, 'bonne');
});
partie.sur('secours', ({ montant }) => {
  sons.jouer('argent');
  hud.message(`Virement de ta grand-mère : +${euros(montant)}, « pour ton ordinateur ».`, 'bonne');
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
  porte.ouverte = false;
});

/* Menu et accueil */

function ouvrirMenu(oui) {
  if (oui && mode !== 'jeu') return;
  // Un raccourci par lieu : utile pour voyager, et pour se décoincer.
  if (oui) {
    $('menu-lieux').replaceChildren(...Object.keys(ARRIVEES).filter((id) => partie.etat.lieux[id].achete).map((id) => creer('button', {
      type: 'button',
      texte: id === 'appart' ? 'Rentrer à l’appart' : `Aller au ${CONFIG.lieux[id].nom.toLowerCase()}`,
      clic: () => {
        ouvrirMenu(false);
        voyager(id);
      },
    })));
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
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'ordi') quitterOrdi();
    else if (mode === 'menu') ouvrirMenu(false);
  }
  if (e.code === 'KeyM' && mode === 'jeu') ouvrirMenu(true);
});

/* Sauvegarde */

function sauver() {
  const { x, y, z } = joueur.position;
  partie.etat.joueur = { x, y, z, cap: joueur.cap, tangage: joueur.tangage };
  enregistrer(partie.etat);
}
const sauverEnJeu = () => { if (mode !== 'accueil') sauver(); };
setInterval(sauverEnJeu, CONFIG.sauvegarde.intervalle * 1000);
for (const signal of ['commande', 'monte', 'machine', 'emplacement', 'electricite', 'contrat-fini', 'ia-amelioree', 'recyclage', 'colis', 'lieu-achete', 'installation']) partie.sur(signal, sauverEnJeu);
document.addEventListener('visibilitychange', () => { if (document.hidden) sauverEnJeu(); });
addEventListener('pagehide', sauverEnJeu);

/* Boucle */

let dernier = performance.now();
let coupure = 0;
let ecranPeint = '';
let compteurPeint = '';
let interieurLisse = 1;
const pointReflets = new Vector3();

/** D'où photographier les reflets selon l'endroit où l'on est. */
function pointDeVue(ici) {
  if (ici === 'appart') return pointReflets.set(0, APPART.y + 1.5, -10.3);
  if (HANGARS[ici]) return pointReflets.set(HANGARS[ici].cx, 2.2, (HANGARS[ici].z0 + HANGARS[ici].z1) / 2);
  return pointReflets.set(joueur.position.x, joueur.position.y + 2.2, Math.max(-5, Math.min(5, joueur.position.z)));
}

function image(maintenant) {
  requestAnimationFrame(image);
  // Écrans tactiles à 120 images par seconde : une sur deux suffit, et le téléphone chauffe moins.
  if (controles.tactile && maintenant - dernier < 10) return;
  const brut = Math.max(0, maintenant - dernier) / 1000;
  dernier = maintenant;
  const dt = Math.min(brut, 0.05);
  if (mode !== 'accueil') partie.avancer(Math.min(brut, CONFIG.temps.rattrapageMax));
  AMBIANCE.uTemps.value += dt;

  bouger(dt);
  const { position } = joueur;
  lieu = lieuDe(position);
  const abri = mode === 'accueil' || dedans() ? 'appart' : lieu === 'appart' ? 'rue' : lieu;

  // Porte
  porte.angle += ((porte.ouverte ? -1.75 : 0) - porte.angle) * Math.min(1, dt * 7);
  battant.rotation.y = porte.angle;
  porte.boite.active = !porte.ouverte;

  cadrer(dt, maintenant);

  // Lumière
  interieurLisse += ((abri === 'rue' ? 0 : 1) - interieurLisse) * Math.min(1, dt * 4);
  ciel.regler(partie.etat.heure, camera.position, interieurLisse);
  ciel.dome.position.copy(camera.position);
  coupure = Math.max(0, coupure - dt);
  const lampe = coupure > 0 ? (Math.sin(coupure * 47) > 0.2 ? 0 : 0.6) : 1;
  lumiere.regler(ciel.radiance, AMBIANCE.uNuit.value, lampe, interieurLisse);
  scene.environmentIntensity = MathUtils.lerp(0.8, 1, interieurLisse);
  // L'œil s'habitue : on ouvre un peu plus en intérieur.
  moteur.rendu.toneMappingExposure = MathUtils.lerp(1.05, 1.3, interieurLisse);
  // Le laptop couvre tout l'écran : rien à dessiner derrière. Pareil le temps de mesurer la cadence.
  const repos = portable.ouvert || (!aChauffer && moteur.cadence === null);
  if (!repos) reflets.avancer({ heure: partie.etat.heure, lieu: abri, point: pointDeVue(abri), cacher: [portables.main] });

  visibilite.avancer(camera, abri, porte.angle < -0.01);

  // Objets, cible et invite
  const { heure, argent, contrats } = partie.etat;
  const textesEcran = [heureTexte(heure), euros(argent), contrats.offres.length];
  machines.avancer(dt, camera);
  tours.avancer(dt, camera);
  hangars.avancer(dt, camera, textesEcran, (id, distance) => visibilite.hangar(id, abri, distance));
  portables.avancer(dt, joueur);
  particules.avancer(dt);
  if (mode === 'jeu') {
    choix = interactions.choisir(lieu);
    const { fantome = null } = choix ?? {};
    machines.montrerFantome(fantome?.lieu === 'appart' ? fantome : null);
    tours.montrerFantome(fantome && fantome.lieu !== 'appart' ? fantome : null);
    hud.invite(choix, partie.main !== null || Boolean(choix?.eteindre), partie.main !== null);
    const but = guide(partie, lieu, { porteOuverte: porte.ouverte, dedans: dedans() });
    hud.objectif(but.phrase);
    hud.repere(but.cible, camera, position);
  } else {
    machines.montrerFantome(null);
    tours.montrerFantome(null);
    hud.invite(null, false);
    hud.repere(null, camera, position);
  }
  hud.chiffres(partie, lieu, dt);
  portable.rendre();

  // Écran du laptop et compteur de l'appartement
  const etiquette = textesEcran.join('|');
  if (etiquette !== ecranPeint) {
    ecranPeint = etiquette;
    mobilier.peindreEcran(laptop.userData, { heure: textesEcran[0], argent: textesEcran[1], mails: textesEcran[2] });
  }
  const charge = `${partie.charge('appart')}/${partie.capacite('appart')}`;
  if (charge !== compteurPeint) {
    compteurPeint = charge;
    mobilier.peindreCompteur(tableau.userData, partie.charge('appart'), partie.capacite('appart'));
  }
  ronronner();
  sons.exterieur(mode === 'accueil' ? 0 : abri === 'rue' ? 1 : visibilite.dehors ? 0.3 : 0.16, AMBIANCE.uNuit.value, dt);

  if (repos) {
    moteur.reposer(brut);
    return;
  }
  moteur.mainVisible = portables.tient && mode === 'jeu';
  moteur.dessiner();
  if (aChauffer && scene.environment && document.body.classList.contains('pret')) {
    aChauffer = false;
    echauffer();
  } else if (mode !== 'accueil') {
    moteur.surveiller(brut);
  }
}

function bouger(dt) {
  const commandes = controles.lire();
  if (mode !== 'jeu') {
    joueur.avancer(dt, {});
    return;
  }
  joueur.tourner(commandes.dCap, commandes.dTangage);
  const avant = Math.floor(joueur.pas * 2);
  joueur.avancer(dt, commandes);
  if (Math.floor(joueur.pas * 2) !== avant && joueur.auSol) sons.jouer('pas');
  if (joueur.aSaute) sons.jouer('saut');
  joueur.aSaute = false;
  if (joueur.position.y < -3) joueur.placer(DEPART);
  if (joueur.atterrit) sons.jouer('atterrir');
}

function cadrer(dt, maintenant) {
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

gestionnaire.onProgress = (_, fait, total) => { $('charge').style.width = `${Math.round((fait / total) * 100)}%`; };
gestionnaire.onLoad = () => {
  document.body.classList.add('pret');
  $('jouer').disabled = false;
  $('jouer').firstElementChild.textContent = partie.etat.temps > 1 ? 'Continuer' : 'Jouer';
};
// Les textes peints dans le décor attendent leur police, les écrans leurs images.
document.fonts?.ready.then(() => {
  hangars.repeindre();
  machines.toutRafraichir();
  tours.toutRafraichir();
});
mobilier.chargerBureau().then(() => {
  ecranPeint = '';
  hangars.repeindre();
}, () => {});

/** Prépare d'avance tous les programmes de la carte graphique : pas d'à-coup en découvrant un lieu. */
function echauffer() {
  const groupe = new Group();
  const point = new BoxGeometry(0.01, 0.01, 0.01);
  for (const m of [...Object.values(matieres), invisible, new MeshStandardMaterial()]) groupe.add(new Mesh(point, m));
  groupe.add(...tours.echantillons(point));
  groupe.visible = false;
  scene.add(groupe);
  // Une fois pour l'écran, une fois pour la photo des reflets (qui se prend sans reflets).
  const { rendu } = moteur;
  const { environment } = scene;
  rendu.compile(scene, camera);
  rendu.setRenderTarget(reflets.cible);
  scene.environment = null;
  rendu.compile(scene, camera);
  scene.environment = environment;
  rendu.setRenderTarget(null);
  groupe.removeFromParent();
}
let aChauffer = true;
$('jouer').addEventListener('click', () => {
  mode = 'jeu';
  document.body.dataset.ecran = 'jeu';
  $('accueil').hidden = true;
  controles.activer(true);
  if (!controles.tactile) $('jeu').requestPointerLock?.()?.catch?.(() => {});
});
requestAnimationFrame(image);
