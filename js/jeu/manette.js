/**
 * Manette de jeu, DualSense en tête, lue une fois par image.
 * Les navigateurs rangent les boutons dans un ordre fixe ; on leur donne ici un nom.
 */
const STANDARD = ['croix', 'rond', 'carre', 'triangle', 'l1', 'r1', 'l2', 'r2', 'creer', 'options', 'l3', 'r3', 'haut', 'bas', 'gauche', 'droite', 'accueil', 'pave'];
/** Ordre d'origine des manettes Sony, quand le navigateur ne les a pas reconnues. */
const SONY = ['carre', 'croix', 'rond', 'triangle', 'l1', 'r1', 'l2', 'r2', 'creer', 'options', 'l3', 'r3', 'accueil', 'pave'];
const GACHETTES = new Set(['l2', 'r2']);

/** Secousses : moteur grave, moteur aigu, durée en millisecondes. Mêmes noms que les sons. */
const SECOUSSES = {
  fit: [0.5, 0.9, 60], cable: [0.25, 0.7, 45], prendre: [0, 0.35, 28], poser: [0.35, 0.15, 40], porte: [0.25, 0.1, 70], carton: [0.3, 0.4, 80],
  allumer: [0.3, 0.6, 420], eteindre: [0.3, 0, 160], refus: [0.55, 0.1, 130], disjoncte: [1, 1, 320], sonnette: [0.15, 0.45, 170], victoire: [0.3, 0.7, 260], atterrir: [0.35, 0.1, 45], croc: [0.2, 0.5, 40], bouchee: [0.15, 0.1, 40], bam: [1, 0.8, 190], claque: [0.55, 0.9, 90],
  zap: [0.5, 1, 140], ficelle: [0.2, 0.7, 420], boum: [1, 1, 480], defait: [0.6, 0.5, 200], vide: [0.3, 0, 90], envol: [0.5, 0.5, 240], pose: [0.3, 0.1, 60], ralentir: [0.7, 0.3, 260], coeur: [0.35, 0, 70], clin: [0.1, 0.6, 60], lancer: [0.1, 0.3, 60], ferrer: [0.6, 0.6, 180], jeter: [0.7, 0.4, 150], legers: [0.2, 0.6, 380], bulle: [0.2, 0.3, 160], boing: [0.45, 0.3, 90], eclate: [0.3, 0.8, 70],
};
/** Au doigt, seuls les gestes forts font vibrer le téléphone, et très peu. */
const TELEPHONE = { fit: 14, cable: 12, allumer: 40, refus: 30, disjoncte: 90, bam: 45, claque: 22, zap: 25, boum: 110, vide: 15, envol: 25 };

const estSony = (id) => /dualsense|dualshock|playstation|054c|sony|wireless controller/i.test(id) && !/xbox/i.test(id);

/** Zone morte ronde, puis montée douce : 0 au centre, 1 au bord. */
function doser(x, y, douceur) {
  const force = Math.hypot(x, y);
  if (force < 0.14) return { x: 0, y: 0 };
  const k = Math.min(1, (force - 0.14) / 0.8) ** douceur;
  return { x: (x / force) * k, y: (y / force) * k };
}

export class Manette {
  constructor({ surConnexion, surDeconnexion } = {}) {
    Object.assign(this, { surConnexion, surDeconnexion });
    this.index = null;
    this.famille = 'playstation';
    this.vibrations = true;
    /** Boutons enfoncés, et boutons enfoncés à l'instant. */
    this.tenus = new Set();
    this.appuis = new Set();
    this.marche = { x: 0, y: 0 };
    this.regard = { x: 0, y: 0 };
    /** Direction voulue dans un menu : répétée tant qu'on la garde. */
    this.direction = null;
    this.sens = null;
    this.attente = 0;
  }

  get branchee() {
    return this.index !== null;
  }

  /** La manette en cours, ou celle dont on vient de se servir. */
  #trouver() {
    let liste = [];
    try {
      liste = navigator.getGamepads?.() ?? [];
    } catch {
      return null;
    }
    let choix = null;
    for (const p of liste) {
      if (!p || p.connected === false) continue;
      const sert = p.buttons.some((b) => b.pressed) || p.axes.slice(0, 4).some((a) => Math.abs(a) > 0.5);
      if (!choix || p.index === this.index) choix = choix?.sert && !sert ? choix : { p, sert };
      else if (sert && !choix.sert) choix = { p, sert };
    }
    return choix?.p ?? null;
  }

  /** Renvoie vrai si le joueur vient de se servir de la manette. */
  lire(dt) {
    const p = this.#trouver();
    if (!p) {
      if (this.index === null) return false;
      this.index = null;
      for (const s of [this.tenus, this.appuis]) s.clear();
      this.marche = { x: 0, y: 0 };
      this.regard = { x: 0, y: 0 };
      this.direction = null;
      this.sens = null;
      this.surDeconnexion?.();
      return false;
    }
    const neuve = this.index !== p.index;
    this.index = p.index;
    this.pad = p;
    const sony = estSony(p.id);
    if (neuve) this.famille = sony || !/xbox|xinput|microsoft|045e|nintendo|057e|8bitdo/i.test(p.id) ? 'playstation' : 'xbox';

    const brute = p.mapping !== 'standard' && sony && p.buttons.length >= 13 && p.axes.length > 4;
    const noms = brute ? SONY : STANDARD;
    const avant = new Set(this.tenus);
    this.tenus.clear();
    p.buttons.forEach((b, i) => {
      const nom = noms[i];
      if (!nom) return;
      // Les gâchettes sont progressives : on les compte à mi-course.
      const seuil = avant.has(nom) ? 0.25 : 0.45;
      if (GACHETTES.has(nom) ? b.value > seuil : b.pressed || b.value > 0.5) this.tenus.add(nom);
    });
    const [gx = 0, gy = 0, a2 = 0, a3 = 0] = p.axes;
    if (brute) {
      // Croix directionnelle codée sur un axe, du haut (-1) vers la gauche dans le sens des aiguilles.
      const h = Math.round(((p.axes[9] ?? 9) + 1) * 3.5);
      if ([7, 0, 1].includes(h)) this.tenus.add('haut');
      if ([1, 2, 3].includes(h)) this.tenus.add('droite');
      if ([3, 4, 5].includes(h)) this.tenus.add('bas');
      if ([5, 6, 7].includes(h)) this.tenus.add('gauche');
    }
    this.marche = doser(gx, gy, 1.15);
    this.regard = doser(a2, brute ? p.axes[5] ?? 0 : a3, 1.8);
    this.appuis = new Set([...this.tenus].filter((nom) => !avant.has(nom)));
    this.#orienter(dt);
    if (neuve) this.surConnexion?.();
    return this.appuis.size > 0 || Math.hypot(this.marche.x, this.marche.y) > 0.3 || Math.hypot(this.regard.x, this.regard.y) > 0.12;
  }

  #orienter(dt) {
    const { x, y } = this.marche;
    const seuil = this.sens ? 0.4 : 0.6;
    let sens = ['haut', 'bas', 'gauche', 'droite'].find((d) => this.tenus.has(d)) ?? null;
    if (!sens && Math.max(Math.abs(x), Math.abs(y)) > seuil) sens = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'droite' : 'gauche') : y > 0 ? 'bas' : 'haut';
    this.direction = null;
    if (sens !== this.sens) {
      this.sens = sens;
      this.attente = 0.38;
      this.direction = sens;
    } else if (sens) {
      this.attente -= dt;
      if (this.attente > 0) return;
      this.attente = 0.11;
      this.direction = sens;
    }
  }

  appui(...noms) {
    return noms.some((nom) => this.appuis.has(nom));
  }

  /** Fait vibrer la manette, ou le téléphone si on joue au doigt. */
  secouer(nom, auDoigt) {
    if (!this.vibrations) return;
    if (auDoigt) {
      if (TELEPHONE[nom]) navigator.vibrate?.(TELEPHONE[nom]);
      return;
    }
    const moteur = this.pad?.vibrationActuator;
    if (!SECOUSSES[nom] || !this.branchee || !moteur?.playEffect) return;
    const [strongMagnitude, weakMagnitude, duration] = SECOUSSES[nom];
    try {
      moteur.playEffect('dual-rumble', { startDelay: 0, duration, strongMagnitude, weakMagnitude })?.catch?.(() => {});
    } catch {
      // Manette sans moteur : tant pis pour la secousse.
    }
  }
}
