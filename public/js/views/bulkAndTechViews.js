import { CATEGORIES, getFriendlyName } from '../ra1Catalog.js';
import { previewBulkChanges, buildTechTree } from '../ra1Logic.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cameoImgHtml(ctx, code, cls = 'cameo-mini') {
  if (!ctx.mixReady) return '';
  const url = `/api/games/${encodeURIComponent(ctx.profile.id)}/cameo/${encodeURIComponent(code)}.png`;
  return `<img class="${cls}" src="${url}" alt="${escapeHtml(code)}" loading="lazy" onerror="this.style.display='none'" />`;
}

export function renderBulkView(container, ctx) {
  const ui = ctx.uiState.bulk;
  const profile = ctx.profile;
  const preview = previewBulkChanges(ctx.mergedView, ui, profile);
  const isOwnerField = ui.field === 'Owner';

  const s1 = profile.sideLabels?.allies || 'Allies';
  const s2 = profile.sideLabels?.soviet || 'Soviet';

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Side Bulk Editor (${escapeHtml(profile.shortName)})</h2>
        <p class="view-subtitle">
          Batch-adjust costs, hit points, speed, power, tech level, or faction ownership across an entire side and category.
        </p>
      </div>
      <div class="btn-group">
        <button class="btn btn-sm" data-quick="allies_cheaper">${escapeHtml(s1)} -20% Cost</button>
        <button class="btn btn-sm" data-quick="soviet_cheaper">${escapeHtml(s2)} -20% Cost</button>
        ${profile.hasYuri ? '<button class="btn btn-sm" data-quick="yuri_cheaper">Yuri -20% Cost</button>' : ''}
        <button class="btn btn-sm" data-quick="tanks_tougher">Vehicles +50% HP</button>
        <button class="btn btn-sm" data-quick="unlock_cross">Share All Tech</button>
      </div>
    </div>

    <div class="bulk-grid">
      <div class="panel">
        <div class="panel-title"><span>1. Target Selection</span></div>
        <div style="display:flex;flex-direction:column;gap:12px">
          <div>
            <label class="stat-label" style="display:block;margin-bottom:4px">Target Side</label>
            <select id="bulk-side" style="width:100%">
              <option value="allies" ${ui.sideFilter === 'allies' ? 'selected' : ''}>${escapeHtml(s1)} (includes shared)</option>
              <option value="allies_only" ${ui.sideFilter === 'allies_only' ? 'selected' : ''}>${escapeHtml(s1)} Exclusive Only</option>
              <option value="soviet" ${ui.sideFilter === 'soviet' ? 'selected' : ''}>${escapeHtml(s2)} (includes shared)</option>
              <option value="soviet_only" ${ui.sideFilter === 'soviet_only' ? 'selected' : ''}>${escapeHtml(s2)} Exclusive Only</option>
              ${
                profile.hasYuri
                  ? `<option value="yuri" ${ui.sideFilter === 'yuri' ? 'selected' : ''}>Yuri (includes shared)</option>
                     <option value="yuri_only" ${ui.sideFilter === 'yuri_only' ? 'selected' : ''}>Yuri Exclusive Only</option>`
                  : ''
              }
              <option value="both" ${ui.sideFilter === 'both' ? 'selected' : ''}>Shared Only</option>
              <option value="all" ${ui.sideFilter === 'all' ? 'selected' : ''}>All Sides</option>
            </select>
          </div>

          <div>
            <label class="stat-label" style="display:block;margin-bottom:5px">Categories</label>
            <div class="filter-row">
              ${Object.values(CATEGORIES)
                .map((c) => {
                  const active = ui.categories.includes(c.id);
                  return `<button type="button" class="chip ${active ? 'active' : ''}" data-bulk-cat="${c.id}">${c.icon} ${c.label}</button>`;
                })
                .join('')}
            </div>
          </div>

          <label class="inline-flex" style="font-size:12px;cursor:pointer">
            <input type="checkbox" id="bulk-buildable" ${ui.buildableOnly ? 'checked' : ''} />
            <span>Buildable objects only (skip TechLevel = -1)</span>
          </label>

          <hr style="border:none;border-top:1px solid var(--border);margin:2px 0" />
          <div class="panel-title" style="margin-bottom:0"><span>2. Modification Rule</span></div>

          <div>
            <label class="stat-label" style="display:block;margin-bottom:4px">Attribute to Change</label>
            <select id="bulk-field" style="width:100%">
              <option value="Cost" ${ui.field === 'Cost' ? 'selected' : ''}>Cost (Credits)</option>
              ${profile.engine === 'ra2' || profile.engine === 'yr' ? `<option value="Soylent" ${ui.field === 'Soylent' ? 'selected' : ''}>Soylent (Refund / Grinder Value)</option>` : ''}
              <option value="Strength" ${ui.field === 'Strength' ? 'selected' : ''}>Strength (Hit Points)</option>
              <option value="Speed" ${ui.field === 'Speed' ? 'selected' : ''}>Speed (Movement)</option>
              <option value="Sight" ${ui.field === 'Sight' ? 'selected' : ''}>Sight Range (Cells)</option>
              <option value="Power" ${ui.field === 'Power' ? 'selected' : ''}>Power Output / Drain</option>
              <option value="TechLevel" ${ui.field === 'TechLevel' ? 'selected' : ''}>TechLevel</option>
              <option value="Points" ${ui.field === 'Points' ? 'selected' : ''}>Score Points</option>
              <option value="Owner" ${ui.field === 'Owner' ? 'selected' : ''}>Owner (Faction Access)</option>
            </select>
          </div>

          ${
            isOwnerField
              ? `
                <div>
                  <label class="stat-label" style="display:block;margin-bottom:4px">Ownership Action</label>
                  <select id="bulk-mode" style="width:100%">
                    <option value="add_owner" ${ui.mode === 'add_owner' ? 'selected' : ''}>Grant access to side</option>
                    <option value="remove_owner" ${ui.mode === 'remove_owner' ? 'selected' : ''}>Revoke access from side</option>
                    <option value="set" ${ui.mode === 'set' ? 'selected' : ''}>Set exact Owner value</option>
                  </select>
                </div>
                <div>
                  <label class="stat-label" style="display:block;margin-bottom:4px">Side Value</label>
                  <select id="bulk-amount" style="width:100%">
                    <option value="both" ${ui.amount === 'both' ? 'selected' : ''}>All Factions</option>
                    <option value="allies" ${ui.amount === 'allies' ? 'selected' : ''}>Allies</option>
                    <option value="soviet" ${ui.amount === 'soviet' ? 'selected' : ''}>Soviet</option>
                    ${profile.hasYuri ? `<option value="yuri" ${ui.amount === 'yuri' ? 'selected' : ''}>Yuri</option>` : ''}
                  </select>
                </div>
              `
              : `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                  <div>
                    <label class="stat-label" style="display:block;margin-bottom:4px">Operation</label>
                    <select id="bulk-mode" style="width:100%">
                      <option value="percent" ${ui.mode === 'percent' ? 'selected' : ''}>% Percentage</option>
                      <option value="flat" ${ui.mode === 'flat' ? 'selected' : ''}>Flat (+/-)</option>
                      <option value="set" ${ui.mode === 'set' ? 'selected' : ''}>Set Exact Value</option>
                    </select>
                  </div>
                  <div>
                    <label class="stat-label" style="display:block;margin-bottom:4px">${ui.mode === 'percent' ? 'Percent (%)' : 'Amount'}</label>
                    <input type="number" id="bulk-amount" value="${escapeHtml(ui.amount)}" step="${ui.mode === 'percent' ? 5 : 10}" style="width:100%" />
                  </div>
                </div>
                ${
                  ui.field === 'Cost' || ui.field === 'Soylent'
                    ? `<div>
                        <label class="stat-label" style="display:block;margin-bottom:4px">Round Cost to Nearest</label>
                        <select id="bulk-round" style="width:100%">
                          <option value="1" ${ui.roundTo === 1 ? 'selected' : ''}>Exact (1 credit)</option>
                          <option value="5" ${ui.roundTo === 5 ? 'selected' : ''}>Nearest 5 credits</option>
                          <option value="10" ${ui.roundTo === 10 ? 'selected' : ''}>Nearest 10 credits</option>
                          <option value="25" ${ui.roundTo === 25 ? 'selected' : ''}>Nearest 25 credits</option>
                          <option value="50" ${ui.roundTo === 50 ? 'selected' : ''}>Nearest 50 credits</option>
                        </select>
                      </div>`
                    : ''
                }
              `
          }

          <button class="btn btn-primary" id="btn-apply-bulk" ${preview.length === 0 ? 'disabled' : ''} style="justify-content:center;padding:10px">
            Apply to ${preview.length} Object${preview.length === 1 ? '' : 's'} (${escapeHtml(ctx.getWriteDoc()?.filename || '')})
          </button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title">
          <span>3. Live Change Preview (${preview.length} affected)</span>
          <span style="font-size:11px;color:var(--text-dim);text-transform:none">Writes to in-memory mod (${escapeHtml(ctx.getWriteDoc()?.filename || '')})</span>
        </div>
        ${
          preview.length === 0
            ? '<div style="padding:30px;text-align:center;color:var(--text-muted)">No objects would change with the current filter and rule.</div>'
            : `
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Object</th>
                      <th>Code</th>
                      <th>Side</th>
                      <th>Field</th>
                      <th>Current</th>
                      <th>New Value</th>
                      <th>Delta</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${preview
                      .map((p) => {
                        const deltaStr =
                          p.delta !== undefined
                            ? `<span class="${p.delta >= 0 ? 'delta-pos' : 'delta-neg'}">${p.delta > 0 ? '+' : ''}${p.delta}</span>`
                            : '—';
                        return `
                          <tr>
                            <td><div class="inline-flex">${cameoImgHtml(ctx, p.code, 'cameo-mini')}<b>${escapeHtml(p.name)}</b></div></td>
                            <td><code>${escapeHtml(p.code)}</code></td>
                            <td><span class="tag tag-${p.side}">${p.side}</span></td>
                            <td><code>${escapeHtml(p.field)}</code></td>
                            <td style="font-family:var(--font-mono);color:var(--text-dim);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.oldValue)}</td>
                            <td style="font-family:var(--font-mono);font-weight:700;color:var(--eva-amber);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.newValue)}</td>
                            <td>${deltaStr}</td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
        }
      </div>
    </div>
  `;

  const rerenderBulk = () => ctx.preserveScroll(() => renderBulkView(container, ctx));

  container.querySelector('#bulk-side').addEventListener('change', (e) => {
    ui.sideFilter = e.target.value;
    rerenderBulk();
  });

  container.querySelectorAll('[data-bulk-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.bulkCat;
      const idx = ui.categories.indexOf(cat);
      if (idx >= 0) ui.categories.splice(idx, 1);
      else ui.categories.push(cat);
      rerenderBulk();
    });
  });

  container.querySelector('#bulk-buildable').addEventListener('change', (e) => {
    ui.buildableOnly = e.target.checked;
    rerenderBulk();
  });

  container.querySelector('#bulk-field').addEventListener('change', (e) => {
    ui.field = e.target.value;
    if (ui.field === 'Owner') {
      ui.mode = 'add_owner';
      ui.amount = 'both';
    } else if (!['percent', 'flat', 'set'].includes(ui.mode)) {
      ui.mode = 'percent';
      ui.amount = -20;
    }
    rerenderBulk();
  });

  container.querySelector('#bulk-mode').addEventListener('change', (e) => {
    ui.mode = e.target.value;
    rerenderBulk();
  });

  container.querySelector('#bulk-amount').addEventListener('input', (e) => {
    ui.amount = ui.field === 'Owner' ? e.target.value : Number(e.target.value);
    rerenderBulk();
    const el = container.querySelector('#bulk-amount');
    if (el && el.tagName === 'INPUT') el.focus();
  });

  container.querySelector('#bulk-round')?.addEventListener('change', (e) => {
    ui.roundTo = Number(e.target.value);
    rerenderBulk();
  });

  container.querySelectorAll('[data-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.quick;
      if (q === 'allies_cheaper') {
        Object.assign(ui, {
          sideFilter: 'allies_only',
          categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
          field: 'Cost',
          mode: 'percent',
          amount: -20,
          roundTo: 10,
        });
      } else if (q === 'soviet_cheaper') {
        Object.assign(ui, {
          sideFilter: 'soviet_only',
          categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
          field: 'Cost',
          mode: 'percent',
          amount: -20,
          roundTo: 10,
        });
      } else if (q === 'yuri_cheaper') {
        Object.assign(ui, {
          sideFilter: 'yuri_only',
          categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
          field: 'Cost',
          mode: 'percent',
          amount: -20,
          roundTo: 10,
        });
      } else if (q === 'tanks_tougher') {
        Object.assign(ui, {
          sideFilter: 'all',
          categories: ['vehicles'],
          field: 'Strength',
          mode: 'percent',
          amount: 50,
        });
      } else if (q === 'unlock_cross') {
        Object.assign(ui, {
          sideFilter: 'all',
          categories: ['vehicles', 'ships', 'infantry', 'aircraft', 'buildings', 'defenses'],
          field: 'Owner',
          mode: 'add_owner',
          amount: 'both',
        });
      }
      renderBulkView(container, ctx);
    });
  });

  container.querySelector('#btn-apply-bulk').addEventListener('click', () => {
    if (!preview.length) return;
    const ops = [];
    for (const p of preview) {
      ops.push({ section: p.code, key: p.field, value: p.newValue });
      if (p.clearRequiredHouses) {
        ops.push({ section: p.code, key: 'RequiredHouses', value: '' });
      }
    }
    ctx.applyBatch(ops, `Bulk updated ${preview.length} objects (${ui.field})`);
  });
}

export function renderTechTreeView(container, ctx) {
  const ui = ctx.uiState.techtree;
  const profile = ctx.profile;
  if (ui.side === 'yuri' && !profile.hasYuri) ui.side = 'allies';
  const { tiers, unlocks } = buildTechTree(ctx.mergedView, ui.side, profile);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Tech Tree &amp; Unlock Graph (${escapeHtml(profile.shortName)})</h2>
        <p class="view-subtitle">
          Buildable units and structures organized by TechLevel. Click any card to edit its cost, prerequisites, or stats.
        </p>
      </div>
      <div class="filter-row">
        <button class="chip ${ui.side === 'allies' ? 'active' : ''}" data-tt-side="allies">${escapeHtml(profile.sideLabels?.allies || 'Allies')}</button>
        <button class="chip chip-soviet ${ui.side === 'soviet' ? 'active' : ''}" data-tt-side="soviet">${escapeHtml(profile.sideLabels?.soviet || 'Soviet')}</button>
        ${profile.hasYuri ? `<button class="chip chip-yuri ${ui.side === 'yuri' ? 'active' : ''}" data-tt-side="yuri">Yuri</button>` : ''}
        <button class="chip ${ui.side === 'all' ? 'active' : ''}" data-tt-side="all">All Combined</button>
      </div>
    </div>

    <div class="tech-tiers">
      ${tiers
        .map(
          (t) => `
          <div class="tech-tier-row">
            <div class="tier-badge">TECH ${t.tier}</div>
            <div class="tier-cards">
              ${t.items
                .map((item) => {
                  const unlockedList = unlocks.get(item.code.toUpperCase()) || [];
                  return `
                    <div class="tech-node side-${item.owner.side}" data-jump-unit="${escapeHtml(item.code)}">
                      <div style="display:flex;gap:8px;align-items:center">
                        ${cameoImgHtml(ctx, item.code, 'cameo-tech')}
                        <div style="flex:1;min-width:0">
                          <div style="display:flex;justify-content:space-between;gap:6px">
                            <b style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(item.name)}</b>
                            <span class="cost-text" style="font-size:11px">$${item.cost}</span>
                          </div>
                          <div style="font-size:10.5px;color:var(--text-dim);font-family:var(--font-mono);margin-top:2px">
                            [${escapeHtml(item.code)}] · ${CATEGORIES[item.category]?.short || ''}
                          </div>
                        </div>
                      </div>
                      ${
                        item.prereqs.length
                          ? `<div style="font-size:10.5px;color:var(--text-muted);margin-top:4px">
                              Needs: ${item.prereqs.map((p) => `<code title="${escapeHtml(getFriendlyName(p))}">${escapeHtml(p)}</code>`).join(' ')}
                            </div>`
                          : ''
                      }
                      ${
                        unlockedList.length
                          ? `<div style="font-size:10px;color:#86efac;margin-top:3px">
                              Unlocks ${unlockedList.length} item${unlockedList.length === 1 ? '' : 's'}
                            </div>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
        )
        .join('')}
    </div>
  `;

  container.querySelectorAll('[data-tt-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.side = btn.dataset.ttSide;
      renderTechTreeView(container, ctx);
    });
  });

  container.querySelectorAll('[data-jump-unit]').forEach((node) => {
    node.addEventListener('click', () => {
      ctx.uiState.units.selected = node.dataset.jumpUnit;
      ctx.switchTab('units');
    });
  });
}
