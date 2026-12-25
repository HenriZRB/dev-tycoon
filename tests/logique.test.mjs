// Règles du jeu, sans affichage : node --test tests/logique.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { allure, nouveauPC, pieceManquante, puissance, temperature, watts } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';
import { Pitch } from '../js/jeu/pitch.js';
import { guide } from '../js/jeu/guide.js';
import { caser } from '../js/jeu/placement.js';
import { COMMERCES, EMPLACEMENTS, LIVRAISONS } from '../js/monde/plan.js';
import { anneeNoel, cestNoel } from '../js/saison.js';
import { charger, depassee, enregistrer } from '../js/sauvegarde.js';
import { GAMMES } from '../js/textes.js';

/** Hasard reproductible. */
const alea = (graine) => () => {
  graine = (graine * 1664525 + 1013904223) >>> 0;
  return graine / 4294967296;
};

function nouvelle(argent = CONFIG.depart.argent) {
  const partie = new Partie({ alea: alea(7) });
  partie.etat.argent = argent;
  // Leurs récompenses fausseraient les comptes : les défis ont leurs propres tests.
  partie.etat.defis = Object.keys(CONFIG.defis);
  partie.livrees = [];
  partie.refus = [];
  partie.sur('livraison', ({ articles }) => partie.livrees.push(...articles));
  partie.sur('refus', ({ raison }) => partie.refus.push(raison));
  return partie;
}

const tenir = (partie, objet) => { partie.etat.main = objet && { qte: 1, ...objet }; };

function monterPack(partie, id, rang) {
  const pack = CONFIG.packs.find((p) => p.id === id);
  for (const type of CONFIG.montage) {
    tenir(partie, { type, niveau: pack.pieces[type] });
    assert.ok(partie.monter('appart', rang), `${type} doit s’emboîter`);
  }
  for (const cable of ['courant', 'reseau']) {
    partie.etat.main = null;
    assert.ok(partie.prendreCable(cable));
    assert.ok(partie.monter('appart', rang));
  }
}

test('l’argent de départ suffit pour le premier PC', () => {
  const partie = nouvelle();
  assert.ok(partie.prixPack(CONFIG.packs[0]) <= CONFIG.depart.argent);
  assert.ok(partie.commanderPack('appart', CONFIG.packs[0], false));
  assert.ok(partie.etat.argent >= 0);
});

test('la commande arrive après le délai, avec les bonnes pièces', () => {
  const partie = nouvelle();
  partie.commanderPack('appart', CONFIG.packs[0], false);
  partie.avancer(CONFIG.livraison.delai - 0.5);
  assert.equal(partie.livrees.length, 0);
  partie.avancer(1);
  assert.deepEqual(partie.livrees.map((a) => a.type), CONFIG.montage);
});

test('montage complet, câbles, allumage et premiers gains', () => {
  const partie = nouvelle();
  monterPack(partie, 'debutant', 0);
  const { machine } = partie.emplacement('appart', 0);
  assert.equal(pieceManquante(machine), null);
  assert.ok(partie.allumer('appart', 0));
  assert.equal(partie.puissance(), 10);
  const avant = partie.etat.argent;
  partie.avancer(4);
  assert.ok(Math.abs(partie.etat.argent - avant - partie.revenuPlein() * 4) < 1e-6);
});

test('une pièce refuse de se monter sans son support', () => {
  const partie = nouvelle();
  tenir(partie, { type: 'processeur', niveau: 0 });
  assert.equal(partie.monter('appart', 0), false);
  tenir(partie, { type: 'boitier', niveau: 0 });
  partie.monter('appart', 0);
  tenir(partie, { type: 'processeur', niveau: 0 });
  assert.equal(partie.monter('appart', 0), false);
  assert.match(partie.refus.at(-1), /carte mère/);
  assert.equal(partie.etat.main.type, 'processeur', 'la pièce reste en main');
});

test('sans câble, le PC ne s’allume pas', () => {
  const partie = nouvelle();
  const pack = CONFIG.packs[0];
  for (const type of CONFIG.montage) {
    tenir(partie, { type, niveau: pack.pieces[type] });
    partie.monter('appart', 0);
  }
  assert.equal(partie.allumer('appart', 0), false);
});

test('une meilleure carte remplace l’ancienne, qui revient en main', () => {
  const partie = nouvelle();
  monterPack(partie, 'debutant', 0);
  partie.allumer('appart', 0);
  tenir(partie, { type: 'carteGraphique', niveau: 2 });
  assert.ok(partie.monter('appart', 0));
  assert.deepEqual(partie.etat.main, { type: 'carteGraphique', niveau: 0, qte: 1 });
  assert.equal(partie.puissance(), CONFIG.pieces.carteGraphique.modeles[2].tf);
  assert.equal(partie.emplacement('appart', 0).machine.marche, true, 'le PC reste allumé');
  const valeur = partie.valeurReprise();
  assert.equal(valeur, Math.floor(CONFIG.pieces.carteGraphique.modeles[0].prix * CONFIG.reprise));
});

test('l’alimentation limite les grosses cartes', () => {
  const partie = nouvelle();
  monterPack(partie, 'debutant', 0);
  tenir(partie, { type: 'carteGraphique', niveau: 4 });
  assert.equal(partie.monter('appart', 0), false);
  assert.match(partie.refus.at(-1), /Alimentation trop faible/);
});

test('la maison disjoncte au-delà de sa puissance, puis tient après amélioration', () => {
  const partie = nouvelle(1e6);
  let disjonctions = 0;
  partie.sur('disjoncte', () => { disjonctions += 1; });
  for (let rang = 1; rang < 4; rang += 1) assert.ok(partie.debloquer('appart', rang));
  monterPack(partie, 'monstre', 0);
  monterPack(partie, 'monstre', 1);
  assert.ok(partie.allumer('appart', 0));
  assert.equal(partie.allumer('appart', 1), false);
  assert.equal(disjonctions, 1);
  assert.ok(partie.ameliorerElectricite('appart'));
  assert.ok(partie.allumer('appart', 1));
  assert.ok(partie.charge('appart') <= partie.capacite('appart'));
});

test('ce qui s’arrête ou se revend tout seul se dit', () => {
  const partie = nouvelle(1e9);
  const signaux = [];
  for (const nom of ['disjoncte', 'recyclage']) partie.sur(nom, (detail) => signaux.push([nom, detail]));
  partie.acheterLieu('petitHangar');
  partie.installerTour('petitHangar', CONFIG.packsTour[0]);
  const { machine } = partie.emplacement('petitHangar', 0);
  machine.niveau = 2;
  machine.palettes[3].gpu = [];
  partie.eteindre('petitHangar', 0);
  assert.ok(partie.allumer('petitHangar', 0));
  // Quatre cartes très gourmandes de plus : l'installation de base ne suit plus.
  tenir(partie, { type: 'carteGraphique', niveau: 13, qte: 4 });
  assert.ok(partie.monter('petitHangar', 0));
  assert.equal(machine.marche, false);
  assert.equal(signaux.at(-1)[0], 'disjoncte');
  assert.match(partie.refus.at(-1), /^Ça disjoncte ! Il faut 11.040 W, tu en as 10.000/);

  // Un lot de cartes dans un PC : l'ancienne est reprise, et le montant s'affiche.
  monterPack(partie, 'monstre', 0);
  partie.emplacement('appart', 0).machine.gpu = [0, 4];
  const avant = partie.etat.argent;
  tenir(partie, { type: 'carteGraphique', niveau: 1, qte: 3 });
  assert.ok(partie.monter('appart', 0));
  const valeur = Math.floor(CONFIG.pieces.carteGraphique.modeles[0].prix * CONFIG.reprise);
  assert.deepEqual(signaux.at(-1), ['recyclage', { valeur }]);
  assert.equal(partie.etat.argent - avant, valeur);
  assert.equal(partie.etat.main.qte, 2);
});

test('un PC mal refroidi ralentit sans tomber en panne', () => {
  const pc = nouveauPC(0);
  Object.assign(pc.pieces, { carteMere: 0, processeur: 3, ventirad: 0, memoire: 0, alimentation: 2, ventilateurs: 0 });
  pc.gpu = [4];
  assert.ok(temperature(pc) > CONFIG.chaleur.seuil);
  assert.ok(allure(pc) < 1 && allure(pc) >= CONFIG.chaleur.ralentiMin);
  const chaud = puissance(pc);
  pc.pieces.boitier = 2;
  pc.pieces.ventirad = 2;
  pc.pieces.ventilateurs = 2;
  assert.ok(puissance(pc) > chaud);
});

test('chaque pack vendu fonctionne : assez de courant et pas de surchauffe', () => {
  for (const pack of CONFIG.packs) {
    const partie = nouvelle(1e6);
    monterPack(partie, pack.id, 0);
    const { machine } = partie.emplacement('appart', 0);
    assert.ok(partie.allumer('appart', 0), pack.nom);
    assert.equal(allure(machine), 1, `${pack.nom} chauffe trop : ${temperature(machine).toFixed(0)} °C`);
    assert.ok(watts(machine) <= CONFIG.pieces.alimentation.modeles[machine.pieces.alimentation].watts);
  }
});

test('cinquante cartes graphiques : aucune inutile, pas de trou dans les prix, et toutes bien rangées', () => {
  const { modeles } = CONFIG.pieces.carteGraphique;
  assert.equal(modeles.length, 50);
  assert.equal(new Set(modeles.map((m) => m.nom)).size, modeles.length, 'deux cartes portent le même nom');
  for (const m of modeles) {
    const mieux = modeles.find((a) => a !== m && a.prix <= m.prix && a.tf >= m.tf && a.watts <= m.watts);
    assert.equal(mieux, undefined, `${mieux?.nom} rend ${m.nom} inutile`);
    assert.ok(m.texte?.length <= 70, `${m.nom} se présente en une ligne`);
    assert.equal(Boolean(m.pro), ['pro', 'folle'].includes(m.gamme), m.nom);
    for (const [site, familles] of Object.entries(GAMMES)) if (site === 'tour' || !m.pro) assert.ok(familles.some(([id]) => id === m.gamme), `${m.nom} a son rayon`);
  }
  const prix = modeles.map((m) => m.prix).sort((a, b) => a - b);
  for (let i = 1; i < prix.length; i += 1) assert.ok(prix[i] <= prix[i - 1] * 2.15, `trop d’écart entre ${prix[i - 1]} et ${prix[i]} €`);
  // En ville, quatorze cartes de joueur sur deux étagères de sept
  const rayon = COMMERCES.composants.produits.filter((p) => p.piece === 'carteGraphique').map((p) => p.niveau);
  assert.deepEqual([rayon.length, new Set(rayon).size], [14, 14]);
  assert.ok(rayon.every((n) => modeles[n] && !modeles[n].pro));
});

test('les cartes d’une ancienne sauvegarde sont restées les mêmes', () => {
  // Elle ne retient que leur numéro : une nouvelle carte s'ajoute toujours à la fin.
  const anciennes = { 'GX 50': 10, 'GX 60': 15, 'GX 70': 23, 'GX 80': 36, 'GX 90': 60, N100: 140, N200: 320, N300: 500, 'GX 40': 6, 'GX 70 Ti': 29, 'GX 80 Ti': 47, 'GX 95': 88, N50: 80, N400: 900 };
  assert.deepEqual(CONFIG.pieces.carteGraphique.modeles.slice(0, 14).map((m) => [m.nom, m.tf]), Object.entries(anciennes));
  const partie = nouvelle(1e9);
  partie.acheterLieu('grandHangar');
  partie.installerTour('grandHangar', { tour: 3, palette: 3, carte: 13 });
  const reprise = new Partie({ etat: restaurerEtat(JSON.parse(JSON.stringify(partie.etat))) });
  assert.equal(puissance(reprise.emplacement('grandHangar', 0).machine), 32 * 900 * 1.5);
});

test('les contrats arrivent, réservent la puissance et paient à la fin', () => {
  const partie = nouvelle();
  monterPack(partie, 'debutant', 0);
  partie.allumer('appart', 0);
  partie.avancer(CONFIG.contrats.premier + 1);
  const [offre] = partie.etat.contrats.offres;
  assert.ok(offre, 'un premier mail arrive vite');
  assert.ok(offre.paie >= CONFIG.contrats.paieMin);
  assert.ok(partie.accepterContrat(offre.id));
  assert.equal(partie.partReservee(), offre.part);
  assert.ok(Math.abs(partie.revenu() - partie.revenuPlein() * (1 - offre.part / 100)) < 1e-9);
  let paye = 0;
  partie.sur('contrat-fini', ({ contrat }) => { paye = contrat.paie; });
  partie.avancer(offre.heures * CONFIG.temps.secondesParHeure + 1);
  assert.equal(paye, offre.paie);
  assert.equal(partie.partReservee(), 0);
});

test('une annonce rapporte bien plus que l’IA seule, et suit ses gains', () => {
  const partie = nouvelle();
  monterPack(partie, 'monstre', 0);
  partie.allumer('appart', 0);
  partie.avancer(CONFIG.contrats.premier + 60);
  const { secondesParHeure } = CONFIG.temps;
  const { margeMin, margeMax, paieMin } = CONFIG.contrats;
  assert.ok(partie.etat.contrats.offres.length >= 2);
  const seule = (o) => partie.revenuPlein() * (o.part / 100) * o.heures * secondesParHeure;
  for (const o of partie.etat.contrats.offres) {
    assert.ok(o.heures * secondesParHeure <= 60, 'une minute au plus');
    assert.ok(o.paie >= paieMin * o.heures);
    if (o.paie > paieMin * o.heures) assert.ok(o.paie / seule(o) > margeMin * 0.93 && o.paie / seule(o) < margeMax * 1.07, `${o.paie} pour ${seule(o)}`);
  }
  // L'IA gagne deux fois plus : les annonces déjà reçues doublent aussi.
  const avant = partie.etat.contrats.offres.map((o) => o.paie);
  partie.etat.ia.version = CONFIG.ia.versions.length - 1;
  partie.avancer(0.1);
  partie.etat.contrats.offres.forEach((o, i) => assert.ok(o.paie > avant[i] * 2));
  // Une fois acceptée, la paie ne bouge plus.
  const [offre] = partie.etat.contrats.offres;
  const promis = offre.paie;
  partie.accepterContrat(offre.id);
  partie.etat.ia.version = 0;
  partie.avancer(1);
  assert.equal(partie.etat.contrats.actifs[0].paie, promis);
});

test('« Tout accepter » reste dans la puissance libre', () => {
  const partie = nouvelle();
  monterPack(partie, 'monstre', 0);
  partie.allumer('appart', 0);
  partie.avancer(170);
  const prenables = partie.offresPrenables();
  assert.ok(prenables.length > 0);
  for (const o of prenables) assert.ok(partie.accepterContrat(o.id));
  assert.ok(partie.partReservee() <= CONFIG.contrats.partMax);
  assert.equal(partie.offresPrenables().length, 0);
});

test('un contrat attend quand tout est éteint', () => {
  const partie = nouvelle();
  monterPack(partie, 'debutant', 0);
  partie.allumer('appart', 0);
  partie.avancer(CONFIG.contrats.premier + 1);
  const { id } = partie.etat.contrats.offres[0];
  partie.accepterContrat(id);
  partie.eteindre('appart', 0);
  const reste = partie.etat.contrats.actifs[0].reste;
  partie.avancer(30);
  assert.equal(partie.etat.contrats.actifs[0].reste, reste);
});

test('entraîner l’IA augmente les gains', () => {
  const partie = nouvelle();
  monterPack(partie, 'debutant', 0);
  assert.equal(partie.entrainerIA(), false, 'impossible sans machine allumée');
  partie.allumer('appart', 0);
  partie.etat.argent = CONFIG.ia.versions[1].prix;
  const avant = partie.revenuPlein();
  assert.ok(partie.entrainerIA());
  partie.avancer(CONFIG.ia.versions[1].travail / partie.puissance() + 1);
  assert.equal(partie.etat.ia.version, 1);
  assert.ok(Math.abs(partie.revenuPlein() / avant - CONFIG.ia.versions[1].bonus) < 1e-9);
});

test('une tour reçoit quatre palettes et enfile un lot de cartes', () => {
  const partie = nouvelle(1e8);
  assert.ok(partie.acheterLieu('petitHangar'));
  tenir(partie, { type: 'tour', niveau: 0 });
  assert.ok(partie.monter('petitHangar', 0));
  tenir(partie, { type: 'palette', niveau: 0, qte: 5 });
  assert.ok(partie.monter('petitHangar', 0), 'un seul FIT pose les quatre palettes');
  assert.equal(partie.etat.main.qte, 1, 'la cinquième reste en main');
  assert.equal(partie.monter('petitHangar', 0), false, 'pas de cinquième palette');
  tenir(partie, { type: 'carteGraphique', niveau: 5, qte: 16 });
  assert.ok(partie.monter('petitHangar', 0));
  const { machine } = partie.emplacement('petitHangar', 0);
  assert.equal(machine.palettes.reduce((s, p) => s + p.gpu.length, 0), 16);
  assert.equal(partie.etat.main, null);
  assert.ok(watts(machine) <= CONFIG.pieces.tour.modeles[0].watts);
  assert.ok(partie.brancher('petitHangar', 0));
  assert.ok(partie.allumer('petitHangar', 0));
  assert.equal(partie.puissance(), 16 * CONFIG.pieces.carteGraphique.modeles[5].tf * CONFIG.pieces.palette.modeles[0].bonus);
});

test('un lot de meilleures cartes remplace les anciennes et les rembourse à moitié', () => {
  const partie = nouvelle(1e8);
  partie.acheterLieu('petitHangar');
  assert.ok(partie.installerTour('petitHangar', CONFIG.packsTour[0]));
  const { machine } = partie.emplacement('petitHangar', 0);
  assert.equal(machine.marche, true, 'la tour installée tourne tout de suite');
  tenir(partie, { type: 'carteGraphique', niveau: 5, qte: 20 });
  const avant = partie.etat.argent;
  assert.ok(partie.monter('petitHangar', 0));
  assert.ok(machine.palettes.every((p) => p.gpu.every((n) => n === 5)));
  assert.equal(partie.etat.main.qte, 4);
  assert.equal(partie.etat.argent - avant, 16 * CONFIG.pieces.carteGraphique.modeles[3].prix * CONFIG.reprise);
});

test('dans une tour, les places libres se remplissent avant de remplacer quoi que ce soit', () => {
  const partie = nouvelle(1e8);
  partie.acheterLieu('petitHangar');
  tenir(partie, { type: 'tour', niveau: 1 });
  partie.monter('petitHangar', 0);
  tenir(partie, { type: 'palette', niveau: 0, qte: 2 });
  partie.monter('petitHangar', 0);
  const { machine } = partie.emplacement('petitHangar', 0);
  machine.palettes[0].gpu = [3, 3, 3, 3];
  const avant = partie.etat.argent;
  tenir(partie, { type: 'carteGraphique', niveau: 12, qte: 3 });
  assert.ok(partie.monter('petitHangar', 0));
  assert.deepEqual(machine.palettes.slice(0, 2).map((p) => p.gpu), [[3, 3, 3, 3], [12, 12, 12]]);
  assert.equal(partie.etat.argent, avant, 'rien n’a été vendu');
  // Tout est plein : les moins bonnes cartes partent les premières, où qu'elles soient.
  tenir(partie, { type: 'carteGraphique', niveau: 5, qte: 6 });
  assert.ok(partie.monter('petitHangar', 0));
  assert.deepEqual(machine.palettes.slice(0, 2).map((p) => p.gpu), [[5, 5, 5, 5], [5, 12, 12, 5]]);
});

test('une meilleure palette remplace la moins bonne, qui garde ses cartes et se revend', () => {
  const partie = nouvelle(1e8);
  partie.acheterLieu('petitHangar');
  partie.installerTour('petitHangar', { ...CONFIG.packsTour[1], tour: 2 });
  const { machine } = partie.emplacement('petitHangar', 0);
  const avant = partie.etat.argent;
  tenir(partie, { type: 'palette', niveau: 2, qte: 3 });
  assert.ok(partie.monter('petitHangar', 0));
  assert.deepEqual(machine.palettes.map((p) => [p.niveau, p.gpu.length]), [[2, 4], [2, 4], [2, 4], [0, 4]]);
  assert.equal(partie.etat.argent - avant, 3 * CONFIG.pieces.palette.modeles[0].prix * CONFIG.reprise);
  tenir(partie, { type: 'palette', niveau: 0 });
  assert.equal(partie.monter('petitHangar', 0), false);
  assert.match(partie.refus.at(-1), /aussi bonnes/);
  // Une palette plus gourmande que ce que la tour peut fournir reste en main.
  machine.niveau = 0;
  machine.palettes = machine.palettes.map((_, i) => ({ niveau: 0, gpu: Array(4).fill(i ? 11 : 4) }));
  tenir(partie, { type: 'palette', niveau: 3 });
  assert.equal(partie.monter('petitHangar', 0), false);
  assert.match(partie.refus.at(-1), /assez de courant/);
  assert.ok(watts(machine) <= CONFIG.pieces.tour.modeles[0].watts);
});

test('chaque tour complète vendue tient dans son courant', () => {
  for (const pack of CONFIG.packsTour) {
    const partie = nouvelle(1e11);
    partie.acheterLieu('grandHangar');
    assert.ok(partie.installerTour('grandHangar', pack), pack.nom);
    const { machine } = partie.emplacement('grandHangar', 0);
    assert.ok(machine.marche, pack.nom);
    assert.ok(watts(machine) <= CONFIG.pieces.tour.modeles[pack.tour].watts, `${pack.nom} : ${watts(machine)} W`);
    // La même tour, livrée en pièces, se monte en trois FIT.
    assert.ok(partie.debloquer('grandHangar', 1));
    for (const article of partie.articlesTour(pack)) {
      tenir(partie, { ...article });
      assert.ok(partie.monter('grandHangar', 1), article.type);
      assert.equal(partie.etat.main, null, 'tout est posé d’un coup');
    }
    assert.deepEqual(partie.emplacement('grandHangar', 1).machine.palettes, machine.palettes);
  }
});

test('la sauvegarde rend exactement la même partie', () => {
  const memoire = new Map();
  const stockage = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, v) };
  const partie = nouvelle(5000);
  monterPack(partie, 'debutant', 0);
  partie.allumer('appart', 0);
  partie.commanderPack('appart', CONFIG.packs[1], true);
  partie.poserPiece({ type: 'memoire', niveau: 2, qte: 1 }, { x: 1, y: 3.2, z: -10, cap: 0 });
  partie.poserColis([{ type: 'boitier', niveau: 1, qte: 1 }], { x: 4, y: 3.2, z: -12, cap: 0 });
  partie.avancer(9);
  assert.ok(enregistrer(partie.etat, stockage));
  assert.deepEqual(charger(stockage), JSON.parse(JSON.stringify(partie.etat)));
});

test('un onglet oublié sait que la partie a continué dans un autre', () => {
  const memoire = new Map();
  const stockage = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, v) };
  charger(stockage);
  assert.equal(depassee(stockage), false, 'rien encore');
  enregistrer(nouvelle(100).etat, stockage);
  assert.equal(depassee(stockage), false, 'c’est la nôtre');
  memoire.set(CONFIG.sauvegarde.cle, JSON.stringify(nouvelle(5000).etat));
  assert.equal(depassee(stockage), true);
  charger(stockage);
  assert.equal(depassee(stockage), false, 'relue, elle est à jour');
  assert.equal(depassee({ getItem: () => { throw new Error('bloqué'); } }), false);
});

test('une sauvegarde abîmée repart de zéro sans planter', () => {
  const lire = (texte) => charger({ getItem: () => texte });
  for (const texte of ['', '{', 'null', '[]', '{"version":1}', '{"version":99}', JSON.stringify({ ...nouvelEtat(), argent: 'beaucoup' }),
    JSON.stringify({ ...nouvelEtat(), argent: null }), JSON.stringify({ ...nouvelEtat(), lieux: 3 })]) assert.equal(lire(texte), null, texte.slice(0, 40));
  const etat = nouvelEtat();
  etat.lieux.appart.emplacements[0].machine = { ...nouveauPC(0), gpu: [0, 0, 0] };
  assert.equal(restaurerEtat(JSON.parse(JSON.stringify(etat))), null, 'trois cartes dans un petit boîtier');
  assert.equal(charger({ getItem: () => { throw new Error('bloqué'); } }), null);
});

test('on prend toujours la bonne pièce, même en visant la mauvaise', () => {
  const partie = nouvelle();
  const poser = (type, x) => partie.poserPiece({ type, niveau: 0, qte: 1 }, { x, y: 0, z: 0 });
  const carte = poser('carteGraphique', 0);
  const boitier = poser('boitier', 1);
  const memoire = poser('memoire', 0.5);
  assert.equal(partie.bonnePiece(carte.id), boitier, 'le boîtier d’abord');
  assert.ok(partie.essais(memoire).some((e) => e.attendre), 'la mémoire servira plus tard');
  partie.prendrePiece(boitier.id);
  partie.monter('appart', 0);
  assert.equal(partie.bonnePiece(carte.id), carte, 'sans carte mère à côté, on prend ce qu’on vise');
  const mere = poser('carteMere', 0.2);
  assert.equal(partie.bonnePiece(memoire.id), mere);
  partie.prendrePiece(mere.id);
  partie.monter('appart', 0);
  assert.equal(partie.bonnePiece(memoire.id), memoire);
  // Trop loin, la voisine ne compte pas.
  const loin = poser('processeur', 40);
  const palette = partie.poserPiece({ type: 'palette', niveau: 0, qte: 1 }, { x: 60, y: 0, z: 0 });
  assert.equal(partie.bonnePiece(palette.id), palette);
  assert.equal(partie.bonnePiece(loin.id), loin);
});

test('les essais d’une carte désignent l’emplacement, pas sa place sur la palette', () => {
  const partie = nouvelle(1e9);
  partie.acheterLieu('petitHangar');
  tenir(partie, { type: 'tour', niveau: 2 });
  partie.monter('petitHangar', 0);
  tenir(partie, { type: 'palette', niveau: 2 });
  partie.monter('petitHangar', 0);
  tenir(partie, { type: 'carteGraphique', niveau: 5, qte: 7 });
  partie.monter('petitHangar', 0);
  const bons = partie.essais({ type: 'carteGraphique', niveau: 5, qte: 1 }).filter((e) => e.ok);
  assert.deepEqual(bons.map(({ lieu, rang }) => [lieu, rang]), [['petitHangar', 0]]);
});

test('un joueur sans argent ni machine reçoit de quoi repartir', () => {
  const partie = nouvelle();
  const dons = [];
  partie.sur('secours', ({ montant }) => dons.push(montant));
  partie.avancer(CONFIG.secours.delai * 3);
  assert.deepEqual(dons, [], 'rien tant qu’on peut acheter le premier PC');

  // Tout l'argent parti dans une grosse carte graphique : il manque le reste du PC.
  partie.etat.argent = 100;
  partie.poserPiece({ type: 'carteGraphique', niveau: 3, qte: 1 }, { x: 0, y: 0, z: 0 });
  partie.avancer(CONFIG.secours.delai + 1);
  assert.equal(dons.length, 1);
  const pack = CONFIG.packs[0].pieces;
  const reste = CONFIG.montage.filter((t) => t !== 'carteGraphique' && t !== 'alimentation').reduce((s, t) => s + CONFIG.pieces[t].modeles[pack[t]].prix, 0);
  assert.ok(partie.etat.argent > reste, 'le virement couvre les pièces et une alimentation assez forte');
  assert.equal(partie.manqueAuRedemarrage(), 0);
  partie.avancer(CONFIG.secours.delai * 3);
  assert.equal(dons.length, 1, 'un seul virement suffit');

  // Avec une machine qui tourne, jamais de virement.
  const riche = nouvelle(0);
  monterPack(riche, 'debutant', 0);
  riche.allumer('appart', 0);
  riche.etat.argent = 0;
  assert.equal(riche.manqueAuRedemarrage(), 0);
});

test('le mur donne le câble qui manque', () => {
  const partie = nouvelle();
  assert.equal(partie.bonCable('reseau'), null, 'aucun PC à brancher');
  monterPack(partie, 'debutant', 0);
  assert.equal(partie.bonCable('courant'), null);
  partie.emplacement('appart', 0).machine.courant = false;
  assert.equal(partie.bonCable('reseau'), 'courant');
  partie.emplacement('appart', 0).machine.reseau = false;
  assert.equal(partie.bonCable('reseau'), 'reseau');
});

test('une boisson se prend les mains libres, et suit la sauvegarde', () => {
  const partie = nouvelle();
  assert.equal(partie.prendreBoisson('inconnue'), false);
  assert.ok(partie.prendreBoisson('cola'));
  assert.equal(partie.prendreBoisson('eau'), false, 'une seule à la fois');
  assert.equal(partie.verifier('appart', 0).ok, false, 'une canette ne se monte pas dans un PC');
  const relue = restaurerEtat(JSON.parse(JSON.stringify(partie.etat)));
  assert.deepEqual(relue.main, { boisson: 'cola' });
  assert.equal(restaurerEtat({ ...JSON.parse(JSON.stringify(partie.etat)), main: { boisson: 'poison' } }), null);
});

test('retirer une pièce : elle arrive en main, le PC s’éteint, et tout se remonte', () => {
  const p = nouvelle(50000);
  assert.ok(p.ameliorerElectricite('appart'));
  monterPack(p, 'gaming', 0);
  const m = p.emplacement('appart', 0).machine;
  assert.equal(p.allumer('appart', 0), true);
  const avant = structuredClone(m);
  // Ce qui tient dessous attend.
  for (const [type, dabord] of [['processeur', 'refroidisseur'], ['carteMere', 'carte graphique'], ['boitier', 'carte mère']]) {
    assert.equal(p.retirer('appart', 0, type), false, type);
    assert.match(p.refus.pop(), new RegExp(`Retire d’abord .*${dabord}`));
  }
  assert.equal(m.marche, true, 'rien n’a bougé');
  assert.equal(p.retirer('appart', 0, 'carteGraphique', 0), true);
  assert.deepEqual(p.main, { type: 'carteGraphique', niveau: avant.gpu[0], qte: 1 });
  assert.equal(m.marche, false);
  assert.equal(m.courant && m.reseau, true, 'les câbles restent branchés');
  assert.equal(p.retirer('appart', 0, 'memoire'), false, 'les mains sont prises');
  assert.equal(p.monter('appart', 0), true);
  assert.equal(p.allumer('appart', 0), true);
  assert.deepEqual(p.emplacement('appart', 0).machine, avant);

  // Tout démonter, dans un ordre possible, puis reprendre le boîtier vide.
  for (const type of ['ventirad', 'carteGraphique', 'memoire', 'processeur', 'carteMere', 'alimentation', 'ventilateurs', 'boitier']) {
    assert.equal(p.retirer('appart', 0, type), true, type);
    assert.equal(p.main.type, type);
    p.viderMain();
  }
  assert.equal(p.emplacement('appart', 0).machine, null);
});

test('retirer le PC entier, puis le reposer ailleurs', () => {
  const p = nouvelle(50000);
  p.debloquer('appart', 1);
  monterPack(p, 'debutant', 0);
  const { pieces, gpu } = structuredClone(p.emplacement('appart', 0).machine);
  assert.equal(p.retirerPC('appart', 0), true);
  assert.equal(p.emplacement('appart', 0).machine, null);
  assert.deepEqual(p.main, { pc: { genre: 'pc', pieces, gpu, courant: false, reseau: false, marche: false } });
  assert.ok(p.valeurReprise() > 0);
  // Posé par terre sans carton, il survit à une sauvegarde.
  const { pc } = p.viderMain();
  const colis = p.poserColis([{ pc }], { x: 1, y: 3.2, z: -11, cap: 0, nu: true });
  const relue = restaurerEtat(JSON.parse(JSON.stringify(p.etat)));
  assert.equal(relue.colis[0].nu, true);
  assert.equal(p.prendreColis(colis.id), true);
  assert.equal(p.monter('appart', 1), true);
  assert.deepEqual(p.emplacement('appart', 1).machine.gpu, gpu);
});

test('une déco s’achète, se pose, s’éteint, se déplace et se revend', () => {
  const p = nouvelle(1000);
  assert.equal(p.commanderDeco('neonIA'), true);
  assert.equal(p.etat.argent, 1000 - CONFIG.deco.neonIA.prix);
  p.avancer(CONFIG.livraison.delai + 1);
  assert.deepEqual(p.livrees, [{ deco: 'neonIA' }]);
  assert.equal(p.prendreDeco('neonIA'), true);
  assert.equal(p.prendreDeco('lune'), false, 'les mains sont prises');
  assert.equal(p.verifier('appart', 0).ok, false, 'elle ne se monte pas dans un PC');
  const pose = p.poserDeco({ x: 1, y: 4.6, z: -13.4, cap: 0, mur: 'nord' });
  assert.equal(p.main, null);
  assert.equal(p.basculerDeco(pose.id), true);
  assert.equal(pose.eteint, true);

  // Une étagère garde ce qu'elle porte : on enlève d'abord le dessus.
  p.prendreDeco('etagere');
  const etagere = p.poserDeco({ x: -3.4, y: 4.6, z: -12, cap: 1, mur: 'ouest' });
  p.prendreDeco('canard');
  const canard = p.poserDeco({ x: -3.3, y: 4.8, z: -12, cap: 1, sur: etagere.id });
  assert.equal(p.basculerDeco(canard.id), false, 'un canard ne s’éteint pas');
  assert.equal(p.deplacerDeco(etagere.id), false);
  assert.match(p.refus.pop(), /posé dessus/);

  const relue = restaurerEtat(JSON.parse(JSON.stringify(p.etat)));
  assert.deepEqual(relue.deco, p.etat.deco);
  assert.equal(p.deplacerDeco(canard.id), true);
  assert.deepEqual(p.main, { deco: 'canard' });
  const avant = p.etat.argent;
  p.recycler();
  assert.equal(p.etat.argent, avant + Math.floor(CONFIG.deco.canard.prix * CONFIG.reprise));
  assert.equal(p.deplacerDeco(etagere.id), true, 'vide, l’étagère se déplace');
});

test('une ancienne sauvegarde, sans déco, reste valable', () => {
  const brut = JSON.parse(JSON.stringify(nouvelle().etat));
  delete brut.deco;
  assert.deepEqual(restaurerEtat(brut).deco, []);
  assert.equal(restaurerEtat({ ...brut, deco: [{ id: 1, modele: 'inconnu', x: 0, y: 0, z: 0 }] }), null);
});

test('la déco se cale à la place libre la plus proche, sans jamais rien toucher', () => {
  const cadre = [0, 10, 0, 10];
  assert.deepEqual(caser(5, 5, 1, 1, cadre, []), [5, 5]);
  assert.deepEqual(caser(-3, 5, 1, 1, cadre, []), [1, 5], 'elle reste dans la pièce');
  assert.deepEqual(caser(5, 5, 1, 1, cadre, [[4.5, 9, 0, 10]]), null, 'trop loin de l’endroit visé');
  assert.deepEqual(caser(5, 5, 1, 1, cadre, [[5.5, 9, 0, 10]]), [4.5, 5], 'elle glisse contre le meuble');
  assert.equal(caser(5, 5, 6, 1, cadre, []), null, 'trop grande pour la pièce');
  const hasard = alea(11);
  for (let i = 0; i < 400; i += 1) {
    const obstacles = Array.from({ length: 5 }, () => {
      const [x, y] = [hasard() * 9, hasard() * 9];
      return [x, x + 0.3 + hasard() * 2, y, y + 0.3 + hasard() * 2];
    });
    const [a, b] = [0.2 + hasard(), 0.2 + hasard()];
    const place = caser(hasard() * 10, hasard() * 10, a, b, cadre, obstacles);
    if (!place) continue;
    const [u, v] = place;
    assert.ok(u >= a - 1e-3 && u <= 10 - a + 1e-3 && v >= b - 1e-3 && v <= 10 - b + 1e-3);
    for (const o of obstacles) assert.ok(u + a <= o[0] + 1e-3 || u - a >= o[1] - 1e-3 || v + b <= o[2] + 1e-3 || v - b >= o[3] - 1e-3);
  }
});

test('un repas fait monter les gains un moment, sans tricher possible', () => {
  const p = nouvelle(5000);
  monterPack(p, 'debutant', 0);
  p.allumer('appart', 0);
  tenir(p, null);
  const plein = p.revenuPlein();
  assert.equal(p.acheterRepas('caviar'), false, 'ça ne se vend pas ici');
  assert.equal(p.acheterRepas('croissant'), true);
  assert.equal(p.etat.argent, 5000 - CONFIG.repas.croissant.prix);
  assert.deepEqual(p.main, { repas: 'croissant' });
  assert.equal(p.acheterRepas('baguette'), false, 'les mains sont prises');
  assert.equal(p.verifier('appart', 0).ok, false, 'un croissant ne se monte pas dans un PC');
  assert.equal(p.valeurReprise(), 0);
  assert.equal(p.manger(), true);
  assert.equal(p.main, null);
  assert.equal(p.manger(), false, 'il n’y a plus rien à manger');
  assert.ok(Math.abs(p.revenu() / plein - 1.05) < 1e-9);
  assert.equal(p.revenuPlein(), plein, 'les annonces des clients ne changent pas');
  p.avancer(CONFIG.repas.croissant.duree + 0.5);
  assert.equal(p.etat.regal, null);
  assert.equal(p.revenu(), plein);

  // Gain × durée ne dépend pas de l'ordre, et ne dépasse jamais la somme des repas.
  const manger = (noms) => {
    p.etat.regal = null;
    for (const nom of noms) {
      tenir(p, { repas: nom });
      p.manger();
    }
    return p.etat.regal;
  };
  const vaut = (r) => r.gain * r.reste;
  const [a, b] = [manger(['baguette', 'tartelette']), manger(['tartelette', 'baguette'])];
  assert.ok(Math.abs(vaut(a) - vaut(b)) < 1e-9);
  assert.equal(a.gain, CONFIG.repas.tartelette.gain, 'le meilleur bonus gagne');
  assert.ok(Math.abs(vaut(a) - ['baguette', 'tartelette'].reduce((s, n) => s + CONFIG.repas[n].gain * CONFIG.repas[n].duree, 0)) < 1e-9);
  assert.equal(manger(Array(40).fill('tartelette')).reste, CONFIG.regalMax);
});

test('le repas en main, posé ou en cours se retrouve dans la sauvegarde', () => {
  const p = nouvelle();
  p.acheterRepas('eclair');
  p.etat.regal = { nom: 'cookie', gain: 0.06, reste: 42 };
  p.poserColis([{ repas: 'baguette' }], { x: 1, y: 0, z: 9, cap: 0, nu: true });
  const relire = (etat) => restaurerEtat(JSON.parse(JSON.stringify(etat)));
  const relue = relire(p.etat);
  assert.deepEqual(relue.main, { repas: 'eclair' });
  assert.deepEqual(relue.regal, p.etat.regal);
  assert.deepEqual(relue.colis, p.etat.colis);
  p.viderMain();
  assert.equal(p.prendreColis(p.etat.colis[0].id), true);
  assert.deepEqual(p.main, { repas: 'baguette' }, 'elle se reprend telle quelle');
  // Une sauvegarde d'avant la boulangerie, ou un effet farfelu, ne bloque rien.
  const brut = JSON.parse(JSON.stringify(nouvelle().etat));
  delete brut.regal;
  assert.equal(restaurerEtat(brut).regal, null);
  assert.equal(restaurerEtat({ ...brut, regal: { nom: 'cookie', gain: 50, reste: 9e9 } }).regal, null);
});

test('un pain posé par terre ne prive pas du coup de pouce', () => {
  const p = nouvelle(0);
  p.poserColis([{ repas: 'baguette' }], { x: 1, y: 0, z: 9, cap: 0, nu: true });
  assert.ok(p.manqueAuRedemarrage() > 0);
});

/** Une partie qui gagne au moins tant d'euros par seconde. */
function enMarche(revenu, argent = 0) {
  const p = nouvelle(1e9);
  monterPack(p, 'monstre', 0);
  p.etat.lieux.appart.electricite = 2;
  p.allumer('appart', 0);
  p.avancer(1);
  p.etat.argent = argent;
  p.etat.capital.sommet = Math.max(revenu, p.revenuPlein());
  return p;
}

/** Mène l'entretien : points voulus à chaque question, puis 'plus' pour négocier. */
function mener(p, qui, points, negocier = false) {
  const pitch = new Pitch(p, qui, alea(3));
  for (const n of points) pitch.choix.find((c) => c.points === n).agir();
  if (negocier) pitch.choix.find((c) => /plus/.test(c.texte)).agir();
  return pitch;
}

test('un investisseur paie mieux les bonnes réponses, et prend sa part des gains', () => {
  const p = enMarche(20);
  const { liste, rachat } = CONFIG.investisseurs;
  const montant = (points, negocier) => Number(mener(p, 'claire', points, negocier).choix[0].detail.replace(/\D/g, ''));
  const [mal, moyen, bien, mieux] = [montant([-1, -1, -1]), montant([0, 0, 0]), montant([1, 1, 1]), montant([1, 1, 1], true)];
  assert.ok(mal <= moyen && moyen < bien && bien < mieux, `${mal}, ${moyen}, ${bien}, ${mieux}`);
  assert.equal(montant([0, 0, 0], true), moyen, 'sans confiance, pas de rallonge');
  assert.equal(mener(p, 'claire', [1, 1, 1], true).choix.length, 2, 'on ne négocie qu’une fois');

  const plein = p.revenuPlein();
  const pitch = mener(p, 'claire', [1, 1, 1], true);
  pitch.choix[0].agir();
  assert.equal(p.etat.argent, mieux);
  assert.match(pitch.phrase, /Double tes gains en 10 minutes/);
  assert.ok(Math.abs(p.revenu() / plein - (1 - liste.claire.part / 100)) < 1e-9);
  assert.equal(p.revenuPlein(), plein, 'les contrats ne sont pas touchés');
  assert.equal(p.investir('claire', 1), false, 'une seule part par investisseur');

  // Racheter coûte plus que tout ce qu'on a pu toucher, et ne dépend pas des machines qu'on éteint.
  const prix = p.prixRachat('claire');
  assert.ok(prix > mieux && rachat > 1);
  p.eteindre('appart', 0);
  assert.equal(p.prixRachat('claire'), prix);
  const suivi = new Pitch(p, 'claire');
  assert.match(suivi.choix[0].texte, /Racheter/);
  suivi.choix[0].agir();
  assert.ok(p.partDe('claire'), 'pas assez d’argent');
  p.etat.argent = prix;
  suivi.choix[0].agir();
  assert.equal(p.partInvestie(), 0);
  assert.equal(p.etat.argent, 0);
  assert.match(new Pitch(p, 'claire').phrase, /Repasse/, 'il faut attendre un peu avant de revendre');
});

test('l’objectif atteint à temps rend la moitié de la part, le rater ne coûte rien', () => {
  for (const reussi of [true, false]) {
    const p = enMarche(5);
    const signaux = [];
    for (const s of ['objectif-atteint', 'objectif-manque']) p.sur(s, () => signaux.push(s));
    p.investir('claire', 100);
    const part = p.partDe('claire');
    if (reussi) part.objectif.revenu = p.revenuPlein() * 0.9;
    p.avancer(reussi ? 1 : CONFIG.investisseurs.liste.claire.objectif.minutes * 60 + 1);
    assert.deepEqual(signaux, [reussi ? 'objectif-atteint' : 'objectif-manque']);
    assert.equal(p.partDe('claire').part, reussi ? 5 : 10);
    assert.equal(p.partDe('claire').objectif, null);
  }
});

test('chaque investisseur a son seuil, et le capital se retrouve dans la sauvegarde', () => {
  const p = enMarche(30);
  assert.match(new Pitch(p, 'viktor').phrase, /Reviens quand ton IA gagnera 600 €/);
  assert.equal(p.investir('viktor', 1), false);
  p.investir('claire', 500);
  p.refuserInvestisseur('idriss');
  const relue = restaurerEtat(JSON.parse(JSON.stringify(p.etat)));
  assert.deepEqual(relue.capital, p.etat.capital);
  const brut = JSON.parse(JSON.stringify(p.etat));
  delete brut.capital;
  assert.deepEqual(restaurerEtat(brut).capital, { parts: [], sommet: 0, attentes: {}, vu: false }, 'une ancienne partie reste valable');
  const total = Object.values(CONFIG.investisseurs.liste).reduce((s, i) => s + i.part, 0);
  assert.ok(total < 50, 'on garde toujours la majorité');
});

test('en boutique, la pièce arrive en main, l’occasion ne sert qu’une fois et change chaque jour', () => {
  const p = nouvelle();
  tenir(p, null);
  p.etat.argent = 5000;
  const gx = CONFIG.pieces.carteGraphique.modeles[1];
  assert.equal(p.acheterPiece('carteGraphique', 1), true);
  assert.deepEqual(p.main, { type: 'carteGraphique', niveau: 1, qte: 1 });
  assert.equal(p.etat.argent, 5000 - gx.prix);
  assert.equal(p.acheterPiece('memoire', 0), false, 'les mains sont prises');
  // Au comptoir, la reprise vaut mieux que le bac.
  const avant = p.etat.argent;
  assert.ok(p.valeurReprise() < Math.floor(gx.prix * CONFIG.boutique.reprise));
  assert.equal(p.reprendre(), true);
  assert.equal(p.main, null);
  assert.equal(p.etat.argent, avant + Math.floor(gx.prix * CONFIG.boutique.reprise));
  assert.equal(p.reprendre(), false, 'rien à reprendre');

  p.avancer(0.25);
  const { occasion } = p.etat;
  const plein = CONFIG.pieces[occasion.type].modeles[occasion.niveau].prix;
  assert.ok(p.prixOccasion() < plein);
  p.etat.argent = p.prixOccasion();
  assert.equal(p.acheterPiece(null, null, true), true);
  assert.deepEqual(p.main, { type: occasion.type, niveau: occasion.niveau, qte: 1 });
  assert.ok(p.etat.argent < 1);
  tenir(p, null);
  p.etat.argent = 1e6;
  assert.equal(p.acheterPiece(null, null, true), false, 'elle est vendue');
  const hier = structuredClone(p.etat.occasion);
  p.avancer(24 * CONFIG.temps.secondesParHeure);
  assert.equal(p.etat.occasion.jour, hier.jour + 1);
  assert.equal(p.etat.occasion.vendue, false);
  assert.notDeepEqual([p.etat.occasion.type, p.etat.occasion.niveau], [hier.type, hier.niveau], 'une autre pièce');

  // Acheter pour revendre ne rapporte jamais rien, même à prix réduit.
  assert.ok(CONFIG.boutique.reprise < 1 - CONFIG.boutique.remise);
  const pack = CONFIG.packs[2];
  assert.equal(p.acheterPC(pack), true);
  assert.equal(p.etat.main.pc.gpu.length, 1);
  assert.ok(p.valeurReprise(p.main, CONFIG.boutique.reprise) < p.prixMonte(pack));
});

test('l’occasion du jour se retrouve dans la sauvegarde, une ancienne partie s’en passe', () => {
  const p = nouvelle();
  p.avancer(0.25);
  p.etat.occasion.vendue = true;
  const relire = (etat) => restaurerEtat(JSON.parse(JSON.stringify(etat)));
  assert.deepEqual(relire(p.etat).occasion, p.etat.occasion);
  const brut = JSON.parse(JSON.stringify(p.etat));
  delete brut.occasion;
  assert.equal(restaurerEtat(brut).occasion, null);
  assert.equal(relire({ ...p.etat, occasion: { jour: 1, type: 'tapis', niveau: 3 } }).occasion, null);
  // Toujours dans les moyens du joueur, quel que soit le hasard.
  for (const alea of [0, 0.5, 0.999]) for (const argent of [0, 900, 60000]) {
    const q = new Partie({ alea: () => alea });
    q.etat.argent = argent;
    q.avancer(0.25);
    assert.ok(q.prixOccasion() <= Math.max(260, argent * 1.4 + 1));
  }
});

test('au marché, on repart avec son fruit ou son bouquet, et la brocante n’est jamais une combine', () => {
  const p = nouvelle(100);
  assert.equal(p.acheterRepas('pomme'), true);
  assert.deepEqual(p.main, { repas: 'pomme' });
  assert.equal(p.etat.argent, 100 - CONFIG.repas.pomme.prix);
  assert.equal(p.acheterDeco('tulipes'), false, 'les mains sont prises');
  p.manger();
  assert.equal(p.etat.regal.nom, 'pomme');
  assert.equal(p.acheterDeco('lune'), false, 'une lampe ne se vend pas chez la fleuriste');
  const avant = p.etat.argent;
  assert.equal(p.acheterDeco('tulipes'), true);
  assert.deepEqual(p.main, { deco: 'tulipes' });
  assert.equal(p.etat.argent, avant - CONFIG.deco.tulipes.prix);
  assert.ok(p.poserDeco({ x: 0, y: 3.2, z: -9, cap: 0 }));
  assert.equal(p.etat.deco[0].modele, 'tulipes');
  // Même au meilleur prix de reprise, une trouvaille revendue ne rapporte rien.
  for (const [modele, { prix }] of Object.entries(CONFIG.deco)) {
    p.etat.brocante = { jour: 0, lots: [{ modele, vendu: false }] };
    assert.ok(p.prixTrouvaille(0) < prix, modele);
    assert.ok(p.valeurReprise({ deco: modele }, CONFIG.boutique.reprise) <= p.prixTrouvaille(0), modele);
  }
});

test('le brocanteur a trois trouvailles par jour, une seule de chaque, et d’autres le lendemain', () => {
  const p = nouvelle(1e6);
  p.avancer(0.25);
  const { brocante } = p.etat;
  assert.deepEqual(brocante.lots.map((l) => CONFIG.deco[l.modele].pose), ['mur', 'sol', 'objet']);
  const prix = p.prixTrouvaille(1);
  assert.equal(p.chiner(1), true);
  assert.deepEqual(p.main, { deco: brocante.lots[1].modele });
  assert.ok(Math.abs(p.etat.argent - (1e6 - prix)) < 1);
  tenir(p, null);
  assert.equal(p.chiner(1), false, 'elle est vendue');
  // Tout se retrouve dans la sauvegarde ; une ancienne partie, ou des trouvailles abîmées, attendent le prochain déballage.
  const relire = (etat) => restaurerEtat(JSON.parse(JSON.stringify(etat)));
  assert.deepEqual(relire(p.etat).brocante, brocante);
  const ancienne = JSON.parse(JSON.stringify(p.etat));
  delete ancienne.brocante;
  assert.equal(restaurerEtat(ancienne).brocante, null);
  assert.equal(relire({ ...p.etat, brocante: { jour: 0, lots: [{ modele: 'carrosse' }] } }).brocante, null);

  let hier = brocante;
  for (let jour = 1; jour <= 40; jour += 1) {
    if (jour === 20) p.etat.argent = 0;
    p.avancer(24 * CONFIG.temps.secondesParHeure);
    const { lots } = p.etat.brocante;
    assert.equal(p.etat.brocante.jour, jour);
    assert.equal(new Set(lots.map((l) => l.modele)).size, 3);
    for (const [rang, { modele, vendu }] of lots.entries()) {
      const { etal, saison } = CONFIG.deco[modele];
      assert.ok(!vendu && !etal && !saison, `${modele} n’a rien à faire à la brocante`);
      assert.ok(!hier.lots.some((l) => l.modele === modele), `${modele} deux jours de suite`);
      assert.ok(p.prixTrouvaille(rang) <= Math.max(70, p.etat.argent * 1.4 + 1), `${modele} hors de prix`);
    }
    hier = p.etat.brocante;
  }
});

test('dans un hangar, la consigne n’envoie jamais poser à la maison ce qui n’y va pas', () => {
  const p = nouvelle(1e9);
  monterPack(p, CONFIG.packs[0].id, 0);
  p.allumer('appart', 0);
  p.acheterLieu('petitHangar');
  const consigne = (lieu, dedans = false) => guide(p, lieu, { porteOuverte: false, dedans });
  const chezSoi = /établi|chez toi|laptop/;
  const cartes = { type: 'carteGraphique', niveau: 6, qte: 8 };

  // Un colis de cartes, sans rien pour les recevoir : on l'ouvre sur place.
  p.etat.main = { colis: [cartes] };
  assert.doesNotMatch(consigne('petitHangar').phrase, chezSoi);
  p.etat.main = { ...cartes };
  assert.equal(consigne('petitHangar').phrase, 'Pose ça par terre : il faut d’abord une tour');
  // Même une carte de joueur, qui irait dans le PC de l'appartement : ici, on attend la tour.
  p.etat.main = { type: 'carteGraphique', niveau: 1, qte: 1 };
  assert.equal(consigne('petitHangar').phrase, 'Pose ça par terre : il faut d’abord une tour');
  assert.match(consigne('appart', true).phrase, /établi/);

  // Tour en place : les palettes d'abord, puis les cartes.
  tenir(p, { type: 'tour', niveau: 0 });
  assert.match(consigne('petitHangar').phrase, /FIT/);
  assert.ok(p.monter('petitHangar', 0));
  p.etat.main = { colis: [cartes] };
  assert.equal(consigne('petitHangar').phrase, 'Ouvre le colis près de cet emplacement');
  p.etat.main = { ...cartes };
  assert.equal(consigne('petitHangar').phrase, 'Pose ça par terre : il faut d’abord une palette');
  tenir(p, { type: 'palette', niveau: 0 });
  assert.ok(p.monter('petitHangar', 0));
  p.etat.main = { ...cartes };
  assert.match(consigne('petitHangar').phrase, /FIT/);
  assert.ok(p.monter('petitHangar', 0));
  // La palette est pleine, la tour en attend d'autres.
  p.etat.main = { ...cartes };
  assert.equal(consigne('petitHangar').phrase, 'Pose ça par terre : il faut d’abord une autre palette');

  // Une palette à moitié pleine dans la deuxième tour : c'est elle qu'on montre.
  assert.ok(p.debloquer('petitHangar', 1));
  tenir(p, { type: 'tour', niveau: 2 });
  assert.ok(p.monter('petitHangar', 1));
  tenir(p, { type: 'palette', niveau: 2 });
  assert.ok(p.monter('petitHangar', 1));
  tenir(p, { type: 'carteGraphique', niveau: 5, qte: 6 });
  assert.ok(p.monter('petitHangar', 1));
  p.etat.main = { ...cartes, qte: 1 };
  const { cible } = consigne('petitHangar');
  assert.ok(Math.hypot(cible.x - EMPLACEMENTS.petitHangar[1].x, cible.z - EMPLACEMENTS.petitHangar[1].z) < 0.01);

  // Un boîtier livré au hangar par erreur se monte bien à la maison.
  p.debloquer('appart', 1);
  p.etat.main = { type: 'boitier', niveau: 0, qte: 1 };
  assert.equal(consigne('petitHangar').phrase, 'Rentre monter ça chez toi');
  assert.match(consigne('appart', true).phrase, /établi/);
  // Et une tour, de la rue, part au hangar.
  tenir(p, { type: 'tour', niveau: 0 });
  p.debloquer('petitHangar', 2);
  assert.equal(consigne('appart').phrase, 'Emporte ça au petit hangar');
});

test('à Noël, un seul cadeau par an, et jamais avant la première machine', () => {
  const p = nouvelle();
  const recus = [];
  p.sur('cadeau', ({ articles }) => recus.push(...articles));
  assert.equal(p.offrir('sapin', 2026), false, 'rien ne tourne encore');
  p.etat.stats.machines = 1;
  assert.equal(p.offrir('sapin', 2026), true);
  assert.equal(p.offrir('sapin', 2026), false);
  const suite = new Partie({ etat: restaurerEtat(JSON.parse(JSON.stringify(p.etat))) });
  assert.equal(suite.offrir('sapin', 2026), false, 'la sauvegarde s’en souvient');
  assert.equal(p.offrir('sapin', 2027), true);
  assert.deepEqual(recus, [{ deco: 'sapin' }, { deco: 'sapin' }]);
  const ancienne = JSON.parse(JSON.stringify(p.etat));
  delete ancienne.cadeaux;
  assert.deepEqual(restaurerEtat(ancienne).cadeaux, []);

  const le = (a, m, j) => new Date(a, m - 1, j, 12);
  assert.deepEqual([le(2026, 11, 30), le(2026, 12, 1), le(2027, 1, 6), le(2027, 1, 7)].map(cestNoel), [false, true, true, false]);
  assert.equal(anneeNoel(le(2027, 1, 2)), 2026);
});

test('une consigne se suit à la lettre : ce qu’elle fait prendre se monte, ce qu’elle fait allumer s’allume', () => {
  const p = nouvelle(1e12);
  monterPack(p, CONFIG.packs[0].id, 0);
  p.allumer('appart', 0);
  p.etat.stats.contrats = 1;
  const consigne = (lieu = 'petitHangar') => guide(p, lieu, { porteOuverte: false, dedans: lieu === 'appart' });
  const vers = (cible, lieu, rang) => Math.hypot(cible.x - EMPLACEMENTS[lieu][rang].x, cible.z - EMPLACEMENTS[lieu][rang].z) < 0.01;
  const poser = (objet, lieu) => p.poserPiece({ qte: 1, ...objet }, { ...LIVRAISONS[lieu], cap: 0 });
  for (const id of ['petitHangar', 'moyenHangar']) p.acheterLieu(id);

  // Les cartes sont au petit hangar, qui attend sa tour ; celle du moyen hangar en manque aussi. On ne tourne pas en rond.
  tenir(p, { type: 'tour', niveau: 0 });
  p.monter('moyenHangar', 0);
  tenir(p, { type: 'palette', niveau: 0, qte: 4 });
  p.monter('moyenHangar', 0);
  const cartes = poser({ type: 'carteGraphique', niveau: 3, qte: 16 }, 'petitHangar');
  assert.equal(consigne().phrase, 'Commande des cartes graphiques pour ta tour');
  p.prendrePiece(cartes.id);
  assert.match(consigne().phrase, /^Pose ça par terre : il faut d’abord une tour$/);
  p.viderMain();

  // Une tour qui tourne et une autre à finir : les cartes vont à celle qui attend, même si la première a de la place.
  p.installerTour('petitHangar', CONFIG.packsTour[0]);
  p.emplacement('petitHangar', 0).machine.palettes[3].gpu = [];
  p.debloquer('petitHangar', 1);
  for (const objet of [{ type: 'tour', niveau: 0 }, { type: 'palette', niveau: 0, qte: 4 }]) {
    tenir(p, objet);
    assert.match(consigne().phrase, /FIT/);
    p.monter('petitHangar', 1);
  }
  tenir(p, { type: 'carteGraphique', niveau: 3, qte: 8 });
  assert.ok(vers(consigne().cible, 'petitHangar', 1));
  p.monter('petitHangar', 1);
  assert.equal(consigne().phrase, 'Branche ta tour');
  p.brancher('petitHangar', 1);
  while (/courant/.test(consigne().phrase)) assert.ok(p.ameliorerElectricite('petitHangar'));
  assert.equal(consigne().phrase, 'Allume ta tour');
  assert.ok(p.allumer('petitHangar', 1));

  // Au maximum du tableau, une tour de trop ne s'allumera jamais : la consigne passe à autre chose.
  p.etat.lieux.petitHangar.electricite = 2;
  for (const rang of [2, 3]) {
    p.debloquer('petitHangar', rang);
    p.installerTour('petitHangar', CONFIG.packsTour.at(-1));
  }
  assert.equal(p.emplacement('petitHangar', 3).machine.marche, false);
  assert.doesNotMatch(consigne().phrase, /Allume|courant|Petit hangar/);
});

test('la consigne regarde d’abord ce qui attend ici, et ne vend rien trop vite', () => {
  const p = nouvelle(1e9);
  monterPack(p, CONFIG.packs[0].id, 0);
  p.allumer('appart', 0);
  p.etat.stats.contrats = 1;
  p.etat.main = null;
  const consigne = (lieu, dedans = lieu === 'appart') => guide(p, lieu, { porteOuverte: true, dedans });
  const colis = (articles, lieu) => p.poserColis(articles, { ...LIVRAISONS[lieu], cap: 0 });

  // Une carte de data center sans hangar, un boîtier sans place : ils serviront, on ne les brade pas.
  p.etat.main = { type: 'carteGraphique', niveau: 12, qte: 1 };
  assert.equal(consigne('appart').phrase, 'Pose ça par terre : il faut d’abord un hangar');
  p.etat.main = { type: 'boitier', niveau: 0, qte: 1 };
  assert.equal(consigne('appart').phrase, 'Tout est plein : pose ça et débloque un emplacement');
  p.etat.main = { type: 'memoire', niveau: 0, qte: 1 };
  assert.equal(consigne('appart').phrase, 'Tu as déjà mieux : revends ça au bac vert');

  p.acheterLieu('petitHangar');
  colis([{ type: 'boitier', niveau: 0, qte: 1 }], 'appart');
  colis([{ type: 'palette', niveau: 0, qte: 1 }], 'petitHangar');
  p.etat.main = null;
  assert.equal(consigne('petitHangar').cible.x, LIVRAISONS.petitHangar.x, 'le colis d’ici d’abord');
  assert.equal(consigne('appart').cible.x, LIVRAISONS.appart.x);

  // Un pack de PC livré au hangar se rapporte d'un coup, sans l'ouvrir : sa carte pourrait attendre une tour, pas le reste.
  p.debloquer('appart', 1);
  p.etat.main = { colis: CONFIG.montage.map((type) => ({ type, niveau: 0, qte: 1 })) };
  assert.equal(consigne('petitHangar').phrase, 'Rentre ouvrir le colis chez toi');

  // Une grosse carte attend par terre, l'alimentation ne suit pas : c'est elle qu'on commande, assez forte.
  p.etat.colis = [];
  p.etat.main = null;
  p.emplacement('appart', 0).machine.gpu = [];
  p.emplacement('appart', 0).machine.marche = false;
  p.poserPiece({ type: 'carteGraphique', niveau: 4, qte: 1 }, { x: 1, y: 3.2, z: -10, cap: 0 });
  assert.match(consigne('appart').phrase, /^Commande une alimentation d’au moins 750 W/);
  p.poserPiece({ type: 'alimentation', niveau: 1, qte: 1 }, { x: 1, y: 3.2, z: -10, cap: 0 });
  assert.equal(consigne('appart').phrase, 'Prends l’alimentation');
});
