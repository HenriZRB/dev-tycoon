import { Atelier } from '../../pieces/atelier.js';
import { Carrosserie } from './carrosserie.js';
import { fondre, joindre } from './fondre.js';
import { arriere, avant, dessus, flancs, habitacle, lanterne, plaques } from './habillage.js';
import { roue } from './roues.js';

/** Les modèles de voitures du quartier. Toutes les mesures en mètres, x vers l'avant depuis le milieu de la voiture. */

/** Flanc sous le pli de caisse, puis au-dessus : [hauteur relative, retrait]. */
const FLANC = [[[0, -0.05], [0.07, -0.022], [0.2, -0.006], [0.48, 0], [0.8, -0.004], [1, 0.006]], [[0, 0.006], [0.2, -0.012], [0.65, -0.028], [1, -0.055]]];

export const MODELES = {
  citadine: {
    long: [2.02, 2.0],
    large: 0.865,
    coins: { avant: [6.5, 2.4], arriere: [9, 3] },
    sol: 0.2,
    pli: [[-2, 0.72], [-1.3, 0.748], [0, 0.735], [1.24, 0.715], [1.7, 0.66], [2.02, 0.6]],
    flanc: FLANC,
    // Avant et arrière : [hauteur, retrait]
    nez: [[0.2, -0.1], [0.26, -0.045], [0.34, -0.004], [0.44, 0], [0.54, -0.006], [0.62, -0.028], [0.7, -0.062], [0.76, -0.125], [0.8, -0.2]],
    cul: [[0.2, -0.09], [0.27, -0.03], [0.36, 0], [0.52, 0], [0.59, -0.01], [0.625, -0.034], [0.8, -0.042], [0.93, -0.062], [1.03, -0.09]],
    haut: [[-2, 0.985], [-1.5, 0.975], [-0.6, 0.945], [0.4, 0.91], [1, 0.865], [1.5, 0.812], [1.85, 0.755], [2.02, 0.728]],
    pont: { avant: 0.062, arriere: 0.02, nervure: 0.007, nervureZ: 0.66 },
    roues: { x: [1.24, -1.3], r: 0.318, arche: 0.368, large: 0.2, voie: 0.738, gonfle: 0.016, style: 'alliage' },
    serre: {
      avant: 1.0, arriere: -1.885, large: 0.79, coinsAvant: [5, 2.7], coinsArriere: [8, 3.4], courbeFlanc: 1.5,
      toit: { avant: 0.2, arriere: -1.72, large: 0.62, coinsAvant: [6, 3], coinsArriere: [10, 4], bombe: 0.045, haut: [[-1.72, 1.36], [-1.3, 1.405], [-0.6, 1.43], [-0.1, 1.42], [0.2, 1.385]] },
      hauteurs: [0.07, 0.86],
      vitres: [{ de: 'avant', a: [0.655, 'avant'] }, { de: 0.6, a: -0.32 }, { de: -0.32, a: -0.43, montant: true }, { de: -0.43, a: -1.3 }, { de: [0.6, 'arriere'], a: 'arriere' }],
    },
    jupe: 0.262,
    portes: [[[0.68, 0.905], [0.7, 0.62], [0.66, 0.42], [0.62, 0.285]], [[0.62, 0.285], [-0.36, 0.285]], [[-0.375, 0.945], [-0.37, 0.6], [-0.36, 0.285]], [[-0.36, 0.285], [-0.86, 0.285]], [[-1.2, 0.965], [-1.22, 0.8], [-1.13, 0.71], [-0.98, 0.6], [-0.9, 0.47], [-0.86, 0.285]]],
    poignees: [[-0.2, 0.79], [-1.02, 0.81]],
    trappe: [-1.66, 0.8, 0.078],
    retro: { x: 0.6, y: 0.97 },
    plaques: { avant: 0.44, arriere: 0.46 },
    face: {
      levre: 0.25,
      prise: { z: 0.56, bas: 0.262, haut: 0.36, lames: 3 },
      calandre: { z: 0.44, bas: [0.61, 0.615, 0.625], haut: [0.672, 0.674, 0.676], joncs: [] },
      logo: 0.642,
      ecope: { de: 0.655, a: 0.76, bas: [0.285, 0.28, 0.3], haut: [0.42, 0.45, 0.46] },
      phare: { de: 0.42, a: 1.52, bas: [0.628, 0.606, 0.612, 0.65], haut: [0.676, 0.69, 0.712, 0.728], filet: 'haut', projecteurs: [[0.3, 0.019], [0.46, 0.022]] },
    },
    dos: {
      bas: 0.3, logement: { z: 0.36, bas: 0.385, haut: 0.535 }, logo: 0.8, essuie: true, echappement: -0.42,
      feu: { de: -1.72, a: 0.5, bas: [0.72, 0.7, 0.695, 0.705], haut: [0.86, 0.865, 0.85, 0.83] },
      joints: [[[0.6, 0.97], [0.61, 0.8], [0.62, 0.62], [0.6, 0.585]], [[0.6, 0.585], [0.3, 0.583], [0.001, 0.583]]],
    },
    becquet: [0.17, 0.56, 0.03],
    antenne: -1.45,
    habitacle: { plancher: 0.4, bord: [0.95, 0.5, 0.92], avant: -0.12, arriere: -1.05 },
  },

  berline: {
    long: [2.3, 2.34],
    large: 0.905,
    coins: { avant: [6.5, 2.4], arriere: [8, 2.8] },
    sol: 0.185,
    pli: [[-2.34, 0.76], [-1.42, 0.775], [0, 0.755], [1.44, 0.73], [1.95, 0.67], [2.3, 0.6]],
    flanc: FLANC,
    nez: [[0.185, -0.12], [0.25, -0.05], [0.33, -0.004], [0.44, 0], [0.55, -0.008], [0.64, -0.035], [0.7, -0.07], [0.76, -0.13]],
    cul: [[0.185, -0.12], [0.26, -0.035], [0.36, 0], [0.54, 0], [0.61, -0.018], [0.66, -0.034], [0.82, -0.036], [0.95, -0.05], [1.03, -0.1]],
    haut: [[-2.34, 1.0], [-2, 1.02], [-1.3, 1.005], [-0.5, 0.965], [0.4, 0.93], [1.1, 0.885], [1.7, 0.818], [2.1, 0.752], [2.3, 0.715]],
    pont: { avant: 0.066, arriere: 0.03, nervure: 0.009, nervureZ: 0.62 },
    roues: { x: [1.44, -1.42], r: 0.334, arche: 0.383, large: 0.215, voie: 0.768, gonfle: 0.018, style: 'fine' },
    serre: {
      avant: 1.16, arriere: -1.72, large: 0.825, coinsAvant: [5, 2.7], coinsArriere: [5, 2.8], courbeFlanc: 1.5, courbeBrise: 1.12,
      toit: { avant: 0.28, arriere: -0.98, large: 0.62, coinsAvant: [6, 3], coinsArriere: [6, 3], bombe: 0.045, haut: [[-0.98, 1.385], [-0.6, 1.415], [-0.2, 1.42], [0.05, 1.408], [0.28, 1.375]] },
      hauteurs: [0.07, 0.87],
      vitres: [{ de: 'avant', a: [0.69, 'avant'] }, { de: 0.74, a: -0.28 }, { de: -0.28, a: -0.38, montant: true }, { de: -0.38, a: -1.28 }, { de: [0.63, 'arriere'], a: 'arriere' }],
    },
    jupe: 0.245,
    portes: [[[0.8, 0.915], [0.82, 0.64], [0.78, 0.42], [0.74, 0.27]], [[0.74, 0.27], [-0.32, 0.27]], [[-0.33, 0.955], [-0.33, 0.6], [-0.32, 0.27]], [[-0.32, 0.27], [-0.96, 0.27]], [[-1.3, 1.0], [-1.33, 0.83], [-1.24, 0.75], [-1.08, 0.63], [-1.0, 0.48], [-0.96, 0.27]]],
    poignees: [[-0.17, 0.815], [-1.12, 0.835]],
    trappe: [-1.86, 0.83, 0.078],
    retro: { x: 0.72, y: 0.985 },
    plaques: { avant: 0.42, arriere: 0.74 },
    face: {
      levre: 0.232,
      prise: { z: 0.62, bas: 0.245, haut: 0.335, lames: 2 },
      calandre: { z: 0.4, bas: [0.49, 0.5, 0.53], haut: [0.665, 0.664, 0.655], joncs: [0.525, 0.555, 0.585, 0.615] },
      logo: 0.6,
      ecope: { de: 0.7, a: 0.8, bas: [0.27, 0.262, 0.28], haut: [0.42, 0.45, 0.46] },
      phare: { de: 0.46, a: 1.86, bas: [0.61, 0.592, 0.602, 0.638], haut: [0.655, 0.67, 0.69, 0.7], filet: 'bas', projecteurs: [[0.26, 0.02], [0.44, 0.022]] },
    },
    dos: {
      bas: 0.29, logement: { z: 0.34, bas: 0.665, haut: 0.81 }, logo: 0.9, echappement: -0.5,
      feu: { de: -2.0, a: 0.4, bas: [0.79, 0.775, 0.775, 0.79], haut: [0.9, 0.915, 0.91, 0.885] },
      joints: [[[0.7, 0.985], [0.705, 0.8], [0.7, 0.63], [0.66, 0.605]], [[0.66, 0.605], [0.3, 0.6], [0.001, 0.6]]],
    },
    antenne: -0.85,
    habitacle: { plancher: 0.38, bord: [1.08, 0.62, 0.93], avant: 0.06, arriere: -0.66 },
  },
  suv: {
    long: [2.2, 2.18],
    large: 0.925,
    coins: { avant: [7, 2.7], arriere: [9, 3] },
    sol: 0.27,
    pli: [[-2.18, 0.86], [-1.33, 0.88], [0, 0.865], [1.34, 0.845], [1.85, 0.78], [2.2, 0.7]],
    flanc: FLANC,
    nez: [[0.27, -0.1], [0.34, -0.035], [0.42, -0.002], [0.55, 0], [0.72, -0.01], [0.82, -0.035], [0.89, -0.075], [0.95, -0.13]],
    cul: [[0.27, -0.1], [0.34, -0.03], [0.44, 0], [0.62, 0], [0.7, -0.014], [0.75, -0.038], [0.95, -0.045], [1.08, -0.062], [1.16, -0.09]],
    haut: [[-2.18, 1.11], [-1.5, 1.1], [-0.6, 1.07], [0.4, 1.04], [1.1, 1.005], [1.7, 0.95], [2.02, 0.895], [2.2, 0.865]],
    pont: { avant: 0.05, arriere: 0.02, nervure: 0.012, nervureZ: 0.68 },
    roues: { x: [1.34, -1.34], r: 0.362, arche: 0.42, large: 0.235, voie: 0.782, gonfle: 0.012, style: 'noire' },
    serre: {
      avant: 1.06, arriere: -2.06, large: 0.845, coinsAvant: [5, 2.8], coinsArriere: [8, 3.4], courbeFlanc: 1.5,
      toit: { avant: 0.28, arriere: -1.88, large: 0.665, coinsAvant: [6, 3], coinsArriere: [10, 4], bombe: 0.04, haut: [[-1.88, 1.535], [-1.4, 1.58], [-0.6, 1.605], [-0.05, 1.59], [0.28, 1.55]] },
      hauteurs: [0.07, 0.86],
      vitres: [{ de: 'avant', a: [0.7, 'avant'] }, { de: 0.68, a: -0.3 }, { de: -0.3, a: -0.4, montant: true }, { de: -0.4, a: -1.22 }, { de: -1.34, a: -1.78 }, { de: [0.62, 'arriere'], a: 'arriere' }],
    },
    jupe: 0.36,
    elargisseurs: 0.058,
    portes: [[[0.76, 1.02], [0.78, 0.76], [0.74, 0.52], [0.7, 0.37]], [[0.7, 0.37], [-0.34, 0.37]], [[-0.35, 1.06], [-0.35, 0.7], [-0.34, 0.37]], [[-0.34, 0.37], [-0.86, 0.37]], [[-1.24, 1.09], [-1.26, 0.95], [-1.16, 0.87], [-0.98, 0.74], [-0.89, 0.58], [-0.86, 0.37]]],
    poignees: [[-0.18, 0.93], [-1.06, 0.95]],
    poignee: 'chrome',
    trappe: [-1.78, 0.95, 0.08],
    retro: { x: 0.66, y: 1.1, coque: 'noir', taille: 1.08 },
    plaques: { avant: 0.52, arriere: 0.6 },
    face: {
      levre: 0.345,
      prise: { z: 0.62, bas: 0.355, haut: 0.455, lames: 3 },
      calandre: { z: 0.5, bas: [0.6, 0.61, 0.66], haut: [0.8, 0.8, 0.79], joncs: [0.64, 0.68, 0.72, 0.76] },
      logo: 0.735,
      ecope: { de: 0.7, a: 0.815, bas: [0.42, 0.41, 0.43], haut: [0.6, 0.63, 0.63] },
      phare: { de: 0.52, a: 1.78, bas: [0.765, 0.752, 0.765, 0.796], haut: [0.825, 0.838, 0.85, 0.858], filet: 'haut', projecteurs: [[0.3, 0.018], [0.46, 0.018]], coins: 0.1 },
    },
    dos: {
      bas: 0.42, logement: { z: 0.36, bas: 0.525, haut: 0.675 }, logo: 0.99, essuie: true, echappement: null,
      feu: { de: -1.92, a: 0.5, bas: [0.83, 0.815, 0.815, 0.83], haut: [0.94, 0.95, 0.94, 0.92] }, ruban: [0.868, 0.888],
      joints: [[[0.66, 1.1], [0.67, 0.9], [0.67, 0.76], [0.64, 0.725]], [[0.64, 0.725], [0.3, 0.72], [0.001, 0.72]]],
    },
    becquet: [0.16, 0.6, 0.025],
    antenne: -1.6,
    barres: { z: 0.6, de: -1.55, a: 0.02 },
    habitacle: { plancher: 0.5, bord: [1.0, 0.54, 1.05], avant: -0.08, arriere: -1.05 },
  },
  puce: {
    long: [1.72, 1.72],
    large: 0.8,
    coins: { avant: [4.6, 2.3], arriere: [5, 2.4] },
    sol: 0.2,
    pli: [[-1.72, 0.7], [-1.12, 0.715], [0, 0.71], [1.12, 0.69], [1.5, 0.62], [1.72, 0.54]],
    flanc: [[[0, -0.055], [0.07, -0.026], [0.2, -0.008], [0.5, 0], [0.8, -0.002], [1, 0.004]], [[0, 0.004], [0.2, -0.008], [0.6, -0.028], [1, -0.07]]],
    nez: [[0.2, -0.1], [0.27, -0.03], [0.36, 0], [0.46, 0], [0.54, -0.02], [0.62, -0.06], [0.68, -0.11], [0.74, -0.18]],
    cul: [[0.2, -0.1], [0.27, -0.03], [0.36, 0], [0.48, 0], [0.55, -0.018], [0.6, -0.04], [0.76, -0.06], [0.9, -0.1], [0.97, -0.14]],
    haut: [[-1.72, 0.9], [-1.3, 0.925], [-0.5, 0.92], [0.4, 0.895], [0.9, 0.85], [1.3, 0.775], [1.56, 0.7], [1.72, 0.655]],
    pont: { avant: 0.075, arriere: 0.03, nervure: 0, nervureZ: 0.6 },
    roues: { x: [1.12, -1.12], r: 0.288, arche: 0.334, large: 0.175, voie: 0.652, gonfle: 0.02, style: 'retro' },
    serre: {
      avant: 0.86, arriere: -1.6, large: 0.715, coinsAvant: [4.2, 2.6], coinsArriere: [5, 2.8], courbeFlanc: 1.6, courbeBrise: 1.18,
      toit: { avant: 0.2, arriere: -1.2, large: 0.545, coinsAvant: [4.5, 2.7], coinsArriere: [5, 2.8], bombe: 0.05, haut: [[-1.2, 1.375], [-0.8, 1.415], [-0.4, 1.425], [-0.05, 1.41], [0.2, 1.375]] },
      hauteurs: [0.08, 0.86],
      vitres: [{ de: 'avant', a: [0.6, 'avant'] }, { de: 0.52, a: -0.52 }, { de: -0.64, a: -1.16 }, { de: [0.5, 'arriere'], a: 'arriere' }],
    },
    jupe: 0.255,
    portes: [[[0.6, 0.88], [0.62, 0.62], [0.6, 0.42], [0.57, 0.28]], [[0.57, 0.28], [-0.55, 0.28]], [[-0.58, 0.92], [-0.58, 0.6], [-0.55, 0.28]]],
    poignees: [[-0.42, 0.775]],
    poignee: 'chrome',
    trappe: [-1.42, 0.76, 0.07],
    retro: { x: 0.52, y: 0.95, coque: 'chrome', taille: 0.82 },
    plaques: { avant: 0.38, arriere: 0.42 },
    face: {
      levre: 0.245,
      prise: { z: 0.4, bas: 0.255, haut: 0.315, lames: 2 },
      calandre: null,
      logo: 0.575,
      ecope: null,
      phare: { rond: [0.5, 0.6, 0.088] },
    },
    dos: {
      bas: 0.265, logement: { z: 0.33, bas: 0.355, haut: 0.485 }, logo: 0.8, essuie: true, echappement: -0.36,
      feu: { de: -1.46, a: 0.52, bas: [0.6, 0.575, 0.575, 0.6], haut: [0.76, 0.79, 0.79, 0.765] },
      joints: [[[0.48, 0.9], [0.5, 0.72], [0.5, 0.57], [0.47, 0.54]], [[0.47, 0.54], [0.24, 0.535], [0.001, 0.535]]],
    },
    antenne: null,
    habitacle: { plancher: 0.4, bord: [0.82, 0.46, 0.88], avant: -0.1, arriere: -0.7, tetes: false, siege: '#8a4a34' },
  },
  fourgon: {
    long: [2.42, 2.45],
    large: 0.96,
    coins: { avant: [7, 2.6], arriere: [16, 6] },
    sol: 0.22,
    pli: [[-2.45, 0.86], [-1.5, 0.87], [0, 0.87], [1.52, 0.85], [2.05, 0.78], [2.42, 0.68]],
    flanc: [[[0, -0.045], [0.07, -0.02], [0.2, -0.006], [0.48, 0], [0.8, -0.002], [1, 0.004]], [[0, 0.004], [0.25, -0.008], [0.65, -0.015], [1, -0.024]]],
    nez: [[0.22, -0.1], [0.29, -0.035], [0.38, -0.002], [0.52, 0], [0.68, -0.012], [0.8, -0.045], [0.9, -0.1], [0.98, -0.17]],
    cul: [[0.22, -0.06], [0.28, -0.012], [0.36, 0], [0.5, 0], [0.56, -0.02], [0.62, -0.03], [1, -0.03], [1.2, -0.032]],
    haut: [[-2.45, 1.12], [0, 1.12], [1.1, 1.1], [1.6, 1.055], [2.0, 0.965], [2.25, 0.895], [2.42, 0.85]],
    pont: { avant: 0.06, arriere: 0.0, nervure: 0.008, nervureZ: 0.62 },
    roues: { x: [1.52, -1.5], r: 0.345, arche: 0.4, large: 0.22, voie: 0.82, gonfle: 0.012, style: 'tole' },
    serre: {
      avant: 1.86, arriere: -2.42, large: 0.93, coinsAvant: [6, 2.9], coinsArriere: [22, 8], courbeFlanc: 1.9, courbeBrise: 1.12,
      toit: { avant: 1.12, arriere: -2.38, large: 0.84, coinsAvant: [8, 3.2], coinsArriere: [24, 8], bombe: 0.035, haut: [[-2.38, 1.9], [-1.5, 1.925], [0, 1.925], [0.8, 1.905], [1.12, 1.865]] },
      hauteurs: [0.05, 0.84],
      vitres: [{ de: 'avant', a: [0.8, 'avant'] }, { de: 1.42, a: 0.52 }, { de: [0.74, 'arriere'], a: [0.09, 'arriere'] }],
    },
    jupe: 0.33,
    portes: [[[1.44, 1.06], [1.45, 0.88], [1.2, 0.8], [1.08, 0.62], [1.04, 0.34]], [[1.04, 0.34], [0.42, 0.34]], [[0.42, 1.115], [0.42, 0.34]], [[-0.78, 1.115], [-0.78, 0.34]], [[0.4, 0.34], [-0.78, 0.34]], [[-0.8, 0.96], [-2.2, 0.96]]],
    portesHautes: [[[0.42, 0], [0.42, 0.93]], [[-0.78, 0], [-0.78, 0.93]], [[0.42, 0.93], [-0.78, 0.93]]],
    poignees: [[0.58, 0.99], [0.26, 0.99]],
    poignee: 'plastique',
    trappe: null,
    retro: { x: 1.3, y: 1.18, coque: 'plastique', taille: 1.35 },
    plaques: { avant: 0.44, arriere: 0.46 },
    face: {
      levre: 0.3,
      prise: { z: 0.6, bas: 0.31, haut: 0.4, lames: 2 },
      calandre: { z: 0.5, bas: [0.62, 0.63, 0.66], haut: [0.76, 0.762, 0.765], joncs: [0.66, 0.7, 0.73] },
      logo: 0.7,
      ecope: { de: 0.72, a: 0.83, bas: [0.36, 0.35, 0.36], haut: [0.48, 0.5, 0.5] },
      phare: { de: 0.54, a: 1.98, bas: [0.7, 0.685, 0.7, 0.76], haut: [0.785, 0.81, 0.845, 0.88], filet: 'bas', projecteurs: [[0.3, 0.034], [0.5, 0.03]] },
    },
    dos: {
      bas: 0.36, logement: { z: 0.32, bas: 0.39, haut: 0.53 }, logo: 1.02, echappement: null,
      feu: { de: -2.36, a: 0.86, bas: [0.7, 0.7, 0.7, 0.7], haut: [1.08, 1.08, 1.08, 1.08] },
      joints: [[[0.84, 0.58], [0.4, 0.58], [0.001, 0.58]]], battants: [0.58, 1.86],
    },
    antenne: null,
    livree: { x: -1.3, y: 1.37, l: 1.56 },
    habitacle: { plancher: 0.62, bord: [1.7, 1.28, 1.16], avant: 0.62, arriere: null, cloison: 0.3 },
  },
};
/** Un taxi est une berline avec sa lanterne (voir enseigne). */
MODELES.taxi = MODELES.berline;

/** Une carrosserie complète : { corps, glace }. n : finesse, de 0 (loin, roues comprises) à 2 (tout près). */
export function carrosserie(nom, n) {
  const m = MODELES[nom];
  const k = new Carrosserie(m);
  const c = new Atelier({});
  const poser = (matiere, geometrie, teinte = '#ffffff') => c.forme(matiere, geometrie, 0, 0, 0, { teinte, uvMonde: false });
  poser('peinture', k.ceinture(n));
  poser('peinture', k.dessus(n));
  poser('peinture', k.ourlets(n));
  poser('sombre', k.doublures(n), '#0b0c0d');
  poser('peinture', k.toiture(n));
  const { verre, joint, tole } = k.serre(n);
  // De loin, les vitres sont simplement noires : une matière de moins à dessiner.
  poser(n ? 'glace' : 'noir', verre, n ? '#ffffff' : '#12161a');
  poser('noir', joint, '#0d0e10');
  poser('peinture', tole);
  const [av, ar] = m.long;
  c.boite('sombre', (av - ar) / 2, m.sol - 0.02, 0, av + ar - 0.5, 0.04, m.large * 1.5, { teinte: '#0c0d0e', solide: false });
  avant(c, k, m, n);
  arriere(c, k, m, n);
  flancs(c, k, m, n);
  dessus(c, k, m, n);
  if (n) habitacle(c, k, m, n);
  plaques(c, k, m, n);
  const pieces = fondre(c);
  if (n) return pieces;
  const { x, r, voie, large, style } = m.roues;
  const roues = x.flatMap((xr) => [-1, 1].map((s) => roue(style, 0).scale(r, r, large).rotateY(s < 0 ? Math.PI : 0).translate(xr, r, s * voie)));
  return { corps: roues.reduce(joindre, pieces.corps), glace: null };
}

/** La lanterne d'un taxi, à poser sur le toit d'une berline en x. */
export function enseigne(x) {
  const c = new Atelier({});
  lanterne(c, new Carrosserie(MODELES.taxi), x);
  return fondre(c).corps;
}

/** Forme toute simple, qui ne sert qu'à projeter l'ombre. */
export const ombre = (nom) => new Carrosserie(MODELES[nom]).silhouette();
