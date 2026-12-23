// Règles du jeu, sans affichage : node --test tests/logique.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONFIG } from '../js/config.js';
import { nouvelEtat, restaurerEtat } from '../js/logique/etat.js';
import { allure, nouveauPC, pieceManquante, puissance, temperature, watts } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';
import { charger, enregistrer } from '../js/sauvegarde.js';

/** Hasard reproductible. */
const alea = (graine) => () => {
  graine = (graine * 1664525 + 1013904223) >>> 0;
  return graine / 4294967296;
};

function nouvelle(argent = CONFIG.depart.argent) {
  const partie = new Partie({ alea: alea(7) });
  partie.etat.argent = argent;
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
  assert.equal(partie.puissance(), 27);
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
  assert.ok(partie.revenuPlein() > avant * 1.3);
});

test('une tour reçoit quatre palettes et enfile un lot de cartes', () => {
  const partie = nouvelle(1e8);
  assert.ok(partie.acheterLieu('petitHangar'));
  tenir(partie, { type: 'tour', niveau: 0 });
  assert.ok(partie.monter('petitHangar', 0));
  tenir(partie, { type: 'palette', niveau: 0, qte: 5 });
  for (let i = 0; i < 4; i += 1) assert.ok(partie.monter('petitHangar', 0));
  assert.equal(partie.monter('petitHangar', 0), false, 'pas de cinquième palette');
  tenir(partie, { type: 'carteGraphique', niveau: 5, qte: 16 });
  assert.ok(partie.monter('petitHangar', 0));
  const { machine } = partie.emplacement('petitHangar', 0);
  assert.equal(machine.palettes.reduce((s, p) => s + p.gpu.length, 0), 16);
  assert.equal(partie.etat.main, null);
  assert.ok(watts(machine) <= CONFIG.pieces.tour.modeles[0].watts);
  for (const cable of ['courant', 'reseau']) {
    partie.prendreCable(cable);
    partie.monter('petitHangar', 0);
  }
  assert.ok(partie.allumer('petitHangar', 0));
  assert.equal(partie.puissance(), 16 * 320 * 2);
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

test('une sauvegarde abîmée repart de zéro sans planter', () => {
  const lire = (texte) => charger({ getItem: () => texte });
  for (const texte of ['', '{', 'null', '[]', '{"version":1}', '{"version":99}', JSON.stringify({ ...nouvelEtat(), argent: 'beaucoup' }),
    JSON.stringify({ ...nouvelEtat(), argent: null }), JSON.stringify({ ...nouvelEtat(), lieux: 3 })]) assert.equal(lire(texte), null, texte.slice(0, 40));
  const etat = nouvelEtat();
  etat.lieux.appart.emplacements[0].machine = { ...nouveauPC(0), gpu: [0, 0, 0] };
  assert.equal(restaurerEtat(JSON.parse(JSON.stringify(etat))), null, 'trois cartes dans un petit boîtier');
  assert.equal(charger({ getItem: () => { throw new Error('bloqué'); } }), null);
});
