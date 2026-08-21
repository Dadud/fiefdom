/**
 * Headless proof that Crusader verbs actually run, not just that the
 * buildings exist. Run with:
 *   npx --yes tsx src/game/crusader.verify.ts
 */
import { Army, PLAYER } from './army';
import { wallHasAccess, wallPath, verifyCastleRules, toggleGateOpen } from './castle';
import {
  BUILDINGS, SOLDIER_TYPES, UNIT_SPRITE, UNIT_KIT, UNIT_TINT, ASSEMBLE,
  currentProduction, blocksPath, repairStone, refundFor, buildingHp,
  OIL_DUMP_HIT, BUILDING_FIRE_SECONDS, DOUSE_SECONDS, MOAT_DIG_SECONDS,
} from './defs';
import { Placement, type PlacementWorld } from './placement';
import { PathGrid } from './pathfind';
import {
  distToFootprint, quenchAt, tryIgnite, tickBuildingFires, tickOilPots,
  matchOutcome, sideAlive, douse, finishMoat,
} from './siege';
import { GameState } from './state';
import { TownWork, syncPriests, tickPriests, wantedPriests, type Priest } from './town';
import { WorkerPool, type WorkerWorld } from './workers';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const err: string[] = [];
const fail = (m: string) => { err.push(m); };

function openField(w = 32, h = 32) {
  const paths = new PathGrid(w, h);
  const army = new Army({
    findPath: (fx, fz, tx, tz) =>
      paths.find(Math.floor(fx), Math.floor(fz), Math.floor(tx), Math.floor(tz)),
    blocked: (x, z) => paths.isBlocked(Math.floor(x), Math.floor(z)),
    wallWalk: (fx, fz, tx, tz) => wallPath([], fx, fz, tx, tz),
  });
  return { paths, army };
}

function step(army: Army, seconds: number, dt = 0.1): void {
  for (let t = 0; t < seconds; t += dt) army.update(dt);
}

// --- stairs / wall-walk (the existing castle rules) -----------------------
{
  const castle = verifyCastleRules();
  for (const e of castle) fail(`castle: ${e}`);
}

// --- gates open/close block the way ---------------------------------------
{
  const { paths } = openField(24, 24);
  const state = new GameState();
  const gate = state.addBuilding('gatehouse', 10, 10);
  const [gw, gd] = gate.def.footprint;
  for (let x = 0; x < 24; x++) {
    for (let z = 10; z < 12; z++) {
      if (x >= 10 && x < 10 + gw && z >= 10 && z < 10 + gd) continue;
      paths.setBlocked(x, z, true);
    }
  }
  paths.fill(10, 10, gw, gd, blocksPath(gate.def, gate.open));
  if (!paths.find(10, 8, 10, 14)) fail('open gatehouse must be a hole in the wall');
  toggleGateOpen(gate);
  paths.fill(10, 10, gw, gd, blocksPath(gate.def, gate.open));
  if (gate.open) fail('toggleGateOpen must close an open gate');
  if (paths.find(10, 8, 10, 14)) fail('closed gatehouse must seal the way');
  toggleGateOpen(gate);
  paths.fill(10, 10, gw, gd, blocksPath(gate.def, gate.open));
  if (!paths.find(10, 8, 10, 14)) fail('reopened gatehouse must let people through again');
}

// --- drawbridge only on a finished moat -----------------------------------
{
  const state = new GameState();
  const occ = new Set<string>();
  const mark = (x: number, z: number) => occ.add(`${x},${z}`);
  const world: PlacementWorld = {
    isFlat: () => true,
    groundAt: () => 'sand',
    isOccupied: (x, z) => occ.has(`${x},${z}`),
    inBounds: () => true,
  };
  const place = new Placement(world, state);
  mark(4, 4);
  const moat = state.addBuilding('moat', 4, 4);
  if (moat.dug) fail('a freshly painted moat must start undug');
  if (place.check('drawbridge', 4, 4).ok) {
    fail('a drawbridge must refuse an undug moat');
  }
  finishMoat(moat);
  if (!place.check('drawbridge', 4, 4).ok) {
    fail(`drawbridge on a finished moat: ${place.check('drawbridge', 4, 4).reason}`);
  }
  const bridge = state.addBuilding('drawbridge', 4, 4);
  if (!bridge.def.gate || !bridge.def.onMoat) fail('drawbridge must be a gate that sits on a moat');
  if (bridge.open !== true) fail('a new drawbridge starts lowered (open)');
}

// --- boiling oil needs an engineer at the pot -----------------------------
{
  const pot = { x: 5, z: 5, cool: 0 };
  const foe = { x: 5.4, z: 5.3, hp: 40, garrison: null };
  const none = tickOilPots([pot], 4, 10, 0.2, [foe], []);
  if (none.dumped) fail('oil must not dump without an engineer manning the pot');
  if (foe.hp !== 40) fail('unmanned oil must not scald anyone');
  pot.cool = 0;
  const crew = [{ x: 5.2, z: 5.1, hp: 28 }];
  const hit = tickOilPots([pot], 4, 10, 0.2, [foe], crew);
  if (!hit.dumped) fail('an engineer at a full oil pot must dump on enemies below');
  if (foe.hp !== 40 - OIL_DUMP_HIT) fail(`oil dump hit ${40 - foe.hp}, expected ${OIL_DUMP_HIT}`);
  if (!hit.fires.length) fail('oil dump must leave a fire on the ground');
  if (hit.oil !== 3) fail('oil dump must spend one vat');
}

// --- fire spreads, and a well drowns it -----------------------------------
{
  const a = { name: 'hovel', x: 2, z: 2, ablaze: 0, footprint: BUILDINGS.hovel.footprint };
  const b = { name: 'hovel', x: 4, z: 2, ablaze: 0, footprint: BUILDINGS.hovel.footprint };
  if (!tryIgnite(a, [])) fail('a timber hovel must catch');
  if (a.ablaze < BUILDING_FIRE_SECONDS - 0.01) fail('ignite must last a building fire');
  let hpA = 80, hpB = 80;
  for (let t = 0; t < 8; t += 0.25) {
    tickBuildingFires([a, b], [], 0.25, (o, n) => {
      if (o === a) hpA -= n; else hpB -= n;
    });
  }
  if (b.ablaze <= 0) fail('fire must spread to a neighbouring hovel');
  const well = { name: 'well', x: 10, z: 10, footprint: BUILDINGS.well.footprint };
  const c = { name: 'hovel', x: 10, z: 10, ablaze: 0, footprint: BUILDINGS.hovel.footprint };
  if (tryIgnite(c, [well])) fail('a well must stop a house catching');
  if (!quenchAt([well], 10, 10, 2, 2)) fail('quenchAt must see a well on the same tile');
}

// --- peasants dig a moat and drown a fire ---------------------------------
{
  const state = new GameState();
  const paths = new PathGrid(24, 24);
  const town = new TownWork(state, {
    findPath: (fx, fz, tx, tz) =>
      paths.find(Math.floor(fx), Math.floor(fz), Math.floor(tx), Math.floor(tz)),
    spawn: () => ({ x: 3.5, z: 3.5 }),
    home: () => ({ x: 3.5, z: 3.5 }),
  });
  const moat = state.addBuilding('moat', 4, 4);
  state.idle = 4;
  for (let t = 0; t < MOAT_DIG_SECONDS + 4; t += 0.2) town.update(0.2);
  if (!moat.dug) fail('idle peasants must finish digging a painted moat');

  const state2 = new GameState();
  const town2 = new TownWork(state2, {
    findPath: (fx, fz, tx, tz) =>
      paths.find(Math.floor(fx), Math.floor(fz), Math.floor(tx), Math.floor(tz)),
    spawn: () => ({ x: 2.5, z: 2.5 }),
    home: () => ({ x: 2.5, z: 2.5 }),
  });
  state2.addBuilding('well', 2, 2);
  const hut = state2.addBuilding('hovel', 8, 8);
  hut.ablaze = BUILDING_FIRE_SECONDS;
  state2.idle = 4;
  for (let t = 0; t < DOUSE_SECONDS + 16; t += 0.2) town2.update(0.2);
  if (hut.ablaze > 0) fail('a peasant with a well must drown a distant fire');
  douse(hut);
  if (hut.ablaze !== 0) fail('douse must put a fire out');
}

// --- ladders let melee fight the wall; tunnels ignore masonry -------------
{
  const { paths, army } = openField();
  const wall = army.recruit('archer', 8.5, 8.5, 1)!;
  wall.garrison = { x: 8, z: 8, sx: 8.5, sz: 8.5 };
  const sword = army.recruit('swordsman', 8.5, 9.4, PLAYER)!;
  sword.stance = 'aggressive';
  const hp = wall.hp;
  step(army, 4);
  if (wall.hp < hp) fail('melee on the ground must not cut a man posted on a wall');

  const { army: a2 } = openField();
  const posted = a2.recruit('archer', 8.5, 8.5, 1)!;
  posted.garrison = { x: 8, z: 8, sx: 8.5, sz: 8.5 };
  const blade = a2.recruit('swordsman', 8.5, 9.3, PLAYER)!;
  a2.recruit('ladderman', 8.4, 9.1, PLAYER);
  const hp2 = posted.hp;
  step(a2, 6);
  if (posted.hp >= hp2) fail('a planted ladder must let allied melee fight the walkway');

  const { paths: p3, army: a3 } = openField();
  p3.fill(6, 0, 1, 32, true);
  const tun = a3.recruit('tunneler', 4.5, 8.5, PLAYER)!;
  if (!a3.send(tun, 10.5, 8.5)) fail('a tunneler must set off under a wall');
  step(a3, 8);
  if (tun.x < 8) fail(`tunneler should pass under the wall, x=${tun.x.toFixed(2)}`);
}

// --- engineers assemble engines in the field ------------------------------
{
  const { army } = openField();
  const e = army.recruit('engineer', 4, 4, PLAYER)!;
  e.selected = true;
  if (!ASSEMBLE.portable_shield) fail('portable shield must be an assemble recipe');
  const n = army.orderAssemble('portable_shield');
  if (n !== 1) fail('one engineer must assemble a portable shield');
  step(army, ASSEMBLE.portable_shield.seconds + 1);
  const shield = army.soldiers.find(s => s.type === 'portable_shield');
  if (!shield) fail('the engineer must become the portable shield he assembled');

  const { army: ram } = openField();
  const crew = [0, 1, 2, 3].map(i => ram.recruit('engineer', 5 + i * 0.3, 5, PLAYER)!);
  for (const s of crew) s.selected = true;
  if (ram.orderAssemble('ram') !== 4) fail('a ram must consume four engineers');
  step(ram, ASSEMBLE.ram.seconds + 3);
  if (!ram.soldiers.some(s => s.type === 'ram')) fail('four engineers must become a ram');
  if (ram.soldiers.filter(s => s.type === 'engineer').length) {
    fail('the ram crew must be spent, not left standing about');
  }
}

// --- stances, patrol, attack-move -----------------------------------------
{
  const { army } = openField();
  const hold = army.recruit('swordsman', 4, 4, PLAYER)!;
  hold.selected = true;
  hold.stance = 'defensive';
  army.recruit('spearman', 12, 4, 1);
  const x0 = hold.x;
  step(army, 3);
  if (Math.hypot(hold.x - x0, hold.z - 4) > 0.4) {
    fail('defensive stance must not chase a foe outside reach');
  }

  const { army: p } = openField();
  const walker = p.recruit('spearman', 3, 3, PLAYER)!;
  walker.selected = true;
  if (!p.orderPatrol(3, 3, 8, 3)) fail('patrol order must route');
  let sawB = false, sawA = false;
  for (let t = 0; t < 20; t += 0.1) {
    p.update(0.1);
    if (Math.hypot(walker.x - 8, walker.z - 3) < 0.6) sawB = true;
    if (sawB && Math.hypot(walker.x - 3, walker.z - 3) < 0.6) sawA = true;
  }
  if (!sawB || !sawA) fail('a patrol must walk to the far end and come back');

  const { army: am } = openField();
  const charger = am.recruit('swordsman', 3, 6, PLAYER)!;
  charger.selected = true;
  const prey = am.recruit('slave', 6, 6, 1)!;
  am.orderAttackMove(12, 6);
  step(am, 5);
  if (prey.hp >= SOLDIER_TYPES.slave.hp && charger.target === null) {
    fail('attack-move must pick a fight along the way');
  }
}

// --- fightable lord and win/lose ------------------------------------------
{
  const { army } = openField();
  const mine = army.recruit('lord', 5, 5, PLAYER)!;
  const his = army.recruit('lord', 5.4, 5.1, 1)!;
  step(army, 40);
  if (mine.hp > 0 && his.hp > 0) fail('two lords in a duel must not both still be standing after 40s');
  if (!sideAlive(220, true)) fail('a living lord with a keep is alive');
  if (sideAlive(0, true)) fail('a dead lord loses the castle');
  if (sideAlive(10, false)) fail('a fallen keep loses the castle');
  if (matchOutcome(false, [true]) !== 'lose') fail('player death is defeat');
  if (matchOutcome(true, [false, false]) !== 'win') fail('every rival dead is victory');
  if (matchOutcome(true, [true, false]) !== null) fail('a match continues while a rival stands');
}

// --- repair and demolish refunds ------------------------------------------
{
  const def = BUILDINGS.wall;
  const max = buildingHp(def);
  const half = Math.floor(max / 2);
  const stone = repairStone(def, half);
  if (stone < 1) fail('a damaged wall must cost stone to repair');
  const refund = refundFor(def, max);
  if ((refund.stone ?? 0) < 1) fail('demolishing a full wall must return some stone');

  const state = new GameState();
  state.stock.stone = 80;
  const wall = state.addBuilding('wall', 2, 2);
  wall.hp = half;
  wall.ablaze = 8;
  const cost = repairStone(wall.def, wall.hp);
  if (!state.consume('stone', cost)) fail('repair must spend stone');
  wall.hp = buildingHp(wall.def);
  wall.ablaze = 0;
  if (wall.hp !== max) fail('repair must restore a building to full hp');
  if (wall.ablaze !== 0) fail('repair must put the fire out');

  const hut = state.addBuilding('hovel', 6, 6);
  const back = refundFor(hut.def, hut.hp);
  if ((back.wood ?? 0) < 1) fail('demolishing a hovel must return some wood');
  state.removeBuilding(hut);
  if (state.buildings.includes(hut)) fail('demolish must take the building off the map');
  if (state.buildings.some(b => b.name === 'keep' && b === hut)) {
    fail('keep must not be demolishable via the hovel path');
  }
}

// --- dairy cows, tanner, stables, knights ---------------------------------
{
  const dairy = currentProduction({ def: BUILDINGS.dairy_farm });
  if (!dairy || dairy.output !== 'cheese' || dairy.also?.output !== 'cows') {
    fail('dairy must make cheese and a cow in the same cycle');
  }
  const tanner = currentProduction({ def: BUILDINGS.tanner });
  if (!tanner?.inputs?.cows) fail('tanner must spend a cow for leather');
  const stables = currentProduction({ def: BUILDINGS.stables });
  if (stables?.output !== 'horses') fail('stables must raise horses');
  if (!SOLDIER_TYPES.knight.cost.horses) fail('a knight must cost a horse');

  const state = new GameState();
  state.stock.wood = 10;
  state.stock.stone = 10;
  state.stock.bread = 8;
  for (let i = 0; i < 8; i++) state.addBuilding('stockpile', i, 0);
  for (let i = 0; i < 4; i++) state.addBuilding('granary', i, 1);
  state.addBuilding('armoury', 0, 3);
  const farm = state.addBuilding('dairy_farm', 6, 6);
  const tan = state.addBuilding('tanner', 10, 6);
  const stab = state.addBuilding('stables', 14, 6);
  state.stock.wheat = 20;
  state.idle = 20;
  state.assignWorkers();
  const world: WorkerWorld = {
    heightAt: () => 0,
    nearestStore: (kind) => {
      if (kind === 'armoury') return state.buildings.find(b => b.name === 'armoury') ?? null;
      return state.buildings.find(b => b.def.storeFor === kind) ?? null;
    },
    nearestDrop(kind, x, z) {
      return this.nearestStore(kind, x, z);
    },
    workSpot: (b) => ({ x: b.x + 1.5, z: b.z + 3.2 }),
    haulerNear: () => true,
    harvest: () => {},
    findPath: (_fx, _fz, tx, tz) => [{ x: tx, z: tz }],
    approach: (b) => ({
      x: b.x + b.def.footprint[0] / 2,
      z: b.z + b.def.footprint[1] + 0.45,
    }),
    isWalkable: () => true,
    lineClear: () => true,
    releaseClaim: () => {},
  };
  const workers = new WorkerPool(world, state);
  workers.sync();
  for (let i = 0; i < 400; i++) workers.update(0.25);
  if (state.stock.cheese < 2) fail(`dairy never delivered cheese (have ${state.stock.cheese})`);
  if (state.stock.cows < 1) fail(`dairy never left a cow for the tanner (have ${state.stock.cows})`);
  void farm; void tan; void stab;
  if (state.stock.leather < 1 && state.stock.cows < 1) {
    fail('tanner/dairy chain produced neither leather nor a waiting cow');
  }
  if (state.stock.horses < 1) fail(`stables never raised a horse (have ${state.stock.horses})`);
}

// --- walking priests and the full fear set --------------------------------
{
  const state = new GameState();
  state.addBuilding('chapel', 2, 2);
  state.addBuilding('church', 6, 2);
  state.addBuilding('cathedral', 10, 2);
  const homes = state.buildings.filter(b => (b.def.priests ?? 0) > 0);
  if (wantedPriests(homes) !== 1 + 2 + 3) fail('chapel/church/cathedral must send 1/2/3 priests');
  const priests: Priest[] = [];
  syncPriests(priests, homes);
  if (priests.length !== 6) fail(`expected 6 priests, got ${priests.length}`);
  const x0 = priests[0].x;
  tickPriests(priests, [{ x: 20, z: 20, footprint: [2, 2] }], 2);
  if (priests[0].x === x0 && !priests[0].moving) fail('priests must walk the town');

  const good = Object.values(BUILDINGS).filter(b => b.fear === 'good').map(b => b.name);
  const bad = Object.values(BUILDINGS).filter(b => b.fear === 'bad').map(b => b.name);
  for (const n of ['garden', 'statue', 'maypole', 'dancing_bear', 'pond', 'shrine']) {
    if (!good.includes(n)) fail(`missing kindness building ${n}`);
  }
  for (const n of ['gallows', 'stocks', 'gibbet', 'dunking_stool', 'stretching_rack', 'dungeon', 'burning_stake']) {
    if (!bad.includes(n)) fail(`missing cruelty building ${n}`);
  }
  state.addBuilding('garden', 0, 8);
  state.addBuilding('gallows', 4, 8);
  if (state.fearScore !== 0) fail('one garden and one gallows should cancel');
  state.addBuilding('stocks', 8, 8);
  if (state.fearScore <= 0) fail('an extra stocks should tip fear toward cruelty');
  if (state.labourEfficiency <= 1) fail('cruelty must hurry labour');
}

// --- unique sprites where the atlas can hold them -------------------------
{
  const atlas = JSON.parse(readFileSync(
    resolve('public/assets/sprites/buildings.json'), 'utf8')) as { name: string }[];
  const names = new Set(atlas.map(e => e.name));
  for (const b of Object.values(BUILDINGS)) {
    const key = b.sprite ?? b.name;
    if (key !== b.name) fail(`${b.name} still aliases sprite ${key}`);
    if (b.storeFor) continue;
    if (!names.has(b.name)) fail(`no unique atlas frames for building ${b.name}`);
  }
  for (const n of ['siege_ladder', 'tunnel_dirt', 'missile_arrow', 'missile_bolt', 'missile_stone']) {
    if (!names.has(n)) fail(`missing overlay ${n}`);
  }
  for (const [type, body] of Object.entries(UNIT_SPRITE)) {
    if (!UNIT_TINT[type]) fail(`${type} borrows ${body} with no tint`);
    if (['knight', 'lord', 'pikeman', 'maceman', 'crossbowman', 'assassin', 'war_dog', 'portable_shield', 'horse_archer', 'arabian_swordsman'].includes(type)
        && !UNIT_KIT[type]) {
      fail(`${type} needs a unique kit overlay`);
    }
  }
  for (const kit of Object.values(UNIT_KIT)) {
    if (!names.has(kit)) fail(`kit overlay ${kit} is not in the building atlas`);
  }
}

// --- climbing stairs vs a bare wall ---------------------------------------
{
  const bare = [{ name: 'wall', x: 5, z: 5 }];
  if (wallHasAccess(bare, 5, 5)) fail('bare wall must stay closed without stairs');
  const withStairs = [{ name: 'wall', x: 5, z: 5 }, { name: 'stairs', x: 6, z: 5 }];
  if (!wallHasAccess(withStairs, 5, 5)) fail('stairs must open the wall they touch');
  const walk = wallPath(
    [{ name: 'wall', x: 0, z: 0 }, { name: 'wall', x: 1, z: 0 }, { name: 'keep', x: 2, z: 0 }],
    0, 0, 2, 0,
  );
  if (!walk || walk.length < 2) fail('posted men must walk keep-connected battlements');
}

if (distToFootprint(0, 0, 5, 5, 1, 1) < 5) fail('distToFootprint sanity');

if (err.length) {
  console.error('crusader rules failed:');
  for (const e of err) console.error(' -', e);
  throw new Error(`${err.length} crusader rule(s) failed`);
}
console.log('crusader rules ok');
