import { parseBool, getValue } from '../iniEngine.js';
import { CATEGORIES, getFriendlyName } from '../ra1Catalog.js';
import { EXPLOSION_PRESETS } from '../gameProfiles.js';
import {
  indexMergedSections,
  computeObjectTelemetry,
  parseOwner,
  formatOwner,
} from '../ra1Logic.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sideBadgeHtml(side, profile) {
  const labels = profile?.sideLabels || { allies: 'Allies', soviet: 'Soviet', yuri: 'Yuri', both: 'Shared', none: 'Neutral' };
  if (side === 'allies') return `<span class="tag tag-allies">${escapeHtml(labels.allies)}</span>`;
  if (side === 'soviet') return `<span class="tag tag-soviet">${escapeHtml(labels.soviet)}</span>`;
  if (side === 'yuri') return `<span class="tag tag-yuri">${escapeHtml(labels.yuri || 'Yuri')}</span>`;
  if (side === 'both') return `<span class="tag tag-both">${escapeHtml(labels.both || 'Shared')}</span>`;
  return `<span class="tag tag-none">${escapeHtml(labels.none || 'Neutral')}</span>`;
}

function cameoImgHtml(ctx, code, cls = 'cameo-thumb') {
  if (!ctx.mixReady) return '';
  const url = `/api/games/${encodeURIComponent(ctx.profile.id)}/cameo/${encodeURIComponent(code)}.png`;
  return `<img class="${cls}" src="${url}" alt="${escapeHtml(code)}" loading="lazy" onerror="this.style.display='none'" />`;
}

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

export function renderUnitsView(container, ctx) {
  const ui = ctx.uiState.units;
  const profile = ctx.profile;
  const { objects, weapons } = indexMergedSections(ctx.mergedView, profile);
  const weaponNames = ['none', ...weapons.map((w) => w.code).sort((a, b) => a.localeCompare(b))];
  const modifiedSections = new Set(ctx.allDiffs.map((d) => d.section.toLowerCase()));

  const search = (ui.search || '').trim().toLowerCase();
  const filtered = objects
    .filter((o) => {
      if (ui.category !== 'all' && o.category !== ui.category) return false;
      if (ui.side === 'allies' && !o.owner.allies) return false;
      if (ui.side === 'soviet' && !o.owner.soviet) return false;
      if (ui.side === 'yuri' && !o.owner.yuri) return false;
      if (ui.side === 'both' && o.owner.side !== 'both') return false;
      if (ui.buildableOnly && !o.buildable) return false;
      if (ui.modifiedOnly && !modifiedSections.has(o.code.toLowerCase())) return false;
      if (search) {
        const hay = `${o.code} ${o.name} ${o.role} ${o.primary} ${o.secondary} ${o.elitePrimary || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (ui.sort === 'cost') return b.cost - a.cost;
      if (ui.sort === 'hp') return b.strength - a.strength;
      if (ui.sort === 'tech') return a.techLevel - b.techLevel;
      return a.name.localeCompare(b.name);
    });

  if (!ui.selected || !objects.some((o) => o.code === ui.selected)) {
    ui.selected = filtered[0]?.code || objects[0]?.code || null;
  }

  const selectedObj = objects.find((o) => o.code === ui.selected) || null;

  container.innerHTML = `
    <div class="split-view">
      <!-- Left Object List -->
      <section class="list-pane">
        <div class="list-filters">
          <input type="text" id="unit-search" placeholder="Search unit, building, code (e.g. ${profile.defaultSelectedUnit})..." value="${escapeHtml(ui.search)}" />
          <div class="filter-row">
            <button class="chip ${ui.side === 'all' ? 'active' : ''}" data-side="all">All</button>
            <button class="chip ${ui.side === 'allies' ? 'active' : ''}" data-side="allies">${escapeHtml(profile.sideLabels?.allies || 'Allies')}</button>
            <button class="chip chip-soviet ${ui.side === 'soviet' ? 'active' : ''}" data-side="soviet">${escapeHtml(profile.sideLabels?.soviet || 'Soviet')}</button>
            ${profile.hasYuri ? `<button class="chip chip-yuri ${ui.side === 'yuri' ? 'active' : ''}" data-side="yuri">Yuri</button>` : ''}
            <button class="chip ${ui.side === 'both' ? 'active' : ''}" data-side="both">Shared</button>
          </div>
          <div class="filter-row">
            <select id="unit-cat-select" style="flex:1">
              <option value="all" ${ui.category === 'all' ? 'selected' : ''}>All Categories (${objects.length})</option>
              ${Object.values(CATEGORIES)
                .map(
                  (c) =>
                    `<option value="${c.id}" ${ui.category === c.id ? 'selected' : ''}>${c.icon} ${c.label}</option>`
                )
                .join('')}
            </select>
            <select id="unit-sort-select" style="width:110px">
              <option value="name" ${ui.sort === 'name' ? 'selected' : ''}>Sort: Name</option>
              <option value="cost" ${ui.sort === 'cost' ? 'selected' : ''}>Sort: Cost</option>
              <option value="hp" ${ui.sort === 'hp' ? 'selected' : ''}>Sort: HP</option>
              <option value="tech" ${ui.sort === 'tech' ? 'selected' : ''}>Sort: Tech</option>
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
              ? '<div style="padding:20px;text-align:center;color:var(--text-muted)">No matching units or buildings.</div>'
              : filtered
                  .map((o) => {
                    const isMod = modifiedSections.has(o.code.toLowerCase());
                    return `
                      <div class="object-row ${o.code === ui.selected ? 'selected' : ''}" data-code="${escapeHtml(o.code)}">
                        ${cameoImgHtml(ctx, o.code, 'cameo-thumb')}
                        <div class="object-row-main" style="flex:1">
                          <div class="object-row-title">${escapeHtml(o.name)}</div>
                          <div class="object-row-sub">
                            <span>[${escapeHtml(o.code)}]</span>
                            ${sideBadgeHtml(o.owner.side, profile)}
                            ${o.owner.isCountryExclusive ? `<span class="tag tag-aftermath">${escapeHtml(o.owner.requiredHouses.map((h) => profile.countryDisplay[h] || h).join('/'))}</span>` : ''}
                            ${o.aftermath ? `<span class="tag tag-aftermath">${profile.id === 'ts' ? 'FS' : 'AM'}</span>` : ''}
                            ${isMod ? '<span class="tag tag-modified">MOD</span>' : ''}
                          </div>
                        </div>
                        <div class="object-row-right">
                          <div class="cost-text">${o.cost > 0 ? `$${o.cost}` : '—'}</div>
                          <div style="color:var(--text-muted);font-size:10.5px">HP ${o.strength} · T${o.techLevel}</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </section>

      <!-- Right Detail Inspector -->
      <section class="detail-pane" id="unit-detail">
        ${selectedObj ? renderObjectDetail(selectedObj, ctx, weaponNames) : '<div class="panel">Select a unit or building to edit.</div>'}
      </section>
    </div>
  `;

  const searchInput = container.querySelector('#unit-search');
  searchInput.addEventListener('input', (e) => {
    ui.search = e.target.value;
    const pos = e.target.selectionStart;
    renderUnitsView(container, ctx);
    const next = container.querySelector('#unit-search');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  container.querySelectorAll('[data-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.side = btn.dataset.side;
      renderUnitsView(container, ctx);
    });
  });

  container.querySelector('#unit-cat-select').addEventListener('change', (e) => {
    ui.category = e.target.value;
    renderUnitsView(container, ctx);
  });

  container.querySelector('#unit-sort-select').addEventListener('change', (e) => {
    ui.sort = e.target.value;
    renderUnitsView(container, ctx);
  });

  container.querySelector('#unit-buildable-chk').addEventListener('change', (e) => {
    ui.buildableOnly = e.target.checked;
    renderUnitsView(container, ctx);
  });

  container.querySelector('#unit-modified-chk').addEventListener('change', (e) => {
    ui.modifiedOnly = e.target.checked;
    renderUnitsView(container, ctx);
  });

  container.querySelectorAll('.object-row').forEach((row) => {
    row.addEventListener('click', () => {
      ui.selected = row.dataset.code;
      ctx.preserveScroll(() => renderUnitsView(container, ctx), { resetDetail: true });
    });
  });

  if (selectedObj) {
    wireObjectDetailEvents(container, selectedObj, ctx);
  }
}

function renderObjectDetail(obj, ctx, weaponNames) {
  const profile = ctx.profile;
  const sec = ctx.mergedView.getSection(obj.code);
  const telemetry = computeObjectTelemetry(ctx.mergedView, obj.code, profile);
  const targetDoc = ctx.getWriteDoc();
  const origDoc = ctx.getOriginalDoc(targetDoc.filename);
  const keyMeta = profile.unitKeyMeta;
  const detailTab = ctx.uiState.units.detailTab || 'quick';

  const isKeyModified = (key) => {
    const cur = getValue(targetDoc, obj.code, key);
    const orig = getValue(origDoc, obj.code, key);
    return cur !== orig;
  };

  const isBuilding = obj.category === 'buildings' || obj.category === 'defenses';
  const isInfantry = obj.category === 'infantry';

  // Keys already edited inline in the top Hero Quick-Mod Strip (keep Primary in Core too so all weapon slots stay grouped!)
  const heroKeys = new Set(['Cost', 'Strength', 'Armor', 'TechLevel', isBuilding ? 'Power' : 'Speed']);
  const visualKeys = new Set(['Explosion', 'DebrisAnims', 'Image', 'Name']);

  // Partition unitKeyMeta cleanly into Core, Flags (booleans), and Visuals/Art
  const coreKeys = [];
  const flagKeys = [];
  const artKeys = [];
  for (const [key, meta] of Object.entries(keyMeta)) {
    if (heroKeys.has(key)) continue;
    if (visualKeys.has(key)) {
      artKeys.push(key);
      continue;
    }
    if (meta.group === 'Building & Base' && !isBuilding && !sec?.entries.has(key.toLowerCase())) continue;
    if (meta.group === 'Infantry Abilities' && !isInfantry && !sec?.entries.has(key.toLowerCase())) continue;
    if ((meta.group === 'Mobility' || meta.group === 'Mobility & Transport') && isBuilding && !sec?.entries.has(key.toLowerCase())) continue;

    if (meta.type === 'bool') flagKeys.push(key);
    else coreKeys.push(key);
  }

  const animListOptions = profile.engine !== 'ra1' ? getAvailableAnimations(ctx.mergedView) : [];

  const knownLower = new Set(Object.keys(keyMeta).map((k) => k.toLowerCase()));
  const extraKeys = [];
  if (sec) {
    for (const [kLower, entry] of sec.entries.entries()) {
      if (!knownLower.has(kLower)) extraKeys.push(entry);
    }
  }

  const curCost = ctx.mergedView.getValue(obj.code, 'Cost') ?? '';
  const curStrength = ctx.mergedView.getValue(obj.code, 'Strength') ?? '';
  const curArmor = ctx.mergedView.getValue(obj.code, 'Armor') ?? '';
  const curSpeed = ctx.mergedView.getValue(obj.code, 'Speed') ?? '';
  const curPower = ctx.mergedView.getValue(obj.code, 'Power') ?? '';
  const curTech = ctx.mergedView.getValue(obj.code, 'TechLevel') ?? '';
  const rawPrimary = ctx.mergedView.getValue(obj.code, 'Primary') ?? '';
  const rawWeapon1 = ctx.mergedView.getValue(obj.code, 'Weapon1') ?? '';
  const heroWeaponKey = !rawPrimary && rawWeapon1 ? 'Weapon1' : 'Primary';
  const curPrimary = heroWeaponKey === 'Weapon1' ? rawWeapon1 : rawPrimary;
  const priOpts = new Set(weaponNames);
  if (curPrimary) priOpts.add(curPrimary);

  const primaryWhName = telemetry.primary?.warheadName || '';
  const ra1WhExpVal =
    profile.engine === 'ra1' && primaryWhName
      ? ctx.mergedView.getValue(primaryWhName, 'Explosion') ?? '0'
      : '';

  return `
    <div class="panel" style="padding:12px 14px">
      <div class="view-header" style="margin-bottom:10px">
        <div class="inline-flex" style="gap:12px;align-items:center">
          ${cameoImgHtml(ctx, obj.code, 'cameo-hero')}
          <div>
            <div class="inline-flex" style="gap:7px;flex-wrap:wrap">
              <h2>${escapeHtml(obj.name)}</h2>
              <code>[${escapeHtml(obj.code)}]</code>
              ${sideBadgeHtml(obj.owner.side, profile)}
              <span class="tag tag-none">${escapeHtml(CATEGORIES[obj.category]?.label || obj.category)}</span>
              ${obj.owner.isCountryExclusive ? `<span class="tag tag-aftermath">Exclusive: ${escapeHtml(obj.owner.requiredHouses.map((h) => profile.countryDisplay[h] || h).join(', '))}</span>` : ''}
              ${obj.overriddenByAftermath ? `<span class="tag tag-aftermath">Overridden in ${escapeHtml(profile.overlayFile || 'expansion')}</span>` : ''}
            </div>
            <p class="view-subtitle">${escapeHtml(obj.role || `${profile.name} game object`)}</p>
          </div>
        </div>
        <div class="btn-group">
          <button class="btn btn-sm" id="btn-quick-half-cost" title="Cut cost by 50%">-50% Cost</button>
          <button class="btn btn-sm" id="btn-quick-cross-side" title="Make buildable by all factions">All Sides</button>
          ${obj.owner.isCountryExclusive ? '<button class="btn btn-sm btn-accent" id="btn-unlock-country" title="Remove RequiredHouses restriction">Unlock Countries</button>' : ''}
          <button class="btn btn-sm" id="btn-reset-section" title="Revert all changes to this section">Revert</button>
        </div>
      </div>

      <!-- Directly Editable Hero Quick-Mod Strip (Zero Scrolling!) -->
      <div class="telemetry-grid" style="margin-bottom:${telemetry.primary || telemetry.secondary || telemetry.elitePrimary ? '8px' : '0'}">
        <div class="stat-box editable-stat ${isKeyModified('Cost') ? 'is-modified' : ''}">
          <div class="stat-label">Cost ($)</div>
          <div class="stat-inline-row">
            <span class="stat-inline-prefix">$</span>
            <input type="number" class="stat-inline-input amber" data-key="Cost" value="${escapeHtml(curCost)}" min="0" step="50" placeholder="0" />
          </div>
          <div class="stat-sub">${telemetry.estBuildSeconds > 0 ? `~${telemetry.estBuildSeconds}s build` : 'Unbuildable / Free'}</div>
        </div>

        <div class="stat-box editable-stat ${isKeyModified('Strength') || isKeyModified('Armor') ? 'is-modified' : ''}">
          <div class="stat-label">Health (HP) &amp; Armor</div>
          <div class="stat-inline-row">
            <input type="number" class="stat-inline-input" data-key="Strength" value="${escapeHtml(curStrength)}" min="1" step="25" placeholder="HP" />
            <span class="stat-inline-prefix" style="font-size:11px">HP</span>
          </div>
          <div class="stat-inline-row" style="justify-content:space-between">
            <select class="stat-inline-select" data-key="Armor" title="Armor class" style="max-width:110px">
              <option value="" ${!curArmor ? 'selected' : ''}>(default)</option>
              ${profile.armorTypes.map((a) => `<option value="${a}" ${curArmor.toLowerCase() === a ? 'selected' : ''}>${a}</option>`).join('')}
            </select>
            <span class="stat-sub">${telemetry.hpPer100Cr}/100cr</span>
          </div>
        </div>

        <div class="stat-box editable-stat ${isKeyModified(isBuilding ? 'Power' : 'Speed') || isKeyModified('TechLevel') ? 'is-modified' : ''}">
          <div class="stat-label">${isBuilding ? 'Power Grid & Tech' : 'Speed & Tech Level'}</div>
          <div class="stat-dual-row">
            <div class="stat-inline-row">
              <span class="stat-inline-prefix" style="font-size:11px">${isBuilding ? '⚡' : 'Spd'}</span>
              <input type="number" class="stat-inline-input ${isBuilding ? (telemetry.power >= 0 ? 'green' : 'red') : 'blue'}" data-key="${isBuilding ? 'Power' : 'Speed'}" value="${escapeHtml(isBuilding ? curPower : curSpeed)}" step="${isBuilding ? 10 : 1}" ${isBuilding ? '' : 'min="0" max="60"'} placeholder="0" />
            </div>
            <div class="stat-inline-row" title="TechLevel (-1 = unbuildable, 1-10 = skirmish tier)">
              <span class="stat-inline-prefix" style="font-size:11px">T</span>
              <input type="number" class="stat-inline-input" data-key="TechLevel" value="${escapeHtml(curTech)}" min="-1" max="15" step="1" placeholder="-1" />
            </div>
          </div>
          <div class="stat-sub">${isBuilding ? (telemetry.power > 0 ? `${telemetry.powerPer100Cr} pwr/100cr` : 'Power drain') : `Tech tier ${obj.techLevel} · ROT ${ctx.mergedView.getValue(obj.code, 'ROT') ?? '—'}`}</div>
        </div>

        <div class="stat-box editable-stat ${isKeyModified(heroWeaponKey) ? 'is-modified' : ''}">
          <div class="stat-label">Firepower · ${heroWeaponKey}</div>
          <div class="stat-inline-row" style="justify-content:space-between">
            <span class="stat-value" style="font-size:15px;margin:0;color:#f87171;white-space:nowrap">${telemetry.maxDps > 0 ? `${telemetry.maxDps} DPS` : 'None'}</span>
            <span class="stat-sub">${telemetry.dpsPer100Cr > 0 ? `${telemetry.dpsPer100Cr}/100cr` : 'Utility'}</span>
          </div>
          <select class="stat-inline-select" data-key="${heroWeaponKey}" title="${heroWeaponKey} weapon">
            <option value="" ${!curPrimary ? 'selected' : ''}>(no weapon)</option>
            ${Array.from(priOpts).map((w) => `<option value="${escapeHtml(w)}" ${curPrimary.toLowerCase() === w.toLowerCase() ? 'selected' : ''}>${escapeHtml(w)}</option>`).join('')}
          </select>
        </div>
      </div>

      ${
        telemetry.primary || telemetry.secondary || telemetry.elitePrimary
          ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;margin-top:6px">
              ${telemetry.primary ? renderWeaponCard('Primary Weapon', telemetry.primary, profile, heroWeaponKey, weaponNames) : ''}
              ${telemetry.secondary ? renderWeaponCard('Secondary Weapon', telemetry.secondary, profile, 'Secondary', weaponNames) : ''}
              ${
                telemetry.elitePrimary
                  ? renderWeaponCard(
                      '★ Elite Primary',
                      telemetry.elitePrimary,
                      profile,
                      profile.engine === 'ts'
                        ? 'Elite'
                        : ctx.mergedView.getValue(obj.code, 'ElitePrimary')
                          ? 'ElitePrimary'
                          : 'EliteWeapon1',
                      weaponNames
                    )
                  : ''
              }
            </div>`
          : ''
      }
    </div>

    <!-- Detail Sub-Tabs (No Endless Scrolling!) -->
    <div class="detail-subtabs">
      <button type="button" class="detail-subtab ${detailTab === 'quick' ? 'active' : ''}" data-detail-tab="quick">
        ⚡ Core &amp; Combat <span class="tab-count">${coreKeys.length}</span>
      </button>
      <button type="button" class="detail-subtab ${detailTab === 'flags' ? 'active' : ''}" data-detail-tab="flags">
        🔧 Abilities &amp; Flags <span class="tab-count">${flagKeys.length}</span>
      </button>
      <button type="button" class="detail-subtab ${detailTab === 'visuals' ? 'active' : ''}" data-detail-tab="visuals">
        💥 Explosions &amp; Art
      </button>
      <button type="button" class="detail-subtab ${detailTab === 'raw' ? 'active' : ''}" data-detail-tab="raw">
        🧩 Raw INI <span class="tab-count">${extraKeys.length}</span>
      </button>
    </div>

    ${
      detailTab === 'quick'
        ? `<div class="panel">
            <div class="panel-title"><span>Core Build, Weapons &amp; ${isBuilding ? 'Base' : 'Mobility'}</span></div>
            <div class="field-grid">
              ${coreKeys
                .map((key) =>
                  renderFieldControl(
                    obj,
                    key,
                    keyMeta[key],
                    ctx.mergedView.getEntry(obj.code, key),
                    isKeyModified(key),
                    weaponNames,
                    profile,
                    ctx,
                    animListOptions
                  )
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    ${
      detailTab === 'flags'
        ? `<div class="panel">
            <div class="panel-title"><span>Abilities, Traits &amp; Behavior Flags</span></div>
            <div class="flag-grid">
              ${flagKeys
                .map((key) => {
                  const meta = keyMeta[key];
                  const entry = ctx.mergedView.getEntry(obj.code, key);
                  const val = entry ? entry.value : '';
                  const on = parseBool(val, false);
                  const hasVal = val !== '';
                  const mod = isKeyModified(key);
                  return `
                    <div class="flag-item ${mod ? 'is-modified' : ''}" title="${escapeHtml(meta.desc)}">
                      <div class="flag-item-text">
                        <div class="field-label">${key}</div>
                        <div class="flag-item-desc">${escapeHtml(meta.desc)}</div>
                      </div>
                      <button type="button" class="toggle-btn ${on ? 'on' : 'off'}" data-bool-key="${key}" data-bool-val="${on ? 'yes' : 'no'}">
                        ${hasVal ? (on ? 'YES' : 'NO') : 'def'}
                      </button>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>`
        : ''
    }

    ${
      detailTab === 'visuals'
        ? `${
            profile.engine === 'ra1' && primaryWhName
              ? `<div class="panel">
                  <div class="panel-title">
                    <span>💥 Primary Weapon Explosion Image ([${escapeHtml(primaryWhName)}] → Explosion)</span>
                    <button class="btn btn-sm" data-jump-weapon="${escapeHtml(telemetry.primary.name)}">Open Weapon →</button>
                  </div>
                  <div class="explosion-strip">
                    ${(EXPLOSION_PRESETS.ra1 || [])
                      .map(
                        (p) => `
                        <button type="button" class="explosion-card ${String(ra1WhExpVal).trim() === p.value ? 'active' : ''}" data-unit-wh="${escapeHtml(primaryWhName)}" data-unit-wh-exp="${escapeHtml(p.value)}" title="${escapeHtml(p.desc)}">
                          ${animImgHtml(ctx, p.preview, 'explosion-thumb')}
                          <div>
                            <div class="explosion-card-title">${escapeHtml(p.value)} — ${escapeHtml(p.label)}</div>
                            <div class="explosion-card-sub">${escapeHtml(p.desc)}</div>
                          </div>
                        </button>`
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }
          <div class="panel">
            <div class="panel-title"><span>Explosions, Debris &amp; Artwork</span></div>
            <div class="field-grid">
              ${artKeys
                .map((key) =>
                  renderFieldControl(
                    obj,
                    key,
                    keyMeta[key],
                    ctx.mergedView.getEntry(obj.code, key),
                    isKeyModified(key),
                    weaponNames,
                    profile,
                    ctx,
                    animListOptions
                  )
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    ${
      detailTab === 'raw'
        ? `${
            extraKeys.length
              ? `<div class="panel">
                  <div class="panel-title"><span>Additional Raw INI Properties (${extraKeys.length} keys)</span></div>
                  <div class="field-grid">
                    ${extraKeys
                      .map(
                        (entry) => `
                        <div class="field-item ${isKeyModified(entry.key) ? 'is-modified' : ''}">
                          <div class="field-label-row">
                            <span class="field-label">${escapeHtml(entry.key)}</span>
                          </div>
                          <input type="text" data-key="${escapeHtml(entry.key)}" value="${escapeHtml(entry.value)}" />
                        </div>
                      `
                      )
                      .join('')}
                  </div>
                </div>`
              : '<div class="panel" style="color:var(--text-muted)">No extra unmapped keys in this section.</div>'
          }
          <div class="panel">
            <div class="panel-title"><span>Add Custom INI Property</span></div>
            <div class="inline-flex" style="flex-wrap:wrap">
              <input type="text" id="add-key-name" placeholder="Key (e.g. SelfHealing, ImmuneToPsionics)" style="width:240px" />
              <input type="text" id="add-key-val" placeholder="Value (e.g. yes, 8)" style="width:180px" />
              <button class="btn btn-accent btn-sm" id="btn-add-key">Add / Set Key</button>
            </div>
          </div>`
        : ''
    }
  `;
}

function hasAnyKey(sec, keys) {
  if (!sec) return false;
  return keys.some((k) => sec.entries.has(k.toLowerCase()));
}

function renderWeaponCard(label, w, profile, weaponKey, weaponNames = []) {
  // Show key armor classes compactly (5 for RA1, top 5 representative for RA2/YR with tooltip)
  const displayArmors =
    profile.engine === 'ra1'
      ? profile.armorTypes
      : ['none', 'light', 'medium', 'heavy', 'concrete'];

  const opts = new Set(weaponNames);
  if (w.name) opts.add(w.name);

  return `
    <div class="weapon-card">
      <div class="weapon-card-header" style="gap:8px">
        <div style="flex:1;min-width:0">
          <div class="inline-flex" style="gap:5px">
            <span class="stat-label">${label}</span>
            ${w.aa ? '<span class="tag tag-allies">AA</span>' : ''}
            ${w.asw ? '<span class="tag tag-both">ASW</span>' : ''}
          </div>
          ${
            weaponKey
              ? `<select data-key="${escapeHtml(weaponKey)}" style="width:100%;margin-top:3px;font-family:var(--font-mono);font-weight:700;padding:4px 7px" title="Change ${label}">
                  <option value="">(none)</option>
                  ${Array.from(opts)
                    .map((opt) => `<option value="${escapeHtml(opt)}" ${w.name.toLowerCase() === opt.toLowerCase() ? 'selected' : ''}>${escapeHtml(opt)}</option>`)
                    .join('')}
                </select>`
              : `<div style="font-weight:700;font-family:var(--font-mono)">${escapeHtml(w.name)}</div>`
          }
        </div>
        <button class="btn btn-sm" data-jump-weapon="${escapeHtml(w.name)}" style="align-self:flex-end">Edit Weapon →</button>
      </div>
      <div style="font-size:11.5px;color:var(--text-dim);font-family:var(--font-mono)">
        Dmg <b>${w.damage}</b>${w.burst > 1 ? ` ×${w.burst}` : ''} · ROF <b>${w.rof}</b> (${w.shotsPerSec}/s) · Rng <b>${w.range}</b> · WH <b>${escapeHtml(w.warheadName)}</b>
      </div>
      <div class="armor-bars">
        ${displayArmors
          .map(
            (a) => `
          <div class="armor-bar-item" title="Effective DPS vs ${profile.armorLabels[a] || a}">
            <div class="a-name">${a}</div>
            <div class="a-val">${Math.abs(w.dpsByArmor[a] ?? 0)}</div>
            <div class="a-pct">${Math.round((w.verses[a] ?? 1) * 100)}%</div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderFieldControl(obj, key, meta, entry, modified, weaponNames, profile, ctx, animListOptions = []) {
  const val = entry ? entry.value : '';
  const sourceBadge =
    entry && profile.overlayFile && entry.source === profile.overlayFile
      ? `<span class="tag tag-aftermath" title="Value comes from ${escapeHtml(profile.overlayFile)}">${profile.id === 'ts' ? 'FS' : 'AM'}</span>`
      : '';

  if (meta.type === 'explosion') {
    const presets = EXPLOSION_PRESETS[profile.id] || EXPLOSION_PRESETS[profile.engine] || [];
    const currentAnims = val.split(',').map((s) => s.trim()).filter(Boolean);
    const dlId = `anim-datalist-${obj.code}-${key}`;
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}" style="grid-column:1 / -1">
        <div class="field-label-row">
          <span class="field-label">💥 ${key}</span>
          ${sourceBadge}
        </div>
        <input type="text" class="mono-input" data-key="${key}" list="${escapeHtml(dlId)}" value="${escapeHtml(val)}" placeholder="e.g. TWLT070,S_BANG48 or NUKEANIM" />
        ${
          animListOptions.length
            ? `<datalist id="${escapeHtml(dlId)}">${animListOptions.map((a) => `<option value="${escapeHtml(a)}"></option>`).join('')}</datalist>`
            : ''
        }
        ${
          currentAnims.length
            ? `<div class="explosion-preview-row">
                ${currentAnims
                  .slice(0, 6)
                  .map(
                    (a) => `<span class="explosion-badge">${animImgHtml(ctx, a, 'explosion-thumb-sm')}<span>${escapeHtml(a)}</span></span>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        ${
          presets.length
            ? `<div class="explosion-strip">
                ${presets
                  .map(
                    (p) => `
                    <button type="button" class="explosion-card ${val.trim().toUpperCase() === p.value.toUpperCase() ? 'active' : ''}" data-exp-key="${key}" data-exp-val="${escapeHtml(p.value)}" title="${escapeHtml(p.desc)}">
                      ${animImgHtml(ctx, p.preview, 'explosion-thumb')}
                      <div>
                        <div class="explosion-card-title">${escapeHtml(p.label)}</div>
                        <div class="explosion-card-sub">${escapeHtml(p.preview || 'None')}</div>
                      </div>
                    </button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div class="field-desc">${escapeHtml(meta.desc)}</div>
      </div>
    `;
  }

  if (meta.type === 'owner') {
    const parsed = parseOwner(val, profile);
    const s1 = profile.sideLabels?.allies || 'Allies';
    const s2 = profile.sideLabels?.soviet || 'Soviet';
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}" style="${profile.engine === 'ra2' || profile.engine === 'yr' ? 'grid-column:span 2' : ''}">
        <div class="field-label-row">
          <span class="field-label">${key}</span>
          ${sourceBadge}
        </div>
        <div class="owner-picker" data-owner-picker="${obj.code}">
          <button type="button" class="owner-toggle allies ${parsed.allies ? 'active' : ''}" data-owner-bit="allies">${escapeHtml(s1)}</button>
          <button type="button" class="owner-toggle soviet ${parsed.soviet ? 'active' : ''}" data-owner-bit="soviet">${escapeHtml(s2)}</button>
          ${profile.hasYuri ? `<button type="button" class="owner-toggle yuri ${parsed.yuri ? 'active' : ''}" data-owner-bit="yuri">Yuri</button>` : ''}
        </div>
        ${profile.engine === 'ra2' || profile.engine === 'yr' ? `<input type="text" class="mono-input" data-key="${key}" value="${escapeHtml(val)}" placeholder="Country list..." style="margin-top:4px;font-size:11px" />` : ''}
        <div class="field-desc">${escapeHtml(meta.desc)}</div>
      </div>
    `;
  }

  if (meta.type === 'houses') {
    const curSet = new Set(
      val
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}">
        <div class="field-label-row">
          <span class="field-label">${key}</span>
        </div>
        <input type="text" class="mono-input" data-key="${key}" value="${escapeHtml(val)}" placeholder="(all countries in Owner)" />
        <details style="margin-top:2px">
          <summary style="cursor:pointer;font-size:11px;color:var(--text-dim)">Pick countries (${curSet.size} selected)</summary>
          <div class="prereq-chips" style="margin-top:6px">
            ${profile.countries
              .map((c) => {
                const label = profile.countryDisplay[c] || c;
                return `<button type="button" class="prereq-chip ${curSet.has(c.toLowerCase()) ? 'active' : ''}" data-house-key="${key}" data-house-val="${c}" title="${escapeHtml(label)}">${escapeHtml(label)}</button>`;
              })
              .join('')}
          </div>
        </details>
      </div>
    `;
  }

  if (meta.type === 'prereq') {
    const currentSet = new Set(
      val
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    );
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}" style="grid-column:span 2">
        <div class="field-label-row">
          <span class="field-label">${key}</span>
          ${sourceBadge}
        </div>
        <input type="text" class="mono-input" data-key="${key}" value="${escapeHtml(val)}" placeholder="e.g. ${profile.commonPrereqs.slice(0, 2).join(',')}" />
        <details style="margin-top:2px">
          <summary style="cursor:pointer;font-size:11px;color:var(--text-dim)">Quick-pick prerequisite buildings (${currentSet.size} active)</summary>
          <div class="prereq-chips" style="margin-top:6px">
            ${profile.commonPrereqs
              .map(
                (b) =>
                  `<button type="button" class="prereq-chip ${currentSet.has(b) ? 'active' : ''}" data-prereq-toggle="${b}" title="${escapeHtml(getFriendlyName(b))}">${b}</button>`
              )
              .join('')}
          </div>
        </details>
      </div>
    `;
  }

  if (meta.type === 'bool') {
    const on = parseBool(val, false);
    const hasVal = val !== '';
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}">
        <div class="bool-row">
          <span class="field-label">${key}</span>
          <div class="inline-flex">
            ${sourceBadge}
            <button type="button" class="toggle-btn ${on ? 'on' : 'off'}" data-bool-key="${key}" data-bool-val="${on ? 'yes' : 'no'}">
              ${hasVal ? (on ? 'YES' : 'NO') : 'default'}
            </button>
          </div>
        </div>
        <div class="field-desc">${escapeHtml(meta.desc)}</div>
      </div>
    `;
  }

  if (meta.type === 'select') {
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}">
        <div class="field-label-row">
          <span class="field-label">${key}</span>
          ${sourceBadge}
        </div>
        <select data-key="${key}">
          <option value="" ${!val ? 'selected' : ''}>(default)</option>
          ${meta.options
            .map((opt) => `<option value="${opt}" ${val.toLowerCase() === opt.toLowerCase() ? 'selected' : ''}>${opt}</option>`)
            .join('')}
        </select>
        <div class="field-desc">${escapeHtml(meta.desc)}</div>
      </div>
    `;
  }

  if (meta.type === 'weapon') {
    const opts = new Set(weaponNames);
    if (val) opts.add(val);
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}">
        <div class="field-label-row">
          <span class="field-label">${key}</span>
          ${sourceBadge}
        </div>
        <select data-key="${key}">
          <option value="" ${!val ? 'selected' : ''}>(none)</option>
          ${Array.from(opts)
            .map((w) => `<option value="${escapeHtml(w)}" ${val.toLowerCase() === w.toLowerCase() ? 'selected' : ''}>${escapeHtml(w)}</option>`)
            .join('')}
        </select>
        <div class="field-desc">${escapeHtml(meta.desc)}</div>
      </div>
    `;
  }

  if (meta.type === 'number') {
    return `
      <div class="field-item ${modified ? 'is-modified' : ''}">
        <div class="field-label-row">
          <span class="field-label">${key}</span>
          ${sourceBadge}
        </div>
        <input type="number" data-key="${key}" value="${escapeHtml(val)}" ${meta.min !== undefined ? `min="${meta.min}"` : ''} ${meta.max !== undefined ? `max="${meta.max}"` : ''} step="${meta.step || 1}" placeholder="(default)" />
        <div class="field-desc">${escapeHtml(meta.desc)}</div>
      </div>
    `;
  }

  return `
    <div class="field-item ${modified ? 'is-modified' : ''}">
      <div class="field-label-row">
        <span class="field-label">${key}</span>
        ${sourceBadge}
      </div>
      <input type="text" data-key="${key}" value="${escapeHtml(val)}" placeholder="(default)" />
      <div class="field-desc">${escapeHtml(meta.desc)}</div>
    </div>
  `;
}

function wireObjectDetailEvents(container, obj, ctx) {
  const detail = container.querySelector('#unit-detail');
  const profile = ctx.profile;

  detail.querySelectorAll('[data-detail-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.uiState.units.detailTab = btn.dataset.detailTab;
      ctx.preserveScroll(() => renderUnitsView(container, ctx), { resetDetail: true });
    });
  });

  detail.querySelectorAll('[data-unit-wh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.setField(btn.dataset.unitWh, 'Explosion', btn.dataset.unitWhExp);
      ctx.toast(`Updated [${btn.dataset.unitWh}] Explosion=${btn.dataset.unitWhExp}`);
    });
  });

  detail.querySelectorAll('[data-key]').forEach((el) => {
    el.addEventListener('change', (e) => {
      ctx.setField(obj.code, el.dataset.key, e.target.value.trim());
    });
  });

  detail.querySelectorAll('[data-exp-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.setField(obj.code, btn.dataset.expKey, btn.dataset.expVal);
      ctx.toast(`Updated [${obj.code}] ${btn.dataset.expKey}`);
    });
  });

  detail.querySelectorAll('[data-bool-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.boolVal === 'yes' ? 'no' : 'yes';
      ctx.setField(obj.code, btn.dataset.boolKey, next);
    });
  });

  detail.querySelectorAll('[data-owner-bit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cur = parseOwner(ctx.mergedView.getValue(obj.code, 'Owner'), profile);
      const allies = btn.dataset.ownerBit === 'allies' ? !cur.allies : cur.allies;
      const soviet = btn.dataset.ownerBit === 'soviet' ? !cur.soviet : cur.soviet;
      const yuri = btn.dataset.ownerBit === 'yuri' ? !cur.yuri : cur.yuri;
      ctx.setField(obj.code, 'Owner', formatOwner(allies, soviet, yuri, profile));
    });
  });

  detail.querySelectorAll('[data-house-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.houseKey;
      const house = btn.dataset.houseVal;
      const curStr = ctx.mergedView.getValue(obj.code, key) || '';
      const list = curStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const idx = list.findIndex((h) => h.toLowerCase() === house.toLowerCase());
      if (idx >= 0) list.splice(idx, 1);
      else list.push(house);
      ctx.setField(obj.code, key, list.join(','));
    });
  });

  detail.querySelectorAll('[data-prereq-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = profile.engine === 'ra1' ? btn.dataset.prereqToggle.toLowerCase() : btn.dataset.prereqToggle;
      const curStr = ctx.mergedView.getValue(obj.code, 'Prerequisite') || '';
      const list = curStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const idx = list.findIndex((p) => p.toLowerCase() === code.toLowerCase());
      if (idx >= 0) list.splice(idx, 1);
      else list.push(code);
      ctx.setField(obj.code, 'Prerequisite', list.join(','));
    });
  });

  detail.querySelector('#btn-quick-half-cost')?.addEventListener('click', () => {
    const curCost = Number(ctx.mergedView.getValue(obj.code, 'Cost') || 0);
    if (curCost > 0) {
      const next = Math.max(5, Math.round((curCost * 0.5) / 5) * 5);
      ctx.setField(obj.code, 'Cost', String(next));
      ctx.toast(`${obj.name} cost lowered to $${next}`);
    }
  });

  detail.querySelector('#btn-quick-cross-side')?.addEventListener('click', () => {
    const allOwner = formatOwner(true, true, profile.hasYuri, profile);
    ctx.applyBatch(
      [
        { section: obj.code, key: 'Owner', value: allOwner },
        ...(profile.engine !== 'ra1' ? [{ section: obj.code, key: 'RequiredHouses', value: '' }] : []),
      ],
      `${obj.name} is now buildable by all factions`
    );
  });

  detail.querySelector('#btn-unlock-country')?.addEventListener('click', () => {
    ctx.setField(obj.code, 'RequiredHouses', '');
    ctx.toast(`Unlocked ${obj.name} for all countries on its side`);
  });

  detail.querySelector('#btn-reset-section')?.addEventListener('click', () => {
    ctx.revertSection(obj.code);
  });

  detail.querySelectorAll('[data-jump-weapon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.uiState.weapons.selected = btn.dataset.jumpWeapon;
      ctx.switchTab('weapons');
    });
  });

  detail.querySelector('#btn-add-key')?.addEventListener('click', () => {
    const k = detail.querySelector('#add-key-name').value.trim();
    const v = detail.querySelector('#add-key-val').value.trim();
    if (!k) return;
    ctx.setField(obj.code, k, v);
    ctx.toast(`Set [${obj.code}] ${k}=${v}`);
  });
}
