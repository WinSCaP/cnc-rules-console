import {
  serializeIni,
  parseIni,
  generateOverridePatch,
} from '../iniEngine.js';
import { getPresetsForGame } from '../ra1Logic.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=iso-8859-1' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function renderPresetsView(container, ctx) {
  const profile = ctx.profile;
  const presets = getPresetsForGame(profile.id);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>One-Click Mod Presets &amp; Rule Packs (${escapeHtml(profile.name)})</h2>
        <p class="view-subtitle">
          Apply fun rule packs instantly (fully undoable with Ctrl+Z; originals are never modified), or export/import shareable JSON rule packs.
        </p>
      </div>
      <div class="btn-group">
        <button class="btn btn-accent" id="btn-export-pack">Export Changes as JSON Pack</button>
        <button class="btn btn-secondary" id="btn-import-pack">Import JSON Rule Pack</button>
        <input type="file" id="pack-file-input" accept=".json" hidden />
      </div>
    </div>

    <div class="preset-grid">
      ${presets
        .map(
          (p) => `
        <div class="preset-card">
          <div class="inline-flex" style="justify-content:space-between">
            <h3>${escapeHtml(p.name)}</h3>
            <span class="tag tag-aftermath">${escapeHtml(p.badge)}</span>
          </div>
          <p>${escapeHtml(p.description)}</p>
          <button class="btn btn-primary" data-apply-preset="${escapeHtml(p.id)}" style="justify-content:center">
            Apply Preset
          </button>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  container.querySelectorAll('[data-apply-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = presets.find((p) => p.id === btn.dataset.applyPreset);
      if (preset) ctx.applyPreset(preset);
    });
  });

  container.querySelector('#btn-export-pack').addEventListener('click', () => {
    if (!ctx.allDiffs.length) {
      ctx.toast('No modifications yet to export as a rule pack.', 'warn');
      return;
    }
    const pack = {
      format: 'ra-rule-pack-v2',
      gameId: profile.id,
      createdAt: new Date().toISOString(),
      changes: ctx.allDiffs.map((d) => ({
        file: d.file,
        section: d.section,
        key: d.key,
        value: d.newValue,
        type: d.type,
      })),
    };
    downloadText(`${profile.id}-rule-pack.json`, JSON.stringify(pack, null, 2));
    ctx.toast(`Exported ${pack.changes.length} changes to ${profile.id}-rule-pack.json`);
  });

  const fileInput = container.querySelector('#pack-file-input');
  container.querySelector('#btn-import-pack').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const pack = JSON.parse(text);
      if (!Array.isArray(pack.changes)) throw new Error('Invalid rule pack format');
      ctx.importRulePack(pack);
    } catch (err) {
      ctx.toast(`Failed to import pack: ${err.message}`, 'error');
    }
    fileInput.value = '';
  });
}

export function renderDiffView(container, ctx) {
  const profile = ctx.profile;
  const diffs = ctx.allDiffs;
  const issues = ctx.validationIssues;
  const loadedFiles = Object.keys(ctx.docs);
  const hasCameraTypo =
    profile.engine === 'ra1' &&
    issues.some((i) => i.section === 'Camera' && i.key === 'Projectile' && i.message.includes('Inivisble'));

  const gameMeta = ctx.gameInfo;
  const dep = ctx.deployStatus || {};
  const depFiles = dep.looseRuleFiles?.length ? dep.looseRuleFiles : dep.files || [];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Mods, Diff, Validator &amp; Export (${escapeHtml(profile.name)})</h2>
        <p class="view-subtitle">
          🔒 Original base INI files are strictly read-only. Save edits to <code>mods/${escapeHtml(profile.id)}/</code> or apply directly to your game folder with 1-click Reset to Vanilla.
        </p>
      </div>
      <div class="btn-group" style="flex-wrap:wrap">
        ${loadedFiles
          .map(
            (f) => `<button class="btn btn-sm btn-success" data-dl-file="${escapeHtml(f)}">Download ${escapeHtml(f)}</button>`
          )
          .join('')}
        <button class="btn btn-accent btn-sm" id="btn-dl-patch">Download Diff Patch INI</button>
        <button class="btn btn-sm" id="btn-revert-all" ${diffs.length === 0 ? 'disabled' : ''}>Reset Edits</button>
      </div>
    </div>

    <!-- Live Game Folder Deployment (Apply & Reset to Vanilla) -->
    <div class="panel" style="border-color:${dep.deployed ? 'rgba(34,197,94,0.55)' : 'var(--border)'};background:${dep.deployed ? 'rgba(34,197,94,0.07)' : 'var(--bg-panel)'}">
      <div class="panel-title">
        <span>🚀 Live Game Folder — Apply Rules &amp; Reset to Vanilla</span>
        <span class="tag ${dep.deployed ? 'tag-modified' : 'tag-none'}">
          ${dep.deployed ? `LIVE: ${escapeHtml(dep.modName || 'Active Mod')} (${depFiles.join(', ')})` : 'VANILLA (No loose rules INIs)'}
        </span>
      </div>
      <p class="view-subtitle" style="margin-bottom:8px">
        ${
          profile.isRemastered
            ? 'Applies <code>ccmod.json</code> + <code>DATA/*.INI</code> directly to your Red Alert Remastered Mods folder (enable under <b>Options → Mods</b>). Reset removes the deployed mod folder.'
            : `Copies your modified rules INI(s) directly into your <b>${escapeHtml(profile.name)}</b> install folder so you can launch and play immediately. <b>Reset to Vanilla</b> removes the loose INI override(s) cleanly (never touches .MIX archives or game config INIs).`
        }
      </p>
      <div class="inline-flex" style="width:100%;flex-wrap:wrap">
        <input type="text" id="deploy-dir-input" class="mono-input" style="flex:1;min-width:260px"
          value="${escapeHtml(dep.customDir || dep.targetDir || '')}"
          placeholder="Auto-detected game install folder (or paste custom target path)..." />
        <button class="btn btn-sm" id="btn-deploy-check">Check Status</button>
        <button class="btn btn-success btn-sm" id="btn-deploy-apply" ${diffs.length === 0 ? 'disabled' : ''}>🚀 Apply ${diffs.length} Change${diffs.length === 1 ? '' : 's'} to Game</button>
        <button class="btn btn-sm" id="btn-deploy-reset" style="border-color:rgba(239,68,68,0.55);color:#fca5a5" ${!dep.deployed && !dep.targetDir ? 'disabled' : ''}>🧹 Reset Game to Vanilla</button>
      </div>
      ${
        dep.deployed
          ? `<div style="font-size:11px;color:#86efac;margin-top:6px">
              Active loose file(s): <code>${escapeHtml(depFiles.join(', '))}</code>${dep.deployedAt ? ` · Applied ${escapeHtml(dep.deployedAt.replace('T', ' ').slice(0, 19))}` : ''}
            </div>`
          : ''
      }
    </div>

    <!-- Game Art / MIX Folder Configuration -->
    <div class="panel">
      <div class="panel-title">
        <span>🖼️ Optional Game Art (Original MIX Files — Read-Only)</span>
        <span class="tag ${ctx.mixReady ? 'tag-modified' : 'tag-none'}">${ctx.mixReady ? `Connected (${ctx.mixStatus?.archiveCount || 0} MIX archives)` : 'Not Configured'}</span>
      </div>
      <p class="view-subtitle" style="margin-bottom:8px">
        Point to your Steam / CD install folder for <b>${escapeHtml(profile.name)}</b> to automatically extract authentic unit, building, and superweapon cameo images directly from the game's MIX files (read-only; nothing is copied or modified in your game folder).
      </p>
      <div class="inline-flex" style="width:100%;flex-wrap:wrap">
        <input type="text" id="mix-dir-input" class="mono-input" style="flex:1;min-width:260px"
          value="${escapeHtml(ctx.mixStatus?.dir || '')}"
          placeholder="e.g. /path/to/Steam/steamapps/common/Command &amp; Conquer Red Alert II" />
        <button class="btn btn-accent btn-sm" id="btn-set-mix-dir">Load MIX Art</button>
        <button class="btn btn-sm" id="btn-auto-mix-dir" title="Scan Steam, Flatpak Steam, libraryfolders.vdf, EA/Origin, and local folders">Auto-Detect</button>
        <button class="btn btn-sm" id="btn-clear-mix-dir">Disable</button>
      </div>
    </div>

    <!-- Saved Mod Projects -->
    <div class="panel">
      <div class="panel-title">
        <span>Saved Mod Projects for ${escapeHtml(profile.name)} (${ctx.savedMods.length})</span>
        <div class="btn-group">
          <button class="btn btn-sm btn-primary" id="btn-save-mod-here">Save Current as "${escapeHtml(ctx.modName)}"</button>
          <button class="btn btn-sm" id="btn-refresh-mods">Refresh</button>
        </div>
      </div>
      ${renderModsTable(ctx.savedMods)}
    </div>

    <!-- Diff Panel -->
    <div class="panel">
      <div class="panel-title"><span>Modified Keys vs Protected Originals (${diffs.length})</span></div>
      ${
        diffs.length === 0
          ? '<div style="padding:18px;color:var(--text-muted)">No changes compared to the protected original INI files.</div>'
          : `
            <div class="table-scroll" style="max-height:36vh">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Section</th>
                    <th>Key</th>
                    <th>Original</th>
                    <th>New Value</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${diffs
                    .slice(0, 500)
                    .map(
                      (d) => `
                      <tr>
                        <td><code>${escapeHtml(d.file)}</code></td>
                        <td><b>[${escapeHtml(d.section)}]</b></td>
                        <td><code>${escapeHtml(d.key)}</code></td>
                        <td style="font-family:var(--font-mono);color:var(--text-muted);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${d.oldValue !== undefined ? escapeHtml(d.oldValue) : '<i>(added)</i>'}</td>
                        <td style="font-family:var(--font-mono);color:var(--eva-green);font-weight:700;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${d.newValue !== undefined ? escapeHtml(d.newValue) : '<i>(deleted)</i>'}</td>
                        <td>
                          <button class="btn btn-sm" data-revert-file="${escapeHtml(d.file)}" data-revert-sec="${escapeHtml(d.section)}" data-revert-key="${escapeHtml(d.key)}">Revert</button>
                        </td>
                      </tr>
                    `
                    )
                    .join('')}
                </tbody>
              </table>
              ${diffs.length > 500 ? `<div style="padding:8px;color:var(--text-dim)">Showing first 500 of ${diffs.length} modifications.</div>` : ''}
            </div>
          `
      }
    </div>

    <!-- Validator Panel -->
    <div class="panel">
      <div class="panel-title">
        <span>Rule Validator / Linter (${issues.length} findings)</span>
        <div class="btn-group">
          ${
            issues.some((i) => i.fix)
              ? `<button class="btn btn-sm btn-primary" id="btn-autofix-crash-risks">🛡️ Auto-Fix ${issues.filter((i) => i.fix).length} Engine Limit${issues.filter((i) => i.fix).length === 1 ? '' : 's'}</button>`
              : ''
          }
          ${
            hasCameraTypo
              ? '<button class="btn btn-sm btn-success" id="btn-fix-camera-typo">Fix Westwood [Camera] Inivisble → Invisible</button>'
              : ''
          }
        </div>
      </div>
      ${
        issues.length === 0
          ? '<div style="padding:14px;color:#86efac">All cross-references and limits passed cleanly!</div>'
          : `
            <div class="table-scroll" style="max-height:32vh">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Severity</th>
                    <th>File</th>
                    <th>Section</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  ${issues
                    .slice(0, 200)
                    .map(
                      (iss) => `
                      <tr>
                        <td><span class="tag ${iss.severity === 'error' ? 'tag-soviet' : iss.severity === 'warning' ? 'tag-aftermath' : 'tag-allies'}">${iss.severity}</span></td>
                        <td><code>${escapeHtml(iss.file)}</code></td>
                        <td><code>[${escapeHtml(iss.section)}]</code></td>
                        <td class="lint-${iss.severity}">${escapeHtml(iss.message)}</td>
                      </tr>
                    `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `
      }
    </div>
  `;

  container.querySelectorAll('[data-dl-file]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.dlFile;
      if (ctx.docs[f]) downloadText(f, serializeIni(ctx.docs[f]));
    });
  });

  container.querySelector('#btn-dl-patch')?.addEventListener('click', () => {
    const parts = [];
    for (const [fname, doc] of Object.entries(ctx.docs)) {
      const orig = ctx.originals[fname];
      const patch = generateOverridePatch(orig, doc, `Override patch generated from ${fname}`);
      if (!patch.startsWith('; No changes')) parts.push(patch);
    }
    if (!parts.length) {
      ctx.toast('No changes to export as a patch.', 'warn');
      return;
    }
    downloadText(`${profile.id}-override-patch.ini`, parts.join('\r\n'));
    ctx.toast(`Downloaded ${profile.id}-override-patch.ini`);
  });

  container.querySelector('#btn-revert-all')?.addEventListener('click', () => ctx.revertAll());

  container.querySelectorAll('[data-revert-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.revertKey(btn.dataset.revertFile, btn.dataset.revertSec, btn.dataset.revertKey);
    });
  });

  container.querySelector('#btn-autofix-crash-risks')?.addEventListener('click', () => {
    ctx.autoFixCrashRisks();
  });

  container.querySelector('#btn-fix-camera-typo')?.addEventListener('click', () => {
    ctx.setFieldInFile(profile.primaryFile, 'Camera', 'Projectile', 'Invisible');
    ctx.toast('Fixed Westwood typo: [Camera] Projectile=Invisible');
  });

  container.querySelector('#btn-deploy-check')?.addEventListener('click', () => {
    const dir = container.querySelector('#deploy-dir-input').value.trim();
    ctx.loadDeployStatus(dir, true);
  });

  container.querySelector('#btn-deploy-apply')?.addEventListener('click', () => {
    const dir = container.querySelector('#deploy-dir-input').value.trim();
    ctx.deployToGame(dir);
  });

  container.querySelector('#btn-deploy-reset')?.addEventListener('click', () => {
    const dir = container.querySelector('#deploy-dir-input').value.trim();
    ctx.resetGameToVanilla(dir);
  });

  container.querySelector('#btn-set-mix-dir')?.addEventListener('click', () => {
    const dir = container.querySelector('#mix-dir-input').value.trim();
    ctx.setMixDir(dir);
  });

  container.querySelector('#btn-auto-mix-dir')?.addEventListener('click', () => {
    ctx.autoDetectMixDir();
  });

  container.querySelector('#btn-clear-mix-dir')?.addEventListener('click', () => {
    ctx.setMixDir('');
  });

  container.querySelector('#btn-save-mod-here')?.addEventListener('click', () => ctx.saveMod());
  container.querySelector('#btn-refresh-mods')?.addEventListener('click', () => ctx.loadSavedMods());

  container.querySelectorAll('[data-load-mod]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.loadMod(btn.dataset.loadMod));
  });
  container.querySelectorAll('[data-del-mod]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.deleteMod(btn.dataset.delMod));
  });
}

function renderModsTable(mods) {
  if (!mods || !mods.length) {
    return '<div style="padding:12px;color:var(--text-muted)">No saved mod projects yet for this game. Enter a mod name in the top bar and click <b>Save Mod</b>.</div>';
  }
  return `
    <div class="table-scroll" style="max-height:26vh">
      <table class="data-table">
        <thead>
          <tr>
            <th>Mod Name</th>
            <th>Changes</th>
            <th>Saved Files</th>
            <th>Output Folder</th>
            <th>Updated</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${mods
            .map(
              (m) => `
              <tr>
                <td><b>${escapeHtml(m.name)}</b></td>
                <td style="font-family:var(--font-mono)">${m.changeCount}</td>
                <td>${(m.files || []).map((f) => `<code>${escapeHtml(f)}</code>`).join(' ')}</td>
                <td style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim)">${escapeHtml(m.outputDir)}</td>
                <td style="font-family:var(--font-mono);font-size:11px">${escapeHtml(new Date(m.updatedAt).toLocaleString())}</td>
                <td>
                  <div class="btn-group">
                    <button class="btn btn-sm btn-accent" data-load-mod="${escapeHtml(m.name)}">Load</button>
                    <button class="btn btn-sm" data-del-mod="${escapeHtml(m.name)}">Delete</button>
                  </div>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

export function renderRawView(container, ctx) {
  const ui = ctx.uiState.raw;
  const filenames = Object.keys(ctx.docs);
  if (!ui.file || !ctx.docs[ui.file]) {
    ui.file = filenames[0] || ctx.profile.primaryFile;
  }
  const doc = ctx.docs[ui.file];
  const sections = doc?.sections || [];

  // For huge RA2/YR files (700KB+), let users view/edit one section at a time OR full file
  if (!ui.section || (ui.section !== '__FULL__' && !sections.some((s) => s.name === ui.section))) {
    ui.section = sections.length > 250 ? sections[0]?.name || '__FULL__' : '__FULL__';
  }

  let rawText = '';
  if (doc) {
    if (ui.section === '__FULL__') {
      rawText = serializeIni(doc);
    } else {
      const sec = sections.find((s) => s.name === ui.section);
      if (sec) {
        const lines = [sec.rawHeader || `[${sec.name}]`];
        for (const l of sec.lines) {
          if (l.type === 'kv') {
            lines.push(l.inlineComment ? `${l.key}=${l.value} ${l.inlineComment}` : `${l.key}=${l.value}`);
          } else {
            lines.push(l.raw);
          }
        }
        rawText = lines.join('\n');
      }
    }
  }

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Raw INI Inspector (${escapeHtml(ui.file)})</h2>
        <p class="view-subtitle">Inspect the exact comment-preserving INI output or edit a section directly.</p>
      </div>
      <div class="inline-flex" style="flex-wrap:wrap">
        <select id="raw-file-select">
          ${filenames.map((f) => `<option value="${escapeHtml(f)}" ${f === ui.file ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
        </select>
        <select id="raw-section-select" style="max-width:220px">
          <option value="__FULL__" ${ui.section === '__FULL__' ? 'selected' : ''}>Full File (${sections.length} sections)</option>
          ${sections.map((s) => `<option value="${escapeHtml(s.name)}" ${s.name === ui.section ? 'selected' : ''}>[${escapeHtml(s.name)}]</option>`).join('')}
        </select>
        <button class="btn btn-primary btn-sm" id="btn-raw-apply">Apply Edits</button>
        <button class="btn btn-sm" id="btn-raw-download">Download Full ${escapeHtml(ui.file)}</button>
      </div>
    </div>

    <div class="panel">
      <textarea id="raw-textarea" class="raw-editor" spellcheck="false">${escapeHtml(rawText)}</textarea>
    </div>
  `;

  container.querySelector('#raw-file-select').addEventListener('change', (e) => {
    ui.file = e.target.value;
    ui.section = '';
    renderRawView(container, ctx);
  });

  container.querySelector('#raw-section-select').addEventListener('change', (e) => {
    ui.section = e.target.value;
    renderRawView(container, ctx);
  });

  const textarea = container.querySelector('#raw-textarea');
  container.querySelector('#btn-raw-apply').addEventListener('click', () => {
    if (ui.section === '__FULL__') {
      const nextDoc = parseIni(textarea.value, { filename: ui.file });
      ctx.replaceDoc(ui.file, nextDoc, `Applied full raw INI edits to ${ui.file}`);
    } else {
      const snippet = parseIni(textarea.value, { filename: ui.file });
      const parsedSec = snippet.sections[0];
      if (!parsedSec) {
        ctx.toast('Could not find a valid [Section] header in text.', 'error');
        return;
      }
      const ops = parsedSec.lines
        .filter((l) => l.type === 'kv')
        .map((l) => ({ section: parsedSec.name, key: l.key, value: l.value }));
      ctx.applyBatchToFile(ui.file, ops, `Updated [${parsedSec.name}] from raw INI`);
    }
  });

  container.querySelector('#btn-raw-download').addEventListener('click', () => {
    if (doc) downloadText(ui.file, serializeIni(doc));
  });
}
