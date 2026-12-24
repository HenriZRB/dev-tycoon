/**
 * Où un petit animal peut marcher dans une pièce : une grille, un chemin qui contourne les meubles, sans affichage.
 * Mètres ; x vers l'est, z vers le sud.
 */

const PAS = 0.1;
const VOISINS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

export class Terrain {
  /** piece : { x0, x1, z0, z1, y } ; rayon et haut : la place que prend l'animal. */
  constructor(piece, { rayon = 0.1, haut = 0.3 } = {}) {
    Object.assign(this, { piece, rayon, haut });
    this.nx = Math.max(1, Math.round((piece.x1 - piece.x0) / PAS));
    this.nz = Math.max(1, Math.round((piece.z1 - piece.z0) / PAS));
    this.pris = new Uint8Array(this.nx * this.nz);
  }

  #x = (i) => this.piece.x0 + (i + 0.5) * PAS;
  #z = (j) => this.piece.z0 + (j + 0.5) * PAS;
  #case = (x, z) => [Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.piece.x0) / PAS))), Math.min(this.nz - 1, Math.max(0, Math.floor((z - this.piece.z0) / PAS)))];

  /** Remplit la grille avec les obstacles : { x0, x1, y0, y1, z0, z1 }. Ce qui est plat ou au-dessus de lui ne gêne pas. */
  poser(boites) {
    const { piece: { x0, z0, y, x1, z1 }, rayon, haut, nx, nz, pris } = this;
    pris.fill(0);
    // On garde ses distances avec les murs.
    const bord = Math.ceil(rayon / PAS - 0.5);
    for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) if (i < bord || j < bord || i >= nx - bord || j >= nz - bord) pris[j * nx + i] = 1;
    for (const b of boites) {
      if (b.y1 <= y + 0.05 || b.y0 >= y + haut || b.x1 <= x0 || b.x0 >= x1 || b.z1 <= z0 || b.z0 >= z1) continue;
      const i0 = Math.max(0, Math.ceil((b.x0 - rayon - x0) / PAS - 0.5));
      const i1 = Math.min(nx - 1, Math.floor((b.x1 + rayon - x0) / PAS - 0.5));
      const j0 = Math.max(0, Math.ceil((b.z0 - rayon - z0) / PAS - 0.5));
      const j1 = Math.min(nz - 1, Math.floor((b.z1 + rayon - z0) / PAS - 0.5));
      for (let j = j0; j <= j1; j += 1) pris.fill(1, j * nx + i0, j * nx + i1 + 1);
    }
    return this;
  }

  libre(x, z) {
    const { x0, x1, z0, z1 } = this.piece;
    if (x <= x0 || x >= x1 || z <= z0 || z >= z1) return false;
    const [i, j] = this.#case(x, z);
    return !this.pris[j * this.nx + i];
  }

  /** Le milieu de la case libre la plus proche, à moins de « portee » mètres, ou null. */
  proche(x, z, portee = 1.2) {
    const [ci, cj] = this.#case(x, z);
    const n = Math.ceil(portee / PAS);
    let mieux = null;
    let d = portee;
    for (let j = Math.max(0, cj - n); j <= Math.min(this.nz - 1, cj + n); j += 1) {
      for (let i = Math.max(0, ci - n); i <= Math.min(this.nx - 1, ci + n); i += 1) {
        if (this.pris[j * this.nx + i]) continue;
        const e = Math.hypot(this.#x(i) - x, this.#z(j) - z);
        if (e < d) {
          d = e;
          mieux = { x: this.#x(i), z: this.#z(j) };
        }
      }
    }
    return mieux;
  }

  /** Une case libre au hasard, à au moins « loin » mètres d'un point quand c'est possible. */
  auHasard(alea, depuis = null, loin = 0) {
    let choix = null;
    for (let essai = 0; essai < 40; essai += 1) {
      const [i, j] = [Math.floor(alea() * this.nx), Math.floor(alea() * this.nz)];
      if (this.pris[j * this.nx + i]) continue;
      choix = { x: this.#x(i), z: this.#z(j) };
      if (!depuis || Math.hypot(choix.x - depuis.x, choix.z - depuis.z) >= loin) break;
    }
    return choix;
  }

  /** Va-t-on tout droit de a à b sans toucher un meuble ? */
  droit(a, b) {
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(long / (PAS * 0.45));
    for (let k = 0; k <= n; k += 1) if (!this.libre(a.x + ((b.x - a.x) * k) / Math.max(1, n), a.z + ((b.z - a.z) * k) / Math.max(1, n))) return false;
    return true;
  }

  /** Le chemin de a à b, le plus court, en points à suivre (a compris). null s'il n'y en a pas. */
  chemin(a, b) {
    const { nx, nz, pris } = this;
    const depart = this.libre(a.x, a.z) ? a : this.proche(a.x, a.z);
    const but = this.libre(b.x, b.z) ? b : this.proche(b.x, b.z, 0.6);
    if (!depart || !but) return null;
    const [ai, aj] = this.#case(depart.x, depart.z);
    const [bi, bj] = this.#case(but.x, but.z);
    const fin = bj * nx + bi;
    const cout = new Float32Array(nx * nz).fill(Infinity);
    const venu = new Int32Array(nx * nz).fill(-1);
    const tas = [[0, aj * nx + ai]];
    cout[aj * nx + ai] = 0;
    const loin = (i, j) => {
      const [dx, dz] = [Math.abs(i - bi), Math.abs(j - bj)];
      return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
    };
    while (tas.length) {
      const [estime, c] = retirer(tas);
      if (c === fin) break;
      const [i, j] = [c % nx, Math.floor(c / nx)];
      if (estime > cout[c] + loin(i, j) + 1e-3) continue;
      for (const [di, dj, l] of VOISINS) {
        const [u, v] = [i + di, j + dj];
        if (u < 0 || v < 0 || u >= nx || v >= nz) continue;
        const k = v * nx + u;
        // En diagonale, on ne coupe pas le coin d'un meuble.
        if (pris[k] || (di && dj && (pris[j * nx + u] || pris[v * nx + i]))) continue;
        const total = cout[c] + l;
        if (total >= cout[k] - 1e-6) continue;
        cout[k] = total;
        venu[k] = c;
        ajouter(tas, [total + loin(u, v), k]);
      }
    }
    if (cout[fin] === Infinity) return null;
    const cases = [but];
    for (let c = venu[fin]; c >= 0; c = venu[c]) cases.push({ x: this.#x(c % nx), z: this.#z(Math.floor(c / nx)) });
    cases.push(depart);
    cases.reverse();
    // Tendre le fil : on saute les points d'où l'on voit déjà plus loin.
    const fil = [cases[0]];
    for (let k = 0; k < cases.length - 1;) {
      let n = cases.length - 1;
      while (n > k + 1 && !this.droit(cases[k], cases[n])) n -= 1;
      fil.push(cases[n]);
      k = n;
    }
    if (depart !== a) fil.unshift({ x: a.x, z: a.z });
    return fil;
  }
}

/* Un tas : le plus petit devant. */

function ajouter(tas, e) {
  tas.push(e);
  let i = tas.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (tas[p][0] <= tas[i][0]) break;
    [tas[p], tas[i]] = [tas[i], tas[p]];
    i = p;
  }
}

function retirer(tas) {
  const [haut] = tas;
  const bas = tas.pop();
  if (!tas.length) return haut;
  tas[0] = bas;
  for (let i = 0; ;) {
    let m = i;
    for (const f of [2 * i + 1, 2 * i + 2]) if (f < tas.length && tas[f][0] < tas[m][0]) m = f;
    if (m === i) return haut;
    [tas[m], tas[i]] = [tas[i], tas[m]];
    i = m;
  }
}

/** Le même chemin, coins arrondis et points réguliers : { points: [{ x, z }], long }. */
export function adoucir(fil, { pas = 0.04, coin = 0.16 } = {}) {
  const net = fil.filter((p, i) => i === 0 || Math.hypot(p.x - fil[i - 1].x, p.z - fil[i - 1].z) > 1e-4);
  const ronds = [net[0]];
  for (let i = 1; i < net.length - 1; i += 1) {
    const [a, b, c] = [net[i - 1], net[i], net[i + 1]];
    const [l1, l2] = [Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)];
    const [k1, k2] = [Math.min(coin, l1 / 2) / l1, Math.min(coin, l2 / 2) / l2];
    const [d, e] = [{ x: b.x + (a.x - b.x) * k1, z: b.z + (a.z - b.z) * k1 }, { x: b.x + (c.x - b.x) * k2, z: b.z + (c.z - b.z) * k2 }];
    for (let k = 0; k <= 4; k += 1) {
      const t = k / 4;
      const [m0, m1, m2] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      ronds.push({ x: d.x * m0 + b.x * m1 + e.x * m2, z: d.z * m0 + b.z * m1 + e.z * m2 });
    }
  }
  if (net.length > 1) ronds.push(net.at(-1));
  const points = [{ ...ronds[0] }];
  let reste = pas;
  let long = 0;
  for (let i = 1; i < ronds.length; i += 1) {
    const [a, b] = [ronds[i - 1], ronds[i]];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    long += l;
    let s = reste;
    while (s < l) {
      points.push({ x: a.x + ((b.x - a.x) * s) / l, z: a.z + ((b.z - a.z) * s) / l });
      s += pas;
    }
    reste = s - l;
  }
  if (ronds.length > 1) points.push({ ...ronds.at(-1) });
  return { points, long, pas };
}
