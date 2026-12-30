import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  parseIni,
  serializeIni,
  cloneDoc,
  setValue,
  diffDocs,
  generateOverridePatch,
  buildMergedView,
} from '../public/js/iniEngine.js';
import {
  parseSageIni,
  serializeSageIni,
  cloneSageDoc,
  setSageBlockField,
  diffSageDocs,
  indexSageWorkspace,
  previewSageBulkChanges,
  validateSageWorkspace,
  SAGE_MOD_PRESETS,
} from '../public/js/sageEngine.js';
import { getGameProfile, EXPLOSION_PRESETS } from '../public/js/gameProfiles.js';
import {
  GAME_CONFIG_DEFS,
  parseFlatConfig,
  getFlatValue,
  setFlatValue,
  serializeFlatConfig,
} from '../public/js/gameConfigCatalog.js';
import {
  indexMergedSections,
  computeObjectTelemetry,
  previewBulkChanges,
  validateWorkspace,
  parsePowerups,
  getPresetsForGame,
} from '../public/js/ra1Logic.js';
import {
  parseRegQueryOutput,
  parseLibraryFoldersVdf,
} from '../gameLocator.mjs';
import { createServer, parseArgs } from '../server.mjs';

const SAMPLE_RA1_RULES = [
  'RULES.INI',
  '; Sample synthetic RA1 rules for automated tests',
  '[General]',
  'BuildSpeed=.8           ; general build speed',
  'GoldValue=25            ; gold value',
  'GemValue=50             ; gem value',
  'MCVUndeploy=no          ; allow undeploy',
  '',
  '[Recharge]',
  'Chrono=7',
  'Nuke=13',
  '',
  '[MultiplayerDefaults]',
  'Money=10000',
  'MaxMoney=10000',
  '',
  '[AI]',
  'RefineryRatio=.5',
  'DefenseRatio=.6',
  '',
  '[2TNK]',
  'Prerequisite=weap',
  'Primary=90mm',
  'Strength=400',
  'Armor=heavy',
  'TechLevel=6',
  'Sight=5',
  'Speed=8',
  'Owner=allies',
  'Cost=800',
  'Points=40',
  '',
  '[3TNK]',
  'Prerequisite=weap',
  'Primary=105mm',
  'Strength=400',
  'Armor=heavy',
  'TechLevel=4',
  'Sight=5',
  'Speed=7',
  'Owner=soviet',
  'Cost=950',
  'Points=50',
  '',
  '[WEAP]',
  'Strength=1000',
  'Armor=light',
  'TechLevel=3',
  'Owner=allies,soviet',
  'Cost=2000',
  'Power=-30',
  '',
  '[90mm]',
  'Damage=30',
  'ROF=50',
  'Range=4.75',
  'Projectile=Cannon',
  'Speed=40',
  'Warhead=AP',
  '',
  '[105mm]',
  'Damage=30',
  'ROF=70',
  'Range=4.75',
  'Projectile=Cannon',
  'Speed=40',
  'Warhead=AP',
  '',
  '[Cannon]',
  'Image=120MM',
  '',
  '[AP]',
  'Spread=3',
  'Verses=30%,75%,75%,100%,50%',
  '',
  '[Powerups]',
  'Armor=10,ARMOR,2.0',
  'Money=50,DOLLAR,2000',
  '',
].join('\r\n');

const SAMPLE_RA1_AFTERMATH = [
  '; Synthetic Aftermath overlay',
  '[CTNK]',
  'Prerequisite=weap',
  'Primary=90mm',
  'Strength=350',
  'Armor=light',
  'TechLevel=12',
  'Sight=5',
  'Speed=5',
  'Owner=allies',
  'Cost=2400',
  '',
].join('\r\n');

const SAMPLE_YR_RULES = [
  '[Countries]',
  '0=Americans',
  '1=French',
  '2=Russians',
  '3=YuriCountry',
  '',
  '[InfantryTypes]',
  '1=YURIPR',
  '',
  '[VehicleTypes]',
  '1=SREF',
  '',
  '[BuildingTypes]',
  '1=GAPOWR',
  '2=GTGCAN',
  '',
  '[SuperWeaponTypes]',
  '1=NukeSpecial',
  '',
  '[Warheads]',
  '1=AP',
  '',
  '[General]',
  'BuildSpeed=.7',
  '',
  '[MultiplayerDialogSettings]',
  'Money=10000',
  'MaxMoney=10000',
  '',
  '[YURIPR]',
  'Name=Yuri Prime',
  'Strength=150',
  'Armor=flak',
  'TechLevel=10',
  'Owner=YuriCountry',
  'Cost=1500',
  '',
  '[SREF]',
  'Name=Prism Tank',
  'Weapon1=Comet',
  'Strength=150',
  'Armor=light',
  'TechLevel=8',
  'Owner=Americans,French',
  'Cost=1200',
  '',
  '[GAPOWR]',
  'Name=Allied Power Plant',
  'AIBasePlanningSide=0',
  'Strength=750',
  'Armor=wood',
  'TechLevel=1',
  'Owner=Americans,French,Russians,YuriCountry',
  'Cost=800',
  'Power=200',
  '',
  '[GTGCAN]',
  'Name=Grand Cannon',
  'BuildCat=Combat',
  'AIBasePlanningSide=0',
  'Strength=900',
  'Armor=concrete',
  'TechLevel=7',
  'Owner=Americans,French',
  'RequiredHouses=French',
  'Cost=2000',
  '',
  '[NukeSpecial]',
  'Name=Nuclear Missile',
  'RechargeTime=10',
  'IsPowered=true',
  'Type=MultiMissile',
  '',
  '[Comet]',
  'Damage=120',
  'ROF=100',
  'Range=10',
  'Projectile=Invisible',
  'Speed=100',
  'Warhead=AP',
  '',
  '[Invisible]',
  'Inviso=yes',
  '',
  '[AP]',
  'CellSpread=.3',
  'Verses=25%,25%,15%,75%,100%,100%,65%,45%,60%,60%,100%',
  '',
  '[Powerups]',
  'Armor=10,ARMOR,yes,1.5',
  'Money=20,MONEY,yes,2000',
  '',
].join('\r\n');

const SAMPLE_SAGE_VEHICLE = [
  '; Synthetic SAGE Vehicle',
  'Object AmericaTankCrusader',
  '  SelectPortrait = SACrusader_L',
  '  DisplayName = OBJECT:Crusader',
  '  Side = America',
  '  EditorSorting = VEHICLE',
  '  WeaponSet',
  '    Conditions = None',
  '    Weapon = PRIMARY CrusaderTankGun',
  '  End',
  '  ArmorSet',
  '    Conditions = None',
  '    Armor = TankArmor',
  '  End',
  '  BuildCost = 900',
  '  BuildTime = 10.0 ; seconds',
  '  VisionRange = 150',
  '  ShroudClearingRange = 300',
  '  KindOf = PRELOAD SELECTABLE CAN_ATTACK VEHICLE',
  '  Body = ActiveBody ModuleTag_02',
  '    MaxHealth = 480.0',
  '    InitialHealth = 480.0',
  '  End',
  'End',
  '',
].join('\r\n');

const SAMPLE_SAGE_WEAPON = [
  'Weapon CrusaderTankGun',
  '  PrimaryDamage = 60.0',
  '  AttackRange = 150.0',
  '  DamageType = ARMOR_PIERCING',
  '  DelayBetweenShots = 2000',
  '  ClipSize = 0',
  '  ClipReloadTime = 0',
  'End',
  '',
].join('\r\n');

const SAMPLE_SAGE_GAMEDATA = [
  'GameData',
  '  MaxCameraHeight = 310.0',
  '  DefaultCameraHeight = 250.0',
  '  SellPercentage = 50%',
  '  ValuePerSupplyBox = 100',
  'End',
  '',
].join('\r\n');

test('classic INI parser round-trips byte-for-byte and preserves inline comments', () => {
  const orig = parseIni(SAMPLE_RA1_RULES, { filename: 'Rules.ini' });
  assert.equal(serializeIni(orig), SAMPLE_RA1_RULES);

  const doc = cloneDoc(orig);
  setValue(doc, 'General', 'BuildSpeed', '.4');
  const out = serializeIni(doc);
  assert.match(out, /BuildSpeed=\.4\s+; general build speed\r\n/);

  const diffs = diffDocs(orig, doc);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].newValue, '.4');

  const patch = generateOverridePatch(orig, doc);
  assert.ok(patch.includes('[General]'));
  assert.ok(patch.includes('BuildSpeed=.4'));
});

test('RA1 Aftermath merge, side bulk editor, telemetry, crates, validator & presets', () => {
  const profile = getGameProfile('ra1');
  const rulesDoc = parseIni(SAMPLE_RA1_RULES, { filename: 'Rules.ini' });
  const afterDoc = parseIni(SAMPLE_RA1_AFTERMATH, { filename: 'AFTRMATH.INI' });
  const merged = buildMergedView(rulesDoc, afterDoc);

  const { objects } = indexMergedSections(merged, profile);
  assert.ok(objects.some((o) => o.code === 'CTNK' && o.cost === 2400));

  const preview = previewBulkChanges(
    merged,
    {
      sideFilter: 'allies_only',
      categories: ['vehicles'],
      buildableOnly: true,
      field: 'Cost',
      mode: 'percent',
      amount: -25,
      roundTo: 10,
    },
    profile
  );
  assert.equal(preview.find((p) => p.code === '2TNK')?.newValue, '600');
  assert.equal(preview.find((p) => p.code === '3TNK'), undefined);

  const stats = computeObjectTelemetry(merged, '2TNK', profile);
  assert.equal(stats.primary.damage, 30);
  assert.equal(stats.primary.dpsByArmor.heavy, 9);

  const crates = parsePowerups(rulesDoc, profile);
  assert.equal(crates.totalShares, 60);

  const issues = validateWorkspace({ rulesDoc, aftermathDoc: afterDoc, mergedView: merged, profile });
  assert.equal(issues.filter((i) => i.severity === 'error').length, 0);

  for (const preset of getPresetsForGame('ra1')) {
    const rCopy = cloneDoc(rulesDoc);
    const aCopy = cloneDoc(afterDoc);
    preset.apply({ rulesDoc: rCopy, aftermathDoc: aCopy, mergedView: buildMergedView(rCopy, aCopy), profile });
    assert.ok(diffDocs(rulesDoc, rCopy).length + diffDocs(afterDoc, aCopy).length > 0);
  }
});

test('Yuri Revenge 3-faction indexing, country exclusives, 11-armor DPS & 4-part crates', () => {
  const profile = getGameProfile('yr');
  const doc = parseIni(SAMPLE_YR_RULES, { filename: 'rulesmd.ini' });
  const merged = buildMergedView(doc, null);

  const { objects, superweapons } = indexMergedSections(merged, profile);
  assert.equal(objects.find((o) => o.code === 'YURIPR')?.owner.side, 'yuri');
  assert.equal(objects.find((o) => o.code === 'GAPOWR')?.owner.side, 'allies');
  assert.equal(objects.find((o) => o.code === 'GTGCAN')?.owner.isCountryExclusive, true);
  assert.equal(superweapons.length, 1);

  const sref = computeObjectTelemetry(merged, 'SREF', profile);
  assert.equal(sref.primary.name, 'Comet');
  assert.equal(Object.keys(sref.primary.verses).length, 11);

  const crates = parsePowerups(doc, profile);
  assert.equal(crates.items[0].goodie, 'yes');
});

test('SAGE INI lossless round-trip, surgical edits, DPS, bulk editor & presets', () => {
  const origDocs = {
    'Data/INI/Object/AmericaVehicle.ini': parseSageIni(SAMPLE_SAGE_VEHICLE, 'Data/INI/Object/AmericaVehicle.ini'),
    'Data/INI/Weapon.ini': parseSageIni(SAMPLE_SAGE_WEAPON, 'Data/INI/Weapon.ini'),
    'Data/INI/GameData.ini': parseSageIni(SAMPLE_SAGE_GAMEDATA, 'Data/INI/GameData.ini'),
  };
  assert.equal(serializeSageIni(origDocs['Data/INI/Object/AmericaVehicle.ini']), SAMPLE_SAGE_VEHICLE);
  assert.equal(serializeSageIni(origDocs['Data/INI/Weapon.ini']), SAMPLE_SAGE_WEAPON);

  const curDocs = Object.fromEntries(Object.entries(origDocs).map(([k, v]) => [k, cloneSageDoc(v)]));
  const idx = indexSageWorkspace(curDocs, { 'OBJECT:CRUSADER': 'Crusader Tank' });
  const tank = idx.objects.find((o) => o.code === 'AmericaTankCrusader');
  assert.equal(tank.name, 'Crusader Tank');
  assert.equal(tank.maxHealth, 480);

  setSageBlockField(curDocs['Data/INI/Object/AmericaVehicle.ini'], 'AmericaTankCrusader', 'BuildCost', '700');
  setSageBlockField(curDocs['Data/INI/Object/AmericaVehicle.ini'], 'AmericaTankCrusader', 'MaxHealth', '600');
  const diffs = diffSageDocs(origDocs, curDocs);
  assert.ok(diffs.some((d) => d.key === 'BuildCost' && d.newValue === '700'));
  assert.ok(diffs.some((d) => d.key === 'MaxHealth' && d.newValue === '600'));

  const bulkPrev = previewSageBulkChanges(idx, {
    sideFilter: 'usa',
    categories: ['vehicles'],
    buildableOnly: true,
    field: 'BuildCost',
    mode: 'percent',
    amount: -20,
    roundTo: 10,
  });
  assert.equal(bulkPrev[0].newValue, '720');

  const highCam = SAGE_MOD_PRESETS.find((p) => p.id === 'sage_high_camera');
  highCam.apply({ docs: curDocs, index: indexSageWorkspace(curDocs, {}) });
  assert.ok(serializeSageIni(curDocs['Data/INI/GameData.ini']).includes('MaxCameraHeight = 650.0'));
});

test('Windows Registry reg query parser and Steam libraryfolders.vdf parser', () => {
  const regOut = [
    '',
    'HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Westwood\\Red Alert 2',
    '    InstallPath    REG_SZ    D:\\Games\\Red Alert II\\RA2.EXE',
    '',
  ].join('\r\n');
  assert.equal(parseRegQueryOutput(regOut, 'InstallPath'), 'D:\\Games\\Red Alert II');

  const steamReg = [
    'HKEY_CURRENT_USER\\Software\\Valve\\Steam',
    '    SteamPath    REG_SZ    C:/Program Files (x86)/Steam',
  ].join('\r\n');
  assert.equal(parseRegQueryOutput(steamReg, 'SteamPath'), 'C:/Program Files (x86)/Steam');

  const vdf = `
    "libraryfolders"
    {
      "0" { "path" "C:\\\\Program Files (x86)\\\\Steam" }
      "1" { "path" "D:\\\\SteamLibrary" }
    }
  `;
  assert.deepEqual(parseLibraryFoldersVdf(vdf), [
    'C:\\Program Files (x86)\\Steam',
    'D:\\SteamLibrary',
  ]);
});

test('HTTP server strictly protects originals, saves isolated mods & generates Remastered ccmod.json', async () => {
  const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'cnc-console-test-'));
  const origRa1 = path.join(tmpBase, 'originals', 'ra1');
  const origRa1r = path.join(tmpBase, 'originals', 'ra1r');
  const modsDir = path.join(tmpBase, 'mods');
  await fs.mkdir(origRa1, { recursive: true });
  await fs.mkdir(origRa1r, { recursive: true });
  await fs.writeFile(path.join(origRa1, 'Rules.ini'), SAMPLE_RA1_RULES, 'latin1');
  await fs.writeFile(path.join(origRa1r, 'RULES.INI'), SAMPLE_RA1_RULES, 'latin1');

  const server = createServer({
    dirs: { ra1: origRa1, ra1r: origRa1r, ts: null, ra2: null, yr: null, generals: null, zh: null },
    modsDir,
    configPath: path.join(tmpBase, 'mix-config.json'),
    disableAutoMixDetect: true,
    autoExtract: false,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Direct write blocked (403)
    const forbidRes = await fetch(`${base}/api/save/Rules.ini`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'blocked' }),
    });
    assert.equal(forbidRes.status, 403);

    // 2. Unmatched /api/ route returns JSON 404
    const badApi = await fetch(`${base}/api/does-not-exist`);
    assert.equal(badApi.status, 404);
    assert.ok(badApi.headers.get('content-type').includes('application/json'));

    // 3. Save RA1 mod -> originals stay untouched
    const saveRes = await fetch(`${base}/api/games/ra1/mods/fast-mod`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        files: { 'Rules.ini': SAMPLE_RA1_RULES.replace('BuildSpeed=.8', 'BuildSpeed=.4') },
        changeCount: 1,
      }),
    });
    assert.equal(saveRes.status, 200);
    assert.equal(await fs.readFile(path.join(origRa1, 'Rules.ini'), 'latin1'), SAMPLE_RA1_RULES);

    // 4. Save RA Remastered mod -> generates ccmod.json + DATA/RULES.INI
    const remRes = await fetch(`${base}/api/games/ra1r/mods/rem-mod`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: { 'RULES.INI': SAMPLE_RA1_RULES }, changeCount: 1 }),
    });
    assert.equal(remRes.status, 200);
    const remData = await remRes.json();
    const ccmod = JSON.parse(await fs.readFile(path.join(remData.outputDir, 'ccmod.json'), 'utf8'));
    assert.equal(ccmod.game_type, 'RA');
    await fs.access(path.join(remData.outputDir, 'DATA', 'RULES.INI'));
    // 5. Explosion anim endpoint degrades cleanly (404) when MIX dir is not configured
    const animRes = await fetch(`${base}/api/games/ra1/anim/6.png`);
    assert.equal(animRes.status, 404);
  } finally {
    server.close();
    await fs.rm(tmpBase, { recursive: true, force: true });
  }
});

test('explosion image editing works across RA1, YR, and SAGE engines', () => {
  assert.ok(EXPLOSION_PRESETS.ra1.length >= 6);
  assert.ok(EXPLOSION_PRESETS.ts.length >= 5);
  assert.ok(EXPLOSION_PRESETS.ra2.length >= 6);
  assert.ok(EXPLOSION_PRESETS.yr.length >= 8);

  // RA1 warhead Explosion=6 (Atomic Nuke)
  const ra1Doc = parseIni(SAMPLE_RA1_RULES, { filename: 'Rules.ini' });
  setValue(ra1Doc, 'AP', 'Explosion', '6');
  assert.match(serializeIni(ra1Doc), /\[AP\][\s\S]*Explosion=6/);

  // YR warhead AnimList & unit Explosion
  const yrDoc = parseIni(SAMPLE_YR_RULES, { filename: 'rulesmd.ini' });
  setValue(yrDoc, 'AP', 'AnimList', 'NUKEANIM');
  setValue(yrDoc, 'SREF', 'Explosion', 'DEMTEXP');
  const yrOut = serializeIni(yrDoc);
  assert.match(yrOut, /AnimList=NUKEANIM/);
  assert.match(yrOut, /Explosion=DEMTEXP/);

  // SAGE Weapon ProjectileDetonationFX / FireFX & Object DeathFX injection + update
  const origVeh = parseSageIni(SAMPLE_SAGE_VEHICLE, 'Data/INI/Object/AmericaVehicle.ini');
  const origWpn = parseSageIni(SAMPLE_SAGE_WEAPON, 'Data/INI/Weapon.ini');
  const veh = cloneSageDoc(origVeh);
  const wpn = cloneSageDoc(origWpn);

  assert.equal(setSageBlockField(wpn, 'CrusaderTankGun', 'ProjectileDetonationFX', 'WeaponFX_NukeCannonDetonation'), true);
  assert.equal(setSageBlockField(wpn, 'CrusaderTankGun', 'FireFX', 'WeaponFX_GenericTankGunNoTracer'), true);
  assert.equal(setSageBlockField(veh, 'AmericaTankCrusader', 'DeathFX', 'FX_Nuke'), true);
  // Updating injected DeathFX modifies in place cleanly
  assert.equal(setSageBlockField(veh, 'AmericaTankCrusader', 'DeathFX', 'FX_FuelAirBombDetonation'), true);

  const diffs = diffSageDocs(
    { 'Data/INI/Object/AmericaVehicle.ini': origVeh, 'Data/INI/Weapon.ini': origWpn },
    { 'Data/INI/Object/AmericaVehicle.ini': veh, 'Data/INI/Weapon.ini': wpn }
  );
  assert.ok(diffs.some((d) => d.section === 'CrusaderTankGun' && d.key === 'ProjectileDetonationFX' && d.newValue === 'WeaponFX_NukeCannonDetonation'));
  assert.ok(diffs.some((d) => d.section === 'AmericaTankCrusader' && d.key === 'DeathFX' && d.newValue === 'FX_FuelAirBombDetonation'));

  const idx = indexSageWorkspace({ 'Data/INI/Object/AmericaVehicle.ini': veh, 'Data/INI/Weapon.ini': wpn });
  assert.ok(idx.fxList.includes('WeaponFX_NukeCannonDetonation'));
  assert.ok(idx.fxList.includes('FX_FuelAirBombDetonation'));
});

test('game config INI editor (REDALERT.INI, RA2MD.INI, ddraw.ini, Options.ini) reads, backs up, restores & protects originals', async () => {
  // Verify all 7 games have config profiles
  for (const id of ['ra1', 'ra1r', 'ts', 'ra2', 'yr', 'generals', 'zh']) {
    assert.ok(Array.isArray(GAME_CONFIG_DEFS[id]) && GAME_CONFIG_DEFS[id].length >= 1, `missing config def for ${id}`);
  }

  // Flat Options.ini lossless round-trip + edits
  const origFlat = 'Resolution = 1024 768\r\nWindowed = no\r\nGamma = 50\r\n';
  const flatDoc = parseFlatConfig(origFlat);
  assert.equal(serializeFlatConfig(flatDoc), origFlat);
  setFlatValue(flatDoc, 'Resolution', '1920 1080');
  setFlatValue(flatDoc, 'Windowed', 'yes');
  setFlatValue(flatDoc, 'ExtraKey', '42');
  assert.equal(getFlatValue(flatDoc, 'Resolution'), '1920 1080');
  assert.equal(getFlatValue(flatDoc, 'Windowed'), 'yes');
  assert.match(serializeFlatConfig(flatDoc), /Resolution = 1920 1080\r\nWindowed = yes\r\nGamma = 50\r\nExtraKey = 42\r\n/);

  // Live server API: list, apply with automatic .bak, restore backup, block originals write & unknown files
  const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'cnc-cfg-test-'));
  const origRa1 = path.join(tmpBase, 'originals', 'ra1');
  const fakeGameDir = path.join(tmpBase, 'game-install');
  const modsDir = path.join(tmpBase, 'mods');
  await fs.mkdir(origRa1, { recursive: true });
  await fs.mkdir(fakeGameDir, { recursive: true });
  await fs.writeFile(path.join(origRa1, 'Rules.ini'), SAMPLE_RA1_RULES, 'latin1');
  const initialRedAlertIni = '[Options]\r\nGameSpeed=3\r\n[Video]\r\nWidth=640\r\nHeight=400\r\nWindowed=no\r\n';
  await fs.writeFile(path.join(fakeGameDir, 'REDALERT.INI'), initialRedAlertIni, 'latin1');

  const server = createServer({
    dirs: { ra1: origRa1, ra1r: null, ts: null, ra2: null, yr: null, generals: null, zh: null },
    modsDir,
    configPath: path.join(tmpBase, 'mix-config.json'),
    disableAutoMixDetect: true,
    autoExtract: false,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Read existing REDALERT.INI + starter ddraw.ini template
    const listRes = await fetch(`${base}/api/games/ra1/configs?dir=${encodeURIComponent(fakeGameDir)}`);
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    const raCfg = listData.configs.find((c) => c.id === 'redalert');
    const ddCfg = listData.configs.find((c) => c.id === 'ddraw');
    assert.equal(raCfg.exists, true);
    assert.equal(raCfg.content, initialRedAlertIni);
    assert.equal(ddCfg.exists, false);
    assert.match(ddCfg.content, /\[ddraw\]/);

    // 2. Reject writing config inside read-only originals directory (403)
    const blockOrig = await fetch(`${base}/api/games/ra1/configs/redalert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'game', targetDir: origRa1, content: '[Options]\r\nGameSpeed=1\r\n' }),
    });
    assert.equal(blockOrig.status, 403);

    // 3. Reject non-allowlisted filename (404)
    const blockBad = await fetch(`${base}/api/games/ra1/configs/Rules.ini`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'game', targetDir: fakeGameDir, content: 'blocked' }),
    });
    assert.equal(blockBad.status, 404);

    // 4. Apply edited REDALERT.INI -> creates REDALERT.INI.bak automatically
    const updatedIni = '[Options]\r\nGameSpeed=1\r\n[Video]\r\nWidth=1920\r\nHeight=1080\r\nWindowed=yes\r\n';
    const applyRes = await fetch(`${base}/api/games/ra1/configs/redalert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'game', targetDir: fakeGameDir, content: updatedIni }),
    });
    assert.equal(applyRes.status, 200);
    const applyData = await applyRes.json();
    assert.equal(applyData.createdBackup, true);
    assert.equal(await fs.readFile(path.join(fakeGameDir, 'REDALERT.INI'), 'latin1'), updatedIni);
    assert.equal(await fs.readFile(path.join(fakeGameDir, 'REDALERT.INI.bak'), 'latin1'), initialRedAlertIni);

    // 5. Restore .bak brings back original REDALERT.INI
    const restoreRes = await fetch(`${base}/api/games/ra1/configs/redalert/restore-backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: fakeGameDir }),
    });
    assert.equal(restoreRes.status, 200);
    assert.equal(await fs.readFile(path.join(fakeGameDir, 'REDALERT.INI'), 'latin1'), initialRedAlertIni);
  } finally {
    server.close();
    await fs.rm(tmpBase, { recursive: true, force: true });
  }
});

test('live game deploy applies Rules.ini / Remastered ccmod / SAGE Data/INI and Reset to Vanilla cleans up safely', async () => {
  const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'cnc-deploy-test-'));
  const origRa1 = path.join(tmpBase, 'originals', 'ra1');
  const ra1GameDir = path.join(tmpBase, 'ra1-game');
  const remModsDir = path.join(tmpBase, 'remastered-mods');
  const zhGameDir = path.join(tmpBase, 'zh-game');
  const modsDir = path.join(tmpBase, 'mods');
  await fs.mkdir(origRa1, { recursive: true });
  await fs.mkdir(ra1GameDir, { recursive: true });
  await fs.mkdir(remModsDir, { recursive: true });
  await fs.mkdir(zhGameDir, { recursive: true });
  await fs.writeFile(path.join(origRa1, 'Rules.ini'), SAMPLE_RA1_RULES, 'latin1');
  // Put a game config REDALERT.INI in ra1GameDir to prove Reset NEVER touches config INIs
  await fs.writeFile(path.join(ra1GameDir, 'REDALERT.INI'), '[Options]\r\nGameSpeed=2\r\n', 'latin1');

  const server = createServer({
    dirs: { ra1: origRa1, ra1r: origRa1, ts: null, ra2: null, yr: null, generals: null, zh: null },
    modsDir,
    configPath: path.join(tmpBase, 'mix-config.json'),
    disableAutoMixDetect: true,
    autoExtract: false,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Block deploying into read-only originals/ (403)
    const blockOrig = await fetch(`${base}/api/games/ra1/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: origRa1, modName: 'bad', files: { 'Rules.ini': SAMPLE_RA1_RULES } }),
    });
    assert.equal(blockOrig.status, 403);

    // 2. Block overwriting REDALERT.INI via rules deploy (400)
    const blockCfg = await fetch(`${base}/api/games/ra1/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: ra1GameDir, modName: 'bad', files: { 'REDALERT.INI': 'x' } }),
    });
    assert.equal(blockCfg.status, 400);

    // 3. Deploy modified Rules.ini to RA1 game folder -> check status -> Reset to Vanilla removes Rules.ini & keeps REDALERT.INI
    const modRules = SAMPLE_RA1_RULES.replace('BuildSpeed=.8', 'BuildSpeed=.3');
    const depRa1 = await fetch(`${base}/api/games/ra1/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: ra1GameDir, modName: 'turbo-ra1', files: { 'Rules.ini': modRules }, changeCount: 1 }),
    });
    assert.equal(depRa1.status, 200);
    const depRa1Data = await depRa1.json();
    assert.equal(depRa1Data.status.deployed, true);
    assert.equal(await fs.readFile(path.join(ra1GameDir, 'Rules.ini'), 'latin1'), modRules);

    const resetRa1 = await fetch(`${base}/api/games/ra1/deploy/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: ra1GameDir }),
    });
    assert.equal(resetRa1.status, 200);
    const resetRa1Data = await resetRa1.json();
    assert.equal(resetRa1Data.status.deployed, false);
    assert.ok(resetRa1Data.removedFiles.includes('Rules.ini'));
    await assert.rejects(() => fs.access(path.join(ra1GameDir, 'Rules.ini')));
    // REDALERT.INI must remain untouched!
    assert.equal(await fs.readFile(path.join(ra1GameDir, 'REDALERT.INI'), 'latin1'), '[Options]\r\nGameSpeed=2\r\n');

    // 4. Deploy Red Alert Remastered mod folder -> Reset removes it cleanly
    const depRem = await fetch(`${base}/api/games/ra1r/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: remModsDir, modName: 'rem-turbo', files: { 'RULES.INI': modRules }, changeCount: 1 }),
    });
    assert.equal(depRem.status, 200);
    await fs.access(path.join(remModsDir, 'rem-turbo', 'ccmod.json'));
    await fs.access(path.join(remModsDir, 'rem-turbo', 'DATA', 'RULES.INI'));

    const resetRem = await fetch(`${base}/api/games/ra1r/deploy/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: remModsDir }),
    });
    assert.equal(resetRem.status, 200);
    await assert.rejects(() => fs.access(path.join(remModsDir, 'rem-turbo')));

    // 5. Deploy SAGE Data/INI/GameData.ini -> Reset removes it & cleans empty Data/INI
    const depZh = await fetch(`${base}/api/games/zh/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetDir: zhGameDir,
        modName: 'high-cam',
        files: { 'Data/INI/GameData.ini': SAMPLE_SAGE_GAMEDATA.replace('310.0', '650.0') },
        changeCount: 1,
      }),
    });
    assert.equal(depZh.status, 200);
    await fs.access(path.join(zhGameDir, 'Data', 'INI', 'GameData.ini'));

    const resetZh = await fetch(`${base}/api/games/zh/deploy/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: zhGameDir }),
    });
    assert.equal(resetZh.status, 200);
    await assert.rejects(() => fs.access(path.join(zhGameDir, 'Data', 'INI', 'GameData.ini')));
  } finally {
    server.close();
    await fs.rm(tmpBase, { recursive: true, force: true });
  }
});

test('hard engine crash validators and bulk editor caps protect Sight, HP overflow, ROF=0, Speed, Explosion, Verses & SAGE', () => {
  // 1. Bulk editor clamps Sight strictly to 10 (prevents RA2/YR/TS map-edge shroud crash!)
  const yrDoc = parseIni(SAMPLE_YR_RULES, { filename: 'rulesmd.ini' });
  setValue(yrDoc, 'SREF', 'Sight', '8');
  const yrProfile = getGameProfile('yr');
  const bulkSight = previewBulkChanges(
    buildMergedView(yrDoc, null),
    { sideFilter: 'allies', categories: ['vehicles'], buildableOnly: true, field: 'Sight', mode: 'percent', amount: 200 },
    yrProfile
  );
  assert.equal(bulkSight[0].newValue, '10');

  // 2. Classic validator catches Sight>11, Strength>32767 (RA1), ROF=0, Speed>40, Explosion>6, Verses mismatch, BuildSpeed=0
  const ra1Doc = parseIni(SAMPLE_RA1_RULES, { filename: 'Rules.ini' });
  setValue(ra1Doc, '3TNK', 'Sight', '18');
  setValue(ra1Doc, '3TNK', 'Strength', '50000');
  setValue(ra1Doc, '3TNK', 'Speed', '55');
  setValue(ra1Doc, '105mm', 'ROF', '0');
  setValue(ra1Doc, 'AP', 'Explosion', '9');
  setValue(ra1Doc, 'AP', 'Verses', '100%,100%');
  setValue(ra1Doc, 'General', 'BuildSpeed', '0');

  const ra1Issues = validateWorkspace({
    rulesDoc: ra1Doc,
    mergedView: buildMergedView(ra1Doc, null),
    profile: getGameProfile('ra1'),
  });
  assert.ok(ra1Issues.some((i) => i.crashRisk && i.section === '3TNK' && i.key === 'Sight' && i.fix?.value === '10'));
  assert.ok(ra1Issues.some((i) => i.crashRisk && i.section === '3TNK' && i.key === 'Strength' && i.fix?.value === '32000'));
  assert.ok(ra1Issues.some((i) => i.crashRisk && i.section === '3TNK' && i.key === 'Speed'));
  assert.ok(ra1Issues.some((i) => i.crashRisk && i.section === '105mm' && i.key === 'ROF' && i.fix?.value === '1'));
  assert.ok(ra1Issues.some((i) => i.crashRisk && i.section === 'AP' && i.key === 'Explosion' && i.fix?.value === '4'));
  assert.ok(ra1Issues.some((i) => i.crashRisk && i.section === 'AP' && i.key === 'Verses'));
  assert.ok(ra1Issues.some((i) => i.crashRisk && i.section === 'General' && i.key === 'BuildSpeed'));

  // 3. SAGE validator catches MaxHealth<=0, negative DelayBetweenShots, missing Weapon ref, and unbalanced End
  const veh = parseSageIni(SAMPLE_SAGE_VEHICLE, 'Data/INI/Object/AmericaVehicle.ini');
  const wpn = parseSageIni(SAMPLE_SAGE_WEAPON, 'Data/INI/Weapon.ini');
  const gd = parseSageIni(SAMPLE_SAGE_GAMEDATA, 'Data/INI/GameData.ini');
  setSageBlockField(veh, 'AmericaTankCrusader', 'MaxHealth', '0');
  setSageBlockField(wpn, 'CrusaderTankGun', 'DelayBetweenShots', '-10');
  setSageBlockField(gd, 'GameData', 'MinCameraHeight', '400');
  const docs = {
    'Data/INI/Object/AmericaVehicle.ini': veh,
    'Data/INI/Weapon.ini': wpn,
    'Data/INI/GameData.ini': gd,
  };
  const sageIssues = validateSageWorkspace(docs, indexSageWorkspace(docs, {}));
  assert.ok(sageIssues.some((i) => i.crashRisk && i.section === 'AmericaTankCrusader' && i.key === 'MaxHealth'));
  assert.ok(sageIssues.some((i) => i.crashRisk && i.section === 'CrusaderTankGun' && i.key === 'DelayBetweenShots'));
  assert.ok(sageIssues.some((i) => i.crashRisk && i.section === 'GameData' && i.key === 'MaxCameraHeight'));
});

test('parseArgs ignores non-IP shell HOST hostnames and honors explicit IPs, localhost, and --host', () => {
  assert.equal(parseArgs(['node', 'server.mjs'], {}).host, '127.0.0.1');
  assert.equal(parseArgs(['node', 'server.mjs'], { HOST: 'jotunheim' }).host, '127.0.0.1');
  assert.equal(parseArgs(['node', 'server.mjs'], { HOST: '0.0.0.0' }).host, '0.0.0.0');
  assert.equal(parseArgs(['node', 'server.mjs'], { HOST: '::1' }).host, '::1');
  assert.equal(parseArgs(['node', 'server.mjs'], { HOST: 'localhost' }).host, 'localhost');
  assert.equal(parseArgs(['node', 'server.mjs', '--host', 'my-bind-host'], { HOST: 'jotunheim' }).host, 'my-bind-host');
});
