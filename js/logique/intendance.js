import { CONFIG } from '../config.js';
import { complete, puissance, tourPleine, watts } from './machines.js';
import { estDans } from './trajets.js';

/**
 * Les achats automatiques des robots : de quoi remplir les emplacements ouverts et vides, et le courant qui va avec.
 * Une commande à la fois, qui ne dépasse jamais une part de l'argent (CONFIG.robots.budget).
 */

/** Machines qui attendent déjà d'être montées dans ce lieu : en route, en carton, par terre ou dans des mains. */
function attendues({ etat }, lieu) {
  const { enRoute, colis, pieces, main, robots } = etat;
  const genre = CONFIG.lieux[lieu].machine;
  const base = genre === 'pc' ? 'boitier' : 'tour';
  const compter = (articles) => articles.reduce((s, a) => s + (a.pc ? Number(genre === 'pc') : a.type === base ? a.qte : 0), 0);
  const mains = [main, ...robots.filter((r) => r.lieu === lieu).map((r) => r.main)].filter(Boolean);
  return [
    ...enRoute.filter((c) => c.lieu === lieu).map((c) => c.articles), ...colis.filter((c) => estDans(lieu, c)).map((c) => c.articles),
    pieces.filter((p) => estDans(lieu, p)), ...mains.map((m) => m.colis ?? [m]),
  ].reduce((s, articles) => s + compter(articles), 0);
}

/** Le meilleur pack qu'on peut s'offrir et faire tourner, avec le palier électrique qui manque s'il en faut un. null s'il n'y en a pas. */
function choisir(partie, lieu, budget, promis) {
  const suivante = partie.electriciteSuivante(lieu);
  const marge = (capacite) => capacite - partie.charge(lieu) - promis;
  const pc = CONFIG.lieux[lieu].machine === 'pc';
  return (pc ? CONFIG.packs : CONFIG.packsTour).map((pack) => {
    const machine = pc ? pcDe(pack) : tourPleine(pack);
    const prix = pc ? partie.prixPack(pack) : partie.prixTour(pack);
    const besoin = watts(machine);
    const courant = besoin <= marge(partie.capacite(lieu)) ? null : suivante;
    return { pack, pc, prix, courant, force: puissance(machine), tient: besoin <= marge((courant ? suivante?.watts : partie.capacite(lieu)) ?? 0) };
  }).filter((o) => o.tient && o.prix + (o.courant?.prix ?? 0) <= budget).sort((a, b) => b.force - a.force)[0] ?? null;
}

const pcDe = ({ pieces: { carteGraphique, ...pieces } }) => ({ genre: 'pc', pieces, gpu: [carteGraphique] });

/** Passe une commande, si quelque chose manque quelque part. Vrai si l'argent est sorti. */
export function approvisionner(partie) {
  const budget = partie.etat.argent * CONFIG.robots.budget;
  for (const [lieu, l] of Object.entries(partie.etat.lieux)) {
    if (!l.achete) continue;
    // Une machine finie qui attend du courant passe avant une de plus.
    const eteintes = l.emplacements.map((e) => e.machine).filter((m) => m && complete(m) && !m.marche && !m.repos);
    const promis = eteintes.reduce((s, m) => s + watts(m), 0);
    const suivante = partie.electriciteSuivante(lieu);
    if (promis > partie.capacite(lieu) - partie.charge(lieu)) {
      if (suivante && suivante.prix <= budget) return partie.ameliorerElectricite(lieu);
      continue;
    }
    if (l.emplacements.filter((e) => e.ouvert && !e.machine).length <= attendues(partie, lieu)) continue;
    const choix = choisir(partie, lieu, budget, promis);
    if (!choix) continue;
    if (choix.courant) return partie.ameliorerElectricite(lieu);
    return choix.pc ? partie.commanderPack(lieu, choix.pack, false) : partie.commanderTour(lieu, choix.pack);
  }
  return false;
}

