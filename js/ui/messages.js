import { $, creer, texte } from './dom.js';
import { typo } from './format.js';

const MESSAGES_MAX = 2;
const ENVOLEES_MAX = 24;

/** Petits messages passagers en bas de l'écran. */
export function annoncer(phrase, { duree = 3200, style = '' } = {}) {
  const zone = $('messages');
  const message = creer('p', { classe: `message ${style}`.trim(), texte: typo(phrase) });
  zone.append(message);
  while (zone.children.length > MESSAGES_MAX) zone.firstElementChild.remove();
  setTimeout(() => {
    message.classList.add('sortie');
    setTimeout(() => message.remove(), 250);
  }, duree);
}

/** Texte qui s'envole depuis l'endroit tapé. */
export function envoler(phrase, x, y, style = '') {
  const zone = $('envolees');
  const envolee = creer('span', { classe: `envolee ${style}`.trim(), texte: phrase });
  const decalage = (Math.random() - 0.5) * 36;
  envolee.style.left = `${Math.round(Math.max(40, Math.min(innerWidth - 40, x + decalage)))}px`;
  envolee.style.top = `${Math.round(Math.max(60, y - 16))}px`;
  envolee.addEventListener('animationend', () => envolee.remove());
  zone.append(envolee);
  while (zone.children.length > ENVOLEES_MAX) zone.firstElementChild.remove();
}

/** Boîte de confirmation. La promesse vaut true si le joueur confirme. */
export function confirmer({ titre, message, oui, non }) {
  const dialogue = $('dialogue');
  texte($('dialogue-titre'), typo(titre));
  texte($('dialogue-texte'), typo(message));
  texte($('dialogue-oui'), oui);
  texte($('dialogue-non'), non);
  return new Promise((resolve) => {
    const finir = (reponse) => {
      dialogue.removeEventListener('close', annuler);
      dialogue.close();
      resolve(reponse);
    };
    const annuler = () => resolve(false);
    dialogue.addEventListener('close', annuler, { once: true });
    $('dialogue-oui').onclick = () => finir(true);
    $('dialogue-non').onclick = () => finir(false);
    dialogue.showModal();
    $('dialogue-non').focus();
  });
}
