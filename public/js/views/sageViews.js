import {
  indexSageWorkspace,
  previewSageBulkChanges,
  computeSageWeaponDps,
  SAGE_MOD_PRESETS,
  SAGE_SIDE_INFO,
  serializeSageIni,
  parseSageIni,
} from '../sageEngine.js';
import { CATEGORIES } from '../ra1Catalog.js';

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

function sageFactionBadge(faction, label) {
  const cls =
    faction === 'usa'
      ? 'tag-allies'
      : faction === 'china'
        ? 'tag-soviet'
        : faction === 'gla'
          ? 'tag-gla'
          : 'tag-none';
  return `<span class="tag ${cls}">${escapeHtml(label || faction)}</span>`;
}

function sageCameoHtml(ctx, portrait, cls = 'cameo-thumb') {
  if (!ctx.mixReady || !portrait) return '';
  const url = `/api/games/${encodeURIComponent(ctx.profile.id)}/cameo/${encodeURIComponent(portrait)}.png`;
  return `<img class="${cls}" src="${url}" alt="${escapeHtml(portrait)}" loading="lazy" onerror="this.style.display='none'" />`;
}

export function renderSageUnitsView(container, ctx) {
  const ui = ctx.uiState.units;
  const idx = ctx.sageIndex;
  const modifiedNames = new Set(ctx.allDiffs.map((d) => d.section.toLowerCase()));
  const search = (ui.search || '').trim().toLowerCase();

  // Gather unique sub-generals present
  const subSides = Array.from(new Set(idx.objects.map((o) => o.sideRaw).filter(Boolean))).sort();

  const filtered = idx.objects
    .filter((o) => {
      if (ui.category !== 'all' && o.category !== ui.category) return false;
      if (ui.side === 'usa' && o.faction !== 'usa') return false;
      if (ui.side === 'china' && o.faction !== 'china') return false;
      if (ui.side === 'gla' && o.faction !== 'gla') return false;
      if (ui.side && !['all', 'usa', 'china', 'gla'].includes(ui.side)) {
        if (o.sideRaw.toLowerCase() !== ui.side.toLowerCase()) return false;
      }
      if (ui.buildableOnly && !o.buildable) return false;
      if (ui.modifiedOnly && !modifiedNames.has(o.code.toLowerCase())) return false;
      if (search) {
        const hay = `${o.code} ${o.name} ${o.sideLabel} ${o.primary} ${o.secondary} ${o.filename}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (ui.sort === 'cost') return b.cost - a.cost;
      if (ui.sort === 'hp') return b.maxHealth - a.maxHealth;
      return a.name.localeCompare(b.name);
    });

  if (!ui.selected || !idx.objects.some((o) => o.code === ui.selected)) {
    ui.selected = filtered[0]?.code || idx.objects[0]?.code || null;
  }
  const sel = idx.objects.find((o) => o.code === ui.selected) || null;
  const weaponNames = idx.weapons.map((w) => w.name).sort();
  const armorNames = idx.armors.map((a) => a.name).sort();

  container.innerHTML = `
    <div class="split-view">
      <section class="list-pane">
        <div class="list-filters">
          <input type="text" id="unit-search" placeholder="Search USA, China, GLA unit or building..." value="${escapeHtml(ui.search)}" />
          <div class="filter-row">
            <button class="chip ${ui.side === 'all' ? 'active' : ''}" data-side="all">All</button>
            <button class="chip ${ui.side === 'usa' ? 'active' : ''}" data-side="usa">USA</button>
            <button class="chip chip-soviet ${ui.side === 'china' ? 'active' : ''}" data-side="china">China</button>
            <button class="chip chip-gla ${ui.side === 'gla' ? 'active' : ''}" data-side="gla">GLA</button>
          </div>
          ${
            subSides.length > 4
              ? `<select id="sage-subgen-select">
                  <option value="all" ${ui.side === 'all' ? 'selected' : ''}>Filter by Specific General...</option>
                  ${subSides
                    .map(
                      (s) =>
                        `<option value="${escapeHtml(s)}" ${ui.side === s ? 'selected' : ''}>${escapeHtml(SAGE_SIDE_INFO[s.toLowerCase()]?.label || s)}</option>`
                    )
                    .join('')}
                </select>`
              : ''
          }
          <div class="filter-row">
            <select id="unit-cat-select" style="flex:1">
              <option value="all" ${ui.category === 'all' ? 'selected' : ''}>All Categories (${idx.objects.length})</option>
              ${['vehicles', 'infantry', 'aircraft', 'buildings', 'defenses', 'special']
                .map((cid) => `<option value="${cid}" ${ui.category === cid ? 'selected' : ''}>${CATEGORIES[cid].icon} ${CATEGORIES[cid].label}</option>`)
                .join('')}
            </select>
            <select id="unit-sort-select" style="width:108px">
              <option value="name" ${ui.sort === 'name' ? 'selected' : ''}>Sort: Name</option>
              <option value="cost" ${ui.sort === 'cost' ? 'selected' : ''}>Sort: Cost</option>
              <option value="hp" ${ui.sort === 'hp' ? 'selected' : ''}>Sort: HP</option>
            </select>
          </div>
          <div class="filter-row" style="justify-content:space-between;align-items:center;font-size:11.5px;color:var(--text-dim)">
            <label class="inline-flex"><input type="checkbox" id="unit-buildable-chk" ${ui.buildableOnly ? 'checked' : ''} /> Buildable only</label>
            <label class="inline-flex"><input type="checkbox" id="unit-modified-chk" ${ui.modifiedOnly ? 'checked' : ''} /> Modified</label>
            <span>${filtered.length} shown</span>
          </div>
        </div>
        <div class="object-list" id="unit-list">
          ${
            filtered.length === 0
              ? '<div style="padding:20px;text-align:center;color:var(--text-muted)">No matching objects.</div>'
              : filtered
                  .slice(0, 400)
                  .map((o) => {
                    const isMod = modifiedNames.has(o.code.toLowerCase());
                    return `
                      <div class="object-row ${o.code === ui.selected ? 'selected' : ''}" data-code="${escapeHtml(o.code)}">
                        ${sageCameoHtml(ctx, o.portrait, 'cameo-thumb')}
                        <div class="object-row-main" style="flex:1">
                          <div class="object-row-title">${escapeHtml(o.name)}</div>
                          <div class="object-row-sub">
                            <span>${escapeHtml(o.code)}</span>
                            ${sageFactionBadge(o.faction, o.sideLabel)}
                            ${isMod ? '<span class="tag tag-modified">MOD</span>' : ''}
                          </div>
                        </div>
                        <div class="object-row-right">
                          <div class="cost-text">${o.cost > 0 ? `$${o.cost}` : '—'}</div>
                          <div style="color:var(--text-muted);font-size:10.5px">HP ${Math.round(o.maxHealth)} · ${o.buildTime}s</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </section>

      <section class="detail-pane" id="unit-detail">
        ${sel ? renderSageObjectDetail(sel, ctx, weaponNames, armorNames) : '<div class="panel">Select a unit or building.</div>'}
      </section>
    </div>
  `;

  const searchInput = container.querySelector('#unit-search');
  searchInput.addEventListener('input', (e) => {
    ui.search = e.target.value;
    const pos = e.target.selectionStart;
    renderSageUnitsView(container, ctx);
    const next = container.querySelector('#unit-search');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  container.querySelectorAll('[data-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.side = btn.dataset.side;
      renderSageUnitsView(container, ctx);
    });
  });

  container.querySelector('#sage-subgen-select')?.addEventListener('change', (e) => {
    ui.side = e.target.value;
    renderSageUnitsView(container, ctx);
  });

  container.querySelector('#unit-cat-select').addEventListener('change', (e) => {
    ui.category = e.target.value;
    renderSageUnitsView(container, ctx);
  });

  container.querySelector('#unit-sort-select').addEventListener('change', (e) => {
    ui.sort = e.target.value;
    renderSageUnitsView(container, ctx);
  });

  container.querySelector('#unit-buildable-chk').addEventListener('change', (e) => {
    ui.buildableOnly = e.target.checked;
    renderSageUnitsView(container, ctx);
  });

  container.querySelector('#unit-modified-chk').addEventListener('change', (e) => {
    ui.modifiedOnly = e.target.checked;
    renderSageUnitsView(container, ctx);
  });

  container.querySelectorAll('.object-row').forEach((row) => {
    row.addEventListener('click', () => {
      ui.selected = row.dataset.code;
      ctx.preserveScroll(() => renderSageUnitsView(container, ctx), { resetDetail: true });
    });
  });

  if (sel) wireSageDetailEvents(container, sel, ctx);
}

function renderSageObjectDetail(obj, ctx, weaponNames, armorNames) {
  const idx = ctx.sageIndex;
  const f = obj.block.fields;
  const priWpn = obj.primary ? idx.weaponMap.get(obj.primary.toLowerCase())?.stats : null;
  const secWpn = obj.secondary ? idx.weaponMap.get(obj.secondary.toLowerCase())?.stats : null;
  const maxDps = Math.max(priWpn?.dps || 0, secWpn?.dps || 0);
  const hpPer100 = obj.cost > 0 ? +((obj.maxHealth / obj.cost) * 100).toFixed(1) : 0;
  const detailTab = ['quick', 'visuals', 'extra'].includes(ctx.uiState.units.detailTab)
    ? ctx.uiState.units.detailTab
    : 'quick';
  const isPowerObj = obj.energy !== 0 || obj.category === 'buildings';

  return `
    <div class="panel" style="padding:12px 14px">
      <div class="view-header" style="margin-bottom:10px">
        <div class="inline-flex" style="gap:12px;align-items:center">
          ${sageCameoHtml(ctx, obj.portrait, 'cameo-hero')}
          <div>
            <div class="inline-flex" style="gap:8px;flex-wrap:wrap">
              <h2>${escapeHtml(obj.name)}</h2>
              <code>${escapeHtml(obj.code)}</code>
              ${sageFactionBadge(obj.faction, obj.sideLabel)}
              <span class="tag tag-none">${escapeHtml(CATEGORIES[obj.category]?.label || obj.category)}</span>
            </div>
            <p class="view-subtitle">File: <code>${escapeHtml(obj.filename)}</code>${obj.prereqs.length ? ` · Prereqs: ${obj.prereqs.map((p) => `<code>${escapeHtml(p)}</code>`).join(' ')}` : ''}</p>
          </div>
        </div>
        <div class="btn-group">
          <button class="btn btn-sm" id="btn-sage-half-cost">-50% Cost</button>
          <button class="btn btn-sm" id="btn-sage-fast-build">-50% Build Time</button>
          <button class="btn btn-sm" id="btn-sage-revert">Revert</button>
        </div>
      </div>

      <!-- Directly Editable Hero Quick-Mod Strip -->
      <div class="telemetry-grid" style="margin-bottom:${priWpn || secWpn ? '8px' : '0'}">
        <div class="stat-box editable-stat">
          <div class="stat-label">Cost ($) &amp; Build Time</div>
          <div class="stat-dual-row">
            <div class="stat-inline-row">
              <span class="stat-inline-prefix">$</span>
              <input type="number" class="stat-inline-input amber" data-sage-field="BuildCost" value="${escapeHtml(f.get('buildcost')?.value ?? '')}" min="0" step="50" placeholder="0" />
            </div>
            <div class="stat-inline-row" title="Build time in seconds">
              <input type="number" class="stat-inline-input" data-sage-field="BuildTime" value="${escapeHtml(f.get('buildtime')?.value ?? '')}" min="0" step="0.5" placeholder="0" />
              <span class="stat-inline-prefix" style="font-size:11px">s</span>
            </div>
          </div>
          <div class="stat-sub">BuildCost · BuildTime</div>
        </div>

        <div class="stat-box editable-stat">
          <div class="stat-label">Health (HP) &amp; Armor</div>
          <div class="stat-inline-row">
            <input type="number" class="stat-inline-input" data-sage-field="MaxHealth" value="${escapeHtml(obj.block.bodyHealth.maxHealth?.value ?? '')}" min="1" step="25" placeholder="HP" />
            <span class="stat-inline-prefix" style="font-size:11px">HP</span>
          </div>
          <div class="stat-inline-row" style="justify-content:space-between">
            <select class="stat-inline-select" data-sage-field="ArmorName" ${!obj.block.armorSet ? 'disabled' : ''} style="max-width:125px">
              <option value="">(default)</option>
              ${armorNames.map((a) => `<option value="${escapeHtml(a)}" ${obj.armorName.toLowerCase() === a.toLowerCase() ? 'selected' : ''}>${escapeHtml(a)}</option>`).join('')}
            </select>
            <span class="stat-sub">${hpPer100}/100cr</span>
          </div>
        </div>

        <div class="stat-box editable-stat">
          <div class="stat-label">${isPowerObj ? 'Power Grid & Vision' : 'Vision & Shroud'}</div>
          <div class="stat-dual-row">
            <div class="stat-inline-row">
              <span class="stat-inline-prefix" style="font-size:11px">${isPowerObj ? '⚡' : 'Vis'}</span>
              <input type="number" class="stat-inline-input ${isPowerObj ? (obj.energy >= 0 ? 'green' : 'red') : 'blue'}" data-sage-field="${isPowerObj ? 'EnergyProduction' : 'VisionRange'}" value="${escapeHtml(isPowerObj ? (f.get('energyproduction')?.value ?? '') : (f.get('visionrange')?.value ?? ''))}" step="${isPowerObj ? 1 : 10}" placeholder="0" />
            </div>
            <div class="stat-inline-row" title="${isPowerObj ? 'VisionRange' : 'ShroudClearingRange'}">
              <input type="number" class="stat-inline-input" data-sage-field="${isPowerObj ? 'VisionRange' : 'ShroudClearingRange'}" value="${escapeHtml(isPowerObj ? (f.get('visionrange')?.value ?? '') : (f.get('shroudclearingrange')?.value ?? ''))}" min="0" step="10" placeholder="0" />
            </div>
          </div>
          <div class="stat-sub">${isPowerObj ? 'Energy · Vision' : 'Vision · Shroud range'}</div>
        </div>

        <div class="stat-box editable-stat">
          <div class="stat-label">Firepower · Primary</div>
          <div class="stat-inline-row" style="justify-content:space-between;gap:6px">
            <span class="stat-value" style="font-size:15px;margin:0;color:#f87171;white-space:nowrap">${maxDps > 0 ? `${maxDps} DPS` : 'None'}</span>
            <span class="stat-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escapeHtml(priWpn?.damageType || 'Support')}">${escapeHtml(priWpn?.damageType || 'Support')}</span>
          </div>
          <select class="stat-inline-select" data-sage-field="PrimaryWeapon" ${!obj.block.weapons.PRIMARY ? 'disabled' : ''}>
            <option value="">(no weapon)</option>
            ${weaponNames.map((w) => `<option value="${escapeHtml(w)}" ${obj.primary.toLowerCase() === w.toLowerCase() ? 'selected' : ''}>${escapeHtml(w)}</option>`).join('')}
          </select>
        </div>
      </div>

      ${
        priWpn || secWpn
          ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;margin-top:6px">
              ${priWpn ? renderSageWeaponMini('Primary Weapon', priWpn, 'PrimaryWeapon', weaponNames, !obj.block.weapons.PRIMARY) : ''}
              ${secWpn ? renderSageWeaponMini('Secondary Weapon', secWpn, 'SecondaryWeapon', weaponNames, !obj.block.weapons.SECONDARY) : ''}
            </div>`
          : ''
      }
    </div>

    <div class="detail-subtabs">
      <button type="button" class="detail-subtab ${detailTab === 'quick' ? 'active' : ''}" data-sage-detail-tab="quick">
        ⚡ Core &amp; Equipment
      </button>
      <button type="button" class="detail-subtab ${detailTab === 'visuals' ? 'active' : ''}" data-sage-detail-tab="visuals">
        💥 Death Explosion FX
      </button>
      <button type="button" class="detail-subtab ${detailTab === 'extra' ? 'active' : ''}" data-sage-detail-tab="extra">
        ⚙️ Veterancy &amp; Limits
      </button>
    </div>

    ${
      detailTab === 'quick'
        ? `<div class="panel">
            <div class="panel-title"><span>Core Attributes &amp; Weapons</span></div>
            <div class="field-grid">
              <div class="field-item">
                <span class="field-label">PrimaryWeapon</span>
                <select data-sage-field="PrimaryWeapon" ${!obj.block.weapons.PRIMARY ? 'disabled' : ''}>
                  <option value="">(none)</option>
                  ${weaponNames.map((w) => `<option value="${escapeHtml(w)}" ${obj.primary.toLowerCase() === w.toLowerCase() ? 'selected' : ''}>${escapeHtml(w)}</option>`).join('')}
                </select>
                <div class="field-desc">Primary weapon in default WeaponSet.</div>
              </div>
              <div class="field-item">
                <span class="field-label">SecondaryWeapon</span>
                <select data-sage-field="SecondaryWeapon" ${!obj.block.weapons.SECONDARY ? 'disabled' : ''}>
                  <option value="">(none)</option>
                  ${weaponNames.map((w) => `<option value="${escapeHtml(w)}" ${obj.secondary.toLowerCase() === w.toLowerCase() ? 'selected' : ''}>${escapeHtml(w)}</option>`).join('')}
                </select>
                <div class="field-desc">Secondary weapon in default WeaponSet.</div>
              </div>
              ${sageInputField('Side', f.get('side')?.value ?? '', 'text', 'Owner faction / sub-general.')}
              ${sageInputField('EnergyProduction', f.get('energyproduction')?.value ?? '', 'number', 'Power output (positive generates, negative consumes).', 'step="1"')}
              ${sageInputField('VisionRange', f.get('visionrange')?.value ?? '', 'number', 'Attack & targeting scan radius.', 'min="0" step="10"')}
              ${sageInputField('ShroudClearingRange', f.get('shroudclearingrange')?.value ?? '', 'number', 'Fog-of-war clearing radius.', 'min="0" step="10"')}
              ${sageInputField('MaxSimultaneousOfType', f.get('maxsimultaneousoftype')?.value ?? '', 'number', 'Build limit per player (clear to remove limit).', 'min="0" step="1"')}
            </div>
          </div>`
        : ''
    }

    ${
      detailTab === 'visuals'
        ? `<div class="panel">
            <div class="panel-title"><span>💥 Death Explosion FX (FXListDie)</span></div>
            <div class="field-grid">
              <div class="field-item" style="grid-column:1 / -1">
                <span class="field-label">DeathFX</span>
                <input type="text" class="mono-input" list="sage-fx-datalist" data-sage-field="DeathFX" value="${escapeHtml(obj.deathFx || '')}" placeholder="e.g. FX_TankExplosion, FX_Nuke, FX_StructureMediumExplosion" />
                <datalist id="sage-fx-datalist">
                  ${(idx.fxList || []).map((fx) => `<option value="${escapeHtml(fx)}"></option>`).join('')}
                </datalist>
                <div class="filter-row" style="margin-top:6px">
                  ${[
                    ['Tank Blast', 'WeaponFX_GenericTankShellDetonation'],
                    ['Nuclear Blast', 'FX_Nuke'],
                    ['Fuel-Air / MOAB', 'FX_FuelAirBombDetonation'],
                    ['SCUD Explosion', 'WeaponFX_ScudMissileDetonation'],
                    ['Car Crush', 'FX_CarCrush'],
                  ]
                    .map(
                      ([lbl, val]) =>
                        `<button type="button" class="chip ${(obj.deathFx || '').toLowerCase() === val.toLowerCase() ? 'active' : ''}" data-sage-preset-field="DeathFX" data-sage-preset-val="${val}">💥 ${lbl}</button>`
                    )
                    .join('')}
                </div>
                <div class="field-desc">Visual &amp; audio FXList triggered when this unit or building is destroyed.</div>
              </div>
            </div>
          </div>`
        : ''
    }

    ${
      detailTab === 'extra'
        ? `<div class="panel">
            <div class="panel-title"><span>Veterancy, Transport &amp; Limits</span></div>
            <div class="field-grid">
              ${sageInputField('TransportSlotCount', f.get('transportslotcount')?.value ?? '', 'number', 'Slots occupied inside transports.', 'min="0" step="1"')}
              ${sageInputField('IsTrainable', f.get('istrainable')?.value ?? '', 'text', 'Can gain Veteran/Elite/Heroic ranks (Yes/No).')}
              ${sageInputField('ExperienceValue', f.get('experiencevalue')?.value ?? '', 'text', 'XP granted when destroyed (4 rank levels).')}
              ${sageInputField('ExperienceRequired', f.get('experiencerequired')?.value ?? '', 'text', 'XP needed to level up (4 rank levels).')}
            </div>
          </div>`
        : ''
    }
  `;
}

function renderSageWeaponMini(label, w, slotKey, weaponNames = [], disabled = false) {
  return `
    <div class="weapon-card">
      <div class="weapon-card-header" style="gap:8px">
        <div style="flex:1;min-width:0">
          <span class="stat-label">${label}</span>
          ${
            slotKey
              ? `<select data-sage-field="${escapeHtml(slotKey)}" ${disabled ? 'disabled' : ''} style="width:100%;margin-top:3px;font-family:var(--font-mono);font-weight:700;padding:4px 7px">
                  <option value="">(none)</option>
                  ${weaponNames.map((opt) => `<option value="${escapeHtml(opt)}" ${w.name.toLowerCase() === opt.toLowerCase() ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}
                </select>`
              : `<div style="font-weight:700;font-family:var(--font-mono)">${escapeHtml(w.name)}</div>`
          }
        </div>
        <button class="btn btn-sm" data-jump-sage-wpn="${escapeHtml(w.name)}" style="align-self:flex-end">Edit Weapon →</button>
      </div>
      <div style="font-size:11.5px;color:var(--text-dim);font-family:var(--font-mono)">
        Dmg <b>${w.damage}</b> · DPS <b>${w.dps}</b> · Rng <b>${w.range}</b> · Delay <b>${w.delayMs}ms</b>${w.clipSize > 0 ? ` · Clip ${w.clipSize} (${w.clipReloadMs}ms)` : ''} · <b>${escapeHtml(w.damageType)}</b>
      </div>
    </div>
  `;
}

function sageInputField(key, value, type, desc, extraAttrs = '') {
  return `
    <div class="field-item">
      <span class="field-label">${escapeHtml(key)}</span>
      <input type="${type}" ${extraAttrs} data-sage-field="${escapeHtml(key)}" value="${escapeHtml(value)}" placeholder="(not set)" />
      <div class="field-desc">${escapeHtml(desc)}</div>
    </div>
  `;
}

function wireSageDetailEvents(container, obj, ctx) {
  const detail = container.querySelector('#unit-detail');
  detail.querySelectorAll('[data-sage-detail-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.uiState.units.detailTab = btn.dataset.sageDetailTab;
      ctx.preserveScroll(() => renderSageUnitsView(container, ctx), { resetDetail: true });
    });
  });

  detail.querySelectorAll('[data-sage-field]').forEach((el) => {
    el.addEventListener('change', (e) => {
      ctx.setSageField(obj.filename, obj.code, el.dataset.sageField, e.target.value.trim());
    });
  });

  detail.querySelectorAll('[data-sage-preset-field]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.setSageField(obj.filename, obj.code, btn.dataset.sagePresetField, btn.dataset.sagePresetVal);
      ctx.toast(`Set ${obj.name} ${btn.dataset.sagePresetField} = ${btn.dataset.sagePresetVal}`);
    });
  });

  detail.querySelector('#btn-sage-half-cost')?.addEventListener('click', () => {
    if (obj.cost > 0) {
      const next = Math.max(25, Math.round((obj.cost * 0.5) / 25) * 25);
      ctx.setSageField(obj.filename, obj.code, 'BuildCost', String(next));
      ctx.toast(`${obj.name} cost lowered to $${next}`);
    }
  });

  detail.querySelector('#btn-sage-fast-build')?.addEventListener('click', () => {
    if (obj.buildTime > 0) {
      const next = Math.max(1, +(obj.buildTime * 0.5).toFixed(1));
      ctx.setSageField(obj.filename, obj.code, 'BuildTime', String(next));
      ctx.toast(`${obj.name} build time lowered to ${next}s`);
    }
  });

  detail.querySelector('#btn-sage-revert')?.addEventListener('click', () => {
    ctx.revertSageBlock(obj.filename, obj.code);
  });

  detail.querySelectorAll('[data-jump-sage-wpn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.uiState.weapons.selected = btn.dataset.jumpSageWpn;
      ctx.switchTab('weapons');
    });
  });
}

export function renderSageBulkView(container, ctx) {
  const ui = ctx.uiState.sageBulk;
  const idx = ctx.sageIndex;
  const preview = previewSageBulkChanges(idx, ui);
  const subSides = Array.from(new Set(idx.objects.map((o) => o.sideRaw).filter(Boolean))).sort();

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Faction &amp; General Bulk Editor (${escapeHtml(ctx.profile.name)})</h2>
        <p class="view-subtitle">Batch-scale BuildCost, BuildTime, MaxHealth, Vision, or Energy across USA, China, GLA, or any specific Zero Hour Sub-General.</p>
      </div>
      <div class="btn-group">
        <button class="btn btn-sm" data-sbulk="usa_cheap">USA -20% Cost</button>
        <button class="btn btn-sm" data-sbulk="china_cheap">China -20% Cost</button>
        <button class="btn btn-sm" data-sbulk="gla_cheap">GLA -20% Cost</button>
        <button class="btn btn-sm" data-sbulk="fast_all">All -50% BuildTime</button>
      </div>
    </div>

    <div class="bulk-grid">
      <div class="panel">
        <div class="panel-title"><span>1. Target Faction / General</span></div>
        <div style="display:flex;flex-direction:column;gap:12px">
          <div>
            <label class="stat-label" style="display:block;margin-bottom:4px">Faction or Sub-General</label>
            <select id="sbulk-side" style="width:100%">
              <option value="all" ${ui.sideFilter === 'all' ? 'selected' : ''}>All Factions &amp; Generals</option>
              <option value="usa" ${ui.sideFilter === 'usa' ? 'selected' : ''}>All USA (Base + USA Generals)</option>
              <option value="china" ${ui.sideFilter === 'china' ? 'selected' : ''}>All China (Base + China Generals)</option>
              <option value="gla" ${ui.sideFilter === 'gla' ? 'selected' : ''}>All GLA (Base + GLA Generals)</option>
              ${subSides
                .map(
                  (s) =>
                    `<option value="${escapeHtml(s)}" ${ui.sideFilter === s ? 'selected' : ''}>Only: ${escapeHtml(SAGE_SIDE_INFO[s.toLowerCase()]?.label || s)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div>
            <label class="stat-label" style="display:block;margin-bottom:5px">Categories</label>
            <div class="filter-row">
              ${['vehicles', 'infantry', 'aircraft', 'buildings', 'defenses']
                .map((cid) => `<button type="button" class="chip ${ui.categories.includes(cid) ? 'active' : ''}" data-sbulk-cat="${cid}">${CATEGORIES[cid].icon} ${CATEGORIES[cid].label}</button>`)
                .join('')}
            </div>
          </div>

          <label class="inline-flex" style="font-size:12px">
            <input type="checkbox" id="sbulk-buildable" ${ui.buildableOnly ? 'checked' : ''} /> Buildable objects only
          </label>

          <hr style="border:none;border-top:1px solid var(--border)" />
          <div>
            <label class="stat-label" style="display:block;margin-bottom:4px">Attribute</label>
            <select id="sbulk-field" style="width:100%">
              <option value="BuildCost" ${ui.field === 'BuildCost' ? 'selected' : ''}>BuildCost (Credits)</option>
              <option value="BuildTime" ${ui.field === 'BuildTime' ? 'selected' : ''}>BuildTime (Seconds)</option>
              <option value="MaxHealth" ${ui.field === 'MaxHealth' ? 'selected' : ''}>MaxHealth (HP)</option>
              <option value="VisionRange" ${ui.field === 'VisionRange' ? 'selected' : ''}>VisionRange</option>
              <option value="ShroudClearingRange" ${ui.field === 'ShroudClearingRange' ? 'selected' : ''}>ShroudClearingRange</option>
              <option value="EnergyProduction" ${ui.field === 'EnergyProduction' ? 'selected' : ''}>EnergyProduction</option>
            </select>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div>
              <label class="stat-label" style="display:block;margin-bottom:4px">Mode</label>
              <select id="sbulk-mode" style="width:100%">
                <option value="percent" ${ui.mode === 'percent' ? 'selected' : ''}>% Percent</option>
                <option value="flat" ${ui.mode === 'flat' ? 'selected' : ''}>Flat (+/-)</option>
                <option value="set" ${ui.mode === 'set' ? 'selected' : ''}>Set Exact</option>
              </select>
            </div>
            <div>
              <label class="stat-label" style="display:block;margin-bottom:4px">${ui.mode === 'percent' ? 'Percent (%)' : 'Amount'}</label>
              <input type="number" id="sbulk-amount" value="${escapeHtml(ui.amount)}" step="5" style="width:100%" />
            </div>
          </div>

          <button class="btn btn-primary" id="btn-sbulk-apply" ${preview.length === 0 ? 'disabled' : ''} style="justify-content:center;padding:10px">
            Apply to ${preview.length} Object${preview.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title"><span>Live Preview (${preview.length} affected)</span></div>
        ${
          preview.length === 0
            ? '<div style="padding:26px;text-align:center;color:var(--text-muted)">No matching changes.</div>'
            : `<div class="table-scroll">
                <table class="data-table">
                  <thead><tr><th>Object</th><th>Side</th><th>Field</th><th>Current</th><th>New</th><th>Delta</th></tr></thead>
                  <tbody>
                    ${preview
                      .slice(0, 300)
                      .map(
                        (p) => `
                        <tr>
                          <td><div class="inline-flex">${sageCameoHtml(ctx, p.portrait, 'cameo-mini')}<b>${escapeHtml(p.name)}</b></div></td>
                          <td>${sageFactionBadge(p.faction, p.sideLabel)}</td>
                          <td><code>${escapeHtml(p.field)}</code></td>
                          <td style="font-family:var(--font-mono);color:var(--text-dim)">${escapeHtml(p.oldValue)}</td>
                          <td style="font-family:var(--font-mono);font-weight:700;color:var(--eva-amber)">${escapeHtml(p.newValue)}</td>
                          <td><span class="${p.delta >= 0 ? 'delta-pos' : 'delta-neg'}">${p.delta > 0 ? '+' : ''}${p.delta}</span></td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    </div>
  `;

  const rerender = () => ctx.preserveScroll(() => renderSageBulkView(container, ctx));
  container.querySelector('#sbulk-side').addEventListener('change', (e) => { ui.sideFilter = e.target.value; rerender(); });
  container.querySelectorAll('[data-sbulk-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = btn.dataset.sbulkCat;
      const i = ui.categories.indexOf(c);
      if (i >= 0) ui.categories.splice(i, 1); else ui.categories.push(c);
      rerender();
    });
  });
  container.querySelector('#sbulk-buildable').addEventListener('change', (e) => { ui.buildableOnly = e.target.checked; rerender(); });
  container.querySelector('#sbulk-field').addEventListener('change', (e) => { ui.field = e.target.value; rerender(); });
  container.querySelector('#sbulk-mode').addEventListener('change', (e) => { ui.mode = e.target.value; rerender(); });
  container.querySelector('#sbulk-amount').addEventListener('input', (e) => {
    ui.amount = Number(e.target.value);
    rerender();
    container.querySelector('#sbulk-amount')?.focus();
  });
  container.querySelectorAll('[data-sbulk]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.sbulk;
      if (q === 'usa_cheap') Object.assign(ui, { sideFilter: 'usa', field: 'BuildCost', mode: 'percent', amount: -20 });
      if (q === 'china_cheap') Object.assign(ui, { sideFilter: 'china', field: 'BuildCost', mode: 'percent', amount: -20 });
      if (q === 'gla_cheap') Object.assign(ui, { sideFilter: 'gla', field: 'BuildCost', mode: 'percent', amount: -20 });
      if (q === 'fast_all') Object.assign(ui, { sideFilter: 'all', field: 'BuildTime', mode: 'percent', amount: -50 });
      rerender();
    });
  });
  container.querySelector('#btn-sbulk-apply').addEventListener('click', () => {
    ctx.applySageBatch(
      preview.map((p) => ({ file: p.file, blockName: p.code, key: p.field, value: p.newValue })),
      `Bulk updated ${preview.length} objects (${ui.field})`
    );
  });
}

export function renderSageWeaponsView(container, ctx) {
  const ui = ctx.uiState.weapons;
  const idx = ctx.sageIndex;
  const search = (ui.search || '').trim().toLowerCase();

  const filtered = idx.weapons
    .filter((w) => !search || `${w.name} ${w.stats.damageType} ${w.usedBy.join(' ')}`.toLowerCase().includes(search))
    .sort((a, b) => {
      if (ui.sort === 'dps') return b.stats.dps - a.stats.dps;
      if (ui.sort === 'dmg') return b.stats.damage - a.stats.damage;
      if (ui.sort === 'range') return b.stats.range - a.stats.range;
      return a.name.localeCompare(b.name);
    });

  if (!ui.selected || !idx.weapons.some((w) => w.name === ui.selected)) {
    ui.selected = filtered[0]?.name || idx.weapons[0]?.name || null;
  }
  const sel = idx.weapons.find((w) => w.name === ui.selected) || null;
  const f = sel?.block.fields;

  container.innerHTML = `
    <div class="split-view">
      <section class="list-pane">
        <div class="list-filters">
          <input type="text" id="wpn-search" placeholder="Search ${idx.weapons.length} weapons..." value="${escapeHtml(ui.search)}" />
          <select id="wpn-sort">
            <option value="dps" ${ui.sort === 'dps' ? 'selected' : ''}>Sort: Highest DPS</option>
            <option value="dmg" ${ui.sort === 'dmg' ? 'selected' : ''}>Sort: Damage</option>
            <option value="range" ${ui.sort === 'range' ? 'selected' : ''}>Sort: Range</option>
            <option value="name" ${ui.sort === 'name' ? 'selected' : ''}>Sort: Name</option>
          </select>
        </div>
        <div class="object-list">
          ${filtered
            .slice(0, 300)
            .map(
              (w) => `
              <div class="object-row ${w.name === ui.selected ? 'selected' : ''}" data-wpn-code="${escapeHtml(w.name)}">
                <div class="object-row-main">
                  <div class="object-row-title">${escapeHtml(w.name)}</div>
                  <div class="object-row-sub"><span>${escapeHtml(w.stats.damageType)}</span><span>Rng ${w.stats.range}</span></div>
                </div>
                <div class="object-row-right">
                  <div style="color:#f87171;font-weight:700">${w.stats.dps} DPS</div>
                  <div style="color:var(--text-muted);font-size:10.5px">Dmg ${w.stats.damage}</div>
                </div>
              </div>`
            )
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
                  <h2>${escapeHtml(sel.name)}</h2>
                  <p class="view-subtitle"><code>${escapeHtml(sel.filename)}</code> · Used by: ${sel.usedBy.slice(0, 8).map((u) => `<code>${escapeHtml(u)}</code>`).join(' ') || 'Projectiles / Upgrades'}</p>
                </div>
                <div class="btn-group">
                  <button class="btn btn-sm" id="btn-swpn-2x">×2 Damage</button>
                  <button class="btn btn-sm" id="btn-swpn-fast">×2 Fire Rate</button>
                  <button class="btn btn-sm" id="btn-swpn-revert">Revert</button>
                </div>
              </div>
              <div class="telemetry-grid">
                <div class="stat-box"><div class="stat-label">Calculated DPS</div><div class="stat-value" style="color:#f87171">${sel.stats.dps}</div><div class="stat-sub">${escapeHtml(sel.stats.damageType)}</div></div>
                <div class="stat-box"><div class="stat-label">Primary Damage</div><div class="stat-value">${sel.stats.damage}</div><div class="stat-sub">Splash radius ${sel.stats.radius}</div></div>
                <div class="stat-box"><div class="stat-label">Attack Range</div><div class="stat-value">${sel.stats.range}</div><div class="stat-sub">Speed ${sel.stats.speed}</div></div>
                <div class="stat-box"><div class="stat-label">Cycle Timing</div><div class="stat-value">${sel.stats.delayMs}ms</div><div class="stat-sub">${sel.stats.clipSize > 0 ? `Clip ${sel.stats.clipSize} · Reload ${sel.stats.clipReloadMs}ms` : 'Continuous'}</div></div>
              </div>
            </div>
            <div class="panel">
              <div class="panel-title"><span>💥 Explosion &amp; Firing FX (Weapon.ini)</span></div>
              <div class="field-grid">
                <div class="field-item" style="grid-column:span 2">
                  <span class="field-label">ProjectileDetonationFX</span>
                  <input type="text" class="mono-input" list="sage-wpn-fx-list" data-sage-field="ProjectileDetonationFX" value="${escapeHtml(f.get('projectiledetonationfx')?.value ?? '')}" placeholder="Explosion FXList on projectile impact" />
                  <div class="filter-row" style="margin-top:6px">
                    ${[
                      ['Tank Shell', 'WeaponFX_GenericTankShellDetonation'],
                      ['Nuclear Cannon', 'WeaponFX_NukeCannonDetonation'],
                      ['SCUD Missile', 'WeaponFX_ScudMissileDetonation'],
                      ['Rocket Buggy', 'WeaponFX_RocketBuggyMissileDetonation'],
                      ['Artillery Barrage', 'WeaponFX_ArtilleryShellDetonation'],
                      ['Fuel-Air / MOAB', 'FX_FuelAirBombDetonation'],
                    ]
                      .map(
                        ([lbl, val]) =>
                          `<button type="button" class="chip ${(f.get('projectiledetonationfx')?.value || '').toLowerCase() === val.toLowerCase() ? 'active' : ''}" data-swpn-fx-field="ProjectileDetonationFX" data-swpn-fx-val="${val}">💥 ${lbl}</button>`
                      )
                      .join('')}
                  </div>
                  <div class="field-desc">FXList explosion visual &amp; sound played on detonation.</div>
                </div>
                <div class="field-item">
                  <span class="field-label">FireFX</span>
                  <input type="text" class="mono-input" list="sage-wpn-fx-list" data-sage-field="FireFX" value="${escapeHtml(f.get('firefx')?.value ?? '')}" placeholder="Muzzle flash / firing FXList" />
                  <div class="field-desc">Visual muzzle flash &amp; firing FXList.</div>
                </div>
                <div class="field-item">
                  <span class="field-label">ProjectileDetonationOCL</span>
                  <input type="text" class="mono-input" list="sage-wpn-ocl-list" data-sage-field="ProjectileDetonationOCL" value="${escapeHtml(f.get('projectiledetonationocl')?.value ?? '')}" placeholder="Optional OCL spawned on impact" />
                  <div class="field-desc">ObjectCreationList spawned at detonation (radiation, shrapnel, firestorms).</div>
                </div>
              </div>
              <datalist id="sage-wpn-fx-list">
                ${(idx.fxList || []).map((fx) => `<option value="${escapeHtml(fx)}"></option>`).join('')}
              </datalist>
              <datalist id="sage-wpn-ocl-list">
                ${(idx.oclList || []).map((o) => `<option value="${escapeHtml(o)}"></option>`).join('')}
              </datalist>
            </div>
            <div class="panel">
              <div class="panel-title"><span>Weapon Parameters (Weapon.ini)</span></div>
              <div class="field-grid">
                ${sageInputField('PrimaryDamage', f.get('primarydamage')?.value ?? '', 'number', 'Base damage per shot.', 'step="5"')}
                ${sageInputField('PrimaryDamageRadius', f.get('primarydamageradius')?.value ?? '', 'number', 'Splash damage radius.', 'step="2"')}
                ${sageInputField('SecondaryDamage', f.get('secondarydamage')?.value ?? '', 'number', 'Outer splash damage.', 'step="5"')}
                ${sageInputField('AttackRange', f.get('attackrange')?.value ?? '', 'number', 'Maximum firing distance.', 'step="10"')}
                ${sageInputField('DelayBetweenShots', f.get('delaybetweenshots')?.value ?? '', 'number', 'Milliseconds between shots (1000 = 1s).', 'min="1" step="50"')}
                ${sageInputField('ClipSize', f.get('clipsize')?.value ?? '', 'number', 'Shots per clip (0 = infinite).', 'min="0" step="1"')}
                ${sageInputField('ClipReloadTime', f.get('clipreloadtime')?.value ?? '', 'number', 'Clip reload duration in milliseconds.', 'min="0" step="100"')}
                ${sageInputField('WeaponSpeed', f.get('weaponspeed')?.value ?? '', 'number', 'Projectile travel speed.', 'min="1" step="25"')}
                ${sageInputField('DamageType', f.get('damagetype')?.value ?? '', 'text', 'Damage type checked against Armor.ini.')}
                ${sageInputField('ScatterRadius', f.get('scatterradius')?.value ?? '', 'number', 'Inaccuracy scatter radius.', 'min="0" step="2"')}
                ${sageInputField('AntiAirborneVehicle', f.get('antiairbornevehicle')?.value ?? '', 'text', 'Can target aircraft (Yes/No).')}
                ${sageInputField('AntiGround', f.get('antiground')?.value ?? '', 'text', 'Can target ground units (Yes/No).')}
              </div>
            </div>`
            : '<div class="panel">Select a weapon.</div>'
        }
      </section>
    </div>
  `;

  container.querySelector('#wpn-search').addEventListener('input', (e) => {
    ui.search = e.target.value;
    const pos = e.target.selectionStart;
    renderSageWeaponsView(container, ctx);
    const next = container.querySelector('#wpn-search');
    if (next) { next.focus(); next.setSelectionRange(pos, pos); }
  });
  container.querySelector('#wpn-sort').addEventListener('change', (e) => { ui.sort = e.target.value; renderSageWeaponsView(container, ctx); });
  container.querySelectorAll('[data-wpn-code]').forEach((row) => {
    row.addEventListener('click', () => {
      ui.selected = row.dataset.wpnCode;
      ctx.preserveScroll(() => renderSageWeaponsView(container, ctx), { resetDetail: true });
    });
  });

  if (sel) {
    container.querySelectorAll('[data-sage-field]').forEach((el) => {
      el.addEventListener('change', (e) => {
        ctx.setSageField(sel.filename, sel.name, el.dataset.sageField, e.target.value.trim());
      });
    });
    container.querySelectorAll('[data-swpn-fx-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.setSageField(sel.filename, sel.name, btn.dataset.swpnFxField, btn.dataset.swpnFxVal);
        ctx.toast(`Set ${sel.name} ${btn.dataset.swpnFxField}`);
      });
    });
    container.querySelector('#btn-swpn-2x')?.addEventListener('click', () => {
      ctx.setSageField(sel.filename, sel.name, 'PrimaryDamage', String(+(sel.stats.damage * 2).toFixed(1)));
    });
    container.querySelector('#btn-swpn-fast')?.addEventListener('click', () => {
      ctx.setSageField(sel.filename, sel.name, 'DelayBetweenShots', String(Math.max(50, Math.round(sel.stats.delayMs * 0.5))));
    });
    container.querySelector('#btn-swpn-revert')?.addEventListener('click', () => ctx.revertSageBlock(sel.filename, sel.name));
  }
}

export function renderSageArmorsView(container, ctx) {
  const ui = ctx.uiState.warheads;
  const idx = ctx.sageIndex;
  const search = (ui.search || '').trim().toLowerCase();
  const keyDmgTypes = ['DEFAULT', 'SMALL_ARMS', 'ARMOR_PIERCING', 'EXPLOSION', 'GATTLING', 'LASER', 'FLAME', 'RADIATION', 'POISON', 'SNIPER', 'INFANTRY_MISSILE'];
  const filtered = idx.armors.filter((a) => !search || a.name.toLowerCase().includes(search));

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Armor Effectiveness Matrix (Armor.ini)</h2>
        <p class="view-subtitle">Edit damage percentages taken by each Armor set against SAGE damage types.</p>
      </div>
      <input type="text" id="wh-search" placeholder="Filter ${idx.armors.length} armor sets..." value="${escapeHtml(ui.search)}" style="width:220px" />
    </div>
    <div class="panel">
      <div class="table-scroll" style="max-height:72vh">
        <table class="data-table">
          <thead>
            <tr>
              <th>Armor Set</th>
              ${keyDmgTypes.map((d) => `<th style="font-size:10px">${d.replace(/_/g, ' ')}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(
                (a) => `
                <tr>
                  <td><b>${escapeHtml(a.name)}</b></td>
                  ${keyDmgTypes
                    .map((d) => {
                      const val = a.map[d] || '';
                      return `<td><input type="text" class="mono-input" style="width:58px" value="${escapeHtml(val)}" placeholder="—" data-armor-file="${escapeHtml(a.filename)}" data-armor-name="${escapeHtml(a.name)}" data-dmg-type="${d}" /></td>`;
                    })
                    .join('')}
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector('#wh-search').addEventListener('input', (e) => {
    ui.search = e.target.value;
    const pos = e.target.selectionStart;
    renderSageArmorsView(container, ctx);
    const next = container.querySelector('#wh-search');
    if (next) { next.focus(); next.setSelectionRange(pos, pos); }
  });
  container.querySelectorAll('[data-armor-name]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const v = e.target.value.trim();
      if (!v) return;
      ctx.setSageField(inp.dataset.armorFile, inp.dataset.armorName, `Armor:${inp.dataset.dmgType}`, v.endsWith('%') ? v : `${v}%`);
    });
  });
}

export function renderSageUpgradesAndPowersView(container, ctx) {
  const idx = ctx.sageIndex;
  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Upgrades &amp; Special Powers (${escapeHtml(ctx.profile.name)})</h2>
        <p class="view-subtitle">Edit Upgrade costs/research times (Upgrade.ini) and Superweapon / General Power cooldowns (SpecialPower.ini).</p>
      </div>
      <button class="btn btn-sm" id="btn-sp-half">Halve All Power Cooldowns</button>
    </div>

    <div class="panel">
      <div class="panel-title"><span>Special Powers &amp; Superweapons (${idx.specialPowers.length})</span></div>
      <div class="table-scroll" style="max-height:36vh">
        <table class="data-table">
          <thead><tr><th>Special Power</th><th>Reload (sec)</th><th>Reload (ms)</th><th>Science</th></tr></thead>
          <tbody>
            ${idx.specialPowers
              .map(
                (sp) => `
                <tr>
                  <td><b>${escapeHtml(sp.code)}</b></td>
                  <td style="font-family:var(--font-mono);color:var(--eva-amber)">${sp.reloadSec}s</td>
                  <td><input type="number" step="5000" min="0" style="width:105px" value="${sp.reloadMs}" data-sp-file="${escapeHtml(sp.filename)}" data-sp-code="${escapeHtml(sp.code)}" /></td>
                  <td><code>${escapeHtml(sp.requiredScience || '—')}</code></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title"><span>Upgrades (${idx.upgrades.length})</span></div>
      <div class="table-scroll" style="max-height:38vh">
        <table class="data-table">
          <thead><tr><th>Upgrade</th><th>Cost ($)</th><th>Research Time (s)</th></tr></thead>
          <tbody>
            ${idx.upgrades
              .map(
                (u) => `
                <tr>
                  <td><div class="inline-flex">${sageCameoHtml(ctx, u.buttonImage, 'cameo-mini')}<div><b>${escapeHtml(u.name)}</b><div style="font-size:10.5px;color:var(--text-muted)">${escapeHtml(u.code)}</div></div></div></td>
                  <td><input type="number" step="50" min="0" style="width:90px" value="${u.cost}" data-upg-file="${escapeHtml(u.filename)}" data-upg-code="${escapeHtml(u.code)}" data-upg-key="BuildCost" /></td>
                  <td><input type="number" step="1" min="0" style="width:80px" value="${u.buildTime}" data-upg-file="${escapeHtml(u.filename)}" data-upg-code="${escapeHtml(u.code)}" data-upg-key="BuildTime" /></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-sp-code]').forEach((inp) => {
    inp.addEventListener('change', (e) => ctx.setSageField(inp.dataset.spFile, inp.dataset.spCode, 'ReloadTime', e.target.value.trim()));
  });
  container.querySelectorAll('[data-upg-code]').forEach((inp) => {
    inp.addEventListener('change', (e) => ctx.setSageField(inp.dataset.upgFile, inp.dataset.upgCode, inp.dataset.upgKey, e.target.value.trim()));
  });
  container.querySelector('#btn-sp-half').addEventListener('click', () => {
    const ops = idx.specialPowers
      .filter((s) => s.reloadMs >= 10000)
      .map((s) => ({ file: s.filename, blockName: s.code, key: 'ReloadTime', value: String(Math.round(s.reloadMs * 0.5)) }));
    ctx.applySageBatch(ops, 'Cut all SpecialPower reload times in half!');
  });
}

export function renderSageGeneralView(container, ctx) {
  const idx = ctx.sageIndex;
  const gd = idx.gameData;
  const highlightKeys = [
    'MaxCameraHeight', 'MinCameraHeight', 'DefaultCameraHeight', 'CameraPitch',
    'SellPercentage', 'ValuePerSupplyBox', 'BuildSpeed', 'SuperweaponCountdown',
    'HealthBonus_Veteran', 'HealthBonus_Elite', 'HealthBonus_Heroic',
    'WeaponBonus', 'FramesPerSecondLimit', 'MaxParticleCount',
  ];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Global GameData (${escapeHtml(ctx.profile.name)})</h2>
        <p class="view-subtitle">Edit camera height, economy, veterancy bonuses, and global rules in GameData.ini.</p>
      </div>
    </div>

    ${
      gd
        ? `<div class="panel">
            <div class="panel-title"><span>Key Gameplay &amp; Camera Settings (GameData.ini)</span></div>
            <div class="field-grid">
              ${highlightKeys
                .map((k) => {
                  const ent = gd.block.fields.get(k.toLowerCase());
                  if (!ent) return '';
                  return `
                    <div class="field-item">
                      <span class="field-label">${escapeHtml(ent.key)}</span>
                      <input type="text" class="mono-input" data-gd-key="${escapeHtml(ent.key)}" value="${escapeHtml(ent.value)}" />
                    </div>`;
                })
                .join('')}
            </div>
          </div>`
        : '<div class="panel">GameData.ini not loaded.</div>'
    }
  `;

  if (gd) {
    container.querySelectorAll('[data-gd-key]').forEach((inp) => {
      inp.addEventListener('change', (e) => ctx.setSageField(gd.filename, 'GameData', inp.dataset.gdKey, e.target.value.trim()));
    });
  }
}

export function renderSagePresetsView(container, ctx) {
  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>One-Click Mod Presets (${escapeHtml(ctx.profile.name)})</h2>
        <p class="view-subtitle">Apply popular Generals &amp; Zero Hour rule tweaks instantly (fully undoable with Ctrl+Z; originals stay read-only).</p>
      </div>
    </div>
    <div class="preset-grid">
      ${SAGE_MOD_PRESETS.map(
        (p) => `
        <div class="preset-card">
          <div class="inline-flex" style="justify-content:space-between">
            <h3>${escapeHtml(p.name)}</h3>
            <span class="tag tag-aftermath">${escapeHtml(p.badge)}</span>
          </div>
          <p>${escapeHtml(p.description)}</p>
          <button class="btn btn-primary" data-sage-preset="${escapeHtml(p.id)}" style="justify-content:center">Apply Preset</button>
        </div>`
      ).join('')}
    </div>
  `;

  container.querySelectorAll('[data-sage-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = SAGE_MOD_PRESETS.find((p) => p.id === btn.dataset.sagePreset);
      if (preset) ctx.applySagePreset(preset);
    });
  });
}

export function renderSageDiffView(container, ctx) {
  const diffs = ctx.allDiffs;
  const dirtyFiles = Array.from(new Set(diffs.map((d) => d.file)));
  const dep = ctx.deployStatus || {};
  const depFiles = dep.looseRuleFiles?.length ? dep.looseRuleFiles : dep.files || [];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Mods, Diff &amp; Export (${escapeHtml(ctx.profile.name)})</h2>
        <p class="view-subtitle">🔒 Originals are read-only. Save Mod writes to <code>mods/${escapeHtml(ctx.profile.id)}/</code> or apply directly into your game's <code>Data/INI/</code> folder with 1-click Reset to Vanilla.</p>
      </div>
      <div class="btn-group">
        <button class="btn btn-primary btn-sm" id="btn-save-mod-here">Save Mod "${escapeHtml(ctx.modName)}"</button>
        <button class="btn btn-sm" id="btn-revert-all" ${diffs.length === 0 ? 'disabled' : ''}>Reset Edits</button>
      </div>
    </div>

    <!-- Live Game Folder Deployment (Apply Data/INI & Reset to Vanilla) -->
    <div class="panel" style="border-color:${dep.deployed ? 'rgba(34,197,94,0.55)' : 'var(--border)'};background:${dep.deployed ? 'rgba(34,197,94,0.07)' : 'var(--bg-panel)'}">
      <div class="panel-title">
        <span>🚀 Live Game Folder — Apply Data/INI &amp; Reset to Vanilla</span>
        <span class="tag ${dep.deployed ? 'tag-modified' : 'tag-none'}">
          ${dep.deployed ? `LIVE: ${escapeHtml(dep.modName || 'Active Mod')} (${depFiles.length} file${depFiles.length === 1 ? '' : 's'})` : 'VANILLA (No deployed Data/INI files)'}
        </span>
      </div>
      <p class="view-subtitle" style="margin-bottom:8px">
        Deploys only your modified <code>Data/INI/...</code> files directly into your <b>${escapeHtml(ctx.profile.name)}</b> folder so they override <code>.big</code> archives immediately. <b>Reset Game to Vanilla</b> removes only the deployed INI files cleanly.
      </p>
      <div class="inline-flex" style="width:100%;flex-wrap:wrap">
        <input type="text" id="deploy-dir-input" class="mono-input" style="flex:1;min-width:260px"
          value="${escapeHtml(dep.customDir || dep.targetDir || '')}"
          placeholder="Auto-detected Steam Generals / Zero Hour folder..." />
        <button class="btn btn-sm" id="btn-deploy-check">Check Status</button>
        <button class="btn btn-success btn-sm" id="btn-deploy-apply" ${diffs.length === 0 ? 'disabled' : ''}>🚀 Apply ${dirtyFiles.length} File${dirtyFiles.length === 1 ? '' : 's'} to Game</button>
        <button class="btn btn-sm" id="btn-deploy-reset" style="border-color:rgba(239,68,68,0.55);color:#fca5a5" ${!dep.deployed && !dep.targetDir ? 'disabled' : ''}>🧹 Reset Game to Vanilla</button>
      </div>
      ${
        dep.deployed
          ? `<div style="font-size:11px;color:#86efac;margin-top:6px">
              Deployed file(s): <code>${escapeHtml(depFiles.join(', '))}</code>${dep.deployedAt ? ` · Applied ${escapeHtml(dep.deployedAt.replace('T', ' ').slice(0, 19))}` : ''}
            </div>`
          : ''
      }
    </div>

    <div class="panel">
      <div class="panel-title">
        <span>🖼️ Optional Game Art (.big Textures — Read-Only)</span>
        <span class="tag ${ctx.mixReady ? 'tag-modified' : 'tag-none'}">${ctx.mixReady ? `Connected (${ctx.mixStatus?.archiveCount || 0} BIG archives)` : 'Not Configured'}</span>
      </div>
      <div class="inline-flex" style="width:100%;flex-wrap:wrap">
        <input type="text" id="mix-dir-input" class="mono-input" style="flex:1;min-width:260px" value="${escapeHtml(ctx.mixStatus?.dir || '')}" placeholder="Path to Steam Generals / Zero Hour folder" />
        <button class="btn btn-accent btn-sm" id="btn-set-mix-dir">Load BIG Art</button>
        <button class="btn btn-sm" id="btn-auto-mix-dir">Auto-Detect</button>
        <button class="btn btn-sm" id="btn-clear-mix-dir">Disable</button>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title"><span>Saved Mod Projects (${ctx.savedMods.length})</span></div>
      ${
        ctx.savedMods.length === 0
          ? '<div style="padding:10px;color:var(--text-muted)">No saved mods yet.</div>'
          : `<div class="table-scroll" style="max-height:24vh"><table class="data-table"><thead><tr><th>Mod</th><th>Changes</th><th>Output Folder</th><th>Actions</th></tr></thead><tbody>
              ${ctx.savedMods
                .map(
                  (m) => `<tr><td><b>${escapeHtml(m.name)}</b></td><td>${m.changeCount}</td><td style="font-family:var(--font-mono);font-size:11px">${escapeHtml(m.outputDir)}</td>
                  <td><div class="btn-group"><button class="btn btn-sm btn-accent" data-load-mod="${escapeHtml(m.name)}">Load</button><button class="btn btn-sm" data-del-mod="${escapeHtml(m.name)}">Delete</button></div></td></tr>`
                )
                .join('')}
            </tbody></table></div>`
      }
    </div>

    <div class="panel">
      <div class="panel-title">
        <span>Modified Keys (${diffs.length} across ${dirtyFiles.length} file${dirtyFiles.length === 1 ? '' : 's'})</span>
        <div class="btn-group">
          ${dirtyFiles.slice(0, 4).map((f) => `<button class="btn btn-sm btn-success" data-dl-sage="${escapeHtml(f)}">Download ${escapeHtml(f.split('/').pop())}</button>`).join('')}
        </div>
      </div>
      ${
        diffs.length === 0
          ? '<div style="padding:14px;color:var(--text-muted)">No changes compared to originals.</div>'
          : `<div class="table-scroll" style="max-height:36vh"><table class="data-table"><thead><tr><th>File</th><th>Block</th><th>Key</th><th>Old</th><th>New</th></tr></thead><tbody>
              ${diffs
                .slice(0, 400)
                .map(
                  (d) => `<tr><td><code>${escapeHtml(d.file.split('/').pop())}</code></td><td><b>${escapeHtml(d.section)}</b></td><td><code>${escapeHtml(d.key)}</code></td>
                  <td style="font-family:var(--font-mono);color:var(--text-muted)">${escapeHtml(d.oldValue ?? '(added)')}</td>
                  <td style="font-family:var(--font-mono);color:var(--eva-green);font-weight:700">${escapeHtml(d.newValue ?? '(deleted)')}</td></tr>`
                )
                .join('')}
            </tbody></table></div>`
      }
    </div>

    <div class="panel">
      <div class="panel-title">
        <span>SAGE Crash Validator / Linter (${ctx.validationIssues.length} findings)</span>
        ${
          ctx.validationIssues.some((i) => i.fix)
            ? `<button class="btn btn-sm btn-primary" id="btn-autofix-crash-risks">🛡️ Auto-Fix ${ctx.validationIssues.filter((i) => i.fix).length} Crash Risk${ctx.validationIssues.filter((i) => i.fix).length === 1 ? '' : 's'}</button>`
            : ''
        }
      </div>
      ${
        ctx.validationIssues.length === 0
          ? '<div style="padding:12px;color:#86efac">No "Serious Error" crash risks or invalid references detected!</div>'
          : `<div class="table-scroll" style="max-height:28vh"><table class="data-table"><thead><tr><th>Severity</th><th>File</th><th>Block</th><th>Details</th></tr></thead><tbody>
              ${ctx.validationIssues
                .slice(0, 200)
                .map(
                  (iss) => `<tr><td><span class="tag ${iss.severity === 'error' ? 'tag-soviet' : 'tag-aftermath'}">${escapeHtml(iss.severity)}</span></td><td><code>${escapeHtml(iss.file.split('/').pop())}</code></td><td><code>${escapeHtml(iss.section)}</code></td><td class="lint-${iss.severity}">${escapeHtml(iss.message)}</td></tr>`
                )
                .join('')}
            </tbody></table></div>`
      }
    </div>
  `;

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
  container.querySelector('#btn-set-mix-dir')?.addEventListener('click', () => ctx.setMixDir(container.querySelector('#mix-dir-input').value.trim()));
  container.querySelector('#btn-auto-mix-dir')?.addEventListener('click', () => ctx.autoDetectMixDir());
  container.querySelector('#btn-clear-mix-dir')?.addEventListener('click', () => ctx.setMixDir(''));
  container.querySelector('#btn-save-mod-here')?.addEventListener('click', () => ctx.saveMod());
  container.querySelector('#btn-autofix-crash-risks')?.addEventListener('click', () => ctx.autoFixCrashRisks());
  container.querySelector('#btn-revert-all')?.addEventListener('click', () => ctx.revertAll());
  container.querySelectorAll('[data-load-mod]').forEach((b) => b.addEventListener('click', () => ctx.loadMod(b.dataset.loadMod)));
  container.querySelectorAll('[data-del-mod]').forEach((b) => b.addEventListener('click', () => ctx.deleteMod(b.dataset.delMod)));
  container.querySelectorAll('[data-dl-sage]').forEach((b) => {
    b.addEventListener('click', () => {
      const doc = ctx.docs[b.dataset.dlSage];
      if (doc) downloadText(b.dataset.dlSage.split('/').pop(), serializeSageIni(doc));
    });
  });
}

export function renderSageRawView(container, ctx) {
  const ui = ctx.uiState.raw;
  const filenames = Object.keys(ctx.docs).sort();
  if (!ui.file || !ctx.docs[ui.file]) ui.file = filenames[0] || '';
  const doc = ctx.docs[ui.file];
  const blocks = doc?.blocks || [];
  if (!ui.section || !blocks.some((b) => b.name === ui.section)) {
    ui.section = blocks[0]?.name || '';
  }
  const blk = blocks.find((b) => b.name === ui.section);
  const rawText = blk && doc ? doc.lines.slice(blk.startLine, blk.endLine + 1).join('\n') : '';

  container.innerHTML = `
    <div class="view-header">
      <div><h2>Raw SAGE INI Inspector</h2><p class="view-subtitle">Inspect any Object, Weapon, Armor, Upgrade, or GameData block verbatim.</p></div>
      <div class="inline-flex">
        <select id="raw-file-select">${filenames.map((f) => `<option value="${escapeHtml(f)}" ${f === ui.file ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}</select>
        <select id="raw-block-select" style="max-width:240px">${blocks.map((b) => `<option value="${escapeHtml(b.name)}" ${b.name === ui.section ? 'selected' : ''}>${escapeHtml(b.type)} ${escapeHtml(b.name)}</option>`).join('')}</select>
        <button class="btn btn-sm" id="btn-raw-dl">Download Full File</button>
      </div>
    </div>
    <div class="panel"><textarea class="raw-editor" readonly>${escapeHtml(rawText)}</textarea></div>
  `;

  container.querySelector('#raw-file-select').addEventListener('change', (e) => { ui.file = e.target.value; ui.section = ''; renderSageRawView(container, ctx); });
  container.querySelector('#raw-block-select').addEventListener('change', (e) => { ui.section = e.target.value; renderSageRawView(container, ctx); });
  container.querySelector('#btn-raw-dl').addEventListener('click', () => {
    if (doc) downloadText(ui.file.split('/').pop(), serializeSageIni(doc));
  });
}
