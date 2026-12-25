import { BufferGeometry, Float32BufferAttribute, Group } from '../../lib/three.js';
import { atelier, finir } from '../pieces/atelier.js';
import { APPART } from '../plan.js';

/** Les étoiles gagnées en revendant l'entreprise : en laiton, pendues aux poutres de l'appartement, elles tournent doucement sur leur fil. */

const POUTRE = APPART.y + APPART.h - 0.17;
const [R, CREUX, EPAIS] = [0.15, 0.066, 0.044];
/** [x de la poutre, z, longueur du fil] : les premières se voient depuis l'entrée, au-dessus du bureau. */
const CROCHETS = [[0, -8.5, 0.42], [-2.3, -8.75, 0.34], [0, -9.35, 0.27], [-2.3, -9.75, 0.46], [2.3, -8.6, 0.36], [0, -10.3, 0.4], [2.3, -9.6, 0.28], [-2.3, -10.8, 0.3], [2.3, -10.5, 0.44], [0, -11.3, 0.32]];

/** Une étoile à cinq branches, dix facettes devant et dix derrière. */
function facettes() {
  const bord = Array.from({ length: 10 }, (_, i) => {
    const [a, r] = [(i / 10) * Math.PI * 2, i % 2 ? CREUX : R];
    return [Math.sin(a) * r, Math.cos(a) * r, 0];
  });
  const [points, normales] = [[], []];
  for (const s of [1, -1]) {
    for (let i = 0; i < 10; i += 1) {
      const [a, b] = s > 0 ? [bord[(i + 1) % 10], bord[i]] : [bord[i], bord[(i + 1) % 10]];
      const c = [0, 0, EPAIS * s];
      const [u, v] = [[a[0] - c[0], a[1] - c[1], a[2] - c[2]], [b[0] - c[0], b[1] - c[1], b[2] - c[2]]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n);
      for (const p of [c, a, b]) {
        points.push(...p);
        normales.push(...n.map((k) => k / l));
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Array((points.length / 3) * 2).fill(0), 2));
  g.setIndex(Array.from({ length: points.length / 3 }, (_, i) => i));
  return g;
}

function modele(fil) {
  const c = atelier();
  c.forme('metal', facettes(), 0, -fil - R, 0, { teinte: '#f2bd3f', uvMonde: false });
  c.cylindre('metal', 0, -fil - 0.012, 0, 0.004, 0.02, { teinte: '#c08c22', solide: false, segments: 8 });
  c.cylindre('mat', 0, -fil, 0, 0.0013, fil, { teinte: '#d8cfbe', solide: false, segments: 4 });
  return finir(c);
}

export class Etoiles3D {
  constructor({ parent, partie }) {
    this.partie = partie;
    this.groupe = new Group();
    parent.add(this.groupe);
    this.temps = 0;
    /** La dernière gagnée descend de sa poutre sous les yeux du joueur. */
    this.arrive = 1;
    this.liste = CROCHETS.map(([x, z, fil], i) => {
      const etoile = modele(fil);
      etoile.position.set(x, POUTRE, z);
      etoile.rotation.y = i * 1.9;
      this.groupe.add(etoile);
      return etoile;
    });
    partie.sur('nouvelle-partie', () => this.accorder());
    partie.sur('etoile', () => {
      this.accorder();
      this.arrive = -0.35;
    });
    this.accorder();
  }

  accorder() {
    const { nombre } = this.partie.etoiles;
    this.arrive = 1;
    this.liste.forEach((e, i) => {
      e.visible = i < nombre;
      e.position.y = POUTRE;
    });
  }

  avancer(dt) {
    this.temps += dt;
    const { nombre } = this.partie.etoiles;
    if (this.arrive < 1) {
      this.arrive = Math.min(1, this.arrive + dt / 2.2);
      const t = 1 - Math.max(0, this.arrive);
      this.liste[nombre - 1].position.y = POUTRE + 0.75 * t ** 3;
    }
    for (let i = 0; i < nombre; i += 1) {
      const e = this.liste[i];
      const vif = i === nombre - 1 && this.arrive < 1 ? 5 * (1 - Math.max(0, this.arrive)) : 0;
      e.rotation.y += dt * (0.32 + 0.09 * (i % 3) + vif) * (i % 2 ? -1 : 1);
      e.rotation.x = 0.02 * Math.sin(this.temps * 0.9 + i);
    }
  }
}
