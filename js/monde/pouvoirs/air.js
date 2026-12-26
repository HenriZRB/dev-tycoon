import { DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from '../../lib/three.js';

/** L'air qui défile quand on va vite : de fins traits blancs, immobiles dans le ciel, qu'on dépasse. */

const N = 22;
const [m, q, k, p, vers, cote] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const DEVANT = new Vector3(0, 0, 1);

export class Air {
  constructor(scene) {
    const matiere = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.maille = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), matiere, N);
    this.maille.instanceMatrix.setUsage(DynamicDrawUsage);
    Object.assign(this.maille, { frustumCulled: false, visible: false, renderOrder: 4 });
    scene.add(this.maille);
    this.traits = Array.from({ length: N }, () => ({ p: new Vector3(0, -99, 0), large: 0 }));
  }

  /** Un trait repart devant nous, sur le côté : jamais au milieu du regard. */
  #semer(t, oeil, loin) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.7 + Math.random() * 3.6;
    cote.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(q);
    t.p.copy(oeil).addScaledVector(vers, loin).add(cote);
    t.large = 0.01 + Math.random() * 0.016;
  }

  /** vitesse : celle du joueur, en mètres par seconde. part : de 0 à 1, combien ça se voit. */
  avancer(oeil, vitesse, part) {
    const { maille } = this;
    maille.visible = part > 0.03;
    if (!maille.visible) return;
    const v = vitesse.length();
    vers.copy(vitesse).divideScalar(Math.max(0.1, v));
    q.setFromUnitVectors(DEVANT, vers);
    this.traits.forEach((t, i) => {
      const devant = p.copy(t.p).sub(oeil).dot(vers);
      if (devant < -2 || devant > 19 || p.lengthSq() > 420) this.#semer(t, oeil, 4 + Math.random() * 14);
      // Les traits regardent l'œil : on les voit de la même épaisseur sous tous les angles.
      p.copy(t.p).sub(oeil).addScaledVector(vers, -p.dot(vers)).normalize();
      cote.crossVectors(vers, p);
      m.makeBasis(cote, p, vers);
      maille.setMatrixAt(i, m.scale(k.set(t.large, 1, 0.5 + v * 0.075)).setPosition(t.p));
    });
    maille.instanceMatrix.needsUpdate = true;
    maille.material.opacity = 0.7 * part;
  }
}
