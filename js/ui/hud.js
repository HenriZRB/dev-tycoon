import { MathUtils, Vector3 } from '../lib/three.js';
import { $, cache, classe, creer, entier, euros, heureTexte, nombre, texte } from './dom.js';
import { icone } from './icones.js';

/** Affichage par-dessus la 3D : argent, objectif, invite d'action, messages. */

const p = new Vector3();

export function creerHud({ surSaut, surAction, surPoser, surMenu }) {
  const elements = {
    argent: $('argent'), revenu: $('revenu'), heure: $('heure'), puissance: $('puissance'), courant: $('courant'),
    objectif: $('objectif'), objectifTexte: $('objectif-texte'), invite: $('invite'), inviteTexte: $('invite-texte'), inviteDetail: $('invite-detail'),
    action: $('bouton-action'), actionTexte: $('bouton-action-texte'), poser: $('bouton-poser'), viseur: $('viseur'), repere: $('repere'), repereTexte: $('repere-distance'),
    messages: $('messages'), info: $('info'),
  };
  $('bouton-saut').append(icone('saut', 30));
  $('bouton-menu').append(icone('menu'));
  elements.poser.prepend(icone('poser', 20));
  $('puissance-icone').append(icone('puce', 17));
  $('courant-icone').append(icone('eclair', 17));
  $('repere-icone').append(icone('cible', 20));

  const appui = (bouton, action) => bouton.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    action();
  });
  appui($('bouton-saut'), surSaut);
  appui(elements.action, surAction);
  appui(elements.invite, surAction);
  appui(elements.poser, surPoser);
  $('bouton-menu').addEventListener('click', surMenu);

  let argentAffiche = null;

  /** Projette un point du monde sur l'écran. Renvoie null s'il est derrière. */
  function projeter(point, camera) {
    p.copy(point).project(camera);
    if (p.z > 1) return null;
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
  }

  return {
    elements,

    chiffres(partie, lieu, dt) {
      const { etat } = partie;
      // Le compteur glisse vers la vraie somme : c'est plus agréable quand ça tombe.
      if (argentAffiche === null || Math.abs(etat.argent - argentAffiche) < 0.5) argentAffiche = etat.argent;
      else argentAffiche = MathUtils.lerp(argentAffiche, etat.argent, Math.min(1, dt * 9));
      texte(elements.argent, euros(argentAffiche));
      const revenu = partie.revenu();
      texte(elements.revenu, `+${nombre(revenu)}\u00a0€/s`);
      classe(elements.revenu, 'nul', revenu <= 0);
      texte(elements.heure, heureTexte(etat.heure));
      texte(elements.puissance, `${nombre(partie.puissance())}\u00a0TF`);
      const charge = partie.charge(lieu);
      const capacite = partie.capacite(lieu);
      texte(elements.courant, `${entier(charge)}\u00a0/\u00a0${entier(capacite)}\u00a0W`);
      classe(elements.courant.parentElement, 'alerte', charge / capacite > 0.9);
    },

    objectif(phrase) {
      cache(elements.objectif, !phrase);
      if (phrase) texte(elements.objectifTexte, phrase);
    },

    /** Repère flottant vers l'objectif. */
    repere(point, camera, joueur) {
      if (!point) {
        cache(elements.repere, true);
        return;
      }
      cache(elements.repere, false);
      const d = joueur.distanceTo(point);
      p.copy(point).applyMatrix4(camera.matrixWorldInverse);
      const devant = p.z < 0;
      const angle = Math.atan2(p.x, -p.z);
      const ecran = projeter(point, camera);
      const marge = 34;
      let x;
      let y;
      if (devant && ecran) {
        x = ecran.x;
        y = ecran.y - 26;
      } else {
        x = angle > 0 ? innerWidth : 0;
        y = innerHeight * 0.5;
      }
      const bx = MathUtils.clamp(x, marge, innerWidth - marge);
      const by = MathUtils.clamp(y, 118, innerHeight - 190);
      elements.repere.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
      classe(elements.repere, 'bord', bx !== x || by !== y);
      elements.repere.style.opacity = d < 1.7 ? '0' : '1';
      texte(elements.repereTexte, `${Math.round(d)}\u00a0m`);
    },

    /** Invite d'action près de l'objet visé. choix : { texte, detail, ok, point } ou null. */
    invite(choix, tient) {
      const visible = Boolean(choix);
      cache(elements.invite, !visible);
      cache(elements.action, !(visible && choix.ok));
      cache(elements.poser, !tient);
      classe(elements.viseur, 'actif', visible && choix.ok);
      if (!visible) return;
      texte(elements.inviteTexte, choix.texte);
      texte(elements.inviteDetail, choix.detail ?? '');
      cache(elements.inviteDetail, !choix.detail);
      classe(elements.invite, 'refus', !choix.ok);
      classe(elements.invite, 'fit', choix.fit === true);
      classe(elements.action, 'fit', choix.fit === true);
      texte(elements.actionTexte, choix.court ?? choix.texte);
    },

    message(phrase, style = '') {
      const m = creer('p', { classe: `message ${style}`.trim(), texte: phrase });
      elements.messages.append(m);
      while (elements.messages.children.length > 3) elements.messages.firstElementChild.remove();
      setTimeout(() => {
        m.classList.add('sortie');
        setTimeout(() => m.remove(), 260);
      }, 3400);
    },
  };
}
