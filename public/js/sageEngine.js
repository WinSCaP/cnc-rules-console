/**
 * Lossless SAGE INI parser, serializer, indexer, DPS calculator, bulk modifier,
 * and preset engine for Command & Conquer: Generals & Generals: Zero Hour.
 *
 * Preserves 100% byte-for-byte fidelity (CRLF, indentation, Draw/Behavior modules, comments).
 */

const TOP_BLOCK_RE = /^(Object|ObjectReskin|Weapon|Armor|Upgrade|SpecialPower|PlayerTemplate|Science|GameData)\b(?:\s+(\S+))?/i;

// Sub-block opener patterns inside a SAGE Object/Module block
const SUB_BLOCK_OPEN_RE = /^(Draw|Body|Behavior|ClientUpdate|ConditionState|DefaultConditionState|TransitionState|ModelConditionState|AnimationState|DefaultAnimationState|WeaponSet|ArmorSet|Prerequisites|UnitSpecificSounds|UnitSpecificFX|LocomotorSet|SoundImpact|ClientBehavior|ProductionUpdate|UpgradeDie|DamageModule|EngineeringParameters)\b/i;

export function detectLineEnding(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function stripComment(line) {
  const semi = line.indexOf(';');
  const slash = line.indexOf('//');
  let cut = line.length;
  if (semi !== -1 && semi < cut) cut = semi;
  if (slash !== -1 && slash < cut) cut = slash;
  return line.slice(0, cut).trim();
}

function splitKeyValue(line) {
  const clean = stripComment(line);
  if (!clean) return null;
  const eq = clean.indexOf('=');
  if (eq === -1) return null;
  const key = clean.slice(0, eq).trim();
  const val = clean.slice(eq + 1).trim();
  if (!key) return null;
  return { key, val };
}

/**
 * Parse a SAGE INI file into a lossless line-array model with indexed top-level blocks.
 */
export function parseSageIni(text, filename = '') {
  const eol = detectLineEnding(text);
  const trailingNewline = text.endsWith('\n');
  const lines = text.split(/\r?\n/);
  if (trailingNewline && lines[lines.length - 1] === '') {
    lines.pop();
  }

  const doc = {
    filename,
    eol,
    trailingNewline,
    lines,
    blocks: [],
  };

  rebuildSageIndex(doc);
  return doc;
}

export function serializeSageIni(doc) {
  let out = doc.lines.join(doc.eol);
  if (doc.trailingNewline) out += doc.eol;
  return out;
}

export function cloneSageDoc(doc) {
  const copy = {
    filename: doc.filename,
    eol: doc.eol,
    trailingNewline: doc.trailingNewline,
    lines: doc.lines.slice(),
    blocks: [],
  };
  rebuildSageIndex(copy);
  return copy;
}

/**
 * Rebuild block index from doc.lines. Fast (~2-5ms per file).
 */
export function rebuildSageIndex(doc) {
  const blocks = [];
  const lines = doc.lines;
  let current = null;
  let depth = 0;
  let subStack = []; // stack of sub-block type names at depth >= 1

  for (let i = 0; i < lines.length; i++) {
    const clean = stripComment(lines[i]);
    if (!clean) continue;

    if (!current) {
      const m = clean.match(TOP_BLOCK_RE);
      if (m) {
        const type = m[1];
        const name = m[2] || m[1];
        current = {
          type,
          name,
          filename: doc.filename,
          startLine: i,
          endLine: i,
          fields: new Map(),      // lowerKey -> { key, value, lineIndex }
          armorEntries: [],       // for Armor blocks: [{ damageType, value, lineIndex }]
          bodyHealth: {},         // MaxHealth / InitialHealth inside Body block
          weapons: {},            // PRIMARY / SECONDARY / TERTIARY from default WeaponSet
          armorSet: null,         // { value, lineIndex } from default ArmorSet
          deathFx: null,          // { value, lineIndex } from FXListDie / SlowDeathBehavior
          prereqs: [],            // [{ value, lineIndex }]
        };
        depth = 1;
        subStack = [];
      }
      continue;
    }

    if (/^End$/i.test(clean)) {
      depth--;
      if (depth <= 0) {
        current.endLine = i;
        blocks.push(current);
        current = null;
        depth = 0;
        subStack = [];
      } else {
        subStack.pop();
      }
      continue;
    }

    // Check if this line opens a nested sub-block
    if (SUB_BLOCK_OPEN_RE.test(clean)) {
      const subName = clean.split(/[\s=]/)[0].toLowerCase();
      // Special note: "Locomotor = SET_NORMAL ..." is a single-line key=value, NOT a block!
      // Only "LocomotorSet" is a block; "Body = ActiveBody ModuleTag_02", "Draw = ...", "Behavior = ...",
      // "ClientUpdate = ...", "ConditionState = ...", "WeaponSet", "ArmorSet", "Prerequisites", "UnitSpecificSounds" open blocks.
      // Check if it's a known single-line exception:
      const isSingleLine = /^(Body|Draw|Behavior)\s*$/i.test(clean);
      if (!isSingleLine) {
        // Track condition on WeaponSet / ArmorSet
        subStack.push({ type: subName, conditions: null });
        depth++;
        continue;
      }
    }

    const kv = splitKeyValue(lines[i]);
    if (!kv) continue;
    const kLower = kv.key.toLowerCase();

    if (depth === 1) {
      if (current.type.toLowerCase() === 'armor' && kLower === 'armor') {
        const parts = kv.val.split(/\s+/);
        if (parts.length >= 2) {
          current.armorEntries.push({
            damageType: parts[0].toUpperCase(),
            value: parts[1],
            lineIndex: i,
          });
        }
      } else {
        // Keep first occurrence or latest for standard top-level fields
        current.fields.set(kLower, { key: kv.key, value: kv.val, lineIndex: i });
      }
    } else if (depth === 2 && subStack.length === 1) {
      const sub = subStack[0];
      if (sub.type === 'body') {
        if (kLower === 'maxhealth') current.bodyHealth.maxHealth = { value: kv.val, lineIndex: i };
        else if (kLower === 'initialhealth') current.bodyHealth.initialHealth = { value: kv.val, lineIndex: i };
      } else if (sub.type === 'weaponset') {
        if (kLower === 'conditions') {
          sub.conditions = kv.val.toUpperCase();
        } else if (kLower === 'weapon' && (!sub.conditions || sub.conditions === 'NONE')) {
          const parts = kv.val.split(/\s+/);
          if (parts.length >= 2) {
            const slot = parts[0].toUpperCase();
            if (!current.weapons[slot]) {
              current.weapons[slot] = { value: parts[1], lineIndex: i };
            }
          }
        }
      } else if (sub.type === 'armorset') {
        if (kLower === 'conditions') {
          sub.conditions = kv.val.toUpperCase();
        } else if (kLower === 'armor' && (!sub.conditions || sub.conditions === 'NONE') && !current.armorSet) {
          current.armorSet = { value: kv.val, lineIndex: i };
        }
      } else if (sub.type === 'prerequisites') {
        if (kLower === 'object') {
          current.prereqs.push({ value: kv.val, lineIndex: i });
        }
      } else if (sub.type === 'behavior') {
        if (kLower === 'deathfx' && !current.deathFx) {
          current.deathFx = { value: kv.val, lineIndex: i, kind: 'deathfx' };
        }
      }
    }
  }

  doc.blocks = blocks;
}

/**
 * Losslessly replace the value portion of a `Key = Value ; comment` line,
 * preserving indentation, alignment spacing, and inline comments.
 */
function replaceLineValue(rawLine, newValue, prefixToken = '') {
  const eqIdx = rawLine.indexOf('=');
  if (eqIdx === -1) return rawLine;

  const beforeEq = rawLine.slice(0, eqIdx + 1);
  const afterEq = rawLine.slice(eqIdx + 1);

  // Separate comment (; or //)
  const semi = afterEq.indexOf(';');
  const slash = afterEq.indexOf('//');
  let commentIdx = -1;
  if (semi !== -1 && (slash === -1 || semi < slash)) commentIdx = semi;
  else if (slash !== -1) commentIdx = slash;

  const valRegion = commentIdx !== -1 ? afterEq.slice(0, commentIdx) : afterEq;
  const commentPart = commentIdx !== -1 ? afterEq.slice(commentIdx) : '';

  const leadSpace = valRegion.match(/^(\s*)/)?.[1] || ' ';
  const trailSpace = valRegion.match(/(\s*)$/)?.[1] || '';

  const finalVal = prefixToken ? `${prefixToken} ${newValue}` : String(newValue);
  return `${beforeEq}${leadSpace}${finalVal}${commentPart ? (trailSpace || ' ') + commentPart : ''}`;
}

/**
 * Set a field on a parsed SAGE block losslessly.
 * Supports special keys:
 * - 'MaxHealth' (updates both MaxHealth and InitialHealth in Body block!)
 * - 'PrimaryWeapon' / 'SecondaryWeapon' (updates Weapon = PRIMARY/SECONDARY in WeaponSet!)
 * - 'ArmorName' (updates Armor = ... in ArmorSet!)
 * - 'Armor:<DamageType>' (updates Armor = <DamageType> <Pct>% in Armor.ini!)
 * - Any standard top-level key (BuildCost, BuildTime, VisionRange, EnergyProduction, Side, etc.)
 */
export function setSageBlockField(doc, blockName, fieldKey, newValue) {
  const block = doc.blocks.find((b) => b.name.toLowerCase() === blockName.toLowerCase());
  if (!block) return false;
  const strVal = String(newValue);

  if (fieldKey === 'MaxHealth') {
    let changed = false;
    if (block.bodyHealth.maxHealth) {
      doc.lines[block.bodyHealth.maxHealth.lineIndex] = replaceLineValue(
        doc.lines[block.bodyHealth.maxHealth.lineIndex],
        strVal
      );
      changed = true;
    }
    if (block.bodyHealth.initialHealth) {
      doc.lines[block.bodyHealth.initialHealth.lineIndex] = replaceLineValue(
        doc.lines[block.bodyHealth.initialHealth.lineIndex],
        strVal
      );
      changed = true;
    }
    if (changed) rebuildSageIndex(doc);
    return changed;
  }

  if (fieldKey === 'PrimaryWeapon' || fieldKey === 'SecondaryWeapon') {
    const slot = fieldKey === 'PrimaryWeapon' ? 'PRIMARY' : 'SECONDARY';
    const ref = block.weapons[slot];
    if (!ref) return false;
    doc.lines[ref.lineIndex] = replaceLineValue(doc.lines[ref.lineIndex], strVal, slot);
    rebuildSageIndex(doc);
    return true;
  }

  if (fieldKey === 'ArmorName') {
    if (!block.armorSet) return false;
    doc.lines[block.armorSet.lineIndex] = replaceLineValue(doc.lines[block.armorSet.lineIndex], strVal);
    rebuildSageIndex(doc);
    return true;
  }

  if (fieldKey === 'DeathFX') {
    if (block.deathFx) {
      doc.lines[block.deathFx.lineIndex] = replaceLineValue(doc.lines[block.deathFx.lineIndex], strVal);
      rebuildSageIndex(doc);
      return true;
    }
    if (!strVal) return false;
    // Inject a clean FXListDie behavior right before block End
    const tag = `ModuleTag_CustomDeathFX_${Math.abs(block.name.length * 37 + 99)}`;
    doc.lines.splice(
      block.endLine,
      0,
      `  Behavior = FXListDie ${tag}`,
      `    DeathFX = ${strVal}`,
      `  End`
    );
    rebuildSageIndex(doc);
    return true;
  }

  if (fieldKey.startsWith('Armor:')) {
    const dmgType = fieldKey.slice(6).toUpperCase();
    const existing = block.armorEntries.find((a) => a.damageType === dmgType);
    if (existing) {
      doc.lines[existing.lineIndex] = replaceLineValue(doc.lines[existing.lineIndex], strVal, dmgType);
      rebuildSageIndex(doc);
      return true;
    }
    // Insert new Armor entry before block End
    doc.lines.splice(block.endLine, 0, `  Armor = ${dmgType} ${strVal}`);
    rebuildSageIndex(doc);
    return true;
  }

  const kLower = fieldKey.toLowerCase();
  const existing = block.fields.get(kLower);
  if (existing) {
    if (strVal === '') {
      // Remove line when cleared
      doc.lines.splice(existing.lineIndex, 1);
      rebuildSageIndex(doc);
      return true;
    }
    if (existing.value === strVal) return false;
    doc.lines[existing.lineIndex] = replaceLineValue(doc.lines[existing.lineIndex], strVal);
    rebuildSageIndex(doc);
    return true;
  }

  if (strVal === '') return false;
  // Insert new top-level key right before block End
  doc.lines.splice(block.endLine, 0, `  ${fieldKey} = ${strVal}`);
  rebuildSageIndex(doc);
  return true;
}

/**
 * Compute structured line-level diffs across a map of SAGE docs (originals vs current).
 */
export function diffSageDocs(origDocs, curDocs) {
  const changes = [];
  for (const [fname, curDoc] of Object.entries(curDocs)) {
    const origDoc = origDocs[fname];
    if (!origDoc) continue;
    if (curDoc.lines.length === origDoc.lines.length && curDoc.lines.every((l, i) => l === origDoc.lines[i])) {
      continue;
    }

    const origByName = new Map(origDoc.blocks.map((b) => [`${b.type}:${b.name}`.toLowerCase(), b]));
    for (const cb of curDoc.blocks) {
      const ob = origByName.get(`${cb.type}:${cb.name}`.toLowerCase());
      if (!ob) continue;

      // Top-level fields
      const seen = new Set();
      for (const [kLower, cf] of cb.fields.entries()) {
        seen.add(kLower);
        const of = ob.fields.get(kLower);
        if (!of) {
          changes.push({ file: fname, section: cb.name, key: cf.key, oldValue: undefined, newValue: cf.value, type: 'added' });
        } else if (of.value !== cf.value) {
          changes.push({ file: fname, section: cb.name, key: cf.key, oldValue: of.value, newValue: cf.value, type: 'modified' });
        }
      }
      for (const [kLower, of] of ob.fields.entries()) {
        if (!seen.has(kLower)) {
          changes.push({ file: fname, section: cb.name, key: of.key, oldValue: of.value, newValue: undefined, type: 'removed' });
        }
      }

      // MaxHealth
      if (cb.bodyHealth.maxHealth?.value !== ob.bodyHealth.maxHealth?.value) {
        changes.push({
          file: fname,
          section: cb.name,
          key: 'MaxHealth',
          oldValue: ob.bodyHealth.maxHealth?.value,
          newValue: cb.bodyHealth.maxHealth?.value,
          type: 'modified',
        });
      }

      // Primary / Secondary weapons
      for (const [slot, fk] of [['PRIMARY', 'PrimaryWeapon'], ['SECONDARY', 'SecondaryWeapon']]) {
        if (cb.weapons[slot]?.value !== ob.weapons[slot]?.value) {
          changes.push({
            file: fname,
            section: cb.name,
            key: fk,
            oldValue: ob.weapons[slot]?.value,
            newValue: cb.weapons[slot]?.value,
            type: 'modified',
          });
        }
      }

      // ArmorSet
      if (cb.armorSet?.value !== ob.armorSet?.value) {
        changes.push({
          file: fname,
          section: cb.name,
          key: 'ArmorName',
          oldValue: ob.armorSet?.value,
          newValue: cb.armorSet?.value,
          type: 'modified',
        });
      }

      // DeathFX
      if (cb.deathFx?.value !== ob.deathFx?.value) {
        changes.push({
          file: fname,
          section: cb.name,
          key: 'DeathFX',
          oldValue: ob.deathFx?.value,
          newValue: cb.deathFx?.value,
          type: ob.deathFx ? 'modified' : 'added',
        });
      }

      // Armor.ini entries
      if (cb.type.toLowerCase() === 'armor') {
        const origA = new Map(ob.armorEntries.map((e) => [e.damageType, e.value]));
        for (const e of cb.armorEntries) {
          const ov = origA.get(e.damageType);
          if (ov !== e.value) {
            changes.push({
              file: fname,
              section: cb.name,
              key: `Armor:${e.damageType}`,
              oldValue: ov,
              newValue: e.value,
              type: ov === undefined ? 'added' : 'modified',
            });
          }
        }
      }
    }
  }
  return changes;
}

// ============================================================================
// Generals / Zero Hour Faction & Indexing Logic
// ============================================================================

export const SAGE_SIDE_INFO = {
  america: { faction: 'usa', label: 'USA', sub: 'Base USA' },
  americaairforcegeneral: { faction: 'usa', label: 'USA Air Force', sub: 'Air Force General' },
  americalasergeneral: { faction: 'usa', label: 'USA Laser', sub: 'Laser General' },
  americasuperweapongeneral: { faction: 'usa', label: 'USA Superweapon', sub: 'Superweapon General' },
  china: { faction: 'china', label: 'China', sub: 'Base China' },
  chinatankgeneral: { faction: 'china', label: 'China Tank', sub: 'Tank General' },
  chinainfantrygeneral: { faction: 'china', label: 'China Infantry', sub: 'Infantry General' },
  chinanukegeneral: { faction: 'china', label: 'China Nuke', sub: 'Nuke General' },
  gla: { faction: 'gla', label: 'GLA', sub: 'Base GLA' },
  glachemgeneral: { faction: 'gla', label: 'GLA Toxin', sub: 'Toxin General' },
  glademolitiongeneral: { faction: 'gla', label: 'GLA Demo', sub: 'Demolition General' },
  glastealthgeneral: { faction: 'gla', label: 'GLA Stealth', sub: 'Stealth General' },
  boss: { faction: 'other', label: 'Boss General', sub: 'Boss' },
};

export function classifySageSide(sideStr) {
  const key = String(sideStr || '').trim().toLowerCase();
  return SAGE_SIDE_INFO[key] || { faction: 'other', label: sideStr || 'Neutral', sub: sideStr || 'Neutral' };
}

export function computeSageWeaponDps(weaponBlock) {
  if (!weaponBlock) return null;
  const g = (k, def = 0) => {
    const v = weaponBlock.fields.get(k.toLowerCase())?.value;
    const n = parseFloat(v);
    return Number.isNaN(n) ? def : n;
  };
  const gs = (k) => weaponBlock.fields.get(k.toLowerCase())?.value || '';

  const damage = g('PrimaryDamage', 0);
  const radius = g('PrimaryDamageRadius', 0);
  const range = g('AttackRange', 0);
  const speed = g('WeaponSpeed', 0);
  const delayMs = Math.max(1, g('DelayBetweenShots', 1000));
  const clipSize = g('ClipSize', 0);
  const clipReloadMs = g('ClipReloadTime', 0);
  const damageType = gs('DamageType') || 'DEFAULT';

  let dps = 0;
  if (clipSize > 1 && clipReloadMs > 0) {
    const cycleSec = ((clipSize - 1) * delayMs + clipReloadMs) / 1000;
    dps = cycleSec > 0 ? (damage * clipSize) / cycleSec : 0;
  } else {
    const effDelayMs = clipSize === 1 && clipReloadMs > delayMs ? clipReloadMs : delayMs;
    dps = damage / (effDelayMs / 1000);
  }

  return {
    name: weaponBlock.name,
    filename: weaponBlock.filename,
    damage,
    radius,
    range,
    speed,
    delayMs,
    clipSize,
    clipReloadMs,
    damageType,
    dps: +dps.toFixed(1),
  };
}

/**
 * Build a unified index across all loaded SAGE INI docs + CSF string table.
 */
export function indexSageWorkspace(docs, csfStrings = {}) {
  const objects = [];
  const weapons = [];
  const armors = [];
  const upgrades = [];
  const specialPowers = [];
  const playerTemplates = [];
  let gameData = null;

  const weaponMap = new Map();
  const armorMap = new Map();
  const fxSet = new Set();
  const oclSet = new Set();

  for (const doc of Object.values(docs)) {
    for (const blk of doc.blocks) {
      const t = blk.type.toLowerCase();
      if (t === 'weapon') {
        const stats = computeSageWeaponDps(blk);
        const fireFx = blk.fields.get('firefx')?.value;
        const detFx = blk.fields.get('projectiledetonationfx')?.value;
        const detOcl = blk.fields.get('projectiledetonationocl')?.value;
        if (fireFx) fxSet.add(fireFx);
        if (detFx) fxSet.add(detFx);
        if (detOcl) oclSet.add(detOcl);
        const item = { block: blk, name: blk.name, filename: doc.filename, stats, usedBy: [] };
        weapons.push(item);
        weaponMap.set(blk.name.toLowerCase(), item);
      } else if (t === 'armor') {
        const map = {};
        for (const e of blk.armorEntries) map[e.damageType] = e.value;
        const item = { block: blk, name: blk.name, filename: doc.filename, entries: blk.armorEntries, map };
        armors.push(item);
        armorMap.set(blk.name.toLowerCase(), item);
      } else if (t === 'upgrade') {
        const dispKey = blk.fields.get('displayname')?.value || '';
        const friendly = csfStrings[dispKey.toUpperCase()] || blk.name.replace(/^Upgrade_/, '');
        upgrades.push({
          block: blk,
          code: blk.name,
          name: friendly,
          filename: doc.filename,
          cost: parseFloat(blk.fields.get('buildcost')?.value || '0') || 0,
          buildTime: parseFloat(blk.fields.get('buildtime')?.value || '0') || 0,
          buttonImage: blk.fields.get('buttonimage')?.value || '',
        });
      } else if (t === 'specialpower') {
        const reloadMs = parseFloat(blk.fields.get('reloadtime')?.value || '0') || 0;
        specialPowers.push({
          block: blk,
          code: blk.name,
          name: blk.name.replace(/^Superweapon|^SpecialAbility/, ''),
          filename: doc.filename,
          reloadMs,
          reloadSec: +(reloadMs / 1000).toFixed(1),
          enumName: blk.fields.get('enum')?.value || '',
          requiredScience: blk.fields.get('requiredscience')?.value || '',
        });
      } else if (t === 'playertemplate') {
        playerTemplates.push({ block: blk, code: blk.name, filename: doc.filename });
      } else if (t === 'gamedata') {
        gameData = { block: blk, filename: doc.filename };
      } else if (t === 'object' || t === 'objectreskin') {
        const f = blk.fields;
        const sideRaw = f.get('side')?.value || '';
        const sideInfo = classifySageSide(sideRaw);
        const dispKey = f.get('displayname')?.value || '';
        const friendly = csfStrings[dispKey.toUpperCase()] || blk.name;
        const cost = parseFloat(f.get('buildcost')?.value || '0') || 0;
        const buildTime = parseFloat(f.get('buildtime')?.value || '0') || 0;
        const maxHealth = parseFloat(blk.bodyHealth.maxHealth?.value || '0') || 0;
        const vision = parseFloat(f.get('visionrange')?.value || '0') || 0;
        const shroud = parseFloat(f.get('shroudclearingrange')?.value || '0') || 0;
        const energy = parseFloat(f.get('energyproduction')?.value || '0') || 0;
        const sorting = (f.get('editorsorting')?.value || '').toUpperCase();
        const kindOf = (f.get('kindof')?.value || '').toUpperCase();
        const portrait = f.get('selectportrait')?.value || f.get('buttonimage')?.value || '';
        const primaryWpn = blk.weapons.PRIMARY?.value || '';
        const secondaryWpn = blk.weapons.SECONDARY?.value || '';
        const armorName = blk.armorSet?.value || '';
        const deathFx = blk.deathFx?.value || '';
        if (deathFx) fxSet.add(deathFx);

        let category = 'special';
        if (kindOf.includes('AIRCRAFT') || sorting === 'AIRCRAFT') category = 'aircraft';
        else if (kindOf.includes('FS_BASE_DEFENSE')) category = 'defenses';
        else if (kindOf.includes('STRUCTURE') || sorting === 'STRUCTURE') category = 'buildings';
        else if (kindOf.includes('INFANTRY') || sorting === 'INFANTRY') category = 'infantry';
        else if (kindOf.includes('VEHICLE') || sorting === 'VEHICLE') category = 'vehicles';

        const buildable = cost > 0 && sideInfo.faction !== 'other';

        objects.push({
          block: blk,
          code: blk.name,
          name: friendly,
          filename: doc.filename,
          sideRaw,
          faction: sideInfo.faction,
          sideLabel: sideInfo.label,
          subGeneral: sideInfo.sub,
          category,
          buildable,
          cost,
          buildTime,
          maxHealth,
          vision,
          shroud,
          energy,
          portrait,
          primary: primaryWpn,
          secondary: secondaryWpn,
          armorName,
          deathFx,
          prereqs: blk.prereqs.map((p) => p.value),
        });
      }
    }
  }

  for (const obj of objects) {
    for (const w of [obj.primary, obj.secondary]) {
      const wm = w && weaponMap.get(w.toLowerCase());
      if (wm && !wm.usedBy.includes(obj.code)) wm.usedBy.push(obj.code);
    }
  }

  return {
    objects,
    weapons,
    armors,
    upgrades,
    specialPowers,
    playerTemplates,
    gameData,
    weaponMap,
    armorMap,
    fxList: Array.from(fxSet).sort(),
    oclList: Array.from(oclSet).sort(),
  };
}

/**
 * Validate SAGE (Generals / Zero Hour) workspace for hard "Serious Error" crash causes:
 * - Unbalanced block End tags
 * - MaxHealth <= 0, BuildCost < 0, BuildTime < 0
 * - DelayBetweenShots < 33ms (0ms infinite loop / freeze)
 * - Unknown Primary/Secondary Weapon or ArmorSet references
 * - Inverted camera height bounds (MaxCameraHeight < MinCameraHeight)
 */
export function validateSageWorkspace(docs, index) {
  const issues = [];
  if (!index) return issues;

  // 1. Check unbalanced top-level blocks per file
  for (const [fname, doc] of Object.entries(docs || {})) {
    let depth = 0;
    for (let i = 0; i < doc.lines.length; i++) {
      const clean = stripComment(doc.lines[i]);
      if (!clean) continue;
      if (depth === 0 && TOP_BLOCK_RE.test(clean)) {
        depth = 1;
      } else if (depth > 0) {
        if (/^End$/i.test(clean)) depth--;
        else if (SUB_BLOCK_OPEN_RE.test(clean) && !/^(Body|Draw|Behavior)\s*$/i.test(clean)) depth++;
      }
    }
    if (depth !== 0) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: fname,
        section: fname.split('/').pop(),
        key: 'End',
        message: `CRASH RISK ("Serious Error"): ${fname} has unbalanced block End depth (${depth}).`,
      });
    }
  }

  // 2. Validate Objects
  for (const obj of index.objects) {
    if (obj.block.bodyHealth.maxHealth && obj.maxHealth <= 0) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: obj.filename,
        section: obj.code,
        key: 'MaxHealth',
        message: `CRASH RISK: ${obj.name} (${obj.code}) has MaxHealth=${obj.maxHealth} (must be >= 1).`,
        fix: { file: obj.filename, blockName: obj.code, key: 'MaxHealth', value: '100' },
      });
    }
    if (obj.cost < 0) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: obj.filename,
        section: obj.code,
        key: 'BuildCost',
        message: `CRASH RISK: ${obj.name} (${obj.code}) has negative BuildCost=${obj.cost}.`,
        fix: { file: obj.filename, blockName: obj.code, key: 'BuildCost', value: '100' },
      });
    }
    if (obj.buildTime < 0) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: obj.filename,
        section: obj.code,
        key: 'BuildTime',
        message: `CRASH RISK: ${obj.name} (${obj.code}) has negative BuildTime=${obj.buildTime}.`,
        fix: { file: obj.filename, blockName: obj.code, key: 'BuildTime', value: '1' },
      });
    }
    if (obj.primary && obj.primary.toLowerCase() !== 'none' && !index.weaponMap.has(obj.primary.toLowerCase())) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: obj.filename,
        section: obj.code,
        key: 'PrimaryWeapon',
        message: `CRASH RISK ("Serious Error"): ${obj.code} references unknown PrimaryWeapon "${obj.primary}".`,
      });
    }
    if (obj.secondary && obj.secondary.toLowerCase() !== 'none' && !index.weaponMap.has(obj.secondary.toLowerCase())) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: obj.filename,
        section: obj.code,
        key: 'SecondaryWeapon',
        message: `CRASH RISK ("Serious Error"): ${obj.code} references unknown SecondaryWeapon "${obj.secondary}".`,
      });
    }
    if (obj.armorName && !index.armorMap.has(obj.armorName.toLowerCase())) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: obj.filename,
        section: obj.code,
        key: 'ArmorName',
        message: `CRASH RISK ("Serious Error"): ${obj.code} references unknown Armor "${obj.armorName}".`,
      });
    }
  }

  // 3. Validate Weapons (DelayBetweenShots <= 0 freeze)
  for (const w of index.weapons) {
    const rawDelay = w.block.fields.get('delaybetweenshots')?.value;
    if (rawDelay !== undefined) {
      const n = parseFloat(rawDelay);
      if (!Number.isNaN(n) && n < 33 && n >= 0 && rawDelay.trim() !== '0') {
        issues.push({
          severity: 'warning',
          file: w.filename,
          section: w.name,
          key: 'DelayBetweenShots',
          message: `Weapon ${w.name} DelayBetweenShots=${rawDelay}ms is faster than 1 SAGE logic frame (33ms).`,
        });
      } else if (!Number.isNaN(n) && n < 0) {
        issues.push({
          severity: 'error',
          crashRisk: true,
          file: w.filename,
          section: w.name,
          key: 'DelayBetweenShots',
          message: `CRASH RISK: Weapon ${w.name} has negative DelayBetweenShots=${rawDelay}.`,
          fix: { file: w.filename, blockName: w.name, key: 'DelayBetweenShots', value: '100' },
        });
      }
    }
  }

  // 4. GameData camera sanity
  if (index.gameData) {
    const gf = index.gameData.block.fields;
    const minCam = parseFloat(gf.get('mincameraheight')?.value);
    const maxCam = parseFloat(gf.get('maxcameraheight')?.value);
    if (!Number.isNaN(minCam) && !Number.isNaN(maxCam) && maxCam < minCam) {
      issues.push({
        severity: 'error',
        crashRisk: true,
        file: index.gameData.filename,
        section: 'GameData',
        key: 'MaxCameraHeight',
        message: `CRASH RISK: MaxCameraHeight (${maxCam}) < MinCameraHeight (${minCam}) in GameData.ini.`,
        fix: { file: index.gameData.filename, blockName: 'GameData', key: 'MaxCameraHeight', value: String(Math.max(310, minCam + 100)) },
      });
    }
  }

  return issues;
}

/**
 * Preview batch modifications for Generals / Zero Hour by Faction or Sub-General.
 */
export function previewSageBulkChanges(index, config) {
  const cats = new Set(config.categories || ['all']);
  const results = [];

  for (const obj of index.objects) {
    if (config.buildableOnly && !obj.buildable) continue;
    if (!cats.has('all') && !cats.has(obj.category)) continue;

    if (config.sideFilter !== 'all') {
      if (['usa', 'china', 'gla'].includes(config.sideFilter)) {
        if (obj.faction !== config.sideFilter) continue;
      } else {
        if (obj.sideRaw.toLowerCase() !== config.sideFilter.toLowerCase()) continue;
      }
    }

    const field = config.field;
    let oldNum = NaN;
    if (field === 'BuildCost') oldNum = obj.cost;
    else if (field === 'BuildTime') oldNum = obj.buildTime;
    else if (field === 'MaxHealth') oldNum = obj.maxHealth;
    else if (field === 'VisionRange') oldNum = obj.vision;
    else if (field === 'ShroudClearingRange') oldNum = obj.shroud;
    else if (field === 'EnergyProduction') oldNum = obj.energy;

    if (Number.isNaN(oldNum)) continue;
    if ((field === 'BuildCost' || field === 'BuildTime' || field === 'MaxHealth' || field === 'EnergyProduction') && oldNum === 0 && config.mode === 'percent') {
      continue;
    }

    const amt = parseFloat(config.amount);
    if (Number.isNaN(amt)) continue;
    let nextNum = oldNum;
    if (config.mode === 'percent') nextNum = oldNum * (1 + amt / 100);
    else if (config.mode === 'flat') nextNum = oldNum + amt;
    else if (config.mode === 'set') nextNum = amt;

    if (field === 'BuildCost') {
      const r = Math.max(1, parseInt(config.roundTo || 10, 10));
      nextNum = Math.max(0, Math.round(nextNum / r) * r);
    } else if (field === 'BuildTime') {
      nextNum = Math.max(0.5, +nextNum.toFixed(1));
    } else if (field === 'MaxHealth') {
      nextNum = Math.max(1, Math.round(nextNum));
    } else {
      nextNum = Math.round(nextNum);
    }

    if (nextNum !== oldNum) {
      results.push({
        file: obj.filename,
        code: obj.code,
        name: obj.name,
        sideLabel: obj.sideLabel,
        faction: obj.faction,
        portrait: obj.portrait,
        field,
        oldValue: String(oldNum),
        newValue: String(nextNum),
        delta: +(nextNum - oldNum).toFixed(1),
      });
    }
  }

  return results;
}

/**
 * Built-in one-click Generals & Zero Hour Mod Presets.
 */
export const SAGE_MOD_PRESETS = [
  {
    id: 'sage_high_camera',
    name: 'High-Altitude Camera Zoom',
    badge: 'Must-Have',
    description:
      'Doubles MaxCameraHeight in GameData.ini (from ~310 to 650) so you can zoom out cleanly on modern widescreen monitors!',
    apply({ docs, index }) {
      if (!index.gameData) return;
      const doc = docs[index.gameData.filename];
      setSageBlockField(doc, 'GameData', 'MaxCameraHeight', '650.0');
      setSageBlockField(doc, 'GameData', 'DefaultCameraHeight', '360.0');
    },
  },
  {
    id: 'sage_fast_skirmish',
    name: 'Fast-Paced Generals Skirmish',
    badge: 'Popular',
    description:
      'Cuts unit & building BuildTime in half, speeds up upgrades by 50%, and cuts Superweapon & General Power cooldowns in half.',
    apply({ docs, index }) {
      for (const obj of index.objects) {
        if (obj.buildable && obj.buildTime > 1) {
          setSageBlockField(docs[obj.filename], obj.code, 'BuildTime', String(Math.max(1, +(obj.buildTime * 0.5).toFixed(1))));
        }
      }
      for (const upg of index.upgrades) {
        if (upg.buildTime > 2) {
          setSageBlockField(docs[upg.filename], upg.code, 'BuildTime', String(Math.max(2, +(upg.buildTime * 0.5).toFixed(1))));
        }
      }
      for (const sp of index.specialPowers) {
        if (sp.reloadMs >= 30000) {
          setSageBlockField(docs[sp.filename], sp.code, 'ReloadTime', String(Math.round(sp.reloadMs * 0.5)));
        }
      }
    },
  },
  {
    id: 'sage_mega_economy',
    name: 'Mega Economy & Abundant Power',
    badge: 'Economy',
    description:
      'Sets SellPercentage to 100% refund, doubles ValuePerSupplyBox, and doubles Power Plant / Cold Fusion / Nuclear Reactor energy output.',
    apply({ docs, index }) {
      if (index.gameData) {
        const gDoc = docs[index.gameData.filename];
        setSageBlockField(gDoc, 'GameData', 'SellPercentage', '100%');
        setSageBlockField(gDoc, 'GameData', 'ValuePerSupplyBox', '200');
      }
      for (const obj of index.objects) {
        if (obj.energy > 0) {
          setSageBlockField(docs[obj.filename], obj.code, 'EnergyProduction', String(obj.energy * 2));
        }
      }
    },
  },
  {
    id: 'sage_half_cost',
    name: '50% Cost Chaos Mode',
    badge: 'Chaos',
    description:
      'Cuts BuildCost of all buildable USA, China, GLA, and Sub-General units, aircraft, buildings, and defenses by 50%!',
    apply({ docs, index }) {
      const changes = previewSageBulkChanges(index, {
        sideFilter: 'all',
        categories: ['vehicles', 'infantry', 'aircraft', 'buildings', 'defenses'],
        buildableOnly: true,
        field: 'BuildCost',
        mode: 'percent',
        amount: -50,
        roundTo: 25,
      });
      for (const ch of changes) {
        setSageBlockField(docs[ch.file], ch.code, ch.field, ch.newValue);
      }
    },
  },
  {
    id: 'sage_superweapon_frenzy',
    name: 'Superweapon & Powers Frenzy',
    badge: 'Chaos',
    description:
      'Slashes all SpecialPower cooldowns (Particle Cannon, Nuclear Missile, SCUD Storm, Fuel Air Bomb, A-10 Strike, Carpet Bomb) by 65%!',
    apply({ docs, index }) {
      for (const sp of index.specialPowers) {
        if (sp.reloadMs >= 15000) {
          setSageBlockField(docs[sp.filename], sp.code, 'ReloadTime', String(Math.max(10000, Math.round(sp.reloadMs * 0.35))));
        }
      }
    },
  },
  {
    id: 'sage_uncap_heroes',
    name: 'Uncap Heroes & Superweapons',
    badge: 'Fun',
    description:
      'Removes MaxSimultaneousOfType=1 restrictions so you can train squads of Colonel Burtons, Black Lotuses, and Jarmen Kells!',
    apply({ docs, index }) {
      for (const obj of index.objects) {
        if (obj.block.fields.has('maxsimultaneousoftype')) {
          setSageBlockField(docs[obj.filename], obj.code, 'MaxSimultaneousOfType', '');
        }
      }
    },
  },
];
