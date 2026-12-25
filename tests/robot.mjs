/**
 * Un joueur automatique joue la partie entière : il achète toujours ce qui rapporte le plus vite,
 * en comptant le temps des gestes. Sert à vérifier le rythme du jeu.
 * node tests/robot.mjs affiche les étapes ; « seul » : sans robots ; « auto » : ses robots agrandissent l'affaire, lui entraîne l'IA ; « terminal » : jusqu'à ce lieu.
 */
import { pathToFileURL } from 'node:url';
import { CONFIG } from '../js/config.js';
import { catalogue, infos, nouveauPC, nouvelleTour, plusFaible, prixPiece, puissance, rang, watts } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';
import { LIVRAISONS } from '../js/monde/plan.js';

const GESTE = 3.2; // secondes par action du joueur
const LIEUX = Object.keys(CONFIG.lieux).filter((id) => id !== 'appart');

/**
 * robots : en achète-t-il ? Il passe alors de vraies commandes, et ce sont eux qui montent. auto : ils agrandissent l'affaire, et lui garde un quart de côté pour son IA.
 * dernier : le dernier lieu qu'il s'autorise à acheter. Renvoie aussi « creux » : les moments où rien n'était dans ses moyens, [{ temps, duree, prix }].
 */
export function jouer({ heuresMax = 14, graine = 11, robots = true, auto = false, dernier = 'grandHangar' } = {}) {
  const HANGARS = LIEUX.slice(0, LIEUX.indexOf(dernier) + 1);
  let g = graine;
  const p = new Partie({ alea: () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; } });
  const { lieux: L } = p.etat;
  p.sur('livraison', ({ lieu, articles }) => {
    const { x, y, z, piles } = LIVRAISONS[lieu];
    const [dx, dz] = piles[p.etat.numero % piles.length];
    const { id } = p.poserColis(articles, { x: x + dx, y, z: z + dz, cap: 0 });
    // La première caisse, il l'ouvre lui-même.
    if (articles[0].robot && !p.robots.debout() && p.prendreColis(id)) p.deballerRobot({ x: 0.5, y: 3.2, z: -10.5, cap: 0 });
  });
  const jalons = new Map();
  const creux = [];
  let vide = null;
  const noter = (nom) => { if (nom && !jalons.has(nom)) jalons.set(nom, { temps: p.etat.temps, revenu: p.revenu() }); };
  p.sur('lieu-achete', ({ lieu }) => noter(lieu));

  const signer = () => {
    for (const o of p.offresPrenables()) p.accepterContrat(o.id);
  };
  const attendre = (s) => {
    p.avancer(s);
    signer();
    if (robots) confier();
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
  /** Puissance totale au début du tour de réflexion : la recompter à chaque idée prendrait des heures. */
  let force = 0;
  const gain = (tf) => taux * ((force + tf) ** exposant - force ** exposant) * p.bonusIA();
  const marge = (id) => p.capacite(id) - p.charge(id) - promises(id).reduce((s, m) => s + watts(m), 0);
  const aides = () => p.etat.robots.some((r) => p.robots.monteur(r));
  /** Un robot pour monter, deux à partir du quatrième ; les autres entretiennent chacun un lieu, le plus puissant d'abord. */
  const confier = () => {
    const lieux = Object.keys(L).filter((id) => L[id].emplacements.some((e) => e.machine?.marche)).sort((a, b) => p.puissance(b) - p.puissance(a));
    const { robots: liste } = p.etat;
    const mains = liste.slice(liste.length > 3 ? 2 : 1);
    const libres = mains.filter((r) => !lieux.slice(0, mains.length).includes(r.poste));
    for (const id of lieux.slice(0, mains.length)) if (!p.robots.mainteneur(id)) p.robots.regler(libres.shift().id, { role: 'maintenance', poste: id });
    if (!auto) return;
    if (liste.length && !p.etat.equipe.garder) p.robots.garder(0.25);
    for (const r of liste) if (r.role === 'tout') p.robots.regler(r.id, { role: 'agrandir' });
  };
  /** Machines commandées que les robots n'ont pas encore allumées, dans ce lieu ou partout. */
  const enCours = Object.fromEntries(Object.keys(L).map((id) => [id, []]));
  const promises = (id = null) => (id ? enCours[id] : Object.values(enCours).flat());
  p.sur('allumage', ({ lieu, par }) => { if (par) enCours[lieu].shift(); });
  /** Ce qu'une machine de plus rapportera, une fois montées celles qui sont en route. */
  const enPlus = (m) => { const deja = promises().reduce((s, x) => s + puissance(x), 0); return gain(deja + puissance(m)) - gain(deja); };
  /** Les premières places libres attendent déjà leur machine. */
  const place = (id) => L[id].emplacements.flatMap((e, i) => (e.machine && !(e.machine.genre && enCours[id].length && !e.machine.marche) ? [] : [i]))[enCours[id].length] ?? -1;

  const equipe = () => p.robots.equipe().length > 0;
  function idees() {
    force = p.puissance();
    const liste = [];
    const ajouter = (prix, rapport, duree, faire, nom) => { if (rapport > 0) liste.push({ prix, rapport, duree, faire, nom }); };
    if (robots && p.puissance() > 0 && p.robots.prochain() && !p.etat.enRoute.some((c) => c.articles[0].robot)) {
      // Le premier fait surtout gagner du temps ; les autres, la maintenance d'un lieu de plus.
      const id = p.robots.prochain();
      ajouter(CONFIG.robots.prix, p.etat.robots.length ? p.revenuPlein() * CONFIG.robots.maintenance : CONFIG.robots.prix / 240, 3 * GESTE, () => p.acheterRobot('appart'), CONFIG.robots.noms[id]);
    }
    const v = p.versionSuivante();
    if (v && p.etat.ia.travail === null && p.puissance() > 0 && v.travail / p.puissance() < 900) ajouter(v.prix, p.revenuPlein() * (v.bonus / p.bonusIA() - 1), 5, () => p.entrainerIA(), `IA ${v.nom}`);
    // Le reste, c'est l'affaire de ses robots.
    if (equipe()) return liste;
    const appart = L.appart.emplacements;
    /** Une machine de plus dans ce lieu : commandée pour les robots, sinon montée de ses mains. */
    const machine = (id, m, prix, gestes, commander, nom) => {
      const rang = place(id);
      if (rang < 0 || watts(m) > marge(id)) return;
      const acces = L[id].emplacements[rang].ouvert ? 0 : CONFIG.lieux[id].emplacements[rang];
      ajouter(prix + acces, enPlus(m), aides() ? 3 * GESTE : 6 + gestes * GESTE, () => {
        if (acces) p.debloquer(id, rang);
        if (aides() && commander()) enCours[id].push(m);
        else {
          L[id].emplacements[rang].machine = m;
          p.etat.argent -= prix;
        }
      }, `${nom} ${rang + 1}`);
    };
    for (const pack of CONFIG.packs) machine('appart', pc(pack.pieces), p.prixPack(pack), 14, () => p.commanderPack('appart', pack, false), 'PC');
    for (const e of appart) {
      if (!e.machine?.marche) continue;
      for (const type of CONFIG.montage) {
        const actuel = type === 'carteGraphique' ? plusFaible(e.machine.gpu) : e.machine.pieces[type];
        const suivant = catalogue(type).find((m) => !m.pro && rang(type, m.niveau) > rang(type, actuel));
        if (!suivant) continue;
        const essai = structuredClone(e.machine);
        if (type === 'carteGraphique') essai.gpu[essai.gpu.indexOf(actuel)] = suivant.niveau; else essai.pieces[type] = suivant.niveau;
        if (watts(essai) > infos('alimentation', essai.pieces.alimentation).watts || watts(essai) - watts(e.machine) > marge('appart')) continue;
        const prix = suivant.prix - Math.floor(prixPiece(type, actuel) * CONFIG.reprise);
        ajouter(prix, gain(puissance(essai) - puissance(e.machine)), 6 + 4 * GESTE, () => { p.etat.argent -= prix; e.machine = essai; }, null);
      }
    }
    for (const id of Object.keys(L)) {
      const suivante = L[id].achete && p.electriciteSuivante(id);
      if (suivante && p.charge(id) > 0.55 * p.capacite(id)) ajouter(suivante.prix, p.revenuPlein() * 0.25, 6, () => p.ameliorerElectricite(id), `${id} : ${suivante.watts} W`);
    }
    for (const id of HANGARS) {
      const { emplacements, prix: prixLieu, electricite } = CONFIG.lieux[id];
      if (!L[id].achete) {
        const pack = CONFIG.packsTour.filter((k) => watts(tour(k)) <= electricite[0].watts).sort((a, b) => gain(puissance(tour(b))) / (p.prixTour(b) + prixLieu) - gain(puissance(tour(a))) / (p.prixTour(a) + prixLieu))[0];
        ajouter(prixLieu + p.prixTour(pack), gain(puissance(tour(pack))), 40, () => { p.acheterLieu(id); p.etat.argent -= p.prixTour(pack); L[id].emplacements[0].machine = tour(pack); }, id);
        break;
      }
      const e = L[id].emplacements;
      const place = marge(id);
      for (const pack of CONFIG.packsTour) {
        const m = tour(pack);
        const neuve = p.prixTour(pack);
        machine(id, m, neuve, 9, () => p.commanderTour(id, pack), `${id} : tour`);
        for (const x of e) {
          if (!x.machine?.marche || watts(m) - watts(x.machine) > place) continue;
          const prix = Math.max(1, neuve - valeur(x.machine) * CONFIG.reprise);
          ajouter(prix, gain(puissance(m) - puissance(x.machine)), 6 + 9 * GESTE, () => { p.etat.argent -= prix; x.machine = m; }, null);
        }
      }
    }
    return liste;
  }

  while (p.etat.temps < heuresMax * 3600) {
    const revenu = Math.max(0.01, p.revenuPlein() * 1.35);
    const score = (i) => i.prix / i.rapport + Math.max(0, i.prix - p.etat.argent) / revenu;
    const choix = idees();
    const but = choix.sort((a, b) => score(a) - score(b))[0];
    const moinsCher = Math.min(...choix.map((i) => i.prix));
    if (moinsCher <= p.etat.argent) vide = null;
    else if (vide) vide.duree = p.etat.temps - vide.temps;
    else creux.push(vide = { temps: p.etat.temps, duree: 0, prix: moinsCher });
    if (!but) {
      // Ses robots ont encore de quoi faire. Leur plan n'est revu qu'une fois par seconde : on le leur redemande.
      p.robots.prevoir();
      if (equipe() && (p.robots.plan || p.etat.enRoute.length || p.etat.colis.length || p.etat.robots.some((r) => r.chantier !== null))) {
        attendre(1);
        continue;
      }
      noter('fin');
      break;
    }
    if (p.etat.argent >= but.prix) {
      but.faire();
      noter(but.nom);
      attendre(but.duree);
    } else {
      // Encore loin du compte : on repasse un peu moins souvent.
      attendre(Math.min(6, Math.max(1, ((but.prix - p.etat.argent) / revenu) * 0.2)));
    }
  }
  return { partie: p, jalons, creux };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { jalons, partie } = jouer({ robots: !process.argv.includes('seul'), auto: process.argv.includes('auto'), dernier: LIEUX.find((id) => process.argv.includes(id)) });
  for (const [nom, { temps, revenu }] of jalons) console.log(`${(temps / 60).toFixed(1).padStart(7)} min  ${nom.padEnd(28)} ${Math.round(revenu).toLocaleString('fr-FR').padStart(9)} €/s`);
  console.log(partie.etat.stats.contrats, 'contrats');
}
