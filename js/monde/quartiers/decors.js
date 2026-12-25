import { lune } from './lune/lune.js';
import { port } from './port/port.js';

/**
 * Ce qui construit chaque quartier lointain (voir quartiers.js) :
 * batir(c) pose tout ce qu'on voit de dehors et renvoie la lumière de chaque zone ; amenager(c, lieu) pose l'intérieur d'un hangar
 * et renvoie { lumiere, meubles } ; vivre(outils) donne de quoi l'animer ; climat : le temps qu'il y fait, s'il a le sien.
 */
export const DECORS = { port, lune };
