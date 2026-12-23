/**
 * Un robot joue la partie entière : il achète toujours ce qui rapporte le plus vite,
 * en comptant le temps des gestes. Sert à vérifier le rythme du jeu.
 * Seul : node tests/robot.mjs affiche les étapes.
 */
import { pathToFileURL } from 'node:url';
import { CONFIG } from '../js/config.js';
import { infos, nouveauPC, nouvelleTour, prixPiece, puissance, watts } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';

const GESTE = 3.2; // secondes par action du joueur
const HANGARS = ['petitHangar', 'moyenHangar', 'grandHangar'];

export function jouer({ heuresMax = 14, graine = 11 } = {}) {
  let g = graine;
  const p = new Partie({ alea: () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; } });
  const { lieux: L } = p.etat;
  const jalons = new Map();
  const noter = (nom) => { if (nom && !jalons.has(nom)) jalons.set(nom, { temps: p.etat.temps, revenu: p.revenu() }); };

  const signer = () => {
    const valeur = (o) => o.paie / o.part / o.heures;
    for (const o of [...p.etat.contrats.offres].sort((a, b) => valeur(b) - valeur(a))) if (p.partReservee() + o.part <= CONFIG.contrats.partMax) p.accepterContrat(o.id);
  };
  const attendre = (s) => {
    p.avancer(s);
    signer();
  };
  const pc = (pieces) => {
    const m = nouveauPC(pieces.boitier);
    for (const [t, n] of Object.entries(pieces)) if (t === 'carteGraphique') m.gpu.push(n); else m.pieces[t] = n;
    return Object.assign(m, { courant: true, reseau: true, marche: true });
  };
  const tour = (pack) => {
    const m = nouvelleTour(pack.tour);
    m.palettes = m.palettes.map(() => ({ niveau: pack.palette, gpu: Array(infos('palette', pack.palette).gpu).fill(pack.carte) }));
    return Object.assign(m, { courant: true, reseau: true, marche: true });
  };
  const valeur = (m) => m.palettes.reduce((s, q) => s + q.gpu.reduce((a, n) => a + prixPiece('carteGraphique', n), prixPiece('palette', q.niveau)), prixPiece('tour', m.niveau));
  const { taux, exposant } = CONFIG.ia;
  const gain = (tf) => taux * ((p.puissance() + tf) ** exposant - p.puissance() ** exposant) * p.bonusIA();
  const marge = (id) => p.capacite(id) - p.charge(id);

  function idees() {
    const liste = [];
    const ajouter = (prix, rapport, duree, faire, nom) => { if (rapport > 0) liste.push({ prix, rapport, duree, faire, nom }); };
    const appart = L.appart.emplacements;
    const vide = (e) => e.findIndex((x) => x.ouvert && !x.machine);
    const ferme = (e) => e.findIndex((x) => !x.ouvert);
    for (const pack of CONFIG.packs) {
      const rang = vide(appart) >= 0 ? vide(appart) : ferme(appart);
      const m = pc(pack.pieces);
      if (rang < 0 || watts(m) > marge('appart')) continue;
      const place = appart[rang].ouvert ? 0 : CONFIG.lieux.appart.emplacements[rang];
      ajouter(p.prixPack(pack) + place, gain(puissance(m)), 6 + 14 * GESTE, () => {
        appart[rang] = { ouvert: true, machine: m };
        p.etat.argent -= p.prixPack(pack) + place;
      }, `PC ${rang + 1}`);
    }
    for (const e of appart) {
      if (!e.machine) continue;
      for (const type of CONFIG.montage) {
        const actuel = type === 'carteGraphique' ? Math.min(...e.machine.gpu) : e.machine.pieces[type];
        const suivant = CONFIG.pieces[type].modeles[actuel + 1];
        if (!suivant || suivant.pro) continue;
        const essai = structuredClone(e.machine);
        if (type === 'carteGraphique') essai.gpu[essai.gpu.indexOf(actuel)] = actuel + 1; else essai.pieces[type] = actuel + 1;
        if (watts(essai) > infos('alimentation', essai.pieces.alimentation).watts || watts(essai) - watts(e.machine) > marge('appart')) continue;
        const prix = suivant.prix - Math.floor(prixPiece(type, actuel) * CONFIG.reprise);
        ajouter(prix, gain(puissance(essai) - puissance(e.machine)), 6 + 4 * GESTE, () => { p.etat.argent -= prix; e.machine = essai; }, null);
      }
    }
    for (const id of Object.keys(L)) {
      const suivante = L[id].achete && p.electriciteSuivante(id);
      if (suivante && p.charge(id) > 0.55 * p.capacite(id)) ajouter(suivante.prix, p.revenuPlein() * 0.25, 6, () => p.ameliorerElectricite(id), `${id} : ${suivante.watts} W`);
    }
    const v = p.versionSuivante();
    if (v && p.etat.ia.travail === null && p.puissance() > 0 && v.travail / p.puissance() < 900) ajouter(v.prix, p.revenuPlein() * (v.bonus / p.bonusIA() - 1), 5, () => p.entrainerIA(), `IA ${v.nom}`);
    for (const id of HANGARS) {
      const { emplacements, prix: prixLieu, electricite } = CONFIG.lieux[id];
      if (!L[id].achete) {
        const pack = CONFIG.packsTour.filter((k) => watts(tour(k)) <= electricite[0].watts).sort((a, b) => gain(puissance(tour(b))) / (p.prixTour(b) + prixLieu) - gain(puissance(tour(a))) / (p.prixTour(a) + prixLieu))[0];
        ajouter(prixLieu + p.prixTour(pack), gain(puissance(tour(pack))), 40, () => { p.acheterLieu(id); p.etat.argent -= p.prixTour(pack); L[id].emplacements[0].machine = tour(pack); }, id);
        break;
      }
      const e = L[id].emplacements;
      const rang = vide(e) >= 0 ? vide(e) : ferme(e);
      for (const pack of CONFIG.packsTour) {
        const m = tour(pack);
        if (rang >= 0 && watts(m) <= marge(id)) {
          const place = e[rang].ouvert ? 0 : emplacements[rang];
          ajouter(p.prixTour(pack) + place, gain(puissance(m)), 6 + 9 * GESTE, () => { e[rang] = { ouvert: true, machine: m }; p.etat.argent -= p.prixTour(pack) + place; }, `${id} : tour ${rang + 1}`);
        }
        for (const x of e) {
          if (!x.machine || watts(m) - watts(x.machine) > marge(id)) continue;
          const prix = Math.max(1, p.prixTour(pack) - valeur(x.machine) * CONFIG.reprise);
          ajouter(prix, gain(puissance(m) - puissance(x.machine)), 6 + 9 * GESTE, () => { p.etat.argent -= prix; x.machine = m; }, null);
        }
      }
    }
    return liste;
  }

  while (p.etat.temps < heuresMax * 3600) {
    const revenu = Math.max(0.01, p.revenuPlein() * 1.35);
    const score = (i) => i.prix / i.rapport + Math.max(0, i.prix - p.etat.argent) / revenu;
    const but = idees().sort((a, b) => score(a) - score(b))[0];
    if (!but) {
      noter('fin');
      break;
    }
    if (p.etat.argent >= but.prix) {
      but.faire();
      noter(but.nom);
      attendre(but.duree);
    } else {
      attendre(1);
    }
  }
  return { partie: p, jalons };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { jalons, partie } = jouer();
  for (const [nom, { temps, revenu }] of jalons) console.log(`${(temps / 60).toFixed(1).padStart(7)} min  ${nom.padEnd(28)} ${Math.round(revenu).toLocaleString('fr-FR').padStart(9)} €/s`);
  console.log(partie.etat.stats.contrats, 'contrats');
}
