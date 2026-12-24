#!/usr/bin/env node
/**
 * Extract original read-only INI files (and Generals CSF string tables) from your own
 * installed Command & Conquer games (Steam, EA App, Origin, or CD) into ./originals/<game>/.
 *
 * Strictly READ-ONLY on your game installation folders.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MixArchive } from './mixEngine.mjs';
import { BigArchive } from './bigEngine.mjs';
import { detectGameDir } from './gameLocator.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function findCaseInsensitive(dir, name) {
  try {
    const entries = await fs.readdir(dir);
    const match = entries.find((e) => e.toLowerCase() === name.toLowerCase());
    return match ? path.join(dir, match) : null;
  } catch {
    return null;
  }
}

async function openMix(dir, name) {
  const p = await findCaseInsensitive(dir, name);
  if (!p) return null;
  const st = await fs.stat(p);
  const m = new MixArchive({ filePath: p, baseOffset: 0, byteLength: st.size });
  await m.parseHeader();
  return m;
}

async function openBig(dir, name) {
  const p = await findCaseInsensitive(dir, name);
  if (!p) return null;
  const b = new BigArchive(p);
  await b.parseHeader();
  return b;
}

function wantSageIniPath(normPath) {
  const lp = normPath.toLowerCase();
  if (!lp.startsWith('data/ini/') || !lp.endsWith('.ini')) return false;
  if (lp.startsWith('data/ini/mappedimages/texturesize_512/')) return true;
  if (
    [
      'data/ini/gamedata.ini',
      'data/ini/weapon.ini',
      'data/ini/armor.ini',
      'data/ini/upgrade.ini',
      'data/ini/specialpower.ini',
      'data/ini/playertemplate.ini',
      'data/ini/science.ini',
      'data/ini/aidata.ini',
      'data/ini/default/aidata.ini',
      'data/ini/locomotor.ini',
    ].includes(lp)
  ) {
    return true;
  }
  if (lp.startsWith('data/ini/object/')) {
    const base = path.basename(lp);
    if (/(civilian|nature|hulk|cine|system|prop|weaponobjects|gc_)/.test(base)) return false;
    return true;
  }
  return false;
}

export async function extractGameOriginals(gameId, gameDir, outDir) {
  await fs.mkdir(outDir, { recursive: true });
  const extracted = [];

  if (gameId === 'ra1' || gameId === 'ra1r') {
    const raMix = await openMix(gameDir, 'REDALERT.MIX');
    const localMix = raMix ? await raMix.openNestedMix('local.mix', 'ra1') : null;
    const exp2 = await openMix(gameDir, 'EXPAND2.MIX');
    const exp1 = await openMix(gameDir, 'EXPAND.MIX');

    const rulesName = gameId === 'ra1r' ? 'RULES.INI' : 'Rules.ini';
    const sources = [
      [rulesName, [localMix, raMix]],
      ['AFTRMATH.INI', [exp2, localMix]],
      ['MPLAYER.INI', [exp2, localMix]],
      ['TUTORIAL.INI', [exp2, exp1, localMix]],
      ['MISSION.INI', [exp2, exp1, localMix]],
    ];
    for (const [fname, archList] of sources) {
      for (const arch of archList) {
        if (!arch) continue;
        const buf = await arch.readFileByName(fname, 'ra1');
        if (buf) {
          await fs.writeFile(path.join(outDir, fname), buf);
          extracted.push(fname);
          break;
        }
      }
    }
  } else if (gameId === 'ts') {
    const patch = await openMix(gameDir, 'patch.mix');
    const exp1 = await openMix(gameDir, 'expand01.mix');
    const tibsun = await openMix(gameDir, 'TIBSUN.MIX');
    const local = tibsun ? await tibsun.openNestedMix('local.mix', 'ra2') : null;
    const archList = [patch, exp1, local].filter(Boolean);

    const files = [
      'rules.ini', 'art.ini', 'ai.ini',
      'firestrm.ini', 'artfs.ini', 'aifs.ini',
      'tutorial.ini', 'sound.ini', 'sound01.ini',
      'theme.ini', 'theme01.ini', 'temperat.ini', 'snow.ini',
      'mission.ini', 'battle.ini', 'battlefs.ini',
      'mapsel.ini', 'mapsel01.ini', 'keyboard.ini', 'key.ini',
    ];
    for (const fname of files) {
      for (const arch of archList) {
        const buf = await arch.readFileByName(fname, 'ra2');
        if (buf) {
          await fs.writeFile(path.join(outDir, fname), buf);
          extracted.push(fname);
          break;
        }
      }
    }
  } else if (gameId === 'ra2' || gameId === 'yr') {
    const isYr = gameId === 'yr';
    const top = await openMix(gameDir, isYr ? 'ra2md.mix' : 'ra2.mix');
    const local = top ? await top.openNestedMix(isYr ? 'localmd.mix' : 'local.mix', 'ra2') : null;
    const lang = await openMix(gameDir, isYr ? 'langmd.mix' : 'language.mix');
    const archList = [local, top, lang].filter(Boolean);

    const files = isYr
      ? ['rulesmd.ini', 'artmd.ini', 'aimd.ini', 'soundmd.ini', 'thememd.ini', 'evamd.ini', 'uimd.ini', 'temperatmd.ini', 'snowmd.ini', 'urbanmd.ini', 'urbannmd.ini', 'desertmd.ini', 'lunarmd.ini', 'mpmodesmd.ini']
      : ['rules.ini', 'art.ini', 'ai.ini', 'tutorial.ini', 'sound.ini', 'theme.ini', 'eva.ini', 'ui.ini', 'temperat.ini', 'snow.ini', 'urban.ini', 'mpmodes.ini'];

    for (const fname of files) {
      for (const arch of archList) {
        const buf = await arch.readFileByName(fname, 'ra2');
        if (buf) {
          await fs.writeFile(path.join(outDir, fname), buf);
          extracted.push(fname);
          break;
        }
      }
    }
  } else if (gameId === 'generals' || gameId === 'zh') {
    const isZh = gameId === 'zh';
    const bigNames = isZh ? ['INIZH.big', 'PatchINI.big'] : ['INI.big', 'Patch.big', 'PatchINI.big'];
    for (const bn of bigNames) {
      const arch = await openBig(gameDir, bn);
      if (!arch) continue;
      for (const ent of arch.list) {
        if (!wantSageIniPath(ent.path)) continue;
        const dest = path.join(outDir, ent.path);
        await fs.mkdir(path.dirname(dest), { recursive: true });
        const buf = await arch.readEntry(ent.path);
        if (buf) {
          await fs.writeFile(dest, buf);
          extracted.push(ent.path);
        }
      }
    }
    const eng = await openBig(gameDir, isZh ? 'EnglishZH.big' : 'English.big');
    if (eng) {
      const csf = await eng.readEntry('Data/English/generals.csf');
      if (csf) {
        const dest = path.join(outDir, 'Data/English/generals.csf');
        await fs.mkdir(path.dirname(dest), { recursive: true });
        await fs.writeFile(dest, csf);
        extracted.push('Data/English/generals.csf');
      }
    }
  }

  return { gameId, gameDir, outDir, count: extracted.length, files: extracted };
}

export async function autoExtractAll(originalsRoot, appRoot = __dirname) {
  const games = ['ra1', 'ra1r', 'ts', 'ra2', 'yr', 'generals', 'zh'];
  const summary = [];
  for (const id of games) {
    const foundDir = await detectGameDir(id, '', appRoot);
    if (!foundDir) {
      summary.push({ gameId: id, found: false, count: 0 });
      continue;
    }
    const outDir = path.join(originalsRoot, id);
    const res = await extractGameOriginals(id, foundDir, outDir);
    summary.push({ gameId: id, found: true, dir: foundDir, count: res.count });
  }
  return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const originalsRoot = path.join(__dirname, 'originals');
  console.log('Scanning Steam / Windows Registry / EA install folders for Command & Conquer games...');
  const results = await autoExtractAll(originalsRoot, __dirname);
  let totalGames = 0;
  for (const r of results) {
    if (r.found && r.count > 0) {
      totalGames++;
      console.log(`  [OK] ${r.gameId.padEnd(9)} -> extracted ${r.count} original file(s) from ${r.dir}`);
    } else {
      console.log(`  [--] ${r.gameId.padEnd(9)} -> not detected`);
    }
  }
  console.log(`\nDone! Extracted originals for ${totalGames} game(s) into ${originalsRoot}`);
  console.log('Run "node server.mjs" (or start.bat / ./start.sh) to launch the Rules Command Console.');
}
