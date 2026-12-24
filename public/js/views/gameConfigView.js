import { parseIni, serializeIni, getValue, setValue, parseBool } from '../iniEngine.js';
import {
  GAME_CONFIG_DEFS,
  RESOLUTION_PRESETS,
  parseFlatConfig,
  getFlatValue,
  setFlatValue,
  serializeFlatConfig,
} from '../gameConfigCatalog.js';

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

function parseConfigDoc(cfgDef, text) {
  if (cfgDef.format === 'flat') return parseFlatConfig(text);
  return parseIni(text, { filename: cfgDef.file });
}

function serializeConfigDoc(cfgDef, doc) {
  if (cfgDef.format === 'flat') return serializeFlatConfig(doc);
  return serializeIni(doc);
}

function readCfgValue(cfgDef, doc, section, key) {
  if (cfgDef.format === 'flat') return getFlatValue(doc, key) ?? '';
  return getValue(doc, section, key) ?? '';
}

function writeCfgValue(cfgDef, doc, section, key, value) {
  if (cfgDef.format === 'flat') {
    setFlatValue(doc, key, value);
  } else {
    setValue(doc, section, key, value);
  }
}

function getResolutionState(cfgDef, doc) {
  const rk = cfgDef.resolutionKeys || {};
  if (rk.spaceKey) {
    const raw = readCfgValue(cfgDef, doc, '', rk.spaceKey);
    const parts = raw.trim().split(/\s+/);
    const w = parseInt(parts[0], 10) || 1920;
    const h = parseInt(parts[1], 10) || 1080;
    const win = parseBool(readCfgValue(cfgDef, doc, '', rk.windowedKey), false);
    return { w, h, mode: win ? 'windowed' : 'fullscreen' };
  }
  const w = parseInt(readCfgValue(cfgDef, doc, rk.section, rk.widthKey), 10) || 0;
  const h = parseInt(readCfgValue(cfgDef, doc, rk.section, rk.heightKey), 10) || 0;

  if (cfgDef.id === 'ddraw') {
    const fs = parseBool(readCfgValue(cfgDef, doc, 'ddraw', 'fullscreen'), false);
    const win = parseBool(readCfgValue(cfgDef, doc, 'ddraw', 'windowed'), false);
    const border = parseBool(readCfgValue(cfgDef, doc, 'ddraw', 'border'), true);
    if (win && fs && !border) return { w, h, mode: 'borderless' };
    if (win) return { w, h, mode: 'windowed' };
    return { w, h, mode: 'fullscreen' };
  }

  const win = parseBool(readCfgValue(cfgDef, doc, rk.section, rk.windowedKey), false);
  const noFrame = rk.borderlessKey
    ? parseBool(readCfgValue(cfgDef, doc, rk.section, rk.borderlessKey), false)
    : false;
  if (win && noFrame) return { w, h, mode: 'borderless' };
  if (win) return { w, h, mode: 'windowed' };
  return { w, h, mode: 'fullscreen' };
}

function applyResolution(cfgDef, doc, w, h) {
  const rk = cfgDef.resolutionKeys || {};
  if (rk.spaceKey) {
    writeCfgValue(cfgDef, doc, '', rk.spaceKey, `${w} ${h}`);
    return;
  }
  writeCfgValue(cfgDef, doc, rk.section, rk.widthKey, String(w));
  writeCfgValue(cfgDef, doc, rk.section, rk.heightKey, String(h));
  if (cfgDef.id !== 'ddraw' && (w > 1024 || h > 768) && rk.widthKey === 'ScreenWidth') {
    writeCfgValue(cfgDef, doc, rk.section, 'AllowHiResModes', 'yes');
  }
}

function applyDisplayMode(cfgDef, doc, mode) {
  const rk = cfgDef.resolutionKeys || {};
  if (cfgDef.id === 'ddraw') {
    if (mode === 'fullscreen') {
      writeCfgValue(cfgDef, doc, 'ddraw', 'fullscreen', 'true');
      writeCfgValue(cfgDef, doc, 'ddraw', 'windowed', 'false');
      writeCfgValue(cfgDef, doc, 'ddraw', 'border', 'false');
    } else if (mode === 'borderless') {
      writeCfgValue(cfgDef, doc, 'ddraw', 'fullscreen', 'true');
      writeCfgValue(cfgDef, doc, 'ddraw', 'windowed', 'true');
      writeCfgValue(cfgDef, doc, 'ddraw', 'border', 'false');
    } else {
      writeCfgValue(cfgDef, doc, 'ddraw', 'fullscreen', 'false');
      writeCfgValue(cfgDef, doc, 'ddraw', 'windowed', 'true');
      writeCfgValue(cfgDef, doc, 'ddraw', 'border', 'true');
      writeCfgValue(cfgDef, doc, 'ddraw', 'resizable', 'true');
    }
    return;
  }

  if (rk.spaceKey) {
    writeCfgValue(cfgDef, doc, '', rk.windowedKey, mode === 'fullscreen' ? 'no' : 'yes');
    return;
  }

  if (mode === 'fullscreen') {
    writeCfgValue(cfgDef, doc, rk.section, rk.windowedKey, 'no');
    if (rk.borderlessKey) writeCfgValue(cfgDef, doc, rk.section, rk.borderlessKey, 'no');
  } else if (mode === 'borderless') {
    writeCfgValue(cfgDef, doc, rk.section, rk.windowedKey, 'yes');
    if (rk.borderlessKey) writeCfgValue(cfgDef, doc, rk.section, rk.borderlessKey, 'yes');
  } else {
    writeCfgValue(cfgDef, doc, rk.section, rk.windowedKey, 'yes');
    if (rk.borderlessKey) writeCfgValue(cfgDef, doc, rk.section, rk.borderlessKey, 'no');
  }
}

function applyModernRecommendedFix(cfgDef, doc) {
  if (cfgDef.id === 'ddraw') {
    writeCfgValue(cfgDef, doc, 'ddraw', 'fullscreen', 'true');
    writeCfgValue(cfgDef, doc, 'ddraw', 'windowed', 'true');
    writeCfgValue(cfgDef, doc, 'ddraw', 'border', 'false');
    writeCfgValue(cfgDef, doc, 'ddraw', 'maintas', 'true');
    writeCfgValue(cfgDef, doc, 'ddraw', 'renderer', 'auto');
    writeCfgValue(cfgDef, doc, 'ddraw', 'vsync', 'true');
    writeCfgValue(cfgDef, doc, 'ddraw', 'singlecpu', 'true');
    writeCfgValue(cfgDef, doc, 'ddraw', 'noactivateapp', 'true');
    writeCfgValue(cfgDef, doc, 'ddraw', 'adjmouse', 'true');
    writeCfgValue(cfgDef, doc, 'ddraw', 'handlemouse', 'true');
    return 'Applied Borderless + VSync + SingleCPU + Alt-Tab Fix to ddraw.ini';
  }
  if (cfgDef.format === 'flat') {
    writeCfgValue(cfgDef, doc, '', 'StaticGameLOD', 'Custom');
    writeCfgValue(cfgDef, doc, '', 'IdealStaticGameLOD', 'High');
    writeCfgValue(cfgDef, doc, '', 'TextureReduction', '0');
    writeCfgValue(cfgDef, doc, '', 'MaxParticleCount', '5000');
    writeCfgValue(cfgDef, doc, '', 'UseShadowVolumes', 'yes');
    writeCfgValue(cfgDef, doc, '', 'UseLightMap', 'yes');
    writeCfgValue(cfgDef, doc, '', 'ExtraAnimations', 'yes');
    writeCfgValue(cfgDef, doc, '', 'HeatEffects', 'yes');
    writeCfgValue(cfgDef, doc, '', 'UseEAX3', 'no');
    writeCfgValue(cfgDef, doc, '', 'SendDelay', 'no');
    return 'Applied Max Detail + Modern Compatibility preset to Options.ini';
  }
  if (cfgDef.id === 'redalert') {
    writeCfgValue(cfgDef, doc, 'Intro', 'PlayIntro', 'no');
    writeCfgValue(cfgDef, doc, 'Video', 'BackBufferInVideoMemory', 'no');
    writeCfgValue(cfgDef, doc, 'Video', 'MaintainAspectRatio', 'yes');
    writeCfgValue(cfgDef, doc, 'Options', 'DetailLevel', '2');
    return 'Applied Modern RA1 Compatibility preset to REDALERT.INI';
  }
  // TS / RA2 / YR
  writeCfgValue(cfgDef, doc, 'Video', 'AllowHiResModes', 'yes');
  writeCfgValue(cfgDef, doc, 'Video', 'VideoBackBuffer', 'no');
  if (cfgDef.id !== 'sun') writeCfgValue(cfgDef, doc, 'Video', 'AllowVRAMSidebar', 'no');
  writeCfgValue(cfgDef, doc, 'Intro', 'Play', 'no');
  writeCfgValue(cfgDef, doc, 'Options', 'DetailLevel', '2');
  writeCfgValue(cfgDef, doc, 'Options', 'ToolTips', 'yes');
  writeCfgValue(cfgDef, doc, 'Options', 'UnitActionLines', 'yes');
  return `Applied HiRes + No-Lag BackBuffer + Skip Intro preset to ${cfgDef.file}`;
}

export function renderGameConfigView(container, ctx) {
  const gameId = ctx.profile.id;
  const defs = GAME_CONFIG_DEFS[gameId] || [];
  const store = ctx.gameConfigState;

  if (!defs.length) {
    container.innerHTML = '<div class="panel">No configuration INI profiles defined for this game.</div>';
    return;
  }

  // Lazy-fetch configs from server when switching games or on first visit
  if (store.loadedGameId !== gameId && !store.loading) {
    store.loading = true;
    container.innerHTML = `<div class="loading-state">Loading ${escapeHtml(ctx.profile.name)} configuration INIs...</div>`;
    ctx.loadGameConfigs(gameId, store.customDir || '');
    return;
  }

  if (store.loading) {
    container.innerHTML = `<div class="loading-state">Loading ${escapeHtml(ctx.profile.name)} configuration INIs...</div>`;
    return;
  }

  if (!store.activeConfigId || !defs.some((d) => d.id === store.activeConfigId)) {
    store.activeConfigId = defs[0].id;
  }

  const cfgDef = defs.find((d) => d.id === store.activeConfigId) || defs[0];
  const item = store.items[cfgDef.id] || {
    id: cfgDef.id,
    file: cfgDef.file,
    exists: false,
    hasBackup: false,
    isTemplate: true,
    targetDir: store.detectedDir || '',
    content: cfgDef.template,
    originalContent: cfgDef.template,
  };

  const doc = parseConfigDoc(cfgDef, item.content);
  const resState = getResolutionState(cfgDef, doc);
  const isDirty = item.content !== item.originalContent;

  const commitDoc = (nextDoc, msg) => {
    item.content = serializeConfigDoc(cfgDef, nextDoc);
    store.items[cfgDef.id] = item;
    if (msg) ctx.toast(msg);
    ctx.preserveScroll(() => renderGameConfigView(container, ctx));
  };

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>🖥️ Display &amp; Game Config INI — ${escapeHtml(ctx.profile.name)}</h2>
        <p class="view-subtitle">
          Edit <code>${defs.map((d) => d.file).join('</code> &amp; <code>')}</code> — resolution, windowed/borderless mode, graphics detail, audio, controls &amp; skirmish defaults.
        </p>
      </div>
      <div class="btn-group">
        <button class="btn btn-sm btn-accent" id="btn-cfg-modern-fix" title="Apply recommended modern Windows/Linux compatibility & HiRes fixes">⚡ Recommended Modern Fix</button>
        <button class="btn btn-sm" id="btn-cfg-download">⬇ Download ${escapeHtml(item.file)}</button>
        <button class="btn btn-sm" id="btn-cfg-save-mod">Save to Mod</button>
        <button class="btn btn-primary btn-sm" id="btn-cfg-apply-game" title="Write directly to the detected game folder (auto-creates a .bak backup first)">💾 Apply to Game Folder</button>
      </div>
    </div>

    <!-- Config File Switcher & Target Location Bar -->
    <div class="panel" style="padding:12px 14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div class="detail-subtabs" style="margin:0">
          ${defs
            .map((d) => {
              const it = store.items[d.id];
              const badge = it?.exists ? 'FOUND' : 'NEW';
              return `
                <button type="button" class="detail-subtab ${d.id === cfgDef.id ? 'active' : ''}" data-cfg-tab="${d.id}">
                  📄 ${escapeHtml(d.label)}
                  <span class="tab-count" style="${it?.exists ? 'color:#4ade80' : ''}">${badge}</span>
                </button>`;
            })
            .join('')}
        </div>

        <div class="inline-flex" style="flex-wrap:wrap;gap:6px">
          ${isDirty ? '<span class="tag tag-modified">UNSAVED CHANGES</span>' : '<span class="tag tag-none">IN SYNC</span>'}
          ${item.hasBackup ? `<button class="btn btn-sm" id="btn-cfg-restore-bak" title="Restore original ${escapeHtml(item.file)}.bak">↺ Restore .bak</button>` : ''}
          <button class="btn btn-sm" id="btn-cfg-reset-tpl" title="Reset editor content to clean default template">Reset Template</button>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap">
        <span class="stat-label" style="white-space:nowrap">Target Folder:</span>
        <input type="text" id="cfg-target-dir" class="mono-input" style="flex:1;min-width:260px;font-size:11.5px" value="${escapeHtml(store.customDir || item.targetDir || '')}" placeholder="Auto-detected game / Documents folder (or paste custom path)..." />
        <button class="btn btn-sm" id="btn-cfg-reload">Reload from Folder</button>
      </div>
      <div style="font-size:11px;color:var(--text-muted);margin-top:5px">
        ${
          item.exists
            ? `Loaded existing <code>${escapeHtml(item.file)}</code> from disk. Applying creates a one-time <code>${escapeHtml(item.file)}.bak</code> backup automatically.`
            : `No existing <code>${escapeHtml(item.file)}</code> found yet — editing a clean starter template. Click <b>Apply to Game Folder</b> or <b>Download</b> when ready.`
        }
      </div>
    </div>

    <!-- Visual Resolution & Windowed Mode Control Deck -->
    <div class="panel">
      <div class="panel-title">
        <span>🖥️ Resolution &amp; Windowed Mode (${escapeHtml(item.file)})</span>
        <button class="btn btn-sm" id="btn-cfg-my-screen" title="Fill with your current monitor resolution (${window.screen.width}×${window.screen.height})">📐 Use My Screen (${window.screen.width}×${window.screen.height})</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:12px">
        <!-- Display Mode Toggle -->
        <div class="field-item">
          <span class="field-label">Display Mode</span>
          <div class="owner-picker" style="margin-top:2px">
            <button type="button" class="owner-toggle allies ${resState.mode === 'fullscreen' ? 'active' : ''}" data-cfg-mode="fullscreen">🖥️ Fullscreen</button>
            <button type="button" class="owner-toggle yuri ${resState.mode === 'borderless' ? 'active' : ''}" data-cfg-mode="borderless">🗖 Borderless</button>
            <button type="button" class="owner-toggle soviet ${resState.mode === 'windowed' ? 'active' : ''}" data-cfg-mode="windowed">🪟 Windowed</button>
          </div>
          <div class="field-desc">
            ${
              cfgDef.id === 'ddraw'
                ? 'Sets fullscreen, windowed, and border flags in [ddraw] automatically.'
                : cfgDef.format === 'flat'
                  ? 'Sets Windowed=yes/no in Options.ini (pair with -win launch flag for guaranteed windowed mode).'
                  : 'Sets Windowed & NoWindowFrame in [Video] (pair with -win or ddraw.ini for modern OSes).'
            }
          </div>
        </div>

        <!-- Custom Width x Height -->
        <div class="field-item">
          <span class="field-label">Custom Resolution (Width × Height)</span>
          <div class="inline-flex" style="margin-top:2px">
            <input type="number" id="cfg-res-w" class="mono-input" value="${resState.w}" min="0" max="7680" step="1" style="width:105px" placeholder="Width" />
            <span style="color:var(--text-muted);font-weight:700">×</span>
            <input type="number" id="cfg-res-h" class="mono-input" value="${resState.h}" min="0" max="4320" step="1" style="width:105px" placeholder="Height" />
            <button class="btn btn-sm btn-accent" id="btn-cfg-set-res">Apply Size</button>
          </div>
          <div class="field-desc">${cfgDef.id === 'ddraw' ? 'Use 0 × 0 for automatic native desktop resolution.' : 'Sets exact game viewport dimensions in pixels.'}</div>
        </div>
      </div>

      <!-- Resolution Preset Chips -->
      <div>
        <div class="stat-label" style="margin-bottom:6px">Quick Resolution Presets</div>
        <div class="filter-row">
          ${RESOLUTION_PRESETS.map(
            (p) => `
              <button type="button" class="chip ${resState.w === p.w && resState.h === p.h ? 'active' : ''}" data-res-w="${p.w}" data-res-h="${p.h}">
                ${p.label} <span style="opacity:0.65;font-weight:400">${p.tag}</span>
              </button>`
          ).join('')}
          ${
            cfgDef.id === 'ddraw'
              ? `<button type="button" class="chip ${resState.w === 0 && resState.h === 0 ? 'active' : ''}" data-res-w="0" data-res-h="0">0×0 <span style="opacity:0.65;font-weight:400">Auto Desktop</span></button>`
              : ''
          }
        </div>
      </div>

      ${
        cfgDef.tips?.length
          ? `<div style="margin-top:12px;padding:9px 12px;border-radius:6px;background:rgba(59,142,243,0.09);border:1px solid rgba(59,142,243,0.28);font-size:11.5px;color:var(--text-dim);display:flex;flex-direction:column;gap:4px">
              ${cfgDef.tips.map((t) => `<div>💡 ${escapeHtml(t)}</div>`).join('')}
            </div>`
          : ''
      }
    </div>

    <!-- All Structured Settings Groups -->
    ${cfgDef.groups
      .map(
        (grp) => `
        <div class="panel">
          <div class="panel-title"><span>${escapeHtml(grp.title)}</span></div>
          <div class="field-grid">
            ${grp.fields
              .map((field) => {
                const val = readCfgValue(cfgDef, doc, grp.section, field.key);
                if (field.type === 'bool_yn' || field.type === 'bool_tf') {
                  const on = parseBool(val, false);
                  const trueStr = field.type === 'bool_tf' ? 'true' : 'yes';
                  const falseStr = field.type === 'bool_tf' ? 'false' : 'no';
                  return `
                    <div class="field-item">
                      <div class="bool-row">
                        <span class="field-label">${escapeHtml(field.label)}</span>
                        <button type="button" class="toggle-btn ${on ? 'on' : 'off'}" data-cfg-sec="${escapeHtml(grp.section)}" data-cfg-bool="${escapeHtml(field.key)}" data-cfg-next="${on ? falseStr : trueStr}">
                          ${val ? (on ? trueStr.toUpperCase() : falseStr.toUpperCase()) : 'default'}
                        </button>
                      </div>
                      <div class="field-desc"><code>${escapeHtml(field.key)}</code> — ${escapeHtml(field.desc)}</div>
                    </div>`;
                }
                if (field.type === 'select') {
                  const opts = new Set(field.options || []);
                  if (val) opts.add(val);
                  return `
                    <div class="field-item">
                      <span class="field-label">${escapeHtml(field.label)}</span>
                      <select data-cfg-sec="${escapeHtml(grp.section)}" data-cfg-key="${escapeHtml(field.key)}">
                        <option value="" ${!val ? 'selected' : ''}>(default)</option>
                        ${Array.from(opts)
                          .map((o) => `<option value="${escapeHtml(o)}" ${val.toLowerCase() === o.toLowerCase() ? 'selected' : ''}>${escapeHtml(o)}</option>`)
                          .join('')}
                      </select>
                      <div class="field-desc"><code>${escapeHtml(field.key)}</code> — ${escapeHtml(field.desc)}</div>
                    </div>`;
                }
                if (field.type === 'number') {
                  return `
                    <div class="field-item">
                      <span class="field-label">${escapeHtml(field.label)}</span>
                      <input type="number" data-cfg-sec="${escapeHtml(grp.section)}" data-cfg-key="${escapeHtml(field.key)}" value="${escapeHtml(val)}" ${field.min !== undefined ? `min="${field.min}"` : ''} ${field.max !== undefined ? `max="${field.max}"` : ''} step="${field.step || 1}" placeholder="(default)" />
                      <div class="field-desc"><code>${escapeHtml(field.key)}</code> — ${escapeHtml(field.desc)}</div>
                    </div>`;
                }
                return `
                  <div class="field-item">
                    <span class="field-label">${escapeHtml(field.label)}</span>
                    <input type="text" class="mono-input" data-cfg-sec="${escapeHtml(grp.section)}" data-cfg-key="${escapeHtml(field.key)}" value="${escapeHtml(val)}" placeholder="${escapeHtml(field.placeholder || '(default)')}" />
                    <div class="field-desc"><code>${escapeHtml(field.key)}</code> — ${escapeHtml(field.desc)}</div>
                  </div>`;
              })
              .join('')}
          </div>
        </div>`
      )
      .join('')}

    <!-- Raw INI Preview & Direct Edit -->
    <details class="panel">
      <summary class="panel-title" style="cursor:pointer;margin-bottom:0">
        <span>📄 Raw ${escapeHtml(item.file)} Editor &amp; Custom Key Adder</span>
      </summary>
      <div style="margin-top:10px;display:flex;flex-direction:column;gap:10px">
        <div class="inline-flex" style="flex-wrap:wrap">
          ${cfgDef.format === 'ini' ? `<input type="text" id="cfg-add-sec" placeholder="Section (e.g. Video, Options)" value="${escapeHtml(cfgDef.groups[0]?.section || 'Options')}" style="width:180px" />` : ''}
          <input type="text" id="cfg-add-key" placeholder="Key name" style="width:180px" />
          <input type="text" id="cfg-add-val" placeholder="Value" style="width:160px" />
          <button class="btn btn-sm btn-accent" id="btn-cfg-add-kv">Add / Set Key</button>
        </div>
        <textarea id="cfg-raw-textarea" class="mono-input" rows="14" style="width:100%;font-size:12px;line-height:1.45">${escapeHtml(item.content)}</textarea>
        <div>
          <button class="btn btn-sm btn-accent" id="btn-cfg-apply-raw">Apply Raw Text Changes</button>
        </div>
      </div>
    </details>
  `;

  // Wire events
  container.querySelectorAll('[data-cfg-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.activeConfigId = btn.dataset.cfgTab;
      renderGameConfigView(container, ctx);
    });
  });

  container.querySelectorAll('[data-cfg-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = parseConfigDoc(cfgDef, item.content);
      applyDisplayMode(cfgDef, next, btn.dataset.cfgMode);
      commitDoc(next, `Display mode set to ${btn.dataset.cfgMode}`);
    });
  });

  container.querySelectorAll('[data-res-w]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = parseInt(btn.dataset.resW, 10);
      const h = parseInt(btn.dataset.resH, 10);
      const next = parseConfigDoc(cfgDef, item.content);
      applyResolution(cfgDef, next, w, h);
      commitDoc(next, `Resolution set to ${w}×${h}`);
    });
  });

  container.querySelector('#btn-cfg-set-res')?.addEventListener('click', () => {
    const w = parseInt(container.querySelector('#cfg-res-w').value, 10);
    const h = parseInt(container.querySelector('#cfg-res-h').value, 10);
    if (Number.isNaN(w) || Number.isNaN(h)) return;
    const next = parseConfigDoc(cfgDef, item.content);
    applyResolution(cfgDef, next, w, h);
    commitDoc(next, `Resolution set to ${w}×${h}`);
  });

  container.querySelector('#btn-cfg-my-screen')?.addEventListener('click', () => {
    const w = window.screen.width || 1920;
    const h = window.screen.height || 1080;
    const next = parseConfigDoc(cfgDef, item.content);
    applyResolution(cfgDef, next, w, h);
    commitDoc(next, `Resolution matched to your screen (${w}×${h})`);
  });

  container.querySelector('#btn-cfg-modern-fix')?.addEventListener('click', () => {
    const next = parseConfigDoc(cfgDef, item.content);
    const msg = applyModernRecommendedFix(cfgDef, next);
    commitDoc(next, msg);
  });

  container.querySelectorAll('[data-cfg-bool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = parseConfigDoc(cfgDef, item.content);
      writeCfgValue(cfgDef, next, btn.dataset.cfgSec, btn.dataset.cfgBool, btn.dataset.cfgNext);
      commitDoc(next);
    });
  });

  container.querySelectorAll('[data-cfg-key]').forEach((el) => {
    el.addEventListener('change', (e) => {
      const next = parseConfigDoc(cfgDef, item.content);
      writeCfgValue(cfgDef, next, el.dataset.cfgSec, el.dataset.cfgKey, e.target.value.trim());
      commitDoc(next);
    });
  });

  container.querySelector('#btn-cfg-add-kv')?.addEventListener('click', () => {
    const sec = container.querySelector('#cfg-add-sec')?.value.trim() || '';
    const k = container.querySelector('#cfg-add-key')?.value.trim();
    const v = container.querySelector('#cfg-add-val')?.value.trim() ?? '';
    if (!k) return;
    const next = parseConfigDoc(cfgDef, item.content);
    writeCfgValue(cfgDef, next, sec, k, v);
    commitDoc(next, `Set ${sec ? `[${sec}] ` : ''}${k}=${v}`);
  });

  container.querySelector('#btn-cfg-apply-raw')?.addEventListener('click', () => {
    const rawText = container.querySelector('#cfg-raw-textarea').value;
    item.content = rawText;
    store.items[cfgDef.id] = item;
    ctx.toast(`Updated ${item.file} from raw editor`);
    renderGameConfigView(container, ctx);
  });

  container.querySelector('#btn-cfg-reset-tpl')?.addEventListener('click', () => {
    item.content = cfgDef.template;
    store.items[cfgDef.id] = item;
    ctx.toast(`Reset ${item.file} to default template`);
    renderGameConfigView(container, ctx);
  });

  container.querySelector('#btn-cfg-download')?.addEventListener('click', () => {
    downloadText(item.file, item.content);
    ctx.toast(`Downloaded ${item.file}`);
  });

  container.querySelector('#btn-cfg-reload')?.addEventListener('click', () => {
    const dir = container.querySelector('#cfg-target-dir').value.trim();
    store.customDir = dir;
    ctx.loadGameConfigs(gameId, dir);
  });

  container.querySelector('#btn-cfg-save-mod')?.addEventListener('click', () => {
    ctx.saveGameConfig(gameId, cfgDef.id, item.content, 'mod', '');
  });

  container.querySelector('#btn-cfg-apply-game')?.addEventListener('click', () => {
    const dir = container.querySelector('#cfg-target-dir').value.trim();
    store.customDir = dir;
    ctx.saveGameConfig(gameId, cfgDef.id, item.content, 'game', dir);
  });

  container.querySelector('#btn-cfg-restore-bak')?.addEventListener('click', () => {
    const dir = container.querySelector('#cfg-target-dir').value.trim();
    ctx.restoreGameConfigBackup(gameId, cfgDef.id, dir);
  });
}
