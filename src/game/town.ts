/**
 * Walking priests, moat-diggers and firefighters.
 *
 * Peasants leave the campfire to dig a painted moat or to drown a burning
 * building, then come home. Priests walk from chapel to hovel. Kept out of
 * main.ts so a headless town can finish a ditch without a renderer.
 */

import {
  DOUSE_SECONDS, MAX_FIREFIGHTERS, MAX_MOAT_DIGGERS, MOAT_DIG_SECONDS,
} from './defs';
import type { GameState, PlacedBuilding } from './state';
import type { PathNode } from './pathfind';
import { quenchAt } from './siege';

export interface Priest {
  x: number; z: number; tx: number; tz: number;
  heading: number; phase: number; moving: boolean;
  homeX: number; homeZ: number;
}

export function wantedPriests(buildings: { def: { priests?: number } }[]): number {
  return buildings.reduce((n, b) => n + (b.def.priests ?? 0), 0);
}

/** Spawn or retire priests so the count matches the chapels. */
export function syncPriests(priests: Priest[], homes: PlacedBuilding[]): void {
  const want = wantedPriests(homes);
  while (priests.length < want) {
    const h = homes[priests.length % Math.max(1, homes.length)];
    if (!h) break;
    priests.push({
      x: h.x + 1, z: h.z + 1, tx: h.x + 1, tz: h.z + 1,
      heading: 0, phase: Math.random(), moving: false,
      homeX: h.x + 1, homeZ: h.z + 1,
    });
  }
  if (priests.length > want) priests.length = want;
}

export function tickPriests(
  priests: Priest[],
  houses: { x: number; z: number; footprint: [number, number] }[],
  dt: number,
): void {
  for (const p of priests) {
    p.phase += dt;
    if (!p.moving) {
      const dest = houses[Math.floor(Math.random() * Math.max(1, houses.length))] ?? null;
      p.tx = dest ? dest.x + 1 + (Math.random() - 0.5) * 2 : p.homeX;
      p.tz = dest ? dest.z + dest.footprint[1] + 0.6 : p.homeZ;
      p.moving = true;
    }
    const dx = p.tx - p.x, dz = p.tz - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.15) { p.moving = false; continue; }
    const step = 1.15 * dt;
    p.heading = Math.atan2(dz, dx);
    const t = Math.min(1, step / dist);
    p.x += dx * t; p.z += dz * t;
  }
}

export interface TownJob {
  kind: 'dig' | 'douse';
  x: number; z: number; tx: number; tz: number;
  heading: number; phase: number; moving: boolean;
  path: PathNode[];
  timer: number;
  tileX: number; tileZ: number;
  buildingId: number;
  stage: 'toWater' | 'toWork' | 'working' | 'home';
  clip: 'walk' | 'idle' | 'dig';
}

export interface TownWorld {
  findPath(fromX: number, fromZ: number, toX: number, toZ: number): PathNode[] | null;
  spawn(): { x: number; z: number };
  home(): { x: number; z: number };
  onChanged?(): void;
}

/**
 * Idle peasants sent out to dig a moat or drown a fire.
 *
 * They come out of `state.idle` the way a recruit does, so the campfire
 * shrinks while they work and they are not also staffed into a farm.
 */
export class TownWork {
  readonly jobs: TownJob[] = [];

  constructor(private state: GameState, private world: TownWorld) {}

  private jobGo(j: TownJob, x: number, z: number, stage: TownJob['stage']): void {
    j.tx = x; j.tz = z; j.stage = stage; j.moving = true; j.clip = 'walk';
    const route = this.world.findPath(j.x, j.z, x, z);
    j.path = route ? route.slice() : [];
  }

  private finish(j: TownJob): void {
    this.state.idle += 1;
    const i = this.jobs.indexOf(j);
    if (i >= 0) this.jobs.splice(i, 1);
  }

  private nearestWater(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestD = Infinity;
    for (const b of this.state.buildings) {
      if (b.name !== 'well' && b.name !== 'water_pot') continue;
      const [w, d] = b.def.footprint;
      const cx = b.x + w / 2, cz = b.z + d + 0.45;
      const dist = (cx - x) ** 2 + (cz - z) ** 2;
      if (dist < bestD) { bestD = dist; best = { x: cx, z: cz }; }
    }
    return best;
  }

  update(dt: number): void {
    const home = this.world.home();
    for (let i = this.jobs.length - 1; i >= 0; i--) {
      const j = this.jobs[i];
      if (j.stage === 'home') continue;
      if (j.kind === 'dig') {
        const tile = this.state.buildings.find(b => b.id === j.buildingId);
        if (!tile || tile.dug) this.jobGo(j, home.x, home.z, 'home');
      } else {
        const b = this.state.buildings.find(o => o.id === j.buildingId);
        if (!b || b.ablaze <= 0) this.jobGo(j, home.x, home.z, 'home');
      }
    }

    const claimed = new Set(this.jobs
      .filter(j => j.stage !== 'home')
      .map(j => `${j.kind}:${j.buildingId}`));

    const firesOut = this.state.buildings.filter(b => b.ablaze > 0
      && !claimed.has(`douse:${b.id}`)
      && !quenchAt(this.state.buildings, b.x, b.z, b.def.footprint[0], b.def.footprint[1]));
    const undug = this.state.buildings.filter(b => b.name === 'moat' && !b.dug
      && !claimed.has(`dig:${b.id}`));

    while (this.jobs.filter(j => j.kind === 'douse' && j.stage !== 'home').length < MAX_FIREFIGHTERS
           && this.state.idle > 0 && firesOut.length) {
      const b = firesOut.shift()!;
      const water = this.nearestWater(b.x, b.z);
      if (!water) {
        this.state.notify('Need a well or water pot to fight fires', 'warn');
        break;
      }
      this.state.idle -= 1;
      const spawn = this.world.spawn();
      const j: TownJob = {
        kind: 'douse', x: spawn.x, z: spawn.z, tx: water.x, tz: water.z,
        heading: 0, phase: Math.random(), moving: true, path: [],
        timer: DOUSE_SECONDS, tileX: b.x, tileZ: b.z, buildingId: b.id,
        stage: 'toWater', clip: 'walk',
      };
      this.jobGo(j, water.x, water.z, 'toWater');
      this.jobs.push(j);
    }

    while (this.jobs.filter(j => j.kind === 'dig' && j.stage !== 'home').length < MAX_MOAT_DIGGERS
           && this.state.idle > 0 && undug.length) {
      const tile = undug.shift()!;
      this.state.idle -= 1;
      const spawn = this.world.spawn();
      const j: TownJob = {
        kind: 'dig', x: spawn.x, z: spawn.z, tx: tile.x + 0.5, tz: tile.z + 0.5,
        heading: 0, phase: Math.random(), moving: true, path: [],
        timer: MOAT_DIG_SECONDS, tileX: tile.x, tileZ: tile.z, buildingId: tile.id,
        stage: 'toWork', clip: 'walk',
      };
      this.jobGo(j, tile.x + 0.5, tile.z + 0.5, 'toWork');
      this.jobs.push(j);
    }

    const done: TownJob[] = [];
    for (const j of this.jobs) {
      j.phase += dt;
      if (j.stage === 'working') {
        j.moving = false;
        j.clip = 'dig';
        j.timer -= dt;
        if (j.timer > 0) continue;
        if (j.kind === 'dig') {
          const tile = this.state.buildings.find(b => b.id === j.buildingId);
          if (tile) { tile.dug = true; this.world.onChanged?.(); }
          const next = this.state.buildings.find(b => b.name === 'moat' && !b.dug
            && !this.jobs.some(o => o !== j && o.kind === 'dig' && o.buildingId === b.id));
          if (next) {
            j.buildingId = next.id; j.tileX = next.x; j.tileZ = next.z;
            j.timer = MOAT_DIG_SECONDS;
            this.jobGo(j, next.x + 0.5, next.z + 0.5, 'toWork');
          } else {
            this.jobGo(j, home.x, home.z, 'home');
          }
        } else {
          const b = this.state.buildings.find(o => o.id === j.buildingId);
          if (b) b.ablaze = 0;
          const next = this.state.buildings.find(o => o.ablaze > 0
            && !this.jobs.some(p => p !== j && p.kind === 'douse' && p.buildingId === o.id));
          if (next) {
            const water = this.nearestWater(next.x, next.z);
            j.buildingId = next.id; j.tileX = next.x; j.tileZ = next.z;
            j.timer = DOUSE_SECONDS;
            if (water) this.jobGo(j, water.x, water.z, 'toWater');
            else this.jobGo(j, home.x, home.z, 'home');
          } else {
            this.jobGo(j, home.x, home.z, 'home');
          }
        }
        continue;
      }

      if (!j.moving) continue;
      let budget = 1.45 * dt;
      while (budget > 0) {
        const wp = j.path.length ? j.path[0] : { x: j.tx, z: j.tz };
        const dx = wp.x - j.x, dz = wp.z - j.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.12) {
          if (j.path.length) { j.path.shift(); continue; }
          j.moving = false;
          if (j.stage === 'home') { done.push(j); break; }
          if (j.stage === 'toWater') {
            this.jobGo(j, j.tileX + 0.5, j.tileZ + 0.6, 'toWork');
            break;
          }
          j.stage = 'working';
          j.clip = 'dig';
          break;
        }
        j.heading = Math.atan2(dz, dx);
        const step = Math.min(budget, dist);
        j.x += (dx / dist) * step;
        j.z += (dz / dist) * step;
        budget -= step;
      }
    }
    for (const j of done) this.finish(j);
  }
}
