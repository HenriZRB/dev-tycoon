import { bam, boum, cri, CRIS, defaire, ficeler, paf, zapper } from './bruitages.js';

/**
 * Sons fabriqués à la volée avec Web Audio : aucun fichier à charger.
 * Le contexte n'est créé qu'après un premier geste, comme l'exigent les navigateurs.
 */
export class Sons {
  constructor(muet) {
    this.muet = muet;
    this.contexte = null;
    this.ronron = null;
    this.vises = new Map();
    const reveil = () => this.#demarrer();
    for (const geste of ['pointerup', 'keydown', 'touchend']) addEventListener(geste, reveil, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.contexte) return;
      if (document.hidden) this.contexte.suspend().catch(() => {});
      else this.contexte.resume().catch(() => {});
    });
  }

  /** Le navigateur laisse-t-il sortir du son ? Il faut parfois toucher l'écran une fois. */
  get pret() {
    return this.contexte?.state === 'running';
  }

  #demarrer() {
    if (this.contexte) {
      if (this.contexte.state !== 'running' && !document.hidden) this.contexte.resume().catch(() => {});
      return;
    }
    const Contexte = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Contexte) return;
    try {
      this.contexte = new Contexte();
    } catch {
      return;
    }
    const c = this.contexte;
    this.sortie = c.createGain();
    this.sortie.gain.value = this.muet ? 0 : 0.8;
    const compresseur = c.createDynamicsCompressor();
    this.sortie.connect(compresseur).connect(c.destination);
    // Les grands coups ne passent pas par le compresseur : il leur couperait l'attaque.
    this.franc = c.createGain();
    this.franc.gain.value = this.muet ? 0 : 0.85;
    this.franc.connect(c.destination);
    const n = c.sampleRate * 2;
    this.bruit = c.createBuffer(1, n, c.sampleRate);
    const d = this.bruit.getChannelData(0);
    for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
    this.#ventilateurs();
    this.#roulement();
  }

  regler(muet) {
    this.muet = muet;
    if (!this.sortie) return;
    this.sortie.gain.setTargetAtTime(muet ? 0 : 0.8, this.contexte.currentTime, 0.03);
    this.franc.gain.setTargetAtTime(muet ? 0 : 0.85, this.contexte.currentTime, 0.03);
  }

  #note(frequence, debut, duree, { volume = 0.2, forme = 'sine', vers = null, attaque = 0.004 } = {}) {
    const c = this.contexte;
    const t = c.currentTime + debut;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = forme;
    o.frequency.setValueAtTime(frequence, t);
    if (vers) o.frequency.exponentialRampToValueAtTime(vers, t + duree);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + attaque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g).connect(this.sortie);
    o.start(t);
    o.stop(t + duree + 0.02);
  }

  #souffle(debut, duree, { volume = 0.2, frequence = 1200, q = 0.8, type = 'bandpass', vers = null } = {}) {
    const c = this.contexte;
    const t = c.currentTime + debut;
    const s = c.createBufferSource();
    s.buffer = this.bruit;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(frequence, t);
    if (vers) f.frequency.exponentialRampToValueAtTime(vers, t + duree);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    s.connect(f).connect(g).connect(this.sortie);
    s.start(t, Math.random());
    s.stop(t + duree + 0.02);
  }

  /** Ronron des ventilateurs, selon le nombre de machines et la distance. */
  #ventilateurs() {
    const c = this.contexte;
    const s = c.createBufferSource();
    s.buffer = this.bruit;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(this.sortie);
    s.start();
    this.ronron = { gain: g.gain, filtre: f.frequency };
    // Rumeur de la ville : le même bruit, plus grave, qui respire lentement.
    const v = c.createBufferSource();
    v.buffer = this.bruit;
    v.loop = true;
    v.playbackRate.value = 0.4;
    const grave = c.createBiquadFilter();
    grave.type = 'lowpass';
    grave.frequency.value = 260;
    const souffle = c.createGain();
    souffle.gain.value = 0;
    const onde = c.createOscillator();
    const creux = c.createGain();
    onde.frequency.value = 0.07;
    creux.gain.value = 90;
    onde.connect(creux).connect(grave.frequency);
    onde.start();
    v.connect(grave).connect(souffle).connect(this.sortie);
    v.start();
    this.ville = souffle.gain;
    // L'eau de la fontaine : un bruit clair, filtré haut
    const w = c.createBufferSource();
    w.buffer = this.bruit;
    w.loop = true;
    w.playbackRate.value = 0.9;
    const clair = c.createBiquadFilter();
    clair.type = 'bandpass';
    clair.frequency.value = 1500;
    clair.Q.value = 0.35;
    const filet = c.createGain();
    filet.gain.value = 0;
    w.connect(clair).connect(filet).connect(this.sortie);
    w.start();
    this.eau = filet.gain;
    this.prochainOiseau = 3;
    this.#gorge();
    this.#voiture();
  }

  /** Le ronron d'un chat : un souffle haché vingt-six fois par seconde, qui va et vient avec la respiration. */
  #gorge() {
    const c = this.contexte;
    const s = c.createBufferSource();
    s.buffer = this.bruit;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 340;
    f.Q.value = 1.4;
    const hache = c.createGain();
    hache.gain.value = 0.5;
    const lfo = c.createOscillator();
    lfo.type = 'sawtooth';
    lfo.frequency.value = 26;
    const creux = c.createGain();
    creux.gain.value = 0.5;
    lfo.connect(creux).connect(hache.gain);
    const onde = c.createOscillator();
    onde.frequency.value = 0.38;
    const [va, tempo] = [c.createGain(), c.createGain()];
    va.gain.value = 110;
    tempo.gain.value = 2.4;
    onde.connect(va).connect(f.frequency);
    onde.connect(tempo).connect(lfo.frequency);
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(f).connect(hache).connect(g).connect(this.sortie);
    for (const x of [s, lfo, onde]) x.start();
    this.gorge = g.gain;
  }

  /** La voiture la plus proche : un moteur doux et le frottement des pneus, étouffés quand on est dedans. */
  #voiture() {
    const c = this.contexte;
    const filtre = c.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = 3000;
    // Safari a longtemps manqué de panoramique : on s'en passe.
    const cote = c.createStereoPanner?.();
    if (cote) filtre.connect(cote).connect(this.sortie);
    else filtre.connect(this.sortie);
    const voix = (source, ...suite) => {
      const g = c.createGain();
      g.gain.value = 0;
      [source, ...suite, g, filtre].reduce((a, b) => a.connect(b));
      source.start();
      return g.gain;
    };
    const [grave, aigu] = [c.createOscillator(), c.createOscillator()];
    grave.type = 'triangle';
    aigu.type = 'sawtooth';
    const sourd = c.createBiquadFilter();
    sourd.type = 'lowpass';
    sourd.frequency.value = 460;
    const pneus = c.createBufferSource();
    pneus.buffer = this.bruit;
    pneus.loop = true;
    const bande = c.createBiquadFilter();
    bande.type = 'bandpass';
    bande.frequency.value = 700;
    bande.Q.value = 0.5;
    this.voiture = {
      filtre: filtre.frequency, cote: cote?.pan, grave: grave.frequency, aigu: aigu.frequency, bande: bande.frequency,
      moteur: voix(grave), timbre: voix(aigu, sourd), pneus: voix(pneus, bande),
    };
  }

  /** volume : 0 à 1, selon la distance. vitesse et elan de la voiture, cote : de -1 à gauche à 1 à droite. */
  circuler(volume, { vitesse = 0, elan = 0, cote = 0, dedans = false } = {}) {
    const v = this.voiture;
    if (!v) return;
    const force = volume * (dedans ? 0.3 : 1);
    const pousse = Math.max(0, elan);
    this.#glisser(v.moteur, force * (0.04 + 0.02 * pousse), 0.12);
    this.#glisser(v.timbre, force * (0.011 + 0.014 * pousse), 0.12);
    this.#glisser(v.pneus, force * Math.min(1, vitesse / 8) ** 1.5 * 0.1, 0.12);
    if (!volume) return;
    // Trois rapports : le régime retombe à chaque passage de vitesse.
    const rapport = vitesse < 3 ? vitesse / 3 : vitesse < 6 ? 0.45 + (vitesse - 3) / 6 : 0.55 + (vitesse - 6) / 7;
    const hauteur = 56 + 50 * rapport + 6 * pousse;
    this.#glisser(v.grave, hauteur, 0.09);
    this.#glisser(v.aigu, hauteur * 2.01, 0.09);
    this.#glisser(v.bande, 420 + vitesse * 75, 0.15);
    this.#glisser(v.filtre, dedans ? 420 : 3200, 0.15);
    if (v.cote) this.#glisser(v.cote, cote * 0.7, 0.08);
  }

  /** Le métro sur son viaduc : un grondement grave, et le chuintement des roues qu'on n'entend que de près. */
  #roulement() {
    const c = this.contexte;
    const [grave, roues] = [['lowpass', 190, 0.5], ['bandpass', 680, 1]].map(([type, frequence, vitesse]) => {
      const s = c.createBufferSource();
      s.buffer = this.bruit;
      s.loop = true;
      s.playbackRate.value = vitesse;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = frequence;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.sortie);
      s.start();
      return g.gain;
    });
    this.rame = { grave, roues };
  }

  /** volume : ce qu'on entend de la rame, 0 à 1. proche : 1 juste en dessous, 0 au loin. */
  metro(volume, proche) {
    if (!this.rame) return;
    this.#glisser(this.rame.grave, volume * 0.8, 0.25);
    this.#glisser(this.rame.roues, volume * proche * 0.09, 0.25);
  }

  /** Les roues d'un bogie passent un joint de rail : « ta-dam ». */
  joint(volume) {
    if (!this.rame || this.muet || volume < 0.02 || this.contexte.state !== 'running') return;
    for (const [t, v] of [[0, 1], [0.13, 0.8]]) {
      this.#note(96, t, 0.13, { volume: 0.2 * volume * v, vers: 58, forme: 'triangle' });
      this.#souffle(t, 0.07, { volume: 0.2 * volume * v, frequence: 420, q: 0.9 });
    }
  }

  /** Fait glisser un réglage vers une valeur, sans répéter l'ordre à chaque image. */
  #glisser(reglage, valeur, duree) {
    if (this.vises.has(reglage) && Math.abs(this.vises.get(reglage) - valeur) <= Math.abs(valeur) * 0.01) return;
    this.vises.set(reglage, valeur);
    reglage.setTargetAtTime(valeur, this.contexte.currentTime, duree);
  }

  /** Dehors : rumeur de la rue, oiseaux le jour. volume : 0 à 1, dt : temps écoulé. */
  exterieur(volume, nuit, dt) {
    if (!this.ville) return;
    this.#glisser(this.ville, volume * 0.16, 0.5);
    this.prochainOiseau -= dt;
    if (this.prochainOiseau > 0) return;
    this.prochainOiseau = 3 + Math.random() * 7;
    if (volume > 0.5 && nuit < 0.3 && !this.muet && this.contexte.state === 'running') {
      const base = 2300 + Math.random() * 1500;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i += 1) this.#note(base * (1 + Math.random() * 0.12), i * (0.11 + Math.random() * 0.04), 0.09, { volume: 0.012 + Math.random() * 0.012, vers: base * (1.15 + Math.random() * 0.25) });
    }
  }

  /** Le bruit de l'eau, de 0 (loin) à 1 (au bord). */
  fontaine(volume) {
    if (this.eau) this.#glisser(this.eau, volume * 0.075, 0.2);
  }

  /** La pluie, de 0 à 1. dehors : 1 dans la rue, 0 derrière une vitre, où il n'en reste qu'un ronron. */
  averse(force, dehors) {
    if (!this.ville || (!this.gouttes && force < 0.01)) return;
    if (!this.gouttes) {
      const c = this.contexte;
      const s = c.createBufferSource();
      s.buffer = this.bruit;
      s.loop = true;
      s.playbackRate.value = 1.15;
      const [bas, haut, g] = [c.createBiquadFilter(), c.createBiquadFilter(), c.createGain()];
      bas.type = 'highpass';
      bas.frequency.value = 380;
      haut.type = 'lowpass';
      g.gain.value = 0;
      s.connect(bas).connect(haut).connect(g).connect(this.sortie);
      s.start();
      this.gouttes = { haut: haut.frequency, volume: g.gain };
    }
    this.#glisser(this.gouttes.haut, 750 + 6800 * dehors ** 2, 0.15);
    this.#glisser(this.gouttes.volume, force * (0.05 + 0.055 * dehors), 0.4);
  }

  /** Le tonnerre roule au loin, plus sourd derrière un mur. */
  tonnerre(dehors) {
    if (!this.ville || this.muet || this.contexte.state !== 'running') return;
    const v = 0.35 + 0.65 * dehors;
    this.#souffle(0, 0.5, { volume: 0.5 * v, frequence: 160, vers: 70, q: 0.5 });
    for (const [t, d, f] of [[0.12, 1.1, 120], [0.7, 1.5, 90], [1.5, 2.1, 75]]) this.#souffle(t, d, { volume: 0.42 * v * (1 - t * 0.3), frequence: f, vers: f * 0.6, q: 0.6 });
    this.#note(52, 0, 1.4, { volume: 0.22 * v, vers: 30 });
  }

  /** Les vagues contre le quai, de 0 à 1. */
  mer(volume) {
    if (!this.ville || (!this.vagues && volume < 0.01)) return;
    if (!this.vagues) {
      const c = this.contexte;
      const s = c.createBufferSource();
      s.buffer = this.bruit;
      s.loop = true;
      s.playbackRate.value = 0.55;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 620;
      const [houle, sortie] = [c.createGain(), c.createGain()];
      sortie.gain.value = 0;
      // Deux houles qui ne tombent jamais ensemble
      for (const [hz, creux] of [[0.11, 0.42], [0.173, 0.3]]) {
        const onde = c.createOscillator();
        const g = c.createGain();
        onde.frequency.value = hz;
        g.gain.value = creux;
        onde.connect(g).connect(houle.gain);
        onde.start();
      }
      s.connect(f).connect(houle).connect(sortie).connect(this.sortie);
      s.start();
      this.vagues = sortie.gain;
    }
    this.#glisser(this.vagues, volume * 0.085, 0.4);
  }

  ambiance(volume, intensite) {
    if (!this.ronron) return;
    this.#glisser(this.ronron.gain, volume * 0.075, 0.25);
    this.#glisser(this.ronron.filtre, 320 + intensite * 420, 0.4);
  }

  /** Volume du ronron d'un chat, de 0 à 1. */
  ronronner(volume) {
    if (this.gorge) this.#glisser(this.gorge, volume * 0.5, 0.25);
  }

  /** force : moins de 1 pour ce que fait quelqu'un d'autre, à distance. */
  jouer(nom, force = 1) {
    // Les vibrations suivent les gestes du joueur, même quand le son est coupé.
    if (force >= 1) this.surJouer?.(nom);
    if (!this.contexte || this.muet || this.contexte.state !== 'running') return;
    const { sortie } = this;
    this.force = Math.max(0, Math.min(1, force));
    if (force < 1) {
      this.sortie = this.contexte.createGain();
      this.sortie.gain.value = Math.max(0, force);
      this.sortie.connect(sortie);
    }
    this[`_${nom}`]?.();
    this.sortie = sortie;
  }

  /* Les robots : de la tôle, des ressorts et des bips */

  /** Un choc sur de la tôle creuse, à « debut » secondes d'ici. */
  #tole(debut, volume, k = 1) {
    for (const [f, d, part] of [[212, 0.16, 1], [431, 0.42, 0.6], [702, 0.34, 0.5], [1164, 0.24, 0.32], [1873, 0.15, 0.2], [2740, 0.09, 0.12]]) this.#note(f * k, debut, d, { volume: volume * part, vers: f * k * 0.985, attaque: 0.002 });
    this.#souffle(debut, 0.045, { volume: volume * 1.3, frequence: 2300 * k, q: 0.7 });
  }

  /** Un grand son calculé d'avance (voir bruitages.js) : quatre de chaque au plus, jamais deux fois le même de suite. */
  #tirer(nom, combien = 4) {
    const sr = this.contexte.sampleRate;
    const fabrique = { bam, paf, boum, zapper, ficeler, defaire, cri: () => [cri(sr, CRIS[Math.floor(Math.random() * CRIS.length)])] }[nom];
    const liste = (this.reserve ??= {})[nom] ??= [];
    if (liste.length < combien) {
      const canaux = fabrique(sr);
      const b = this.contexte.createBuffer(canaux.length, canaux[0].length, sr);
      canaux.forEach((d, k) => b.copyToChannel(d, k));
      liste.push(b);
      return b;
    }
    liste.push(liste.shift());
    return liste[Math.floor(Math.random() * (combien - 1))];
  }

  /** Fabrique ces sons un par un, sans jamais retenir une image : le premier ne se fait pas attendre. */
  preparer(...noms) {
    const suivant = () => {
      if (!this.contexte) return void setTimeout(suivant, 1500);
      const nom = noms.shift();
      if (!nom) return;
      if (!this.reserve?.[nom]?.length) this.#tirer(nom);
      setTimeout(suivant, 60);
    };
    setTimeout(suivant, 400);
  }

  /** Joue un son de la réserve sans passer par le compresseur. */
  #lire(nom, volume = 1, { retard = 0, vitesse = 0.96 + Math.random() * 0.08, combien = 4 } = {}) {
    const lu = this.contexte.createBufferSource();
    const g = this.contexte.createGain();
    lu.buffer = this.#tirer(nom, combien);
    lu.playbackRate.value = vitesse;
    g.gain.value = volume * (this.force ?? 1);
    lu.connect(g).connect(this.franc);
    lu.start(this.contexte.currentTime + retard);
  }

  /** Un coup, et le cri qui le suit. genre : 'bam' ou 'paf'. */
  #coup(genre) {
    this.#lire(genre);
    this.#lire('cri', 0.6, { retard: 0.16 });
  }

  /* Les pouvoirs */

  _boum() {
    this.#lire('boum', 1, { vitesse: 0.92 + Math.random() * 0.14, combien: 3 });
  }

  _zap() {
    this.#lire('zapper', 0.8, { combien: 3 });
  }

  _ficelle() {
    this.#lire('ficeler', 0.72, { combien: 2 });
  }

  _defait() {
    this.#lire('defaire', 0.8, { combien: 3 });
  }

  /** Une tôle ou une roue tape le sol. */
  _debris() {
    this.#tole(0, 0.1, 0.7 + Math.random() * 1.1);
  }

  /** Un parachute qui s'ouvre d'un coup. */
  _voile() {
    this.#souffle(0, 0.07, { volume: 0.3, frequence: 420, q: 0.6 });
    this.#souffle(0.03, 0.4, { volume: 0.12, frequence: 1500, vers: 500, q: 0.5 });
  }

  /** On décolle : l'air part sous les pieds, puis une note qui monte avec nous. */
  _envol() {
    this.#souffle(0, 0.42, { volume: 0.34, frequence: 240, vers: 1250, q: 0.7 });
    this.#souffle(0.05, 0.16, { volume: 0.22, frequence: 120, q: 0.8 });
    this.#note(330, 0.02, 0.34, { volume: 0.07, vers: 880, forme: 'sine' });
  }

  /** On se pose, sur la pointe des pieds. */
  _pose() {
    this.#souffle(0, 0.2, { volume: 0.16, frequence: 210, q: 0.8 });
    this.#note(620, 0.01, 0.12, { volume: 0.04, vers: 410, forme: 'sine' });
  }

  /** Le café fait effet : le monde se traîne. Puis il repart. */
  _ralentir() {
    this.#note(640, 0, 0.55, { volume: 0.1, vers: 92, forme: 'sawtooth' });
    this.#souffle(0, 0.6, { volume: 0.22, frequence: 2600, vers: 190, q: 0.7 });
  }

  _relancer() {
    this.#note(110, 0, 0.4, { volume: 0.08, vers: 620, forme: 'sawtooth' });
    this.#souffle(0, 0.42, { volume: 0.16, frequence: 220, vers: 2400, q: 0.7 });
  }

  /** Un cœur qui a bu trois cafés. */
  _coeur() {
    for (const [t, v] of [[0, 0.24], [0.13, 0.15]]) {
      this.#note(105, t, 0.09, { volume: v, vers: 52 });
      this.#souffle(t, 0.05, { volume: v * 0.6, frequence: 240, q: 1.2 });
    }
  }

  /** Tout s'allège : trois notes qui montent et ne retombent pas. */
  _legers() {
    [330, 440, 587, 784].forEach((f, i) => this.#note(f, i * 0.09, 0.9 - i * 0.1, { volume: 0.075, vers: f * 1.06, forme: 'sine' }));
    this.#souffle(0, 0.9, { volume: 0.13, frequence: 300, vers: 1500, q: 0.6 });
  }

  /** Les ressorts d'une voiture qui se repose. */
  _ressort() {
    this.#note(150, 0, 0.12, { volume: 0.12, vers: 90, forme: 'triangle' });
    this.#souffle(0, 0.1, { volume: 0.16, frequence: 300, q: 0.9 });
    this.#note(520, 0.07, 0.16, { volume: 0.03, vers: 380, forme: 'triangle' });
  }

  /** Une bulle qu'on souffle, son rebond, et le moment où elle éclate. */
  _bulle() {
    this.#note(190, 0, 0.42, { volume: 0.13, vers: 560 });
    this.#note(240, 0.05, 0.4, { volume: 0.07, vers: 820 });
    this.#souffle(0, 0.36, { volume: 0.09, frequence: 900, vers: 2200, q: 0.8 });
  }

  _boing() {
    this.#note(170, 0, 0.26, { volume: 0.2, vers: 390 });
    this.#note(340, 0.03, 0.2, { volume: 0.08, vers: 720, forme: 'triangle' });
  }

  _eclate() {
    this.#souffle(0, 0.05, { volume: 0.5, frequence: 2600, q: 0.7 });
    this.#note(1250, 0, 0.07, { volume: 0.12, vers: 300, forme: 'triangle' });
  }

  /** La ligne siffle, ça mord, et la prise repart. */
  _lancer() {
    this.#souffle(0, 0.24, { volume: 0.16, frequence: 1800, vers: 5200, q: 1.6 });
  }

  _ferrer() {
    this.#souffle(0, 0.04, { volume: 0.3, frequence: 2400, q: 1.5 });
    for (let i = 0; i < 7; i += 1) this.#souffle(0.05 + i * 0.035, 0.018, { volume: 0.13, frequence: 3200, q: 5 });
    this.#note(300, 0, 0.16, { volume: 0.11, vers: 700, forme: 'triangle' });
  }

  _jeter() {
    this.#souffle(0, 0.3, { volume: 0.3, frequence: 420, vers: 1700, q: 0.8 });
    this.#note(210, 0, 0.2, { volume: 0.12, vers: 90, forme: 'triangle' });
  }

  /** On cligne des yeux, et l'on est ailleurs. */
  _clin() {
    this.#note(880, 0, 0.07, { volume: 0.12, vers: 2100, forme: 'triangle' });
    this.#souffle(0.05, 0.09, { volume: 0.2, frequence: 900, vers: 3600, q: 0.8 });
    this.#note(1900, 0.1, 0.12, { volume: 0.1, vers: 760, forme: 'triangle' });
  }

  /** Le vent dans les oreilles, quand on vole ou qu'on court très vite. force : de 0 à 1. */
  vent(force) {
    if (!this.contexte || this.contexte.state !== 'running') return;
    if (!this.air) {
      if (!force) return;
      const c = this.contexte;
      const [source, filtre, sortie] = [c.createBufferSource(), c.createBiquadFilter(), c.createGain()];
      source.buffer = this.bruit;
      source.loop = true;
      filtre.type = 'bandpass';
      filtre.Q.value = 0.55;
      sortie.gain.value = 0;
      source.connect(filtre).connect(sortie).connect(this.sortie);
      source.start();
      this.air = { volume: sortie.gain, ton: filtre.frequency };
    }
    this.#glisser(this.air.volume, force * 0.3, 0.1);
    this.#glisser(this.air.ton, 330 + 900 * force, 0.12);
  }

  /** Pas assez d'énergie : trois étincelles, et rien. */
  _vide() {
    for (const [t, f] of [[0, 2900], [0.07, 2300], [0.16, 1700]]) this.#souffle(t, 0.02, { volume: 0.16, frequence: f, q: 4 });
    this.#note(150, 0.02, 0.2, { volume: 0.07, vers: 78, forme: 'triangle' });
  }

  _changer() {
    this.#note(1240, 0, 0.05, { volume: 0.05, forme: 'triangle' });
    this.#note(1860, 0.045, 0.09, { volume: 0.045, forme: 'triangle' });
  }

  /** La foudre qui s'enroule dans la main : un bourdon haché qui monte. charge : de 0 à 1, ou null pour le silence. */
  charger(charge) {
    if (!this.contexte || this.contexte.state !== 'running') return;
    if (!this.bourdon) {
      if (charge === null) return;
      const c = this.contexte;
      const [onde, hache, creux, filtre, sortie] = [c.createOscillator(), c.createOscillator(), c.createGain(), c.createBiquadFilter(), c.createGain()];
      onde.type = 'sawtooth';
      hache.type = 'square';
      const porte = c.createGain();
      porte.gain.value = 0.55;
      creux.gain.value = 0.45;
      filtre.type = 'bandpass';
      filtre.Q.value = 1.1;
      sortie.gain.value = 0;
      hache.connect(creux).connect(porte.gain);
      onde.connect(filtre).connect(porte).connect(sortie).connect(this.sortie);
      onde.start();
      hache.start();
      this.bourdon = { hauteur: onde.frequency, hache: hache.frequency, filtre: filtre.frequency, gain: sortie.gain, reste: 0 };
    }
    const b = this.bourdon;
    this.#glisser(b.gain, charge === null || this.muet ? 0 : 0.07 + 0.13 * charge, charge === null ? 0.02 : 0.05);
    if (charge === null) return;
    this.#glisser(b.hauteur, 74 + 150 * charge ** 1.4, 0.05);
    this.#glisser(b.hache, 19 + 40 * charge, 0.05);
    this.#glisser(b.filtre, 420 + 1500 * charge, 0.05);
    if (this.contexte.currentTime < b.reste) return;
    b.reste = this.contexte.currentTime + 0.03 + Math.random() * (0.16 - 0.1 * charge);
    this.#souffle(0, 0.012 + Math.random() * 0.012, { volume: 0.1 + 0.14 * charge, frequence: 2600 + Math.random() * 3200, q: 3 });
  }

  /** Le coup de pied : BAM, puis « aïe ! ». */
  _bam() {
    this.#coup('bam');
  }

  /** La claque, main ouverte. */
  _claque() {
    this.#coup('paf');
  }

  /** Un billet attrapé : une petite note, plus haute à chaque fois tant que ça s'enchaîne. */
  _billet() {
    const t = this.contexte.currentTime;
    this.suite = t - (this.dernierBillet ?? -9) < 1.6 ? Math.min(14, this.suite + 1) : 0;
    this.dernierBillet = t;
    const f = 880 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33][this.suite] / 12);
    this.#souffle(0, 0.05, { volume: 0.12, frequence: 5200, q: 0.8 });
    this.#note(f, 0, 0.09, { volume: 0.07, forme: 'triangle' });
    this.#note(f * 2, 0.03, 0.16, { volume: 0.035, forme: 'triangle' });
  }

  /** Il pleut des billets : une cascade de petites notes. */
  _pluie() {
    for (let i = 0; i < 16; i += 1) this.#note([1568, 1319, 1175, 988, 1047, 784][i % 6] * (i < 8 ? 1 : 0.5), i * 0.07, 0.16, { volume: 0.045, forme: 'triangle' });
  }

  /** Un neurone de plus : trois notes qui s'allument l'une après l'autre. */
  _neurone() {
    [659, 988, 1319, 1976].forEach((f, i) => this.#note(f, i * 0.08, 0.3, { volume: 0.06, forme: 'triangle' }));
  }

  /** Un petit avion à hélice passe au-dessus : son moteur baisse d'un ton en s'éloignant. */
  _avion() {
    const c = this.contexte;
    const t = c.currentTime;
    const g = c.createGain();
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(320, t);
    f.frequency.linearRampToValueAtTime(1500, t + 2.1);
    f.frequency.linearRampToValueAtTime(240, t + 5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 2.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    f.connect(g).connect(this.sortie);
    for (const ecart of [1, 1.013, 2.02]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(104 * ecart, t);
      o.frequency.setValueAtTime(104 * ecart, t + 1.7);
      o.frequency.linearRampToValueAtTime(84 * ecart, t + 2.7);
      o.connect(f);
      o.start(t);
      o.stop(t + 5.1);
    }
  }

  /** Une lourde caisse en bois touche le trottoir. */
  _caisse() {
    this.#note(120, 0, 0.22, { volume: 0.5, vers: 46 });
    this.#souffle(0, 0.09, { volume: 0.5, frequence: 520, q: 0.8 });
    this.#souffle(0.07, 0.06, { volume: 0.25, frequence: 900, q: 1.4 });
    this.#souffle(0.02, 0.6, { volume: 0.1, frequence: 1900, vers: 700, q: 0.5 });
  }

  /** Le rayon d'inspection : deux bips qui montent, et un souffle clair. */
  _scan() {
    this.#note(620, 0, 0.09, { volume: 0.05, forme: 'square', vers: 640 });
    this.#note(930, 0.12, 0.11, { volume: 0.05, forme: 'square', vers: 960 });
    this.#note(1900, 0.2, 1.1, { volume: 0.012, vers: 2500, forme: 'triangle', attaque: 0.2 });
  }

  /** Un tour de clé : le cliquet égrène ses dents. */
  _cliquet() {
    for (let i = 0; i < 6; i += 1) this.#souffle(i * 0.043, 0.016, { volume: 0.2 + 0.02 * i, frequence: 3100 + (i % 2) * 500, q: 5 });
    this.#note(520, 0.25, 0.05, { volume: 0.05, vers: 430, forme: 'triangle' });
  }

  _plumeau() {
    this.#souffle(0, 0.2, { volume: 0.09, frequence: 2600 + Math.random() * 900, vers: 4600, q: 0.7 });
  }

  _valide() {
    this.#note(1047, 0, 0.12, { volume: 0.07, forme: 'triangle' });
    this.#note(1568, 0.09, 0.32, { volume: 0.08, forme: 'triangle' });
  }

  /** On l'éteint : la note descend et le moteur s'arrête. On le rallume : l'inverse. */
  _veille() {
    [784, 587, 392, 262].forEach((f, i) => this.#note(f, i * 0.09, 0.14, { volume: 0.06, forme: 'square' }));
    this.#note(150, 0.3, 0.7, { volume: 0.05, vers: 48, forme: 'sawtooth' });
  }

  _reveil() {
    this.#note(60, 0, 0.45, { volume: 0.05, vers: 180, forme: 'sawtooth' });
    [392, 523, 784].forEach((f, i) => this.#note(f, 0.26 + i * 0.08, 0.14, { volume: 0.06, forme: 'square' }));
  }

  _ferraille() {
    this.#souffle(0, 0.12, { volume: 0.28, frequence: 150, type: 'lowpass' });
    for (let i = 0; i < 3; i += 1) this.#tole(i * (0.05 + Math.random() * 0.04), 0.09 / (i + 1), 0.8 + Math.random() * 0.7);
  }

  _ressort() {
    const c = this.contexte;
    const t = c.currentTime;
    const o = c.createOscillator();
    const lfo = c.createOscillator();
    const [creux, g] = [c.createGain(), c.createGain()];
    o.type = 'triangle';
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(330, t + 0.5);
    lfo.frequency.setValueAtTime(26, t);
    lfo.frequency.linearRampToValueAtTime(11, t + 0.6);
    creux.gain.setValueAtTime(120, t);
    creux.gain.exponentialRampToValueAtTime(8, t + 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    lfo.connect(creux).connect(o.frequency);
    o.connect(g).connect(this.sortie);
    for (const x of [o, lfo]) {
      x.start(t);
      x.stop(t + 0.65);
    }
  }

  /** Sa voix : quelques notes au hasard, comme une phrase. */
  _bip() {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i += 1) {
      const f = 520 * 2 ** (Math.floor(Math.random() * 13) / 12);
      this.#note(f, i * 0.085, 0.075, { volume: 0.05, forme: 'square', vers: f * (Math.random() < 0.4 ? 1.35 : 1) });
      this.#note(f, i * 0.085, 0.09, { volume: 0.09 });
    }
  }

  _bipSonne() {
    [880, 740, 780, 560, 600, 380].forEach((f, i) => this.#note(f, i * 0.1, 0.13, { volume: 0.09, forme: 'triangle', vers: f * 0.8 }));
  }

  _bipFache() {
    for (const [i, f] of [[0, 210], [1, 210], [2.4, 165]]) this.#note(f, i * 0.12, 0.11, { volume: 0.07, forme: 'square', vers: f * 0.9 });
  }

  /** La clef qu'on remonte. */
  _clef() {
    for (let i = 0, t = 0; i < 12; i += 1) {
      this.#souffle(t, 0.022, { volume: 0.16, frequence: 2100 + (i % 2) * 700, q: 4 });
      this.#note(880 + i * 26, t, 0.02, { volume: 0.03, forme: 'square' });
      t += 0.05 + 0.045 * Math.abs(Math.sin(i * 0.7));
    }
  }

  _pasRobot() {
    this.#souffle(0, 0.05, { volume: 0.2, frequence: 300, q: 1.4 });
    this.#note(1300, 0, 0.018, { volume: 0.03, forme: 'square' });
  }

  _coup() {
    this.#souffle(0, 0.16, { volume: 0.12, frequence: 700, vers: 2200, q: 1.2 });
  }

  /** Rideau de hangar qui monte : moteur et cliquetis des lames. */
  _rideau() {
    this.#note(92, 0, 1.75, { volume: 0.07, vers: 118, forme: 'sawtooth' });
    for (let i = 0; i < 17; i += 1) this.#souffle(i * 0.1, 0.06, { volume: 0.12 - i * 0.003, frequence: 900 + (i % 3) * 260, q: 2 });
    this.#souffle(1.76, 0.16, { volume: 0.22, frequence: 200, q: 0.8 });
  }

  _pas() {
    this.#souffle(0, 0.09, { volume: 0.05, frequence: 260 + Math.random() * 120, q: 1.2 });
  }

  _saut() {
    this.#souffle(0, 0.13, { volume: 0.05, frequence: 500, vers: 900 });
  }

  _atterrir() {
    this.#souffle(0, 0.14, { volume: 0.13, frequence: 170, q: 0.9 });
  }

  _prendre() {
    this.#souffle(0, 0.07, { volume: 0.1, frequence: 1700 });
    this.#note(420, 0, 0.09, { volume: 0.06, vers: 640, forme: 'triangle' });
  }

  _poser() {
    this.#souffle(0, 0.1, { volume: 0.16, frequence: 300 });
  }

  /** Le « clac » d'une pièce qui s'enclenche. */
  _fit() {
    this.#souffle(0, 0.03, { volume: 0.32, frequence: 2600, q: 1.4 });
    this.#souffle(0.035, 0.06, { volume: 0.26, frequence: 900, q: 1.1 });
    this.#note(180, 0.03, 0.09, { volume: 0.2, vers: 90, forme: 'triangle' });
    this.#note(880, 0.07, 0.16, { volume: 0.07 });
    this.#note(1320, 0.11, 0.2, { volume: 0.055 });
  }

  _cable() {
    this.#souffle(0, 0.05, { volume: 0.2, frequence: 1500 });
    this.#note(520, 0.04, 0.1, { volume: 0.08, forme: 'triangle' });
    this.#note(780, 0.12, 0.14, { volume: 0.08, forme: 'triangle' });
  }

  _allumer() {
    this.#note(90, 0, 0.9, { volume: 0.12, vers: 240, forme: 'sawtooth', attaque: 0.3 });
    this.#souffle(0, 1.4, { volume: 0.12, frequence: 260, vers: 900, q: 0.6 });
    [523, 659, 784, 1047].forEach((f, i) => this.#note(f, 0.35 + i * 0.09, 0.5, { volume: 0.09 }));
  }

  _eteindre() {
    this.#note(420, 0, 0.5, { volume: 0.1, vers: 80, forme: 'triangle' });
  }

  _sonnette() {
    this.#note(784, 0, 0.9, { volume: 0.18 });
    this.#note(1568, 0, 0.5, { volume: 0.05 });
    this.#note(622, 0.42, 1.2, { volume: 0.18 });
    this.#note(1244, 0.42, 0.6, { volume: 0.05 });
  }

  _carton() {
    this.#souffle(0, 0.16, { volume: 0.24, frequence: 700, vers: 1900, q: 0.7 });
    this.#souffle(0.14, 0.12, { volume: 0.2, frequence: 420 });
  }

  _argent() {
    this.#note(1046, 0, 0.12, { volume: 0.09, forme: 'square' });
    this.#note(1568, 0.07, 0.28, { volume: 0.08, forme: 'square' });
  }

  _mail() {
    this.#note(880, 0, 0.16, { volume: 0.09 });
    this.#note(1175, 0.1, 0.3, { volume: 0.09 });
  }

  _refus() {
    this.#note(220, 0, 0.12, { volume: 0.12, forme: 'square' });
    this.#note(165, 0.1, 0.2, { volume: 0.12, forme: 'square' });
  }

  _disjoncte() {
    this.#souffle(0, 0.3, { volume: 0.4, frequence: 3000, vers: 300, q: 0.5 });
    this.#note(60, 0, 0.5, { volume: 0.3, forme: 'sawtooth', vers: 35 });
  }

  _porte() {
    this.#souffle(0, 0.05, { volume: 0.2, frequence: 1100 });
    this.#note(130, 0.05, 0.4, { volume: 0.05, vers: 170, forme: 'sawtooth' });
    this.#souffle(0.32, 0.1, { volume: 0.13, frequence: 260 });
  }

  /** La porte latérale du fourgon : elle se décolle, roule sur son rail et claque. */
  _coulisse() {
    this.#souffle(0, 0.04, { volume: 0.16, frequence: 900 });
    this.#souffle(0.05, 0.34, { volume: 0.1, frequence: 420, q: 0.6 });
    this.#note(92, 0.4, 0.14, { volume: 0.12, vers: 58, forme: 'triangle' });
    this.#souffle(0.4, 0.07, { volume: 0.2, frequence: 300 });
  }

  /** Une vis qui cède, puis la pièce qui glisse. */
  _retirer() {
    this.#souffle(0, 0.03, { volume: 0.2, frequence: 3200, q: 2 });
    this.#note(210, 0.02, 0.07, { volume: 0.12, vers: 120, forme: 'triangle' });
    this.#souffle(0.07, 0.16, { volume: 0.12, frequence: 1500, q: 0.7 });
  }

  _penche() {
    this.#souffle(0, 0.26, { volume: 0.06, frequence: 520, q: 0.5 });
  }

  _tourner() {
    this.#souffle(0, 0.045, { volume: 0.08, frequence: 900, q: 1.4 });
  }

  _interrupteur() {
    this.#souffle(0, 0.018, { volume: 0.24, frequence: 2600, q: 1.8 });
    this.#souffle(0.05, 0.02, { volume: 0.14, frequence: 1700, q: 1.8 });
  }

  /** Coin ! */
  _canard() {
    this.#note(620, 0, 0.13, { volume: 0.1, vers: 1250, forme: 'sawtooth', attaque: 0.012 });
    this.#note(1220, 0.15, 0.17, { volume: 0.09, vers: 560, forme: 'sawtooth', attaque: 0.01 });
    this.#souffle(0, 0.3, { volume: 0.05, frequence: 2400, q: 0.8 });
  }

  /** Un goéland au loin : trois ou quatre cris qui retombent. */
  _goeland() {
    const f = 900 + Math.random() * 260;
    const n = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i += 1) {
      this.#note(f * (1.25 - i * 0.05), i * 0.27, 0.2, { volume: 0.03, vers: f * 0.72, forme: 'sawtooth', attaque: 0.03 });
      this.#note(f * (2.5 - i * 0.1), i * 0.27, 0.16, { volume: 0.012, vers: f * 1.5, attaque: 0.03 });
    }
  }

  /** Bip, bip : le chariot élévateur recule. */
  _recul() {
    this.#note(1046, 0, 0.26, { volume: 0.05, forme: 'square', attaque: 0.004 });
  }

  /** Quelqu'un prend la parole : deux syllabes douces, sans mots. */
  _voix() {
    const f = 190 + Math.random() * 60;
    [0, 0.09, 0.19].forEach((t, i) => this.#note(f * (1 + i * 0.09), t, 0.1, { volume: 0.045, vers: f * (0.92 + i * 0.12), forme: 'triangle', attaque: 0.015 }));
  }

  /** Tut tut ! Deux petites notes, sans agacer personne. */
  _klaxon() {
    for (const [t, d] of [[0, 0.11], [0.19, 0.2]]) for (const [f, v] of [[466, 0.05], [587, 0.042], [932, 0.012]]) this.#note(f, t, d, { volume: v, forme: 'triangle', attaque: 0.012 });
  }

  /** La petite cloche de la porte. */
  _clochette() {
    for (const [t, f, v] of [[0, 2350, 0.07], [0.09, 2800, 0.06], [0.21, 2350, 0.045], [0.33, 2800, 0.03]]) {
      this.#note(f, t, 0.9, { volume: v });
      this.#note(f * 2.76, t, 0.35, { volume: v * 0.35 });
    }
  }

  /** Une croûte qui craque, et on mâche. */
  _croc() {
    for (let i = 0; i < 7; i += 1) this.#souffle(i * 0.017 + Math.random() * 0.01, 0.022, { volume: 0.26 - i * 0.026, frequence: 1900 + Math.random() * 2600, q: 1.6 });
    this.#souffle(0.02, 0.11, { volume: 0.13, frequence: 480, q: 0.9 });
    for (const t of [0.24, 0.39]) this.#souffle(t, 0.07, { volume: 0.05, frequence: 720, vers: 380, q: 1.2 });
  }

  _bouchee() {
    this.#souffle(0, 0.09, { volume: 0.12, frequence: 520, vers: 260, q: 1.1 });
    for (const t of [0.2, 0.34]) this.#souffle(t, 0.07, { volume: 0.05, frequence: 640, vers: 340, q: 1.2 });
  }

  _frigo() {
    this.#souffle(0, 0.07, { volume: 0.2, frequence: 340, q: 0.8 });
    this.#souffle(0.05, 0.3, { volume: 0.05, frequence: 700, vers: 1300, q: 0.7 });
    this.#note(96, 0.02, 0.16, { volume: 0.12, vers: 66, forme: 'triangle' });
    [0.1, 0.16, 0.21].forEach((t, i) => this.#note(2100 + i * 260, t, 0.09, { volume: 0.012 }));
  }

  /** « Clac », puis le gaz qui s'échappe. */
  _canette() {
    this.#souffle(0, 0.025, { volume: 0.34, frequence: 3400, q: 1.6 });
    this.#note(1500, 0, 0.05, { volume: 0.07, vers: 700, forme: 'triangle' });
    this.#souffle(0.03, 0.42, { volume: 0.2, frequence: 6200, vers: 3800, q: 0.5 });
  }

  _gorgee() {
    this.#note(210, 0, 0.1, { volume: 0.13, vers: 420 });
    this.#note(330, 0.075, 0.09, { volume: 0.09, vers: 170 });
    this.#souffle(0, 0.09, { volume: 0.035, frequence: 640, q: 2.4 });
  }

  _paille() {
    this.#souffle(0, 0.34, { volume: 0.07, frequence: 1500, vers: 2300, q: 3.2 });
    this.#note(170, 0.02, 0.28, { volume: 0.02, vers: 240, forme: 'sawtooth' });
  }

  /** Le froissement de la couette. */
  /** Une syllabe de chat : deux voix et la bouche qui s'ouvre puis se ferme. [début, durée, hauteur de départ, sommet, fin] */
  #miaulement(debut, duree, [de, haut, fin], { volume = 0.16, ouvre = 0.4, roule = 0 } = {}) {
    const c = this.contexte;
    const t = c.currentTime + debut;
    const bouche = c.createBiquadFilter();
    bouche.type = 'bandpass';
    bouche.Q.value = 2.2;
    bouche.frequency.setValueAtTime(700, t);
    bouche.frequency.linearRampToValueAtTime(2100, t + duree * ouvre);
    bouche.frequency.linearRampToValueAtTime(850, t + duree);
    const corps = c.createBiquadFilter();
    corps.type = 'lowpass';
    corps.frequency.value = 1500;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + duree * 0.18);
    g.gain.setValueAtTime(volume, t + duree * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    for (const [forme, fois, part] of [['sawtooth', 1, 0.7], ['triangle', 1, 1], ['sine', 2.01, 0.35]]) {
      const o = c.createOscillator();
      const v = c.createGain();
      v.gain.value = part;
      o.type = forme;
      o.frequency.setValueAtTime(de * fois, t);
      o.frequency.linearRampToValueAtTime(haut * fois, t + duree * ouvre);
      o.frequency.linearRampToValueAtTime(fin * fois, t + duree);
      o.connect(v);
      v.connect(bouche);
      v.connect(corps);
      o.start(t);
      o.stop(t + duree + 0.03);
    }
    // Un roulement de gorge, pour les petits « mrr »
    if (roule) {
      const lfo = c.createOscillator();
      const creux = c.createGain();
      lfo.frequency.value = roule;
      creux.gain.value = volume * 0.7;
      lfo.connect(creux).connect(g.gain);
      lfo.start(t);
      lfo.stop(t + duree * 0.9);
    }
    const doux = c.createGain();
    doux.gain.value = 0.3;
    corps.connect(doux).connect(g);
    bouche.connect(g).connect(this.sortie);
  }

  _miaou() {
    const k = 0.92 + Math.random() * 0.2;
    const long = 0.42 + Math.random() * 0.22;
    this.#miaulement(0, long, [520 * k, 760 * k, 430 * k]);
  }

  _mrr() {
    this.#miaulement(0, 0.24, [330, 470, 520], { volume: 0.12, ouvre: 0.7, roule: 27 });
  }

  _atterrit() {
    this.#souffle(0, 0.09, { volume: 0.07, frequence: 240, type: 'lowpass' });
  }

  _lit() {
    this.#souffle(0, 0.5, { volume: 0.09, frequence: 520, vers: 260, q: 0.6 });
    this.#souffle(0.28, 0.55, { volume: 0.11, frequence: 340, vers: 180, q: 0.7 });
  }

  /** Une bande de pigeons qui décolle. */
  _envol() {
    for (let i = 0; i < 13; i += 1) this.#souffle(i * 0.052 + Math.random() * 0.02, 0.05, { volume: 0.13 * (1 - i / 16), frequence: 620 + Math.random() * 500, q: 0.9 });
  }

  _clavier() {
    this.#souffle(0, 0.03, { volume: 0.1, frequence: 2300, q: 1.6 });
  }

  /** Une étoile de plus : un accord qui s'ouvre lentement, puis scintille. */
  _etoile() {
    [262, 392, 523, 659, 988].forEach((f, i) => this.#note(f, i * 0.09, 2.6, { volume: 0.07, forme: 'triangle' }));
    [1568, 1976, 2349, 2637, 3136, 2637, 3520].forEach((f, i) => this.#note(f, 0.6 + i * 0.13, 0.7, { volume: 0.028 }));
    this.#souffle(0, 1.2, { volume: 0.05, frequence: 2600, vers: 7000, q: 0.6 });
  }

  _victoire() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.#note(f, i * 0.1, 0.5, { volume: 0.12, forme: 'triangle' }));
  }
}
