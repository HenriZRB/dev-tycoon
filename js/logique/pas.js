import { CONFIG } from '../config.js';
import { encombrement, lourd } from './contexte.js';
import { CORPS, ecart, estDans, LARGE } from './trajets.js';

/** Comment un robot marche : il suit son chemin, contourne ce qui traîne, laisse passer, et ne reste jamais bloqué. */

const { marche, charge } = CONFIG.robots;
/** La place qu'on laisse au joueur et aux visiteurs, puis entre deux robots. */
const [PASSAGE, COUDES] = [0.62, 0.5];
const angle = (a) => ((a % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;

/** Ce qu'il vaut mieux contourner : ce qui est posé par terre, les autres, le joueur. */
function genes(robots, robot, vie) {
  const { pieces, colis } = robots.partie.etat;
  return [
    ...[...pieces, ...colis].filter((o) => estDans(vie.lieu, o)).map((o) => ({ x: o.x, z: o.z, r: encombrement(o) + 0.12 })),
    ...[...robots.autres(robot), ...robots.passants(vie.lieu)].map(({ x, z }) => ({ x, z, r: 0.55 })),
  ];
}

/** Quelqu'un barre-t-il le chemin, juste devant ? Celui qui ne bouge pas se contourne, sauf s'il est vraiment dans nos pieds. Le plus ancien passe le premier. */
function barre(robots, robot, vie, vers) {
  const devant = (o, d, a) => ecart(o, vie) < d && Math.abs(angle(Math.atan2(o.x - vie.x, o.z - vie.z) - vers)) < a;
  const rang = (id) => robots.liste.findIndex((r) => r.id === id);
  return robots.passants(vie.lieu).some((o) => devant(o, 0.8, 0.8))
    || robots.autres(robot).some((o) => (o.allure < 0.1 ? devant(o, 0.46, 0.7) : rang(o.id) < rang(robot.id) && devant(o, 0.8, 0.8)));
}

/** Laisse tomber cette tâche un moment, et tout ce qu'elle réservait. */
function renoncer(robots, vie, secondes) {
  for (const cle of vie.tache.cles) robots.attentes.set(cle, robots.partie.etat.temps + secondes);
  Object.assign(vie, { tache: null, trajet: null, gene: 0, bouche: 1, allure: 0 });
}

/** Avance d'un pas vers le point de sa tâche. Vrai tant qu'il reste du chemin. */
export function marcher(robots, robot, vie, dt) {
  const { tache } = vie;
  const { main } = robot;
  const { entrain } = robots;
  const gros = main?.type === 'tour' || lourd(main?.colis ?? []);
  // Du monde autour de lui : il revoit souvent son chemin.
  vie.revoir -= dt;
  if (vie.revoir <= 0 && !vie.passe && vie.trajet?.length && [...robots.autres(robot), ...robots.passants(vie.lieu)].some((o) => ecart(o, vie) < 1.8)) vie.trajet = null;
  if (!vie.trajet || (!vie.trajet.length && ecart(vie, tache.point) > 0.3)) {
    vie.revoir = 0.3;
    vie.trajet = ecart(vie, tache.point) < 0.04 ? [] : robots.sols.chemin(vie.lieu, vie, tache.point, genes(robots, robot, vie), gros ? LARGE : CORPS);
    if (!vie.trajet) {
      // Un meuble bloque tout : on s'occupe d'autre chose, et l'on réessaiera.
      renoncer(robots, vie, 6);
      return true;
    }
  }
  const [but] = vie.trajet;
  if (!but) {
    vie.allure = 0;
    const reste = angle(tache.point.cap - vie.cap);
    vie.cap += reste * (1 - Math.exp(-dt * 11 * entrain));
    return Math.abs(reste) > 0.5;
  }
  const vers = Math.atan2(but.x - vie.x, but.z - vie.z);
  vie.passe = Math.max(0, vie.passe - dt);
  if (!vie.passe && barre(robots, robot, vie, vers)) {
    vie.allure *= Math.exp(-dt * 14);
    vie.gene += dt;
    // Rien ne bouge : on force un peu le passage, puis on fait autre chose.
    if (vie.gene > 1.4) vie.passe = 0.8;
    if (vie.gene > 4) renoncer(robots, vie, 3);
    return true;
  }
  if (!vie.passe) vie.gene = Math.max(0, vie.gene - dt * 0.5);
  // On accélère en partant, on ralentit en arrivant et dans les virages serrés.
  const reste = vie.trajet.reduce((s, p, i) => s + ecart(p, i ? vie.trajet[i - 1] : vie), 0);
  const vise = Math.min(main ? charge : marche, 0.5 + reste * 3.2) * entrain * Math.max(0.25, Math.cos(angle(vers - vie.cap) * 0.7));
  vie.allure += (vise - vie.allure) * Math.min(1, dt * 9 * entrain);
  let pas = Math.max(0.2, vie.allure) * dt;
  while (pas > 0 && vie.trajet.length) {
    const [p] = vie.trajet;
    const d = ecart(vie, p);
    const k = d <= pas ? 1 : pas / d;
    vie.x += (p.x - vie.x) * k;
    vie.z += (p.z - vie.z) * k;
    pas -= d;
    if (k === 1) vie.trajet.shift();
  }
  vie.cap += angle(vers - vie.cap) * (1 - Math.exp(-dt * 12 * entrain));
  return true;
}

/** On ne se marche pas dessus : le joueur et ceux qui travaillent restent où ils sont, les autres s'écartent sans entrer dans un meuble. */
export function ecarter(robots, dt) {
  const la = robots.liste.map((r) => robots.vie(r.id)).filter((v) => !v.absent);
  la.forEach((vie, i) => {
    if (vie.ko) return;
    const pousser = (o, place) => {
      const d = ecart(o, vie);
      if (d >= place) return;
      const k = Math.min(place - d, 2.4 * dt) / Math.max(d, 0.01);
      Object.assign(vie, robots.sols.libre(vie.lieu, d < 0.01 ? { x: vie.x + 0.02, z: vie.z } : { x: vie.x + (vie.x - o.x) * k, z: vie.z + (vie.z - o.z) * k }));
      // Éteint, il reste là où on l'a poussé.
      if (vie.tache?.faire === 'eteint' && vie.t) vie.tache.point = { x: vie.x, z: vie.z, cap: vie.cap };
    };
    for (const o of robots.passants(vie.lieu)) pousser(o, PASSAGE);
    if (!vie.allure || vie.passe) return;
    la.forEach((o, j) => { if (o !== vie && o.lieu === vie.lieu && (j < i || !o.allure)) pousser(o, COUDES); });
  });
}
