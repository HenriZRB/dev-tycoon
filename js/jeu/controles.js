/**
 * Commandes : clavier et souris, ou deux pouces sur un écran tactile.
 * Moitié gauche : manche virtuel. Le reste de l'écran : regarder autour de soi.
 * Le dernier appareil utilisé décide de l'affichage (boutons tactiles ou touches du clavier).
 */
export class Controles {
  constructor(surface, { surAction, surPoser, surMode, surMenu }) {
    this.surface = surface;
    this.surAction = surAction;
    this.surPoser = surPoser;
    this.surMode = surMode;
    this.surMenu = surMenu;
    this.touches = new Set();
    this.dCap = 0;
    this.dTangage = 0;
    this.saut = false;
    this.manche = { id: null, x: 0, y: 0, vx: 0, vy: 0 };
    this.vue = { id: null, x: 0, y: 0, depart: 0, bouge: 0 };
    this.actif = false;
    this.sensibilite = 1;
    this.tactile = matchMedia('(pointer: coarse)').matches;
    this.base = document.getElementById('manche');
    this.pouce = document.getElementById('manche-pouce');
    this.#clavier();
    this.#souris();
    this.#doigts();
    document.body.dataset.mode = this.tactile ? 'tactile' : 'clavier';
  }

  activer(oui) {
    this.actif = oui;
    if (!oui) {
      this.touches.clear();
      this.#lacherManche();
      this.vue.id = null;
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  #mode(tactile) {
    if (tactile === this.tactile) return;
    this.tactile = tactile;
    document.body.dataset.mode = tactile ? 'tactile' : 'clavier';
    this.surMode?.(tactile);
  }

  #clavier() {
    addEventListener('keydown', (e) => {
      if (!this.actif) return;
      this.#mode(false);
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.saut = true;
      }
      if (e.repeat) return;
      this.touches.add(e.code);
      if (e.code === 'KeyE' || e.code === 'KeyF') this.surAction();
      if (e.code === 'KeyG' || e.code === 'KeyR') this.surPoser();
    });
    addEventListener('keyup', (e) => this.touches.delete(e.code));
    addEventListener('blur', () => this.touches.clear());
  }

  #souris() {
    this.surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || !this.actif) return;
      this.#mode(false);
      if (document.pointerLockElement === this.surface) {
        if (e.button === 0) this.surAction();
        return;
      }
      const demande = this.surface.requestPointerLock?.();
      demande?.catch?.(() => { this.glisse = true; });
      this.glisse = true;
    });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') this.glisse = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.actif) return;
      // Sans capture de la souris, on regarde en gardant le bouton enfoncé.
      if (document.pointerLockElement === this.surface || this.glisse) this.#regarder(e.movementX, e.movementY, 0.0021);
    });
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
      this.#mode(true);
      e.preventDefault();
      if (e.clientX < innerWidth * 0.42 && this.manche.id === null) {
        this.manche.id = e.pointerId;
        this.manche.x = Math.max(70, e.clientX);
        this.manche.y = Math.min(innerHeight - 70, e.clientY);
        this.#dessinerManche(0, 0, true);
      } else if (this.vue.id === null) {
        Object.assign(this.vue, { id: e.pointerId, x: e.clientX, y: e.clientY, depart: performance.now(), bouge: 0 });
      }
    });
    const bouger = (e) => {
      if (e.pointerId === this.manche.id) {
        const dx = e.clientX - this.manche.x;
        const dy = e.clientY - this.manche.y;
        const d = Math.hypot(dx, dy);
        const rayon = 52;
        const k = d > rayon ? rayon / d : 1;
        this.#dessinerManche(dx * k, dy * k, true);
        const force = Math.min(1, Math.max(0, (d - 6) / (rayon - 6)));
        this.manche.vx = d ? (dx / d) * force : 0;
        this.manche.vy = d ? (dy / d) * force : 0;
        this.manche.loin = d > rayon * 1.35;
      } else if (e.pointerId === this.vue.id) {
        const dx = e.clientX - this.vue.x;
        const dy = e.clientY - this.vue.y;
        this.vue.x = e.clientX;
        this.vue.y = e.clientY;
        this.vue.bouge += Math.abs(dx) + Math.abs(dy);
        this.#regarder(dx, dy, 0.0056);
      }
    };
    addEventListener('pointermove', bouger);
    const lever = (e) => {
      if (e.pointerId === this.manche.id) this.#lacherManche();
      if (e.pointerId === this.vue.id) {
        // Un petit tap sur l'écran vaut une action sur ce qu'on vise.
        if (e.type === 'pointerup' && this.actif && this.vue.bouge < 9 && performance.now() - this.vue.depart < 280) this.surAction(e.clientX, e.clientY);
        this.vue.id = null;
      }
    };
    addEventListener('pointerup', lever);
    addEventListener('pointercancel', lever);
    // Safari : pas de zoom ni de défilement sur la surface de jeu.
    s.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    s.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  #dessinerManche(x, y, visible) {
    if (!this.base) return;
    this.base.classList.toggle('actif', visible);
    if (visible) {
      this.base.style.transform = `translate(${this.manche.x}px, ${this.manche.y}px)`;
      this.pouce.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  #lacherManche() {
    Object.assign(this.manche, { id: null, vx: 0, vy: 0, loin: false });
    this.#dessinerManche(0, 0, false);
  }

  /** Lit et remet à zéro les commandes de l'image. */
  lire() {
    const t = this.touches;
    const oui = (...codes) => (codes.some((c) => t.has(c)) ? 1 : 0);
    let avant = oui('KeyW', 'ArrowUp') - oui('KeyS', 'ArrowDown');
    let cote = oui('KeyD', 'ArrowRight') - oui('KeyA', 'ArrowLeft');
    const n = Math.hypot(avant, cote);
    if (n > 1) {
      avant /= n;
      cote /= n;
    }
    const commandes = {
      avant: Math.max(-1, Math.min(1, avant - this.manche.vy)),
      cote: Math.max(-1, Math.min(1, cote + this.manche.vx)),
      saut: this.saut,
      course: oui('ShiftLeft', 'ShiftRight') === 1 || this.manche.loin === true,
      dCap: this.dCap,
      dTangage: this.dTangage,
    };
    this.saut = false;
    this.dCap = 0;
    this.dTangage = 0;
    return commandes;
  }
}
