import {
  parseBool,
  parseNumber,
  parsePercentOrFloat,
  setValue,
  deleteKey,
  getValue,
  getSection,
} from './iniEngine.js';
import {
  OBJECT_CATALOG,
  classifySection,
  getFriendlyName,
} from './ra1Catalog.js';
import {
  getGameProfile,
  RA2_ALLIED_COUNTRIES,
  RA2_SOVIET_COUNTRIES,
  YR_YURI_COUNTRIES,
} from './gameProfiles.js';

const RA2_GENERIC_PREREQS = new Set([
  'POWER', 'PROC', 'BARRACKS', 'FACTORY', 'RADAR', 'TECH', 'STUFF',
]);

const ALLIED_LOWER = new Set(RA2_ALLIED_COUNTRIES.map((c) => c.toLowerCase()));
const SOVIET_LOWER = new Set(RA2_SOVIET_COUNTRIES.map((c) => c.toLowerCase()));
const YURI_LOWER = new Set(YR_YURI_COUNTRIES.map((c) => c.toLowerCase()));

/**
 * Parse Owner / side membership for RA1, RA2, and Yuri's Revenge.
 */
export function parseOwner(ownerStr, profile = getGameProfile('ra1'), extra = {}) {
  if (profile.engine === 'ra1') {
    if (!ownerStr || !String(ownerStr).trim()) {
      return { allies: false, soviet: false, yuri: false, side: 'none', countries: [], requiredHouses: [] };
    }
    const tokens = String(ownerStr)
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allies = tokens.includes('allies');
    const soviet = tokens.includes('soviet');
    let side = 'none';
    if (allies && soviet) side = 'both';
    else if (allies) side = 'allies';
    else if (soviet) side = 'soviet';
    return { allies, soviet, yuri: false, side, countries: tokens, requiredHouses: [] };
  }

  // RA2 / YR parsing
  const reqHouses = String(extra.requiredHouses || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const forbidLower = new Set(
    String(extra.forbiddenHouses || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const ownerList = String(ownerStr || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((c) => !forbidLower.has(c.toLowerCase()));

  // Effective country pool: RequiredHouses narrows Owner if set
  const effectiveCountries = reqHouses.length ? reqHouses : ownerList;

  let allies = false;
  let soviet = false;
  let yuri = false;

  for (const c of effectiveCountries) {
    const cl = c.toLowerCase();
    if (ALLIED_LOWER.has(cl) || cl === 'gdi') allies = true;
    else if (SOVIET_LOWER.has(cl) || cl === 'nod') soviet = true;
    else if (YURI_LOWER.has(cl) || cl === 'thirdside') yuri = true;
  }

  // For RA2/YR buildings, Owner often includes ALL countries so captured MCVs can build them.
  // Use AIBasePlanningSide (0=Allies, 1=Soviet, 2=Yuri) or GA/NA/YA prefix + Prerequisite to identify true home faction.
  const sideCount = (allies ? 1 : 0) + (soviet ? 1 : 0) + (yuri ? 1 : 0);
  if (extra.isBuilding && sideCount > 1 && reqHouses.length === 0) {
    const aiSide = String(extra.aiBasePlanningSide ?? '').trim();
    const codeUpper = String(extra.code || '').toUpperCase();
    if (aiSide === '0') {
      allies = true; soviet = false; yuri = false;
    } else if (aiSide === '1') {
      allies = false; soviet = true; yuri = false;
    } else if (aiSide === '2' && profile.hasYuri) {
      allies = false; soviet = false; yuri = true;
    } else if (/^GA|^GT/.test(codeUpper)) {
      allies = true; soviet = false; yuri = false;
    } else if (/^NA|^NT/.test(codeUpper)) {
      allies = false; soviet = true; yuri = false;
    } else if (/^YA|^YT/.test(codeUpper) && profile.hasYuri) {
      allies = false; soviet = false; yuri = true;
    }
  }

  const finalCount = (allies ? 1 : 0) + (soviet ? 1 : 0) + (yuri ? 1 : 0);
  let side = 'none';
  if (finalCount > 1) side = 'both';
  else if (allies) side = 'allies';
  else if (soviet) side = 'soviet';
  else if (yuri) side = 'yuri';

  return {
    allies,
    soviet,
    yuri,
    side,
    countries: ownerList,
    requiredHouses: reqHouses,
    isCountryExclusive: reqHouses.length > 0,
  };
}

export function formatOwner(allies, soviet, yuri = false, profile = getGameProfile('ra1')) {
  if (profile.engine === 'ra1') {
    if (allies && soviet) return 'allies,soviet';
    if (allies) return 'allies';
    if (soviet) return 'soviet';
    return '';
  }
  if (profile.engine === 'ts') {
    if (allies && soviet) return 'GDI,Nod';
    if (allies) return 'GDI';
    if (soviet) return 'Nod';
    return '';
  }
  const out = [];
  if (allies) out.push(...RA2_ALLIED_COUNTRIES);
  if (soviet) out.push(...RA2_SOVIET_COUNTRIES);
  if (yuri && profile.hasYuri) out.push(...YR_YURI_COUNTRIES);
  return out.join(',');
}

/**
 * Parse Warhead Verses string into map of armor -> multiplier (0..n).
 */
export function parseVerses(versesStr, profile = getGameProfile('ra1')) {
  const armors = profile.armorTypes;
  const parts = String(versesStr || '')
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p !== '')
    .map((p) => parsePercentOrFloat(p, 1));
  const map = {};
  armors.forEach((armor, idx) => {
    map[armor] = parts[idx] !== undefined ? parts[idx] : 1;
  });
  return map;
}

export function formatVerses(map, profile = getGameProfile('ra1')) {
  return profile.armorTypes.map((a) => `${Math.round((map[a] ?? 1) * 100)}%`).join(',');
}

/**
 * Compute weapon DPS and effective DPS per armor type using a mergedView.
 */
export function computeWeaponStats(mergedView, weaponName, profile = getGameProfile('ra1')) {
  if (!weaponName || weaponName.toLowerCase() === 'none') return null;
  const sec = mergedView.getSection(weaponName);
  if (!sec) return null;

  const damage = parseNumber(mergedView.getValue(weaponName, 'Damage'), 0);
  const rof = Math.max(1, parseNumber(mergedView.getValue(weaponName, 'ROF'), 15));
  const range = parseNumber(mergedView.getValue(weaponName, 'Range'), 0);
  const speed = parseNumber(mergedView.getValue(weaponName, 'Speed'), 100);
  const burst = Math.max(1, parseNumber(mergedView.getValue(weaponName, 'Burst'), 1));
  const warheadName = mergedView.getValue(weaponName, 'Warhead') || '';
  const projectileName = mergedView.getValue(weaponName, 'Projectile') || '';

  const shotsPerSec = 15 / rof;
  const rawDps = damage * burst * shotsPerSec;

  const versesStr = warheadName ? mergedView.getValue(warheadName, 'Verses') : null;
  const verses = parseVerses(versesStr, profile);
  const dpsByArmor = {};
  for (const armor of profile.armorTypes) {
    dpsByArmor[armor] = +(rawDps * verses[armor]).toFixed(1);
  }

  const aa = projectileName ? parseBool(mergedView.getValue(projectileName, 'AA'), false) : false;
  const ag = projectileName ? parseBool(mergedView.getValue(projectileName, 'AG'), true) : true;
  const asw = projectileName ? parseBool(mergedView.getValue(projectileName, 'ASW'), false) : false;

  return {
    name: sec.name,
    damage,
    rof,
    range,
    speed,
    burst,
    shotsPerSec: +shotsPerSec.toFixed(2),
    rawDps: +rawDps.toFixed(1),
    isHealing: damage < 0,
    warheadName,
    projectileName,
    verses,
    dpsByArmor,
    aa,
    ag,
    asw,
  };
}

/**
 * Compute comprehensive combat & economic telemetry for any unit/building.
 */
export function computeObjectTelemetry(mergedView, sectionName, profile = getGameProfile('ra1')) {
  const cost = parseNumber(mergedView.getValue(sectionName, 'Cost'), 0);
  const strength = parseNumber(mergedView.getValue(sectionName, 'Strength'), 0);
  const power = parseNumber(mergedView.getValue(sectionName, 'Power'), 0);
  const primaryName =
    mergedView.getValue(sectionName, 'Primary') ||
    mergedView.getValue(sectionName, 'Weapon1');
  const secondaryName =
    mergedView.getValue(sectionName, 'Secondary') ||
    mergedView.getValue(sectionName, 'Weapon2');
  const elitePrimaryName =
    mergedView.getValue(sectionName, 'ElitePrimary') ||
    mergedView.getValue(sectionName, 'Elite') ||
    mergedView.getValue(sectionName, 'EliteWeapon1');

  const primary = computeWeaponStats(mergedView, primaryName, profile);
  const secondary = computeWeaponStats(mergedView, secondaryName, profile);
  const elitePrimary = computeWeaponStats(mergedView, elitePrimaryName, profile);

  const combinedDps =
    (primary ? Math.abs(primary.rawDps) : 0) +
    (secondary && secondary.name.toLowerCase() === primary?.name.toLowerCase()
      ? Math.abs(secondary.rawDps)
      : 0);
  const maxDps = Math.max(
    combinedDps,
    primary ? Math.abs(primary.rawDps) : 0,
    secondary ? Math.abs(secondary.rawDps) : 0
  );

  const buildSpeed = parseNumber(mergedView.getValue('General', 'BuildSpeed'), 0.8);
  const estBuildSeconds = cost > 0 ? +(buildSpeed * (cost / 1000) * 60).toFixed(1) : 0;

  return {
    cost,
    strength,
    power,
    primary,
    secondary,
    elitePrimary,
    hpPer100Cr: cost > 0 ? +((strength / cost) * 100).toFixed(1) : 0,
    dpsPer100Cr: cost > 0 && maxDps > 0 ? +((maxDps / cost) * 100).toFixed(2) : 0,
    powerPer100Cr: cost > 0 && power > 0 ? +((power / cost) * 100).toFixed(1) : 0,
    estBuildSeconds,
    maxDps: +maxDps.toFixed(1),
  };
}

function readTypeList(mergedView, sectionName) {
  const sec = mergedView.getSection(sectionName);
  if (!sec) return [];
  const out = [];
  const seen = new Set();
  for (const [, entry] of sec.entries.entries()) {
    const val = String(entry.value || '').trim();
    if (!val || seen.has(val.toLowerCase())) continue;
    seen.add(val.toLowerCase());
    out.push(val);
  }
  return out;
}

/**
 * Collect structured lists of all sections by kind from a mergedView.
 * Supports RA1 (catalog + heuristics) and RA2/YR (explicit type lists).
 */
export function indexMergedSections(mergedView, profile = getGameProfile('ra1')) {
  if (profile.engine !== 'ra1') {
    return indexRA2Sections(mergedView, profile);
  }

  const objects = [];
  const weapons = [];
  const projectiles = [];
  const warheads = [];
  const superweapons = [];
  const other = [];

  for (const [, sec] of mergedView.sections.entries()) {
    const info = classifySection(sec.name, sec.entries);
    if (info.kind === 'object') {
      const owner = parseOwner(mergedView.getValue(sec.name, 'Owner'), profile);
      const techLevel = parseNumber(mergedView.getValue(sec.name, 'TechLevel'), -1);
      const cost = parseNumber(mergedView.getValue(sec.name, 'Cost'), 0);
      const strength = parseNumber(mergedView.getValue(sec.name, 'Strength'), 0);
      const speed = parseNumber(mergedView.getValue(sec.name, 'Speed'), 0);
      const power = parseNumber(mergedView.getValue(sec.name, 'Power'), 0);
      const armor = (mergedView.getValue(sec.name, 'Armor') || 'none').toLowerCase();
      const prereqs = (mergedView.getValue(sec.name, 'Prerequisite') || '')
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

      objects.push({
        code: sec.name,
        name: mergedView.getValue(sec.name, 'Name') || info.name,
        category: info.category,
        role: info.role || sec.docComment || '',
        aftermath: Boolean(info.aftermath) || (sec.sources.has('AFTRMATH.INI') && !sec.sources.has('Rules.ini')),
        overriddenByAftermath: sec.sources.has('AFTRMATH.INI') && sec.sources.has('Rules.ini'),
        sources: Array.from(sec.sources),
        owner,
        techLevel,
        buildable: techLevel >= 0,
        cost,
        strength,
        speed,
        power,
        armor,
        prereqs,
        primary: mergedView.getValue(sec.name, 'Primary') || '',
        secondary: mergedView.getValue(sec.name, 'Secondary') || '',
        elitePrimary: '',
      });
    } else if (info.kind === 'weapon') {
      weapons.push({
        code: sec.name,
        docComment: sec.docComment || '',
        sources: Array.from(sec.sources),
        stats: computeWeaponStats(mergedView, sec.name, profile),
      });
    } else if (info.kind === 'projectile') {
      projectiles.push({
        code: sec.name,
        docComment: sec.docComment || '',
        sources: Array.from(sec.sources),
      });
    } else if (info.kind === 'warhead') {
      warheads.push({
        code: sec.name,
        docComment: sec.docComment || '',
        sources: Array.from(sec.sources),
        verses: parseVerses(mergedView.getValue(sec.name, 'Verses'), profile),
        spread: parseNumber(mergedView.getValue(sec.name, 'Spread'), 1),
      });
    } else if (info.kind === 'other') {
      other.push({ code: sec.name, sources: Array.from(sec.sources) });
    }
  }

  attachWeaponUsers(objects, weapons);
  return { objects, weapons, projectiles, warheads, superweapons, other };
}

function indexRA2Sections(mergedView, profile) {
  const objects = [];
  const weapons = [];
  const projectiles = [];
  const warheads = [];
  const superweapons = [];
  const other = [];

  const infList = readTypeList(mergedView, 'InfantryTypes');
  const vehList = readTypeList(mergedView, 'VehicleTypes');
  const airList = readTypeList(mergedView, 'AircraftTypes');
  const bldList = readTypeList(mergedView, 'BuildingTypes');
  const swList = readTypeList(mergedView, 'SuperWeaponTypes');
  const whList = readTypeList(mergedView, 'Warheads');

  const weaponNameSet = new Set();
  const projectileNameSet = new Set();

  const registerObj = (code, baseType) => {
    const sec = mergedView.getSection(code);
    if (!sec) return;
    const g = (k) => mergedView.getValue(code, k);
    const isBuilding = baseType === 'building';
    const techLevel = parseNumber(g('TechLevel'), -1);
    const cost = parseNumber(g('Cost'), 0);
    const strength = parseNumber(g('Strength'), 0);
    const speed = parseNumber(g('Speed'), 0);
    const power = parseNumber(g('Power'), 0);
    const armor = (g('Armor') || 'none').toLowerCase();
    const buildCat = (g('BuildCat') || '').toLowerCase();
    const naval = parseBool(g('Naval'), false);
    const isCivilian = parseBool(g('Civilian'), false) || (isBuilding && /^CA|^CT|^CB|^CG/.test(code.toUpperCase()));
    const prereqs = (g('Prerequisite') || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const owner = parseOwner(g('Owner'), profile, {
      isBuilding,
      code,
      aiBasePlanningSide: g('AIBasePlanningSide'),
      requiredHouses: g('RequiredHouses'),
      forbiddenHouses: g('ForbiddenHouses'),
    });

    const buildable = techLevel >= 0 && techLevel <= 10 && (owner.side !== 'none' || isBuilding && cost > 0);

    let category = 'vehicles';
    if (baseType === 'infantry') {
      category = isCivilian || (!buildable && /^CIV|^COW|^ALLI|^POLAR|^MONK|^CAMEL|^DINO|^JEEP/.test(code.toUpperCase())) ? 'special' : 'infantry';
    } else if (baseType === 'aircraft') {
      category = 'aircraft';
    } else if (baseType === 'vehicle') {
      if (naval) category = 'ships';
      else if (isCivilian || (!buildable && cost === 0)) category = 'special';
      else category = 'vehicles';
    } else if (baseType === 'building') {
      const isDefense =
        buildCat === 'combat' ||
        parseBool(g('Wall'), false) ||
        parseBool(g('FirestormWall'), false) ||
        parseBool(g('IsBaseDefense'), false) ||
        parseBool(g('EMPulseCannon'), false) ||
        (profile.engine === 'ts' && Boolean(g('Primary') && g('Primary').toLowerCase() !== 'none'));
      if (isCivilian || (!buildable && techLevel < 0 && !g('SuperWeapon'))) {
        category = 'special';
      } else if (isDefense) {
        category = 'defenses';
      } else {
        category = 'buildings';
      }
    }

    const primary = g('Primary') || g('Weapon1') || '';
    const secondary = g('Secondary') || g('Weapon2') || '';
    const elitePrimary = g('ElitePrimary') || g('Elite') || g('EliteWeapon1') || '';
    const eliteSecondary = g('EliteSecondary') || g('EliteWeapon2') || '';

    for (const w of [
      primary, secondary, elitePrimary, eliteSecondary,
      g('OccupyWeapon'), g('EliteOccupyWeapon'),
      g('Weapon1'), g('Weapon2'), g('Weapon3'), g('Weapon4'),
    ]) {
      if (w && w.toLowerCase() !== 'none') weaponNameSet.add(w.toLowerCase());
    }

    const rawName = g('Name') || code;
    const roleParts = [];
    if (owner.isCountryExclusive) {
      roleParts.push(`${owner.requiredHouses.map((h) => profile.countryDisplay[h] || h).join('/')} Exclusive`);
    }
    if (g('SuperWeapon')) roleParts.push(`Grants ${g('SuperWeapon')}`);
    else if (g('Category')) roleParts.push(g('Category'));
    else if (sec.docComment) roleParts.push(sec.docComment);

    const overlayFile = profile.overlayFile || '';
    const fromOverlayOnly = Boolean(overlayFile && sec.sources.has(overlayFile) && !sec.sources.has(profile.primaryFile));
    const overriddenByOverlay = Boolean(overlayFile && sec.sources.has(overlayFile) && sec.sources.has(profile.primaryFile));

    objects.push({
      code: sec.name,
      name: rawName,
      category,
      role: roleParts.join(' · '),
      aftermath: fromOverlayOnly,
      overriddenByAftermath: overriddenByOverlay,
      sources: Array.from(sec.sources),
      owner,
      techLevel,
      buildable,
      cost,
      strength,
      speed,
      power,
      armor,
      prereqs,
      primary,
      secondary,
      elitePrimary,
      superWeapon: g('SuperWeapon') || '',
    });
  };

  infList.forEach((c) => registerObj(c, 'infantry'));
  vehList.forEach((c) => registerObj(c, 'vehicle'));
  airList.forEach((c) => registerObj(c, 'aircraft'));
  bldList.forEach((c) => registerObj(c, 'building'));

  // SuperWeapons
  for (const swCode of swList) {
    const sec = mergedView.getSection(swCode);
    if (!sec) continue;
    const wType = mergedView.getValue(swCode, 'WeaponType');
    if (wType && wType.toLowerCase() !== 'none') weaponNameSet.add(wType.toLowerCase());
    superweapons.push({
      code: sec.name,
      name: mergedView.getValue(swCode, 'Name') || sec.name,
      rechargeTime: parseNumber(mergedView.getValue(swCode, 'RechargeTime'), 0),
      type: mergedView.getValue(swCode, 'Type') || '',
      isPowered: parseBool(mergedView.getValue(swCode, 'IsPowered'), true),
      weaponType: wType || '',
    });
  }

  // Warheads from [Warheads]
  for (const whCode of whList) {
    const sec = mergedView.getSection(whCode);
    if (!sec) continue;
    warheads.push({
      code: sec.name,
      docComment: sec.docComment || '',
      sources: Array.from(sec.sources),
      verses: parseVerses(mergedView.getValue(whCode, 'Verses'), profile),
      spread: parseNumber(
        mergedView.getValue(whCode, 'CellSpread') ?? mergedView.getValue(whCode, 'Spread'),
        0
      ),
    });
  }

  // Also scan for any additional weapon sections (has Damage + Warhead + Projectile)
  for (const [sLower, sec] of mergedView.sections.entries()) {
    const has = (k) => sec.entries.has(k);
    if (weaponNameSet.has(sLower) || (has('damage') && has('warhead') && has('projectile'))) {
      const stats = computeWeaponStats(mergedView, sec.name, profile);
      if (stats) {
        weapons.push({
          code: sec.name,
          docComment: sec.docComment || '',
          sources: Array.from(sec.sources),
          stats,
        });
        if (stats.projectileName) projectileNameSet.add(stats.projectileName.toLowerCase());
      }
    }
  }

  // Projectiles referenced by weapons
  for (const pLower of projectileNameSet) {
    const sec = mergedView.getSection(pLower);
    if (!sec) continue;
    projectiles.push({
      code: sec.name,
      docComment: sec.docComment || '',
      sources: Array.from(sec.sources),
    });
  }
  projectiles.sort((a, b) => a.code.localeCompare(b.code));

  attachWeaponUsers(objects, weapons);
  return { objects, weapons, projectiles, warheads, superweapons, other };
}

function attachWeaponUsers(objects, weapons) {
  const weaponUsers = new Map();
  for (const obj of objects) {
    for (const w of [obj.primary, obj.secondary, obj.elitePrimary]) {
      if (w && w.toLowerCase() !== 'none') {
        const k = w.toLowerCase();
        if (!weaponUsers.has(k)) weaponUsers.set(k, new Set());
        weaponUsers.get(k).add(obj.code);
      }
    }
  }
  for (const w of weapons) {
    w.usedBy = Array.from(weaponUsers.get(w.code.toLowerCase()) || []);
  }
}

/**
 * Side Bulk Modifier — Preview batch changes to a side & category across RA1, RA2, or YR.
 */
export function previewBulkChanges(mergedView, config, profile = getGameProfile('ra1')) {
  const { objects } = indexMergedSections(mergedView, profile);
  const cats = new Set(config.categories || ['all']);
  const results = [];

  for (const obj of objects) {
    if (config.buildableOnly && !obj.buildable) continue;
    if (!cats.has('all') && !cats.has(obj.category)) continue;

    const { allies, soviet, yuri, side } = obj.owner;
    if (config.sideFilter === 'allies' && !allies) continue;
    if (config.sideFilter === 'soviet' && !soviet) continue;
    if (config.sideFilter === 'yuri' && !yuri) continue;
    if (config.sideFilter === 'allies_only' && side !== 'allies') continue;
    if (config.sideFilter === 'soviet_only' && side !== 'soviet') continue;
    if (config.sideFilter === 'yuri_only' && side !== 'yuri') continue;
    if (config.sideFilter === 'both' && side !== 'both') continue;

    const field = config.field;
    const rawOld = mergedView.getValue(obj.code, field);

    if (field === 'Owner') {
      let newAllies = allies;
      let newSoviet = soviet;
      let newYuri = yuri;
      if (config.mode === 'add_owner') {
        if (config.amount === 'allies') newAllies = true;
        if (config.amount === 'soviet') newSoviet = true;
        if (config.amount === 'yuri') newYuri = true;
        if (config.amount === 'both') {
          newAllies = true;
          newSoviet = true;
          if (profile.hasYuri) newYuri = true;
        }
      } else if (config.mode === 'remove_owner') {
        if (config.amount === 'allies') newAllies = false;
        if (config.amount === 'soviet') newSoviet = false;
        if (config.amount === 'yuri') newYuri = false;
      } else if (config.mode === 'set') {
        newAllies = config.amount === 'allies' || config.amount === 'both';
        newSoviet = config.amount === 'soviet' || config.amount === 'both';
        newYuri = profile.hasYuri && (config.amount === 'yuri' || config.amount === 'both');
      }
      const newVal = formatOwner(newAllies, newSoviet, newYuri, profile);
      const oldVal = rawOld || '';
      if (newVal !== oldVal) {
        results.push({
          code: obj.code,
          name: obj.name,
          category: obj.category,
          side: obj.owner.side,
          field,
          oldValue: oldVal,
          newValue: newVal,
          clearRequiredHouses: profile.engine !== 'ra1' && config.mode === 'add_owner' && config.amount === 'both',
        });
      }
      continue;
    }

    if (rawOld === undefined || rawOld === '') continue;
    const oldNum = parseNumber(rawOld, NaN);
    if (Number.isNaN(oldNum)) continue;
    if (field === 'Power' && oldNum === 0 && config.mode === 'percent') continue;
    if ((field === 'Cost' || field === 'Soylent') && oldNum === 0 && config.mode === 'percent') continue;

    let newNum = oldNum;
    const amt = parseFloat(config.amount);
    if (Number.isNaN(amt)) continue;

    if (config.mode === 'percent') {
      newNum = oldNum * (1 + amt / 100);
    } else if (config.mode === 'flat') {
      newNum = oldNum + amt;
    } else if (config.mode === 'set') {
      newNum = amt;
    }

    if (field === 'Cost' || field === 'Soylent') {
      const roundTo = Math.max(1, parseInt(config.roundTo || 5, 10));
      newNum = Math.max(0, Math.round(newNum / roundTo) * roundTo);
    } else if (field === 'Strength') {
      const maxHp = profile.engine === 'ra1' ? 32000 : 50000;
      newNum = Math.max(1, Math.min(maxHp, Math.round(newNum)));
    } else if (field === 'Speed') {
      const maxSpd = obj.category === 'aircraft' ? 40 : 30;
      newNum = Math.max(1, Math.min(maxSpd, Math.round(newNum)));
    } else if (field === 'Sight') {
      // Hard engine limit: RA1/TS/RA2/YR shroud lookup table crashes above Sight=10..11 near map edges!
      newNum = Math.max(0, Math.min(10, Math.round(newNum)));
    } else if (field === 'TechLevel') {
      newNum = Math.max(-1, Math.min(15, Math.round(newNum)));
    } else if (field === 'Points') {
      newNum = Math.max(0, Math.round(newNum));
    } else {
      newNum = Math.round(newNum);
    }

    const newStr = String(newNum);
    if (newStr !== String(rawOld).trim()) {
      results.push({
        code: obj.code,
        name: obj.name,
        category: obj.category,
        side: obj.owner.side,
        field,
        oldValue: String(rawOld).trim(),
        newValue: newStr,
        delta: newNum - oldNum,
      });
    }
  }

  return results;
}

export function applyBulkChanges(targetDoc, changes) {
  let count = 0;
  for (const ch of changes) {
    if (setValue(targetDoc, ch.code, ch.field, ch.newValue)) {
      count++;
    }
    if (ch.clearRequiredHouses) {
      deleteKey(targetDoc, ch.code, 'RequiredHouses');
    }
  }
  return count;
}

/**
 * Build Tech Tree dependencies for a side ('allies' | 'soviet' | 'yuri' | 'all').
 */
export function buildTechTree(mergedView, sideFilter = 'all', profile = getGameProfile('ra1')) {
  const { objects } = indexMergedSections(mergedView, profile);
  const buildable = objects.filter((o) => {
    if (!o.buildable || o.category === 'special') return false;
    if (sideFilter === 'allies') return o.owner.allies;
    if (sideFilter === 'soviet') return o.owner.soviet;
    if (sideFilter === 'yuri') return o.owner.yuri;
    return true;
  });

  const byTier = new Map();
  for (const obj of buildable) {
    const t = obj.techLevel;
    if (!byTier.has(t)) byTier.set(t, []);
    byTier.get(t).push(obj);
  }

  const unlocks = new Map();
  for (const obj of buildable) {
    for (const p of obj.prereqs) {
      if (!unlocks.has(p)) unlocks.set(p, []);
      unlocks.get(p).push(obj);
    }
  }

  const tiers = Array.from(byTier.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([tier, items]) => ({
      tier,
      items: items.sort((a, b) => a.category.localeCompare(b.category) || a.cost - b.cost),
    }));

  return { tiers, unlocks };
}

/**
 * Parse [Powerups] crate table (supports both RA1 3-part and RA2/YR 4-part format).
 */
export function parsePowerups(doc, profile = getGameProfile('ra1')) {
  const sec = getSection(doc, 'Powerups');
  if (!sec) return { items: [], totalShares: 0 };

  const items = [];
  let totalShares = 0;
  for (const line of sec.lines) {
    if (line.type !== 'kv') continue;
    const parts = line.value.split(',').map((s) => s.trim());
    const shares = Math.max(0, parseNumber(parts[0], 0));
    totalShares += shares;
    if (profile.crateHasGoodieFlag) {
      items.push({
        key: line.key,
        shares,
        anim: parts[1] || '<none>',
        goodie: parts[2] || 'no',
        data: parts[3] !== undefined ? parts[3] : '',
        comment: line.inlineComment ? line.inlineComment.replace(/^;\s*/, '') : '',
      });
    } else {
      items.push({
        key: line.key,
        shares,
        anim: parts[1] || 'NONE',
        goodie: '',
        data: parts[2] !== undefined ? parts[2] : '',
        comment: line.inlineComment ? line.inlineComment.replace(/^;\s*/, '') : '',
      });
    }
  }

  for (const it of items) {
    it.percent = totalShares > 0 ? +((it.shares / totalShares) * 100).toFixed(1) : 0;
  }

  return { items, totalShares };
}

/**
 * Validate INI workspace for RA1, RA2, or Yuri's Revenge.
 */
export function validateWorkspace({
  rulesDoc,
  aftermathDoc,
  tutorialDoc,
  mergedView,
  profile = getGameProfile('ra1'),
}) {
  const issues = [];
  const { objects, weapons } = indexMergedSections(mergedView, profile);
  const validSectionsLower = new Set(Array.from(mergedView.sections.keys()));

  // 1. Validate object references & sanity
  for (const obj of objects) {
    const sec = mergedView.getSection(obj.code);
    const weaponSlots =
      profile.engine === 'ra1'
        ? ['Primary', 'Secondary']
        : ['Primary', 'Secondary', 'ElitePrimary', 'EliteSecondary'];

    for (const slot of weaponSlots) {
      const w = mergedView.getValue(obj.code, slot);
      if (w && w.toLowerCase() !== 'none' && !validSectionsLower.has(w.toLowerCase())) {
        issues.push({
          severity: 'error',
          file: sec.entries.get(slot.toLowerCase())?.source || profile.primaryFile,
          section: obj.code,
          key: slot,
          message: `${obj.name} [${obj.code}] references unknown ${slot} weapon "${w}".`,
        });
      }
    }

    for (const pre of obj.prereqs) {
      if (profile.engine !== 'ra1' && RA2_GENERIC_PREREQS.has(pre.toUpperCase())) continue;
      if (!validSectionsLower.has(pre.toLowerCase())) {
        issues.push({
          severity: 'error',
          file: sec.entries.get('prerequisite')?.source || profile.primaryFile,
          section: obj.code,
          key: 'Prerequisite',
          message: `${obj.name} [${obj.code}] has unknown prerequisite "${pre}".`,
        });
      }
    }

    if (
      obj.buildable &&
      obj.cost <= 0 &&
      obj.category !== 'special' &&
      !['FACT', 'FCOM', 'GACNST', 'NACNST', 'YACNST'].includes(obj.code.toUpperCase())
    ) {
      issues.push({
        severity: 'warning',
        file: sec.entries.get('cost')?.source || profile.primaryFile,
        section: obj.code,
        key: 'Cost',
        message: `Buildable ${obj.name} [${obj.code}] has Cost=${obj.cost}.`,
      });
    }

    // Hard Engine Crash Checks on Objects
    const rawCost = mergedView.getValue(obj.code, 'Cost');
    if (rawCost !== undefined && parseNumber(rawCost, 0) < 0) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: sec.entries.get('cost')?.source || profile.primaryFile,
        section: obj.code,
        key: 'Cost',
        message: `CRASH RISK: [${obj.code}] has negative Cost=${rawCost} (credit underflow crash).`,
        fix: { file: sec.entries.get('cost')?.source || profile.primaryFile, section: obj.code, key: 'Cost', value: '100' },
      });
    }

    const rawSight = mergedView.getValue(obj.code, 'Sight');
    if (rawSight !== undefined) {
      const sightVal = parseNumber(rawSight, 0);
      const sightSource = sec.entries.get('sight')?.source || profile.primaryFile;
      const isStaticVanilla12 =
        profile.engine !== 'ra1' &&
        sightVal === 12 &&
        ['YURI', 'CAMEX01'].includes(obj.code.toUpperCase());
      const hardCap = profile.engine === 'ra1' ? 10 : 12;
      if (sightVal > hardCap || (profile.engine !== 'ra1' && sightVal > 11 && obj.speed > 0 && !isStaticVanilla12)) {
        issues.push({
          severity: 'error',
          crashRisk: true,
          file: sightSource,
          section: obj.code,
          key: 'Sight',
          message: `CRASH RISK: ${obj.name} [${obj.code}] has Sight=${sightVal} (engine shroud table crashes above 10–11 near map edges!).`,
          fix: { file: sightSource, section: obj.code, key: 'Sight', value: '10' },
        });
      } else if (sightVal > 10 && !isStaticVanilla12) {
        issues.push({
          severity: 'warning',
          crashRisk: true,
          file: sightSource,
          section: obj.code,
          key: 'Sight',
          message: `${obj.name} [${obj.code}] has Sight=${sightVal} (recommended max is 10 to prevent map-edge shroud crashes).`,
          fix: { file: sightSource, section: obj.code, key: 'Sight', value: '10' },
        });
      }
    }

    const rawStr = mergedView.getValue(obj.code, 'Strength');
    if (rawStr !== undefined) {
      const strVal = parseNumber(rawStr, 1);
      const strSource = sec.entries.get('strength')?.source || profile.primaryFile;
      if (strVal <= 0 && obj.category !== 'special') {
        issues.push({
          severity: 'error',
          crashRisk: true,
          file: strSource,
          section: obj.code,
          key: 'Strength',
          message: `CRASH RISK: ${obj.name} [${obj.code}] has Strength=${strVal} (must be >= 1).`,
          fix: { file: strSource, section: obj.code, key: 'Strength', value: '100' },
        });
      } else if (profile.engine === 'ra1' && strVal > 32767) {
        issues.push({
          severity: 'error',
          crashRisk: true,
          file: strSource,
          section: obj.code,
          key: 'Strength',
          message: `CRASH RISK: ${obj.name} [${obj.code}] Strength=${strVal} overflows RA1 16-bit signed HP limit (32767)!`,
          fix: { file: strSource, section: obj.code, key: 'Strength', value: '32000' },
        });
      }
    }

    const rawSpd = mergedView.getValue(obj.code, 'Speed');
    if (rawSpd !== undefined && obj.category !== 'aircraft' && obj.category !== 'special') {
      const spdVal = parseNumber(rawSpd, 0);
      const spdSource = sec.entries.get('speed')?.source || profile.primaryFile;
      if (spdVal > 40) {
        issues.push({
          severity: 'error',
          crashRisk: true,
          file: spdSource,
          section: obj.code,
          key: 'Speed',
          message: `CRASH RISK: ${obj.name} [${obj.code}] has ground Speed=${spdVal} (>40 causes cell-skipping & pathfinding freezes).`,
          fix: { file: spdSource, section: obj.code, key: 'Speed', value: '25' },
        });
      }
    }

    const rawImg = mergedView.getValue(obj.code, 'Image');
    if (rawImg && rawImg.trim().length > 8) {
      issues.push({
        severity: 'warning',
        file: sec.entries.get('image')?.source || profile.primaryFile,
        section: obj.code,
        key: 'Image',
        message: `[${obj.code}] Image="${rawImg}" exceeds classic 8-character SHP/VXL filename limit.`,
      });
    }

    if (profile.engine === 'yr' && obj.buildable && obj.cost > 0) {
      const rawSoy = mergedView.getValue(obj.code, 'Soylent');
      if (rawSoy !== undefined && parseNumber(rawSoy, 0) > obj.cost) {
        const soySource = sec.entries.get('soylent')?.source || profile.primaryFile;
        issues.push({
          severity: 'warning',
          file: soySource,
          section: obj.code,
          key: 'Soylent',
          message: `[${obj.code}] Soylent (${rawSoy}) > Cost (${obj.cost}) creates an infinite-money exploit in Yuri's Grinder.`,
          fix: { file: soySource, section: obj.code, key: 'Soylent', value: String(obj.cost) },
        });
      }
    }

    if (profile.engine === 'ra1' && sec.entries.has('repariable')) {
      issues.push({
        severity: 'info',
        file: sec.entries.get('repariable').source,
        section: obj.code,
        key: 'Repariable',
        message: `[${obj.code}] uses Westwood's original typo "Repariable" instead of "Repairable".`,
      });
    }
  }

  // 2. Validate weapons -> Projectile, Warhead refs & hard crash limits (ROF, Speed)
  for (const w of weapons) {
    const sec = mergedView.getSection(w.code);
    for (const refKey of ['Projectile', 'Warhead']) {
      const refVal = mergedView.getValue(w.code, refKey);
      if (refVal && refVal.toLowerCase() !== 'none' && !validSectionsLower.has(refVal.toLowerCase())) {
        issues.push({
          severity: 'error',
          file: sec.entries.get(refKey.toLowerCase())?.source || profile.primaryFile,
          section: w.code,
          key: refKey,
          message: `Weapon [${w.code}] references unknown ${refKey} "${refVal}".`,
        });
      }
    }

    const rawRof = mergedView.getValue(w.code, 'ROF');
    if (rawRof !== undefined && parseNumber(rawRof, 1) <= 0) {
      const rofSrc = sec.entries.get('rof')?.source || profile.primaryFile;
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: rofSrc,
        section: w.code,
        key: 'ROF',
        message: `CRASH RISK: Weapon [${w.code}] has ROF=${rawRof} (0 or negative causes an infinite firing loop / freeze!).`,
        fix: { file: rofSrc, section: w.code, key: 'ROF', value: '1' },
      });
    }

    const rawWSpd = mergedView.getValue(w.code, 'Speed');
    if (rawWSpd !== undefined) {
      const wSpd = parseNumber(rawWSpd, 1);
      const projName = mergedView.getValue(w.code, 'Projectile') || '';
      const projInviso = projName ? parseBool(mergedView.getValue(projName, 'Inviso'), false) : false;
      const projDropping = projName ? parseBool(mergedView.getValue(projName, 'Dropping'), false) : false;
      const projVertical = projName ? parseBool(mergedView.getValue(projName, 'Vertical'), false) : false;
      const isFloater = parseBool(mergedView.getValue(w.code, 'Floater'), false);
      if (wSpd < 0 || (wSpd === 0 && !projInviso && !projDropping && !projVertical && !isFloater)) {
        const spdSrc = sec.entries.get('speed')?.source || profile.primaryFile;
        issues.push({
          severity: 'error',
          crashRisk: true,
          file: spdSrc,
          section: w.code,
          key: 'Speed',
          message: `CRASH RISK: Weapon [${w.code}] has projectile Speed=${rawWSpd} (freezes non-instant projectiles mid-air!).`,
          fix: { file: spdSrc, section: w.code, key: 'Speed', value: '20' },
        });
      }
    }
  }

  // 2b. Validate Warheads (RA1 Explosion 0..6 range & Verses count)
  const { warheads } = indexMergedSections(mergedView, profile);
  for (const wh of warheads) {
    const sec = mergedView.getSection(wh.code);
    if (!sec) continue;
    if (profile.engine === 'ra1') {
      const rawExp = mergedView.getValue(wh.code, 'Explosion');
      if (rawExp !== undefined) {
        const expNum = parseNumber(rawExp, 0);
        if (expNum < 0 || expNum > 6) {
          const expSrc = sec.entries.get('explosion')?.source || profile.primaryFile;
          issues.push({
            severity: 'error',
            crashRisk: true,
            file: expSrc,
            section: wh.code,
            key: 'Explosion',
            message: `CRASH RISK: Warhead [${wh.code}] has Explosion=${rawExp} (RA1 only supports 0..6!).`,
            fix: { file: expSrc, section: wh.code, key: 'Explosion', value: '4' },
          });
        }
      }
    }
    const rawVerses = mergedView.getValue(wh.code, 'Verses');
    if (rawVerses) {
      const parts = rawVerses.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length !== profile.armorTypes.length) {
        issues.push({
          severity: 'error',
          crashRisk: true,
          file: sec.entries.get('verses')?.source || profile.primaryFile,
          section: wh.code,
          key: 'Verses',
          message: `Warhead [${wh.code}] Verses has ${parts.length} entries (expected ${profile.armorTypes.length} for ${profile.shortName}).`,
        });
      }
    }
  }

  // 2c. Validate [General] BuildSpeed > 0
  const rawBuildSpeed = mergedView.getValue('General', 'BuildSpeed');
  if (rawBuildSpeed !== undefined && parseNumber(rawBuildSpeed, 1) <= 0) {
    const bsSrc = mergedView.getEntry('General', 'BuildSpeed')?.source || profile.primaryFile;
    issues.push({
      severity: 'error',
      crashRisk: true,
      file: bsSrc,
      section: 'General',
      key: 'BuildSpeed',
      message: `CRASH RISK: [General] BuildSpeed=${rawBuildSpeed} (<=0 causes division-by-zero / infinite build time!).`,
      fix: { file: bsSrc, section: 'General', key: 'BuildSpeed', value: '.7' },
    });
  }

  // 3. RA1 AI ratio sum check
  if (profile.engine === 'ra1' && rulesDoc) {
    const aiRatioKeys = [
      'RefineryRatio', 'BarracksRatio', 'WarRatio', 'DefenseRatio',
      'AARatio', 'TeslaRatio', 'HelipadRatio', 'AirstripRatio',
    ];
    let ratioSum = 0;
    for (const k of aiRatioKeys) {
      ratioSum += parsePercentOrFloat(getValue(rulesDoc, 'AI', k), 0);
    }
    if (ratioSum > 0 && ratioSum < 1.0) {
      issues.push({
        severity: 'warning',
        file: rulesDoc.filename,
        section: 'AI',
        key: 'RefineryRatio',
        message: `AI building ratios total ${(ratioSum * 100).toFixed(0)}%. Westwood notes the total should exceed 100% so AI keeps expanding.`,
      });
    }
  }

  // 4. RA1 TUTORIAL.INI line length limits
  if (profile.engine === 'ra1' && tutorialDoc) {
    const tutSec = getSection(tutorialDoc, 'Tutorial');
    if (tutSec) {
      for (const line of tutSec.lines) {
        if (line.type !== 'kv') continue;
        const len = line.value.length;
        if (len > 41) {
          issues.push({
            severity: 'error',
            file: tutorialDoc.filename,
            section: 'Tutorial',
            key: line.key,
            message: `Tutorial string #${line.key} is ${len} chars (exceeds 41-char hard limit).`,
          });
        } else if (len > 38) {
          issues.push({
            severity: 'warning',
            file: tutorialDoc.filename,
            section: 'Tutorial',
            key: line.key,
            message: `Tutorial string #${line.key} is ${len} chars (exceeds 38-char DOS Aftermath safe limit).`,
          });
        }
      }
    }
  }

  return issues;
}

/**
 * Built-in one-click Red Alert 1 Rule Mod Presets.
 */
export const MOD_PRESETS = [
  {
    id: 'fast_skirmish',
    name: 'Fast-Paced Skirmish',
    badge: 'Popular',
    description:
      'Doubles build speed, boosts ore & gem values by 40%, cuts superweapon recharge times in half, enables MCV undeploy and smarter player unit scatter/return fire.',
    apply({ rulesDoc }) {
      setValue(rulesDoc, 'General', 'BuildSpeed', '.4');
      setValue(rulesDoc, 'General', 'GoldValue', '35');
      setValue(rulesDoc, 'General', 'GemValue', '70');
      setValue(rulesDoc, 'General', 'GrowthRate', '1');
      setValue(rulesDoc, 'General', 'MCVUndeploy', 'yes');
      setValue(rulesDoc, 'General', 'PlayerReturnFire', 'yes');
      setValue(rulesDoc, 'General', 'PlayerAutoCrush', 'yes');
      setValue(rulesDoc, 'Recharge', 'Chrono', '4');
      setValue(rulesDoc, 'Recharge', 'GPS', '4');
      setValue(rulesDoc, 'Recharge', 'IronCurtain', '5');
      setValue(rulesDoc, 'Recharge', 'Nuke', '6');
      setValue(rulesDoc, 'Recharge', 'ParaBomb', '6');
      setValue(rulesDoc, 'Recharge', 'Paratrooper', '4');
      setValue(rulesDoc, 'Recharge', 'SpyPlane', '2');
      setValue(rulesDoc, 'MultiplayerDefaults', 'Money', '15000');
      setValue(rulesDoc, 'MultiplayerDefaults', 'MaxMoney', '20000');
    },
  },
  {
    id: 'all_tech_sandbox',
    name: 'All-Tech Sandbox (Cross-Faction)',
    badge: 'Sandbox',
    description:
      'Allows BOTH Allies and Soviet to build every faction unit, ship, aircraft, defense, and superweapon.',
    apply({ rulesDoc, aftermathDoc, mergedView, profile }) {
      const { objects } = indexMergedSections(mergedView, profile);
      for (const obj of objects) {
        if (obj.buildable && obj.category !== 'special') {
          setValue(rulesDoc, obj.code, 'Owner', 'allies,soviet');
          if (aftermathDoc && getSection(aftermathDoc, obj.code)) {
            setValue(aftermathDoc, obj.code, 'Owner', 'allies,soviet');
          }
        }
      }
    },
  },
  {
    id: 'unlock_hidden',
    name: 'Unlock Secret & Expansion Units',
    badge: 'Fun',
    description:
      'Makes hidden/campaign units buildable: Phase Transport (STNK), Helicarrier (CARR), Warrior/Fire/Scout Ants, Supply Truck (TRUK), and Fake Sub Pen.',
    apply({ rulesDoc, aftermathDoc }) {
      const targetAfter = aftermathDoc || rulesDoc;
      setValue(targetAfter, 'STNK', 'TechLevel', '10');
      setValue(targetAfter, 'STNK', 'Owner', 'allies,soviet');
      setValue(targetAfter, 'CARR', 'TechLevel', '10');
      setValue(targetAfter, 'CARR', 'Owner', 'allies,soviet');
      setValue(rulesDoc, 'TRUK', 'TechLevel', '3');
      setValue(rulesDoc, 'TRUK', 'Owner', 'allies,soviet');
      setValue(rulesDoc, 'ANT1', 'TechLevel', '5');
      setValue(rulesDoc, 'ANT1', 'Owner', 'allies,soviet');
      setValue(rulesDoc, 'ANT1', 'Prerequisite', 'weap');
      setValue(rulesDoc, 'ANT2', 'TechLevel', '6');
      setValue(rulesDoc, 'ANT2', 'Owner', 'allies,soviet');
      setValue(rulesDoc, 'ANT2', 'Prerequisite', 'weap');
      setValue(rulesDoc, 'ANT3', 'TechLevel', '7');
      setValue(rulesDoc, 'ANT3', 'Owner', 'allies,soviet');
      setValue(rulesDoc, 'ANT3', 'Prerequisite', 'weap');
      setValue(rulesDoc, 'SPEF', 'TechLevel', '3');
    },
  },
  {
    id: 'super_economy',
    name: 'Mega Economy & Rich Ore',
    badge: 'Economy',
    description:
      'Massive starting cash (25,000), huge harvester capacity (40 bails), double gold/gem values, rapid ore regrowth, explosive harvesters, and 100% sell refund.',
    apply({ rulesDoc }) {
      setValue(rulesDoc, 'MultiplayerDefaults', 'Money', '25000');
      setValue(rulesDoc, 'MultiplayerDefaults', 'MaxMoney', '50000');
      setValue(rulesDoc, 'General', 'BailCount', '40');
      setValue(rulesDoc, 'General', 'GoldValue', '50');
      setValue(rulesDoc, 'General', 'GemValue', '100');
      setValue(rulesDoc, 'General', 'GrowthRate', '1');
      setValue(rulesDoc, 'General', 'RefundPercent', '100%');
      setValue(rulesDoc, 'General', 'OreExplosive', 'yes');
      setValue(rulesDoc, 'PROC', 'Storage', '5000');
      setValue(rulesDoc, 'SILO', 'Storage', '4000');
      setValue(rulesDoc, 'POWR', 'Power', '200');
      setValue(rulesDoc, 'APWR', 'Power', '400');
    },
  },
  {
    id: 'half_cost_chaos',
    name: '50% Cost Chaos Mode',
    badge: 'Chaos',
    description:
      'Cuts credit cost of all buildable units, ships, infantry, aircraft, and buildings in half (rounded to nearest 5 credits) for huge armies!',
    apply({ rulesDoc, aftermathDoc, mergedView, profile }) {
      const changes = previewBulkChanges(
        mergedView,
        {
          sideFilter: 'all',
          categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
          buildableOnly: true,
          field: 'Cost',
          mode: 'percent',
          amount: -50,
          roundTo: 5,
        },
        profile
      );
      for (const ch of changes) {
        if (aftermathDoc && getSection(aftermathDoc, ch.code)) {
          setValue(aftermathDoc, ch.code, 'Cost', ch.newValue);
        }
        if (getSection(rulesDoc, ch.code)) {
          setValue(rulesDoc, ch.code, 'Cost', ch.newValue);
        }
      }
    },
  },
  {
    id: 'hardcore_ai',
    name: 'Aggressive Smarter Skirmish AI',
    badge: 'AI',
    description:
      'Makes computer opponents attack sooner and more frequently, expand with more refineries & war factories, maintain high power surplus, and disable CompEasyBonus.',
    apply({ rulesDoc }) {
      setValue(rulesDoc, 'AI', 'AttackInterval', '1.5');
      setValue(rulesDoc, 'AI', 'AttackDelay', '2');
      setValue(rulesDoc, 'AI', 'AutocreateTime', '2.5');
      setValue(rulesDoc, 'AI', 'InfantryReserve', '1500');
      setValue(rulesDoc, 'AI', 'PowerSurplus', '100');
      setValue(rulesDoc, 'AI', 'BaseSizeAdd', '6');
      setValue(rulesDoc, 'AI', 'RefineryLimit', '6');
      setValue(rulesDoc, 'AI', 'WarLimit', '4');
      setValue(rulesDoc, 'AI', 'BarracksLimit', '3');
      setValue(rulesDoc, 'AI', 'CompEasyBonus', 'no');
      setValue(rulesDoc, 'AI', 'Paranoid', 'yes');
      setValue(rulesDoc, 'Normal', 'BuildSlowdown', 'no');
      setValue(rulesDoc, 'Normal', 'BuildDelay', '.01');
      setValue(rulesDoc, 'Difficult', 'BuildSlowdown', 'no');
      setValue(rulesDoc, 'Difficult', 'BuildDelay', '.005');
    },
  },
];

/**
 * Built-in one-click Red Alert 2 & Yuri's Revenge Rule Mod Presets.
 */
export const RA2_MOD_PRESETS = [
  {
    id: 'ra2_fast_skirmish',
    name: 'Fast-Paced RA2/YR Skirmish',
    badge: 'Popular',
    description:
      'Doubles production speed, raises starting cash to $20,000, halves veterancy XP needed (faster Elite ranks!), and cuts all Superweapon cooldowns in half.',
    apply({ rulesDoc, mergedView, profile }) {
      setValue(rulesDoc, 'General', 'BuildSpeed', '.35');
      setValue(rulesDoc, 'General', 'VeteranRatio', '1.5');
      setValue(rulesDoc, 'MultiplayerDialogSettings', 'Money', '20000');
      setValue(rulesDoc, 'MultiplayerDialogSettings', 'MaxMoney', '50000');
      setValue(rulesDoc, 'MultiplayerDialogSettings', 'MCVRedeploys', 'yes');
      const { superweapons } = indexMergedSections(mergedView, profile);
      for (const sw of superweapons) {
        if (sw.rechargeTime > 1) {
          setValue(rulesDoc, sw.code, 'RechargeTime', String(Math.max(1, +(sw.rechargeTime * 0.5).toFixed(1))));
        }
      }
    },
  },
  {
    id: 'ra2_unlock_exclusives',
    name: 'Unlock All Country Exclusives',
    badge: 'Popular',
    description:
      'Removes RequiredHouses restrictions so every Allied country can build Snipers, Grand Cannons, Tank Destroyers & Black Eagles, and every Soviet country can build Desolators, Demolition Trucks, Terrorists & Tesla Tanks!',
    apply({ rulesDoc, mergedView, profile }) {
      const { objects } = indexMergedSections(mergedView, profile);
      for (const obj of objects) {
        if (obj.owner.isCountryExclusive) {
          deleteKey(rulesDoc, obj.code, 'RequiredHouses');
        }
      }
    },
  },
  {
    id: 'ra2_all_tech',
    name: 'Unholy All-Tech Sandbox',
    badge: 'Sandbox',
    description:
      'Allows Allies, Soviet (and Yuri in YR!) to build every buildable unit, ship, aircraft, defense, and superweapon regardless of faction or country.',
    apply({ rulesDoc, mergedView, profile }) {
      const allOwners = formatOwner(true, true, profile.hasYuri, profile);
      const { objects } = indexMergedSections(mergedView, profile);
      for (const obj of objects) {
        if (obj.buildable && obj.category !== 'special') {
          setValue(rulesDoc, obj.code, 'Owner', allOwners);
          deleteKey(rulesDoc, obj.code, 'RequiredHouses');
          deleteKey(rulesDoc, obj.code, 'ForbiddenHouses');
        }
      }
    },
  },
  {
    id: 'ra2_superweapon_frenzy',
    name: 'Superweapon Frenzy',
    badge: 'Chaos',
    description:
      'Cuts every Superweapon recharge time to 2–3 minutes (Nuke, Lightning Storm, Chronosphere, Iron Curtain, Psychic Dominator, Genetic Mutator) and removes BuildLimit caps!',
    apply({ rulesDoc, mergedView, profile }) {
      const { superweapons, objects } = indexMergedSections(mergedView, profile);
      for (const sw of superweapons) {
        setValue(rulesDoc, sw.code, 'RechargeTime', String(Math.min(2.5, Math.max(1, +(sw.rechargeTime * 0.3).toFixed(1)))));
      }
      for (const obj of objects) {
        if (obj.superWeapon) {
          setValue(rulesDoc, obj.code, 'BuildLimit', '5');
        }
      }
    },
  },
  {
    id: 'ra2_mega_economy',
    name: 'Mega Economy & Abundant Power',
    badge: 'Economy',
    description:
      '$30,000 starting credits, 100% sell refund, +50% Ore Purifier bonus, doubled Power Plant & Bio Reactor output, and cheaper harvesters.',
    apply({ rulesDoc }) {
      setValue(rulesDoc, 'MultiplayerDialogSettings', 'Money', '30000');
      setValue(rulesDoc, 'MultiplayerDialogSettings', 'MaxMoney', '60000');
      setValue(rulesDoc, 'General', 'RefundPercent', '100%');
      setValue(rulesDoc, 'General', 'PurifierBonus', '50%');
      for (const [b, pwr] of [['GAPOWR', '400'], ['NAPOWR', '300'], ['NANRCT', '2000'], ['YAPOWR', '350']]) {
        if (getSection(rulesDoc, b)) setValue(rulesDoc, b, 'Power', pwr);
      }
      for (const h of ['CMIN', 'HARV', 'SMIN']) {
        if (getSection(rulesDoc, h)) setValue(rulesDoc, h, 'Cost', '800');
      }
    },
  },
  {
    id: 'ra2_half_cost',
    name: '50% Cost Chaos Mode',
    badge: 'Chaos',
    description:
      'Cuts credit costs of all buildable infantry, vehicles, ships, aircraft, buildings, and defenses by 50% (rounded to nearest 10 credits) for massive battles!',
    apply({ rulesDoc, mergedView, profile }) {
      const changes = previewBulkChanges(
        mergedView,
        {
          sideFilter: 'all',
          categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
          buildableOnly: true,
          field: 'Cost',
          mode: 'percent',
          amount: -50,
          roundTo: 10,
        },
        profile
      );
      applyBulkChanges(rulesDoc, changes);
    },
  },
];

/**
 * Built-in one-click Tiberian Sun & Firestorm Rule Mod Presets.
 */
export const TS_MOD_PRESETS = [
  {
    id: 'ts_fast_skirmish',
    name: 'Fast-Paced TS / Firestorm Skirmish',
    badge: 'Popular',
    description:
      'Doubles build speed, raises starting cash to $20,000, halves veterancy XP needed, and cuts Ion Cannon, Cluster Missile, EMP, and Firestorm recharge times in half.',
    apply({ rulesDoc, mergedView, profile }) {
      setValue(rulesDoc, 'General', 'BuildSpeed', '.4');
      setValue(rulesDoc, 'General', 'VeteranRatio', '1.5');
      setValue(rulesDoc, 'MultiplayerDefaults', 'Money', '20000');
      setValue(rulesDoc, 'MultiplayerDefaults', 'MaxMoney', '50000');
      const { superweapons } = indexMergedSections(mergedView, profile);
      for (const sw of superweapons) {
        if (sw.rechargeTime > 1) {
          setValue(rulesDoc, sw.code, 'RechargeTime', String(Math.max(1, +(sw.rechargeTime * 0.5).toFixed(1))));
        }
      }
    },
  },
  {
    id: 'ts_all_tech',
    name: 'All-Tech Sandbox (GDI + Nod Combined)',
    badge: 'Sandbox',
    description:
      'Allows BOTH GDI and Nod to build every unit, mech, aircraft, defense, and superweapon (Mammoth Mk.II, Titans, Juggernauts, Cyborg Reapers, Obelisks, Stealth Tanks, Ion Cannon, Missile Silo).',
    apply({ rulesDoc, aftermathDoc, mergedView, profile }) {
      const { objects } = indexMergedSections(mergedView, profile);
      for (const obj of objects) {
        if (obj.buildable && obj.category !== 'special') {
          if (getSection(rulesDoc, obj.code)) setValue(rulesDoc, obj.code, 'Owner', 'GDI,Nod');
          if (aftermathDoc && getSection(aftermathDoc, obj.code)) setValue(aftermathDoc, obj.code, 'Owner', 'GDI,Nod');
        }
      }
    },
  },
  {
    id: 'ts_uncap_heroes',
    name: 'Uncap Super Units & Heroes',
    badge: 'Fun',
    description:
      'Removes the BuildLimit=1 cap on Mammoth Mk.II (HMEC), Cyborg Commando (CYC2), Ghost Stalker (GHOST), Mutant Hijacker (HIJACK), and lowers Mammoth Mk.II cost to $2,200!',
    apply({ rulesDoc, aftermathDoc }) {
      for (const code of ['HMEC', 'CYC2', 'GHOST', 'HIJACK']) {
        if (getSection(rulesDoc, code)) deleteKey(rulesDoc, code, 'BuildLimit');
        if (aftermathDoc && getSection(aftermathDoc, code)) deleteKey(aftermathDoc, code, 'BuildLimit');
      }
      if (getSection(rulesDoc, 'HMEC')) setValue(rulesDoc, 'HMEC', 'Cost', '2200');
      if (aftermathDoc && getSection(aftermathDoc, 'HMEC')) setValue(aftermathDoc, 'HMEC', 'Cost', '2200');
    },
  },
  {
    id: 'ts_superweapon_frenzy',
    name: 'Superweapon Frenzy',
    badge: 'Chaos',
    description:
      'Cuts Ion Cannon, Cluster Missile, Chemical Missile, EMP Cannon, and Firestorm Defense cooldowns to 2–3 minutes and boosts Ion Cannon damage!',
    apply({ rulesDoc, mergedView, profile }) {
      const { superweapons } = indexMergedSections(mergedView, profile);
      for (const sw of superweapons) {
        setValue(rulesDoc, sw.code, 'RechargeTime', String(Math.min(2.5, Math.max(1, +(sw.rechargeTime * 0.35).toFixed(1)))));
      }
      setValue(rulesDoc, 'General', 'IonCannonDamage', '1200');
    },
  },
  {
    id: 'ts_mega_economy',
    name: 'Mega Economy & Rich Tiberium',
    badge: 'Economy',
    description:
      '$30,000 starting credits, 100% sell refund, faster Tiberium growth, doubled Power Plant & Turbine output, and cheaper Harvesters.',
    apply({ rulesDoc }) {
      setValue(rulesDoc, 'MultiplayerDefaults', 'Money', '30000');
      setValue(rulesDoc, 'MultiplayerDefaults', 'MaxMoney', '60000');
      setValue(rulesDoc, 'General', 'RefundPercent', '100%');
      setValue(rulesDoc, 'General', 'GrowthRate', '1');
      for (const [b, pwr] of [['GAPOWR', '200'], ['GAPOWRUP', '120'], ['NAPOWR', '200'], ['NAAPWR', '400']]) {
        if (getSection(rulesDoc, b)) setValue(rulesDoc, b, 'Power', pwr);
      }
      if (getSection(rulesDoc, 'HARV')) setValue(rulesDoc, 'HARV', 'Cost', '800');
    },
  },
  {
    id: 'ts_half_cost',
    name: '50% Cost Chaos Mode',
    badge: 'Chaos',
    description:
      'Cuts credit costs of all buildable GDI & Nod units, mechs, aircraft, buildings, and defenses by 50% (rounded to nearest 10 credits)!',
    apply({ rulesDoc, aftermathDoc, mergedView, profile }) {
      const changes = previewBulkChanges(
        mergedView,
        {
          sideFilter: 'all',
          categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
          buildableOnly: true,
          field: 'Cost',
          mode: 'percent',
          amount: -50,
          roundTo: 10,
        },
        profile
      );
      for (const ch of changes) {
        if (getSection(rulesDoc, ch.code)) setValue(rulesDoc, ch.code, 'Cost', ch.newValue);
        if (aftermathDoc && getSection(aftermathDoc, ch.code)) setValue(aftermathDoc, ch.code, 'Cost', ch.newValue);
      }
    },
  },
];

export function getPresetsForGame(gameId = 'ra1') {
  if (gameId === 'ra1' || gameId === 'ra1r') return MOD_PRESETS;
  if (gameId === 'ts') return TS_MOD_PRESETS;
  return RA2_MOD_PRESETS;
}

export function formatFriendlyObjectLabel(code) {
  const friendly = getFriendlyName(code);
  return friendly === code ? code : `${friendly} (${code})`;
}
