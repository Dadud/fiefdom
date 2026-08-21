/**
 * Fire, boiling oil, wells and the win/lose check.
 *
 * These used to live in main.ts next to the renderer, which meant a house fire
 * could not be proven without booting WebGL. The verbs are the same; they now
 * run against a list of buildings so a headless siege can light a hovel, watch
 * it spread, and drown it with a well.
 */

import {
  BUILDINGS, WELL_RADIUS, WATER_POT_RADIUS, isFlammable,
  BUILDING_FIRE_SECONDS, BUILDING_FIRE_SPREAD, BUILDING_FIRE_DPS,
  OIL_DUMP_COOLDOWN, OIL_DUMP_RANGE, OIL_DUMP_HIT, OIL_DUMP_SECONDS,
  OIL_CREW_RANGE, OIL_PER_DUMP,
} from './defs';

/** Distance from a point to the nearest edge of a footprint. */
export function distToFootprint(
  px: number, pz: number,
  bx: number, bz: number, w: number, d: number,
): number {
  const cx = Math.max(bx, Math.min(px, bx + w));
  const cz = Math.max(bz, Math.min(pz, bz + d));
  return Math.hypot(px - cx, pz - cz);
}

export interface WellLike {
  name: string;
  x: number;
  z: number;
  footprint?: [number, number];
}

export function footprintOf(name: string, given?: [number, number]): [number, number] {
  return given ?? BUILDINGS[name]?.footprint ?? [1, 1];
}

/** A well or water pot close enough to drown a fire on this footprint. */
export function quenchAt(
  wells: WellLike[],
  x: number, z: number, w: number, d: number,
): boolean {
  const cx = x + w / 2, cz = z + d / 2;
  return wells.some(q => {
    if (q.name !== 'well' && q.name !== 'water_pot') return false;
    const [qw, qd] = footprintOf(q.name, q.footprint);
    const r = q.name === 'well' ? WELL_RADIUS : WATER_POT_RADIUS;
    return Math.hypot(q.x + qw / 2 - cx, q.z + qd / 2 - cz) <= r;
  });
}

export interface Burnable {
  name: string;
  x: number;
  z: number;
  ablaze: number;
  footprint?: [number, number];
}

/** Catch fire unless a well is already drowning this tile. */
export function tryIgnite(b: Burnable, wells: WellLike[]): boolean {
  if (!isFlammable(b.name)) return false;
  const [w, d] = footprintOf(b.name, b.footprint);
  if (quenchAt(wells, b.x, b.z, w, d)) return false;
  b.ablaze = Math.max(b.ablaze, BUILDING_FIRE_SECONDS);
  return true;
}

export function douse(b: { ablaze: number }): void {
  b.ablaze = 0;
}

export function finishMoat(b: { dug: boolean }): void {
  b.dug = true;
}

/**
 * Advance burning buildings: wells snuff them, otherwise they take damage and
 * light neighbours. `damage` may raze; the loop copies the list so a splice is
 * safe.
 */
export function tickBuildingFires<T extends Burnable>(
  buildings: T[],
  wells: WellLike[],
  dt: number,
  damage: (b: T, amount: number) => void,
): void {
  for (const b of [...buildings]) {
    if (b.ablaze <= 0) continue;
    const [w, d] = footprintOf(b.name, b.footprint);
    if (quenchAt(wells, b.x, b.z, w, d)) { b.ablaze = 0; continue; }
    b.ablaze -= dt;
    damage(b, BUILDING_FIRE_DPS * dt);
    if (b.ablaze <= 0 || !buildings.includes(b)) continue;
    for (const o of buildings) {
      if (o === b || o.ablaze > 0) continue;
      const [ow, od] = footprintOf(o.name, o.footprint);
      if (distToFootprint(b.x + w / 2, b.z + d / 2, o.x, o.z, ow, od)
          <= BUILDING_FIRE_SPREAD) {
        tryIgnite(o, wells);
      }
    }
  }
}

export interface OilPot {
  x: number;
  z: number;
  cool: number;
}

export interface OilVictim {
  x: number;
  z: number;
  hp: number;
  garrison?: unknown | null;
}

export interface OilCrew {
  x: number;
  z: number;
  hp: number;
}

export interface GroundFire {
  x: number;
  z: number;
  until: number;
}

export function engineerManning(crew: OilCrew[], pot: OilPot): boolean {
  const cx = pot.x + 0.5, cz = pot.z + 0.5;
  return crew.some(e => e.hp > 0
    && Math.hypot(e.x - cx, e.z - cz) <= OIL_CREW_RANGE);
}

/**
 * One oil pot's dump. Crusader's rule: an engineer has to be standing at the
 * pot. No engineer, no pour, even if the vat is full.
 */
export function tryDumpOil(
  pot: OilPot,
  oil: number,
  elapsed: number,
  enemies: OilVictim[],
  crew: OilCrew[],
): { oil: number; dumped: boolean; fire: GroundFire | null } {
  pot.cool = Math.max(0, pot.cool);
  if (pot.cool > 0 || oil < OIL_PER_DUMP) return { oil, dumped: false, fire: null };
  if (!engineerManning(crew, pot)) return { oil, dumped: false, fire: null };
  const cx = pot.x + 0.5, cz = pot.z + 0.5;
  const under = enemies.filter(s =>
    s.hp > 0 && !s.garrison && Math.hypot(s.x - cx, s.z - cz) <= OIL_DUMP_RANGE);
  if (!under.length) return { oil, dumped: false, fire: null };
  for (const s of under) s.hp -= OIL_DUMP_HIT;
  pot.cool = OIL_DUMP_COOLDOWN;
  return {
    oil: oil - OIL_PER_DUMP,
    dumped: true,
    fire: { x: pot.x, z: pot.z, until: elapsed + OIL_DUMP_SECONDS },
  };
}

/** Cool every pot, then dump any that are ready. */
export function tickOilPots<T extends OilPot>(
  pots: T[],
  oil: number,
  elapsed: number,
  dt: number,
  enemies: OilVictim[],
  crew: OilCrew[],
): { oil: number; fires: GroundFire[]; dumped: number } {
  const fires: GroundFire[] = [];
  let dumped = 0;
  let stock = oil;
  for (const pot of pots) {
    pot.cool = Math.max(0, pot.cool - dt);
    const r = tryDumpOil(pot, stock, elapsed, enemies, crew);
    stock = r.oil;
    if (r.dumped) dumped++;
    if (r.fire) fires.push(r.fire);
  }
  return { oil: stock, fires, dumped };
}

/**
 * The castle falls if its lord is dead or its keep is gone. The match is won
 * when every rival is in that state; lost when the player is.
 */
export function matchOutcome(
  playerAlive: boolean,
  rivalsAlive: boolean[],
): 'win' | 'lose' | null {
  if (!playerAlive) return 'lose';
  if (rivalsAlive.length > 0 && rivalsAlive.every(a => !a)) return 'win';
  return null;
}

export function sideAlive(lordHp: number, keepStanding: boolean): boolean {
  return lordHp > 0 && keepStanding;
}
