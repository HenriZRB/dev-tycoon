import { Matrix4, Mesh, PlaneGeometry, Quaternion, Sphere, Vector3 } from '../../lib/three.js';
import { corpsRobot, OS, PARENTS, PIVOTS, rang } from './corps.js';
import { matiereRobot, MINES, PEINTURES } from './matiere.js';
import { Pantin } from './pantin.js';
import { foulee, marcher, POSES } from './poses.js';
import { casque, cle, plumeau } from './outils.js';
import { envoyer, N, nouveauxOs, ossature, TAILLE } from './squelette.js';

/** Un robot à l'écran : debout, en pantin, ou en train de se relever. Ses os sont calculés dans le monde. */

/** Au-delà, la version simple suffit. */
const LOIN = 5.5;
/** Pour se relever : s'asseoir ou se mettre à quatre pattes, s'accroupir, se redresser. En secondes. */
const [ASSEOIR, ACCROUPIR, REDRESSER] = [0.55, 0.5, 0.45];
/** Pour sortir de sa caisse. */
const NAITRE = 2.6;
/** Vitesse à laquelle le corps rejoint une pose. */
const SOUPLESSE = 9;

const lisse = (t) => t * t * (3 - 2 * t);
const entre = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const un = new Vector3(1, 1, 1);
const racine = new Matrix4();
const q0 = new Quaternion();
const HAUT = new Vector3(0, 1, 0);
const [pa, pb, pc] = [new Vector3(), new Vector3(), new Vector3()];
const [qa, qb] = [new Quaternion(), new Quaternion()];
const [ma, mb] = [new Matrix4(), new Matrix4()];
/** Comment chaque outil tient dans la main droite : la prise, puis l'angle. */
const PRISES = {
  cle: { faire: cle, place: new Matrix4().makeRotationX(2.35).setPosition(0.008, -0.086, 0.012) },
  plumeau: { faire: plumeau, place: new Matrix4().makeRotationX(2.05).setPosition(0.008, -0.086, 0.012) },
};

export class VueRobot {
  constructor(scene, id, ombre) {
    this.id = id;
    this.matiere = matiereRobot(PEINTURES[id]);
    this.pres = new Mesh(corpsRobot(true), this.matiere);
    this.loin = new Mesh(corpsRobot(false), this.matiere);
    // Les os sont déjà placés dans le monde : seule la boule qui l'entoure se déplace.
    this.boule = new Sphere(new Vector3(), 1.25);
    for (const m of [this.pres, this.loin]) {
      m.boundingSphere = this.boule;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
    }
    this.ombre = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ombre);
    scene.add(this.pres, this.loin, this.ombre);
    this.scene = scene;
    /** Ce qu'il porte pour la maintenance, fabriqué la première fois qu'il s'en sert. */
    this.outils = {};
    this.outil = { nom: null, k: 0 };
    this.casque = null;
    this.pose = new Float32Array(POSES.debout);
    this.cible = new Float32Array(TAILLE);
    this.mondes = nouveauxOs();
    this.depart = nouveauxOs();
    this.pantin = new Pantin();
    /** 'debout', 'pantin', 'releve' ou 'nait'. */
    this.etat = 'debout';
    this.t = 0;
    this.phase = 0;
    this.temps = Math.random() * 20;
    // Une tête qui revient en place après une claque : angle et vitesse, en tours autour du cou.
    this.tournis = 0;
    this.recul = { x: 0, vx: 0, z: 0, vz: 0 };
    this.antenne = { x: 0, vx: 0, z: 0, vz: 0, p: new Vector3(), v: new Vector3(), neuf: true };
    this.clef = { angle: 0, elan: 0 };
    this.mine = 'neutre';
    this.humeur = { nom: null, reste: 0 };
    this.clin = 2;
    this.regard = { x: 0, y: 0 };
    this.tete = new Vector3();
    /** Pour les paroles : où il est, et s'il se voit. */
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.taille = 0.27;
    this.visible = false;
  }

  set visible(oui) {
    this.vu = oui;
    if (oui) return;
    for (const m of [this.pres, this.loin, this.ombre, ...Object.values(this.outils), ...(this.casque ? [this.casque.vue] : [])]) m.visible = false;
    if (this.etat === 'pantin' || this.etat === 'releve') this.etat = 'debout';
    this.antenne.neuf = true;
  }

  get visible() {
    return this.vu;
  }

  /** Une expression qui passe avant les autres, un moment. */
  montrer(nom, reste) {
    Object.assign(this.humeur, { nom, reste });
  }

  /** Il s'écroule. vitesse : celle de sa marche ; tours : ce que fait sa tête sur elle-même, après une claque. */
  tomber(vitesse, tours = 0) {
    if (this.etat !== 'pantin') this.pantin.commencer(this.mondes, vitesse);
    Object.assign(this, { etat: 'pantin', t: 0, tournis: tours * Math.PI * 2 });
    this.clef.elan = 26;
  }

  /** Prend un outil dans la main droite : 'cle', 'plumeau', ou null. */
  prendreOutil(nom) {
    if (nom === this.outil.nom) return;
    Object.assign(this.outil, { nom, k: 0 });
    if (nom && !this.outils[nom]) {
      const vue = PRISES[nom].faire();
      vue.matrixAutoUpdate = false;
      this.scene.add(vue);
      this.outils[nom] = vue;
    }
    for (const [n, vue] of Object.entries(this.outils)) vue.visible = n === nom;
  }

  /** Met ou enlève le casque de chantier. */
  coiffer(oui) {
    if (oui === Boolean(this.casque?.porte)) return;
    if (!this.casque) {
      const vue = casque();
      vue.matrixAutoUpdate = false;
      this.scene.add(vue);
      this.casque = { vue, vol: null, k: 0, p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3() };
    }
    Object.assign(this.casque, { porte: oui, vol: null, k: 0 });
    this.casque.vue.visible = oui && this.visible;
  }

  /** L'outil dans la main, le casque sur la tête, ou qui roule par terre. */
  #accessoires(dt, sol, boites) {
    const { outil, casque: c, mondes } = this;
    if (outil.nom) {
      outil.k = Math.min(1, outil.k + dt * 7);
      const vue = this.outils[outil.nom];
      vue.visible = this.etat === 'debout';
      vue.matrix.copy(mondes[rang.mainD]).multiply(ma.copy(PRISES[outil.nom].place)).scale(pc.setScalar(Math.max(0.01, lisse(outil.k))));
      vue.matrixWorldNeedsUpdate = true;
    }
    if (!c?.porte) return;
    c.vue.visible = true;
    if (c.vol) this.#rouler(dt, sol, boites ?? []);
    else {
      c.k = Math.min(1, c.k + dt * 5);
      // Il se pose sur la tête en retombant un peu.
      c.vue.matrix.copy(mondes[rang.tete]).multiply(ma.makeTranslation(0, 0.16 * (1 - lisse(c.k)), 0)).scale(pc.setScalar(Math.max(0.01, Math.min(1, c.k * 2.4))));
    }
    c.vue.matrixWorldNeedsUpdate = true;
  }

  /** Le casque a sauté : il tombe, rebondit et tourne. */
  #rouler(dt, sol, boites) {
    const { p, v, q, w, vue } = this.casque;
    v.y -= 9.8 * dt;
    const avant = pa.copy(p);
    p.addScaledVector(v, dt);
    for (const b of boites) {
      if (p.x < b.x0 - 0.12 || p.x > b.x1 + 0.12 || p.z < b.z0 - 0.12 || p.z > b.z1 + 0.12 || p.y < b.y0 - 0.02 || p.y > b.y1) continue;
      if (b.y1 <= sol + 0.02) continue;
      p.x = avant.x;
      p.z = avant.z;
      v.x *= -0.4;
      v.z *= -0.4;
      break;
    }
    const bas = sol + 0.055;
    if (p.y < bas) {
      p.y = bas;
      const choc = -v.y;
      v.y = choc > 0.5 ? choc * 0.38 : 0;
      v.x *= 0.62;
      v.z *= 0.62;
      w.multiplyScalar(0.55);
    }
    const l = w.length();
    if (l > 0.01) q.premultiply(qa.setFromAxisAngle(pb.copy(w).divideScalar(l), l * dt));
    vue.matrix.compose(p, q, un).multiply(ma.makeTranslation(0, -0.33, 0));
  }

  /** Le casque s'envole. dir : vers où ; force : mètres par seconde. */
  decoiffer(dir, force) {
    const c = this.casque;
    if (!c?.porte || c.vol) return;
    this.mondes[rang.tete].decompose(c.p, c.q, pc);
    c.p.add(pa.set(0, 0.33, 0).applyQuaternion(c.q));
    c.v.set(dir.x * force * 0.55 + (Math.random() - 0.5) * 0.7, 2.6 + Math.random() * 0.9, dir.z * force * 0.55 + (Math.random() - 0.5) * 0.7);
    c.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 16);
    c.vol = true;
  }

  /** Il sort de sa caisse. */
  naitre() {
    Object.assign(this, { etat: 'nait', t: 0 });
    this.pose.set(POSES.plie);
  }

  /** Il commence à se relever, depuis là où il est. */
  relever() {
    this.depart.forEach((m, i) => m.copy(this.mondes[i]));
    Object.assign(this, { etat: 'releve', t: 0, dos: this.pantin.surLeDos });
  }

  /**
   * monde : { x, y, z, cap, allure } ; pose : son nom ; charge : ses bras sont pris ; yeux : ce qu'il regarde, ou null ; fige : éteint, plus rien ne bouge.
   * Renvoie 'debout' à l'image où il finit de se relever ou de naître.
   */
  avancer(dt, { x, y, z, cap, allure }, { pose = 'debout', charge = false, yeux = null, mine = 'neutre', boites = null, parle = false, fige = false, animer = null } = {}, camera) {
    this.temps += dt;
    this.t += dt;
    this.tournis = Math.abs(this.tournis) < 0.02 ? 0 : this.tournis * Math.exp(-dt * 3.2);
    const { temps } = this;
    let fini = null;
    if (this.etat === 'pantin') {
      this.pantin.avancer(dt, boites);
      this.pantin.lire(this.mondes);
      if (this.tournis) this.mondes[rang.tete].multiply(ma.makeRotationY(this.tournis));
    } else {
      this.#tenir(dt, pose, allure, charge, yeux, { x, y, z, cap }, animer, fige);
      racine.compose(pa.set(x, y, z), q0.setFromAxisAngle(HAUT, cap), un);
      if (this.etat === 'releve') fini = this.#relever();
      else {
        ossature(this.cible, this.mondes);
        for (const m of this.mondes) m.premultiply(racine);
        if (this.etat === 'nait' && this.t >= NAITRE) {
          this.etat = 'debout';
          fini = 'debout';
        }
      }
    }
    this.#antenne(dt);
    this.#clef(dt, allure, fige);
    this.#visage(dt, mine, parle);
    this.#accessoires(dt, y, boites);
    const { robot: u } = this.matiere.userData;
    envoyer(this.mondes, u.uOs.value);
    u.uVie.value.x = temps % 60;

    const hanches = pb.setFromMatrixPosition(this.mondes[0]);
    this.tete.setFromMatrixPosition(this.mondes[rang.tete]);
    this.boule.center.copy(hanches).lerp(this.tete, 0.4);
    const proche = camera.position.distanceTo(hanches) < LOIN;
    this.pres.visible = proche;
    this.loin.visible = !proche;
    Object.assign(this, { x: this.tete.x, z: this.tete.z, y: this.tete.y });
    // L'ombre s'étale quand il est couché.
    const couche = this.etat === 'pantin' ? 1 - entre(this.tete.y - hanches.y, 0, 0.45) : this.etat === 'releve' ? 1 - this.t / 1.5 : 0;
    this.ombre.visible = true;
    this.ombre.position.set(hanches.x * 0.7 + this.tete.x * 0.3, y + 0.008, hanches.z * 0.7 + this.tete.z * 0.3);
    this.ombre.scale.setScalar(0.62 + 0.55 * Math.max(0, couche));
    return fini;
  }

  /** La pose du moment, et ce qui vit par-dessus. */
  #tenir(dt, nom, allure, charge, yeux, moi, animer, fige) {
    const { pose, cible, temps, recul } = this;
    if (this.etat === 'nait') nom = this.t < 0.9 ? 'plie' : this.t < 1.6 ? 'accroupi' : 'debout';
    const vers = POSES[nom] ?? POSES.debout;
    const k = Math.min(1, dt * (this.etat === 'nait' ? 5 : SOUPLESSE));
    for (let i = 0; i < TAILLE; i += 1) pose[i] += (vers[i] - pose[i]) * k;
    cible.set(pose);
    if (allure > 0.05) {
      this.phase = (this.phase + (allure * dt) / foulee(allure)) % 1;
      marcher(cible, this.phase, allure, charge);
    } else if (!fige) {
      // À l'arrêt, un moteur ronronne : il oscille à peine.
      cible[N.y] += Math.sin(temps * 2.1) * 0.0022;
      cible[N.busteZ] += Math.sin(temps * 0.9) * 0.012;
      cible[N.teteZ] += Math.sin(temps * 0.7 + 1) * 0.03;
    }
    animer?.(cible, temps);
    // Il encaisse : le buste part puis revient, comme sur un ressort.
    for (const [a, v] of [['x', 'vx'], ['z', 'vz']]) {
      recul[v] += (-recul[a] * 90 - recul[v] * 9) * dt;
      recul[a] += recul[v] * dt;
    }
    cible[N.bassinX] += recul.x * 0.4;
    cible[N.busteX] += recul.x;
    cible[N.busteZ] += recul.z;
    cible[N.teteX] += recul.x * 0.8;
    cible[N.brasGX] -= recul.x * 1.6;
    cible[N.brasDX] -= recul.x * 1.6;
    // La tête : elle regarde ce qui l'intéresse, et tourne sur elle-même après une claque.
    let [lacet, tangage] = [0, 0];
    if (yeux) {
      const [dx, dy, dz] = [yeux.x - moi.x, yeux.y - moi.y - 1.3, yeux.z - moi.z];
      lacet = Math.max(-1.15, Math.min(1.15, tour(Math.atan2(dx, dz) - moi.cap)));
      tangage = Math.max(-0.5, Math.min(0.6, Math.atan2(dy, Math.hypot(dx, dz))));
    }
    const { regard } = this;
    regard.x += (lacet - regard.x) * Math.min(1, dt * 6);
    regard.y += (tangage - regard.y) * Math.min(1, dt * 6);
    cible[N.teteY] += regard.x * 0.82 + this.tournis;
    cible[N.busteY] += regard.x * 0.18;
    cible[N.teteX] -= regard.y * 0.9;
  }

  /** De la chute à debout : chaque os glisse de sa place vers une pose, puis le corps se déplie. */
  #relever() {
    const { t, cible, mondes, depart } = this;
    const total = ASSEOIR + ACCROUPIR + REDRESSER;
    const debut = POSES[this.dos ? 'assis' : 'ramasser'];
    const p = this.pose;
    if (t < ASSEOIR) p.set(debut);
    else if (t < ASSEOIR + ACCROUPIR) {
      const k = lisse((t - ASSEOIR) / ACCROUPIR);
      for (let i = 0; i < TAILLE; i += 1) p[i] = debut[i] + (POSES.accroupi[i] - debut[i]) * k;
    } else {
      const k = lisse(Math.min(1, (t - ASSEOIR - ACCROUPIR) / REDRESSER));
      for (let i = 0; i < TAILLE; i += 1) p[i] = POSES.accroupi[i] + (POSES.debout[i] - POSES.accroupi[i]) * k;
    }
    cible.set(p);
    // Un peu sonné : la tête tangue.
    cible[N.teteZ] += Math.sin(t * 7) * 0.16 * (1 - t / total);
    cible[N.busteZ] += Math.sin(t * 5 + 1) * 0.08 * (1 - t / total);
    ossature(cible, mondes);
    for (const m of mondes) m.premultiply(racine);
    if (t < ASSEOIR) {
      // Les os gardent leur longueur : on tourne chacun autour de son parent, et seul le bassin se déplace.
      const k = lisse(t / ASSEOIR);
      const vises = mondes.map((m) => m.clone());
      for (let i = 0; i < OS.length; i += 1) {
        depart[i].decompose(pa, qa, pc);
        vises[i].decompose(pb, qb, pc);
        qa.slerp(qb, k);
        if (PARENTS[i] < 0) pa.lerp(pb, k);
        else pa.set(PIVOTS[i][0] - PIVOTS[PARENTS[i]][0], PIVOTS[i][1] - PIVOTS[PARENTS[i]][1], PIVOTS[i][2] - PIVOTS[PARENTS[i]][2]).applyMatrix4(mondes[PARENTS[i]]);
        mondes[i].compose(pa, qa, un);
      }
    }
    if (t < total) return null;
    // Le casque revient sur sa tête.
    if (this.casque?.vol) Object.assign(this.casque, { vol: null, k: 0 });
    this.etat = 'debout';
    return 'debout';
  }

  /** L'antenne : une boule au bout d'un ressort, que la tête secoue. */
  #antenne(dt) {
    const { antenne: a, mondes } = this;
    const tete = mondes[rang.tete];
    const p = pa.set(PIVOTS[rang.antenne][0] - PIVOTS[rang.tete][0], PIVOTS[rang.antenne][1] - PIVOTS[rang.tete][1], PIVOTS[rang.antenne][2] - PIVOTS[rang.tete][2]).applyMatrix4(tete);
    if (a.neuf || dt <= 0) {
      a.neuf = false;
      a.p.copy(p);
      a.v.set(0, 0, 0);
    } else {
      const v = pb.copy(p).sub(a.p).divideScalar(dt);
      // L'accélération, dans le repère de la tête
      const acc = pc.copy(v).sub(a.v).divideScalar(dt).clampLength(0, 60).applyQuaternion(qa.setFromRotationMatrix(tete).invert());
      a.vx += (-a.x * 210 - a.vx * 5 - acc.z * 5.5) * Math.min(dt, 0.033);
      a.vz += (-a.z * 210 - a.vz * 5 + acc.x * 5.5) * Math.min(dt, 0.033);
      a.x = Math.max(-1, Math.min(1, a.x + a.vx * Math.min(dt, 0.033)));
      a.z = Math.max(-1, Math.min(1, a.z + a.vz * Math.min(dt, 0.033)));
      a.v.copy(v);
      a.p.copy(p);
    }
    mondes[rang.antenne].copy(tete).setPosition(p).multiply(ma.makeRotationX(a.x)).multiply(mb.makeRotationZ(a.z));
  }

  /** La clef tourne : doucement au repos, plus vite quand il marche, comme une folle après un coup. */
  #clef(dt, allure, fige) {
    const { clef } = this;
    clef.elan *= Math.exp(-dt * 1.1);
    clef.angle = (clef.angle + dt * (this.etat === 'pantin' || fige ? 0 : 0.7 + allure * 1.6) + dt * clef.elan) % (Math.PI * 2);
    const p = pa.set(PIVOTS[rang.clef][0] - PIVOTS[1][0], PIVOTS[rang.clef][1] - PIVOTS[1][1], PIVOTS[rang.clef][2] - PIVOTS[1][2]).applyMatrix4(this.mondes[rang.buste]);
    this.mondes[rang.clef].copy(this.mondes[rang.buste]).setPosition(p).multiply(ma.makeRotationZ(clef.angle));
  }

  #visage(dt, mine, parle) {
    const { humeur, matiere: { userData: { robot: u } } } = this;
    humeur.reste -= dt;
    let nom = humeur.reste > 0 ? humeur.nom : mine;
    if (this.etat === 'pantin') nom = this.t < 0.5 ? 'surpris' : 'sonne';
    else if (this.etat === 'releve') nom = this.t < 1 ? 'tourne' : 'fache';
    else if (this.etat === 'nait') nom = this.t < 0.7 ? 'eteint' : this.t < 1.1 ? 'dort' : this.t < 1.9 ? 'surpris' : 'content';
    this.mine = nom;
    this.clin -= dt;
    if (this.clin < -0.13) this.clin = 1.6 + Math.random() * 3.6;
    const { x, y } = this.regard;
    u.uMine.value.set(MINES[nom], this.clin < 0 ? 0.05 : 1, Math.max(-1, Math.min(1, x * 0.7)), Math.max(-1, Math.min(1, y)));
    u.uVie.value.y = parle ? 1 : 0;
    u.uVie.value.z = nom === 'eteint' ? 0 : nom === 'sonne' ? 1.2 * (Math.sin(this.temps * 22) > 0 ? 1 : 0.15) : 0.8 + 0.3 * Math.sin(this.temps * 2.4);
  }
}
