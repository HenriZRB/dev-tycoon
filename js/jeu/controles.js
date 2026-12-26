/**
 * Commandes : deux pouces sur un écran tactile, une manette, ou clavier et souris.
 * Au doigt, la partie gauche de l'écran est un manche virtuel, le reste sert à regarder autour de soi.
 * Le dernier appareil utilisé décide de l'affichage : boutons tactiles, symboles de manette ou touches du clavier.
 */
const ZONE_MANCHE = 0.42;
const RAYON_MANCHE = 52;
/** Vitesse du regard à la manette, en radians par seconde, stick à fond. */
const REGARD = { cap: 2.7, elan: 1.5, tangage: 1.75 };

export class Controles {
  constructor(surface, { surAction, surTouche, surPoser, surTourner, surKick, surClaque, surPouvoir, surPouvoirSuivant, surPouvoirNumero, surMode }) {
    this.surface = surface;
    this.surAction = surAction;
    this.surTouche = surTouche;
    this.surPoser = surPoser;
    this.surTourner = surTourner;
    this.surKick = surKick;
    this.surClaque = surClaque;
    Object.assign(this, { surPouvoir, surPouvoirSuivant, surPouvoirNumero });
    this.surMode = surMode;
    this.touches = new Set();
    this.dCap = 0;
    this.dTangage = 0;
    this.saut = false;
    /** Le bouton « Sauter » reste enfoncé : on monte, quand on vole. */
    this.monte = false;
    this.courir = false;
    this.elan = 0;
    this.manche = { id: null, x: 0, y: 0, vx: 0, vy: 0 };
    this.vue = { id: null, x: 0, y: 0 };
    this.actif = false;
    this.sensibilite = 1;
    /** L'appareil est un téléphone ou une tablette, même si on y joue à la manette. */
    this.ecranTactile = matchMedia('(pointer: coarse)').matches;
    this.mode = this.ecranTactile ? 'tactile' : 'clavier';
    this.base = document.getElementById('manche');
    this.pouce = document.getElementById('manche-pouce');
    this.#clavier();
    this.#souris();
    this.#doigts();
    document.body.dataset.mode = this.mode;
    addEventListener('pointerdown', (e) => this.choisir(e.pointerType === 'mouse' ? 'clavier' : 'tactile'), { capture: true, passive: true });
    addEventListener('keydown', () => this.choisir('clavier'), { capture: true, passive: true });
  }

  activer(oui) {
    this.actif = oui;
    if (!oui) {
      this.touches.clear();
      this.#lacherManche();
      this.vue.id = null;
      this.courir = false;
      this.monte = false;
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  /** mode : 'tactile', 'manette' ou 'clavier'. */
  choisir(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    document.body.dataset.mode = mode;
    this.surMode?.(mode);
  }

  #clavier() {
    addEventListener('keydown', (e) => {
      if (!this.actif) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.saut = true;
      }
      if (e.repeat) return;
      this.touches.add(e.code);
      if (e.code === 'KeyE') this.surAction();
      if (e.code === 'KeyF') this.surKick();
      if (e.code === 'KeyC') this.surClaque();
      if (e.code === 'KeyG') this.surPoser();
      if (e.code === 'KeyR') this.surTourner();
      if (e.code === 'KeyQ') this.surPouvoir(true);
      const numero = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (numero) this.surPouvoirNumero(Number(numero[1]) - 1);
    });
    addEventListener('keyup', (e) => {
      this.touches.delete(e.code);
      if (e.code === 'KeyQ') this.surPouvoir(false);
    });
    addEventListener('blur', () => this.touches.clear());
  }

  #souris() {
    this.surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || !this.actif) return;
      if (document.pointerLockElement === this.surface) {
        if (e.button === 0) this.surAction();
        if (e.button === 2) this.surPouvoir(true);
        return;
      }
      const demande = this.surface.requestPointerLock?.();
      demande?.catch?.(() => { this.glisse = true; });
      this.glisse = true;
    });
    addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.glisse = false;
      if (e.button === 2) this.surPouvoir(false);
    });
    // Le premier mouvement après la capture compte le trajet du curseur depuis bien plus tôt : on l'oublie.
    document.addEventListener('pointerlockchange', () => { this.neuve = document.pointerLockElement === this.surface; });
    document.addEventListener('mousemove', (e) => {
      if (this.neuve) {
        this.neuve = false;
        return;
      }
      if (!this.actif) return;
      // Sans capture de la souris, on regarde en gardant le bouton enfoncé.
      if (document.pointerLockElement === this.surface || this.glisse) this.#regarder(e.movementX, e.movementY, 0.0021);
    });
  }

  /** Un bouton qu'on garde appuyé : agir(vrai), puis agir(faux). Le doigt peut glisser dessus pour viser, sans le lâcher. */
  tenir(bouton, agir) {
    let doigt = null;
    let [x, y] = [0, 0];
    bouton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (doigt !== null || !this.actif) return;
      [doigt, x, y] = [e.pointerId, e.clientX, e.clientY];
      try {
        bouton.setPointerCapture(doigt);
      } catch {
        // Sans capture, le bouton marche quand même tant que le doigt reste dessus.
      }
      agir(true);
    });
    bouton.addEventListener('pointermove', (e) => {
      if (e.pointerId !== doigt || e.pointerType === 'mouse') return;
      this.#regarder(e.clientX - x, e.clientY - y, 0.0056);
      [x, y] = [e.clientX, e.clientY];
    });
    const lever = (e) => {
      if (e.pointerId !== doigt) return;
      doigt = null;
      agir(false);
    };
    for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture']) bouton.addEventListener(fin, lever);
    bouton.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }

  #regarder(dx, dy, force) {
    // Certains navigateurs envoient un saut géant à la capture de la souris.
    if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return;
    this.dCap -= dx * force * this.sensibilite;
    this.dTangage -= dy * force * this.sensibilite;
  }

  #doigts() {
    const s = this.surface;
    s.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !this.actif) return;
      e.preventDefault();
      const depart = { id: e.pointerId, x0: e.clientX, y0: e.clientY, debut: performance.now(), bouge: 0 };
      if (e.clientX < innerWidth * ZONE_MANCHE && this.manche.id === null) {
        // L'anneau reste entier à l'écran, mais le mouvement se compte depuis le doigt.
        Object.assign(this.manche, depart, { x: Math.max(66, e.clientX), y: Math.min(innerHeight - 66, e.clientY) });
        this.#dessinerManche(0, 0, true);
      } else if (this.vue.id === null) {
        Object.assign(this.vue, depart, { x: e.clientX, y: e.clientY });
      }
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.manche.id) {
        const dx = e.clientX - this.manche.x0;
        const dy = e.clientY - this.manche.y0;
        const d = Math.hypot(dx, dy);
        this.manche.bouge = Math.max(this.manche.bouge, d);
        const k = d > RAYON_MANCHE ? RAYON_MANCHE / d : 1;
        this.#dessinerManche(dx * k, dy * k, true);
        const force = Math.min(1, Math.max(0, (d - 6) / (RAYON_MANCHE - 6)));
        this.manche.vx = d ? (dx / d) * force : 0;
        this.manche.vy = d ? (dy / d) * force : 0;
        this.manche.loin = d > RAYON_MANCHE * 1.35;
      } else if (e.pointerId === this.vue.id) {
        const dx = e.clientX - this.vue.x;
        const dy = e.clientY - this.vue.y;
        this.vue.x = e.clientX;
        this.vue.y = e.clientY;
        this.vue.bouge += Math.abs(dx) + Math.abs(dy);
        this.#regarder(dx, dy, 0.0056);
      }
    });
    const lever = (e) => {
      const doigt = [this.manche, this.vue].find((d) => d.id === e.pointerId);
      if (!doigt) return;
      const bref = e.type === 'pointerup' && this.actif && doigt.bouge < 10 && performance.now() - doigt.debut < 280;
      if (doigt === this.manche) this.#lacherManche();
      else this.vue.id = null;
      // Un petit tap vaut une action sur ce qu'on touche.
      if (bref) this.surTouche(e.clientX, e.clientY);
    };
    addEventListener('pointerup', lever);
    addEventListener('pointercancel', lever);
    // Un appel ou un changement d'appli peut avaler le « doigt levé » : plus aucun doigt posé, plus rien n'est tenu.
    const oublier = () => {
      if (this.manche.id !== null) this.#lacherManche();
      this.vue.id = null;
    };
    for (const geste of ['touchend', 'touchcancel']) addEventListener(geste, (e) => { if (!e.touches.length) oublier(); }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      oublier();
      this.touches.clear();
    });
    // Safari : pas de zoom, de défilement ni de retour en arrière en glissant depuis le bord.
    s.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    s.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const geste of ['gesturestart', 'gesturechange']) document.addEventListener(geste, (e) => e.preventDefault(), { passive: false });
  }

  #dessinerManche(x, y, visible) {
    if (!this.base) return;
    this.base.classList.toggle('actif', visible);
    this.base.style.transform = visible ? `translate(${this.manche.x}px, ${this.manche.y}px)` : '';
    this.pouce.style.transform = visible ? `translate(${x}px, ${y}px)` : '';
  }

  #lacherManche() {
    Object.assign(this.manche, { id: null, vx: 0, vy: 0, loin: false });
    this.#dessinerManche(0, 0, false);
  }

  /**
   * Lit et remet à zéro les commandes de l'image.
   * frein : ralentit le regard à la manette quand on vise un objet, pour ne pas le dépasser.
   */
  lire(dt = 0, manette = null, frein = 1) {
    const t = this.touches;
    const oui = (...codes) => (codes.some((c) => t.has(c)) ? 1 : 0);
    let avant = oui('KeyW', 'ArrowUp') - oui('KeyS', 'ArrowDown');
    let cote = oui('KeyD', 'ArrowRight') - oui('KeyA', 'ArrowLeft');
    const n = Math.hypot(avant, cote);
    if (n > 1) {
      avant /= n;
      cote /= n;
    }
    if (manette?.branchee && this.actif) {
      const { marche, regard } = manette;
      avant -= marche.y;
      cote += marche.x;
      if (manette.appui('l3')) this.courir = !this.courir;
      if (Math.hypot(marche.x, marche.y) < 0.25) this.courir = false;
      // Stick à fond un moment : on tourne un peu plus vite.
      this.elan = Math.abs(regard.x) > 0.96 ? Math.min(1, this.elan + dt * 2.4) : 0;
      const vitesse = dt * frein * this.sensibilite;
      this.dCap -= regard.x * (REGARD.cap + REGARD.elan * this.elan) * vitesse;
      this.dTangage -= regard.y * REGARD.tangage * vitesse;
    }
    const commandes = {
      avant: Math.max(-1, Math.min(1, avant - this.manche.vy)),
      cote: Math.max(-1, Math.min(1, cote + this.manche.vx)),
      saut: this.saut,
      monte: this.monte || oui('Space') === 1 || Boolean(manette?.branchee && this.actif && manette.tenus.has('croix')),
      course: oui('ShiftLeft', 'ShiftRight') === 1 || this.manche.loin === true || this.courir,
      dCap: this.dCap,
      dTangage: this.dTangage,
    };
    this.saut = false;
    this.dCap = 0;
    this.dTangage = 0;
    return commandes;
  }
}
