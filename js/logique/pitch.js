import { CONFIG } from '../config.js';
import { entier, euros, nombre } from '../ui/dom.js';

/**
 * Une rencontre avec un investisseur, sans affichage : ce qu'il dit, ce qu'on peut répondre, et où cela mène.
 * Trois questions, puis une offre. Les bonnes réponses valent de la confiance, et la confiance vaut de l'argent.
 */

/** Une réponse : [texte, confiance gagnée, réaction]. */
const QUESTIONS = {
  claire: [
    {
      phrase: 'Bonjour, assieds-toi. Dis-moi, combien gagne ton IA en ce moment ?',
      reponses: (p) => {
        const r = p.revenuPlein();
        return [
          [`${nombre(r)} € par seconde, et ça monte.`, 1, 'C’est exactement ce que j’ai lu. J’aime les chiffres justes.'],
          [`Au moins ${nombre(Math.ceil(r * 6))} € par seconde !`, -1, `J’ai regardé : c’est ${nombre(r)}. On dira que tu étais stressé.`],
          ['Aucune idée. Beaucoup ?', 0, 'Note-le quelque part. En haut à gauche, par exemple.'],
        ];
      },
    },
    {
      phrase: 'Si je te suis, à quoi servira mon argent ?',
      reponses: () => [
        ['À plus de cartes, et au courant pour les brancher.', 1, 'Voilà un plan. Court, mais un plan.'],
        ['On verra bien.', 0, 'Hum. J’espérais un peu plus long.'],
        ['À partir en vacances.', -1, 'Au moins, c’est honnête.'],
      ],
    },
    {
      phrase: 'Et quand une machine chauffe trop, tu fais quoi ?',
      reponses: () => [
        ['Je la refroidis mieux : ventilateurs, ou eau.', 1, 'Parfait. Une machine qui chauffe est une machine qui ralentit.'],
        ['J’ouvre la fenêtre.', 0, 'Ça marche. En hiver.'],
        ['J’y fais cuire un œuf.', -1, 'Je préfère ne pas savoir.'],
      ],
    },
  ],
  idriss: [
    {
      phrase: 'Salut ! Alors, tu as combien de TF, au total ?',
      reponses: (p) => {
        const tf = p.puissance();
        return [
          [`${nombre(tf)} TF.`, 1, 'Pile ce que je pensais. Tu connais ton matos.'],
          [`${nombre(Math.ceil(tf * 5))} TF, facile.`, -1, `Euh, non. ${nombre(tf)}. J’ai compté.`],
          ['C’est quoi, un TF ?', 0, 'Un téraflop ! Bon. On va dire que tu plaisantes.'],
        ];
      },
    },
    {
      phrase: 'Tu préfères beaucoup de petites cartes, ou quelques grosses ?',
      reponses: () => [
        ['Les plus grosses que je peux brancher.', 1, 'Oui ! On va bien s’entendre.'],
        ['Celles qui brillent le plus.', 0, 'Le RGB, ça compte un peu. Un peu.'],
        ['Des cartes de visite.', -1, 'Elle est nulle. Mais je la garde.'],
      ],
    },
    {
      phrase: 'Un client veut 40 % de ta puissance pendant trois heures. Tu réponds quoi ?',
      reponses: () => [
        ['Oui, si ça paie plus que mon IA toute seule.', 1, 'Exactement. Tout se calcule.'],
        ['Oui à tout, toujours.', 0, 'Généreux. Dangereux, mais généreux.'],
        ['Rien, je ne lis pas mes mails.', -1, 'Ça explique des choses.'],
      ],
    },
  ],
  viktor: [
    {
      phrase: 'J’ai deux minutes. Combien vaut ton entreprise ?',
      reponses: (p) => {
        const v = p.valeur();
        return [
          [`${euros(v)}, à peu près.`, 1, 'Bien. Mon comptable dit pareil.'],
          [`${euros(v * 5)}, sans discuter.`, -1, `Discutons quand même : ${euros(v)}.`],
          ['Elle n’a pas de prix.', 0, 'Tout a un prix. C’est mon métier.'],
        ];
      },
    },
    {
      phrase: 'Pourquoi toi, et pas un autre ?',
      reponses: () => [
        ['Parce que mes machines tournent déjà.', 1, 'Bonne réponse. Les autres ont des diapositives.'],
        ['Parce que je suis sympa.', 0, 'C’est vrai. Ça ne paie pas l’électricité.'],
        ['Un autre ? Quel autre ?', -1, 'J’en ai six dans la salle d’attente.'],
      ],
    },
    {
      phrase: 'Tout s’arrête cette nuit. Que fais-tu ?',
      reponses: () => [
        ['Je me lève et je rallume, une machine après l’autre.', 1, 'Je dors mieux, d’un coup.'],
        ['J’appelle ma grand-mère.', 0, 'La mienne aussi réglait tout.'],
        ['Je me rendors.', -1, 'Voilà. Moi, je ne dormirai plus.'],
      ],
    },
  ],
};

const minutes = (n) => (n === 1 ? 'une minute' : `${n} minutes`);
const FOIS = { 2: 'Double', 3: 'Triple', 4: 'Quadruple' };

export class Pitch {
  /** qui : 'claire', 'idriss' ou 'viktor'. */
  constructor(partie, qui, alea = Math.random) {
    Object.assign(this, { partie, qui, alea });
    this.infos = CONFIG.investisseurs.liste[qui];
    this.confiance = 0;
    this.rang = 0;
    this.negocie = false;
    /** Vrai quand il n'y a plus rien à dire. */
    this.fini = false;
    this.#commencer();
  }

  #montrer(phrase, choix) {
    this.phrase = phrase;
    this.choix = choix;
  }

  #au(texte = 'À bientôt') {
    return { texte, agir: () => { this.fini = true; } };
  }

  #commencer() {
    const { partie, qui, infos } = this;
    const part = partie.partDe(qui);
    if (part) {
      this.#suivi(part);
      return;
    }
    if (partie.etat.capital.sommet < infos.seuil) {
      this.#montrer(`Ton projet me plaît, mais c’est encore tôt. Reviens quand ton IA gagnera ${entier(infos.seuil)} € par seconde.`, [this.#au('D’accord, à bientôt')]);
      return;
    }
    const attente = partie.attenteInvestisseur(qui);
    if (attente > 0) {
      this.#montrer(`On vient de se parler. Repasse dans ${minutes(Math.ceil(attente / 60))}.`, [this.#au()]);
      return;
    }
    this.#question();
  }

  /** Il a déjà investi : où en est-on, et peut-on racheter sa part ? */
  #suivi({ part, objectif }) {
    const { partie, qui } = this;
    const prix = partie.prixRachat(qui);
    const ou = objectif
      ? `Tu en es à ${nombre(partie.revenuPlein())} € par seconde sur ${nombre(objectif.revenu)}. Il reste ${minutes(Math.max(1, Math.ceil(objectif.reste / 60)))}.`
      : `Mes ${part} % me vont très bien.`;
    this.#montrer(`Content de te voir. ${ou}`.replace('Content', qui === 'claire' ? 'Contente' : 'Content'), [
      { texte: `Racheter tes ${part} %`, detail: euros(prix), cher: partie.etat.argent < prix, agir: () => {
        if (!partie.racheter(qui)) return;
        this.#montrer('C’est de nouveau tout à toi. Bien joué, et sans rancune !', [this.#au('Merci pour tout')]);
      } },
      this.#au(),
    ]);
  }

  #question() {
    const { phrase, reponses } = QUESTIONS[this.qui][this.rang];
    const liste = reponses(this.partie);
    // La bonne réponse n'est pas toujours la première.
    for (let i = liste.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.alea() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    const debut = this.reaction ? `${this.reaction} ` : '';
    this.#montrer(debut + phrase, liste.map(([texte, points, reaction]) => ({ texte, points, agir: () => {
      this.confiance += points;
      this.reaction = reaction;
      this.rang += 1;
      if (this.rang < QUESTIONS[this.qui].length) this.#question();
      else this.#offre();
    } })));
  }

  #offre() {
    const { partie, qui, infos } = this;
    const montant = partie.offreInvestisseur(qui, this.confiance, this.negocie);
    const intro = this.reaction ? `${this.reaction} ` : '';
    this.reaction = null;
    const choix = [
      { texte: 'Accepter', detail: `+${euros(montant)}`, fort: true, agir: () => {
        partie.investir(qui, montant);
        const { fois, minutes: n } = infos.objectif;
        this.#montrer(`Marché conclu. ${FOIS[fois]} tes gains en ${minutes(n)}, et je te rends la moitié de ma part.`, [this.#au('C’est parti')]);
      } },
      { texte: 'Demander un peu plus', agir: () => {
        this.negocie = true;
        if (this.confiance >= 2) this.reaction = 'Tu sais te défendre. D’accord, je monte.';
        else {
          this.negocie = false;
          this.reaction = 'Non. C’est ma seule offre.';
        }
        this.refus = this.confiance < 2;
        this.#offre();
      } },
      { texte: 'Non merci', agir: () => {
        partie.refuserInvestisseur(qui);
        this.#montrer('Comme tu veux. Ma porte reste ouverte.', [this.#au()]);
      } },
    ];
    // On ne négocie qu'une fois.
    if (this.negocie || this.refus) choix.splice(1, 1);
    this.#montrer(`${intro}Je mets ${euros(montant)} tout de suite, contre ${infos.part} % de ce que gagne ton IA.`, choix);
  }
}
