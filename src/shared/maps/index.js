import { buildJungle } from './jungle.js';
import { buildCaves } from './caves.js';
import { buildTemple } from './temple.js';
import { buildSwamp } from './swamp.js';
const B = { jungle: buildJungle, caves: buildCaves, temple: buildTemple, swamp: buildSwamp }, cache = new Map();
export const MAPS = [['jungle', 'The Jungle'], ['caves', 'Crystal Caves'], ['temple', 'The Lost Temple'], ['swamp', 'The Swamp']].map(([id, name]) => ({ id, name }));
/** Maps are deterministic, so client and server agree on every branch without sending geometry. */
export function getMap(id) { if (!cache.has(id)) { if (cache.size >= (getMap.keep || 1)) cache.clear(); cache.set(id, B[id]()); } return cache.get(id); }
