import {
  getSection,
  getValue,
  parseBool,
  parseNumber,
  parsePercentOrFloat,
} from '../iniEngine.js';
import { DIFFICULTY_SECTIONS } from '../ra1Catalog.js';
import { indexMergedSections, parsePowerups } from '../ra1Logic.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CRATE_COLORS = [
  '#f59e0b', '#3b82f6', '#22c55e', '#ef4444', '#a855f7',
  '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#6366f1',
  '#14b8a6', '#eab308', '#f43f5e', '#8b5cf6', '#10b981',
  '#0ea5e9', '#d946ef',
];

export function renderCountriesView(container, ctx) {
  const profile = ctx.profile;
  const primaryName = profile.primaryFile;
  const rulesDoc = ctx.docs[primaryName];
  if (!rulesDoc) {
    container.innerHTML = `<div class="panel">Load ${escapeHtml(primaryName)} to edit country &amp; difficulty settings.</div>`;
    return;
  }

  const isRA2 = profile.engine === 'ra2' || profile.engine === 'yr';

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Countries &amp; Difficulty Multipliers (${escapeHtml(profile.shortName)})</h2>
        <p class="view-subtitle">
          Customize per-country multipliers (and starting Veteran units in RA2/YR!). Lower <b>Cost</b>, <b>Build</b>, and <b>ROF</b> multipliers mean cheaper &amp; faster!
        </p>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title"><span>Country Bonuses (${escapeHtml(primaryName)})</span></div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Country</th>
              <th>Side</th>
              ${profile.countryMultipliers.map((m) => `<th title="${escapeHtml(m.desc)}">${m.label}</th>`).join('')}
              <th>Reset</th>
            </tr>
          </thead>
          <tbody>
            ${profile.countries
              .filter((c) => getSection(rulesDoc, c))
              .map((country) => {
                const side = profile.countrySides[country] || 'allies';
                const label = profile.countryDisplay[country] || country;
                return `
                  <tr>
                    <td>
                      <b>${escapeHtml(label)}</b>
                      ${label !== country ? `<div style="font-size:10px;color:var(--text-muted)">[${country}]</div>` : ''}
                    </td>
                    <td><span class="tag tag-${side}">${side}</span></td>
                    ${profile.countryMultipliers
                      .map((m) => {
                        const raw = getValue(rulesDoc, country, m.key);
                        const displayVal = raw ?? '1.0';
                        const num = parseNumber(displayVal, 1.0);
                        const isBuff = m.higherIsBetter ? num > 1.0 : num < 1.0;
                        const isNerf = m.higherIsBetter ? num < 1.0 : num > 1.0;
                        const color = isBuff ? '#4ade80' : isNerf ? '#f87171' : 'var(--text-dim)';
                        const pctWidth = Math.min(100, Math.max(8, (num / 2.0) * 100));
                        return `
                          <td>
                            <input type="number" step="0.05" min="0.1" max="5" value="${escapeHtml(displayVal)}"
                              style="width:68px;color:${color};font-weight:${isBuff || isNerf ? '700' : '400'}"
                              data-rules-sec="${country}" data-rules-key="${m.key}" />
                            <div class="meter-track"><div class="meter-fill" style="width:${pctWidth}%;background:${color}"></div></div>
                          </td>
                        `;
                      })
                      .join('')}
                    <td><button class="btn btn-sm" data-reset-country="${country}">1.0</button></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>

    ${
      isRA2
        ? `
        <div class="panel">
          <div class="panel-title"><span>Starting Veteran Units by Country (RA2 / YR Bonus)</span></div>
          <p class="view-subtitle" style="margin-bottom:10px">
            Comma-separated unit codes (e.g. <code>E1,GHOST</code> or <code>MTNK,HTNK</code>) that automatically start as Veterans when built by that nation.
          </p>
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Country</th>
                  <th>VeteranInfantry</th>
                  <th>VeteranUnits</th>
                  <th>VeteranAircraft</th>
                </tr>
              </thead>
              <tbody>
                ${profile.countries
                  .filter((c) => getSection(rulesDoc, c))
                  .map((country) => {
                    const label = profile.countryDisplay[country] || country;
                    return `
                      <tr>
                        <td><b>${escapeHtml(label)}</b></td>
                        ${['VeteranInfantry', 'VeteranUnits', 'VeteranAircraft']
                          .map((k) => {
                            const val = getValue(rulesDoc, country, k) || '';
                            return `<td><input type="text" class="mono-input" style="width:100%" value="${escapeHtml(val)}" placeholder="e.g. E1,HTNK" data-rules-sec="${country}" data-rules-key="${k}" /></td>`;
                          })
                          .join('')}
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `
        : ''
    }

    <div class="panel">
      <div class="panel-title"><span>Difficulty Levels (Easy / Normal / Difficult)</span></div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Setting</th>
              ${DIFFICULTY_SECTIONS.map((d) => `<th>${d}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${[
              'Firepower', 'Groundspeed', 'Airspeed', 'Armor', 'ROF',
              'Cost', 'BuildTime', 'RepairDelay', 'BuildDelay',
              'BuildSlowdown', 'DestroyWalls', 'ContentScan',
            ]
              .map((key) => {
                const isBool = ['BuildSlowdown', 'DestroyWalls', 'ContentScan'].includes(key);
                return `
                  <tr>
                    <td><b><code>${key}</code></b></td>
                    ${DIFFICULTY_SECTIONS.map((diff) => {
                      const val = getValue(rulesDoc, diff, key) ?? '';
                      if (isBool) {
                        const on = parseBool(val, false);
                        return `
                          <td>
                            <button class="toggle-btn ${on ? 'on' : 'off'}" data-rules-bool-sec="${diff}" data-rules-bool-key="${key}" data-val="${on ? 'yes' : 'no'}">
                              ${val ? (on ? 'YES' : 'NO') : 'default'}
                            </button>
                          </td>
                        `;
                      }
                      return `
                        <td>
                          <input type="text" class="mono-input" style="width:90px" value="${escapeHtml(val)}"
                            data-rules-sec="${diff}" data-rules-key="${key}" />
                        </td>
                      `;
                    }).join('')}
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-rules-sec]').forEach((el) => {
    el.addEventListener('change', (e) => {
      ctx.setFieldInFile(primaryName, el.dataset.rulesSec, el.dataset.rulesKey, e.target.value.trim());
    });
  });

  container.querySelectorAll('[data-rules-bool-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.val === 'yes' ? 'no' : 'yes';
      ctx.setFieldInFile(primaryName, btn.dataset.rulesBoolSec, btn.dataset.rulesBoolKey, next);
    });
  });

  container.querySelectorAll('[data-reset-country]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const country = btn.dataset.resetCountry;
      ctx.applyBatchToFile(
        primaryName,
        profile.countryMultipliers.map((m) => ({ section: country, key: m.key, value: '1.0' })),
        `Reset ${country} multipliers to 1.0`
      );
    });
  });
}

export function renderGeneralView(container, ctx) {
  const profile = ctx.profile;
  const primaryName = profile.primaryFile;
  const rulesDoc = ctx.docs[primaryName];
  const afterDoc = ctx.docs['AFTRMATH.INI'];
  const ui = ctx.uiState.general;

  if (!rulesDoc) {
    container.innerHTML = `<div class="panel">Load ${escapeHtml(primaryName)} to edit global rules.</div>`;
    return;
  }

  const subtabs =
    profile.engine === 'ra1'
      ? [
          { id: 'general', label: '[General] Rules' },
          { id: 'recharge', label: '[Recharge] & Multiplayer' },
          { id: 'ai', label: '[AI] & [IQ]' },
          { id: 'aftermath', label: '[Aftermath] Expansion' },
        ]
      : [
          { id: 'general', label: 'Economy, Combat & Crates' },
          { id: 'superweapons', label: 'Superweapons & Lobby' },
          { id: 'ai', label: '[AI] & [IQ]' },
        ];

  if (!subtabs.some((s) => s.id === ui.subtab)) ui.subtab = subtabs[0].id;

  let bodyHtml = '';

  if (ui.subtab === 'general') {
    bodyHtml = profile.generalGroups
      .map((grp) => {
        const secName = grp.section || 'General';
        const sec = getSection(rulesDoc, secName);
        if (!sec) return '';
        const rows = grp.keys
          .map((k) => sec.entries.get(k.toLowerCase()))
          .filter(Boolean);
        if (!rows.length) return '';
        return `
          <div class="panel">
            <div class="panel-title"><span>${grp.title}</span></div>
            <div class="field-grid">
              ${rows.map((entry) => renderIniEntryField(primaryName, secName, entry)).join('')}
            </div>
          </div>
        `;
      })
      .join('');
  } else if (ui.subtab === 'recharge') {
    const recSec = getSection(rulesDoc, 'Recharge');
    const mpSec = getSection(rulesDoc, profile.mpSection);
    const maxSec = getSection(rulesDoc, 'Maximums');
    bodyHtml = `
      <div class="panel">
        <div class="panel-title"><span>[Recharge] Superweapon Cooldowns (Minutes)</span></div>
        <div class="field-grid">
          ${(recSec?.lines.filter((l) => l.type === 'kv') || [])
            .map((entry) => renderIniEntryField(primaryName, 'Recharge', entry))
            .join('')}
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>[${profile.mpSection}] Lobby Defaults</span></div>
        <div class="field-grid">
          ${(mpSec?.lines.filter((l) => l.type === 'kv') || [])
            .map((entry) => renderIniEntryField(primaryName, profile.mpSection, entry))
            .join('')}
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>[Maximums] Object Heap Limits</span></div>
        <div class="field-grid">
          ${(maxSec?.lines.filter((l) => l.type === 'kv') || [])
            .map((entry) => renderIniEntryField(primaryName, 'Maximums', entry))
            .join('')}
        </div>
      </div>
    `;
  } else if (ui.subtab === 'superweapons') {
    const { superweapons } = indexMergedSections(ctx.mergedView, profile);
    const mpSec = getSection(rulesDoc, profile.mpSection);
    bodyHtml = `
      <div class="panel">
        <div class="panel-title">
          <span>Superweapons ([SuperWeaponTypes]) — Cooldowns &amp; Rules</span>
          <button class="btn btn-sm" id="btn-sw-half">Halve All Recharge Times</button>
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Superweapon</th>
                <th>Type</th>
                <th>Recharge (Min)</th>
                <th>Powered</th>
                <th>Range</th>
                <th>WeaponType</th>
                <th>Disableable</th>
              </tr>
            </thead>
            <tbody>
              ${superweapons
                .map((sw) => {
                  const range = getValue(rulesDoc, sw.code, 'Range') || '';
                  const disableable = parseBool(getValue(rulesDoc, sw.code, 'DisableableFromShell'), false);
                  return `
                    <tr>
                      <td>
                        <div class="inline-flex">
                          ${
                            ctx.mixReady
                              ? `<img class="cameo-mini" src="/api/games/${encodeURIComponent(profile.id)}/cameo/${encodeURIComponent(sw.code)}.png" alt="${escapeHtml(sw.code)}" loading="lazy" onerror="this.style.display='none'" />`
                              : ''
                          }
                          <div>
                            <b>${escapeHtml(sw.name)}</b>
                            <div style="font-size:10.5px;color:var(--text-muted)">[${escapeHtml(sw.code)}]</div>
                          </div>
                        </div>
                      </td>
                      <td><code>${escapeHtml(sw.type)}</code></td>
                      <td>
                        <input type="number" step="0.5" min="0.1" max="60" value="${sw.rechargeTime}" style="width:76px"
                          data-entry-file="${escapeHtml(primaryName)}" data-entry-sec="${escapeHtml(sw.code)}" data-entry-key="RechargeTime" />
                      </td>
                      <td>
                        <button type="button" class="toggle-btn ${sw.isPowered ? 'on' : 'off'}"
                          data-entry-bool-file="${escapeHtml(primaryName)}" data-entry-sec="${escapeHtml(sw.code)}" data-entry-key="IsPowered" data-val="${sw.isPowered ? 'yes' : 'no'}">
                          ${sw.isPowered ? 'YES' : 'NO'}
                        </button>
                      </td>
                      <td>
                        <input type="text" class="mono-input" style="width:68px" value="${escapeHtml(range)}"
                          data-entry-file="${escapeHtml(primaryName)}" data-entry-sec="${escapeHtml(sw.code)}" data-entry-key="Range" />
                      </td>
                      <td>
                        <input type="text" class="mono-input" style="width:140px" value="${escapeHtml(sw.weaponType)}"
                          data-entry-file="${escapeHtml(primaryName)}" data-entry-sec="${escapeHtml(sw.code)}" data-entry-key="WeaponType" />
                      </td>
                      <td>
                        <button type="button" class="toggle-btn ${disableable ? 'on' : 'off'}"
                          data-entry-bool-file="${escapeHtml(primaryName)}" data-entry-sec="${escapeHtml(sw.code)}" data-entry-key="DisableableFromShell" data-val="${disableable ? 'yes' : 'no'}">
                          ${disableable ? 'YES' : 'NO'}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title"><span>[${profile.mpSection}] Skirmish &amp; Multiplayer Defaults</span></div>
        <div class="field-grid">
          ${(mpSec?.lines.filter((l) => l.type === 'kv') || [])
            .map((entry) => renderIniEntryField(primaryName, profile.mpSection, entry))
            .join('')}
        </div>
      </div>
    `;
  } else if (ui.subtab === 'ai') {
    const aiSec = getSection(rulesDoc, 'AI');
    const iqSec = getSection(rulesDoc, 'IQ');
    let ratioBadge = '';
    if (profile.engine === 'ra1') {
      const ratioKeys = [
        'RefineryRatio', 'BarracksRatio', 'WarRatio', 'DefenseRatio',
        'AARatio', 'TeslaRatio', 'HelipadRatio', 'AirstripRatio',
      ];
      let ratioSum = 0;
      for (const k of ratioKeys) ratioSum += parsePercentOrFloat(getValue(rulesDoc, 'AI', k), 0);
      const pctTotal = Math.round(ratioSum * 100);
      ratioBadge = `<span class="tag ${pctTotal >= 100 ? 'tag-modified' : 'tag-soviet'}">Base Ratio Sum: ${pctTotal}%</span>`;
    }
    bodyHtml = `
      <div class="panel">
        <div class="panel-title">
          <span>[AI] Skirmish Computer Behavior</span>
          ${ratioBadge}
        </div>
        <div class="field-grid">
          ${(aiSec?.lines.filter((l) => l.type === 'kv').slice(0, 60) || [])
            .map((entry) => renderIniEntryField(primaryName, 'AI', entry))
            .join('')}
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>[IQ] Autonomy Thresholds</span></div>
        <div class="field-grid">
          ${(iqSec?.lines.filter((l) => l.type === 'kv') || [])
            .map((entry) => renderIniEntryField(primaryName, 'IQ', entry))
            .join('')}
        </div>
      </div>
    `;
  } else if (ui.subtab === 'aftermath') {
    const amSec = afterDoc ? getSection(afterDoc, 'Aftermath') : null;
    bodyHtml = amSec
      ? `
        <div class="panel">
          <div class="panel-title"><span>[Aftermath] Expansion Mechanics (AFTRMATH.INI)</span></div>
          <div class="field-grid">
            ${amSec.lines
              .filter((l) => l.type === 'kv')
              .map((entry) => renderIniEntryField('AFTRMATH.INI', 'Aftermath', entry))
              .join('')}
          </div>
        </div>
      `
      : '<div class="panel">No [Aftermath] section found.</div>';
  }

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Global Rules, Superweapons &amp; AI (${escapeHtml(profile.shortName)})</h2>
        <p class="view-subtitle">Edit global game mechanics with Westwood's original inline documentation preserved.</p>
      </div>
      <div class="filter-row">
        ${subtabs
          .map(
            (t) =>
              `<button class="chip ${ui.subtab === t.id ? 'active' : ''}" data-gen-sub="${t.id}">${t.label}</button>`
          )
          .join('')}
      </div>
    </div>
    ${bodyHtml}
  `;

  container.querySelectorAll('[data-gen-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.subtab = btn.dataset.genSub;
      renderGeneralView(container, ctx);
    });
  });

  container.querySelector('#btn-sw-half')?.addEventListener('click', () => {
    const { superweapons } = indexMergedSections(ctx.mergedView, profile);
    const ops = superweapons
      .filter((sw) => sw.rechargeTime > 0.5)
      .map((sw) => ({
        section: sw.code,
        key: 'RechargeTime',
        value: String(Math.max(0.5, +(sw.rechargeTime * 0.5).toFixed(1))),
      }));
    ctx.applyBatchToFile(primaryName, ops, 'Cut all Superweapon recharge times in half!');
  });

  wireIniEntryFields(container, ctx);
}

function renderIniEntryField(filename, section, entry) {
  const val = entry.value;
  const lower = val.toLowerCase();
  const isBool = lower === 'yes' || lower === 'no' || lower === 'true' || lower === 'false';
  const desc = entry.inlineComment ? entry.inlineComment.replace(/^;\s*/, '') : '';

  if (isBool) {
    const on = parseBool(val, false);
    return `
      <div class="field-item">
        <div class="bool-row">
          <span class="field-label">${escapeHtml(entry.key)}</span>
          <button type="button" class="toggle-btn ${on ? 'on' : 'off'}"
            data-entry-bool-file="${escapeHtml(filename)}"
            data-entry-sec="${escapeHtml(section)}"
            data-entry-key="${escapeHtml(entry.key)}"
            data-val="${on ? 'yes' : 'no'}">
            ${on ? 'YES' : 'NO'}
          </button>
        </div>
        ${desc ? `<div class="field-desc">${escapeHtml(desc)}</div>` : ''}
      </div>
    `;
  }

  return `
    <div class="field-item">
      <span class="field-label">${escapeHtml(entry.key)}</span>
      <input type="text" class="mono-input"
        data-entry-file="${escapeHtml(filename)}"
        data-entry-sec="${escapeHtml(section)}"
        data-entry-key="${escapeHtml(entry.key)}"
        value="${escapeHtml(val)}" />
      ${desc ? `<div class="field-desc">${escapeHtml(desc)}</div>` : ''}
    </div>
  `;
}

function wireIniEntryFields(container, ctx) {
  container.querySelectorAll('[data-entry-file]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      ctx.setFieldInFile(inp.dataset.entryFile, inp.dataset.entrySec, inp.dataset.entryKey, e.target.value.trim());
    });
  });

  container.querySelectorAll('[data-entry-bool-file]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.val === 'yes' ? 'no' : 'yes';
      ctx.setFieldInFile(btn.dataset.entryBoolFile, btn.dataset.entrySec, btn.dataset.entryKey, next);
    });
  });
}

export function renderCratesView(container, ctx) {
  const profile = ctx.profile;
  const primaryName = profile.primaryFile;
  const rulesDoc = ctx.docs[primaryName];
  if (!rulesDoc) {
    container.innerHTML = `<div class="panel">Load ${escapeHtml(primaryName)} to edit crates &amp; terrain.</div>`;
    return;
  }

  const { items, totalShares } = parsePowerups(rulesDoc, profile);
  const hasGoodie = profile.crateHasGoodieFlag;

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Crates &amp; Terrain Characteristics (${escapeHtml(profile.shortName)})</h2>
        <p class="view-subtitle">Adjust random crate drop odds with live percentage breakdowns, and tune terrain speeds.</p>
      </div>
      <div class="btn-group">
        <button class="btn btn-sm" id="btn-crate-nobad">Disable Bad Crates</button>
        <button class="btn btn-sm" id="btn-crate-money">Boost Money Crates</button>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">
        <span>[Powerups] Crate Drop Probability (${totalShares} total shares)</span>
      </div>
      <div class="prob-bar">
        ${items
          .filter((it) => it.shares > 0)
          .map(
            (it, i) =>
              `<div class="prob-seg" style="width:${it.percent}%;background:${CRATE_COLORS[i % CRATE_COLORS.length]}" title="${escapeHtml(it.key)}: ${it.percent}% (${it.shares} shares)"></div>`
          )
          .join('')}
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Powerup</th>
              <th>Shares</th>
              <th>Drop Chance</th>
              <th>Animation</th>
              ${hasGoodie ? '<th>Goodie</th>' : ''}
              <th>Data Value</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (it, i) => `
                <tr>
                  <td>
                    <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${CRATE_COLORS[i % CRATE_COLORS.length]};margin-right:6px"></span>
                    <b>${escapeHtml(it.key)}</b>
                  </td>
                  <td><input type="number" min="0" max="500" value="${it.shares}" style="width:72px" data-crate-key="${escapeHtml(it.key)}" data-crate-part="shares" /></td>
                  <td style="font-family:var(--font-mono);font-weight:700;color:var(--eva-amber)">${it.percent}%</td>
                  <td><input type="text" value="${escapeHtml(it.anim)}" style="width:105px" data-crate-key="${escapeHtml(it.key)}" data-crate-part="anim" /></td>
                  ${
                    hasGoodie
                      ? `<td><input type="text" value="${escapeHtml(it.goodie)}" style="width:54px" data-crate-key="${escapeHtml(it.key)}" data-crate-part="goodie" /></td>`
                      : ''
                  }
                  <td><input type="text" value="${escapeHtml(it.data)}" style="width:86px" data-crate-key="${escapeHtml(it.key)}" data-crate-part="data" placeholder="(none)" /></td>
                  <td style="font-size:11.5px;color:var(--text-dim)">${escapeHtml(it.comment)}</td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title"><span>Terrain Movement Speed Matrix (% of Full Speed)</span></div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Terrain</th>
              ${profile.terrainSpeedKeys.map((k) => `<th>${k}</th>`).join('')}
              <th>Buildable</th>
            </tr>
          </thead>
          <tbody>
            ${profile.terrainSections
              .filter((t) => getSection(rulesDoc, t))
              .map((t) => {
                const buildable = parseBool(getValue(rulesDoc, t, 'Buildable'), false);
                return `
                  <tr>
                    <td><b>${t}</b></td>
                    ${profile.terrainSpeedKeys
                      .map((k) => {
                        const val = getValue(rulesDoc, t, k) || '0%';
                        return `<td><input type="text" class="mono-input" style="width:70px" value="${escapeHtml(val)}" data-terr-sec="${t}" data-terr-key="${k}" /></td>`;
                      })
                      .join('')}
                    <td><input type="checkbox" ${buildable ? 'checked' : ''} data-terr-bool="${t}" /></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const crateMap = new Map(items.map((it) => [it.key, it]));
  container.querySelectorAll('[data-crate-key]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const key = inp.dataset.crateKey;
      const part = inp.dataset.cratePart;
      const cur = { ...crateMap.get(key) };
      if (!cur) return;
      cur[part] = e.target.value.trim();
      const parts = hasGoodie
        ? [String(cur.shares), cur.anim, cur.goodie]
        : [String(cur.shares), cur.anim];
      if (cur.data !== '') parts.push(cur.data);
      ctx.setFieldInFile(primaryName, 'Powerups', key, parts.join(','));
    });
  });

  container.querySelector('#btn-crate-nobad').addEventListener('click', () => {
    const badKeys = ['Darkness', 'Explosion', 'Napalm', 'TimeQuake', 'Gas'];
    const ops = [];
    for (const k of badKeys) {
      const cur = crateMap.get(k);
      if (!cur) continue;
      const parts = hasGoodie ? ['0', cur.anim, cur.goodie] : ['0', cur.anim];
      if (cur.data !== '') parts.push(cur.data);
      ops.push({ section: 'Powerups', key: k, value: parts.join(',') });
    }
    ctx.applyBatchToFile(primaryName, ops, 'Disabled negative/trap crates');
  });

  container.querySelector('#btn-crate-money').addEventListener('click', () => {
    const val = hasGoodie ? '100,MONEY,yes,5000' : '100,DOLLAR,5000';
    ctx.setFieldInFile(primaryName, 'Powerups', 'Money', val);
    ctx.toast('Money crate boosted to 100 shares / $5000 max!');
  });

  container.querySelectorAll('[data-terr-sec]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      ctx.setFieldInFile(primaryName, inp.dataset.terrSec, inp.dataset.terrKey, e.target.value.trim());
    });
  });

  container.querySelectorAll('[data-terr-bool]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      ctx.setFieldInFile(primaryName, chk.dataset.terrBool, 'Buildable', e.target.checked ? 'yes' : 'no');
    });
  });
}

export function renderTutorialView(container, ctx) {
  const profile = ctx.profile;
  const tutFile = profile.tutorialFile;
  const tutDoc = tutFile ? ctx.docs[tutFile] : null;
  const ui = ctx.uiState.tutorial;

  if (!tutDoc) {
    container.innerHTML = `
      <div class="panel">
        <h2>Mission Strings (${escapeHtml(profile.name)})</h2>
        <p style="color:var(--text-dim)">
          ${
            profile.id === 'yr'
              ? "Yuri's Revenge stores localized UI and mission text in binary <code>ra2md.csf</code> inside the Steam MIX files rather than a plain-text tutorial.ini."
              : 'No tutorial INI file is loaded for this game.'
          }
        </p>
      </div>
    `;
    return;
  }

  const sec = getSection(tutDoc, 'Tutorial');
  const entries = (sec?.lines || []).filter((l) => l.type === 'kv');
  const search = (ui.search || '').trim().toLowerCase();
  const isRA1 = profile.engine === 'ra1';
  const filtered = entries.filter((e) => {
    if (isRA1 && ui.overLimitOnly && e.value.length <= 38) return false;
    if (!search) return true;
    return e.key.toLowerCase().includes(search) || e.value.toLowerCase().includes(search);
  });

  const nextId = entries.reduce((m, e) => Math.max(m, parseInt(e.key, 10) || 0), 0) + 1;

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Mission &amp; Tutorial Strings (${escapeHtml(tutFile)})</h2>
        <p class="view-subtitle">
          ${
            isRA1
              ? 'In-game mission briefing and trigger text lines. DOS Aftermath safe limit is <b>38 chars</b>; classic hard limit is <b>41 chars</b>.'
              : 'Tutorial & message text definitions from Red Alert 2 tutorial.ini.'
          }
        </p>
      </div>
      <div class="inline-flex">
        <input type="text" id="tut-search" placeholder="Search ID or text..." value="${escapeHtml(ui.search)}" style="width:240px" />
        ${isRA1 ? `<label class="inline-flex" style="font-size:12px"><input type="checkbox" id="tut-over-chk" ${ui.overLimitOnly ? 'checked' : ''} /> Over 38 chars</label>` : ''}
        <button class="btn btn-accent btn-sm" id="btn-tut-add">+ Add String #${nextId}</button>
      </div>
    </div>

    <div class="panel">
      <div class="table-scroll" style="max-height:72vh">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:80px">ID</th>
              <th>Message Text</th>
              <th style="width:120px">Length</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((e) => {
                const len = e.value.length;
                const badgeClass = isRA1 ? (len > 41 ? 'tag-soviet' : len > 38 ? 'tag-aftermath' : 'tag-modified') : 'tag-none';
                const status = isRA1 ? (len > 41 ? 'TOO LONG' : len > 38 ? 'DOS WARN' : 'OK') : `${len} ch`;
                return `
                  <tr>
                    <td><code>${escapeHtml(e.key)}</code></td>
                    <td><input type="text" value="${escapeHtml(e.value)}" style="width:100%" data-tut-key="${escapeHtml(e.key)}" /></td>
                    <td><span class="tag ${badgeClass}">${isRA1 ? `${len}/41 · ${status}` : status}</span></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const searchEl = container.querySelector('#tut-search');
  searchEl.addEventListener('input', (e) => {
    ui.search = e.target.value;
    const pos = e.target.selectionStart;
    renderTutorialView(container, ctx);
    const next = container.querySelector('#tut-search');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  container.querySelector('#tut-over-chk')?.addEventListener('change', (e) => {
    ui.overLimitOnly = e.target.checked;
    renderTutorialView(container, ctx);
  });

  container.querySelectorAll('[data-tut-key]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      ctx.setFieldInFile(tutFile, 'Tutorial', inp.dataset.tutKey, e.target.value);
    });
  });

  container.querySelector('#btn-tut-add').addEventListener('click', () => {
    ctx.setFieldInFile(tutFile, 'Tutorial', String(nextId), 'New mission objective');
    ctx.toast(`Added string #${nextId}`);
  });
}
