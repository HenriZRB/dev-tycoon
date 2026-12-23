import { toile, rect, dessin, eclairer, halo, ellipse } from './pixels.js';
import { peindreDecor, LUMIERES_VILLE, NEON } from './decor.js';
import { MiniCode } from './minicode.js';
import * as S from './sprites.js';
import { CX, SOL, PLACES, LAMPES, CONTRE_JOUR } from './plan.js';

/** Ordre d'affichage, du mur vers le spectateur. */
const PLAN = {
  decor: 0, ville: 1, halo: 2, neon: 3, ecrans: 4, dalle: 5, tour: 6, tasse: 7,
  perso: 8, chaise: 9, robot: 10, effets: 20,
};

const AMBIANCE_AVANT = [0.4, 0.38, 0.54];
const AMBIANCE_OBJET = [0.5, 0.48, 0.66];

const POSES_PERSO = {
  repos0: {},
  repos1: { buste: 1, tete: [0, 1] },
  frappeG: { gauche: 'frappe', tete: [0, 1] },
  frappeD: { droite: 'frappe', tete: [1, 0] },
  victoire0: { gauche: 'leve', droite: 'leveHaut' },
  victoire1: { gauche: 'leveHaut', droite: 'leve', tete: [0, -1] },
  boire: { droite: 'boire', tete: [0, 1] },
};

/** La classe de scène est fabriquée une fois Phaser chargé depuis le CDN. */
export function creerScene(Phaser) {
  return class SceneChambre extends Phaser.Scene {
    constructor() {
      super('chambre');
    }

    create() {
      this.materiel = { ram: 0, cpu: 0, chaise: 0, ecran: 0, codeur: 0 };
      this.regime = { auto: 0, charge: 0, cafe: false };
      this.horloge = 0;
      this.cadre = null;
      this.compteurs = { ventilo: 0, robot: 0, auto: 0, veille: 0, respire: 0 };
      this.posture = { nom: 'repos0', fin: 0 };
      this.cote = false;
      this.imageTour = 0;
      this.imageRobot = 0;

      this.#texturesCommunes();
      this.#installerDecor();
      this.#installerObjets();
      this.#installerParticules();
      this.game.registry.get('surPret')?.(this);
    }

    /* Textures */

    #texture(cle, ctx) {
      if (this.textures.exists(cle)) this.textures.remove(cle);
      return this.textures.addCanvas(cle, ctx.canvas);
    }

    /** Objet posé sur le bureau : éclairé de face par l'ambiance et sur ses bords par l'écran. */
    #eclairerObjet(ctx, x, y, ambiance = AMBIANCE_OBJET) {
      eclairer(ctx, { ambiance, lampes: [LAMPES.neon], x, y, contreJour: CONTRE_JOUR });
      return ctx;
    }

    #texturesCommunes() {
      const point = toile(1, 1);
      rect(point, '#ffffff', 0, 0, 1, 1);
      this.#texture('pixel', point);
      const carre = toile(2, 2);
      rect(carre, '#ffffff', 0, 0, 2, 2);
      this.#texture('carre', carre);
      const nuage = toile(5, 5);
      ellipse(nuage, '#ffffff', 2, 2, 2, 2);
      this.#texture('nuage', nuage);

      const ombre = toile(52, 9);
      ellipse(ombre, 'rgba(5, 4, 10, 0.5)', 26, 4, 24, 4);
      this.#texture('ombre', ombre);

      const origine = { x: PLACES.perso.x - S.PERSO.x, y: PLACES.perso.y - S.PERSO.y };
      for (const [nom, pose] of Object.entries(POSES_PERSO)) {
        this.#texture(`perso-${nom}`, this.#eclairerObjet(S.perso(pose), origine.x, origine.y, AMBIANCE_AVANT));
      }
      this.#texture('ecran', this.#eclairerObjet(S.ecran(), PLACES.ecran.x, PLACES.ecran.y));
      this.#texture('ecran-bis', this.#eclairerObjet(S.ecranBis(), PLACES.ecranBis.x, PLACES.ecranBis.y));
      this.#texture('tasse', this.#eclairerObjet(S.tasse(), PLACES.tasse.x, PLACES.tasse.y, [0.8, 0.7, 0.8]));
      for (const i of [0, 1]) {
        const ctx = S.chat(i);
        eclairer(ctx, {
          ambiance: [0.42, 0.4, 0.62],
          lampes: [LAMPES.ecran, LAMPES.reveil],
          x: PLACES.chat.x - 14,
          y: PLACES.chat.y - 16,
        });
        this.#texture(`chat-${i}`, ctx);
      }

      const neon = toile(33, 13);
      dessin(neon, { r: '#ff5a66' }, NEON, 1, 1);
      dessin(neon, { r: '#ffe1e3' }, NEON.map((l) => l.replace(/r+/g, (m) => (m.length > 2 ? `.${'r'.repeat(m.length - 2)}.` : m.replace(/r$/, '.')))), 1, 1);
      this.#texture('neon', neon);
      this.#texture('halo-neon', halo(86, 60, [255, 46, 62], 5));
      this.#texture('halo-ecran', halo(190, 130, [130, 190, 255], 6));
      this.#texture('halo-robot', halo(56, 40, [255, 46, 62], 4));
    }

    #texturesTour() {
      const { ram, cpu } = this.materiel;
      for (let i = 0; i < S.TOUR.images; i += 1) {
        const ctx = this.#eclairerObjet(S.tour(ram, cpu, i), PLACES.tour.x, PLACES.tour.y, [0.66, 0.6, 0.78]);
        ctx.drawImage(S.lumieresTour(ram, cpu, i).canvas, 0, 0);
        this.#texture(`tour-${ram}-${cpu}-${i}`, ctx);
      }
    }

    #textureChaise(niveau) {
      const cle = `chaise-${niveau}`;
      if (!this.textures.exists(cle)) {
        const { x, y } = PLACES.chaise;
        this.#texture(cle, this.#eclairerObjet(S.chaise(niveau), x - S.CHAISE.x, y - S.CHAISE.y, AMBIANCE_AVANT));
      }
      return cle;
    }

    #texturesRobot(niveau) {
      for (let i = 0; i < S.ROBOT.images; i += 1) {
        const cle = `robot-${niveau}-${i}`;
        if (!this.textures.exists(cle)) {
          const { x, y } = PLACES.robot;
          const brut = S.robot(niveau, i);
          const rouge = this.#yeux(brut);
          const ctx = this.#eclairerObjet(brut, x - S.ROBOT.x, y - S.ROBOT.y, [0.5, 0.47, 0.62]);
          ctx.drawImage(rouge.canvas, 0, 0);
          this.#texture(cle, ctx);
        }
      }
    }

    /** Extrait les pixels rouges vifs d'un robot pour les laisser briller dans le noir. */
    #yeux(ctx) {
      const { width, height } = ctx.canvas;
      const image = ctx.getImageData(0, 0, width, height);
      const d = image.data;
      for (let p = 0; p < d.length; p += 4) {
        if (!(d[p] > 240 && d[p + 1] < 235 && d[p + 2] < 235 && d[p] - d[p + 2] > 25 && d[p + 2] >= d[p + 1])) d[p + 3] = 0;
      }
      const sortie = toile(width, height);
      sortie.putImageData(image, 0, 0);
      return sortie;
    }

    /* Mise en place */

    #image(x, y, cle, plan) {
      return this.add.image(x, y, cle).setOrigin(0, 0).setDepth(plan);
    }

    #installerDecor() {
      this.#texture('decor', peindreDecor());
      this.decor = this.#image(0, 0, 'decor', PLAN.decor);

      this.lumieres = LUMIERES_VILLE.map((point) => {
        const eteinte = this.#image(point.x, point.y, 'pixel', PLAN.ville)
          .setTint(Phaser.Display.Color.HexStringToColor(point.balise ? '#3a1024' : point.ombre).color)
          .setVisible(false);
        return { eteinte, balise: Boolean(point.balise), prochain: Math.random() * 6 };
      });

      const { neon, ecran } = PLACES;
      this.haloNeon = this.add.image(neon.x + 16, neon.y + 6, 'halo-neon')
        .setDepth(PLAN.halo).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3);
      this.neon = this.#image(neon.x - 1, neon.y - 1, 'neon', PLAN.neon);
      this.haloEcran = this.add.image(ecran.x + 30, ecran.y + 20, 'halo-ecran')
        .setDepth(PLAN.halo).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.2);
      this.chat = this.add.image(PLACES.chat.x, PLACES.chat.y, 'chat-0').setOrigin(0.5, 1).setDepth(PLAN.neon);
    }

    #installerObjets() {
      const { ecran, ecranBis, tour, tasse, perso, chaise, robot } = PLACES;
      this.ecran = this.#image(ecran.x, ecran.y, 'ecran', PLAN.ecrans);
      this.mini = new MiniCode(S.ECRAN.dalle.l, S.ECRAN.dalle.h);
      this.dalle = this.textures.addCanvas('dalle', this.mini.ctx.canvas);
      this.imageDalle = this.#image(ecran.x + S.ECRAN.dalle.x, ecran.y + S.ECRAN.dalle.y, 'dalle', PLAN.dalle);

      this.ecranBis = this.#image(ecranBis.x, ecranBis.y, 'ecran-bis', PLAN.ecrans);
      this.miniBis = new MiniCode(S.ECRAN_BIS.dalle.l, S.ECRAN_BIS.dalle.h, { fond: '#150a14' });
      this.miniBis.ecrire(24);
      this.dalleBis = this.textures.addCanvas('dalle-bis', this.miniBis.ctx.canvas);
      this.imageDalleBis = this.#image(
        ecranBis.x + S.ECRAN_BIS.dalle.x, ecranBis.y + S.ECRAN_BIS.dalle.y, 'dalle-bis', PLAN.dalle);

      this.#texturesTour();
      this.tour = this.#image(tour.x, tour.y, 'tour-0-0-0', PLAN.tour);
      this.tasse = this.#image(tasse.x, tasse.y, 'tasse', PLAN.tasse).setVisible(false);

      this.ombre = this.#image(CX - 26, SOL + 13, 'ombre', PLAN.tasse);
      this.perso = this.#image(perso.x - S.PERSO.x, perso.y - S.PERSO.y, 'perso-repos0', PLAN.perso);
      this.chaise = this.#image(
        chaise.x - S.CHAISE.x, chaise.y - S.CHAISE.y, this.#textureChaise(0), PLAN.chaise);
      this.haloRobot = this.add.image(robot.x, robot.y - 30, 'halo-robot')
        .setDepth(PLAN.tasse).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.25).setVisible(false);
      this.robot = this.#image(robot.x - S.ROBOT.x, robot.y - S.ROBOT.y, 'pixel', PLAN.robot).setVisible(false);
      this.#montrerDeuxiemeEcran(false);
    }

    #installerParticules() {
      const options = (o) => ({ emitting: false, ...o });
      this.confettis = this.add.particles(0, 0, 'carre', options({
        tint: [0xff2e3e, 0xff8a93, 0xf3f1f4, 0x8fd0ff, 0xffd166],
        speed: { min: 60, max: 170 }, angle: { min: 235, max: 305 }, gravityY: 190,
        lifespan: { min: 1100, max: 2000 },
      })).setDepth(PLAN.effets);
      this.poussiere = this.add.particles(0, 0, 'nuage', options({
        tint: [0xb6b3c2, 0x8a86a0], speed: { min: 14, max: 46 }, angle: { min: 180, max: 360 },
        lifespan: { min: 300, max: 700 }, alpha: { start: 0.7, end: 0 },
      })).setDepth(PLAN.effets);
      this.etincelles = this.add.particles(0, 0, 'pixel', options({
        tint: [0xffffff, 0xffb3b9, 0xff2e3e], speed: { min: 30, max: 90 }, gravityY: 120,
        lifespan: { min: 250, max: 600 },
      })).setDepth(PLAN.effets);
      this.vapeur = this.add.particles(PLACES.tasse.x + 3, PLACES.tasse.y - 1, 'pixel', {
        emitting: false, frequency: 140, x: { min: -2, max: 2 }, speedY: { min: -12, max: -6 },
        speedX: { min: -3, max: 3 }, lifespan: 1400, alpha: { start: 0.55, end: 0 }, tint: 0xd9d4e6,
      }).setDepth(PLAN.effets);
    }

    /* Matériel : chaque achat se voit */

    majMateriel(nouveau, { anime = true } = {}) {
      const ancien = this.materiel;
      this.materiel = { ...nouveau };
      const { tour, chaise, robot, ecranBis } = PLACES;

      if (ancien.ram !== nouveau.ram || ancien.cpu !== nouveau.cpu) {
        this.#texturesTour();
        this.#afficherTour();
        if (anime) this.#secouer(this.tour, tour.x + 17, tour.y + 18);
      }
      if (ancien.chaise !== nouveau.chaise) {
        this.chaise.setTexture(this.#textureChaise(nouveau.chaise));
        if (anime) this.#tomber([this.chaise], chaise.x, chaise.y);
      }
      if (ancien.ecran !== nouveau.ecran) {
        this.#montrerDeuxiemeEcran(nouveau.ecran > 0);
        this.#repeindreDecor();
        if (anime && nouveau.ecran > 0) {
          this.#tomber([this.ecranBis, this.imageDalleBis], ecranBis.x + 14, ecranBis.y + 47);
        }
      }
      if (ancien.codeur !== nouveau.codeur) {
        const visible = nouveau.codeur > 0;
        if (visible) {
          this.#texturesRobot(nouveau.codeur);
          this.robot.setTexture(`robot-${nouveau.codeur}-0`);
        }
        this.robot.setVisible(visible);
        this.haloRobot.setVisible(visible);
        if (anime && visible) this.#tomber([this.robot], robot.x, robot.y);
      }
    }

    #montrerDeuxiemeEcran(visible) {
      this.ecranBis.setVisible(visible);
      this.imageDalleBis.setVisible(visible);
    }

    #repeindreDecor() {
      this.#texture('decor', peindreDecor({ deuxiemeEcran: this.materiel.ecran > 0 }));
      this.decor.setTexture('decor');
    }

    #tomber(objets, x, y) {
      for (const objet of objets) {
        this.tweens.killTweensOf(objet);
        const arrivee = objet.getData('y') ?? objet.y;
        objet.setData('y', arrivee);
        objet.y = arrivee - 46;
        this.tweens.add({
          targets: objet, y: arrivee, duration: 420, ease: 'Bounce.easeOut',
          onUpdate: () => { objet.y = Math.round(objet.y); },
          onComplete: () => { objet.y = arrivee; },
        });
      }
      this.time.delayedCall(150, () => this.poussiere.explode(12, x, y - 2));
    }

    #secouer(objet, x, y) {
      this.etincelles.explode(16, x, y);
      const depart = objet.getData('x') ?? objet.x;
      objet.setData('x', depart);
      let restant = 8;
      this.time.addEvent({
        delay: 40, repeat: restant,
        callback: () => {
          restant -= 1;
          objet.x = depart + (restant <= 0 ? 0 : (restant % 2 ? 1 : -1));
        },
      });
    }

    /** Remplit l'écran d'après l'avancement du projet chargé. */
    reprendre(lignes) {
      this.mini.ecrire(Math.min(40, Math.ceil(lignes)));
    }

    /* Réactions */

    #prendre(nom, duree) {
      this.posture = { nom, fin: this.horloge + duree };
      this.perso.setTexture(`perso-${nom}`);
    }

    frapper() {
      this.cote = !this.cote;
      if (!this.posture.nom.startsWith('victoire') || this.horloge > this.posture.fin) {
        this.#prendre(this.cote ? 'frappeG' : 'frappeD', 0.11);
      }
      this.mini.ecrire(2);
      this.haloEcran.setAlpha(0.3);
    }

    feter() {
      this.#prendre('victoire0', 1.8);
      const { x, y } = PLACES.ecran;
      this.confettis.explode(46, x + 30, y + 14);
      this.time.delayedCall(180, () => this.confettis.explode(30, x + 6, y + 20));
      this.time.delayedCall(320, () => this.confettis.explode(30, x + 54, y + 20));
    }

    boire() {
      this.#prendre('boire', 0.9);
    }

    majRegime(regime) {
      Object.assign(this.regime, regime);
      const { cafe } = this.regime;
      if (cafe !== this.tasse.visible) {
        this.tasse.setVisible(cafe);
        this.vapeur.emitting = cafe;
      }
    }

    /* Cadrage : la caméra glisse vers le centre de la zone laissée libre par les panneaux */

    cadrer(x, y, immediat) {
      this.cadre = { x, y };
      if (immediat) this.cameras.main.setScroll(x, y);
    }

    /* Boucle d'animation */

    #afficherTour() {
      this.tour.setTexture(`tour-${this.materiel.ram}-${this.materiel.cpu}-${this.imageTour}`);
    }

    update(_, delta) {
      const dt = Math.min(delta, 100) / 1000;
      this.horloge += dt;
      const { compteurs, regime, materiel } = this;

      if (this.cadre) {
        const camera = this.cameras.main;
        const vers = (actuel, but) => {
          const ecart = but - actuel;
          if (Math.abs(ecart) < 1) return but;
          return actuel + Math.sign(ecart) * Math.max(1, Math.round(Math.abs(ecart) * Math.min(1, dt * 9)));
        };
        camera.setScroll(vers(camera.scrollX, this.cadre.x), vers(camera.scrollY, this.cadre.y));
      }

      // Ventilateur : plus le processeur est chargé, plus il tourne vite
      compteurs.ventilo += dt * (5 + regime.charge * 14);
      const imageTour = Math.floor(compteurs.ventilo) % S.TOUR.images;
      if (imageTour !== this.imageTour) {
        this.imageTour = imageTour;
        this.#afficherTour();
      }

      // Codeur IA
      if (materiel.codeur > 0) {
        compteurs.robot += dt * (regime.auto > 0 ? 4 + materiel.codeur * 1.5 : 1);
        const image = Math.floor(compteurs.robot) % S.ROBOT.images;
        if (image !== this.imageRobot) {
          this.imageRobot = image;
          this.robot.setTexture(`robot-${materiel.codeur}-${image}`);
          this.haloRobot.setAlpha(image ? 0.32 : 0.22);
        }
        compteurs.auto += dt * Math.min(24, 2 + regime.auto * 0.5) * (regime.auto > 0 ? 1 : 0);
        const mots = Math.floor(compteurs.auto);
        if (mots > 0) {
          compteurs.auto -= mots;
          this.mini.ecrire(mots);
        }
      }

      // Posture du dev
      if (this.horloge > this.posture.fin) {
        compteurs.respire += dt;
        const nom = compteurs.respire % 2.4 < 1.2 ? 'repos0' : 'repos1';
        if (nom !== this.posture.nom) {
          this.posture.nom = nom;
          this.perso.setTexture(`perso-${nom}`);
        }
      } else if (this.posture.nom.startsWith('victoire')) {
        this.perso.setTexture(`perso-victoire${Math.floor(this.horloge * 7) % 2}`);
      }

      this.#ambiance(dt);
      this.#dalles();
    }

    #ambiance(dt) {
      const t = this.horloge;
      // L'écran respire et revient au calme après chaque frappe
      const cible = 0.19 + Math.sin(t * 2.1) * 0.012;
      this.haloEcran.alpha += (cible - this.haloEcran.alpha) * Math.min(1, dt * 7);
      // Néon fatigué : deux clignotements brefs de temps en temps
      const phase = t % 11;
      const eteint = (phase > 7 && phase < 7.07) || (phase > 7.2 && phase < 7.32);
      this.neon.setAlpha(eteint ? 0.35 : 1);
      this.haloNeon.setAlpha(eteint ? 0.08 : 0.28 + Math.sin(t * 3.3) * 0.02);

      this.chat.setTexture(`chat-${t % 3.2 < 1.7 ? 0 : 1}`);

      for (const lumiere of this.lumieres) {
        lumiere.prochain -= dt;
        if (lumiere.prochain <= 0) {
          lumiere.eteinte.setVisible(!lumiere.eteinte.visible);
          lumiere.prochain = lumiere.balise ? 1.1 : 3 + Math.random() * 14;
        }
      }
    }

    #dalles() {
      const curseur = Math.floor(this.horloge * 2) % 2 === 0;
      if (this.mini.modifie || curseur !== this.curseur) {
        this.mini.dessiner(curseur);
        this.dalle.refresh();
      }
      if (this.imageDalleBis.visible && Math.floor(this.horloge * 3) !== this.ticBis) {
        this.ticBis = Math.floor(this.horloge * 3);
        this.miniBis.ecrire(1);
        this.miniBis.dessiner(false);
        this.dalleBis.refresh();
      }
      this.curseur = curseur;
    }
  };
}
