/**
 * Un joueur automatique joue la partie entière : il achète toujours ce qui rapporte le plus vite, pièce par pièce,
 * en comptant le temps des gestes. Il entraîne son IA et place ses neurones. Sert à vérifier le rythme du jeu.
 * node tests/robot.mjs affiche les étapes ; « seul » : sans robots ; « auto » : ses robots agrandissent l'affaire, lui entraîne l'IA ;
 * « terminal » : jusqu'à ce lieu ; « etoiles » : il revend tout à chaque étoile.
 */
import { pathToFileURL } from 'node:url';
import { CONFIG } from '../js/config.js';
import { BRANCHES } from '../js/logique/cerveau.js';
import { offres, vide } from '../js/logique/compositions.js';
import { puissance, watts } from '../js/logique/machines.js';
import { Partie } from '../js/logique/partie.js';
import { LIVRAISONS } from '../js/monde/plan.js';

const GESTE = 3.2; // secondes par action du joueur
const LIEUX = Object.keys(CONFIG.lieux).filter((id) => id !== 'appart');
const ORDRE = ['tour', 'palette', ...CONFIG.montage];

/**
 * robots : en achète-t-il ? Il passe alors de vraies commandes, et ce sont eux qui montent les machines neuves. auto : ils agrandissent l'affaire,
 * et lui garde un quart de côté pour son IA. dernier : le dernier lieu qu'il s'autorise à acheter. etoiles : combien il en prend, dès qu'il peut.
 * flane : secondes qu'il passe à autre chose après chaque achat ; il ne relève alors ses mails qu'une fois par minute. 0 : il ne perd jamais un instant.
 * Renvoie aussi « creux » : les moments où il attendait un achat, lui ou son équipe, [{ temps, duree, prix }] ; et « cartes » : combien de chaque modèle ont été commandées.
 */
export function jouer({ heuresMax = 14, graine = 11, robots = true, auto = false, dernier = 'grandHangar', etoiles = 0, flane = 0 } = {}) {
  const HANGARS = LIEUX.slice(0, LIEUX.indexOf(dernier) + 1);
  let g = graine;
  const p = new Partie({ alea: () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; } });
  let L = p.etat.lieux;
  p.sur('livraison', ({ lieu, articles }) => {
    const { x, y, z, piles } = LIVRAISONS[lieu];
    const [dx, dz] = piles[p.etat.numero % piles.length];
    const { id } = p.poserColis(articles, { x: x + dx, y, z: z + dz, cap: 0 });
    // La première caisse, il l'ouvre lui-même.
    if (articles[0].robot && !p.robots.debout() && p.prendreColis(id)) p.deballerRobot({ x: 0.5, y: 3.2, z: -10.5, cap: 0 });
  });
  const jalons = new Map();
  const creux = [];
  let dernierAchat = 0;
  /** Un achat vient d'être fait : le temps passé à l'attendre. */
  const dater = (prix) => {
    creux.push({ temps: dernierAchat, duree: p.etat.temps - dernierAchat, prix });
    dernierAchat = p.etat.temps;
  };
  const cartes = new Map();
  const compter = (articles) => { for (const a of articles) if (a.type === 'carteGraphique') cartes.set(a.niveau, (cartes.get(a.niveau) ?? 0) + a.qte); };
  let vies = 0;
  /** Les étapes de chaque vie : « 2/remise » après la première étoile. */
  const noter = (nom) => {
    const cle = vies ? `${vies + 1}/${nom}` : nom;
    if (nom && !jalons.has(cle)) jalons.set(cle, { temps: p.etat.temps, revenu: p.revenu() });
  };
  p.sur('lieu-achete', ({ lieu }) => noter(lieu));
  p.sur('robot-achat', ({ achat }) => { compter(achat.articles); dater(achat.cout); });

  let courrier = 0;
  const signer = () => {
    if (p.etat.temps < courrier) return;
    courrier = p.etat.temps + (flane ? 60 : 0);
    for (const o of p.offresPrenables()) p.accepterContrat(o.id);
  };
  /** Ses neurones : la branche la moins remplie d'abord, celles qui font gagner de l'argent en tête. */
  const reflechir = () => {
    const ordre = ['flair', 'bagou', 'fidelite', ...BRANCHES].filter((id, i, l) => l.indexOf(id) === i && p.cerveau.prix(id) !== null).sort((a, b) => p.cerveau.niveau(a) - p.cerveau.niveau(b));
    if (ordre.length && p.cerveau.placer(ordre[0])) reflechir();
  };
  const attendre = (s) => {
    p.avancer(s);
    signer();
    reflechir();
    if (p.etoiles.prete()) noter('étoile');
    for (const m of [1, 2, 5, 10, 20]) if (p.etoiles.gagne() >= m * 1e6) noter(`${m} M€ gagnés`);
    if (robots) confier();
  };
  const { taux, exposant } = CONFIG.ia;
  /** Puissance totale au début du tour de réflexion : la recompter à chaque idée prendrait des heures. */
  let total = 0;
  const gain = (tf) => taux * ((total + tf) ** exposant - total ** exposant) * p.bonusIA();
  const marge = (id) => p.capacite(id) - p.charge(id) - enCours[id].reduce((s, m) => s + m.watts, 0);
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
  /** Machines commandées que les robots n'ont pas encore allumées, par lieu : [{ rang, tf, watts }]. */
  let enCours = {};
  const repartir = () => { L = p.etat.lieux; enCours = Object.fromEntries(Object.keys(L).map((id) => [id, []])); };
  repartir();
  p.sur('allumage', ({ lieu, rang }) => { enCours[lieu] = enCours[lieu].filter((m) => m.rang !== rang); });
  /** Monte ces pièces de ses mains, avec les vraies règles du jeu, et revend les anciennes. */
  const poser = (lieu, rang, articles) => {
    for (const a of [...articles].sort((x, y) => ORDRE.indexOf(x.type) - ORDRE.indexOf(y.type))) {
      p.etat.main = { ...a };
      p.monter(lieu, rang);
      if (p.main) p.recycler();
    }
    const { machine } = L[lieu].emplacements[rang];
    Object.assign(machine, { courant: true, reseau: true });
    if (!machine.marche) p.allumer(lieu, rang);
  };

  const equipe = () => p.robots.equipe().length > 0;
  function idees() {
    total = p.puissance() + Object.values(enCours).flat().reduce((t, m) => t + m.tf, 0);
    const liste = [];
    const ajouter = (prix, rapport, duree, faire, nom, net = prix) => { if (rapport > 0) liste.push({ prix, net, rapport, duree, faire, nom }); };
    if (robots && p.puissance() > 0 && p.robots.prochain() && !p.etat.enRoute.some((c) => c.articles[0].robot)) {
      // Le premier fait surtout gagner du temps ; les autres, la maintenance d'un lieu de plus.
      const id = p.robots.prochain();
      ajouter(CONFIG.robots.prix, p.etat.robots.length ? p.revenuPlein() * CONFIG.robots.maintenance : CONFIG.robots.prix / 240, 3 * GESTE, () => p.acheterRobot('appart'), CONFIG.robots.noms[id]);
    }
    const v = p.versionSuivante();
    if (v && p.etat.ia.travail === null && p.puissance() > 0 && v.travail / p.puissance() < 900) ajouter(v.prix, p.revenuPlein() * (v.bonus / p.bonusIA() - 1), 5, () => p.entrainerIA(), `IA ${v.nom}`);
    // Le reste, c'est l'affaire de ses robots.
    if (equipe()) return liste;
    /** Ce qu'une machine, neuve ou déjà là, gagnerait à chaque commande possible. Les robots montent les neuves, il change les pièces lui-même. */
    const machine = (id, rang, m, reste, entree = 0) => {
      const acces = L[id].emplacements[rang].ouvert ? 0 : CONFIG.lieux[id].emplacements[rang];
      const neuve = !m;
      const [tf, conso] = neuve ? [0, 0] : [puissance(m), watts(m)];
      for (const o of offres(m ?? vide(CONFIG.lieux[id].machine))) {
        if (o.watts - conso > reste) continue;
        const prix = entree + acces + o.prix;
        const gestes = o.articles.length + (neuve ? 3 : 1);
        ajouter(prix, gain(o.tf - tf), neuve && aides() ? 3 * GESTE : 6 + gestes * GESTE, () => {
          if (entree) p.acheterLieu(id);
          if (acces) p.debloquer(id, rang);
          compter(o.articles);
          if (neuve && aides()) {
            if (p.commander(id, o.articles.map((a) => ({ ...a, pour: `${id}/${rang}` })), o.prix)) enCours[id].push({ rang, tf: o.tf, watts: o.watts });
          } else if (p.payer(o.prix)) poser(id, rang, o.articles);
        }, entree ? id : neuve ? `${id === 'appart' ? 'PC' : `${id} : tour`} ${rang + 1}` : null, prix - o.reprise);
      }
    };
    for (const [id, l] of Object.entries(L)) {
      if (!l.achete) continue;
      const suivante = p.electriciteSuivante(id);
      if (suivante && p.charge(id) > 0.55 * p.capacite(id)) ajouter(suivante.prix, p.revenuPlein() * 0.25, 6, () => p.ameliorerElectricite(id), `${id} : ${suivante.watts} W`);
      const reste = marge(id);
      const vues = new Set();
      l.emplacements.forEach((e, rang) => {
        const pris = enCours[id].some((m) => m.rang === rang) || (e.machine && !e.machine.marche);
        // Deux machines pareilles se valent, et l'emplacement fermé n'intéresse que s'il n'y a plus de place ouverte.
        const cle = e.machine ? JSON.stringify([e.machine.pieces, e.machine.gpu, e.machine.niveau, e.machine.palettes]) : 'vide';
        if (pris || vues.has(cle)) return;
        vues.add(cle);
        machine(id, rang, e.machine, reste);
      });
    }
    const suivant = HANGARS.find((id) => !L[id].achete);
    if (suivant) machine(suivant, 0, null, CONFIG.lieux[suivant].electricite[0].watts, CONFIG.lieux[suivant].prix);
    return liste;
  }

  while (p.etat.temps < heuresMax * 3600) {
    if (vies < etoiles && p.etoiles.prete()) {
      p.etoiles.renaitre();
      vies += 1;
      repartir();
      attendre(20);
    }
    const revenu = Math.max(0.01, p.revenuPlein() * 1.35);
    const score = (i) => i.net / i.rapport + Math.max(0, i.prix - p.etat.argent) / revenu;
    const but = idees().reduce((a, b) => (a && score(a) <= score(b) ? a : b), null);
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
      dater(but.prix);
      but.faire();
      noter(but.nom);
      attendre(but.duree + flane);
    } else {
      // Encore loin du compte : on repasse un peu moins souvent.
      attendre(Math.min(6, Math.max(1, ((but.prix - p.etat.argent) / revenu) * 0.2)));
    }
  }
  return { partie: p, jalons, creux, cartes };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { jalons, partie } = jouer({ robots: !process.argv.includes('seul'), auto: process.argv.includes('auto'), dernier: LIEUX.find((id) => process.argv.includes(id)), etoiles: process.argv.includes('etoiles') ? 10 : 0, heuresMax: process.argv.includes('etoiles') ? 6 : 14 });
  for (const [nom, { temps, revenu }] of jalons) console.log(`${(temps / 60).toFixed(1).padStart(7)} min  ${nom.padEnd(28)} ${Math.round(revenu).toLocaleString('fr-FR').padStart(9)} €/s`);
  console.log(partie.etat.stats.contrats, 'contrats');
}
