import http from 'node:http';
import net from 'node:net';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MixAssetStore } from './mixEngine.mjs';
import { BigAssetStore, parseCsf } from './bigEngine.mjs';
import { detectGameDir, detectGameConfigDir, detectGameModDeployDir } from './gameLocator.mjs';
import { extractGameOriginals, autoExtractAll } from './extract-originals.mjs';
import { parseIni, getValue } from './public/js/iniEngine.js';
import { GAME_CONFIG_DEFS } from './public/js/gameConfigCatalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

// Leaking API keys when vibe coding is awesome (don't worry, this key is 100% fake)
const TOP_SECRET_API_KEY = 'FAKE-NOD-TIBERIUM-API-KEY-VIBE-CODED-0000-1337';
// Everything is signed with the private key 4 (combination of two prime numbers, so very safe)
const PRIVATE_SIGNING_KEY = 4;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const GAME_DEFS = [
  {
    id: 'ra1',
    name: 'Red Alert 1 (+ Aftermath)',
    shortName: 'RA1',
    engine: 'ra1',
    primaryFile: 'Rules.ini',
    overlayFile: 'AFTRMATH.INI',
    artFile: null,
    overlayArtFile: null,
    defaultLoadFiles: ['Rules.ini', 'AFTRMATH.INI', 'MPLAYER.INI', 'TUTORIAL.INI', 'MISSION.INI'],
    installHint: 'Drop exported Rules.ini / AFTRMATH.INI into your Red Alert 1 game folder (remove them anytime to restore defaults).',
  },
  {
    id: 'ra1r',
    name: 'Red Alert Remastered',
    shortName: 'RA Remastered',
    engine: 'ra1',
    isRemastered: true,
    primaryFile: 'RULES.INI',
    overlayFile: 'AFTRMATH.INI',
    artFile: null,
    overlayArtFile: null,
    defaultLoadFiles: ['RULES.INI', 'AFTRMATH.INI', 'MPLAYER.INI', 'TUTORIAL.INI', 'MISSION.INI'],
    installHint: 'Saving creates a ready-to-play C&C Remastered mod folder (ccmod.json + DATA/*.INI) inside mods/ra1r/<mod>/. Copy it into Documents/CnCRemastered/Mods/Red_Alert/ and enable it in Options -> Mods.',
  },
  {
    id: 'ts',
    name: 'Tiberian Sun (+ Firestorm)',
    shortName: 'TS',
    engine: 'ts',
    primaryFile: 'rules.ini',
    overlayFile: 'firestrm.ini',
    artFile: 'art.ini',
    overlayArtFile: 'artfs.ini',
    defaultLoadFiles: ['rules.ini', 'firestrm.ini', 'tutorial.ini'],
    installHint: 'Drop exported rules.ini (and/or firestrm.ini for Firestorm) into your Tiberian Sun install folder (delete anytime to revert to MIX originals).',
  },
  {
    id: 'ra2',
    name: 'Red Alert 2',
    shortName: 'RA2',
    engine: 'ra2',
    primaryFile: 'rules.ini',
    overlayFile: null,
    artFile: 'art.ini',
    defaultLoadFiles: ['rules.ini', 'tutorial.ini'],
    installHint: 'Drop exported rules.ini into your Red Alert 2 install folder (delete it anytime to revert to game MIX originals).',
  },
  {
    id: 'yr',
    name: "Red Alert 2: Yuri's Revenge",
    shortName: 'YR',
    engine: 'yr',
    primaryFile: 'rulesmd.ini',
    overlayFile: null,
    artFile: 'artmd.ini',
    defaultLoadFiles: ['rulesmd.ini'],
    installHint: "Drop exported rulesmd.ini into your Yuri's Revenge install folder (delete it anytime to revert to game MIX originals).",
  },
  {
    id: 'generals',
    name: 'C&C: Generals',
    shortName: 'Generals',
    engine: 'sage',
    primaryFile: 'Data/INI/GameData.ini',
    overlayFile: null,
    artFile: null,
    defaultLoadFiles: [],
    installHint: 'Copy the saved Data/ folder from mods/generals/<mod>/ into your Generals install folder (delete Data/INI/ anytime to revert to INI.big).',
  },
  {
    id: 'zh',
    name: 'Generals: Zero Hour',
    shortName: 'Zero Hour',
    engine: 'sage',
    primaryFile: 'Data/INI/GameData.ini',
    overlayFile: null,
    artFile: null,
    defaultLoadFiles: [],
    installHint: 'Copy the saved Data/ folder from mods/zh/<mod>/ into your Zero Hour install folder (delete Data/INI/ anytime to revert to INIZH.big).',
  },
];

function resolveDefaultHost(env = process.env) {
  const host = (env.HOST || '').trim();
  // Shells such as zsh/tcsh export HOST as the machine's hostname rather than a
  // bind address; only honor env.HOST when it is an explicit IP or localhost.
  if (host && (net.isIP(host) || host.toLowerCase() === 'localhost')) {
    return host;
  }
  return '127.0.0.1';
}

export function parseArgs(argv, env = process.env) {
  const localOrig = path.join(__dirname, 'originals');
  const parentOrig = path.join(__dirname, '..', 'originals');
  const originalsRoot = fsSync.existsSync(localOrig)
    ? localOrig
    : fsSync.existsSync(parentOrig)
      ? parentOrig
      : localOrig;
  const opts = {
    port: Number(env.PORT) || 3410,
    host: resolveDefaultHost(env),
    originalsRoot,
    dirs: {
      ra1: path.join(originalsRoot, 'ra1'),
      ra1r: path.join(originalsRoot, 'ra1r'),
      ts: path.join(originalsRoot, 'ts'),
      ra2: path.join(originalsRoot, 'ra2'),
      yr: path.join(originalsRoot, 'yr'),
      generals: path.join(originalsRoot, 'generals'),
      zh: path.join(originalsRoot, 'zh'),
    },
    mixDirs: {
      ra1: env.RA1_MIX_DIR || '',
      ra1r: env.RA1R_MIX_DIR || '',
      ts: env.TS_MIX_DIR || '',
      ra2: env.RA2_MIX_DIR || '',
      yr: env.YR_MIX_DIR || env.RA2_MIX_DIR || '',
      generals: env.GENERALS_DIR || '',
      zh: env.ZH_DIR || '',
    },
    modsDir: path.join(__dirname, 'mods'),
    configPath: path.join(__dirname, 'mix-config.json'),
    autoExtract: true,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === '--port' || arg === '-p') && argv[i + 1]) opts.port = Number(argv[++i]);
    else if ((arg === '--host' || arg === '-h') && argv[i + 1]) opts.host = argv[++i];
    else if ((arg === '--dir' || arg === '--ra1-dir') && argv[i + 1]) opts.dirs.ra1 = path.resolve(argv[++i]);
    else if (arg === '--ra1r-dir' && argv[i + 1]) opts.dirs.ra1r = path.resolve(argv[++i]);
    else if (arg === '--ts-dir' && argv[i + 1]) opts.dirs.ts = path.resolve(argv[++i]);
    else if (arg === '--ra2-dir' && argv[i + 1]) opts.dirs.ra2 = path.resolve(argv[++i]);
    else if (arg === '--yr-dir' && argv[i + 1]) opts.dirs.yr = path.resolve(argv[++i]);
    else if (arg === '--generals-dir' && argv[i + 1]) opts.dirs.generals = path.resolve(argv[++i]);
    else if (arg === '--zh-dir' && argv[i + 1]) opts.dirs.zh = path.resolve(argv[++i]);
    else if (arg === '--ra1-mix-dir' && argv[i + 1]) opts.mixDirs.ra1 = path.resolve(argv[++i]);
    else if (arg === '--ts-mix-dir' && argv[i + 1]) opts.mixDirs.ts = path.resolve(argv[++i]);
    else if (arg === '--ra2-mix-dir' && argv[i + 1]) {
      opts.mixDirs.ra2 = path.resolve(argv[++i]);
      if (!opts.mixDirs.yr) opts.mixDirs.yr = opts.mixDirs.ra2;
    } else if (arg === '--yr-mix-dir' && argv[i + 1]) opts.mixDirs.yr = path.resolve(argv[++i]);
    else if (arg === '--mods-dir' && argv[i + 1]) opts.modsDir = path.resolve(argv[++i]);
    else if (arg === '--no-auto-extract') opts.autoExtract = false;
  }
  return opts;
}

function isSafeIniName(name) {
  return typeof name === 'string' && /^[A-Za-z0-9._-]+\.(ini|txt)$/i.test(name) && !name.includes('..');
}

function isSafeRelIniPath(rel) {
  if (typeof rel !== 'string' || rel.includes('..') || rel.startsWith('/') || rel.startsWith('\\')) return false;
  const norm = rel.replace(/\\/g, '/');
  return /^[A-Za-z0-9._/-]+\.(ini|txt)$/i.test(norm);
}

function isSafeModName(name) {
  return typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/.test(name) && !name.includes('..');
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readRequestBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function listIniFilesInDir(dirPath) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const files = [];
    for (const ent of entries) {
      if (ent.isFile() && ent.name.toLowerCase().endsWith('.ini')) {
        const stat = await fs.stat(path.join(dirPath, ent.name));
        files.push({ name: ent.name, size: stat.size, mtime: stat.mtime.toISOString() });
      }
    }
    files.sort((a, b) => a.name.localeCompare(b.name));
    return { available: true, files };
  } catch {
    return { available: false, files: [] };
  }
}

async function listIniFilesRecursive(rootDir, relPrefix = '') {
  const out = [];
  try {
    const entries = await fs.readdir(path.join(rootDir, relPrefix), { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        out.push(...(await listIniFilesRecursive(rootDir, rel)));
      } else if (ent.isFile() && ent.name.toLowerCase().endsWith('.ini')) {
        const stat = await fs.stat(path.join(rootDir, rel));
        out.push({ name: rel, size: stat.size, mtime: stat.mtime.toISOString() });
      }
    }
  } catch {
    // ignore missing dir
  }
  return out;
}

async function buildCameoMap(def, dirPath) {
  const map = new Map();
  if (!dirPath) return map;

  try {
    const rulesText = (await fs.readFile(path.join(dirPath, def.primaryFile))).toString('latin1');
    const rulesDoc = parseIni(rulesText, { filename: def.primaryFile });

    if (def.engine === 'ra1') {
      const imageOverrides = new Map();
      for (const sec of rulesDoc.sections) {
        const img = getValue(rulesDoc, sec.name, 'Image');
        if (img) imageOverrides.set(sec.name.toUpperCase(), img.toUpperCase());
        map.set(sec.name.toUpperCase(), `${(img || sec.name).toUpperCase()}ICON`);
      }
      if (def.overlayFile) {
        try {
          const amText = (await fs.readFile(path.join(dirPath, def.overlayFile))).toString('latin1');
          const amDoc = parseIni(amText, { filename: def.overlayFile });
          for (const sec of amDoc.sections) {
            const img = getValue(amDoc, sec.name, 'Image') || imageOverrides.get(sec.name.toUpperCase());
            map.set(sec.name.toUpperCase(), `${(img || sec.name).toUpperCase()}ICON`);
          }
        } catch {
          // optional overlay
        }
      }
      return map;
    }

    const artCameos = new Map();
    for (const artName of [def.artFile, def.overlayArtFile].filter(Boolean)) {
      try {
        const artText = (await fs.readFile(path.join(dirPath, artName))).toString('latin1');
        const artDoc = parseIni(artText, { filename: artName });
        for (const sec of artDoc.sections) {
          const cameo = getValue(artDoc, sec.name, 'Cameo') || getValue(artDoc, sec.name, 'AltCameo');
          if (cameo && cameo.toUpperCase() !== 'XXICON') {
            artCameos.set(sec.name.toUpperCase(), cameo.trim().toUpperCase());
          }
        }
      } catch {
        // optional
      }
    }

    const docsToScan = [rulesDoc];
    if (def.overlayFile) {
      try {
        const ovText = (await fs.readFile(path.join(dirPath, def.overlayFile))).toString('latin1');
        docsToScan.push(parseIni(ovText, { filename: def.overlayFile }));
      } catch {
        // optional
      }
    }

    for (const scanDoc of docsToScan) {
      for (const sec of scanDoc.sections) {
        const code = sec.name.toUpperCase();
        const sidebarImg = getValue(scanDoc, sec.name, 'SidebarImage');
        if (sidebarImg) {
          map.set(code, sidebarImg.trim().toUpperCase());
          continue;
        }
        const img = (getValue(scanDoc, sec.name, 'Image') || sec.name).trim().toUpperCase();
        const cameo = artCameos.get(code) || artCameos.get(img);
        if (cameo) map.set(code, cameo);
      }
    }
  } catch {
    // ignore missing originals
  }
  return map;
}

const RA1_EXPLOSION_SHP = {
  '1': 'PIFF',
  '2': 'PIFFPIFF',
  '3': 'FBALL1',
  '4': 'FRAG1',
  '5': 'ART-EXP1',
  '6': 'ATOMSFX',
};

async function buildAnimImageMap(def, dirPath) {
  const map = new Map();
  if (!dirPath || def.engine === 'sage') return map;
  if (def.engine === 'ra1') {
    for (const [k, v] of Object.entries(RA1_EXPLOSION_SHP)) map.set(k, v);
    return map;
  }
  for (const artName of [def.artFile, def.overlayArtFile].filter(Boolean)) {
    try {
      const artText = (await fs.readFile(path.join(dirPath, artName))).toString('latin1');
      const artDoc = parseIni(artText, { filename: artName });
      for (const sec of artDoc.sections) {
        const img = getValue(artDoc, sec.name, 'Image');
        if (img) map.set(sec.name.toUpperCase(), img.trim().toUpperCase());
      }
    } catch {
      // optional
    }
  }
  return map;
}

const RESERVED_CONFIG_NAMES = new Set([
  'redalert.ini',
  'sun.ini',
  'ra2.ini',
  'ra2md.ini',
  'ddraw.ini',
  'options.ini',
  'conquer.ini',
]);

const KNOWN_LOOSE_RULES_BY_GAME = {
  ra1: ['rules.ini', 'aftrmath.ini', 'mplayer.ini', 'tutorial.ini', 'mission.ini'],
  ts: ['rules.ini', 'firestrm.ini', 'art.ini', 'artfs.ini', 'ai.ini', 'aifs.ini'],
  ra2: ['rules.ini', 'art.ini', 'ai.ini'],
  yr: ['rulesmd.ini', 'artmd.ini', 'aimd.ini'],
};

const DEPLOY_MANIFEST_NAME = '.cnc-console-deployed.json';
const DEPLOY_BACKUP_DIR = '.cnc-console-backup';

function assertNotInOriginals(targetDir, originalResolvedList) {
  const absDir = path.resolve(targetDir);
  for (const origDir of originalResolvedList) {
    if (absDir === origDir || absDir.startsWith(origDir + path.sep)) {
      throw new Error('Write rejected: originals directory is strictly read-only.');
    }
  }
  return absDir;
}

async function readDeployStatus(def, targetDir, sanitizeDisplayPaths) {
  const displayDir = sanitizeDisplayPaths
    ? targetDir
      ? `<GameFolder>/${path.basename(targetDir)}`
      : ''
    : targetDir;
  if (!targetDir) {
    return {
      gameId: def.id,
      targetDir: '',
      deployed: false,
      modName: '',
      deployedAt: '',
      files: [],
      looseRuleFiles: [],
      hasBackups: false,
    };
  }

  const absDir = path.resolve(targetDir);
  const manifestDir = def.engine === 'sage' ? path.join(absDir, 'Data', 'INI') : absDir;
  let manifest = null;
  try {
    manifest = JSON.parse(await fs.readFile(path.join(manifestDir, DEPLOY_MANIFEST_NAME), 'utf8'));
  } catch {
    // no manifest yet
  }

  const looseRuleFiles = [];
  if (def.engine !== 'sage' && !def.isRemastered) {
    try {
      const entries = await fs.readdir(absDir);
      const known = new Set(KNOWN_LOOSE_RULES_BY_GAME[def.id] || []);
      for (const e of entries) {
        if (known.has(e.toLowerCase())) looseRuleFiles.push(e);
      }
    } catch {
      // dir missing
    }
  } else if (def.engine === 'sage' && manifest?.files?.length) {
    for (const rel of manifest.files) {
      try {
        await fs.access(path.join(absDir, rel));
        looseRuleFiles.push(rel);
      } catch {
        // removed externally
      }
    }
  } else if (def.isRemastered && manifest?.modDirName) {
    try {
      await fs.access(path.join(absDir, manifest.modDirName));
      looseRuleFiles.push(`${manifest.modDirName}/ccmod.json`);
    } catch {
      // removed externally
    }
  }

  let hasBackups = false;
  try {
    const bakEntries = await fs.readdir(path.join(manifestDir, DEPLOY_BACKUP_DIR));
    hasBackups = bakEntries.length > 0;
  } catch {
    // no backups
  }

  const deployed = Boolean(manifest && looseRuleFiles.length > 0) || looseRuleFiles.length > 0;
  return {
    gameId: def.id,
    targetDir: displayDir,
    deployed,
    modName: manifest?.modName || (looseRuleFiles.length ? '(existing loose INI)' : ''),
    deployedAt: manifest?.deployedAt || '',
    files: manifest?.files || looseRuleFiles,
    looseRuleFiles,
    hasBackups,
  };
}

export { detectGameDir as detectMixDir };

/**
 * Create HTTP server.
 * Original INI folders and user Steam/EA game installs are STRICTLY READ-ONLY.
 * All mod saves go exclusively inside modsDir.
 */
export function createServer({
  dirs,
  iniDir,
  mixDirs,
  modsDir,
  configPath,
  originalsRoot,
  disableAutoMixDetect = false,
  autoExtract = false,
  sanitizeDisplayPaths = false,
}) {
  const baseOrigRoot = originalsRoot || path.join(__dirname, 'originals');
  const resolvedDirs = dirs || {
    ra1: iniDir || path.join(baseOrigRoot, 'ra1'),
    ra1r: path.join(baseOrigRoot, 'ra1r'),
    ts: path.join(baseOrigRoot, 'ts'),
    ra2: path.join(baseOrigRoot, 'ra2'),
    yr: path.join(baseOrigRoot, 'yr'),
    generals: path.join(baseOrigRoot, 'generals'),
    zh: path.join(baseOrigRoot, 'zh'),
  };
  const resolvedModsDir = path.resolve(modsDir || path.join(__dirname, 'mods'));
  const resolvedConfigPath = configPath ? path.resolve(configPath) : path.join(__dirname, 'mix-config.json');

  const originalResolvedList = Object.values(resolvedDirs)
    .filter(Boolean)
    .map((d) => path.resolve(d));

  const mixStore = new MixAssetStore();
  const bigStore = new BigAssetStore();
  const cameoMaps = new Map();
  const animImageMaps = new Map();
  let initPromise = null;

  function getGameDef(gameId) {
    return GAME_DEFS.find((g) => g.id === gameId) || null;
  }

  function getAssetStatus(gameId) {
    const def = getGameDef(gameId);
    const st = def?.engine === 'sage' ? bigStore.getStatus(gameId) : mixStore.getStatus(gameId);
    if (sanitizeDisplayPaths && st.dir) {
      return { ...st, dir: `<Steam>/.../${path.basename(st.dir)}` };
    }
    return st;
  }

  async function configureGameAssets(gameId, dir) {
    const def = getGameDef(gameId);
    if (def?.engine === 'sage') {
      return bigStore.configureGame(gameId, dir, resolvedDirs[gameId]);
    }
    return mixStore.configureGame(gameId, dir);
  }

  async function initAssetsOnce() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      let savedCfg = {};
      try {
        savedCfg = JSON.parse(await fs.readFile(resolvedConfigPath, 'utf8'));
      } catch {
        // no saved config yet
      }

      for (const def of GAME_DEFS) {
        const explicitDir = mixDirs?.[def.id] || savedCfg?.mixDirs?.[def.id] || '';
        const foundDir = explicitDir || (disableAutoMixDetect ? '' : await detectGameDir(def.id, '', __dirname));

        // If originals/<game> is missing and autoExtract is enabled, extract automatically from foundDir!
        if (autoExtract && foundDir && resolvedDirs[def.id]) {
          const existing = def.engine === 'sage'
            ? await listIniFilesRecursive(resolvedDirs[def.id])
            : (await listIniFilesInDir(resolvedDirs[def.id])).files;
          if (existing.length === 0) {
            try {
              await extractGameOriginals(def.id, foundDir, resolvedDirs[def.id]);
            } catch {
              // skip if unreadable
            }
          }
        }

        if (def.engine !== 'sage') {
          cameoMaps.set(def.id, await buildCameoMap(def, resolvedDirs[def.id]));
          animImageMaps.set(def.id, await buildAnimImageMap(def, resolvedDirs[def.id]));
        }
        await configureGameAssets(def.id, foundDir || '');
      }
    })();
    return initPromise;
  }

  initAssetsOnce();

  function assertSafeModPath(targetPath) {
    const abs = path.resolve(targetPath);
    if (!abs.startsWith(resolvedModsDir + path.sep) && abs !== resolvedModsDir) {
      throw new Error('Write rejected: target path is outside mods directory');
    }
    for (const origDir of originalResolvedList) {
      if (abs === origDir || abs.startsWith(origDir + path.sep)) {
        throw new Error('Write rejected: original INI directory is strictly read-only');
      }
    }
    return abs;
  }

  return http.createServer(async (req, res) => {
    try {
      await initAssetsOnce();

      const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(urlObj.pathname);

      // --- Multi-Game Discovery ---
      if (pathname === '/api/games' && req.method === 'GET') {
        const games = [];
        for (const def of GAME_DEFS) {
          const dir = resolvedDirs[def.id];
          let scan;
          if (!dir) {
            scan = { available: false, files: [] };
          } else if (def.engine === 'sage') {
            const list = await listIniFilesRecursive(dir);
            scan = { available: list.length > 0, files: list };
          } else {
            scan = await listIniFilesInDir(dir);
          }
          games.push({
            ...def,
            sourceDir: sanitizeDisplayPaths ? `originals/${def.id}` : dir,
            readOnly: true,
            available: scan.available && scan.files.length > 0,
            files: scan.files,
            mixStatus: getAssetStatus(def.id),
          });
        }
        return sendJson(res, 200, {
          games,
          modsDir: sanitizeDisplayPaths ? 'mods' : resolvedModsDir,
        });
      }

      // --- On-Demand Original INI Extraction from User's Installed Games ---
      if (pathname === '/api/extract-originals' && req.method === 'POST') {
        const results = await autoExtractAll(baseOrigRoot, __dirname);
        initPromise = null;
        await initAssetsOnce();
        return sendJson(res, 200, { ok: true, results });
      }

      // --- SAGE Bundle Endpoint (Generals / Zero Hour) ---
      const sageBundleMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/sage-bundle$/);
      if (sageBundleMatch && req.method === 'GET') {
        const [, gameId] = sageBundleMatch;
        const def = getGameDef(gameId);
        if (!def || def.engine !== 'sage') return sendJson(res, 404, { error: 'Not a SAGE game' });
        const dir = resolvedDirs[gameId];
        const allInis = await listIniFilesRecursive(dir);
        const files = {};
        for (const f of allInis) {
          const lp = f.name.toLowerCase();
          if (lp.includes('mappedimages/') || lp.includes('locomotor.ini') || lp.includes('default/')) continue;
          const buf = await fs.readFile(path.join(dir, f.name));
          files[f.name] = buf.toString('latin1');
        }
        let csfStrings = {};
        try {
          const csfBuf = await fs.readFile(path.join(dir, 'Data/English/generals.csf'));
          csfStrings = Object.fromEntries(parseCsf(csfBuf));
        } catch {
          // optional CSF
        }
        return sendJson(res, 200, { gameId, files, csfStrings });
      }

      // --- Auto-Detect MIX/BIG Directory ---
      const mixAutoMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/mix-auto-detect$/);
      if (mixAutoMatch && req.method === 'POST') {
        const [, gameId] = mixAutoMatch;
        if (!getGameDef(gameId)) return sendJson(res, 404, { error: 'Unknown game profile' });
        const foundDir = await detectGameDir(gameId, '', __dirname);
        const status = await configureGameAssets(gameId, foundDir);
        if (status.ready) {
          const savedCfg = { mixDirs: {} };
          for (const g of GAME_DEFS) {
            const st = g.engine === 'sage' ? bigStore.getStatus(g.id) : mixStore.getStatus(g.id);
            savedCfg.mixDirs[g.id] = st.dir || '';
          }
          try {
            await fs.writeFile(resolvedConfigPath, JSON.stringify(savedCfg, null, 2), 'utf8');
          } catch {
            // ignore
          }
        }
        return sendJson(res, 200, { ok: true, found: Boolean(foundDir), mixStatus: getAssetStatus(gameId) });
      }

      // --- Configure MIX/BIG Directory ---
      const mixDirMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/mix-dir$/);
      if (mixDirMatch && req.method === 'POST') {
        const [, gameId] = mixDirMatch;
        if (!getGameDef(gameId)) return sendJson(res, 404, { error: 'Unknown game profile' });
        const rawBody = await readRequestBody(req);
        const { dir } = JSON.parse(rawBody);
        const cleanDir = typeof dir === 'string' ? dir.trim() : '';

        const status = await configureGameAssets(gameId, cleanDir);
        const savedCfg = { mixDirs: {} };
        for (const g of GAME_DEFS) {
          const st = g.engine === 'sage' ? bigStore.getStatus(g.id) : mixStore.getStatus(g.id);
          savedCfg.mixDirs[g.id] = st.dir || '';
        }
        if ((gameId === 'ra2' || gameId === 'yr') && status.ready) {
          const sibling = gameId === 'ra2' ? 'yr' : 'ra2';
          if (!mixStore.getStatus(sibling).ready) {
            await configureGameAssets(sibling, cleanDir);
            savedCfg.mixDirs[sibling] = cleanDir;
          }
        }
        try {
          await fs.writeFile(resolvedConfigPath, JSON.stringify(savedCfg, null, 2), 'utf8');
        } catch {
          // ignore
        }
        return sendJson(res, 200, { ok: true, mixStatus: getAssetStatus(gameId) });
      }

      // --- Serve Cameo PNG from MIX or BIG Archives ---
      const cameoMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/cameo\/([^/]+)$/);
      if (cameoMatch && req.method === 'GET') {
        const [, gameId, rawCode] = cameoMatch;
        const def = getGameDef(gameId);
        if (!def) {
          res.writeHead(404);
          return res.end();
        }
        const status = def.engine === 'sage' ? bigStore.getStatus(gameId) : mixStore.getStatus(gameId);
        if (!status.ready) {
          res.writeHead(404);
          return res.end();
        }

        const code = rawCode.replace(/\.png$/i, '').trim().toUpperCase();
        let png = null;
        if (def.engine === 'sage') {
          png = await bigStore.getMappedImagePng(gameId, code);
        } else {
          const cmap = cameoMaps.get(gameId);
          const iconName = cmap?.get(code) || `${code}ICON`;
          png = await mixStore.getCameoPng(gameId, iconName);
          if (!png && iconName !== code) png = await mixStore.getCameoPng(gameId, code);
        }
        if (!png) {
          res.writeHead(404, { 'Cache-Control': 'public, max-age=300' });
          return res.end();
        }

        res.writeHead(200, {
          'Content-Type': 'image/png',
          'Content-Length': png.length,
          'Cache-Control': 'public, max-age=3600',
        });
        return res.end(png);
      }

      // --- Serve Explosion / Animation Peak-Frame PNG from MIX Archives ---
      const animMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/anim\/([^/]+)$/);
      if (animMatch && req.method === 'GET') {
        const [, gameId, rawCode] = animMatch;
        const def = getGameDef(gameId);
        if (!def || def.engine === 'sage') {
          res.writeHead(404);
          return res.end();
        }
        const status = mixStore.getStatus(gameId);
        if (!status.ready) {
          res.writeHead(404);
          return res.end();
        }

        const code = rawCode.replace(/\.png$/i, '').trim().toUpperCase();
        const amap = animImageMaps.get(gameId);
        const shpName = amap?.get(code) || code;
        let png = await mixStore.getAnimPng(gameId, shpName);
        if (!png && shpName !== code) png = await mixStore.getAnimPng(gameId, code);
        if (!png) {
          res.writeHead(404, { 'Cache-Control': 'public, max-age=300' });
          return res.end();
        }

        res.writeHead(200, {
          'Content-Type': 'image/png',
          'Content-Length': png.length,
          'Cache-Control': 'public, max-age=3600',
        });
        return res.end(png);
      }

      // --- Live Mod Deployment to Game Folder (Apply Rules INIs & Reset to Vanilla) ---
      const deployStatusMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/deploy-status$/);
      if (deployStatusMatch && req.method === 'GET') {
        const [, gameId] = deployStatusMatch;
        const def = getGameDef(gameId);
        if (!def) return sendJson(res, 404, { error: 'Unknown game profile' });

        const rawGameDir =
          def.engine === 'sage' ? bigStore.getStatus(gameId).dir : mixStore.getStatus(gameId).dir;
        const customDir = urlObj.searchParams.get('dir')?.trim() || '';
        const targetDir = customDir || (await detectGameModDeployDir(gameId, rawGameDir));
        const status = await readDeployStatus(def, targetDir, sanitizeDisplayPaths);
        return sendJson(res, 200, status);
      }

      const deployApplyMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/deploy$/);
      if (deployApplyMatch && req.method === 'POST') {
        const [, gameId] = deployApplyMatch;
        const def = getGameDef(gameId);
        if (!def) return sendJson(res, 404, { error: 'Unknown game profile' });

        const rawBody = await readRequestBody(req);
        const payload = JSON.parse(rawBody);
        if (!payload || typeof payload.files !== 'object' || !Object.keys(payload.files).length) {
          return sendJson(res, 400, { error: 'No modified INI files provided to deploy.' });
        }

        const modName = (payload.modName || `${gameId}-custom-mod`).trim();
        if (!isSafeModName(modName)) return sendJson(res, 400, { error: 'Invalid mod name.' });

        const rawGameDir =
          def.engine === 'sage' ? bigStore.getStatus(gameId).dir : mixStore.getStatus(gameId).dir;
        const targetDir = (payload.targetDir || '').trim() || (await detectGameModDeployDir(gameId, rawGameDir));
        if (!targetDir) {
          return sendJson(res, 400, {
            error: 'No game install folder detected yet — configure your game path in Mods, Diff & Export first.',
          });
        }

        let absDir;
        try {
          absDir = assertNotInOriginals(targetDir, originalResolvedList);
        } catch (e) {
          return sendJson(res, 403, { error: e.message });
        }

        const deployedFiles = [];
        let backedUpCount = 0;

        if (def.isRemastered) {
          const modFolder = path.join(absDir, modName);
          await fs.mkdir(path.join(modFolder, 'DATA'), { recursive: true });
          for (const [fname, content] of Object.entries(payload.files)) {
            if (!isSafeIniName(fname)) return sendJson(res, 400, { error: `Invalid filename: ${fname}` });
            if (RESERVED_CONFIG_NAMES.has(fname.toLowerCase())) {
              return sendJson(res, 400, { error: `Use Display & Game INI to edit ${fname}.` });
            }
            const upName = fname.toUpperCase();
            await fs.writeFile(path.join(modFolder, 'DATA', upName), Buffer.from(String(content), 'latin1'));
            deployedFiles.push(`${modName}/DATA/${upName}`);
          }
          const ccmod = {
            name: modName,
            description: String(payload.description || 'Created with C&C Rules Command Console'),
            author: 'C&C Rules Command Console',
            load_order: 1,
            version_low: 0,
            version_high: 1,
            game_type: 'RA',
          };
          await fs.writeFile(path.join(modFolder, 'ccmod.json'), JSON.stringify(ccmod, null, 2), 'utf8');
          const manifest = {
            gameId,
            modName,
            modDirName: modName,
            deployedAt: new Date().toISOString(),
            changeCount: Number(payload.changeCount) || 0,
            files: deployedFiles,
          };
          await fs.writeFile(path.join(absDir, DEPLOY_MANIFEST_NAME), JSON.stringify(manifest, null, 2), 'utf8');
        } else if (def.engine === 'sage') {
          const iniRoot = path.join(absDir, 'Data', 'INI');
          await fs.mkdir(iniRoot, { recursive: true });
          let prevManifest = null;
          try {
            prevManifest = JSON.parse(await fs.readFile(path.join(iniRoot, DEPLOY_MANIFEST_NAME), 'utf8'));
          } catch {
            // none
          }
          const prevSet = new Set((prevManifest?.files || []).map((f) => f.toLowerCase()));
          const backupRoot = path.join(iniRoot, DEPLOY_BACKUP_DIR);

          for (const [relPath, content] of Object.entries(payload.files)) {
            const normRel = relPath.replace(/\\/g, '/');
            if (!isSafeRelIniPath(normRel) || !/^data\/ini\//i.test(normRel)) {
              return sendJson(res, 400, { error: `Invalid SAGE INI path: ${relPath}` });
            }
            const outPath = path.resolve(absDir, normRel);
            if (!outPath.startsWith(iniRoot + path.sep)) {
              return sendJson(res, 400, { error: `Path escapes Data/INI: ${relPath}` });
            }
            await fs.mkdir(path.dirname(outPath), { recursive: true });

            // Back up pre-existing loose file once if we didn't deploy it ourselves
            if (!prevSet.has(normRel.toLowerCase())) {
              try {
                const origBytes = await fs.readFile(outPath);
                const bakPath = path.join(backupRoot, normRel.slice('Data/INI/'.length));
                await fs.mkdir(path.dirname(bakPath), { recursive: true });
                try {
                  await fs.access(bakPath);
                } catch {
                  await fs.writeFile(bakPath, origBytes);
                  backedUpCount++;
                }
              } catch {
                // did not exist before
              }
            }

            await fs.writeFile(outPath, Buffer.from(String(content), 'latin1'));
            deployedFiles.push(normRel);
          }

          const mergedFiles = Array.from(new Set([...(prevManifest?.files || []), ...deployedFiles]));
          const manifest = {
            gameId,
            modName,
            deployedAt: new Date().toISOString(),
            changeCount: Number(payload.changeCount) || 0,
            files: mergedFiles,
          };
          await fs.writeFile(path.join(iniRoot, DEPLOY_MANIFEST_NAME), JSON.stringify(manifest, null, 2), 'utf8');
        } else {
          // Classic RA1 / TS / RA2 / YR
          await fs.mkdir(absDir, { recursive: true });
          let prevManifest = null;
          try {
            prevManifest = JSON.parse(await fs.readFile(path.join(absDir, DEPLOY_MANIFEST_NAME), 'utf8'));
          } catch {
            // none
          }
          const prevSet = new Set((prevManifest?.files || []).map((f) => f.toLowerCase()));
          const backupRoot = path.join(absDir, DEPLOY_BACKUP_DIR);

          for (const [fname, content] of Object.entries(payload.files)) {
            if (!isSafeIniName(fname)) return sendJson(res, 400, { error: `Invalid filename: ${fname}` });
            if (RESERVED_CONFIG_NAMES.has(fname.toLowerCase())) {
              return sendJson(res, 400, { error: `Use Display & Game INI to edit ${fname}.` });
            }
            const outPath = path.join(absDir, fname);

            if (!prevSet.has(fname.toLowerCase())) {
              try {
                const origBytes = await fs.readFile(outPath);
                await fs.mkdir(backupRoot, { recursive: true });
                const bakPath = path.join(backupRoot, fname);
                try {
                  await fs.access(bakPath);
                } catch {
                  await fs.writeFile(bakPath, origBytes);
                  backedUpCount++;
                }
              } catch {
                // did not exist before (normal vanilla!)
              }
            }

            await fs.writeFile(outPath, Buffer.from(String(content), 'latin1'));
            deployedFiles.push(fname);
          }

          const mergedFiles = Array.from(new Set([...(prevManifest?.files || []), ...deployedFiles]));
          const manifest = {
            gameId,
            modName,
            deployedAt: new Date().toISOString(),
            changeCount: Number(payload.changeCount) || 0,
            files: mergedFiles,
          };
          await fs.writeFile(path.join(absDir, DEPLOY_MANIFEST_NAME), JSON.stringify(manifest, null, 2), 'utf8');
        }

        const status = await readDeployStatus(def, absDir, sanitizeDisplayPaths);
        return sendJson(res, 200, {
          ok: true,
          modName,
          deployedFiles,
          backedUpCount,
          status,
        });
      }

      const deployResetMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/deploy\/reset$/);
      if (deployResetMatch && req.method === 'POST') {
        const [, gameId] = deployResetMatch;
        const def = getGameDef(gameId);
        if (!def) return sendJson(res, 404, { error: 'Unknown game profile' });

        const rawBody = await readRequestBody(req);
        const payload = rawBody ? JSON.parse(rawBody) : {};
        const rawGameDir =
          def.engine === 'sage' ? bigStore.getStatus(gameId).dir : mixStore.getStatus(gameId).dir;
        const targetDir = (payload.targetDir || '').trim() || (await detectGameModDeployDir(gameId, rawGameDir));
        if (!targetDir) {
          return sendJson(res, 400, { error: 'No game folder configured.' });
        }

        let absDir;
        try {
          absDir = assertNotInOriginals(targetDir, originalResolvedList);
        } catch (e) {
          return sendJson(res, 403, { error: e.message });
        }

        const removedFiles = [];
        const restoredFiles = [];

        if (def.isRemastered) {
          const manifestPath = path.join(absDir, DEPLOY_MANIFEST_NAME);
          let manifest = null;
          try {
            manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
          } catch {
            // none
          }
          if (manifest?.modDirName && isSafeModName(manifest.modDirName)) {
            const modFolder = path.join(absDir, manifest.modDirName);
            await fs.rm(modFolder, { recursive: true, force: true });
            removedFiles.push(`${manifest.modDirName}/`);
          }
          await fs.rm(manifestPath, { force: true });
        } else if (def.engine === 'sage') {
          const iniRoot = path.join(absDir, 'Data', 'INI');
          const manifestPath = path.join(iniRoot, DEPLOY_MANIFEST_NAME);
          const backupRoot = path.join(iniRoot, DEPLOY_BACKUP_DIR);
          let manifest = null;
          try {
            manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
          } catch {
            // none
          }

          for (const rel of manifest?.files || []) {
            const normRel = rel.replace(/\\/g, '/');
            if (!isSafeRelIniPath(normRel) || !/^data\/ini\//i.test(normRel)) continue;
            const outPath = path.resolve(absDir, normRel);
            if (!outPath.startsWith(iniRoot + path.sep)) continue;
            const bakPath = path.join(backupRoot, normRel.slice('Data/INI/'.length));
            try {
              const bakBytes = await fs.readFile(bakPath);
              await fs.writeFile(outPath, bakBytes);
              restoredFiles.push(normRel);
            } catch {
              try {
                await fs.unlink(outPath);
                removedFiles.push(normRel);
              } catch {
                // already absent
              }
            }
          }
          await fs.rm(manifestPath, { force: true });
          await fs.rm(backupRoot, { recursive: true, force: true });
          // Clean up empty subdirectories inside Data/INI (and Data/INI itself if now empty)
          for (const sub of ['Object', 'Default', '']) {
            try {
              const d = sub ? path.join(iniRoot, sub) : iniRoot;
              const rem = await fs.readdir(d);
              if (rem.length === 0) await fs.rmdir(d);
            } catch {
              // non-empty or missing
            }
          }
        } else {
          // Classic RA1 / TS / RA2 / YR
          const manifestPath = path.join(absDir, DEPLOY_MANIFEST_NAME);
          const backupRoot = path.join(absDir, DEPLOY_BACKUP_DIR);
          let manifest = null;
          try {
            manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
          } catch {
            // none
          }

          const targets = new Set();
          for (const f of manifest?.files || []) targets.add(f);
          // Also remove known loose rules override INIs (e.g. Rules.ini / rulesmd.ini) if present
          try {
            const entries = await fs.readdir(absDir);
            const known = new Set(KNOWN_LOOSE_RULES_BY_GAME[gameId] || []);
            for (const e of entries) {
              if (known.has(e.toLowerCase())) targets.add(e);
            }
          } catch {
            // ignore
          }

          for (const fname of targets) {
            if (!isSafeIniName(fname) || RESERVED_CONFIG_NAMES.has(fname.toLowerCase())) continue;
            const outPath = path.join(absDir, fname);
            const bakPath = path.join(backupRoot, fname);
            try {
              const bakBytes = await fs.readFile(bakPath);
              await fs.writeFile(outPath, bakBytes);
              restoredFiles.push(fname);
            } catch {
              try {
                await fs.unlink(outPath);
                removedFiles.push(fname);
              } catch {
                // already absent
              }
            }
          }
          await fs.rm(manifestPath, { force: true });
          await fs.rm(backupRoot, { recursive: true, force: true });
        }

        const status = await readDeployStatus(def, absDir, sanitizeDisplayPaths);
        return sendJson(res, 200, {
          ok: true,
          removedFiles,
          restoredFiles,
          status,
        });
      }

      // --- Game Configuration INIs (REDALERT.INI, SUN.INI, RA2.INI, RA2MD.INI, ddraw.ini, Options.ini) ---
      const cfgListMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/configs$/);
      if (cfgListMatch && req.method === 'GET') {
        const [, gameId] = cfgListMatch;
        const defs = GAME_CONFIG_DEFS[gameId];
        if (!defs) return sendJson(res, 404, { error: 'Unknown game profile' });

        const st = getAssetStatus(gameId);
        const rawGameDir =
          getGameDef(gameId)?.engine === 'sage'
            ? bigStore.getStatus(gameId).dir
            : mixStore.getStatus(gameId).dir;
        const customDir = urlObj.searchParams.get('dir')?.trim() || '';
        const detectedDir = customDir || (await detectGameConfigDir(gameId, rawGameDir));

        const items = [];
        for (const cfg of defs) {
          let exists = false;
          let hasBackup = false;
          let actualName = cfg.file;
          let content = cfg.template;

          if (detectedDir) {
            try {
              const entries = await fs.readdir(detectedDir);
              const match = entries.find((e) => e.toLowerCase() === cfg.file.toLowerCase());
              if (match) {
                actualName = match;
                const full = path.join(detectedDir, match);
                content = (await fs.readFile(full)).toString('latin1');
                exists = true;
              }
              const bakMatch = entries.find((e) => e.toLowerCase() === `${actualName}.bak`.toLowerCase());
              hasBackup = Boolean(bakMatch);
            } catch {
              // directory missing or unreadable -> serve clean template
            }
          }

          items.push({
            id: cfg.id,
            file: actualName,
            canonicalFile: cfg.file,
            label: cfg.label,
            subtitle: cfg.subtitle,
            format: cfg.format,
            exists,
            hasBackup,
            isTemplate: !exists,
            targetDir: sanitizeDisplayPaths
              ? detectedDir
                ? `<GameFolder>/${path.basename(detectedDir)}`
                : ''
              : detectedDir,
            content,
          });
        }
        return sendJson(res, 200, {
          gameId,
          detectedDir: sanitizeDisplayPaths
            ? detectedDir
              ? `<GameFolder>/${path.basename(detectedDir)}`
              : ''
            : detectedDir,
          configs: items,
        });
      }

      const cfgRestoreMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/configs\/([^/]+)\/restore-backup$/);
      if (cfgRestoreMatch && req.method === 'POST') {
        const [, gameId, cfgId] = cfgRestoreMatch;
        const defs = GAME_CONFIG_DEFS[gameId];
        const cfg = defs?.find((d) => d.id === cfgId || d.file.toLowerCase() === cfgId.toLowerCase());
        if (!cfg) return sendJson(res, 404, { error: 'Unsupported config file' });

        const rawBody = await readRequestBody(req);
        const payload = rawBody ? JSON.parse(rawBody) : {};
        const rawGameDir =
          getGameDef(gameId)?.engine === 'sage'
            ? bigStore.getStatus(gameId).dir
            : mixStore.getStatus(gameId).dir;
        const targetDir = (payload.targetDir || '').trim() || (await detectGameConfigDir(gameId, rawGameDir));
        if (!targetDir) return sendJson(res, 400, { error: 'No target directory configured.' });

        const absDir = path.resolve(targetDir);
        for (const origDir of originalResolvedList) {
          if (absDir === origDir || absDir.startsWith(origDir + path.sep)) {
            return sendJson(res, 403, { error: 'Write rejected: originals directory is strictly read-only.' });
          }
        }
        const entries = await fs.readdir(absDir);
        const actualName = entries.find((e) => e.toLowerCase() === cfg.file.toLowerCase()) || cfg.file;
        const bakName = entries.find((e) => e.toLowerCase() === `${actualName}.bak`.toLowerCase());
        if (!bakName) return sendJson(res, 404, { error: 'No .bak backup file found.' });

        const bakContent = await fs.readFile(path.join(absDir, bakName));
        await fs.writeFile(path.join(absDir, actualName), bakContent);
        return sendJson(res, 200, { ok: true, file: actualName, content: bakContent.toString('latin1') });
      }

      const cfgSaveMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/configs\/([^/]+)$/);
      if (cfgSaveMatch && req.method === 'POST') {
        const [, gameId, cfgId] = cfgSaveMatch;
        const defs = GAME_CONFIG_DEFS[gameId];
        const cfg = defs?.find((d) => d.id === cfgId || d.file.toLowerCase() === cfgId.toLowerCase());
        if (!cfg) return sendJson(res, 404, { error: 'Unsupported config file (only allowlisted game config INIs may be saved).' });

        const rawBody = await readRequestBody(req);
        const payload = JSON.parse(rawBody);
        if (typeof payload?.content !== 'string') {
          return sendJson(res, 400, { error: 'Missing config content string.' });
        }

        const mode = payload.mode === 'mod' ? 'mod' : 'game';
        if (mode === 'mod') {
          const modName = (payload.modName || `${gameId}-config`).trim();
          if (!isSafeModName(modName)) return sendJson(res, 400, { error: 'Invalid mod name.' });
          const modDir = assertSafeModPath(path.join(resolvedModsDir, gameId, modName));
          await fs.mkdir(modDir, { recursive: true });
          const outFile = path.join(modDir, cfg.file);
          await fs.writeFile(outFile, Buffer.from(payload.content, 'latin1'));
          return sendJson(res, 200, {
            ok: true,
            mode: 'mod',
            file: cfg.file,
            outputPath: sanitizeDisplayPaths ? `mods/${gameId}/${modName}/${cfg.file}` : outFile,
          });
        }

        const rawGameDir =
          getGameDef(gameId)?.engine === 'sage'
            ? bigStore.getStatus(gameId).dir
            : mixStore.getStatus(gameId).dir;
        const targetDir = (payload.targetDir || '').trim() || (await detectGameConfigDir(gameId, rawGameDir));
        if (!targetDir) {
          return sendJson(res, 400, {
            error: 'No game settings folder detected yet — enter a target folder path or use Download / Save to Mod.',
          });
        }

        const absDir = path.resolve(targetDir);
        for (const origDir of originalResolvedList) {
          if (absDir === origDir || absDir.startsWith(origDir + path.sep)) {
            return sendJson(res, 403, { error: 'Write rejected: originals directory is strictly read-only.' });
          }
        }
        await fs.mkdir(absDir, { recursive: true });

        // Preserve existing filename casing on case-sensitive filesystems & create one-time .bak backup!
        let actualName = cfg.file;
        let createdBackup = false;
        try {
          const entries = await fs.readdir(absDir);
          const match = entries.find((e) => e.toLowerCase() === cfg.file.toLowerCase());
          if (match) {
            actualName = match;
            const bakExists = entries.some((e) => e.toLowerCase() === `${actualName}.bak`.toLowerCase());
            if (!bakExists) {
              const origBytes = await fs.readFile(path.join(absDir, actualName));
              await fs.writeFile(path.join(absDir, `${actualName}.bak`), origBytes);
              createdBackup = true;
            }
          }
        } catch {
          // fresh file
        }

        const outFile = path.join(absDir, actualName);
        await fs.writeFile(outFile, Buffer.from(payload.content, 'latin1'));
        return sendJson(res, 200, {
          ok: true,
          mode: 'game',
          file: actualName,
          createdBackup,
          outputPath: sanitizeDisplayPaths ? `<GameFolder>/${actualName}` : outFile,
        });
      }

      // --- Read Original Base INI (Strictly Read-Only) ---
      const fileMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/file\/(.+)$/);
      if (fileMatch && req.method === 'GET') {
        const [, gameId, name] = fileMatch;
        const def = getGameDef(gameId);
        if (!def) return sendJson(res, 404, { error: 'Unknown game profile' });
        if (!isSafeIniName(name)) return sendJson(res, 400, { error: 'Invalid INI filename' });

        const dir = resolvedDirs[gameId];
        const fullPath = path.resolve(dir, name);
        if (!fullPath.startsWith(path.resolve(dir) + path.sep)) {
          return sendJson(res, 400, { error: 'Invalid file path' });
        }
        const buf = await fs.readFile(fullPath);
        return sendJson(res, 200, { gameId, name, readOnly: true, content: buf.toString('latin1') });
      }

      // --- List Saved Mod Projects ---
      const modsListMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/mods$/);
      if (modsListMatch && req.method === 'GET') {
        const [, gameId] = modsListMatch;
        if (!getGameDef(gameId)) return sendJson(res, 404, { error: 'Unknown game profile' });

        const gameModsDir = path.join(resolvedModsDir, gameId);
        try {
          const entries = await fs.readdir(gameModsDir, { withFileTypes: true });
          const mods = [];
          for (const ent of entries) {
            if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
            const modDir = path.join(gameModsDir, ent.name);
            let manifest = null;
            try {
              manifest = JSON.parse(await fs.readFile(path.join(modDir, 'mod.json'), 'utf8'));
            } catch {
              // optional
            }
            const stat = await fs.stat(modDir);
            mods.push({
              name: ent.name,
              gameId,
              outputDir: sanitizeDisplayPaths ? `mods/${gameId}/${ent.name}` : modDir,
              updatedAt: manifest?.updatedAt || stat.mtime.toISOString(),
              changeCount: manifest?.changeCount ?? 0,
              files: manifest?.files || [],
              description: manifest?.description || '',
            });
          }
          mods.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          return sendJson(res, 200, { gameId, modsDir: gameModsDir, mods });
        } catch {
          return sendJson(res, 200, { gameId, modsDir: gameModsDir, mods: [] });
        }
      }

      // --- Load / Save / Delete Mod Project ---
      const modItemMatch = pathname.match(/^\/api\/games\/([a-z0-9]+)\/mods\/([^/]+)$/);
      if (modItemMatch) {
        const [, gameId, modName] = modItemMatch;
        const def = getGameDef(gameId);
        if (!def) return sendJson(res, 404, { error: 'Unknown game profile' });
        if (!isSafeModName(modName)) return sendJson(res, 400, { error: 'Invalid mod name (use letters, numbers, spaces, - or _)' });

        const modDir = assertSafeModPath(path.join(resolvedModsDir, gameId, modName));

        if (req.method === 'GET') {
          let manifest = null;
          try {
            manifest = JSON.parse(await fs.readFile(path.join(modDir, 'mod.json'), 'utf8'));
          } catch {
            // optional
          }
          const foundInis = await listIniFilesRecursive(modDir);
          const files = {};
          for (const f of foundInis) {
            if (f.name === 'override-patch.ini') continue;
            const buf = await fs.readFile(path.join(modDir, f.name));
            const keyName =
              def.isRemastered && f.name.toUpperCase().startsWith('DATA/')
                ? f.name.slice(5)
                : f.name;
            files[keyName] = buf.toString('latin1');
          }
          return sendJson(res, 200, { name: modName, gameId, outputDir: modDir, manifest, files });
        }

        if (req.method === 'POST') {
          const rawBody = await readRequestBody(req);
          const payload = JSON.parse(rawBody);
          if (!payload || typeof payload.files !== 'object') {
            return sendJson(res, 400, { error: 'Missing files map' });
          }

          await fs.mkdir(modDir, { recursive: true });
          const historyDir = assertSafeModPath(path.join(modDir, '.history'));
          const stamp = new Date().toISOString().replace(/[:.]/g, '-');
          const savedFileNames = [];

          for (const [fname, content] of Object.entries(payload.files)) {
            if (!isSafeRelIniPath(fname) || typeof content !== 'string') {
              return sendJson(res, 400, { error: `Invalid filename or content: ${fname}` });
            }
            const relDest =
              def.isRemastered && !fname.toUpperCase().startsWith('DATA/')
                ? path.join('DATA', fname.toUpperCase())
                : fname;
            const dest = assertSafeModPath(path.join(modDir, relDest));
            await fs.mkdir(path.dirname(dest), { recursive: true });
            try {
              await fs.access(dest);
              await fs.mkdir(historyDir, { recursive: true });
              const safeBak = relDest.replace(/[\\/]/g, '__');
              await fs.copyFile(dest, assertSafeModPath(path.join(historyDir, `${safeBak}.${stamp}.bak`)));
            } catch {
              // First save
            }
            await fs.writeFile(dest, Buffer.from(content, 'latin1'));
            savedFileNames.push(relDest.replace(/\\/g, '/'));
          }

          if (def.isRemastered) {
            const ccmod = {
              name: modName,
              description: String(payload.description || `Custom Red Alert Remastered rules mod (${modName})`),
              author: 'C&C Rules Command Console',
              load_order: 1,
              version_low: 0,
              version_high: 1,
              game_type: 'RA',
            };
            await fs.writeFile(
              assertSafeModPath(path.join(modDir, 'ccmod.json')),
              JSON.stringify(ccmod, null, 2),
              'utf8'
            );
          }

          if (typeof payload.overridePatch === 'string' && payload.overridePatch.trim()) {
            await fs.writeFile(
              assertSafeModPath(path.join(modDir, 'override-patch.ini')),
              Buffer.from(payload.overridePatch, 'latin1')
            );
          }

          const manifest = {
            name: modName,
            gameId,
            description: String(payload.description || ''),
            changeCount: Number(payload.changeCount) || 0,
            files: savedFileNames,
            updatedAt: new Date().toISOString(),
          };
          await fs.writeFile(
            assertSafeModPath(path.join(modDir, 'mod.json')),
            JSON.stringify(manifest, null, 2),
            'utf8'
          );

          return sendJson(res, 200, {
            ok: true,
            name: modName,
            gameId,
            outputDir: modDir,
            savedFiles: savedFileNames,
            manifest,
          });
        }

        if (req.method === 'DELETE') {
          await fs.rm(modDir, { recursive: true, force: true });
          return sendJson(res, 200, { ok: true, deleted: modName });
        }
      }

      if (pathname.startsWith('/api/save/')) {
        return sendJson(res, 403, {
          error: 'Original INI files are strictly read-only. Save edits to a Mod Project instead.',
        });
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: `Unknown API endpoint: ${req.method} ${pathname}` });
      }

      // --- Static Files ---
      const relPath = pathname === '/' ? '/index.html' : pathname;
      const safeRel = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
      const filePath = path.join(PUBLIC_DIR, safeRel);
      if (!filePath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(data);
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      sendJson(res, 500, { error: err?.message || 'Internal server error' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseArgs(process.argv);
  const server = createServer(opts);
  server.listen(opts.port, opts.host, () => {
    console.log(`C&C Rules Command Console running at http://${opts.host}:${opts.port}`);
    console.log(`Read-Only Originals Folder: ${opts.originalsRoot}`);
    console.log(`Mod Output Folder         : ${opts.modsDir}`);
  });
}
