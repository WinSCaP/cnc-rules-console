/**
 * Command & Conquer: Red Alert 1 (including Counterstrike & Aftermath)
 * complete section catalog, human-readable names, categories, key schemas, and tooltips.
 */

export const CATEGORIES = {
  vehicles: { id: 'vehicles', label: 'Vehicles', short: 'VEH', icon: '🛡️' },
  ships: { id: 'ships', label: 'Naval Vessels', short: 'NAV', icon: '⚓' },
  infantry: { id: 'infantry', label: 'Infantry', short: 'INF', icon: '🪖' },
  aircraft: { id: 'aircraft', label: 'Aircraft', short: 'AIR', icon: '✈️' },
  buildings: { id: 'buildings', label: 'Buildings', short: 'BLD', icon: '🏭' },
  defenses: { id: 'defenses', label: 'Defenses & Walls', short: 'DEF', icon: '🗼' },
  special: { id: 'special', label: 'Fakes, Civilians & Ants', short: 'SPC', icon: '🐜' },
};

export const OBJECT_CATALOG = {
  // Vehicles
  V2RL: { name: 'V2 Rocket Launcher', category: 'vehicles', role: 'Long-range siege rocket artillery' },
  '1TNK': { name: 'Light Tank', category: 'vehicles', role: 'Fast Allied reconnaissance tank' },
  '2TNK': { name: 'Medium Tank', category: 'vehicles', role: 'Allied main battle tank' },
  '3TNK': { name: 'Heavy Tank', category: 'vehicles', role: 'Twin-barrel Soviet main battle tank' },
  '4TNK': { name: 'Mammoth Tank', category: 'vehicles', role: 'Super-heavy twin-cannon & missile tank' },
  MRJ: { name: 'Mobile Radar Jammer', category: 'vehicles', role: 'Scrambles nearby enemy radar' },
  MGG: { name: 'Mobile Gap Generator', category: 'vehicles', role: 'Projects mobile shroud bubble' },
  ARTY: { name: 'Artillery', category: 'vehicles', role: 'Allied long-range cannon' },
  HARV: { name: 'Ore Truck (Harvester)', category: 'vehicles', role: 'Gathers ore and gems' },
  MCV: { name: 'Mobile Construction Vehicle', category: 'vehicles', role: 'Deploys into a Construction Yard' },
  JEEP: { name: 'Ranger', category: 'vehicles', role: 'Fast anti-infantry scout jeep' },
  APC: { name: 'Armored Personnel Carrier', category: 'vehicles', role: 'Armored infantry transport' },
  MNLY: { name: 'Minelayer', category: 'vehicles', role: 'Places anti-tank or anti-personnel mines' },
  TRUK: { name: 'Supply Truck', category: 'vehicles', role: 'Convoy / mission transport truck' },
  STNK: { name: 'Phase Transport', category: 'vehicles', role: 'Cloakable armored transport (Aftermath)', aftermath: true },
  CTNK: { name: 'Chrono Tank', category: 'vehicles', role: 'Teleporting missile tank (Aftermath)', aftermath: true },
  TTNK: { name: 'Tesla Tank', category: 'vehicles', role: 'Mobile Tesla coil vehicle (Aftermath)', aftermath: true },
  DTRK: { name: 'Demolition Truck', category: 'vehicles', role: 'Nuclear suicide truck (Aftermath)', aftermath: true },
  QTNK: { name: 'M.A.D. Tank', category: 'vehicles', role: 'Seismic shockwave vehicle (Aftermath)', aftermath: true },

  // Ships
  SS: { name: 'Submarine', category: 'ships', role: 'Stealth torpedo submarine' },
  MSUB: { name: 'Missile Submarine', category: 'ships', role: 'Long-range shore-bombardment sub (Aftermath)', aftermath: true },
  DD: { name: 'Destroyer', category: 'ships', role: 'Multi-role warship (AA + Anti-Sub)' },
  CA: { name: 'Cruiser', category: 'ships', role: 'Extreme-range dual 8-inch battleship' },
  LST: { name: 'Transport (LST)', category: 'ships', role: 'Amphibious vehicle & infantry carrier' },
  PT: { name: 'Gunboat', category: 'ships', role: 'Fast scout & anti-submarine boat' },
  CARR: { name: 'Helicarrier / Carrier', category: 'ships', role: 'Unused/expansion carrier unit (Aftermath)', aftermath: true },

  // Infantry
  DOG: { name: 'Attack Dog', category: 'infantry', role: 'Anti-infantry & spy detector' },
  E1: { name: 'Rifle Infantry', category: 'infantry', role: 'Standard rifle soldier' },
  E2: { name: 'Grenadier', category: 'infantry', role: 'Explosive grenade thrower' },
  E3: { name: 'Rocket Soldier', category: 'infantry', role: 'Anti-armor & anti-air infantry' },
  E4: { name: 'Flamethrower', category: 'infantry', role: 'Close-range incendiary infantry' },
  E6: { name: 'Engineer', category: 'infantry', role: 'Captures or repairs structures' },
  SPY: { name: 'Spy', category: 'infantry', role: 'Disguises and infiltrates enemy structures' },
  THF: { name: 'Thief', category: 'infantry', role: 'Steals enemy credits from refineries/silos' },
  E7: { name: 'Tanya', category: 'infantry', role: 'Elite commando with dual pistols & C4' },
  MEDI: { name: 'Medic', category: 'infantry', role: 'Heals friendly infantry' },
  MECH: { name: 'Mechanic', category: 'infantry', role: 'Repairs friendly vehicles (Aftermath)', aftermath: true },
  SHOK: { name: 'Shock Trooper', category: 'infantry', role: 'Portable Tesla infantry, uncrushable (Aftermath)', aftermath: true },
  GNRL: { name: 'General / Stavros', category: 'special', role: 'Mission VIP infantry' },
  EINSTEIN: { name: 'Prof. Einstein', category: 'special', role: 'Mission VIP scientist' },
  DELPHI: { name: 'Agent Delphi', category: 'special', role: 'Special agent VIP' },
  CHAN: { name: 'Agent Chan', category: 'special', role: 'Special agent VIP' },

  // Aircraft
  BADR: { name: 'Badger Bomber', category: 'aircraft', role: 'Drops paratroopers and parabombs' },
  U2: { name: 'Spy Plane', category: 'aircraft', role: 'High-speed recon aircraft' },
  MIG: { name: 'MiG Attack Plane', category: 'aircraft', role: 'Fast Maverick-armed Soviet jet' },
  YAK: { name: 'Yak Attack Plane', category: 'aircraft', role: 'Chain-gun anti-infantry aircraft' },
  TRAN: { name: 'Chinook Transport', category: 'aircraft', role: 'Airborne infantry transport helicopter' },
  HELI: { name: 'Longbow Helicopter', category: 'aircraft', role: 'Hellfire anti-armor attack helicopter' },
  HIND: { name: 'Hind Helicopter', category: 'aircraft', role: 'Armored Soviet gunship helicopter' },

  // Core Buildings
  FACT: { name: 'Construction Yard', category: 'buildings', role: 'Core base construction hub' },
  POWR: { name: 'Power Plant', category: 'buildings', role: 'Generates 100 power' },
  APWR: { name: 'Advanced Power Plant', category: 'buildings', role: 'Generates 200 power' },
  PROC: { name: 'Ore Refinery', category: 'buildings', role: 'Refines ore into credits (+1 Harvester)' },
  SILO: { name: 'Ore Silo', category: 'buildings', role: 'Stores extra 1500 credits' },
  BARR: { name: 'Soviet Barracks', category: 'buildings', role: 'Trains Soviet infantry' },
  TENT: { name: 'Allied Barracks (Tent)', category: 'buildings', role: 'Trains Allied infantry' },
  KENN: { name: 'Kennel', category: 'buildings', role: 'Trains Attack Dogs' },
  WEAP: { name: 'War Factory', category: 'buildings', role: 'Produces ground vehicles' },
  FIX: { name: 'Service Depot', category: 'buildings', role: 'Repairs vehicles and unlocks MCV' },
  DOME: { name: 'Radar Dome', category: 'buildings', role: 'Activates minimap radar' },
  HPAD: { name: 'Helipad', category: 'buildings', role: 'Builds & reloads helicopters' },
  AFLD: { name: 'Airfield', category: 'buildings', role: 'Builds & reloads Yak/MiG + air powers' },
  SYRD: { name: 'Naval Yard', category: 'buildings', role: 'Builds & repairs Allied vessels' },
  SPEN: { name: 'Sub Pen', category: 'buildings', role: 'Builds & repairs Soviet submarines' },
  ATEK: { name: 'Allied Tech Center', category: 'buildings', role: 'High-tech Allied research & GPS Satellite' },
  STEK: { name: 'Soviet Tech Center', category: 'buildings', role: 'High-tech Soviet research' },
  PDOX: { name: 'Chronosphere', category: 'buildings', role: 'Allied superweapon: teleports vehicles' },
  IRON: { name: 'Iron Curtain', category: 'buildings', role: 'Soviet superweapon: temporary invulnerability' },
  MSLO: { name: 'Missile Silo', category: 'buildings', role: 'Launches Nuclear Missiles' },
  GAP: { name: 'Gap Generator', category: 'buildings', role: 'Hides friendly base under shroud' },
  FCOM: { name: 'Forward Command', category: 'special', role: 'Mission Soviet command structure' },
  HOSP: { name: 'Hospital', category: 'special', role: 'Campaign tech building' },
  BIO: { name: 'Bio-Research Lab', category: 'special', role: 'Campaign tech building' },
  MISS: { name: 'Tech Center (Mission)', category: 'special', role: 'Campaign auxiliary building' },

  // Defenses & Walls
  PBOX: { name: 'Pillbox', category: 'defenses', role: 'Allied anti-infantry bunker' },
  HBOX: { name: 'Camo Pillbox', category: 'defenses', role: 'Heavier camouflaged pillbox' },
  GUN: { name: 'Turret', category: 'defenses', role: 'Allied anti-armor cannon turret' },
  AGUN: { name: 'AA Gun', category: 'defenses', role: 'Allied rapid-fire anti-aircraft turret' },
  FTUR: { name: 'Flame Tower', category: 'defenses', role: 'Soviet anti-infantry flame defense' },
  TSLA: { name: 'Tesla Coil', category: 'defenses', role: 'Soviet heavy lightning defense' },
  SAM: { name: 'SAM Site', category: 'defenses', role: 'Soviet surface-to-air missile battery' },
  SBAG: { name: 'Sandbag Wall', category: 'defenses', role: 'Light Allied barrier' },
  FENC: { name: 'Chain Link / Wire Fence', category: 'defenses', role: 'Light Soviet barrier' },
  BRIK: { name: 'Concrete Wall', category: 'defenses', role: 'Heavy defensive wall' },
  CYCL: { name: 'Chain Link Fence (Alt)', category: 'defenses', role: 'Decorative/mission fence' },
  BARB: { name: 'Barb Wire Fence', category: 'defenses', role: 'Decorative/mission fence' },
  WOOD: { name: 'Wood Fence', category: 'defenses', role: 'Decorative/mission fence' },

  // Fakes, Mines, Ants, Barrels
  FACF: { name: 'Fake Construction Yard', category: 'special', role: 'Allied decoy structure' },
  WEAF: { name: 'Fake War Factory', category: 'special', role: 'Allied decoy structure' },
  SYRF: { name: 'Fake Naval Yard', category: 'special', role: 'Allied decoy structure' },
  SPEF: { name: 'Fake Sub Pen', category: 'special', role: 'Soviet decoy structure' },
  DOMF: { name: 'Fake Radar Dome', category: 'special', role: 'Allied decoy structure' },
  MINV: { name: 'Anti-Vehicle Mine', category: 'special', role: 'Deployed by Allied Minelayer' },
  MINP: { name: 'Anti-Personnel Mine', category: 'special', role: 'Deployed by Soviet Minelayer' },
  BARL: { name: 'Explosive Barrel', category: 'special', role: 'Map explosive prop' },
  BRL3: { name: 'Barrel Cluster', category: 'special', role: 'Map explosive prop' },
  ANT1: { name: 'Warrior Ant', category: 'special', role: 'Counterstrike secret mission unit' },
  ANT2: { name: 'Fire Ant', category: 'special', role: 'Counterstrike secret mission unit' },
  ANT3: { name: 'Scout Ant', category: 'special', role: 'Counterstrike secret mission unit' },
  QUEE: { name: 'Queen Ant', category: 'special', role: 'Counterstrike secret mission boss' },
  LAR1: { name: 'Ant Larva', category: 'special', role: 'Counterstrike secret mission prop' },
  LAR2: { name: 'Ant Larvae', category: 'special', role: 'Counterstrike secret mission prop' },
};

// Populate civilians C1..C10 and V01..V37 dynamically
for (let i = 1; i <= 10; i++) {
  OBJECT_CATALOG[`C${i}`] = {
    name: `Civilian ${i}`,
    category: 'special',
    role: 'Civilian infantry',
  };
}
for (let i = 1; i <= 37; i++) {
  const code = `V${String(i).padStart(2, '0')}`;
  OBJECT_CATALOG[code] = {
    name: `Civilian Structure ${code}`,
    category: 'special',
    role: 'Map village/civilian building',
  };
}

export const COUNTRY_SECTIONS = [
  'England',
  'Germany',
  'France',
  'Ukraine',
  'USSR',
  'Greece',
  'Turkey',
  'Spain',
];

export const COUNTRY_SIDES = {
  England: 'allies',
  Germany: 'allies',
  France: 'allies',
  Greece: 'allies',
  Turkey: 'allies',
  Spain: 'allies',
  USSR: 'soviet',
  Ukraine: 'soviet',
};

export const DIFFICULTY_SECTIONS = ['Easy', 'Normal', 'Difficult'];

export const TERRAIN_SECTIONS = [
  'Clear',
  'Rough',
  'Road',
  'Water',
  'Rock',
  'Wall',
  'Ore',
  'Beach',
  'River',
];

export const MISSION_SECTIONS = [
  'Sleep',
  'Harmless',
  'Sticky',
  'Attack',
  'Move',
  'QMove',
  'Retreat',
  'Guard',
  'Enter',
  'Capture',
  'Harvest',
  'Area Guard',
  'Return',
  'Stop',
  'Ambush',
  'Hunt',
  'Unload',
  'Sabotage',
  'Construction',
  'Selling',
  'Repair',
  'Rescue',
  'Missile',
];

export const SYSTEM_SECTIONS = new Set([
  'General',
  'Aftermath',
  'ThemeControl',
  'MultiplayerDefaults',
  'Recharge',
  'Maximums',
  'AI',
  'IQ',
  'Powerups',
  'Tutorial',
  ...COUNTRY_SECTIONS,
  ...DIFFICULTY_SECTIONS,
  ...TERRAIN_SECTIONS,
  ...MISSION_SECTIONS,
]);

export const ARMOR_TYPES = ['none', 'wood', 'light', 'heavy', 'concrete'];
export const ARMOR_LABELS = {
  none: 'None (Infantry)',
  wood: 'Wood (Buildings)',
  light: 'Light Armor',
  heavy: 'Heavy Armor',
  concrete: 'Concrete',
};

export const EXPLOSION_TYPES = [
  { value: '0', label: '0 - None' },
  { value: '1', label: '1 - Piff (Bullet)' },
  { value: '2', label: '2 - Piffs (MG)' },
  { value: '3', label: '3 - Fire (Napalm)' },
  { value: '4', label: '4 - Frags (AP)' },
  { value: '5', label: '5 - Pops (HE)' },
  { value: '6', label: '6 - Nuke' },
];

export const INF_DEATH_TYPES = [
  { value: '0', label: '0 - Instant Die' },
  { value: '1', label: '1 - Twirl Die' },
  { value: '2', label: '2 - Explodes' },
  { value: '3', label: '3 - Flying Death' },
  { value: '4', label: '4 - Burn Death' },
  { value: '5', label: '5 - Electro' },
];

export const UNIT_KEY_META = {
  // Core
  Owner: { group: 'Identity & Build', type: 'owner', desc: 'Sides allowed to build this object (allies, soviet, or both).' },
  Prerequisite: { group: 'Identity & Build', type: 'prereq', desc: 'Comma-separated building codes required before manufacturing.' },
  Cost: { group: 'Identity & Build', type: 'number', min: 0, step: 50, desc: 'Cost to build object in credits.' },
  TechLevel: { group: 'Identity & Build', type: 'number', min: -1, max: 15, step: 1, desc: 'Tech level required (-1 means cannot be built normally).' },
  Points: { group: 'Identity & Build', type: 'number', min: 0, step: 5, desc: 'Point value for scoring and threat evaluation.' },
  DoubleOwned: { group: 'Identity & Build', type: 'bool', desc: 'Can be built/owned by all countries in multiplayer.' },
  Image: { group: 'Identity & Build', type: 'text', desc: 'Graphic sprite ID to use (defaults to section name).' },
  Name: { group: 'Identity & Build', type: 'text', desc: 'Custom display name override (used by Ants).' },

  // Combat & Durability
  Strength: { group: 'Combat & Stats', type: 'number', min: 1, max: 32000, step: 25, desc: 'Hit points (HP) of this unit or building (RA1 max safe: 32000 — >32767 overflows 16-bit HP!).' },
  Armor: { group: 'Combat & Stats', type: 'select', options: ARMOR_TYPES, desc: 'Armor class determining warhead damage multipliers.' },
  Primary: { group: 'Combat & Stats', type: 'weapon', desc: 'Primary weapon section name (or none).' },
  Secondary: { group: 'Combat & Stats', type: 'weapon', desc: 'Secondary weapon section name (or none).' },
  Sight: { group: 'Combat & Stats', type: 'number', min: 0, max: 10, step: 1, desc: 'Shroud reveal radius in cells (safe engine max: 10 — higher values can crash near map edges!).' },
  GuardRange: { group: 'Combat & Stats', type: 'number', min: 0, max: 50, step: 1, desc: 'Distance to scan for enemies (defaults to weapon range).' },
  Ammo: { group: 'Combat & Stats', type: 'number', min: -1, step: 1, desc: 'Rounds carried before reload (-1 = unlimited).' },
  Reload: { group: 'Combat & Stats', type: 'number', min: 0, step: 1, desc: 'Delay between reloads.' },
  SelfHealing: { group: 'Combat & Stats', type: 'bool', desc: 'Automatically repairs up to 50% health over time.' },
  Explodes: { group: 'Combat & Stats', type: 'bool', desc: 'Explodes violently on death, dealing collateral damage.' },
  Cloakable: { group: 'Combat & Stats', type: 'bool', desc: 'Equipped with stealth cloaking (submarines, Phase Transport).' },
  Sensors: { group: 'Combat & Stats', type: 'bool', desc: 'Detects nearby cloaked units or spies.' },
  Invisible: { group: 'Combat & Stats', type: 'bool', desc: 'Completely invisible to enemies (mines).' },

  // Mobility
  Speed: { group: 'Mobility', type: 'number', min: 0, max: 40, step: 1, desc: 'Movement speed (0 for immobile buildings; keep ground units <= 30 to avoid pathing glitches).' },
  ROT: { group: 'Mobility', type: 'number', min: 0, max: 40, step: 1, desc: 'Rate of Turn for body/turret.' },
  Passengers: { group: 'Mobility', type: 'number', min: 0, max: 20, step: 1, desc: 'Number of passengers transport can carry.' },
  Tracked: { group: 'Mobility', type: 'bool', desc: 'Tracked vehicle (can crush infantry; uses Track terrain speed).' },
  Crushable: { group: 'Mobility', type: 'bool', desc: 'Can be crushed by tracked vehicles.' },
  NoMovingFire: { group: 'Mobility', type: 'bool', desc: 'Vehicle must stop completely before firing.' },
  Crewed: { group: 'Mobility', type: 'bool', desc: 'Spawns surviving infantry crew when destroyed.' },

  // Infantry specifics
  Infiltrate: { group: 'Infantry Abilities', type: 'bool', desc: 'Can enter enemy buildings (Spy, Engineer, Thief, Tanya).' },
  C4: { group: 'Infantry Abilities', type: 'bool', desc: 'Equipped with C4 building demolition charges.' },
  Fraidycat: { group: 'Infantry Abilities', type: 'bool', desc: 'Panics and runs easily when fired upon.' },
  IsCanine: { group: 'Infantry Abilities', type: 'bool', desc: 'Uses special attack dog behavior.' },

  // Building specifics
  Power: { group: 'Building & Base', type: 'number', step: 10, desc: 'Power output (positive generates, negative consumes).' },
  Powered: { group: 'Building & Base', type: 'bool', desc: 'Shuts down during low power.' },
  Storage: { group: 'Building & Base', type: 'number', min: 0, step: 500, desc: 'Credits storage capacity.' },
  Adjacent: { group: 'Building & Base', type: 'number', min: 0, max: 20, step: 1, desc: 'Max placement distance in cells from friendly buildings.' },
  Bib: { group: 'Building & Base', type: 'bool', desc: 'Includes concrete foundation apron (bib).' },
  BaseNormal: { group: 'Building & Base', type: 'bool', desc: 'Counts for building adjacency placement checks.' },
  Capturable: { group: 'Building & Base', type: 'bool', desc: 'Can be captured by Engineers or infiltrated by Spies.' },
  Repairable: { group: 'Building & Base', type: 'bool', desc: 'Can be repaired with the wrench tool.' },
  Unsellable: { group: 'Building & Base', type: 'bool', desc: 'Cannot be sold by the player.' },
  WaterBound: { group: 'Building & Base', type: 'bool', desc: 'Placed exclusively on water tiles.' },
};

export const WEAPON_KEY_META = {
  Damage: { type: 'number', step: 5, desc: 'Unattenuated damage per shot (negative = healing).' },
  ROF: { type: 'number', min: 1, step: 5, desc: 'Delay between shots (15 = 1 second at normal speed; lower is faster).' },
  Range: { type: 'number', min: 0, step: 0.25, desc: 'Maximum firing range in map cells.' },
  Speed: { type: 'number', min: 1, max: 100, step: 5, desc: 'Projectile travel speed (100 = instant/max).' },
  Burst: { type: 'number', min: 1, max: 10, step: 1, desc: 'Number of rapid shots fired per volley (default 1).' },
  Projectile: { type: 'projectile', desc: 'Projectile section controlling trajectory & targeting.' },
  Warhead: { type: 'warhead', desc: 'Warhead section controlling armor effectiveness & splash.' },
  Report: { type: 'text', desc: 'Sound effect name played on firing.' },
  Anim: { type: 'text', desc: 'Muzzle flash or firing animation.' },
  Charges: { type: 'bool', desc: 'Uses charge-up animation/sound before firing (Tesla).' },
  Camera: { type: 'bool', desc: 'Reveals shroud around target area (Spy Plane).' },
  Supress: { type: 'bool', desc: 'Avoids firing if friendly buildings are near target.' },
  TurboBoost: { type: 'bool', desc: 'Applies General.TurboBoost speed multiplier vs aircraft.' },
};

export const PROJECTILE_KEY_META = {
  AA: { type: 'bool', desc: 'Can target flying aircraft.' },
  AG: { type: 'bool', desc: 'Can target ground objects (default yes).' },
  ASW: { type: 'bool', desc: 'Anti-submarine warfare projectile.' },
  Inviso: { type: 'bool', desc: 'Instant/invisible travel to target.' },
  High: { type: 'bool', desc: 'Flies over walls and obstacles.' },
  Arcing: { type: 'bool', desc: 'Follows a ballistic gravity arc.' },
  Inaccurate: { type: 'bool', desc: 'Inherently scatters around target.' },
  Proximity: { type: 'bool', desc: 'Detonates when close to target.' },
  Animates: { type: 'bool', desc: 'Leaves smoke/trail puffs in flight.' },
  Ranged: { type: 'bool', desc: 'Can run out of fuel mid-flight.' },
  Rotates: { type: 'bool', desc: 'Uses directional rotation artwork.' },
  Shadow: { type: 'bool', desc: 'Draws a ground shadow when High=yes.' },
  Translucent: { type: 'bool', desc: 'Renders with translucent palette.' },
  UnderWater: { type: 'bool', desc: 'Travels underwater (torpedoes).' },
  Dropping: { type: 'bool', desc: 'Falls from aircraft altitude.' },
  Parachuted: { type: 'bool', desc: 'Equipped with parachute.' },
  Gigundo: { type: 'bool', desc: 'Uses oversized sprite bounds.' },
  Degenerates: { type: 'bool', desc: 'Loses damage strength over distance.' },
  ROT: { type: 'number', min: 0, max: 40, desc: 'Rate of turn (>0 makes projectile homing).' },
  Arm: { type: 'number', min: 0, desc: 'Arming delay frames before detonation.' },
  RangeLimit: { type: 'number', min: 0, desc: 'Fuel/range limit.' },
  Frames: { type: 'number', min: 1, desc: 'Animation frame count.' },
  Image: { type: 'text', desc: 'Flight sprite artwork name.' },
};

export const GENERAL_GROUPS = [
  {
    id: 'economy',
    title: 'Economy & Production',
    keys: [
      'BuildSpeed', 'BailCount', 'GoldValue', 'GemValue', 'GrowthRate',
      'OreGrows', 'OreSpreads', 'OreTruckRate', 'RefundPercent',
      'SurvivorRate', 'SeparateAircraft', 'BuildupTime', 'MCVUndeploy',
    ],
  },
  {
    id: 'combat',
    title: 'Combat, Mines & Damage',
    keys: [
      'MaxDamage', 'MinDamage', 'AtomDamage', 'APMineDamage', 'AVMineDamage',
      'BridgeStrength', 'C4Delay', 'ProneDamage', 'TurboBoost',
      'BallisticScatter', 'HomingScatter', 'ExpSpread', 'Crush',
      'OreExplosive', 'PlayerAutoCrush', 'PlayerReturnFire', 'PlayerScatter',
      'TreeTargeting', 'FireSupress', 'Incoming',
    ],
  },
  {
    id: 'superweapons',
    title: 'Superweapons & Tech Levels',
    keys: [
      'ChronoDuration', 'ChronoKillCargo', 'ChronoTechLevel', 'IronCurtain',
      'GPSTechLevel', 'GapRadius', 'GapRegenInterval', 'RadarJamRadius',
      'ParaTech', 'ParabombTech', 'SpyPlaneTech', 'BadgerBombCount',
      'QuakeChance', 'QuakeDamage', 'VortexChance', 'VortexDamage',
      'VortexRange', 'VortexSpeed',
    ],
  },
  {
    id: 'repair',
    title: 'Repair & Refit',
    keys: [
      'RepairPercent', 'RepairRate', 'RepairStep',
      'URepairPercent', 'URepairStep', 'ReloadRate',
    ],
  },
  {
    id: 'crates',
    title: 'Crates',
    keys: [
      'CrateMinimum', 'CrateMaximum', 'CrateRadius', 'CrateRegen',
      'UnitCrateType', 'WaterCrateChance', 'SoloCrateMoney',
      'SilverCrate', 'WaterCrate', 'WoodCrate',
    ],
  },
  {
    id: 'map_ui',
    title: 'Map, Visuals & Controls',
    keys: [
      'AllyReveal', 'EnemyHealth', 'ConditionYellow', 'ConditionRed',
      'ShroudRate', 'FlashLowPower', 'NamedCivilians', 'FineDiffControl',
      'GameSpeeBias', 'MineAware', 'CurleyShuffle', 'Gravity',
      'DropZoneRadius', 'SpeakDelay', 'MessageDelay', 'TimerWarning',
    ],
  },
];

export const COUNTRY_MULTIPLIERS = [
  { key: 'Firepower', label: 'Firepower', higherIsBetter: true, desc: 'Damage multiplier for all weapons' },
  { key: 'Armor', label: 'Armor', higherIsBetter: true, desc: 'Hit points multiplier for all objects' },
  { key: 'Groundspeed', label: 'Ground Speed', higherIsBetter: true, desc: 'Speed multiplier for ground units' },
  { key: 'Airspeed', label: 'Air Speed', higherIsBetter: true, desc: 'Speed multiplier for aircraft' },
  { key: 'ROF', label: 'Reload (ROF)', higherIsBetter: false, desc: 'Rate of fire delay (lower = faster shooting!)' },
  { key: 'Cost', label: 'Cost', higherIsBetter: false, desc: 'Credit cost multiplier (lower = cheaper!)' },
  { key: 'BuildTime', label: 'Build Time', higherIsBetter: false, desc: 'Production time multiplier (lower = faster!)' },
];

export function classifySection(sectionName, entriesMap) {
  if (OBJECT_CATALOG[sectionName]) {
    return { kind: 'object', ...OBJECT_CATALOG[sectionName] };
  }
  if (SYSTEM_SECTIONS.has(sectionName)) {
    if (COUNTRY_SECTIONS.includes(sectionName)) return { kind: 'country', name: sectionName };
    if (DIFFICULTY_SECTIONS.includes(sectionName)) return { kind: 'difficulty', name: sectionName };
    if (TERRAIN_SECTIONS.includes(sectionName)) return { kind: 'terrain', name: sectionName };
    if (MISSION_SECTIONS.includes(sectionName)) return { kind: 'mission', name: sectionName };
    return { kind: 'system', name: sectionName };
  }

  // Heuristic classification for custom or expansion sections
  if (entriesMap) {
    const has = (k) => entriesMap.has(k.toLowerCase());
    if (has('verses') && has('spread')) {
      return { kind: 'warhead', name: sectionName };
    }
    if (has('damage') && has('rof') && has('range')) {
      return { kind: 'weapon', name: sectionName };
    }
    if (
      has('inviso') || has('arcing') || has('aa') || has('asw') ||
      has('underwater') || has('parachuted') || has('gigundo') ||
      (has('image') && !has('strength') && !has('cost'))
    ) {
      return { kind: 'projectile', name: sectionName };
    }
    if (has('strength') || has('cost') || has('armor')) {
      const isBuilding = has('power') || has('bib') || has('adjacent') || !has('speed');
      return {
        kind: 'object',
        name: sectionName,
        category: isBuilding ? 'buildings' : 'vehicles',
        role: 'Custom / expansion object',
      };
    }
  }

  return { kind: 'other', name: sectionName };
}

export function getFriendlyName(code) {
  return OBJECT_CATALOG[code]?.name || code;
}
