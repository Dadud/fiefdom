/**
 * Resource and building definitions -- the economy's data model.
 *
 * Deliberately data-driven: adding a building should mean adding an entry here
 * plus a Blender model, not touching the simulation.
 */

export const RAW_RESOURCES =
  ['wood', 'stone', 'iron', 'pitch', 'wheat', 'flour', 'hops', 'ale', 'pigs',
   'oil', 'cows', 'horses'] as const;
export const FOOD_RESOURCES = ['bread', 'cheese', 'apples', 'meat', 'fish'] as const;
/**
 * Finished arms. They live in the armoury, not on the yard -- a swordsman
 * is recruited from a spear and a hauberk that someone actually made, not
 * from a pile of iron next to the wood.
 */
export const WEAPON_RESOURCES =
  ['bows', 'crossbows', 'spears', 'pikes', 'maces', 'swords', 'leather', 'armour'] as const;

export type RawResource = typeof RAW_RESOURCES[number];
export type FoodResource = typeof FOOD_RESOURCES[number];
export type WeaponResource = typeof WEAPON_RESOURCES[number];
export type Resource = RawResource | FoodResource | WeaponResource;

export const ALL_RESOURCES: Resource[] = [
  ...RAW_RESOURCES, ...FOOD_RESOURCES, ...WEAPON_RESOURCES,
];

export function isFood(r: Resource): r is FoodResource {
  return (FOOD_RESOURCES as readonly string[]).includes(r);
}

export function isWeapon(r: Resource): r is WeaponResource {
  return (WEAPON_RESOURCES as readonly string[]).includes(r);
}

export const RESOURCE_LABELS: Record<Resource, string> = {
  wood: 'Wood', stone: 'Stone', iron: 'Iron', pitch: 'Pitch',
  wheat: 'Wheat', flour: 'Flour', hops: 'Hops', ale: 'Ale', pigs: 'Pigs',
  oil: 'Oil', cows: 'Cows', horses: 'Horses',
  bread: 'Bread', cheese: 'Cheese', apples: 'Apples', meat: 'Meat', fish: 'Fish',
  bows: 'Bows', crossbows: 'Crossbows', spears: 'Spears', pikes: 'Pikes',
  maces: 'Maces', swords: 'Swords', leather: 'Leather', armour: 'Armour',
};

/** Where a produced good is delivered. */
export type Store = 'stockpile' | 'granary' | 'armoury';

/** Painted yard/bay stores. The armoury is a single building, not squares. */
export const PAINTED_STORES = ['stockpile', 'granary'] as const;
export type PaintedStore = typeof PAINTED_STORES[number];

/** Which store a good walks to. */
export function storeOf(r: Resource): Store {
  if (isFood(r)) return 'granary';
  if (isWeapon(r)) return 'armoury';
  return 'stockpile';
}

export function storeLabel(kind: Store): string {
  return kind === 'granary' ? 'granary' : kind === 'armoury' ? 'armoury' : 'stockpile';
}

export type Category = 'castle' | 'industry' | 'farm' | 'food' | 'town';

/**
 * Terrain a building demands underneath it.
 * Farms need green ground and quarries need rock, exactly as in the original --
 * it is what forces you to build outward from the keep instead of stacking
 * everything in one tidy square.
 */
export type TerrainNeed = 'any' | 'green' | 'rock' | 'sand' | 'marsh';

/**
 * How close water must be for a building that works it.
 *
 * Measured from the footprint's edge, not its centre, so a 2x2 hut sited with
 * its back to the bank counts the same as one facing it. Three tiles rather
 * than one: demanding the footprint actually touch the water makes siting on a
 * ragged imported coastline a pixel-hunt, and a jetty three tiles long is not
 * a thing anyone will quarrel with.
 */
export const WATER_REACH = 3;

/**
 * The storehouse.
 *
 * Capacity is all goods together, not per kind: it is a shed, not a set of
 * bins, and a per-kind allowance would let one full good hide the fact that
 * the shed is otherwise empty.
 *
 * The carrier moves a bigger load than a producer does, which is the entire
 * point -- one long walk replaces several, so a distant workings keeps
 * producing while a single man does the hauling.
 */
export const DEPOT_CAPACITY = 48;
export const DEPOT_BATCH = 12;

export interface Production {
  /** What comes out, one unit per completed cycle. */
  output: Resource;
  /** Units of output produced per cycle. */
  amount: number;
  /** Seconds of actual work per cycle. */
  seconds: number;
  /** Consumed from the stores at the start of a cycle. */
  inputs?: Partial<Record<Resource, number>>;
  /** Where the output is delivered. */
  to: Store;
  /**
   * Extra goods created in the same cycle.
   *
   * Dairy cheese and a cow for the tanner come from one herd, not two
   * buildings. The byproduct is deposited at once rather than walked as a
   * second load -- one trip still reads as the job, two would stall the farm.
   */
  also?: { output: Resource; amount: number };
}

/** One thing a workshop can be set to make. Fletcher: bows or crossbows. */
export interface WorkshopRecipe {
  label: string;
  production: Production;
}

export interface BuildingDef {
  name: string;
  label: string;
  category: Category;
  footprint: [number, number];
  cost: Partial<Record<Resource, number>>;
  /** Peasants drawn from the idle pool to staff it. */
  workers: number;
  terrain: TerrainNeed;
  produces?: Production;
  /**
   * Alternate products the player picks between.
   *
   * Stronghold's fletcher is one building that makes bows OR crossbows, not
   * two buildings. `produces` is the default when this is unset.
   */
  recipes?: WorkshopRecipe[];
  /**
   * Which sprite to draw. Defaults to `name`.
   *
   * Lets a building ship before its own Blender pass: the mill standing in
   * for the armoury is wrong-but-visible, which is better than a hole in
   * the map. Swap the alias out the day the real sprite lands.
   */
  sprite?: string;
  /** People this chapel/church/cathedral can bless. */
  religion?: number;
  /** Which way this building pulls the fear factor. */
  fear?: 'good' | 'bad';
  /** Peasants this building houses. */
  housing?: number;
  /**
   * Damage it takes before it falls. Only siege engines deal it.
   *
   * Defaulted from the footprint by `buildingHp` when unset, so adding a
   * building does not silently create an indestructible one.
   */
  hp?: number;
  /** Marks storage buildings; production is delivered to the nearest one. */
  storeFor?: PaintedStore;
  /** Needs an ox tether nearby to move its output. */
  needsHauler?: boolean;
  /** Must stand within WATER_REACH tiles of water. See the fishery. */
  needsWater?: boolean;
  /**
   * Marks a relay: a local drop-off that forwards to the real store.
   * The number is how many goods it can hold at once, all kinds together.
   */
  relay?: number;
  /**
   * The tool stays in hand after placing one.
   *
   * Things you lay in RUNS -- yard squares, granary bays, curtain wall -- are
   * unusable otherwise: re-selecting between every tile of a twenty-tile wall
   * is not a decision, it is an obstacle.
   */
  paintable?: boolean;
  /**
   * Peasants walk over this instead of round it.
   *
   * The stockpile is a yard, not a shed. Left solid, a player painting a big
   * one builds an accidental wall through their own settlement -- and the
   * carriers whose whole job is to walk onto it would path around the edge.
   */
  walkable?: boolean;
  /** Animation its workers play while producing. */
  workClip?: 'chop' | 'mine' | 'dig';
  /**
   * This building keeps a stock of a good on the premises, fetched from the
   * stockpile by its own worker. Used by the inn: the ale has to physically
   * arrive before anyone can drink it.
   */
  stocks?: { resource: Resource; capacity: number; batch: number };
  /**
   * A gatehouse or drawbridge: open it is a hole, closed it is a wall.
   *
   * Walkable on the def so the open state is the default; closing marks the
   * footprint blocked for everyone, friend and foe. That is Crusader's rule,
   * not a friendly-pass exception -- you open the gate for your own column.
   */
  gate?: boolean;
  /** Towers and gatehouses contain a stair. Curtain wall does not. */
  internalStairs?: boolean;
  /** Wooden buildings catch from pitch, slaves and fire throwers. */
  flammable?: boolean;
  /** A drawbridge may be laid on a moat tile, replacing the water. */
  onMoat?: boolean;
  /** Walking priests this chapel sends into the town. */
  priests?: number;
  /**
   * Seconds an idle peasant spends digging this tile before it is finished.
   *
   * Moat is a mark until someone walks out and digs it. Undug, it is not
   * water -- units cross at full pace, and a drawbridge will not sit on it.
   */
  dig?: number;
  description: string;
}

export const BUILDINGS: Record<string, BuildingDef> = {
  keep: {
    name: 'keep', label: 'Keep', category: 'castle',
    footprint: [3, 3], cost: {}, workers: 0, terrain: 'any', hp: 900,
    description: 'Your seat. Collects taxes and houses the first peasants. The lord lives here.',
    housing: 8, internalStairs: true,
  },
  stockpile: {
    name: 'stockpile', label: 'Stockpile', category: 'castle',
    footprint: [1, 1], cost: {}, workers: 0, terrain: 'any',
    storeFor: 'stockpile',
    walkable: true, paintable: true,
    description: 'One square of yard. Add more squares to store more.',
  },
  granary: {
    name: 'granary', label: 'Granary', category: 'castle',
    footprint: [1, 1], cost: { wood: 2 }, workers: 0, terrain: 'any',
    storeFor: 'granary',
    walkable: true, paintable: true,
    description: 'One bay of granary. Add more bays to store more food.',
  },
  wall: {
    name: 'wall', label: 'Wall', category: 'castle',
    footprint: [1, 1], cost: { stone: 3 }, workers: 0, terrain: 'any',
    paintable: true, hp: 130,
    description: 'One tile of curtain wall. Blocks the way — leave a gatehouse.',
  },
  gatehouse: {
    name: 'gatehouse', label: 'Gatehouse', category: 'castle',
    footprint: [2, 2], cost: { stone: 15, wood: 5 }, workers: 0, terrain: 'any', hp: 340,
    // Walkable on purpose: it is the hole in your own wall.
    //
    // Note what the seal-off guard does and does not do here. It refuses a wall
    // that cuts a BUILDING off from the keep -- verified -- but it will happily
    // let you ring your whole settlement with no gate at all, because
    // everything inside stays connected to everything else. What breaks then is
    // the jobs that reach outside: woodcutters, the hunter, farms on land you
    // walled out. The gatehouse is how you avoid that, not how you satisfy the
    // guard.
    walkable: true, gate: true, internalStairs: true,
    description: 'A gate in your wall. Click it to open or close. Closed, nobody passes.',
  },
  pitch_ditch: {
    name: 'pitch_ditch', label: 'Pitch Ditch', category: 'castle',
    footprint: [1, 1], cost: { pitch: 4 }, workers: 0, terrain: 'any',
    // Walkable, and that is the trick: the enemy crosses it without a thought.
    walkable: true, paintable: true, hp: 40,
    description: 'A trench of tar. Lay a line of them, then light it (F).',
  },
  siege_camp: {
    name: 'siege_camp', label: 'Siege Camp', category: 'castle',
    footprint: [3, 3], cost: { wood: 40, stone: 10 }, workers: 0, terrain: 'any',
    description: 'Builds rams and catapults. The only way through stone.',
    flammable: true,
  },
  barracks: {
    name: 'barracks', label: 'Barracks', category: 'castle',
    footprint: [3, 3], cost: { wood: 30, stone: 20 }, workers: 0, terrain: 'any',
    description: 'Recruit European troops here. They take a weapon from the armoury.',
    flammable: true,
  },
  mercenary_post: {
    name: 'mercenary_post', label: 'Mercenary Post', category: 'castle',
    footprint: [3, 3], cost: { wood: 20, stone: 10 }, workers: 0, terrain: 'any',
    flammable: true,
    description: 'Hire Arabian troops for gold. They bring their own arms.',
  },
  armoury: {
    name: 'armoury', label: 'Armoury', category: 'castle',
    footprint: [3, 3], cost: { wood: 10, stone: 10 }, workers: 0, terrain: 'any',
    description: 'Stores finished weapons. Workshops deliver here; the barracks draws from it.',
  },
  tower: {
    name: 'tower', label: 'Tower', category: 'castle',
    footprint: [2, 2], cost: { stone: 20 }, workers: 0, terrain: 'any', hp: 420,
    description: 'Stands above the curtain wall. Has stairs inside.',
    internalStairs: true,
  },
  lookout_tower: {
    name: 'lookout_tower', label: 'Lookout Tower', category: 'castle',
    footprint: [2, 2], cost: { stone: 10 }, workers: 0, terrain: 'any', hp: 220,
    internalStairs: true,
    description: 'A smaller tower. Cheap height for a couple of archers.',
  },
  round_tower: {
    name: 'round_tower', label: 'Round Tower', category: 'castle',
    footprint: [3, 3], cost: { stone: 40 }, workers: 0, terrain: 'any', hp: 620,
    internalStairs: true,
    description: 'A fat stone tower. Holds more men and takes more punishment.',
  },
  perimeter_turret: {
    name: 'perimeter_turret', label: 'Perimeter Turret', category: 'castle',
    footprint: [1, 1], cost: { stone: 8 }, workers: 0, terrain: 'any', hp: 160,
    internalStairs: true, paintable: true,
    description: 'A one-tile turret. Cheap height along a long wall.',
  },
  drawbridge: {
    name: 'drawbridge', label: 'Drawbridge', category: 'castle',
    footprint: [1, 1], cost: { wood: 10, stone: 4 }, workers: 0, terrain: 'any', hp: 180,
    walkable: true, gate: true, onMoat: true,
    description: 'Spans a moat. Click to raise or lower. Must be laid on a finished moat tile.',
  },
  oil_smelter: {
    name: 'oil_smelter', label: 'Oil Smelter', category: 'castle',
    footprint: [2, 2], cost: { wood: 20, stone: 5 }, workers: 1, terrain: 'any',
    workClip: 'dig', flammable: true,
    produces: {
      output: 'oil', amount: 1, seconds: 14, inputs: { pitch: 1 }, to: 'stockpile',
    },
    description: 'Boils pitch into oil for the pots on your walls.',
  },
  oil_pot: {
    name: 'oil_pot', label: 'Oil Pot', category: 'castle',
    footprint: [1, 1], cost: { wood: 8, pitch: 2 }, workers: 0, terrain: 'any', hp: 50,
    description: 'An engineer standing here dumps boiling oil on enemies below. Needs oil from the smelter.',
  },
  water_pot: {
    name: 'water_pot', label: 'Water Pot', category: 'castle',
    footprint: [1, 1], cost: { wood: 6 }, workers: 0, terrain: 'any', hp: 40,
    description: 'A vat of water. Drowns nearby fires, including burning buildings.',
  },
  engineers_guild: {
    name: 'engineers_guild', label: "Engineer's Guild", category: 'castle',
    footprint: [3, 3], cost: { wood: 25, stone: 15 }, workers: 0, terrain: 'any',
    flammable: true,
    description: 'Trains engineers and laddermen. Select engineers to assemble catapults, rams and towers.',
  },
  tunnelers_guild: {
    name: 'tunnelers_guild', label: "Tunneler's Guild", category: 'castle',
    footprint: [3, 3], cost: { wood: 20, stone: 20 }, workers: 0, terrain: 'any',
    description: 'Sends tunnelers to undermine walls from below.',
  },
  stables: {
    name: 'stables', label: 'Stables', category: 'castle',
    footprint: [3, 3], cost: { wood: 25 }, workers: 1, terrain: 'any',
    workClip: 'dig', flammable: true,
    produces: {
      output: 'horses', amount: 1, seconds: 22, inputs: { wheat: 2 }, to: 'stockpile',
    },
    description: 'Raises warhorses. Knights will not mount without one.',
  },
  dog_cage: {
    name: 'dog_cage', label: 'Dog Cage', category: 'castle',
    footprint: [2, 2], cost: { wood: 10 }, workers: 0, terrain: 'any', hp: 60,
    flammable: true,
    description: 'Releases war dogs when the enemy comes near.',
  },
  stairs: {
    name: 'stairs', label: 'Stairs', category: 'castle',
    footprint: [1, 1], cost: { stone: 2 }, workers: 0, terrain: 'any', hp: 90,
    description: 'The only way onto curtain wall. Towers and gatehouses have their own.',
  },
  moat: {
    name: 'moat', label: 'Moat', category: 'castle',
    footprint: [1, 1], cost: {}, workers: 0, terrain: 'any',
    walkable: true, paintable: true, hp: 30, dig: 5.5,
    description: 'Mark a ditch. Idle peasants walk out and dig it. Once flooded, footmen wade and siege engines almost stop.',
  },
  killing_pit: {
    name: 'killing_pit', label: 'Killing Pit', category: 'castle',
    footprint: [1, 1], cost: { wood: 6 }, workers: 0, terrain: 'any',
    walkable: true, paintable: true, hp: 20,
    description: 'A hidden spike pit. Enemies walking over it are cut to pieces.',
  },
  hovel: {
    name: 'hovel', label: 'Hovel', category: 'town',
    footprint: [2, 2], cost: { wood: 6 }, workers: 0, terrain: 'any',
    housing: 8, flammable: true,
    description: 'Houses eight peasants.',
  },
  market: {
    name: 'market', label: 'Market', category: 'town',
    footprint: [3, 3], cost: { wood: 10 }, workers: 0, terrain: 'any',
    flammable: true,
    description: 'Buy and sell goods for gold.',
  },
  chapel: {
    name: 'chapel', label: 'Chapel', category: 'town',
    footprint: [2, 2], cost: { wood: 10, stone: 5 }, workers: 0, terrain: 'any',
    religion: 12, priests: 1, flammable: true,
    description: 'A small place of worship. A priest walks the town from here.',
  },
  church: {
    name: 'church', label: 'Church', category: 'town',
    footprint: [3, 3], cost: { wood: 20, stone: 20 }, workers: 0, terrain: 'any',
    religion: 30, priests: 2, flammable: true,
    description: 'Blesses a parish. Two priests walk from the door.',
  },
  cathedral: {
    name: 'cathedral', label: 'Cathedral', category: 'town',
    footprint: [3, 3], cost: { wood: 40, stone: 50 }, workers: 0, terrain: 'any',
    religion: 60, priests: 3,
    description: 'The great church. One of these covers a large town.',
  },
  well: {
    name: 'well', label: 'Well', category: 'town',
    footprint: [2, 2], cost: { wood: 8 }, workers: 0, terrain: 'any',
    description: 'Puts out fires nearby. Pitch you light will not burn next to one.',
  },
  apothecary: {
    name: 'apothecary', label: 'Apothecary', category: 'town',
    footprint: [2, 2], cost: { wood: 20 }, workers: 0, terrain: 'any',
    flammable: true,
    description: 'Keeps disease off an overcrowded town. Priests and healers walk from here.',
  },
  garden: {
    name: 'garden', label: 'Garden', category: 'town',
    footprint: [3, 3], cost: { wood: 5 }, workers: 0, terrain: 'any',
    fear: 'good',
    description: 'A pleasant garden. Kindness raises popularity; workers ease off.',
  },
  statue: {
    name: 'statue', label: 'Statue', category: 'town',
    footprint: [2, 2], cost: { stone: 10 }, workers: 0, terrain: 'any',
    fear: 'good',
    description: 'A statue in the square. The town is proud of it.',
  },
  maypole: {
    name: 'maypole', label: 'Maypole', category: 'town',
    footprint: [2, 2], cost: { wood: 8 }, workers: 0, terrain: 'any',
    fear: 'good',
    description: 'Dancing around the pole. Kindness without a garden\'s footprint.',
  },
  dancing_bear: {
    name: 'dancing_bear', label: 'Dancing Bear', category: 'town',
    footprint: [2, 2], cost: { wood: 10 }, workers: 0, terrain: 'any',
    fear: 'good',
    description: 'A trained bear. The crowd loves it.',
  },
  pond: {
    name: 'pond', label: 'Pond', category: 'town',
    footprint: [3, 3], cost: { wood: 6 }, workers: 0, terrain: 'any',
    fear: 'good', walkable: true,
    description: 'A garden pond. Calm, and the ducks do not mind the siege.',
  },
  shrine: {
    name: 'shrine', label: 'Shrine', category: 'town',
    footprint: [1, 1], cost: { stone: 6 }, workers: 0, terrain: 'any',
    fear: 'good',
    description: 'A small roadside shrine. Cheap kindness.',
  },
  gallows: {
    name: 'gallows', label: 'Gallows', category: 'town',
    footprint: [2, 2], cost: { wood: 8 }, workers: 0, terrain: 'any',
    fear: 'bad',
    description: 'A gallows. Cruelty makes people work faster and like you less.',
  },
  stocks: {
    name: 'stocks', label: 'Stocks', category: 'town',
    footprint: [2, 2], cost: { wood: 6 }, workers: 0, terrain: 'any',
    fear: 'bad',
    description: 'Public punishment. Cheaper cruelty than a gallows.',
  },
  gibbet: {
    name: 'gibbet', label: 'Gibbet', category: 'town',
    footprint: [1, 1], cost: { wood: 5 }, workers: 0, terrain: 'any',
    fear: 'bad',
    description: 'A cage on a pole. The town sees it and hurries.',
  },
  dunking_stool: {
    name: 'dunking_stool', label: 'Dunking Stool', category: 'town',
    footprint: [2, 2], cost: { wood: 8 }, workers: 0, terrain: 'any',
    fear: 'bad',
    description: 'Ducked in the pond as a lesson. Cruel, and cheap.',
  },
  stretching_rack: {
    name: 'stretching_rack', label: 'Stretching Rack', category: 'town',
    footprint: [2, 2], cost: { wood: 10 }, workers: 0, terrain: 'any',
    fear: 'bad',
    description: 'A rack in the square. The fear factor at full stretch.',
  },
  dungeon: {
    name: 'dungeon', label: 'Dungeon', category: 'town',
    footprint: [2, 2], cost: { stone: 15 }, workers: 0, terrain: 'any',
    fear: 'bad',
    description: 'A prison under the town. Cruelty with stone walls.',
  },
  burning_stake: {
    name: 'burning_stake', label: 'Burning Stake', category: 'town',
    footprint: [1, 1], cost: { wood: 8 }, workers: 0, terrain: 'any',
    fear: 'bad',
    description: 'The stake. Maximum cruelty; the town will not forget it.',
  },

  woodcutter: {
    name: 'woodcutter', label: "Woodcutter's Hut", category: 'industry',
    footprint: [2, 2], cost: { wood: 3 }, workers: 1, terrain: 'any',
    produces: { output: 'wood', amount: 2, seconds: 9, to: 'stockpile' },
    description: 'Fells trees for wood.',
    workClip: 'chop', flammable: true,
  },
  quarry: {
    name: 'quarry', label: 'Quarry', category: 'industry',
    footprint: [3, 3], cost: { wood: 20 }, workers: 3, terrain: 'rock',
    produces: { output: 'stone', amount: 1, seconds: 12, to: 'stockpile' },
    needsHauler: true,
    description: 'Cuts stone. Must be built on rock, and needs an ox tether to move it.',
    workClip: 'mine',
  },
  ox_tether: {
    name: 'ox_tether', label: 'Ox Tether', category: 'industry',
    footprint: [2, 2], cost: { wood: 12 }, workers: 1, terrain: 'any',
    description: 'Hauls stone from quarries to the stockpile.',
  },
  iron_mine: {
    name: 'iron_mine', label: 'Iron Mine', category: 'industry',
    footprint: [3, 3], cost: { wood: 20 }, workers: 2, terrain: 'rock',
    produces: { output: 'iron', amount: 1, seconds: 16, to: 'stockpile' },
    description: 'Digs iron ore. Must be built on rock.',
    workClip: 'mine',
  },
  pitch_rig: {
    name: 'pitch_rig', label: 'Pitch Rig', category: 'industry',
    footprint: [2, 2], cost: { wood: 20 }, workers: 1, terrain: 'marsh',
    produces: { output: 'pitch', amount: 1, seconds: 16, to: 'stockpile' },
    description: 'Draws tar from a pitch marsh. Only stands on boggy ground.',
    workClip: 'dig',
  },
  fletcher: {
    name: 'fletcher', label: "Fletcher's Workshop", category: 'industry',
    footprint: [2, 2], cost: { wood: 20 }, workers: 1, terrain: 'any',
    workClip: 'chop',
    recipes: [
      { label: 'Bows', production: {
        output: 'bows', amount: 1, seconds: 12, inputs: { wood: 2 }, to: 'armoury',
      } },
      { label: 'Crossbows', production: {
        output: 'crossbows', amount: 1, seconds: 16, inputs: { wood: 2, iron: 1 }, to: 'armoury',
      } },
    ],
    description: 'Cuts bows or crossbows from wood. Switch the product in Workshops.',
    flammable: true,
  },
  poleturner: {
    name: 'poleturner', label: "Poleturner's Workshop", category: 'industry',
    footprint: [2, 2], cost: { wood: 20 }, workers: 1, terrain: 'any',
    workClip: 'chop', flammable: true,
    recipes: [
      { label: 'Spears', production: {
        output: 'spears', amount: 1, seconds: 12, inputs: { wood: 2 }, to: 'armoury',
      } },
      { label: 'Pikes', production: {
        output: 'pikes', amount: 1, seconds: 16, inputs: { wood: 2, iron: 1 }, to: 'armoury',
      } },
    ],
    description: 'Turns spears or pikes. Switch the product in Workshops.',
  },
  blacksmith: {
    name: 'blacksmith', label: 'Blacksmith', category: 'industry',
    footprint: [2, 2], cost: { wood: 20, iron: 5 }, workers: 1, terrain: 'any',
    workClip: 'mine', flammable: true,
    recipes: [
      { label: 'Maces', production: {
        output: 'maces', amount: 1, seconds: 14, inputs: { iron: 1 }, to: 'armoury',
      } },
      { label: 'Swords', production: {
        output: 'swords', amount: 1, seconds: 16, inputs: { iron: 1 }, to: 'armoury',
      } },
    ],
    description: 'Forges maces or swords from iron. Switch the product in Workshops.',
  },
  tanner: {
    name: 'tanner', label: "Tanner's Workshop", category: 'industry',
    footprint: [2, 2], cost: { wood: 15 }, workers: 1, terrain: 'any',
    workClip: 'dig', flammable: true,
    produces: { output: 'leather', amount: 1, seconds: 14, inputs: { cows: 1 }, to: 'armoury' },
    description: 'Cures leather from dairy cows. No cows, no leather — cheese or hides, not both for free.',
  },
  armourer: {
    name: 'armourer', label: "Armourer's Workshop", category: 'industry',
    footprint: [2, 2], cost: { wood: 20, stone: 10 }, workers: 1, terrain: 'any',
    workClip: 'mine', flammable: true,
    produces: {
      output: 'armour', amount: 1, seconds: 18, inputs: { iron: 1 }, to: 'armoury',
    },
    description: 'Beats iron into metal armour.',
  },

  wheat_farm: {
    name: 'wheat_farm', label: 'Wheat Farm', category: 'farm',
    footprint: [3, 3], cost: { wood: 20 }, workers: 1, terrain: 'green',
    produces: { output: 'wheat', amount: 2, seconds: 13, to: 'stockpile' },
    description: 'Grows wheat. Needs green land.',
    workClip: 'dig', flammable: true,
  },
  apple_orchard: {
    name: 'apple_orchard', label: 'Apple Orchard', category: 'farm',
    footprint: [3, 3], cost: { wood: 15 }, workers: 1, terrain: 'green',
    produces: { output: 'apples', amount: 3, seconds: 13, to: 'granary' },
    description: 'Grows apples. Needs green land.',
    workClip: 'dig', flammable: true,
  },
  dairy_farm: {
    name: 'dairy_farm', label: 'Dairy Farm', category: 'farm',
    footprint: [3, 3], cost: { wood: 20 }, workers: 1, terrain: 'green',
    produces: {
      output: 'cheese', amount: 2, seconds: 15, to: 'granary',
      also: { output: 'cows', amount: 1 },
    },
    description: 'Keeps cows for cheese. Surplus beasts go to the stockpile for the tanner.',
    workClip: 'dig', flammable: true,
  },
  pig_farm: {
    name: 'pig_farm', label: 'Pig Farm', category: 'farm',
    footprint: [3, 3], cost: { wood: 20 }, workers: 1, terrain: 'green',
    produces: { output: 'pigs', amount: 1, seconds: 18, to: 'stockpile' },
    workClip: 'dig', flammable: true,
    description: 'Raises pigs. Needs green land.',
  },
  slaughterhouse: {
    name: 'slaughterhouse', label: 'Slaughterhouse', category: 'food',
    footprint: [2, 2], cost: { wood: 20 }, workers: 1, terrain: 'any',
    produces: {
      output: 'meat', amount: 4, seconds: 12,
      inputs: { pigs: 1 }, to: 'granary',
    },
    workClip: 'chop', flammable: true,
    description: 'Butchers pigs into meat.',
  },

  hunter: {
    name: 'hunter', label: "Hunter's Hut", category: 'farm',
    footprint: [2, 2], cost: { wood: 20 }, workers: 1, terrain: 'any',
    produces: { output: 'meat', amount: 2, seconds: 16, to: 'granary' },
    workClip: 'chop', flammable: true,
    description: 'Hunts gazelle on the open land. Needs no green ground.',
  },
  depot: {
    name: 'depot', label: 'Storehouse', category: 'industry',
    footprint: [2, 2], cost: { wood: 15 }, workers: 1, terrain: 'any',
    relay: DEPOT_CAPACITY,
    description: 'A drop-off out at the workings. Producers unload here and go '
               + 'straight back to work; its carrier takes the load on.',
  },
  fishery: {
    name: 'fishery', label: "Fisherman's Hut", category: 'farm',
    footprint: [2, 2], cost: { wood: 20 }, workers: 1, terrain: 'any',
    needsWater: true,
    produces: { output: 'fish', amount: 2, seconds: 15, to: 'granary' },
    workClip: 'chop',
    description: 'Works the water for fish. Must be built on a shore.',
  },
  hops_farm: {
    name: 'hops_farm', label: 'Hops Farm', category: 'farm',
    footprint: [3, 3], cost: { wood: 20 }, workers: 1, terrain: 'green',
    produces: { output: 'hops', amount: 2, seconds: 14, to: 'stockpile' },
    workClip: 'dig', flammable: true,
    description: 'Grows hops for brewing. Needs green land.',
  },
  brewery: {
    name: 'brewery', label: 'Brewery', category: 'food',
    footprint: [3, 3], cost: { wood: 25 }, workers: 1, terrain: 'any',
    produces: {
      output: 'ale', amount: 2, seconds: 12,
      inputs: { hops: 2 }, to: 'stockpile',
    },
    workClip: 'dig', flammable: true,
    description: 'Brews hops into ale.',
  },
  inn: {
    name: 'inn', label: 'Inn', category: 'food',
    footprint: [3, 3], cost: { wood: 30 }, workers: 1, terrain: 'any',
    stocks: { resource: 'ale', capacity: 12, batch: 4 },
    flammable: true,
    description: 'Serves ale. Its drayman fetches barrels from the stockpile.',
  },

  mill: {
    name: 'mill', label: 'Mill', category: 'food',
    footprint: [3, 3], cost: { wood: 25 }, workers: 1, terrain: 'any',
    produces: {
      output: 'flour', amount: 2, seconds: 11,
      inputs: { wheat: 2 }, to: 'stockpile',
    },
    description: 'Grinds wheat into flour.',
    workClip: 'dig', flammable: true,
  },
  bakery: {
    name: 'bakery', label: 'Bakery', category: 'food',
    footprint: [2, 2], cost: { wood: 20 }, workers: 1, terrain: 'any',
    produces: {
      output: 'bread', amount: 4, seconds: 9,
      inputs: { flour: 2 }, to: 'granary',
    },
    description: 'Bakes flour into bread. Two loaves per sack.',
    workClip: 'dig', flammable: true,
  },
};

/** Buildings offered in the build menu, in the order they appear. */
export const BUILD_MENU: { category: Category; label: string; items: string[] }[] = [
  { category: 'castle', label: 'Castle',
    items: ['wall', 'stairs', 'gatehouse', 'drawbridge',
            'tower', 'lookout_tower', 'round_tower', 'perimeter_turret',
            'moat', 'pitch_ditch', 'killing_pit', 'oil_pot', 'water_pot',
            'barracks', 'mercenary_post', 'siege_camp',
            'engineers_guild', 'tunnelers_guild', 'stables', 'dog_cage'] },
  { category: 'castle', label: 'Stores', items: ['stockpile', 'granary', 'armoury'] },
  { category: 'town', label: 'Town',
    items: ['hovel', 'market', 'chapel', 'church', 'cathedral',
            'well', 'apothecary',
            'garden', 'statue', 'maypole', 'dancing_bear', 'pond', 'shrine',
            'gallows', 'stocks', 'gibbet', 'dunking_stool', 'stretching_rack',
            'dungeon', 'burning_stake'] },
  { category: 'industry', label: 'Industry',
    items: ['woodcutter', 'quarry', 'ox_tether', 'iron_mine', 'pitch_rig', 'depot', 'oil_smelter',
            'fletcher', 'poleturner', 'blacksmith', 'tanner', 'armourer'] },
  { category: 'farm', label: 'Farms',
    items: ['wheat_farm', 'apple_orchard', 'dairy_farm', 'pig_farm', 'hunter',
            'fishery', 'hops_farm'] },
  { category: 'food', label: 'Food & Ale',
    items: ['mill', 'bakery', 'slaughterhouse', 'brewery', 'inn'] },
];

/**
 * What a workshop is currently making.
 *
 * Recipes win over `produces` so a fletcher set to crossbows is not also a
 * bowyer. Buildings without recipes fall through to the single product.
 */
export function currentProduction(
  b: { def: BuildingDef; recipe?: number },
): Production | undefined {
  const rec = b.def.recipes;
  if (rec && rec.length > 0) {
    const i = ((b.recipe ?? 0) % rec.length + rec.length) % rec.length;
    return rec[i].production;
  }
  return b.def.produces;
}

/**
 * A standing order per good. Buy and sell are INDEPENDENT, as in Stronghold:
 * "buy below 30, sell above 100" leaves a band between the two where nothing
 * happens, which is what makes the feature set-and-forget.
 */
export interface TradeOrder {
  buyOn: boolean;
  buyLevel: number;
  sellOn: boolean;
  sellLevel: number;
}

/**
 * Units of ONE good a single stockpile square holds.
 *
 * Nine storable goods against nine starting squares is deliberate: a settlement
 * that opens every production chain runs out of yard and has to paint more,
 * which is the whole reason the stockpile is expandable.
 */
export const STOCKPILE_TILE_CAPACITY = 50;

/**
 * Units of ONE food a single granary bay holds.
 *
 * Smaller than a stockpile square because food is spent continuously rather
 * than hoarded: the bay count is a buffer measured in minutes of eating, and
 * a big number would make the granary a thing you build once and forget.
 */
export const GRANARY_TILE_CAPACITY = 40;

/** Fill levels a square is drawn at. Must match the rendered pile sprites. */
export const STOCKPILE_LEVELS = 3;

/**
 * Which sprites a store's squares draw.
 *
 * The two stores must not look alike -- the stockpile is a flat deck you pile
 * goods on, the granary a kerbed bay you look into.
 */
export const STORE_SPRITES: Record<PaintedStore, { empty: string; prefix: string }> = {
  stockpile: { empty: 'stockpile_deck', prefix: 'pile' },
  granary: { empty: 'granary_bin', prefix: 'bin' },
};

/**
 * Which pile sprite a new good borrows until its own render exists.
 *
 * Empty once oil, cows and horses have their own piles.
 */
export const PILE_SPRITE: Partial<Record<Resource, Resource>> = {};

/**
 * Weapons one armoury building will take, all types together.
 *
 * Eighty is a real army -- fifty spearmen and a score of swords -- and a
 * second armoury is the tell that you are going to war rather than garrisoning.
 */
export const ARMOURY_CAPACITY = 80;

/** The two levels must not meet, or the orders churn and bleed the spread. */
export const TRADE_MIN_BAND = 5;

/** How often standing trade orders are settled, and how much moves each time. */
export const TRADE_INTERVAL = 2.0;
export const TRADE_BATCH = 4;

/** Market prices: [buyFromMarket, sellToMarket]. The spread is the market's cut. */
export const PRICES: Partial<Record<Resource, [number, number]>> = {
  wood:   [10, 6],
  stone:  [16, 10],
  iron:   [42, 28],
  pitch:  [38, 25],
  wheat:  [26, 16],
  flour:  [32, 20],
  hops:   [24, 15],
  ale:    [44, 28],
  pigs:   [30, 19],
  meat:   [28, 17],
  bread:  [18, 11],
  cheese: [26, 16],
  apples: [17, 10],
  fish:   [22, 13],
  oil:    [48, 30],
  cows:   [36, 22],
  horses: [80, 50],
};

// --- population and popularity --------------------------------------------

export const RATION_LEVELS = ['none', 'half', 'normal', 'extra'] as const;
export type RationLevel = typeof RATION_LEVELS[number];

/** Food eaten per peasant per minute, and what it does to popularity. */
export const RATIONS: Record<RationLevel, { rate: number; popularity: number; label: string }> = {
  none:   { rate: 0.0,  popularity: -32, label: 'No rations' },
  half:   { rate: 0.25, popularity: -8,  label: 'Half rations' },
  normal: { rate: 0.5,  popularity: 0,   label: 'Normal rations' },
  extra:  { rate: 0.75, popularity: 12,  label: 'Extra rations' },
};

/** Tax settings: gold per peasant per minute, and the popularity cost. */
export const TAX_LEVELS = [
  { label: 'No taxes',   gold: 0.0,  popularity: 1 },
  { label: 'Low taxes',  gold: 0.30, popularity: -6 },
  { label: 'Fair taxes', gold: 0.60, popularity: -14 },
  { label: 'High taxes', gold: 1.00, popularity: -26 },
] as const;

// --- ale ------------------------------------------------------------------
// Ale is the other happiness lever, and the interesting one: unlike food it is
// optional, so it is a genuine choice about where the labour goes.

/** People one inn can serve. */
export const INN_CAPACITY = 20;
/**
 * Ale drunk per served person per minute.
 *
 * Tuned so ale is a real investment rather than a freebie. At 0.05 a single
 * brewery supplied 80 drinkers, which bought +10 popularity for a fraction of
 * what feeding those people costs. At 0.12 a fully-served town of 40 needs
 * roughly one hops farm and one brewery, which is a fair trade for the bonus.
 */
export const ALE_PER_PERSON_PER_MIN = 0.12;
/** Popularity at full coverage of the population. */
export const ALE_POPULARITY_MAX = 10;

/**
 * Eating a variety of foods pleases people, as in the original.
 * Indexed by how many DIFFERENT foods are in the granary, so the array must
 * have an entry for every possible count -- adding meat made four possible,
 * fish made five.
 */
export const FOOD_VARIETY_BONUS = [0, 0, 4, 8, 12, 16];

/** People one chapel-equivalent of blessing covers. */
export const RELIGION_POPULARITY_MAX = 10;

/**
 * Popularity per point of fear score (bad buildings minus good).
 *
 * Cruel is negative happiness and faster labour; kind is the reverse. The
 * magnitude is modest on purpose: fear is a flavour, not a substitute for food.
 */
export const FEAR_POPULARITY = 2;
/** Labour speed: 0.80 at full kindness, 1.20 at full cruelty. */
export const FEAR_LABOUR_PER_POINT = 0.04;
export const FEAR_SCORE_MAX = 5;

/** Tiles a well will drown a fire in. */
export const WELL_RADIUS = 4.5;
/** Water pots are smaller, and sit on the wall-walk. */
export const WATER_POT_RADIUS = 3.2;
/** Damage a killing pit deals per second to enemies standing on it. */
export const PIT_DPS = 10;

/** Oil a pot dumps on one pour, and how long until it can pour again. */
export const OIL_PER_DUMP = 1;
export const OIL_DUMP_COOLDOWN = 7;
export const OIL_DUMP_RANGE = 2.4;
export const OIL_DUMP_DPS = 28;
/** Instant scald when the pot tips, on top of the fire it leaves. */
export const OIL_DUMP_HIT = 18;
/** An engineer has to stand this close to operate the pot. */
export const OIL_CREW_RANGE = 2.2;
export const OIL_DUMP_SECONDS = 3.2;

/** A wooden building on fire. */
export const BUILDING_FIRE_SECONDS = 18;
export const BUILDING_FIRE_DPS = 7;
export const BUILDING_FIRE_SPREAD = 2.8;
/** Chance per hovel per minute of a random house fire. */
export const HOUSE_FIRE_PER_MIN = 0.02;

/** Seconds an idle peasant spends on one moat tile. */
export const MOAT_DIG_SECONDS = 5.5;
/** Cap simultaneous diggers so a long ditch does not empty the campfire. */
export const MAX_MOAT_DIGGERS = 8;
/** Peasants with buckets sent to a burning building. */
export const MAX_FIREFIGHTERS = 6;
/** Seconds of work at a burning building to drown the fire. */
export const DOUSE_SECONDS = 3.5;

/**
 * How much punishment a building takes.
 *
 * Footprint-scaled by default: a hovel should not stand as long as a keep just
 * because nobody remembered to give it a number.
 */
/**
 * Height of a building's walkway, in tiles, for troops posted on it.
 *
 * Taken straight from the Blender models: a wall's body is 0.92 with the
 * merlons above it, a tower's deck sits at 1.55 + 0.10, a gatehouse's at
 * 1.30 + 0.11. Anything not listed here cannot be manned.
 */
export const GARRISON_HEIGHT: Record<string, number> = {
  wall: 0.92,
  stairs: 0.92,
  tower: 1.65,
  lookout_tower: 1.65,
  round_tower: 1.90,
  perimeter_turret: 1.40,
  gatehouse: 1.41,
  keep: 1.85,
};

/** Extra reach a man gains from standing on a wall. */
export const GARRISON_RANGE_BONUS = 2.5;

/**
 * Reach at which an attacker counts as ranged.
 *
 * Melee cannot touch a man on a wall -- that is the entire point of the wall --
 * so a target that is posted is invisible to anything swinging below this.
 */
export const RANGED_THRESHOLD = 3.0;

/** What flies when this troop looses. Null is a melee swing, instant. */
export function missileOf(type: string): 'arrow' | 'bolt' | 'stone' | null {
  const def = SOLDIER_TYPES[type];
  if (!def || def.range < RANGED_THRESHOLD) return null;
  if (def.siege) return 'stone';
  if (type === 'slinger') return 'stone';
  if (type.includes('crossbow') || type.includes('ballista')) return 'bolt';
  if (type === 'fire_thrower') return 'stone';
  return 'arrow';
}

export function canGarrison(name: string): boolean {
  return GARRISON_HEIGHT[name] !== undefined;
}

/**
 * Does this footprint block walking?
 *
 * A gate is a hole while open and a wall while shut. Everything else uses
 * `walkable` as a static fact.
 */
export function blocksPath(def: BuildingDef, open = true): boolean {
  if (def.gate) return !open;
  return !def.walkable;
}

/** Timber catches; stone, earth and water do not. */
export function isFlammable(name: string): boolean {
  const def = BUILDINGS[name];
  if (!def) return false;
  if (def.flammable !== undefined) return def.flammable;
  return (def.cost.wood ?? 0) > (def.cost.stone ?? 0);
}

/** Stone to restore a damaged building, scaled by how much is missing. */
export function repairStone(def: BuildingDef, hp: number): number {
  const max = buildingHp(def);
  const missing = max - hp;
  if (missing <= 0) return 0;
  const base = def.cost.stone ?? Math.max(1, Math.ceil((def.cost.wood ?? 4) / 4));
  return Math.max(1, Math.ceil(base * (missing / max)));
}

/** Half the remaining value, floored per good. */
export function refundFor(def: BuildingDef, hp: number): Partial<Record<Resource, number>> {
  const max = buildingHp(def);
  const frac = 0.5 * Math.max(0, Math.min(1, hp / max));
  const out: Partial<Record<Resource, number>> = {};
  for (const [r, n] of Object.entries(def.cost)) {
    const give = Math.floor((n ?? 0) * frac);
    if (give > 0) out[r as Resource] = give;
  }
  return out;
}

/**
 * How fast a unit crosses a pitch marsh, as a fraction of its normal pace.
 *
 * Wheels fare far worse than boots: a catapult dragged into a bog is close to
 * stuck, which is the whole strategic point. A marsh across your approach means
 * siege has to go the long way round, or you take the ground you are given.
 */
/**
 * Burning pitch.
 *
 * Lethal but escapable: 14 a second kills a spearman in three and a swordsman
 * in seven, so a column caught in it dies unless it keeps moving -- which is
 * the decision the mechanic is there to create. It burns friend and foe alike;
 * fire does not check banners, and knowing that is what makes the timing hard.
 */
export const BURN_SECONDS = 12;
export const BURN_RADIUS = 1.6;
export const BURN_DPS = 14;
/** How close an enemy must be to a ditch before lighting it is worth doing. */
export const IGNITE_RADIUS = 1.3;

export const MARSH_SPEED_FOOT = 0.48;
export const MARSH_SPEED_SIEGE = 0.26;
/** Wading a moat. Siege engines barely move -- that is the point of digging one. */
export const MOAT_SPEED_FOOT = 0.38;
export const MOAT_SPEED_SIEGE = 0.10;

export function buildingHp(def: BuildingDef): number {
  if (def.hp !== undefined) return def.hp;
  const [w, d] = def.footprint;
  return Math.round(70 * w * d);
}

export interface SoldierType {
  name: string;
  label: string;
  /** Gold per recruit. */
  gold: number;
  /** Goods per recruit, on top of the gold. */
  cost: Partial<Record<Resource, number>>;
  hp: number;
  /** Tiles per second. */
  speed: number;
  damage: number;
  /** Tiles. Melee sits just under 1 so it reads as contact. */
  range: number;
  /** Seconds between blows. */
  cooldown: number;
  /**
   * A machine, not a man.
   *
   * Siege engines ignore enemy soldiers entirely and only ever attack
   * buildings -- which is what makes them worth their price and worth
   * escorting, since they cannot defend themselves at all.
   */
  siege?: boolean;
  /**
   * A tower engine: mangonel or ballista. Can be posted on a tower, unlike
   * a ram.
   */
  towerEngine?: boolean;
  /** Climbs enemy walls without stairs (assassin, ladderman). */
  climb?: boolean;
  /** Plants a ladder so allied melee can fight men on that wall. */
  ladder?: boolean;
  /** Nearby friendlies take half damage. */
  shield?: boolean;
  /** Undermines walls: siege damage from the guild, not the camp. */
  tunnel?: boolean;
  /** Lets allied infantry climb an adjacent enemy wall. */
  siegeTower?: boolean;
  /** Lights wooden buildings. */
  ignite?: boolean;
  /** The lord himself. Killing him ends that side. */
  lord?: boolean;
  /** Released from a dog cage, not recruited. */
  dog?: boolean;
  /** Which building must exist to buy this. */
  from: 'barracks' | 'siege_camp' | 'mercenary_post'
      | 'engineers_guild' | 'tunnelers_guild' | 'keep' | 'dog_cage';
  description: string;
}

/**
 * Which unit sprites a soldier type borrows.
 *
 * New troops ship on the existing bodies until their own kit is rendered:
 * a maceman that looks like a swordsman is still a maceman in the sim.
 */
export const UNIT_SPRITE: Record<string, string> = {
  maceman: 'swordsman',
  pikeman: 'spearman',
  crossbowman: 'archer',
  knight: 'swordsman',
  slave: 'spearman',
  slinger: 'archer',
  assassin: 'swordsman',
  arabian_swordsman: 'swordsman',
  horse_archer: 'archer',
  fire_thrower: 'archer',
  trebuchet: 'catapult',
  fire_ballista: 'catapult',
  engineer: 'spearman',
  ladderman: 'spearman',
  tunneler: 'spearman',
  portable_shield: 'ram',
  siege_tower: 'ram',
  mangonel: 'catapult',
  ballista: 'catapult',
  lord: 'swordsman',
  war_dog: 'spearman',
};

export function unitSprite(type: string): string {
  return UNIT_SPRITE[type] ?? type;
}

/**
 * Per-type colour so borrowed bodies still read as different troops.
 *
 * Knights, assassins and engineers share a mesh until their own kit is
 * rendered; a tint is the difference the player can see from the walls.
 */
export const UNIT_TINT: Partial<Record<string, [number, number, number]>> = {
  maceman: [1.35, 1.05, 0.70],
  pikeman: [0.80, 1.10, 0.95],
  crossbowman: [0.85, 0.90, 1.20],
  knight: [1.25, 1.15, 0.55],
  slave: [1.15, 0.95, 0.70],
  slinger: [1.20, 1.10, 0.80],
  assassin: [0.55, 0.55, 0.60],
  arabian_swordsman: [1.40, 1.05, 0.55],
  horse_archer: [1.15, 0.85, 0.55],
  fire_thrower: [1.45, 0.70, 0.40],
  trebuchet: [0.85, 0.80, 0.70],
  fire_ballista: [1.35, 0.75, 0.45],
  engineer: [0.75, 1.05, 0.70],
  ladderman: [1.10, 0.95, 0.55],
  tunneler: [0.70, 0.60, 0.45],
  portable_shield: [0.90, 0.95, 1.15],
  siege_tower: [0.85, 0.75, 0.55],
  mangonel: [0.80, 0.85, 0.70],
  ballista: [0.75, 0.80, 0.95],
  lord: [1.45, 1.25, 0.55],
  war_dog: [0.85, 0.65, 0.45],
};

/**
 * Drawn size vs the borrowed body. Atlas space cannot hold a second copy of
 * every clip, so a lord that stands taller and a dog that runs smaller are
 * how those troops read as themselves until Blender renders unique kit.
 */
export const UNIT_SCALE: Partial<Record<string, number>> = {
  lord: 1.18,
  knight: 1.12,
  war_dog: 0.58,
  assassin: 0.90,
  slave: 0.92,
  pikeman: 1.08,
  siege_tower: 1.32,
  portable_shield: 1.12,
  trebuchet: 1.18,
  ram: 1.05,
};

/**
 * Small overlay drawn on a borrowed body so the troop reads as itself.
 *
 * Atlas space cannot hold a second copy of every walk/attack clip, so a
 * knight gets a horse, a lord a banner, a pikeman a long pike — unique
 * sprites where a full kit will not pack.
 */
export const UNIT_KIT: Partial<Record<string, string>> = {
  knight: 'kit_horse',
  horse_archer: 'kit_horse',
  lord: 'kit_banner',
  war_dog: 'kit_dog',
  pikeman: 'kit_pike',
  maceman: 'kit_mace',
  crossbowman: 'kit_crossbow',
  assassin: 'kit_cape',
  portable_shield: 'kit_shield',
  arabian_swordsman: 'kit_cape',
};

/**
 * Engines assembled in the field by selected engineers, Crusader-style.
 *
 * The siege camp can still stamp one out as a shortcut; the guild's men
 * become the crew. `crew` is how many engineers the job consumes.
 */
export const ASSEMBLE: Record<string, { crew: number; seconds: number }> = {
  portable_shield: { crew: 1, seconds: 6 },
  catapult: { crew: 1, seconds: 10 },
  ballista: { crew: 1, seconds: 9 },
  fire_ballista: { crew: 1, seconds: 10 },
  mangonel: { crew: 2, seconds: 12 },
  ram: { crew: 4, seconds: 14 },
  siege_tower: { crew: 4, seconds: 16 },
  trebuchet: { crew: 3, seconds: 22 },
};

export const ASSEMBLE_ORDER = [
  'portable_shield', 'catapult', 'ballista', 'fire_ballista',
  'mangonel', 'ram', 'siege_tower', 'trebuchet',
] as const;

/** Tiles per second a missile covers. A 6-tile shot lands in about half a second. */
export const MISSILE_SPEED = 14;
export const MISSILE_SPEED_STONE = 9;

export const SOLDIER_TYPES: Record<string, SoldierType> = {
  spearman: {
    name: 'spearman', from: 'barracks', label: 'Spearman', gold: 8, cost: { spears: 1 },
    hp: 40, speed: 1.5, damage: 6, range: 0.9, cooldown: 1.2,
    description: 'Cheap and quick. Needs a spear from the armoury.',
  },
  archer: {
    name: 'archer', from: 'barracks', label: 'Archer', gold: 12, cost: { bows: 1 },
    hp: 26, speed: 1.6, damage: 5, range: 6.5, cooldown: 1.6,
    description: 'Shoots at range. Needs a bow.',
  },
  maceman: {
    name: 'maceman', from: 'barracks', label: 'Maceman', gold: 20,
    cost: { maces: 1, leather: 1 },
    hp: 55, speed: 1.55, damage: 9, range: 0.9, cooldown: 1.15,
    description: 'Fast and brutal. Mace and leather from the armoury.',
  },
  crossbowman: {
    name: 'crossbowman', from: 'barracks', label: 'Crossbowman', gold: 20,
    cost: { crossbows: 1, leather: 1 },
    hp: 34, speed: 1.35, damage: 8, range: 7.0, cooldown: 2.2,
    description: 'Slow, punching shots. Crossbow and leather.',
  },
  pikeman: {
    name: 'pikeman', from: 'barracks', label: 'Pikeman', gold: 20,
    cost: { pikes: 1, armour: 1 },
    hp: 80, speed: 1.05, damage: 10, range: 1.15, cooldown: 1.5,
    description: 'Armoured reach. Holds a gate against cavalry.',
  },
  swordsman: {
    name: 'swordsman', from: 'barracks', label: 'Swordsman', gold: 40,
    cost: { swords: 1, armour: 1 },
    hp: 95, speed: 1.15, damage: 13, range: 0.9, cooldown: 1.5,
    description: 'Armoured and slow. Sword and metal armour.',
  },
  knight: {
    name: 'knight', from: 'barracks', label: 'Knight', gold: 100,
    cost: { swords: 1, armour: 1, horses: 1 },
    hp: 110, speed: 2.05, damage: 14, range: 0.95, cooldown: 1.35,
    description: 'Mounted. Needs a sword, armour, and a horse from the stables.',
  },
  slave: {
    name: 'slave', from: 'mercenary_post', label: 'Slave', gold: 5, cost: {},
    hp: 18, speed: 1.85, damage: 4, range: 0.9, cooldown: 1.0, ignite: true,
    description: 'Cheap fodder who will torch a wooden building they reach.',
  },
  slinger: {
    name: 'slinger', from: 'mercenary_post', label: 'Slinger', gold: 12, cost: {},
    hp: 22, speed: 1.65, damage: 4, range: 5.0, cooldown: 1.4,
    description: 'A poor man\'s archer. Gold only.',
  },
  assassin: {
    name: 'assassin', from: 'mercenary_post', label: 'Assassin', gold: 60, cost: {},
    hp: 48, speed: 2.0, damage: 16, range: 0.9, cooldown: 1.1, climb: true,
    description: 'Climbs enemy walls. Fast and lethal in a duel. Gold only.',
  },
  arabian_swordsman: {
    name: 'arabian_swordsman', from: 'mercenary_post', label: 'Arabian Swordsman',
    gold: 80, cost: {},
    hp: 88, speed: 1.3, damage: 12, range: 0.9, cooldown: 1.4,
    description: 'Heavy infantry hired outright. No drain on the armoury.',
  },
  horse_archer: {
    name: 'horse_archer', from: 'mercenary_post', label: 'Horse Archer', gold: 80, cost: {},
    hp: 40, speed: 2.15, damage: 6, range: 6.2, cooldown: 1.5,
    description: 'Ranged and mounted. Kites melee to death.',
  },
  fire_thrower: {
    name: 'fire_thrower', from: 'mercenary_post', label: 'Fire Thrower', gold: 50, cost: {},
    hp: 30, speed: 1.35, damage: 14, range: 3.2, cooldown: 1.8, ignite: true,
    description: 'Hurls pots of pitch. Sets wooden buildings alight.',
  },
};

/**
 * Siege engines. Slow, defenceless, and the only thing that brings a wall down.
 *
 * Priced well above troops on purpose: a catapult is the answer to "how do I
 * ever beat the lord", and it should cost a real part of an economy rather than
 * being another unit in the queue.
 */
export const SIEGE_TYPES: Record<string, SoldierType> = {
  ram: {
    name: 'ram', from: 'siege_camp', label: 'Battering Ram', gold: 120,
    cost: { wood: 25 },
    hp: 170, speed: 0.55, damage: 22, range: 1.7, cooldown: 2.4, siege: true,
    description: 'Tough and short-ranged. Walk it up to a wall and it comes down.',
  },
  catapult: {
    name: 'catapult', from: 'siege_camp', label: 'Catapult', gold: 200,
    cost: { wood: 30, iron: 10 },
    hp: 85, speed: 0.45, damage: 30, range: 7.5, cooldown: 3.4, siege: true,
    description: 'Breaks stone from well out of reach. Fragile — keep men round it.',
  },
  trebuchet: {
    name: 'trebuchet', from: 'siege_camp', label: 'Trebuchet', gold: 280,
    cost: { wood: 40, iron: 15 },
    hp: 95, speed: 0.32, damage: 48, range: 10.5, cooldown: 4.8, siege: true,
    description: 'The long arm. Breaks a keep from well outside archer shot.',
  },
  fire_ballista: {
    name: 'fire_ballista', from: 'siege_camp', label: 'Fire Ballista', gold: 180,
    cost: { wood: 25, iron: 8 },
    hp: 70, speed: 0.50, damage: 16, range: 8.0, cooldown: 2.6,
    description: 'A bolt-thrower. Shoots men, not walls.',
  },
};

export const ENGINEER_TYPES: Record<string, SoldierType> = {
  engineer: {
    name: 'engineer', from: 'engineers_guild', label: 'Engineer', gold: 30, cost: {},
    hp: 28, speed: 1.4, damage: 4, range: 0.9, cooldown: 1.3,
    description: 'Assembles siege engines in the field and mans oil pots. Soft in a fight.',
  },
  ladderman: {
    name: 'ladderman', from: 'engineers_guild', label: 'Ladderman', gold: 16, cost: { wood: 4 },
    hp: 24, speed: 1.45, damage: 3, range: 0.9, cooldown: 1.4,
    climb: true, ladder: true,
    description: 'Plants a ladder. Allied melee can then fight men on that wall.',
  },
  portable_shield: {
    name: 'portable_shield', from: 'engineers_guild', label: 'Portable Shield', gold: 40,
    cost: { wood: 8 },
    hp: 140, speed: 0.7, damage: 0, range: 0.5, cooldown: 2, shield: true,
    description: 'A walking mantlet. Nearby friends take half the blows.',
  },
  siege_tower: {
    name: 'siege_tower', from: 'engineers_guild', label: 'Siege Tower', gold: 150,
    cost: { wood: 30 },
    hp: 160, speed: 0.42, damage: 8, range: 1.6, cooldown: 3.0, siege: true, siegeTower: true,
    description: 'Pushed to a wall so your infantry can climb it.',
  },
  mangonel: {
    name: 'mangonel', from: 'engineers_guild', label: 'Mangonel', gold: 160,
    cost: { wood: 20, iron: 8 },
    hp: 70, speed: 0.48, damage: 22, range: 8.0, cooldown: 3.6, siege: true, towerEngine: true,
    description: 'A stone-thrower. Post it on a tower, or drag it into the field.',
  },
  ballista: {
    name: 'ballista', from: 'engineers_guild', label: 'Ballista', gold: 140,
    cost: { wood: 18, iron: 8 },
    hp: 65, speed: 0.50, damage: 14, range: 9.0, cooldown: 2.8, towerEngine: true,
    description: 'A bolt-thrower for a tower top. Shoots men, not walls.',
  },
};

export const TUNNELER_TYPES: Record<string, SoldierType> = {
  tunneler: {
    name: 'tunneler', from: 'tunnelers_guild', label: 'Tunneler', gold: 40, cost: {},
    hp: 36, speed: 1.15, damage: 26, range: 1.4, cooldown: 2.2, siege: true, tunnel: true,
    description: 'Digs under walls. Ignores soldiers and only works on stone.',
  },
};

export const SPECIAL_TYPES: Record<string, SoldierType> = {
  lord: {
    name: 'lord', from: 'keep', label: 'Lord', gold: 0, cost: {},
    hp: 220, speed: 1.35, damage: 18, range: 0.95, cooldown: 1.2, lord: true,
    description: 'The lord of this castle. If he falls, the castle falls.',
  },
  war_dog: {
    name: 'war_dog', from: 'dog_cage', label: 'War Dog', gold: 0, cost: {},
    hp: 22, speed: 2.4, damage: 7, range: 0.8, cooldown: 0.85, dog: true,
    description: 'Released from a cage when the enemy is close.',
  },
};

Object.assign(SOLDIER_TYPES, SIEGE_TYPES, ENGINEER_TYPES, TUNNELER_TYPES, SPECIAL_TYPES);

export const SOLDIER_ORDER = [
  'spearman', 'archer', 'maceman', 'crossbowman', 'pikeman', 'swordsman', 'knight',
  'slave', 'slinger', 'assassin', 'arabian_swordsman', 'horse_archer', 'fire_thrower',
  'ram', 'catapult', 'trebuchet', 'fire_ballista',
  'engineer', 'ladderman', 'portable_shield', 'siege_tower', 'mangonel', 'ballista',
  'tunneler',
] as const;

export type Stance = 'aggressive' | 'stand_ground' | 'defensive';
export const STANCES: Stance[] = ['aggressive', 'stand_ground', 'defensive'];
export const STANCE_LABEL: Record<Stance, string> = {
  aggressive: 'Aggressive',
  stand_ground: 'Stand ground',
  defensive: 'Defensive',
};
