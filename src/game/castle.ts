/**
 * Castle verbs that sit on top of the building list: stair access, gates,
 * boiling oil, and the other Stronghold-shaped rules that are not "one more
 * def entry".
 *
 * Kept out of main.ts so the simulation of a wall can be tested without the
 * renderer, and so adding a round tower does not mean hunting through input
 * handlers for the one BFS that decides whether a man can stand on it.
 */

import { BUILDINGS, canGarrison, type BuildingDef } from './defs';

export interface NamedFootprint {
  name: string;
  x: number;
  z: number;
}

/** Tile key, used as a BFS node. */
const k = (x: number, z: number) => `${x},${z}`;

/**
 * Can a man climb onto this garrison tile from the ground?
 *
 * Towers, gatehouses and the keep have stairs inside, so posting to them
 * always works. Curtain wall does not: the walkway has to connect, tile by
 * tile, to a stair or to a building that contains one. That is the whole
 * reason to place stairs -- without the check they are decoration.
 */
export function wallHasAccess(
  buildings: NamedFootprint[],
  tx: number,
  tz: number,
): boolean {
  const owner = new Map<string, string>();
  for (const b of buildings) {
    if (!canGarrison(b.name)) continue;
    const def = BUILDINGS[b.name];
    if (!def) continue;
    const [w, d] = def.footprint;
    for (let dz = 0; dz < d; dz++) {
      for (let dx = 0; dx < w; dx++) owner.set(k(b.x + dx, b.z + dz), b.name);
    }
  }
  const start = k(tx, tz);
  if (!owner.has(start)) return false;

  const seen = new Set<string>([start]);
  const q = [start];
  while (q.length) {
    const cur = q.pop()!;
    const name = owner.get(cur)!;
    const def = BUILDINGS[name];
    if (name === 'stairs' || def?.internalStairs) return true;
    const comma = cur.indexOf(',');
    const x = Number(cur.slice(0, comma));
    const z = Number(cur.slice(comma + 1));
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
      const n = k(x + dx, z + dz);
      if (seen.has(n) || !owner.has(n)) continue;
      seen.add(n);
      q.push(n);
    }
  }
  return false;
}

/** Building whose footprint contains a tile, or null. */
export function buildingAt<T extends NamedFootprint>(
  buildings: T[],
  x: number,
  z: number,
): T | null {
  for (const b of buildings) {
    const def = BUILDINGS[b.name];
    if (!def) continue;
    const [w, d] = def.footprint;
    if (x >= b.x && x < b.x + w && z >= b.z && z < b.z + d) return b;
  }
  return null;
}

export function footprintOf(name: string): [number, number] {
  return BUILDINGS[name]?.footprint ?? [1, 1];
}

export function defOf(name: string): BuildingDef | undefined {
  return BUILDINGS[name];
}
