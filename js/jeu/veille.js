/**
 * Garde l'écran allumé pendant qu'on joue : à la manette, personne ne touche le téléphone.
 * Après cinq minutes sans rien faire, on le laisse s'éteindre.
 */
const PATIENCE = 5 * 60;

export class Veille {
  constructor() {
    this.verrou = null;
    this.demande = false;
    this.calme = 0;
    // Certains navigateurs ne l'accordent qu'après un geste, et le retirent quand on change d'onglet.
    addEventListener('pointerup', () => this.bouger(), { passive: true });
  }

  /** Le joueur vient de faire quelque chose. */
  bouger() {
    this.calme = 0;
  }

  avancer(dt, enJeu) {
    this.calme += dt;
    const voulue = enJeu && this.calme < PATIENCE && !document.hidden;
    if (voulue && !this.verrou && !this.demande) this.#prendre();
    else if (!voulue && this.verrou) this.verrou.release().catch(() => {});
  }

  async #prendre() {
    if (!navigator.wakeLock) return;
    this.demande = true;
    try {
      const verrou = await navigator.wakeLock.request('screen');
      this.verrou = verrou;
      verrou.addEventListener('release', () => { this.verrou = null; });
      this.demande = false;
    } catch {
      // Refusé (économie d'énergie, pas encore de geste) : on réessaiera plus tard.
      setTimeout(() => { this.demande = false; }, 4000);
    }
  }
}
