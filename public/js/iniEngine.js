/**
 * Lossless, comment-preserving INI parser and serializer tailored for
 * Command & Conquer: Red Alert 1 INI files (Rules.ini, AFTRMATH.INI, TUTORIAL.INI).
 *
 * Preserves:
 * - Line endings (\r\n vs \n)
 * - Preamble lines (like "RULES.INI" on line 1)
 * - Section ordering and section header comments
 * - Inline comments (; ...) and their approximate alignment spacing
 * - Empty lines and commented-out keys
 * - Case-insensitive lookups while preserving original key casing
 */

export function detectLineEnding(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/**
 * Splits a raw value string into { value, inlineComment, spacing }.
 * Respects semicolon comments; in RA1 INI files, comments begin with ';'.
 * Note: Tutorial.INI values should NOT strip semicolons unless there's a comment line.
 */
export function splitInlineComment(rawVal, allowInlineComments = true) {
  if (!allowInlineComments) {
    return { value: rawVal, inlineComment: '', spacing: '' };
  }
  const semiIdx = rawVal.indexOf(';');
  if (semiIdx === -1) {
    return { value: rawVal.trim(), inlineComment: '', spacing: '' };
  }
  const before = rawVal.slice(0, semiIdx);
  const value = before.trim();
  const trailingSpaceMatch = before.match(/(\s*)$/);
  const spacing = trailingSpaceMatch ? trailingSpaceMatch[1] : ' ';
  const inlineComment = rawVal.slice(semiIdx);
  return { value, inlineComment, spacing: spacing || ' ' };
}

/**
 * Parse an INI file into a lossless document model.
 * @param {string} text
 * @param {object} options
 * @param {string} [options.filename]
 * @param {boolean} [options.allowInlineComments=true]
 */
export function parseIni(text, options = {}) {
  const filename = options.filename || 'Rules.ini';
  const allowInlineComments =
    options.allowInlineComments !== undefined
      ? options.allowInlineComments
      : !filename.toLowerCase().includes('tutorial');

  const eol = detectLineEnding(text);
  const trailingNewline = text.endsWith('\n');
  const rawLines = text.split(/\r?\n/);
  if (trailingNewline && rawLines[rawLines.length - 1] === '') {
    rawLines.pop();
  }

  const doc = {
    filename,
    eol,
    trailingNewline,
    allowInlineComments,
    preamble: [], // lines before first [Section]
    sections: [], // array of { name, rawHeader, lines: [...], entries: Map } in exact file order
    _sectionMap: new Map(), // lowercase name -> array of section blocks in file order
  };

  let currentSection = null;
  let pendingComments = [];

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const trimmed = raw.trim();

    // Section header: [Name] with optional inline comment
    const secMatch = trimmed.match(/^\[([^\]]+)\](.*)$/);
    if (secMatch) {
      const name = secMatch[1].trim();
      const keyLower = name.toLowerCase();
      const docComment = extractDocComment(pendingComments);
      pendingComments = [];

      const section = {
        name,
        rawHeader: raw,
        docComment,
        lines: [],
        entries: new Map(), // lowercase key -> entry line object
      };
      doc.sections.push(section);
      if (!doc._sectionMap.has(keyLower)) {
        doc._sectionMap.set(keyLower, []);
      }
      doc._sectionMap.get(keyLower).push(section);
      currentSection = section;
      continue;
    }

    if (!currentSection) {
      doc.preamble.push({ type: 'raw', raw });
      if (trimmed.startsWith(';')) {
        pendingComments.push(trimmed.slice(1).trim());
      } else if (trimmed === '') {
        pendingComments = [];
      }
      continue;
    }

    // Blank or comment line
    if (trimmed === '' || trimmed.startsWith(';')) {
      currentSection.lines.push({ type: trimmed === '' ? 'blank' : 'comment', raw });
      if (trimmed.startsWith(';')) {
        pendingComments.push(trimmed.slice(1).trim());
      } else {
        pendingComments = [];
      }
      continue;
    }

    // Key=Value line
    const eqIdx = raw.indexOf('=');
    if (eqIdx !== -1) {
      pendingComments = [];
      const rawKey = raw.slice(0, eqIdx);
      const key = rawKey.trim();
      const rawVal = raw.slice(eqIdx + 1);
      const { value, inlineComment, spacing } = splitInlineComment(rawVal, allowInlineComments);

      const entry = {
        type: 'kv',
        key,
        rawKey,
        value,
        inlineComment,
        spacing,
        raw,
        modified: false,
      };
      currentSection.lines.push(entry);
      currentSection.entries.set(key.toLowerCase(), entry);
    } else {
      pendingComments = [];
      currentSection.lines.push({ type: 'raw', raw });
    }
  }

  return doc;
}

function extractDocComment(comments) {
  if (!comments.length) return '';
  // Take the last 1-2 short non-banner comment lines
  const filtered = comments.filter(
    (c) => c && !c.startsWith('***') && !c.includes('*******') && !c.startsWith('<<<')
  );
  if (!filtered.length) return '';
  return filtered[filtered.length - 1];
}

/**
 * Serialize a parsed INI document back to string losslessly.
 */
export function serializeIni(doc) {
  const out = [];

  for (const line of doc.preamble) {
    out.push(line.raw);
  }

  for (const section of doc.sections) {
    out.push(section.rawHeader || `[${section.name}]`);
    for (const line of section.lines) {
      if (line.type === 'kv') {
        if (!line.modified && line.raw !== undefined) {
          out.push(line.raw);
        } else {
          const keyPart = line.rawKey || line.key;
          if (line.inlineComment) {
            // Preserve tidy column alignment if there was spacing before
            const oldLen = (line.rawKey ? line.rawKey.length : line.key.length) + 1 + (line._origValLen ?? line.value.length) + (line.spacing ? line.spacing.length : 1);
            const curLen = keyPart.length + 1 + line.value.length;
            const padLen = Math.max(1, oldLen - curLen);
            const pad = line.spacing && line.spacing.includes('\t') ? line.spacing : ' '.repeat(Math.min(padLen, 32));
            out.push(`${keyPart}=${line.value}${pad}${line.inlineComment}`);
          } else {
            out.push(`${keyPart}=${line.value}`);
          }
        }
      } else {
        out.push(line.raw);
      }
    }
  }

  let result = out.join(doc.eol);
  if (doc.trailingNewline) {
    result += doc.eol;
  }
  return result;
}

/**
 * Deep clone an INI document model for immutability / undo snapshots.
 */
export function cloneDoc(doc) {
  const copy = {
    filename: doc.filename,
    eol: doc.eol,
    trailingNewline: doc.trailingNewline,
    allowInlineComments: doc.allowInlineComments,
    preamble: doc.preamble.map((l) => ({ ...l })),
    sections: [],
    _sectionMap: new Map(),
  };

  for (const sec of doc.sections) {
    const newSec = {
      name: sec.name,
      rawHeader: sec.rawHeader,
      docComment: sec.docComment,
      lines: [],
      entries: new Map(),
    };
    for (const line of sec.lines) {
      const clonedLine = { ...line };
      newSec.lines.push(clonedLine);
      if (clonedLine.type === 'kv') {
        newSec.entries.set(clonedLine.key.toLowerCase(), clonedLine);
      }
    }
    copy.sections.push(newSec);
    const kLower = newSec.name.toLowerCase();
    if (!copy._sectionMap.has(kLower)) copy._sectionMap.set(kLower, []);
    copy._sectionMap.get(kLower).push(newSec);
  }

  return copy;
}

function getSectionBlocks(doc, sectionName) {
  if (!doc || !sectionName) return [];
  return doc._sectionMap.get(sectionName.toLowerCase()) || [];
}

/**
 * Get section object by name (case-insensitive).
 * If duplicate blocks exist in the same INI file, returns the last block.
 */
export function getSection(doc, sectionName) {
  const blocks = getSectionBlocks(doc, sectionName);
  return blocks.length ? blocks[blocks.length - 1] : null;
}

/**
 * Ensure a section exists in the document; create if missing.
 */
export function ensureSection(doc, sectionName, docComment = '') {
  const existing = getSection(doc, sectionName);
  if (existing) return existing;

  // Add a blank line to the previous section if it doesn't end with one
  if (doc.sections.length > 0) {
    const prev = doc.sections[doc.sections.length - 1];
    const lastLine = prev.lines[prev.lines.length - 1];
    if (!lastLine || lastLine.type !== 'blank') {
      prev.lines.push({ type: 'blank', raw: '' });
    }
  }

  const section = {
    name: sectionName,
    rawHeader: `[${sectionName}]`,
    docComment,
    lines: [],
    entries: new Map(),
  };
  doc.sections.push(section);
  doc._sectionMap.set(sectionName.toLowerCase(), [section]);
  return section;
}

/**
 * Get value for section + key (case-insensitive, last block wins). Returns undefined if not present.
 */
export function getValue(doc, sectionName, key) {
  const blocks = getSectionBlocks(doc, sectionName);
  const kLower = key.toLowerCase();
  for (let i = blocks.length - 1; i >= 0; i--) {
    const entry = blocks[i].entries.get(kLower);
    if (entry) return entry.value;
  }
  return undefined;
}

/**
 * Get all key-value pairs of a section as a plain object { Key: value }.
 */
export function getSectionValues(doc, sectionName) {
  const blocks = getSectionBlocks(doc, sectionName);
  const res = {};
  for (const sec of blocks) {
    for (const line of sec.lines) {
      if (line.type === 'kv') {
        res[line.key] = line.value;
      }
    }
  }
  return res;
}

/**
 * Get all key-value entries with metadata for a section.
 */
export function getSectionEntries(doc, sectionName) {
  const blocks = getSectionBlocks(doc, sectionName);
  const out = [];
  for (const sec of blocks) {
    for (const l of sec.lines) {
      if (l.type === 'kv') out.push(l);
    }
  }
  return out;
}

/**
 * Set a value in section + key. Creates section or key if missing.
 */
export function setValue(doc, sectionName, key, value) {
  const strVal = String(value);
  const blocks = getSectionBlocks(doc, sectionName);
  const kLower = key.toLowerCase();

  // Check from last block backwards if key already exists
  for (let i = blocks.length - 1; i >= 0; i--) {
    const existing = blocks[i].entries.get(kLower);
    if (existing) {
      if (existing.value === strVal) return false;
      if (existing._origValLen === undefined) {
        existing._origValLen = existing.value.length;
      }
      existing.value = strVal;
      existing.modified = true;
      return true;
    }
  }

  const sec = ensureSection(doc, sectionName);

  // Insert before trailing blank/comment lines at end of section so comments for next section stay attached
  let insertIdx = sec.lines.length;
  while (insertIdx > 0 && (sec.lines[insertIdx - 1].type === 'blank' || sec.lines[insertIdx - 1].type === 'comment')) {
    insertIdx--;
  }

  const entry = {
    type: 'kv',
    key,
    rawKey: key,
    value: strVal,
    inlineComment: '',
    spacing: '',
    modified: true,
  };
  sec.lines.splice(insertIdx, 0, entry);
  sec.entries.set(kLower, entry);
  return true;
}

/**
 * Delete a key from all blocks of a section.
 */
export function deleteKey(doc, sectionName, key) {
  const blocks = getSectionBlocks(doc, sectionName);
  if (!blocks.length) return false;
  const kLower = key.toLowerCase();
  let deleted = false;
  for (const sec of blocks) {
    const entry = sec.entries.get(kLower);
    if (!entry) continue;
    const idx = sec.lines.indexOf(entry);
    if (idx !== -1) sec.lines.splice(idx, 1);
    sec.entries.delete(kLower);
    deleted = true;
  }
  return deleted;
}

/**
 * Compute structured diff between originalDoc and currentDoc.
 * Returns array of { section, key, oldValue, newValue, type: 'modified'|'added'|'removed' }
 */
export function diffDocs(originalDoc, currentDoc) {
  const changes = [];
  if (!originalDoc || !currentDoc) return changes;

  const collectMerged = (doc) => {
    const map = new Map(); // secLower -> { name, keys: Map(kLower -> { key, value }) }
    for (const sec of doc.sections) {
      const sLower = sec.name.toLowerCase();
      let target = map.get(sLower);
      if (!target) {
        target = { name: sec.name, keys: new Map() };
        map.set(sLower, target);
      }
      for (const line of sec.lines) {
        if (line.type !== 'kv') continue;
        target.keys.set(line.key.toLowerCase(), { key: line.key, value: line.value });
      }
    }
    return map;
  };

  const origMap = collectMerged(originalDoc);
  const curMap = collectMerged(currentDoc);

  for (const [sLower, curSec] of curMap.entries()) {
    const origSec = origMap.get(sLower);
    for (const [kLower, curEntry] of curSec.keys.entries()) {
      const origEntry = origSec ? origSec.keys.get(kLower) : undefined;
      if (!origEntry) {
        changes.push({
          section: curSec.name,
          key: curEntry.key,
          oldValue: undefined,
          newValue: curEntry.value,
          type: 'added',
        });
      } else if (origEntry.value !== curEntry.value) {
        changes.push({
          section: curSec.name,
          key: curEntry.key,
          oldValue: origEntry.value,
          newValue: curEntry.value,
          type: 'modified',
        });
      }
    }
    if (origSec) {
      for (const [kLower, origEntry] of origSec.keys.entries()) {
        if (!curSec.keys.has(kLower)) {
          changes.push({
            section: origSec.name,
            key: origEntry.key,
            oldValue: origEntry.value,
            newValue: undefined,
            type: 'removed',
          });
        }
      }
    }
  }

  for (const [sLower, origSec] of origMap.entries()) {
    if (curMap.has(sLower)) continue;
    for (const [, origEntry] of origSec.keys.entries()) {
      changes.push({
        section: origSec.name,
        key: origEntry.key,
        oldValue: origEntry.value,
        newValue: undefined,
        type: 'removed',
      });
    }
  }

  return changes;
}

/**
 * Generate a minimal override INI patch containing ONLY changed/added keys.
 * Great for sharing small rule mods or creating Aftermath/mplayer override files.
 */
export function generateOverridePatch(originalDoc, currentDoc, headerComment = '') {
  const changes = diffDocs(originalDoc, currentDoc).filter((c) => c.type !== 'removed');
  if (!changes.length) {
    return `; No changes detected.\r\n`;
  }

  const bySection = new Map();
  for (const ch of changes) {
    if (!bySection.has(ch.section)) {
      bySection.set(ch.section, []);
    }
    bySection.get(ch.section).push(ch);
  }

  const lines = [];
  if (headerComment) {
    for (const h of headerComment.split('\n')) {
      lines.push(`; ${h}`);
    }
    lines.push('');
  }

  for (const [section, items] of bySection.entries()) {
    lines.push(`[${section}]`);
    for (const item of items) {
      lines.push(`${item.key}=${item.newValue}`);
    }
    lines.push('');
  }

  return lines.join('\r\n');
}

/**
 * Merge a base INI doc (e.g. Rules.ini) with an overlay INI doc (e.g. AFTRMATH.INI)
 * into a read-only effective view, tracking the source file of every key.
 */
export function buildMergedView(baseDoc, overlayDoc) {
  const sections = new Map(); // lower -> { name, entries: Map(lower -> { key, value, source, baseValue, inlineComment }) }

  const ingest = (doc, sourceName) => {
    if (!doc) return;
    for (const sec of doc.sections) {
      const sLower = sec.name.toLowerCase();
      let target = sections.get(sLower);
      if (!target) {
        target = {
          name: sec.name,
          docComment: sec.docComment,
          sources: new Set(),
          entries: new Map(),
        };
        sections.set(sLower, target);
      }
      target.sources.add(sourceName);
      if (sec.docComment && !target.docComment) {
        target.docComment = sec.docComment;
      }
      for (const line of sec.lines) {
        if (line.type !== 'kv') continue;
        const kLower = line.key.toLowerCase();
        const prev = target.entries.get(kLower);
        target.entries.set(kLower, {
          key: line.key,
          value: line.value,
          source: sourceName,
          overriddenFrom: prev ? prev.value : undefined,
          inlineComment: line.inlineComment || (prev ? prev.inlineComment : ''),
        });
      }
    }
  };

  ingest(baseDoc, baseDoc ? baseDoc.filename : 'Rules.ini');
  ingest(overlayDoc, overlayDoc ? overlayDoc.filename : 'AFTRMATH.INI');

  return {
    sections,
    getSection(name) {
      return sections.get(name.toLowerCase()) || null;
    },
    getValue(secName, key) {
      const s = sections.get(secName.toLowerCase());
      if (!s) return undefined;
      const e = s.entries.get(key.toLowerCase());
      return e ? e.value : undefined;
    },
    getEntry(secName, key) {
      const s = sections.get(secName.toLowerCase());
      if (!s) return undefined;
      return s.entries.get(key.toLowerCase());
    },
  };
}

/**
 * Parse RA1 boolean values (yes/no, true/false, 1/0)
 */
export function parseBool(val, defaultVal = false) {
  if (val === undefined || val === null || val === '') return defaultVal;
  const s = String(val).trim().toLowerCase();
  if (s === 'yes' || s === 'true' || s === '1') return true;
  if (s === 'no' || s === 'false' || s === '0') return false;
  return defaultVal;
}

/**
 * Parse RA1 percentage or float ("45%" -> 0.45, ".8" -> 0.8, "1.5" -> 1.5)
 */
export function parsePercentOrFloat(val, defaultVal = 0) {
  if (val === undefined || val === null || val === '') return defaultVal;
  const s = String(val).trim();
  if (s.endsWith('%')) {
    const n = parseFloat(s.slice(0, -1));
    return Number.isNaN(n) ? defaultVal : n / 100;
  }
  const n = parseFloat(s);
  return Number.isNaN(n) ? defaultVal : n;
}

export function parseNumber(val, defaultVal = 0) {
  if (val === undefined || val === null || val === '') return defaultVal;
  const n = parseFloat(String(val).trim());
  return Number.isNaN(n) ? defaultVal : n;
}
