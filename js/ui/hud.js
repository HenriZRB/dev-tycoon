import { MathUtils, Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { $, cache, classe, creer, dureeTexte, entier, euros, nombre, texte, typo } from './dom.js';
import { aideManette, icone, touche } from './icones.js';

/** Affichage par-dessus la 3D : argent, consigne, invite d'action, messages. Que du texte, sans panneau. */

const p = new Vector3();

/** taille : { l, h } de l'image, tenue à jour par le moteur. */
export function creerHud({ taille, surAction, surPoser, surTourner, surKick, surClaque, surPouvoirSuivant, surMenu }) {
  const elements = {
    chiffres: $('chiffres'), argent: $('argent'), revenu: $('revenu'), puissance: $('puissance'), courant: $('courant'),
    objectif: $('objectif'), objectifTexte: $('objectif-texte'), invite: $('invite'), inviteTexte: $('invite-texte'), inviteDetail: $('invite-detail'),
    action: $('bouton-action'), actionTexte: $('bouton-action-texte'), poser: $('bouton-poser'), poserTexte: $('bouton-poser').querySelector('span'), viseur: $('viseur'), repere: $('repere'), repereTexte: $('repere-distance'),
    regal: $('regal'), evenement: $('evenement'), calin: $('calin'), parole: $('parole'), paroleTexte: $('parole-texte'), souffle: $('souffle'),
    messages: $('messages'), touche: $('invite-touche'), poserTouche: $('bouton-poser-touche'), tourner: $('bouton-tourner'), tournerTouche: $('bouton-tourner-touche'), touches: $('touches'),
    kick: $('bouton-kick'), kickTouche: $('bouton-kick-touche'), slap: $('bouton-slap'), slapTouche: $('bouton-slap-touche'),
    pouvoir: $('pouvoir'), pouvoirNom: $('pouvoir-nom'), pouvoirTexte: $('pouvoir-nom').querySelector('span'), pouvoirTouche: $('pouvoir-touche'), pouvoirBouton: $('bouton-pouvoir'),
    pouvoirJauge: $('bouton-pouvoir').querySelector('circle'), pouvoirCharge: $('pouvoir-charge'),
  };
  $('bouton-saut').append(icone('saut'));
  $('bouton-menu').append(icone('menu', 26));

  const appui = (bouton, action) => {
    bouton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      action();
    });
    // Sans cela, relâcher le doigt enverrait un clic à ce que l'action vient d'ouvrir.
    bouton.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  };
  appui(elements.action, surAction);
  appui(elements.invite, surAction);
  appui(elements.poser, surPoser);
  appui(elements.tourner, surTourner);
  appui(elements.kick, surKick);
  appui(elements.slap, surClaque);
  appui(elements.pouvoirNom, surPouvoirSuivant);
  $('bouton-menu').addEventListener('click', surMenu);

  let argentAffiche = null;
  let lignesBonus = 0;
  let jaugeAffichee = null;

  /** Projette un point du monde sur l'écran. Renvoie null s'il est derrière. */
  function projeter(point, camera) {
    p.copy(point).project(camera);
    if (p.z > 1) return null;
    return { x: (p.x * 0.5 + 0.5) * taille.l, y: (-p.y * 0.5 + 0.5) * taille.h };
  }

  let finAide = null;

  return {
    elements,

    /** Symboles à l'écran selon ce que le joueur a en main. */
    mode(mode, famille) {
      const manette = mode === 'manette';
      elements.touche.replaceChildren(manette ? touche('carre', famille, 22) : 'E');
      elements.poserTouche.replaceChildren(...(manette ? [touche('rond', famille, 22)] : []));
      elements.tournerTouche.replaceChildren(...(manette ? [touche('triangle', famille, 22)] : []));
      const touches = { clavier: (lettre) => [creer('kbd', { texte: lettre })], manette: (_, bouton) => [touche(bouton, famille, 22)] }[mode] ?? (() => []);
      elements.kickTouche.replaceChildren(...touches('F', 'r1'));
      elements.slapTouche.replaceChildren(...touches('C', 'l1'));
      elements.pouvoirTouche.replaceChildren(...touches('A', 'l2'));
      elements.touches.classList.remove('sortie');
      clearTimeout(finAide);
      if (!manette) {
        elements.touches.replaceChildren('ZQSD marcher, E agir, G poser, Espace sauter, M menu');
        return;
      }
      elements.touches.replaceChildren(...aideManette([['stickGauche', 'marcher'], ['stickDroit', 'regarder'], ['carre', 'agir'], ['rond', 'poser'], ['croix', 'sauter'], ['options', 'menu']], famille));
      // Le rappel des boutons s'efface une fois lu.
      finAide = setTimeout(() => elements.touches.classList.add('sortie'), 22000);
    },

    /** vitesse : combien de fois plus vite passe le temps. */
    chiffres(partie, lieu, dt, vitesse = 1) {
      const { etat } = partie;
      // Le compteur glisse vers la vraie somme : c'est plus agréable quand ça tombe.
      if (argentAffiche === null || Math.abs(etat.argent - argentAffiche) < 0.5) argentAffiche = etat.argent;
      else argentAffiche = MathUtils.lerp(argentAffiche, etat.argent, Math.min(1, dt * 9));
      texte(elements.argent, euros(argentAffiche));
      const revenu = partie.revenu();
      texte(elements.revenu, `+${nombre(revenu * vitesse)}\u00a0€/s${vitesse > 1 ? `, temps ×${vitesse}` : ''}`);
      // Ce qui donne un coup de pouce en ce moment : un bon repas, un chat content.
      const { regal, calin } = etat;
      const bonus = (element, nom, gain, reste) => {
        cache(element, !reste);
        if (reste) texte(element, `${nom} : +${Math.round(gain * 100)}\u00a0%, ${dureeTexte(reste)}`);
      };
      bonus(elements.regal, CONFIG.repas[regal?.nom]?.nom, regal?.gain, regal?.reste ?? 0);
      bonus(elements.calin, 'Ronron', CONFIG.chats.calin.gain, calin);
      // Et ce qui se passe en ville.
      const { actif } = partie.evenements;
      cache(elements.evenement, !actif);
      if (actif) {
        const debut = { buzz: `Buzz : gains ×${CONFIG.evenements.buzz.gain},`, pluie: `Billets : ${actif.attrapes},`, largage: 'Caisse :' }[actif.nom];
        texte(elements.evenement, `${debut} encore ${dureeTexte(actif.reste)}`);
      }
      const lignes = Number(Boolean(regal)) + Number(calin > 0) + Number(Boolean(actif));
      if (lignes !== lignesBonus) {
        lignesBonus = lignes;
        $('hud').style.setProperty('--bonus', lignes);
      }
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

    /** Ce que dit quelqu'un, au-dessus de sa tête. point : null pour effacer. */
    parole(point, phrase, camera) {
      const ecran = point ? projeter(point, camera) : null;
      cache(elements.parole, !ecran);
      if (!ecran) return;
      texte(elements.paroleTexte, typo(phrase));
      const large = Math.min(150, taille.l * 0.36);
      const x = MathUtils.clamp(ecran.x, large, taille.l - large);
      // Au-dessus, il y a déjà la consigne, les messages et, à gauche, les chiffres.
      const haut = taille.h > taille.l ? 268 : x - large < 150 ? 176 : 132;
      const y = MathUtils.clamp(ecran.y, haut, Math.max(haut, taille.h * 0.62));
      elements.parole.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    },

    /** Le souffle qui reste à un adversaire, au-dessus de sa tête. point : null pour effacer. */
    souffle(point, reste, camera) {
      const ecran = point ? projeter(point, camera) : null;
      cache(elements.souffle, !ecran);
      if (!ecran) return;
      [...elements.souffle.children].forEach((rond, i) => classe(rond, 'plein', i < reste));
      elements.souffle.style.transform = `translate(${ecran.x.toFixed(1)}px, ${Math.max(taille.h > taille.l ? 268 : 132, ecran.y).toFixed(1)}px)`;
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
        y = ecran.y - 14;
      } else {
        x = angle > 0 ? taille.l : 0;
        y = taille.h * 0.5;
      }
      const bx = MathUtils.clamp(x, marge, taille.l - marge);
      const by = MathUtils.clamp(y, 118, taille.h - 150);
      elements.repere.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
      elements.repere.style.opacity = d < 1.7 ? '0' : '1';
      texte(elements.repereTexte, `${Math.round(d)}\u00a0m`);
    },

    /** Invite d'action près de l'objet visé. choix : { texte, detail, ok, tourner } ou null. second : ce que fait le second bouton, vide pour le cacher. */
    invite(choix, second = '') {
      const visible = Boolean(choix);
      cache(elements.tourner, !(visible && choix.tourner));
      cache(elements.invite, !visible);
      cache(elements.action, !(visible && choix.ok));
      cache(elements.poser, !second);
      if (second) texte(elements.poserTexte, second);
      classe(elements.viseur, 'actif', visible && choix.ok);
      if (!visible) return;
      // Au doigt, l'anneau dit déjà « FIT » : on n'écrit que le nom de la pièce.
      const court = choix.fit && choix.detail && document.body.dataset.mode === 'tactile';
      texte(elements.inviteTexte, court ? choix.detail : choix.texte);
      texte(elements.inviteDetail, court ? '' : choix.detail ?? '');
      cache(elements.inviteDetail, court || !choix.detail);
      classe(elements.invite, 'refus', !choix.ok);
      classe(elements.invite, 'fit', choix.fit === true);
      classe(elements.action, 'fit', choix.fit === true);
      texte(elements.actionTexte, choix.court ?? choix.texte);
    },

    /** Les coups : visibles quand un robot, un passant ou une voiture est dans les parages, pleins quand il est à portée. Les mains prises, il reste le pied. */
    coups({ la, proche, mains }) {
      cache(elements.kick, !la);
      cache(elements.slap, !la || mains);
      classe(elements.kick, 'proche', proche);
      classe(elements.slap, 'proche', proche);
    },

    /** Le pouvoir en main : son nom, son énergie autour du bouton, et la charge au milieu. etat : voir PouvoirsJeu.affiche, null pour tout cacher. */
    pouvoir(etat) {
      cache(elements.pouvoir, !etat);
      if (!etat) return;
      texte(elements.pouvoirTexte, etat.essai === null ? etat.nom : `${etat.nom}, ${Math.ceil(etat.essai)}\u00a0s`);
      classe(elements.pouvoir, 'pret', etat.pret || etat.charge > 0);
      classe(elements.pouvoir, 'seul', etat.seul);
      const jauge = `${Math.round(etat.jauge * 100)}|${etat.charge.toFixed(2)}`;
      if (jauge === jaugeAffichee) return;
      jaugeAffichee = jauge;
      elements.pouvoirJauge.style.strokeDashoffset = String(100 - Math.round(etat.jauge * 100));
      elements.pouvoirCharge.style.transform = `scale(${etat.charge.toFixed(2)})`;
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
