import { parseBool } from '../iniEngine.js';
import {
  EXPLOSION_TYPES,
  INF_DEATH_TYPES,
  getFriendlyName,
} from '../ra1Catalog.js';
import { EXPLOSION_PRESETS } from '../gameProfiles.js';
import { indexMergedSections, formatVerses, parseVerses } from '../ra1Logic.js';

function animImgHtml(ctx, animCode, cls = 'explosion-thumb') {
  if (!ctx.mixReady || !animCode) return '';
  const url = `/api/games/${encodeURIComponent(ctx.profile.id)}/anim/${encodeURIComponent(animCode)}.png`;
  return `<img class="${cls}" src="${url}" alt="${escapeHtml(animCode)}" loading="lazy" onerror="this.style.display='none'" />`;
}

function getAvailableAnimations(mergedView) {
  const sec = mergedView.getSection('Animations');
  if (!sec) return [];
  const out = [];
  for (const entry of sec.entries.values()) {
    const v = (entry.value || '').trim();
    if (v) out.push(v);
  }
  return Array.from(new Set(out)).sort();
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function heatBg(mult) {
  if (mult <= 0.05) return 'rgba(239, 68, 68, 0.28)';
  if (mult <= 0.35) return 'rgba(249, 115, 22, 0.24)';
  if (mult <= 0.7) return 'rgba(245, 158, 11, 0.22)';
  if (mult <= 1.0) return 'rgba(34, 197, 94, 0.22)';
  return 'rgba(6, 182, 212, 0.3)';
}

export function renderWeaponsView(container, ctx) {
  const ui = ctx.uiState.weapons;
  const profile = ctx.profile;
  const { weapons, projectiles, warheads } = indexMergedSections(ctx.mergedView, profile);

  const search = (ui.search || '').trim().toLowerCase();
  const filtered = weapons
    .filter((w) => {
      if (!search) return true;
      const hay = `${w.code} ${w.docComment} ${w.stats?.warheadName || ''} ${w.usedBy.join(' ')}`.toLowerCase();
      return hay.includes(search);
    })
    .sort((a, b) => {
      if (ui.sort === 'dps') return Math.abs(b.stats?.rawDps || 0) - Math.abs(a.stats?.rawDps || 0);
      if (ui.sort === 'dmg') return Math.abs(b.stats?.damage || 0) - Math.abs(a.stats?.damage || 0);
      if (ui.sort === 'range') return (b.stats?.range || 0) - (a.stats?.range || 0);
      return a.code.localeCompare(b.code);
    });

  if (!ui.selected || !weapons.some((w) => w.code === ui.selected)) {
    ui.selected = filtered[0]?.code || weapons[0]?.code || null;
  }

  const sel = weapons.find((w) => w.code === ui.selected) || null;
  const projNames = projectiles.map((p) => p.code).sort();
  const whNames = warheads.map((w) => w.code).sort();
  const armors = profile.armorTypes;
  const expPresets = EXPLOSION_PRESETS[profile.id] || EXPLOSION_PRESETS[profile.engine] || [];
  const animListOptions = profile.engine !== 'ra1' ? getAvailableAnimations(ctx.mergedView) : [];
  const selWhName = sel?.stats?.warheadName || '';
  const selWhVal = selWhName
    ? ctx.mergedView.getValue(selWhName, profile.engine === 'ra1' ? 'Explosion' : 'AnimList') ?? (profile.engine === 'ra1' ? '0' : '')
    : '';
  const selWhAnims = profile.engine === 'ra1'
    ? (selWhVal && selWhVal !== '0' ? [selWhVal] : [])
    : selWhVal.split(',').map((s) => s.trim()).filter(Boolean);

  container.innerHTML = `
    <div class="split-view">
      <section class="list-pane">
        <div class="list-filters">
          <input type="text" id="wpn-search" placeholder="Search ${weapons.length} weapons, warheads, units..." value="${escapeHtml(ui.search)}" />
          <div class="filter-row">
            <select id="wpn-sort" style="flex:1">
              <option value="name" ${ui.sort === 'name' ? 'selected' : ''}>Sort: Name</option>
              <option value="dps" ${ui.sort === 'dps' ? 'selected' : ''}>Sort: Highest DPS</option>
              <option value="dmg" ${ui.sort === 'dmg' ? 'selected' : ''}>Sort: Highest Damage</option>
              <option value="range" ${ui.sort === 'range' ? 'selected' : ''}>Sort: Longest Range</option>
            </select>
          </div>
        </div>
        <div class="object-list">
          ${filtered
            .map((w) => {
              const st = w.stats;
              return `
                <div class="object-row ${w.code === ui.selected ? 'selected' : ''}" data-wpn-code="${escapeHtml(w.code)}">
                  <div class="object-row-main">
                    <div class="object-row-title">${escapeHtml(w.code)}</div>
                    <div class="object-row-sub">
                      <span>${escapeHtml(st.warheadName || '—')}</span>
                      <span>Rng ${st.range}</span>
                      ${st.aa ? '<span class="tag tag-allies">AA</span>' : ''}
                    </div>
                  </div>
                  <div class="object-row-right">
                    <div style="color:#f87171;font-weight:700">${st.rawDps} DPS</div>
                    <div style="color:var(--text-muted);font-size:10.5px">Dmg ${st.damage}${st.burst > 1 ? `×${st.burst}` : ''}</div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>

      <section class="detail-pane" id="wpn-detail">
        ${
          sel
            ? `
            <div class="panel">
              <div class="view-header" style="margin-bottom:10px">
                <div>
                  <h2>${escapeHtml(sel.code)}</h2>
                  <p class="view-subtitle">${escapeHtml(sel.docComment || `${profile.name} weapon definition`)}</p>
                </div>
                <div class="inline-flex">
                  <button class="btn btn-sm" id="btn-wpn-double-dmg">×2 Damage</button>
                  <button class="btn btn-sm" id="btn-wpn-fast-rof">Fast ROF (50%)</button>
                  <button class="btn btn-sm" id="btn-wpn-revert">Revert</button>
                </div>
              </div>

              <div class="telemetry-grid">
                <div class="stat-box">
                  <div class="stat-label">Raw DPS</div>
                  <div class="stat-value" style="color:#f87171">${sel.stats.rawDps}</div>
                  <div class="stat-sub">${sel.stats.shotsPerSec} volleys/sec</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Volley Damage</div>
                  <div class="stat-value">${sel.stats.damage * sel.stats.burst}</div>
                  <div class="stat-sub">${sel.stats.damage} × ${sel.stats.burst} burst</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Range / Speed</div>
                  <div class="stat-value">${sel.stats.range} cells</div>
                  <div class="stat-sub">Projectile speed ${sel.stats.speed}</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Equipped By</div>
                  <div class="stat-value" style="font-size:12.5px;margin-top:4px">
                    ${
                      sel.usedBy.length
                        ? sel.usedBy
                            .map(
                              (u) =>
                                `<button class="prereq-chip active" style="margin:2px" data-jump-unit="${escapeHtml(u)}" title="${escapeHtml(getFriendlyName(u))}">${escapeHtml(u)}</button>`
                            )
                            .join('')
                        : '<span style="color:var(--text-muted)">Unused / SuperWeapon</span>'
                    }
                  </div>
                </div>
              </div>

              <div class="armor-bars" style="grid-template-columns:repeat(auto-fit,minmax(78px,1fr))">
                ${armors
                  .map(
                    (a) => `
                  <div class="armor-bar-item" style="background:${heatBg(sel.stats.verses[a])}" title="${escapeHtml(profile.armorLabels[a] || a)}">
                    <div class="a-name">${a}</div>
                    <div class="a-val">${sel.stats.dpsByArmor[a]}</div>
                    <div class="a-pct">${Math.round((sel.stats.verses[a] ?? 1) * 100)}%</div>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>

            ${
              selWhName
                ? `
            <div class="panel">
              <div class="panel-title">
                <span>💥 Explosion Image (${escapeHtml(selWhName)} → ${profile.engine === 'ra1' ? 'Explosion' : 'AnimList'})</span>
                <span style="font-size:11px;color:var(--text-muted)">Changes impact explosion visuals for this weapon's warhead</span>
              </div>
              ${
                profile.engine === 'ra1'
                  ? `<div class="explosion-strip">
                      ${expPresets
                        .map(
                          (p) => `
                          <button type="button" class="explosion-card ${String(selWhVal).trim() === p.value ? 'active' : ''}" data-wpn-wh-exp="${escapeHtml(p.value)}" title="${escapeHtml(p.desc)}">
                            ${animImgHtml(ctx, p.preview, 'explosion-thumb')}
                            <div>
                              <div class="explosion-card-title">${escapeHtml(p.value)} — ${escapeHtml(p.label)}</div>
                              <div class="explosion-card-sub">${escapeHtml(p.desc)}</div>
                            </div>
                          </button>`
                        )
                        .join('')}
                    </div>`
                  : `<div style="display:flex;flex-direction:column;gap:8px">
                      <input type="text" id="wpn-wh-animlist" class="mono-input" list="wpn-anim-datalist" value="${escapeHtml(selWhVal)}" placeholder="Comma-separated [Animations] IDs (e.g. NUKEANIM, TWLT070, EXPLOLRG)" />
                      ${
                        animListOptions.length
                          ? `<datalist id="wpn-anim-datalist">${animListOptions.map((a) => `<option value="${escapeHtml(a)}"></option>`).join('')}</datalist>`
                          : ''
                      }
                      ${
                        selWhAnims.length
                          ? `<div class="explosion-preview-row">
                              ${selWhAnims
                                .slice(0, 6)
                                .map((a) => `<span class="explosion-badge">${animImgHtml(ctx, a, 'explosion-thumb-sm')}<span>${escapeHtml(a)}</span></span>`)
                                .join('')}
                            </div>`
                          : ''
                      }
                      <div class="explosion-strip">
                        ${expPresets
                          .map(
                            (p) => `
                            <button type="button" class="explosion-card ${selWhVal.trim().toUpperCase() === p.value.toUpperCase() ? 'active' : ''}" data-wpn-wh-exp="${escapeHtml(p.value)}" title="${escapeHtml(p.desc)}">
                              ${animImgHtml(ctx, p.preview, 'explosion-thumb')}
                              <div>
                                <div class="explosion-card-title">${escapeHtml(p.label)}</div>
                                <div class="explosion-card-sub">${escapeHtml(p.preview)}</div>
                              </div>
                            </button>`
                          )
                          .join('')}
                      </div>
                    </div>`
              }
            </div>`
                : ''
            }

            <div class="panel">
              <div class="panel-title"><span>Weapon Parameters</span></div>
              <div class="field-grid">
                ${Object.entries(profile.weaponKeyMeta)
                  .map(([key, meta]) => {
                    const val = ctx.mergedView.getValue(sel.code, key) ?? '';
                    if (meta.type === 'bool') {
                      const on = parseBool(val, false);
                      return `
                        <div class="field-item">
                          <div class="bool-row">
                            <span class="field-label">${key}</span>
                            <button type="button" class="toggle-btn ${on ? 'on' : 'off'}" data-wpn-bool="${key}" data-val="${on ? 'yes' : 'no'}">
                              ${val ? (on ? 'YES' : 'NO') : 'default'}
                            </button>
                          </div>
                          <div class="field-desc">${escapeHtml(meta.desc)}</div>
                        </div>
                      `;
                    }
                    if (meta.type === 'projectile' || meta.type === 'warhead') {
                      const list = meta.type === 'projectile' ? projNames : whNames;
                      const opts = new Set(list);
                      if (val) opts.add(val);
                      return `
                        <div class="field-item">
                          <span class="field-label">${key}</span>
                          <select data-wpn-key="${key}">
                            ${Array.from(opts)
                              .map(
                                (opt) =>
                                  `<option value="${escapeHtml(opt)}" ${val.toLowerCase() === opt.toLowerCase() ? 'selected' : ''}>${escapeHtml(opt)}</option>`
                              )
                              .join('')}
                          </select>
                          <div class="field-desc">${escapeHtml(meta.desc)}</div>
                        </div>
                      `;
                    }
                    if (meta.type === 'number') {
                      return `
                        <div class="field-item">
                          <span class="field-label">${key}</span>
                          <input type="number" data-wpn-key="${key}" value="${escapeHtml(val)}" step="${meta.step || 1}" ${meta.min !== undefined ? `min="${meta.min}"` : ''} />
                          <div class="field-desc">${escapeHtml(meta.desc)}</div>
                        </div>
                      `;
                    }
                    return `
                      <div class="field-item">
                        <span class="field-label">${key}</span>
                        <input type="text" data-wpn-key="${key}" value="${escapeHtml(val)}" />
                        <div class="field-desc">${escapeHtml(meta.desc)}</div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `
            : '<div class="panel">Select a weapon to inspect.</div>'
        }
      </section>
    </div>
  `;

  container.querySelector('#wpn-search').addEventListener('input', (e) => {
    ui.search = e.target.value;
    const pos = e.target.selectionStart;
    renderWeaponsView(container, ctx);
    const next = container.querySelector('#wpn-search');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  container.querySelector('#wpn-sort').addEventListener('change', (e) => {
    ui.sort = e.target.value;
    renderWeaponsView(container, ctx);
  });

  container.querySelectorAll('[data-wpn-code]').forEach((row) => {
    row.addEventListener('click', () => {
      ui.selected = row.dataset.wpnCode;
      ctx.preserveScroll(() => renderWeaponsView(container, ctx), { resetDetail: true });
    });
  });

  if (sel) {
    container.querySelectorAll('[data-wpn-key]').forEach((el) => {
      el.addEventListener('change', (e) => {
        ctx.setField(sel.code, el.dataset.wpnKey, e.target.value.trim());
      });
    });

    container.querySelectorAll('[data-wpn-bool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.setField(sel.code, btn.dataset.wpnBool, btn.dataset.val === 'yes' ? 'no' : 'yes');
      });
    });

    container.querySelector('#btn-wpn-double-dmg')?.addEventListener('click', () => {
      ctx.setField(sel.code, 'Damage', String(Math.round(sel.stats.damage * 2)));
    });

    container.querySelector('#btn-wpn-fast-rof')?.addEventListener('click', () => {
      ctx.setField(sel.code, 'ROF', String(Math.max(1, Math.round(sel.stats.rof * 0.5))));
    });

    container.querySelector('#btn-wpn-revert')?.addEventListener('click', () => {
      ctx.revertSection(sel.code);
    });

    container.querySelectorAll('[data-jump-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.uiState.units.selected = btn.dataset.jumpUnit;
        ctx.switchTab('units');
      });
    });

    if (selWhName) {
      const expKey = profile.engine === 'ra1' ? 'Explosion' : 'AnimList';
      container.querySelectorAll('[data-wpn-wh-exp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          ctx.setField(selWhName, expKey, btn.dataset.wpnWhExp);
          ctx.toast(`Updated [${selWhName}] ${expKey}`);
        });
      });
      container.querySelector('#wpn-wh-animlist')?.addEventListener('change', (e) => {
        ctx.setField(selWhName, 'AnimList', e.target.value.trim());
        ctx.toast(`Updated [${selWhName}] AnimList`);
      });
    }
  }
}

export function renderWarheadsView(container, ctx) {
  const profile = ctx.profile;
  const ui = ctx.uiState.warheads;
  const { warheads, projectiles } = indexMergedSections(ctx.mergedView, profile);
  const armors = profile.armorTypes;
  const spreadKey = profile.engine === 'ra1' || profile.engine === 'ts' ? 'Spread' : 'CellSpread';

  const search = (ui.search || '').trim().toLowerCase();
  const filteredWh = warheads.filter(
    (wh) => !search || wh.code.toLowerCase().includes(search) || wh.docComment.toLowerCase().includes(search)
  );
  const expPresets = EXPLOSION_PRESETS[profile.id] || EXPLOSION_PRESETS[profile.engine] || [];
  const animListOptions = profile.engine !== 'ra1' ? getAvailableAnimations(ctx.mergedView) : [];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Warheads &amp; Projectiles Matrix (${escapeHtml(profile.shortName)})</h2>
        <p class="view-subtitle">
          Edit armor effectiveness percentages across all ${armors.length} armor classes, splash spread, wall/ore destruction, and projectile flags.
        </p>
      </div>
      <input type="text" id="wh-search" placeholder="Filter ${warheads.length} warheads..." value="${escapeHtml(ui.search)}" style="width:220px" />
    </div>

    <div class="panel">
      <div class="panel-title"><span>Warhead Effectiveness Matrix (${filteredWh.length} warheads × ${armors.length} armor classes)</span></div>
      <div class="table-scroll" style="max-height:46vh">
        <table class="data-table">
          <thead>
            <tr>
              <th>Warhead</th>
              ${armors.map((a) => `<th title="${escapeHtml(profile.armorLabels[a] || a)}">${a}</th>`).join('')}
              <th>${spreadKey}</th>
              <th>Wall</th>
              <th>Wood</th>
              ${profile.engine === 'ra1' ? '<th>Ore</th><th>💥 Explosion Image</th>' : '<th>💥 Explosion (AnimList)</th>'}
              <th>InfDeath</th>
            </tr>
          </thead>
          <tbody>
            ${filteredWh
              .map((wh) => {
                const wall = parseBool(ctx.mergedView.getValue(wh.code, 'Wall'), false);
                const wood = parseBool(ctx.mergedView.getValue(wh.code, 'Wood'), false);
                const ore = parseBool(ctx.mergedView.getValue(wh.code, 'Ore'), false);
                const exp = ctx.mergedView.getValue(wh.code, 'Explosion') ?? '0';
                const animList = ctx.mergedView.getValue(wh.code, 'AnimList') ?? '';
                const firstAnim = animList.split(',').map((s) => s.trim()).filter(Boolean)[0] || '';
                const infD = ctx.mergedView.getValue(wh.code, 'InfDeath') ?? '0';
                return `
                  <tr>
                    <td>
                      <b>${escapeHtml(wh.code)}</b>
                      ${wh.docComment ? `<div style="font-size:10.5px;color:var(--text-muted)">${escapeHtml(wh.docComment)}</div>` : ''}
                    </td>
                    ${armors
                      .map((a) => {
                        const pct = Math.round((wh.verses[a] ?? 1) * 100);
                        return `
                          <td>
                            <div class="heat-cell" style="background:${heatBg(wh.verses[a])}">
                              <input type="number" min="0" max="500" step="5" value="${pct}" style="width:58px" data-wh-verse="${escapeHtml(wh.code)}" data-armor="${a}" />
                            </div>
                          </td>
                        `;
                      })
                      .join('')}
                    <td><input type="number" min="0" max="32" step="${profile.engine === 'ra1' ? 1 : 0.1}" value="${wh.spread}" style="width:60px" data-wh-field="${escapeHtml(wh.code)}" data-key="${spreadKey}" /></td>
                    <td><input type="checkbox" ${wall ? 'checked' : ''} data-wh-bool="${escapeHtml(wh.code)}" data-key="Wall" /></td>
                    <td><input type="checkbox" ${wood ? 'checked' : ''} data-wh-bool="${escapeHtml(wh.code)}" data-key="Wood" /></td>
                    ${
                      profile.engine === 'ra1'
                        ? `<td><input type="checkbox" ${ore ? 'checked' : ''} data-wh-bool="${escapeHtml(wh.code)}" data-key="Ore" /></td>
                           <td>
                             <div class="inline-flex">
                               ${exp !== '0' ? animImgHtml(ctx, exp, 'explosion-thumb-sm') : ''}
                               <select data-wh-field="${escapeHtml(wh.code)}" data-key="Explosion">
                                 ${EXPLOSION_TYPES.map((t) => `<option value="${t.value}" ${exp === t.value ? 'selected' : ''}>${t.label}</option>`).join('')}
                               </select>
                             </div>
                           </td>`
                        : `<td>
                             <div class="inline-flex" style="gap:4px">
                               ${firstAnim ? animImgHtml(ctx, firstAnim, 'explosion-thumb-sm') : ''}
                               <input type="text" class="mono-input" list="wh-anim-datalist" value="${escapeHtml(animList)}" style="width:140px;font-size:11px" placeholder="(none)" data-wh-field="${escapeHtml(wh.code)}" data-key="AnimList" />
                               <select style="width:24px;padding:4px 2px" title="Quick explosion preset" data-wh-exp-preset="${escapeHtml(wh.code)}">
                                 <option value="">⚡</option>
                                 ${expPresets.map((p) => `<option value="${escapeHtml(p.value)}">${escapeHtml(p.label)}</option>`).join('')}
                               </select>
                             </div>
                           </td>`
                    }
                    <td>
                      <select data-wh-field="${escapeHtml(wh.code)}" data-key="InfDeath">
                        ${INF_DEATH_TYPES.map((t) => `<option value="${t.value}" ${infD === t.value ? 'selected' : ''}>${t.label}</option>`).join('')}
                      </select>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
      ${
        animListOptions.length
          ? `<datalist id="wh-anim-datalist">${animListOptions.map((a) => `<option value="${escapeHtml(a)}"></option>`).join('')}</datalist>`
          : ''
      }
    </div>

    <div class="panel">
      <div class="panel-title"><span>Projectiles (${projectiles.length})</span></div>
      <div class="table-scroll" style="max-height:36vh">
        <table class="data-table">
          <thead>
            <tr>
              <th>Projectile</th>
              <th>Image</th>
              <th>AA</th>
              <th>AG</th>
              <th>ASW</th>
              <th>High</th>
              <th>Arcing</th>
              <th>Inaccurate</th>
              <th>Inviso</th>
              <th>ROT</th>
            </tr>
          </thead>
          <tbody>
            ${projectiles
              .map((p) => {
                const img = ctx.mergedView.getValue(p.code, 'Image') || '';
                const aa = parseBool(ctx.mergedView.getValue(p.code, 'AA'), false);
                const ag = parseBool(ctx.mergedView.getValue(p.code, 'AG'), true);
                const asw = parseBool(ctx.mergedView.getValue(p.code, 'ASW'), false);
                const high = parseBool(ctx.mergedView.getValue(p.code, 'High'), false);
                const arcing = parseBool(ctx.mergedView.getValue(p.code, 'Arcing'), false);
                const inacc = parseBool(ctx.mergedView.getValue(p.code, 'Inaccurate'), false);
                const inviso = parseBool(ctx.mergedView.getValue(p.code, 'Inviso'), false);
                const rot = ctx.mergedView.getValue(p.code, 'ROT') || '0';
                return `
                  <tr>
                    <td><b>${escapeHtml(p.code)}</b></td>
                    <td><input type="text" value="${escapeHtml(img)}" style="width:105px" data-proj-field="${escapeHtml(p.code)}" data-key="Image" /></td>
                    <td><input type="checkbox" ${aa ? 'checked' : ''} data-proj-bool="${escapeHtml(p.code)}" data-key="AA" /></td>
                    <td><input type="checkbox" ${ag ? 'checked' : ''} data-proj-bool="${escapeHtml(p.code)}" data-key="AG" /></td>
                    <td><input type="checkbox" ${asw ? 'checked' : ''} data-proj-bool="${escapeHtml(p.code)}" data-key="ASW" /></td>
                    <td><input type="checkbox" ${high ? 'checked' : ''} data-proj-bool="${escapeHtml(p.code)}" data-key="High" /></td>
                    <td><input type="checkbox" ${arcing ? 'checked' : ''} data-proj-bool="${escapeHtml(p.code)}" data-key="Arcing" /></td>
                    <td><input type="checkbox" ${inacc ? 'checked' : ''} data-proj-bool="${escapeHtml(p.code)}" data-key="Inaccurate" /></td>
                    <td><input type="checkbox" ${inviso ? 'checked' : ''} data-proj-bool="${escapeHtml(p.code)}" data-key="Inviso" /></td>
                    <td><input type="number" min="0" max="40" value="${escapeHtml(rot)}" style="width:65px" data-proj-field="${escapeHtml(p.code)}" data-key="ROT" /></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const whSearch = container.querySelector('#wh-search');
  whSearch.addEventListener('input', (e) => {
    ui.search = e.target.value;
    const pos = e.target.selectionStart;
    renderWarheadsView(container, ctx);
    const next = container.querySelector('#wh-search');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  container.querySelectorAll('[data-wh-verse]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const whCode = inp.dataset.whVerse;
      const armor = inp.dataset.armor;
      const currentMap = parseVerses(ctx.mergedView.getValue(whCode, 'Verses'), profile);
      currentMap[armor] = Math.max(0, Number(e.target.value) || 0) / 100;
      ctx.setField(whCode, 'Verses', formatVerses(currentMap, profile));
    });
  });

  container.querySelectorAll('[data-wh-field]').forEach((el) => {
    el.addEventListener('change', (e) => {
      ctx.setField(el.dataset.whField, el.dataset.key, e.target.value.trim());
    });
  });

  container.querySelectorAll('[data-wh-exp-preset]').forEach((selEl) => {
    selEl.addEventListener('change', (e) => {
      if (!e.target.value) return;
      ctx.setField(selEl.dataset.whExpPreset, 'AnimList', e.target.value);
      ctx.toast(`Updated [${selEl.dataset.whExpPreset}] AnimList`);
    });
  });

  container.querySelectorAll('[data-wh-bool]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      ctx.setField(chk.dataset.whBool, chk.dataset.key, e.target.checked ? 'yes' : 'no');
    });
  });

  container.querySelectorAll('[data-proj-field]').forEach((el) => {
    el.addEventListener('change', (e) => {
      ctx.setField(el.dataset.projField, el.dataset.key, e.target.value.trim());
    });
  });

  container.querySelectorAll('[data-proj-bool]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      ctx.setField(chk.dataset.projBool, chk.dataset.key, e.target.checked ? 'yes' : 'no');
    });
  });
}
