import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from '../../lib/three.js';
import { PLACE } from './carte.js';
import { HORLOGE } from './mairie.js';

/** Les aiguilles de la mairie, à l'heure du jeu. La façade regarde l'est. */
export class Horloge {
  constructor(scene) {
    const noir = new MeshBasicMaterial({ color: '#20252b' });
    const aiguille = (long, large, avance) => {
      const mesh = new Mesh(new BoxGeometry(large, long, 0.02).translate(0, long * 0.36, 0), noir);
      mesh.position.z = avance;
      return mesh;
    };
    this.groupe = new Group();
    this.heures = aiguille(HORLOGE.rayon * 0.62, 0.075, 0.035);
    this.minutes = aiguille(HORLOGE.rayon * 0.92, 0.045, 0.055);
    this.groupe.add(this.heures, this.minutes);
    this.groupe.position.set(PLACE.x0 + HORLOGE.z, HORLOGE.y, 0);
    this.groupe.rotation.y = Math.PI / 2;
    scene.add(this.groupe);
  }

  avancer(heure, visible) {
    this.groupe.visible = visible;
    if (!visible) return;
    this.heures.rotation.z = -((heure % 12) / 12) * Math.PI * 2;
    this.minutes.rotation.z = -(heure % 1) * Math.PI * 2;
  }
}
