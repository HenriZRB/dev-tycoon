import { Color, MeshBasicMaterial, MeshStandardMaterial } from '../../lib/three.js';
import { Etiquettes } from '../etiquettes.js';
import { AMBIANCE } from '../matieres.js';

/** Tout ce qui est écrit dans un quartier : une seule image, et deux matières, « imprime… » et « enseigne… », qui s'allume la nuit. */
export class Planche {
  constructor(matieres, nom, taille = 1024) {
    this.etiquettes = new Etiquettes(taille);
    this.noms = { encre: `imprime${nom}`, neon: `enseigne${nom}` };
    const options = { map: this.etiquettes.texture, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false };
    const encre = new MeshStandardMaterial({ ...options, roughness: 0.7 });
    // Lettres claires : lisibles le jour, allumées la nuit.
    const neon = new MeshBasicMaterial({ ...options, color: new Color(1, 1, 1) });
    neon.onBeforeCompile = (programme) => {
      programme.uniforms.uNuit = AMBIANCE.uNuit;
      programme.fragmentShader = programme.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNuit;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.78 + 0.75 * uNuit;');
    };
    for (const m of [encre, neon]) m.userData.sansOmbre = true;
    Object.assign(matieres, { [this.noms.encre]: encre, [this.noms.neon]: neon });
  }

  /** Colle une inscription. taille : { l } ou { h }. neon : allumée la nuit. */
  coller(c, cle, taille, x, y, z, { neon = false, ...o } = {}) {
    c.forme(neon ? this.noms.neon : this.noms.encre, this.etiquettes.plan(cle, taille), x, y, z, { uvMonde: false, ...o });
  }
}

/** Panneau en tôle : un titre, une phrase, un liseré. */
export const panneau = (fond, titre, phrase, encre = '#ffffff') => (x, l, h, police) => {
  x.fillStyle = fond;
  x.fillRect(0, 0, l, h);
  x.strokeStyle = encre;
  x.lineWidth = 5;
  x.strokeRect(9, 9, l - 18, h - 18);
  x.fillStyle = encre;
  x.textAlign = 'center';
  x.font = `700 ${h * 0.27}px ${police}`;
  x.fillText(titre, l / 2, h * (phrase ? 0.46 : 0.6), l - 40);
  x.font = `500 ${h * 0.155}px ${police}`;
  if (phrase) x.fillText(phrase, l / 2, h * 0.74, l - 40);
};
