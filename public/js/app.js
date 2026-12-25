import {
  parseIni,
  serializeIni,
  cloneDoc,
  setValue,
  deleteKey,
  getValue,
  diffDocs,
  generateOverridePatch,
  buildMergedView,
} from './iniEngine.js';
import {
  parseSageIni,
  serializeSageIni,
  cloneSageDoc,
  setSageBlockField,
  diffSageDocs,
  indexSageWorkspace,
  validateSageWorkspace,
} from './sageEngine.js';
import { getGameProfile } from './gameProfiles.js';
import { indexMergedSections, validateWorkspace } from './ra1Logic.js';
import { renderUnitsView } from './views/unitsView.js';
import { renderBulkView, renderTechTreeView } from './views/bulkAndTechViews.js';
import { renderWeaponsView, renderWarheadsView } from './views/weaponsView.js';
import {
  renderCountriesView,
  renderGeneralView,
  renderCratesView,
  renderTutorialView,
} from './views/worldViews.js';
import {
  renderPresetsView,
  renderDiffView,
  renderRawView,
} from './views/toolsViews.js';
import { renderGameConfigView } from './views/gameConfigView.js';
import {
  renderSageUnitsView,
  renderSageBulkView,
  renderSageWeaponsView,
  renderSageArmorsView,
  renderSageUpgradesAndPowersView,
  renderSageGeneralView,
  renderSagePresetsView,
  renderSageDiffView,
  renderSageRawView,
} from './views/sageViews.js';

const MAX_UNDO = 25;

const state = {
  games: [],
  modsDir: '',
  gameId: 'ra1',
  modName: 'my-custom-mod',
  savedMods: [],
  docs: {},       // filename -> parsed doc (classic or SAGE)
  originals: {},  // filename -> read-only baseline parsed doc
  csfStrings: {}, // Generals/ZH localized string map
  editTarget: 'Rules.ini',
  aftermathOverlay: true,
  activeTab: 'units',
  undoStack: [],
  redoStack: [],
  lastRenderKey: '',
  uiState: {
    units: {
      search: '',
      side: 'all',
      category: 'all',
      sort: 'name',
      buildableOnly: true,
      modifiedOnly: false,
      selected: '4TNK',
      detailTab: 'quick',
    },
    bulk: {
      sideFilter: 'allies_only',
      categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
      buildableOnly: true,
      field: 'Cost',
      mode: 'percent',
      amount: -20,
      roundTo: 5,
    },
    sageBulk: {
      sideFilter: 'usa',
      categories: ['vehicles', 'infantry', 'aircraft', 'buildings', 'defenses'],
      buildableOnly: true,
      field: 'BuildCost',
      mode: 'percent',
      amount: -20,
      roundTo: 25,
    },
    techtree: { side: 'allies' },
    weapons: { search: '', sort: 'dps', selected: 'TeslaZap' },
    warheads: { search: '' },
    general: { subtab: 'general' },
    tutorial: { search: '', overLimitOnly: false },
    raw: { file: 'Rules.ini', section: '' },
  },
  gameConfigState: {
    loadedGameId: null,
    loading: false,
    activeConfigId: '',
    detectedDir: '',
    customDir: '',
    items: {},
  },
  deployStatus: {
    targetDir: '',
    customDir: '',
    deployed: false,
    modName: '',
    deployedAt: '',
    files: [],
    looseRuleFiles: [],
    hasBackups: false,
  },
};

function currentProfile() {
  return getGameProfile(state.gameId);
}

function currentGameInfo() {
  return state.games.find((g) => g.id === state.gameId) || null;
}

function isSageGame() {
  return currentProfile().engine === 'sage';
}

function snapshotDocs() {
  const snap = {};
  const cloneFn = isSageGame() ? cloneSageDoc : cloneDoc;
  for (const [k, v] of Object.entries(state.docs)) {
    snap[k] = cloneFn(v);
  }
  return snap;
}

function pushUndo() {
  state.undoStack.push(snapshotDocs());
  if (state.undoStack.length > MAX_UNDO) state.undoStack.shift();
  state.redoStack = [];
}

function toast(msg, type = 'ok') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

function getMergedView() {
  const profile = currentProfile();
  const base = state.docs[profile.primaryFile] || Object.values(state.docs)[0];
  const overlay =
    profile.hasAftermathOverlay && state.aftermathOverlay && profile.overlayFile
      ? state.docs[profile.overlayFile]
      : null;
  return buildMergedView(base, overlay);
}

function computeAllDiffs() {
  if (isSageGame()) {
    return diffSageDocs(state.originals, state.docs);
  }
  const all = [];
  for (const [fname, doc] of Object.entries(state.docs)) {
    const orig = state.originals[fname];
    if (!orig) continue;
    for (const d of diffDocs(orig, doc)) {
      all.push({ file: fname, ...d });
    }
  }
  return all;
}

function getWriteDoc() {
  const profile = currentProfile();
  if (profile.hasAftermathOverlay && state.editTarget === profile.overlayFile && state.docs[profile.overlayFile]) {
    return state.docs[profile.overlayFile];
  }
  return state.docs[profile.primaryFile] || Object.values(state.docs)[0];
}

function buildContext() {
  const profile = currentProfile();
  const isSage = profile.engine === 'sage';
  const mergedView = isSage ? null : getMergedView();
  const sageIndex = isSage ? indexSageWorkspace(state.docs, state.csfStrings) : null;
  const allDiffs = computeAllDiffs();
  const validationIssues = isSage
    ? validateSageWorkspace(state.docs, sageIndex)
    : validateWorkspace({
        rulesDoc: state.docs[profile.primaryFile],
        aftermathDoc: profile.overlayFile ? state.docs[profile.overlayFile] : null,
        tutorialDoc: profile.tutorialFile ? state.docs[profile.tutorialFile] : null,
        mergedView,
        profile,
      });

  return {
    profile,
    gameInfo: currentGameInfo(),
    mixStatus: currentGameInfo()?.mixStatus || { dir: '', ready: false, archiveCount: 0 },
    mixReady: Boolean(currentGameInfo()?.mixStatus?.ready),
    modName: state.modName,
    savedMods: state.savedMods,
    docs: state.docs,
    originals: state.originals,
    editTarget: state.editTarget,
    uiState: state.uiState,
    mergedView,
    sageIndex,
    allDiffs,
    validationIssues,
    getWriteDoc,
    getOriginalDoc: (fname) => state.originals[fname],
    toast,
    switchTab(tab) {
      state.activeTab = tab;
      renderApp();
    },
    setField(section, key, value) {
      const target = getWriteDoc();
      if (!target) return;
      if (
        profile.hasAftermathOverlay &&
        profile.overlayFile &&
        target.filename === profile.primaryFile &&
        state.aftermathOverlay &&
        state.docs[profile.overlayFile] &&
        getValue(state.docs[profile.overlayFile], section, key) !== undefined
      ) {
        toast(
          `Note: ${profile.overlayFile} also overrides [${section}] ${key}. Switch Target to ${profile.overlayFile} for ${profile.overlayLabel || 'expansion'}.`,
          'warn'
        );
      }
      pushUndo();
      if (value === '') deleteKey(target, section, key);
      else setValue(target, section, key, value);
      renderApp();
    },
    setFieldInFile(filename, section, key, value) {
      const doc = state.docs[filename];
      if (!doc) return;
      pushUndo();
      if (value === '' && section !== 'Tutorial') deleteKey(doc, section, key);
      else setValue(doc, section, key, value);
      renderApp();
    },
    applyBatch(items, label) {
      const target = getWriteDoc();
      if (!target || !items.length) return;
      pushUndo();
      for (const it of items) {
        if (it.value === '') deleteKey(target, it.section, it.key);
        else setValue(target, it.section, it.key, it.value);
      }
      toast(label || `Applied ${items.length} changes`);
      renderApp();
    },
    applyBatchToFile(filename, items, label) {
      const doc = state.docs[filename];
      if (!doc || !items.length) return;
      pushUndo();
      for (const it of items) {
        if (it.value === '') deleteKey(doc, it.section, it.key);
        else setValue(doc, it.section, it.key, it.value);
      }
      toast(label || `Applied ${items.length} changes to ${filename}`);
      renderApp();
    },
    applyPreset(preset) {
      pushUndo();
      preset.apply({
        rulesDoc: state.docs[profile.primaryFile],
        aftermathDoc: profile.overlayFile ? state.docs[profile.overlayFile] : null,
        tutorialDoc: profile.tutorialFile ? state.docs[profile.tutorialFile] : null,
        mergedView: getMergedView(),
        profile,
      });
      toast(`Applied preset: ${preset.name}`);
      renderApp();
    },
    importRulePack(pack) {
      pushUndo();
      let applied = 0;
      for (const ch of pack.changes) {
        const doc = state.docs[ch.file] || getWriteDoc();
        if (!doc) continue;
        if (ch.type === 'removed') {
          if (deleteKey(doc, ch.section, ch.key)) applied++;
        } else if (ch.value !== undefined) {
          if (setValue(doc, ch.section, ch.key, ch.value)) applied++;
        }
      }
      toast(`Imported rule pack (${applied} changes applied)`);
      renderApp();
    },
    revertSection(section) {
      const target = getWriteDoc();
      const orig = state.originals[target.filename];
      if (!target || !orig) return;
      pushUndo();
      const diffs = diffDocs(orig, target).filter(
        (d) => d.section.toLowerCase() === section.toLowerCase()
      );
      for (const d of diffs) {
        if (d.oldValue === undefined) deleteKey(target, d.section, d.key);
        else setValue(target, d.section, d.key, d.oldValue);
      }
      toast(`Reverted [${section}]`);
      renderApp();
    },
    revertKey(filename, section, key) {
      const doc = state.docs[filename];
      const orig = state.originals[filename];
      if (!doc || !orig) return;
      pushUndo();
      const origVal = getValue(orig, section, key);
      if (origVal === undefined) deleteKey(doc, section, key);
      else setValue(doc, section, key, origVal);
      toast(`Reverted [${section}] ${key}`);
      renderApp();
    },
    revertAll() {
      pushUndo();
      const cloneFn = isSage ? cloneSageDoc : cloneDoc;
      for (const fname of Object.keys(state.docs)) {
        if (state.originals[fname]) state.docs[fname] = cloneFn(state.originals[fname]);
      }
      toast('Reset all files back to protected originals');
      renderApp();
    },
    setSageField(filename, blockName, key, value) {
      const doc = state.docs[filename];
      if (!doc) return;
      pushUndo();
      setSageBlockField(doc, blockName, key, value);
      renderApp();
    },
    applySageBatch(items, label) {
      if (!items.length) return;
      pushUndo();
      for (const it of items) {
        const doc = state.docs[it.file];
        if (doc) setSageBlockField(doc, it.blockName, it.key, it.value);
      }
      toast(label || `Applied ${items.length} changes`);
      renderApp();
    },
    applySagePreset(preset) {
      pushUndo();
      preset.apply({ docs: state.docs, index: indexSageWorkspace(state.docs, state.csfStrings) });
      toast(`Applied preset: ${preset.name}`);
      renderApp();
    },
    revertSageBlock(filename, blockName) {
      const doc = state.docs[filename];
      const orig = state.originals[filename];
      if (!doc || !orig) return;
      const curBlk = doc.blocks.find((b) => b.name.toLowerCase() === blockName.toLowerCase());
      const origBlk = orig.blocks.find((b) => b.name.toLowerCase() === blockName.toLowerCase());
      if (!curBlk || !origBlk) return;
      pushUndo();
      const origSlice = orig.lines.slice(origBlk.startLine, origBlk.endLine + 1);
      doc.lines.splice(curBlk.startLine, curBlk.endLine - curBlk.startLine + 1, ...origSlice);
      state.docs[filename] = parseSageIni(serializeSageIni(doc), filename);
      toast(`Reverted ${blockName}`);
      renderApp();
    },
    autoFixCrashRisks() {
      const fixable = validationIssues.filter((i) => i.fix);
      if (!fixable.length) {
        toast('No auto-fixable crash risks found!');
        return;
      }
      pushUndo();
      let count = 0;
      for (const iss of fixable) {
        const f = iss.fix;
        const doc = state.docs[f.file];
        if (!doc) continue;
        if (isSage) {
          if (setSageBlockField(doc, f.blockName, f.key, f.value)) count++;
        } else {
          if (setValue(doc, f.section, f.key, f.value)) count++;
        }
      }
      toast(`Auto-fixed ${count} engine crash / safety issue${count === 1 ? '' : 's'}!`);
      renderApp();
    },
    replaceDoc(filename, newDoc, msg) {
      pushUndo();
      state.docs[filename] = newDoc;
      if (msg) toast(msg);
      renderApp();
    },
    saveMod,
    loadSavedMods,
    loadMod,
    deleteMod,
    setMixDir,
    autoDetectMixDir,
    gameConfigState: state.gameConfigState,
    loadGameConfigs,
    saveGameConfig,
    restoreGameConfigBackup,
    deployStatus: state.deployStatus,
    loadDeployStatus,
    deployToGame,
    resetGameToVanilla,
    preserveScroll(fn, opts = {}) {
      const container = document.getElementById('view-container');
      preserveScroll(container, fn, opts);
    },
  };
}

function captureScrollState(container) {
  const scrollables = Array.from(
    container.querySelectorAll('.object-list, .detail-pane, .table-scroll, .raw-editor')
  ).map((el) => ({
    selector: el.id
      ? `#${el.id}`
      : `.${Array.from(el.classList).find((c) => ['object-list', 'detail-pane', 'table-scroll', 'raw-editor'].includes(c))}`,
    scrollTop: el.scrollTop,
    scrollLeft: el.scrollLeft,
  }));

  const detailsOpen = Array.from(container.querySelectorAll('details')).map((d) => d.open);

  return {
    winX: window.scrollX,
    winY: window.scrollY,
    containerTop: container.scrollTop,
    containerLeft: container.scrollLeft,
    scrollables,
    detailsOpen,
  };
}

function restoreScrollState(container, snap, opts = {}) {
  if (!snap) return;

  const apply = () => {
    const details = container.querySelectorAll('details');
    snap.detailsOpen.forEach((isOpen, idx) => {
      if (details[idx]) details[idx].open = isOpen;
    });

    container.scrollTop = snap.containerTop;
    container.scrollLeft = snap.containerLeft;

    const counters = new Map();
    for (const item of snap.scrollables) {
      if (opts.resetDetail && (item.selector === '#unit-detail' || item.selector === '#wpn-detail' || item.selector === '.detail-pane')) {
        continue;
      }
      const idx = counters.get(item.selector) || 0;
      counters.set(item.selector, idx + 1);
      const list = container.querySelectorAll(item.selector);
      const target = list[idx];
      if (target) {
        target.scrollTop = item.scrollTop;
        target.scrollLeft = item.scrollLeft;
      }
    }

    if (window.scrollX !== snap.winX || window.scrollY !== snap.winY) {
      window.scrollTo(snap.winX, snap.winY);
    }
  };

  apply();
  requestAnimationFrame(apply);
}

function preserveScroll(container, fn, opts = {}) {
  const snap = captureScrollState(container);
  fn();
  restoreScrollState(container, snap, opts);
}

function renderApp() {
  const ctx = buildContext();
  const profile = ctx.profile;

  // Toggle expansion overlay controls (RA1 Aftermath / TS Firestorm), faction legend, and MIX Art status pill
  const targetPill = document.getElementById('ra1-target-pill');
  const overlayPill = document.getElementById('ra1-overlay-pill');
  targetPill.style.display = profile.hasAftermathOverlay ? 'flex' : 'none';
  overlayPill.style.display = profile.hasAftermathOverlay ? 'flex' : 'none';
  if (profile.hasAftermathOverlay && profile.overlayFile) {
    const sel = document.getElementById('edit-target-select');
    if (sel.options[0]?.value !== profile.primaryFile || sel.options[1]?.value !== profile.overlayFile) {
      sel.innerHTML = `<option value="${profile.primaryFile}">${profile.primaryFile}</option><option value="${profile.overlayFile}">${profile.overlayFile}</option>`;
    }
    sel.value = state.editTarget === profile.overlayFile ? profile.overlayFile : profile.primaryFile;
    const lbl = document.getElementById('overlay-toggle-label');
    if (lbl) lbl.textContent = profile.overlayLabel || 'EXPANSION';
  }

  const l1 = document.getElementById('legend-side1');
  const l2 = document.getElementById('legend-side2');
  if (l1) l1.textContent = (profile.sideLabels?.allies || 'Allies').toUpperCase();
  if (l2) l2.textContent = (profile.sideLabels?.soviet || 'Soviet').toUpperCase();
  document.getElementById('legend-yuri').style.display = profile.hasYuri ? 'inline-flex' : 'none';
  const glaLeg = document.getElementById('legend-gla');
  if (glaLeg) glaLeg.style.display = profile.engine === 'sage' ? 'inline-flex' : 'none';

  // Adjust sidebar visibility/labels slightly for SAGE games
  const isSage = profile.engine === 'sage';
  document.querySelector('[data-tab="techtree"]').style.display = isSage ? 'none' : 'flex';
  document.querySelector('[data-tab="crates"]').style.display = isSage ? 'none' : 'flex';
  document.querySelector('[data-tab="tutorial"]').style.display = isSage ? 'none' : 'flex';
  document.querySelector('[data-tab="countries"] span:nth-child(2)').textContent = isSage ? 'Upgrades & Powers' : 'Countries & Difficulty';
  document.querySelector('[data-tab="warheads"] span:nth-child(2)').textContent = isSage ? 'Armor Matrix' : 'Warheads & Projectiles';
  document.querySelector('[data-tab="general"] span:nth-child(2)').textContent = isSage ? 'GameData & Camera' : 'Global Rules & AI';

  const mixBtn = document.getElementById('btn-mix-status');
  if (mixBtn) {
    mixBtn.classList.toggle('ready', ctx.mixReady);
    mixBtn.textContent = ctx.mixReady
      ? (isSage ? '🖼️ BIG Art: ON' : '🖼️ MIX Art: ON')
      : (isSage ? '🖼️ BIG Art: Off' : '🖼️ MIX Art: Off');
  }

  // Update game switcher pills
  document.querySelectorAll('.game-pill').forEach((btn) => {
    const info = state.games.find((g) => g.id === btn.dataset.game);
    btn.classList.toggle('active', btn.dataset.game === state.gameId);
    if (info) btn.disabled = !info.available;
  });

  // Update sidebar active state & counts
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });

  if (isSage) {
    document.getElementById('badge-units').textContent = ctx.sageIndex.objects.length;
    document.getElementById('badge-weapons').textContent = ctx.sageIndex.weapons.length;
  } else {
    const { objects, weapons } = indexMergedSections(ctx.mergedView, profile);
    document.getElementById('badge-units').textContent = objects.length;
    document.getElementById('badge-weapons').textContent = weapons.length;
  }

  const chCount = ctx.allDiffs.length;
  const badgeCh = document.getElementById('badge-changes');
  badgeCh.textContent = chCount;
  badgeCh.classList.toggle('has-items', chCount > 0);

  document.getElementById('change-count').textContent = `${chCount} change${chCount === 1 ? '' : 's'}`;
  document.getElementById('dirty-dot').classList.toggle('dirty', chCount > 0);

  const errCount = ctx.validationIssues.filter((i) => i.severity === 'error').length;
  const warnCount = ctx.validationIssues.filter((i) => i.severity === 'warning').length;
  const lintEl = document.getElementById('lint-summary');
  if (errCount > 0) {
    lintEl.textContent = `Lint: ${errCount} err, ${warnCount} warn`;
    lintEl.style.color = '#fca5a5';
  } else if (warnCount > 0) {
    lintEl.textContent = `Lint: ${warnCount} warn`;
    lintEl.style.color = '#fde047';
  } else {
    lintEl.textContent = 'Lint: OK';
    lintEl.style.color = '#86efac';
  }

  document.getElementById('btn-undo').disabled = state.undoStack.length === 0;
  document.getElementById('btn-redo').disabled = state.redoStack.length === 0;

  const resetTopBtn = document.getElementById('btn-reset-game-top');
  if (resetTopBtn) {
    const dep = state.deployStatus;
    resetTopBtn.style.display = dep?.deployed ? 'inline-flex' : 'none';
    if (dep?.deployed) {
      const fList = (dep.looseRuleFiles || dep.files || []).join(', ');
      resetTopBtn.title = `Remove ${fList || 'deployed rules INIs'} from game folder to restore vanilla`;
    }
  }

  const container = document.getElementById('view-container');
  const renderKey = `${state.gameId}:${state.activeTab}`;
  const sameView = renderKey === state.lastRenderKey;
  const scrollSnap = sameView ? captureScrollState(container) : null;
  state.lastRenderKey = renderKey;

  if (isSage) {
    switch (state.activeTab) {
      case 'units':
        renderSageUnitsView(container, ctx);
        break;
      case 'bulk':
        renderSageBulkView(container, ctx);
        break;
      case 'weapons':
        renderSageWeaponsView(container, ctx);
        break;
      case 'warheads':
        renderSageArmorsView(container, ctx);
        break;
      case 'countries':
        renderSageUpgradesAndPowersView(container, ctx);
        break;
      case 'general':
        renderSageGeneralView(container, ctx);
        break;
      case 'presets':
        renderSagePresetsView(container, ctx);
        break;
      case 'gameconfig':
        renderGameConfigView(container, ctx);
        break;
      case 'diff':
        renderSageDiffView(container, ctx);
        break;
      case 'raw':
        renderSageRawView(container, ctx);
        break;
      default:
        state.activeTab = 'units';
        renderSageUnitsView(container, ctx);
    }
  } else {
    switch (state.activeTab) {
      case 'units':
        renderUnitsView(container, ctx);
        break;
      case 'bulk':
        renderBulkView(container, ctx);
        break;
      case 'techtree':
        renderTechTreeView(container, ctx);
        break;
      case 'weapons':
        renderWeaponsView(container, ctx);
        break;
      case 'warheads':
        renderWarheadsView(container, ctx);
        break;
      case 'countries':
        renderCountriesView(container, ctx);
        break;
      case 'general':
        renderGeneralView(container, ctx);
        break;
      case 'crates':
        renderCratesView(container, ctx);
        break;
      case 'tutorial':
        renderTutorialView(container, ctx);
        break;
      case 'presets':
        renderPresetsView(container, ctx);
        break;
      case 'gameconfig':
        renderGameConfigView(container, ctx);
        break;
      case 'diff':
        renderDiffView(container, ctx);
        break;
      case 'raw':
        renderRawView(container, ctx);
        break;
      default:
        renderUnitsView(container, ctx);
    }
  }

  if (sameView && scrollSnap) {
    restoreScrollState(container, scrollSnap);
  } else {
    container.scrollTop = 0;
  }
}

async function discoverGamesAndLoad() {
  try {
    const res = await fetch('/api/games');
    if (!res.ok) throw new Error('Server API unavailable');
    const data = await res.json();
    state.games = data.games || [];
    state.modsDir = data.modsDir || '';

    const urlParams = new URLSearchParams(window.location.search);
    const reqGame = urlParams.get('game');
    const reqTab = urlParams.get('tab');
    const reqUnit = urlParams.get('unit');
    const reqWeapon = urlParams.get('weapon');
    if (reqTab) state.activeTab = reqTab;
    const preferred = reqGame && state.games.find((g) => g.id === reqGame && g.available);
    const firstAvail = preferred || state.games.find((g) => g.available);
    if (!firstAvail) {
      document.getElementById('workspace-path').textContent = 'No extracted originals found yet';
      document.getElementById('view-container').innerHTML = `
        <div class="panel" style="max-width:600px;margin:40px auto;text-align:center">
          <h2>Welcome to C&amp;C Rules Command Console</h2>
          <p style="color:var(--text-dim)">
            No original INI files were found in <code>originals/</code> yet. Click below to automatically scan your Steam, EA App, or Windows Registry installs and extract read-only base INIs — or click <b>Import INI</b> in the top bar.
          </p>
          <button class="btn btn-primary" id="btn-auto-extract-all" style="margin-top:10px">Scan &amp; Extract Installed Games</button>
        </div>
      `;
      document.getElementById('btn-auto-extract-all')?.addEventListener('click', async () => {
        try {
          toast('Scanning Steam / Windows Registry and extracting originals...');
          await fetchJson('/api/extract-originals', { method: 'POST' });
          await discoverGamesAndLoad();
        } catch (err) {
          toast(`Extract failed: ${err.message}`, 'error');
        }
      });
      return;
    }
    await switchGame(firstAvail.id, true);
    if (reqUnit || reqWeapon) {
      if (reqUnit) state.uiState.units.selected = reqUnit;
      if (reqWeapon) state.uiState.weapons.selected = reqWeapon;
      renderApp();
    }
  } catch (err) {
    document.getElementById('workspace-path').textContent = 'Offline mode — use Import INI to load files';
    document.getElementById('view-container').innerHTML = `
      <div class="panel" style="max-width:560px;margin:40px auto;text-align:center">
        <h2>Standalone Mode</h2>
        <p style="color:var(--text-dim)">Could not connect to local server (${err.message}). Start the server with <code>node server.mjs</code> or click <b>Import INI</b>.</p>
      </div>
    `;
  }
}

async function switchGame(gameId, force = false) {
  if (!force && gameId === state.gameId) return;
  if (!force && computeAllDiffs().length > 0) {
    const ok = window.confirm(
      `You have ${computeAllDiffs().length} unsaved changes in ${currentProfile().name}. Switch games anyway? (Originals remain protected.)`
    );
    if (!ok) return;
  }

  const info = state.games.find((g) => g.id === gameId);
  if (!info) {
    toast(`Backend server is outdated — stop (Ctrl+C) and restart "node editor/server.mjs" to enable ${gameId.toUpperCase()}.`, 'warn');
    return;
  }
  if (!info.available) {
    toast(`Game ${info.name} INI folder not found at ${info.sourceDir}.`, 'error');
    return;
  }

  document.getElementById('view-container').innerHTML = `<div class="loading-state">Loading ${info.name} (Read-Only Originals)...</div>`;

  state.gameId = gameId;
  const profile = currentProfile();
  state.docs = {};
  state.originals = {};
  state.undoStack = [];
  state.redoStack = [];
  state.editTarget = profile.primaryFile;
  state.modName = `${gameId}-custom-mod`;
  document.getElementById('mod-name-input').value = state.modName;
  document.getElementById('workspace-path').textContent = `${info.name} · Read-Only: ${info.sourceDir}`;

  // Reset selections to game defaults
  state.uiState.units.selected = profile.defaultSelectedUnit;
  state.uiState.units.side = 'all';
  state.uiState.units.search = '';
  state.uiState.weapons.selected = profile.defaultSelectedWeapon;
  state.uiState.weapons.search = '';
  state.uiState.warheads.search = '';
  state.uiState.raw.file = profile.primaryFile;
  state.uiState.raw.section = '';
  state.uiState.general.subtab = 'general';
  state.gameConfigState.loadedGameId = null;
  state.gameConfigState.loading = false;
  state.gameConfigState.activeConfigId = '';
  state.gameConfigState.customDir = '';
  state.gameConfigState.items = {};
  state.deployStatus = {
    targetDir: '',
    customDir: '',
    deployed: false,
    modName: '',
    deployedAt: '',
    files: [],
    looseRuleFiles: [],
    hasBackups: false,
  };

  // Load original INI files for this game from read-only source
  state.csfStrings = {};
  if (profile.engine === 'sage') {
    const bundle = await fetchJson(`/api/games/${encodeURIComponent(gameId)}/sage-bundle`);
    state.csfStrings = bundle.csfStrings || {};
    for (const [relPath, text] of Object.entries(bundle.files || {})) {
      const parsed = parseSageIni(text, relPath);
      state.docs[relPath] = parsed;
      state.originals[relPath] = cloneSageDoc(parsed);
    }
    if (['techtree', 'crates', 'tutorial'].includes(state.activeTab)) {
      state.activeTab = 'units';
    }
  } else {
    const filesToLoad = info.defaultLoadFiles.filter((name) =>
      info.files.some((f) => f.name.toLowerCase() === name.toLowerCase())
    );
    for (const name of filesToLoad) {
      const exact = info.files.find((f) => f.name.toLowerCase() === name.toLowerCase()).name;
      const fRes = await fetch(`/api/games/${encodeURIComponent(gameId)}/file/${encodeURIComponent(exact)}`);
      if (!fRes.ok) continue;
      const fData = await fRes.json();
      const parsed = parseIni(fData.content, { filename: exact });
      state.docs[exact] = parsed;
      state.originals[exact] = cloneDoc(parsed);
    }
  }

  await Promise.all([loadSavedMods(false), loadDeployStatus('', false)]);
  renderApp();
}

async function loadSavedMods(shouldRender = true) {
  try {
    const res = await fetch(`/api/games/${encodeURIComponent(state.gameId)}/mods`);
    if (res.ok) {
      const data = await res.json();
      state.savedMods = data.mods || [];
      if (shouldRender) renderApp();
    }
  } catch {
    // ignore offline
  }
}

async function saveMod() {
  const rawName = document.getElementById('mod-name-input').value.trim();
  if (!rawName) {
    toast('Enter a Mod Name before saving.', 'warn');
    return;
  }
  state.modName = rawName;
  const diffs = computeAllDiffs();
  if (!diffs.length) {
    toast('No changes to save yet — make an edit first!', 'warn');
    return;
  }

  const files = {};
  const patchParts = [];
  if (isSageGame()) {
    const dirtyFiles = new Set(diffs.map((d) => d.file));
    for (const fname of dirtyFiles) {
      if (state.docs[fname]) files[fname] = serializeSageIni(state.docs[fname]);
    }
  } else {
    for (const [fname, doc] of Object.entries(state.docs)) {
      const orig = state.originals[fname];
      const fileDiffs = orig ? diffDocs(orig, doc) : [];
      if (fileDiffs.length > 0) {
        files[fname] = serializeIni(doc);
        patchParts.push(generateOverridePatch(orig, doc, `${state.modName} — override patch for ${fname}`));
      }
    }
  }

  try {
    const res = await fetch(
      `/api/games/${encodeURIComponent(state.gameId)}/mods/${encodeURIComponent(state.modName)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files,
          overridePatch: patchParts.join('\r\n'),
          changeCount: diffs.length,
          description: `${diffs.length} modifications for ${currentProfile().name}`,
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Save failed');
    await loadSavedMods(false);
    toast(`Saved mod "${state.modName}" to ${data.outputDir} (originals untouched!)`);
    renderApp();
  } catch (err) {
    toast(`Save failed: ${err.message}`, 'error');
  }
}

async function loadMod(modName) {
  try {
    const res = await fetch(
      `/api/games/${encodeURIComponent(state.gameId)}/mods/${encodeURIComponent(modName)}`
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Load failed');
    pushUndo();
    const cloneFn = isSageGame() ? cloneSageDoc : cloneDoc;
    const parseFn = isSageGame() ? (txt, fn) => parseSageIni(txt, fn) : (txt, fn) => parseIni(txt, { filename: fn });
    for (const fname of Object.keys(state.originals)) {
      state.docs[fname] = cloneFn(state.originals[fname]);
    }
    for (const [fname, content] of Object.entries(data.files || {})) {
      state.docs[fname] = parseFn(content, fname);
    }
    state.modName = modName;
    document.getElementById('mod-name-input').value = modName;
    toast(`Loaded mod "${modName}" (comparing against protected originals)`);
    renderApp();
  } catch (err) {
    toast(`Failed to load mod: ${err.message}`, 'error');
  }
}

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    const text = (await res.text()).slice(0, 120).trim();
    if (res.status === 404) {
      throw new Error('Server endpoint not found (restart "node editor/server.mjs" to load the latest server update)');
    }
    throw new Error(text || `HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function loadDeployStatus(customDir = '', shouldRender = true) {
  try {
    const dir = customDir || state.deployStatus.customDir || '';
    const qs = dir ? `?dir=${encodeURIComponent(dir)}` : '';
    const data = await fetchJson(`/api/games/${encodeURIComponent(state.gameId)}/deploy-status${qs}`);
    state.deployStatus = { ...data, customDir: dir };
    if (shouldRender) renderApp();
  } catch {
    // ignore offline
  }
}

async function deployToGame(customDir = '') {
  const diffs = computeAllDiffs();
  if (!diffs.length) {
    toast('No changes to apply yet — edit a unit, weapon, or rule first!', 'warn');
    return;
  }
  const rawName = document.getElementById('mod-name-input').value.trim() || `${state.gameId}-custom-mod`;
  state.modName = rawName;
  const targetDir = customDir || state.deployStatus.customDir || '';

  const files = {};
  if (isSageGame()) {
    const dirtyFiles = new Set(diffs.map((d) => d.file));
    for (const fname of dirtyFiles) {
      if (state.docs[fname]) files[fname] = serializeSageIni(state.docs[fname]);
    }
  } else {
    const dirtyFiles = new Set(diffs.map((d) => d.file));
    for (const fname of dirtyFiles) {
      if (state.docs[fname]) files[fname] = serializeIni(state.docs[fname]);
    }
  }

  try {
    const data = await fetchJson(`/api/games/${encodeURIComponent(state.gameId)}/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modName: rawName,
        targetDir,
        files,
        changeCount: diffs.length,
        description: `${diffs.length} modifications applied via C&C Rules Command Console`,
      }),
    });
    state.deployStatus = { ...(data.status || state.deployStatus), customDir: targetDir };
    const bakMsg = data.backedUpCount ? ` (backed up ${data.backedUpCount} pre-existing file${data.backedUpCount === 1 ? '' : 's'})` : '';
    toast(`Applied ${data.deployedFiles.join(', ')} directly to game folder!${bakMsg}`);
    renderApp();
  } catch (err) {
    toast(`Apply to game failed: ${err.message}`, 'error');
  }
}

async function resetGameToVanilla(customDir = '') {
  const dep = state.deployStatus;
  const filesPreview = (dep?.looseRuleFiles || dep?.files || []).join(', ');
  const msg = filesPreview
    ? `Reset ${currentProfile().name} to vanilla?\n\nThis will remove loose override file(s): ${filesPreview}\n(Your saved mods in mods/ and read-only originals/ are untouched.)`
    : `Remove any loose rules INI overrides from ${currentProfile().name} to restore vanilla?`;
  if (!window.confirm(msg)) return;

  const targetDir = customDir || state.deployStatus.customDir || '';
  try {
    const data = await fetchJson(`/api/games/${encodeURIComponent(state.gameId)}/deploy/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir }),
    });
    state.deployStatus = { ...(data.status || state.deployStatus), customDir: targetDir };
    const parts = [];
    if (data.removedFiles?.length) parts.push(`removed ${data.removedFiles.join(', ')}`);
    if (data.restoredFiles?.length) parts.push(`restored ${data.restoredFiles.join(', ')}`);
    toast(parts.length ? `Game reset to vanilla (${parts.join('; ')})!` : 'Game folder is already clean vanilla!');
    renderApp();
  } catch (err) {
    toast(`Reset failed: ${err.message}`, 'error');
  }
}

async function loadGameConfigs(gameId, customDir = '') {
  const st = state.gameConfigState;
  st.loading = true;
  try {
    const qs = customDir ? `?dir=${encodeURIComponent(customDir)}` : '';
    const data = await fetchJson(`/api/games/${encodeURIComponent(gameId)}/configs${qs}`);
    st.loadedGameId = gameId;
    st.detectedDir = data.detectedDir || '';
    st.items = {};
    for (const item of data.configs || []) {
      st.items[item.id] = { ...item, originalContent: item.content };
    }
  } catch (err) {
    st.loadedGameId = gameId;
    toast(`Could not load game configs: ${err.message}`, 'warn');
  } finally {
    st.loading = false;
    renderApp();
  }
}

async function saveGameConfig(gameId, configId, content, mode = 'game', targetDir = '') {
  try {
    const data = await fetchJson(`/api/games/${encodeURIComponent(gameId)}/configs/${encodeURIComponent(configId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content,
        mode,
        targetDir,
        modName: state.modName || `${gameId}-config`,
      }),
    });
    const item = state.gameConfigState.items[configId];
    if (item && mode === 'game') {
      item.exists = true;
      item.isTemplate = false;
      item.originalContent = content;
      if (data.createdBackup) item.hasBackup = true;
    }
    const bakMsg = data.createdBackup ? ' (created .bak backup)' : '';
    toast(`Saved ${data.file} → ${data.outputPath}${bakMsg}`);
    renderApp();
  } catch (err) {
    toast(`Save failed: ${err.message}`, 'error');
  }
}

async function restoreGameConfigBackup(gameId, configId, targetDir = '') {
  if (!window.confirm('Restore this config INI from its .bak backup?')) return;
  try {
    const data = await fetchJson(
      `/api/games/${encodeURIComponent(gameId)}/configs/${encodeURIComponent(configId)}/restore-backup`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetDir }),
      }
    );
    const item = state.gameConfigState.items[configId];
    if (item) {
      item.content = data.content;
      item.originalContent = data.content;
    }
    toast(`Restored ${data.file} from .bak backup`);
    renderApp();
  } catch (err) {
    toast(`Restore failed: ${err.message}`, 'error');
  }
}

async function autoDetectMixDir() {
  try {
    const data = await fetchJson(`/api/games/${encodeURIComponent(state.gameId)}/mix-auto-detect`, {
      method: 'POST',
    });

    try {
      const gData = await fetchJson('/api/games');
      state.games = gData.games || state.games;
    } catch {
      // ignore refresh error
    }

    if (data.mixStatus?.ready) {
      toast(`Auto-detected MIX folder: ${data.mixStatus.dir}`);
    } else {
      toast('Could not auto-detect MIX files in standard Steam / EA / local folders. Paste your game folder path manually.', 'warn');
    }
    renderApp();
  } catch (err) {
    toast(`Auto-detect failed: ${err.message}`, 'error');
  }
}

async function setMixDir(dir) {
  try {
    const data = await fetchJson(`/api/games/${encodeURIComponent(state.gameId)}/mix-dir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir }),
    });

    try {
      const gData = await fetchJson('/api/games');
      state.games = gData.games || state.games;
    } catch {
      // ignore refresh error
    }

    if (!dir) {
      toast('Disabled MIX art for this game.');
    } else if (data.mixStatus?.ready) {
      toast(`Loaded ${data.mixStatus.archiveCount} MIX archive(s) — game cameo images enabled!`);
    } else {
      toast('Folder saved, but no compatible MIX + palette files were found there.', 'warn');
    }
    renderApp();
  } catch (err) {
    toast(`MIX configuration failed: ${err.message}`, 'error');
  }
}

async function deleteMod(modName) {
  if (!window.confirm(`Delete saved mod project "${modName}"? (Original base INI files are never affected.)`)) {
    return;
  }
  try {
    const res = await fetch(
      `/api/games/${encodeURIComponent(state.gameId)}/mods/${encodeURIComponent(modName)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) throw new Error('Delete failed');
    await loadSavedMods(false);
    toast(`Deleted mod "${modName}"`);
    renderApp();
  } catch (err) {
    toast(`Delete failed: ${err.message}`, 'error');
  }
}

function undo() {
  if (!state.undoStack.length) return;
  state.redoStack.push(snapshotDocs());
  state.docs = state.undoStack.pop();
  toast('Undid last change');
  renderApp();
}

function redo() {
  if (!state.redoStack.length) return;
  state.undoStack.push(snapshotDocs());
  state.docs = state.redoStack.pop();
  toast('Redid change');
  renderApp();
}

function initChrome() {
  document.querySelectorAll('.game-pill').forEach((btn) => {
    btn.addEventListener('click', () => switchGame(btn.dataset.game));
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderApp();
    });
  });

  document.getElementById('edit-target-select').addEventListener('change', (e) => {
    state.editTarget = e.target.value;
    renderApp();
  });

  document.getElementById('aftermath-overlay-toggle').addEventListener('change', (e) => {
    state.aftermathOverlay = e.target.checked;
    renderApp();
  });

  document.getElementById('mod-name-input').addEventListener('input', (e) => {
    state.modName = e.target.value.trim();
  });

  document.getElementById('btn-undo').addEventListener('click', undo);
  document.getElementById('btn-redo').addEventListener('click', redo);
  document.getElementById('btn-save-mod').addEventListener('click', saveMod);
  document.getElementById('btn-apply-game').addEventListener('click', () => deployToGame());
  document.getElementById('btn-reset-game-top').addEventListener('click', () => resetGameToVanilla());

  document.getElementById('btn-mix-status').addEventListener('click', () => {
    state.activeTab = 'diff';
    renderApp();
  });

  document.getElementById('btn-jump-diff').addEventListener('click', () => {
    state.activeTab = 'diff';
    renderApp();
  });
  document.getElementById('btn-jump-lint').addEventListener('click', () => {
    state.activeTab = 'diff';
    renderApp();
  });

  const importInput = document.getElementById('import-file-input');
  document.getElementById('btn-import-ini').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseIni(text, { filename: file.name });
    pushUndo();
    state.docs[file.name] = parsed;
    if (!state.originals[file.name]) {
      state.originals[file.name] = cloneDoc(parsed);
    }
    toast(`Imported ${file.name} (${parsed.sections.length} sections)`);
    renderApp();
    importInput.value = '';
  });

  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (document.activeElement?.tagName === 'TEXTAREA' || document.activeElement?.tagName === 'INPUT') return;
      e.preventDefault();
      undo();
    } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
      if (document.activeElement?.tagName === 'TEXTAREA' || document.activeElement?.tagName === 'INPUT') return;
      e.preventDefault();
      redo();
    } else if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveMod();
    }
  });
}

initChrome();
discoverGamesAndLoad();
