/**
 * Cross-platform Command & Conquer installation auto-locator.
 *
 * Detects game folders across:
 * - Windows Registry (Steam, Steam AppID Uninstall keys, Westwood, EA Games, The First Decade, Origin/EA App)
 * - Steam libraryfolders.vdf (all custom library drives/mounts on Windows, macOS, Linux, and Flatpak Steam)
 * - Default Steam, EA App, Origin, GOG, Westwood, Wine, and workspace paths
 *
 * Strictly READ-ONLY: only inspects directories and verifies expected MIX/BIG archives exist.
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const GAME_FOLDER_VARIANTS = {
  ra1: [
    'Command & Conquer Red Alert',
    'Command and Conquer Red Alert',
    'Command & Conquer Red Alert, Counterstrike and The Aftermath',
    'Red Alert',
    'Red Alert 1',
    'REDALERT',
    'RA1',
  ],
  ra1r: [
    'CnCRemastered/Data/CNCDATA/RED_ALERT/AFTERMATH',
    'CnCRemastered/Data/CNCDATA/RED_ALERT/CD1',
  ],
  ts: [
    'Command & Conquer Tiberian Sun',
    'Command and Conquer Tiberian Sun',
    'Command & Conquer Tiberian Sun and Firestorm',
    'Tiberian Sun',
    'SUN',
    'TS',
  ],
  ra2: [
    'Command & Conquer Red Alert II',
    'Command and Conquer Red Alert II',
    'Command & Conquer Red Alert 2',
    'Command and Conquer Red Alert 2',
    'Red Alert 2',
    'RA2',
  ],
  yr: [
    'Command & Conquer Red Alert II',
    'Command and Conquer Red Alert II',
    'Command & Conquer Red Alert 2',
    'Command and Conquer Red Alert 2',
    "Command & Conquer Yuri's Revenge",
    'Red Alert 2',
    'RA2',
  ],
  generals: [
    'Command and Conquer Generals',
    'Command & Conquer Generals',
    'Command and Conquer Generals Zero Hour/Command and Conquer Generals',
    'Generals',
  ],
  zh: [
    'Command & Conquer Generals - Zero Hour',
    'Command and Conquer Generals - Zero Hour',
    'Command and Conquer Generals Zero Hour',
    'Command & Conquer Generals Zero Hour',
    'Zero Hour',
  ],
};

export const EXPECTED_ARCHIVE_FILES = {
  ra1: ['redalert.mix', 'hires.mix', 'expand2.mix', 'expand.mix'],
  ra1r: ['redalert.mix', 'expand2.mix', 'hires1.mix'],
  ts: ['tibsun.mix', 'expand01.mix', 'patch.mix', 'conquer.mix'],
  ra2: ['ra2.mix', 'language.mix', 'cameo.mix'],
  yr: ['ra2md.mix', 'langmd.mix', 'cameomd.mix', 'ra2.mix'],
  generals: ['ini.big', 'textures.big'],
  zh: ['inizh.big', 'textureszh.big'],
};

// Steam AppIDs for Command & Conquer Ultimate Collection + Remastered
const STEAM_APP_IDS = {
  ra1: ['2229840'],
  ra1r: ['1213210'],
  ts: ['2229880'],
  ra2: ['2229850'],
  yr: ['2229850'],
  generals: ['2229870'],
  zh: ['2732960'],
};

// Known Windows Registry keys & value names per game (checked under WOW6432Node, native HKLM, and HKCU)
const WINDOWS_REG_QUERIES = {
  ra1: [
    { subkey: 'Westwood\\Red Alert', values: ['InstallPath', 'Path'], suffix: '' },
    { subkey: 'EA Games\\Command and Conquer Red Alert', values: ['Install Dir', 'InstallPath'], suffix: '' },
    { subkey: 'Electronic Arts\\EA Games\\Command and Conquer The First Decade', values: ['InstallFolder'], suffix: 'Command & Conquer Red Alert' },
  ],
  ra1r: [
    { subkey: 'Electronic Arts\\Command & Conquer Remastered Collection', values: ['Install Dir', 'InstallPath'], suffix: 'Data\\CNCDATA\\RED_ALERT\\AFTERMATH' },
  ],
  ts: [
    { subkey: 'Westwood\\Tiberian Sun', values: ['InstallPath', 'Path'], suffix: '' },
    { subkey: 'EA Games\\Command and Conquer Tiberian Sun', values: ['Install Dir', 'InstallPath'], suffix: '' },
    { subkey: 'Electronic Arts\\EA Games\\Command and Conquer The First Decade', values: ['InstallFolder'], suffix: 'Command & Conquer Tiberian Sun\\SUN' },
  ],
  ra2: [
    { subkey: 'Westwood\\Red Alert 2', values: ['InstallPath', 'Path'], suffix: '' },
    { subkey: 'EA Games\\Command and Conquer Red Alert II', values: ['Install Dir', 'InstallPath'], suffix: '' },
    { subkey: 'Electronic Arts\\EA Games\\Command and Conquer The First Decade', values: ['InstallFolder'], suffix: 'Command & Conquer Red Alert(tm) II' },
  ],
  yr: [
    { subkey: 'Westwood\\Yuri\'s Revenge', values: ['InstallPath', 'Path'], suffix: '' },
    { subkey: 'Westwood\\Red Alert 2', values: ['InstallPath', 'Path'], suffix: '' },
    { subkey: 'EA Games\\Command and Conquer Red Alert II', values: ['Install Dir', 'InstallPath'], suffix: '' },
  ],
  generals: [
    { subkey: 'EA Games\\Generals', values: ['InstallPath', 'Install Dir'], suffix: '' },
    { subkey: 'Electronic Arts\\EA Games\\Generals', values: ['InstallPath', 'Install Dir'], suffix: '' },
    { subkey: 'Electronic Arts\\EA Games\\Command and Conquer Generals', values: ['InstallPath', 'Install Dir'], suffix: '' },
  ],
  zh: [
    { subkey: 'EA Games\\Command and Conquer Generals Zero Hour', values: ['InstallPath', 'Install Dir'], suffix: '' },
    { subkey: 'Electronic Arts\\EA Games\\Command and Conquer Generals Zero Hour', values: ['InstallPath', 'Install Dir'], suffix: '' },
  ],
};

/**
 * Parse output of Windows `reg query <key> /v <value>`.
 * Example line:
 *   InstallPath    REG_SZ    C:\Program Files (x86)\Steam\steamapps\common\Command & Conquer Red Alert II
 */
export function parseRegQueryOutput(stdout, valueName) {
  if (!stdout) return '';
  const escaped = valueName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^\\s*${escaped}\\s+REG_(?:EXPAND_)?SZ\\s+(.+?)\\s*$`, 'im');
  const m = stdout.match(re);
  if (!m) return '';
  let val = m[1].trim();
  // Strip wrapping quotes if any and normalize trailing file name (e.g., RA2.EXE -> dir)
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1).trim();
  }
  if (/\.(exe|dat)$/i.test(val)) {
    val = path.win32.dirname(val);
  }
  return val;
}

/**
 * Query a single Windows Registry value safely via `reg.exe`.
 * Returns '' immediately on non-Windows platforms or if key/value is absent.
 */
export async function queryWindowsRegistryValue(fullKey, valueName) {
  if (process.platform !== 'win32') return '';
  try {
    const { stdout } = await execFileAsync('reg', ['query', fullKey, '/v', valueName], {
      timeout: 2000,
      windowsHide: true,
    });
    return parseRegQueryOutput(stdout, valueName);
  } catch {
    return '';
  }
}

/**
 * Query Windows Registry for Steam install root(s).
 */
async function discoverWindowsRegistrySteamRoots() {
  if (process.platform !== 'win32') return [];
  const queries = [
    ['HKCU\\Software\\Valve\\Steam', 'SteamPath'],
    ['HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath'],
    ['HKLM\\SOFTWARE\\Valve\\Steam', 'InstallPath'],
  ];
  const results = await Promise.all(queries.map(([k, v]) => queryWindowsRegistryValue(k, v)));
  return results.filter(Boolean);
}

/**
 * Query Windows Registry for game-specific install paths (Steam AppIDs + Westwood/EA/Origin).
 */
async function discoverWindowsRegistryGameDirs(gameId) {
  if (process.platform !== 'win32') return [];
  const tasks = [];

  // 1. Steam Uninstall AppID keys
  for (const appId of STEAM_APP_IDS[gameId] || []) {
    const uninstallKey = `HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Steam App ${appId}`;
    tasks.push(
      queryWindowsRegistryValue(uninstallKey, 'InstallLocation').then((val) => {
        if (!val) return '';
        if (gameId === 'ra1r') return path.join(val, 'Data', 'CNCDATA', 'RED_ALERT', 'AFTERMATH');
        return val;
      })
    );
  }

  // 2. Classic Westwood / EA Games / Origin / First Decade keys
  const roots = [
    'HKLM\\SOFTWARE\\WOW6432Node',
    'HKLM\\SOFTWARE',
    'HKCU\\Software',
  ];
  for (const item of WINDOWS_REG_QUERIES[gameId] || []) {
    for (const root of roots) {
      const fullKey = `${root}\\${item.subkey}`;
      for (const valName of item.values) {
        tasks.push(
          queryWindowsRegistryValue(fullKey, valName).then((val) => {
            if (!val) return '';
            return item.suffix ? path.join(val, item.suffix) : val;
          })
        );
      }
    }
  }

  const found = await Promise.all(tasks);
  return Array.from(new Set(found.filter(Boolean)));
}

/**
 * Parse Steam's libraryfolders.vdf to extract all configured library root paths.
 */
export function parseLibraryFoldersVdf(text) {
  const roots = [];
  if (!text) return roots;
  for (const match of text.matchAll(/"path"\s+"([^"]+)"/gi)) {
    const libPath = match[1].replace(/\\\\/g, '\\').trim();
    if (libPath) roots.push(libPath);
  }
  return roots;
}

/**
 * Discover all Steam library roots across Windows Registry, default Windows/macOS/Linux/Flatpak Steam paths,
 * and every secondary drive listed in libraryfolders.vdf.
 */
export async function discoverSteamLibraryRoots() {
  const home = os.homedir();
  const regSteam = await discoverWindowsRegistrySteamRoots();

  const baseSteamRoots = [
    ...regSteam,
    path.join(home, '.var/app/com.valvesoftware.Steam/.local/share/Steam'),
    path.join(home, '.local/share/Steam'),
    path.join(home, '.steam/steam'),
    path.join(home, '.steam/debian-installation'),
    path.join(home, 'Library/Application Support/Steam'),
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    'D:\\Steam',
    'D:\\SteamLibrary',
    'E:\\SteamLibrary',
    'F:\\SteamLibrary',
  ];

  const foundRoots = new Set();
  for (const root of baseSteamRoots) {
    if (!root) continue;
    foundRoots.add(root);
    for (const vdfRel of ['steamapps/libraryfolders.vdf', 'config/libraryfolders.vdf']) {
      try {
        const text = await fs.readFile(path.join(root, vdfRel), 'utf8');
        for (const p of parseLibraryFoldersVdf(text)) {
          foundRoots.add(p);
        }
      } catch {
        // vdf not present here
      }
    }
  }
  return Array.from(foundRoots);
}

/**
 * Build ordered list of candidate install directories for a game.
 */
export async function candidateGameDirs(gameId, appRoot = '') {
  const home = os.homedir();
  const folders = GAME_FOLDER_VARIANTS[gameId] || [];
  const [regDirs, steamRoots] = await Promise.all([
    discoverWindowsRegistryGameDirs(gameId),
    discoverSteamLibraryRoots(),
  ]);

  const candidates = [];

  // 1. Local workspace MIX/BIG folders if user placed archives manually
  if (appRoot) {
    candidates.push(
      path.join(appRoot, 'mix', gameId),
      path.join(appRoot, 'mix'),
      path.join(appRoot, 'originals', gameId)
    );
  }

  // 2. Windows Registry discovered installs (highest priority on Windows)
  for (const rd of regDirs) candidates.push(rd);

  // 3. All Steam library roots (including secondary drives from libraryfolders.vdf)
  for (const root of steamRoots) {
    for (const f of folders) {
      candidates.push(path.join(root, 'steamapps', 'common', f));
    }
  }

  // 4. Common non-Steam locations (EA App, Origin, Ultimate Collection, Westwood, Wine, Lutris, Games)
  const extraBases = [
    path.join(home, 'Games'),
    path.join(home, 'SteamLibrary/steamapps/common'),
    path.join(home, '.wine/drive_c/Westwood'),
    path.join(home, '.wine/drive_c/Program Files (x86)/Origin Games/Command and Conquer The Ultimate Collection'),
    path.join(home, '.wine/drive_c/Program Files (x86)/EA Games'),
    'C:\\Westwood',
    'C:\\Program Files\\EA Games',
    'C:\\Program Files (x86)\\EA Games',
    'C:\\Program Files (x86)\\Origin Games\\Command and Conquer The Ultimate Collection',
    'C:\\Program Files\\Origin Games\\Command and Conquer The Ultimate Collection',
    'D:\\Games',
    'D:\\EA Games',
  ];
  for (const base of extraBases) {
    for (const f of folders) {
      candidates.push(path.join(base, f));
    }
  }

  return Array.from(new Set(candidates));
}

export async function dirContainsExpectedArchives(dir, gameId) {
  try {
    const entries = await fs.readdir(dir);
    const lowerSet = new Set(entries.map((e) => e.toLowerCase()));
    const expected = EXPECTED_ARCHIVE_FILES[gameId] || [];
    return expected.some((name) => lowerSet.has(name));
  } catch {
    return false;
  }
}

/**
 * Auto-detect a valid game installation folder containing expected MIX or BIG archives.
 */
export async function detectGameDir(gameId, configuredDir = '', appRoot = '') {
  const candidates = await candidateGameDirs(gameId, appRoot);
  if (configuredDir) candidates.unshift(configuredDir);

  for (const dir of candidates) {
    if (!dir) continue;
    if (await dirContainsExpectedArchives(dir, gameId)) {
      return dir;
    }
  }
  return '';
}

/**
 * Locate the folder where a game's user configuration INI lives:
 * - RA1 / RA1R / TS / RA2 / YR -> the game install directory (REDALERT.INI, SUN.INI, RA2.INI, RA2MD.INI, ddraw.ini)
 * - Generals / Zero Hour -> Documents/Command and Conquer Generals [Zero Hour] Data/ (Windows, macOS, Wine, or Steam Proton compatdata)
 */
export async function detectGameConfigDir(gameId, gameInstallDir = '') {
  if (gameId !== 'generals' && gameId !== 'zh') {
    return gameInstallDir || '';
  }

  const folderName =
    gameId === 'zh'
      ? 'Command and Conquer Generals Zero Hour Data'
      : 'Command and Conquer Generals Data';
  const appId = gameId === 'zh' ? '2732960' : '2229870';
  const home = os.homedir();
  const candidates = [
    path.join(home, 'Documents', folderName),
    path.join(home, 'OneDrive', 'Documents', folderName),
    path.join(home, 'My Documents', folderName),
  ];

  // Check Steam Proton compatdata prefixes across all Steam libraries on Linux/Steam Deck
  const steamRoots = await discoverSteamLibraryRoots();
  for (const root of steamRoots) {
    candidates.push(
      path.join(root, 'steamapps', 'compatdata', appId, 'pfx', 'drive_c', 'users', 'steamuser', 'Documents', folderName),
      path.join(root, 'steamapps', 'compatdata', appId, 'pfx', 'drive_c', 'users', 'steamuser', 'My Documents', folderName)
    );
  }

  // Also check Wine default prefix
  candidates.push(
    path.join(home, '.wine', 'drive_c', 'users', os.userInfo().username || 'steamuser', 'Documents', folderName)
  );

  // Prefer an existing folder containing Options.ini, then any existing folder
  for (const dir of candidates) {
    try {
      const entries = await fs.readdir(dir);
      if (entries.some((e) => e.toLowerCase() === 'options.ini')) return dir;
    } catch {
      // not found
    }
  }
  for (const dir of candidates) {
    try {
      const st = await fs.stat(dir);
      if (st.isDirectory()) return dir;
    } catch {
      // not found
    }
  }
  return '';
}

/**
 * Locate the live directory where a game loads loose rule mods:
 * - RA1 / TS / RA2 / YR / Generals / Zero Hour -> the game install folder
 * - Red Alert Remastered -> Documents/CnCRemastered/Mods/Red_Alert (Windows, macOS, Wine, Steam Proton 1213210)
 */
export async function detectGameModDeployDir(gameId, gameInstallDir = '') {
  if (gameId !== 'ra1r') {
    return gameInstallDir || '';
  }

  const rel = path.join('CnCRemastered', 'Mods', 'Red_Alert');
  const home = os.homedir();
  const candidates = [
    path.join(home, 'Documents', rel),
    path.join(home, 'OneDrive', 'Documents', rel),
    path.join(home, 'My Documents', rel),
  ];

  const steamRoots = await discoverSteamLibraryRoots();
  for (const root of steamRoots) {
    candidates.push(
      path.join(root, 'steamapps', 'compatdata', '1213210', 'pfx', 'drive_c', 'users', 'steamuser', 'Documents', rel),
      path.join(root, 'steamapps', 'compatdata', '1213210', 'pfx', 'drive_c', 'users', 'steamuser', 'My Documents', rel)
    );
  }

  for (const dir of candidates) {
    try {
      const st = await fs.stat(dir);
      if (st.isDirectory()) return dir;
    } catch {
      // not found
    }
  }
  // If Documents/CnCRemastered exists, return the Red_Alert target path so it can be created on apply
  for (const dir of candidates) {
    try {
      const parent = path.dirname(path.dirname(dir)); // CnCRemastered
      const st = await fs.stat(parent);
      if (st.isDirectory()) return dir;
    } catch {
      // not found
    }
  }
  return '';
}
