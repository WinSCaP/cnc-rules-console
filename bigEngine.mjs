/**
 * Pure zero-dependency EA SAGE archive & asset reader for
 * Command & Conquer: Generals and Generals: Zero Hour.
 *
 * Supports:
 * - BIGF (.big) archives (INI.big, INIZH.big, English*.big, Textures*.big, Patch*.big)
 * - CSF (generals.csf) localized string table decoder
 * - MappedImages INI parser + 24/32-bit uncompressed & RLE TGA sprite-sheet cropper -> PNG
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { crc32 } from './mixEngine.mjs';

// ============================================================================
// Pure RGBA -> PNG Encoder
// ============================================================================

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function encodeRgbaToPng(width, height, rgbaBuf) {
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const dstRow = y * stride;
    raw[dstRow] = 0; // filter None
    rgbaBuf.copy(raw, dstRow + 1, y * width * 4, (y + 1) * width * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ============================================================================
// BIGF (.big) Archive Reader
// ============================================================================

export class BigArchive {
  constructor(filePath) {
    this.filePath = filePath;
    this.entries = new Map(); // normalized lower path (forward slashes) -> { path, offset, size }
    this.list = [];
  }

  async parseHeader() {
    const fh = await fs.open(this.filePath, 'r');
    try {
      const head = Buffer.alloc(16);
      await fh.read(head, 0, 16, 0);
      const magic = head.subarray(0, 4).toString('ascii');
      if (magic !== 'BIGF' && magic !== 'BIG4') return;

      const count = head.readUInt32BE(8);
      const headerSize = head.readUInt32BE(12);
      if (count === 0 || headerSize < 16 || headerSize > 64 * 1024 * 1024) return;

      const idxBuf = Buffer.alloc(headerSize - 16);
      await fh.read(idxBuf, 0, idxBuf.length, 16);

      let pos = 0;
      for (let i = 0; i < count && pos + 9 <= idxBuf.length; i++) {
        const offset = idxBuf.readUInt32BE(pos);
        const size = idxBuf.readUInt32BE(pos + 4);
        pos += 8;
        let end = pos;
        while (end < idxBuf.length && idxBuf[end] !== 0) end++;
        const rawPath = idxBuf.subarray(pos, end).toString('latin1');
        pos = end + 1;
        const norm = rawPath.replace(/\\/g, '/');
        const entry = { path: norm, offset, size };
        this.list.push(entry);
        this.entries.set(norm.toLowerCase(), entry);
      }
    } finally {
      await fh.close();
    }
  }

  getEntry(relPath) {
    return this.entries.get(relPath.replace(/\\/g, '/').toLowerCase()) || null;
  }

  async readEntry(relPath) {
    const ent = this.getEntry(relPath);
    if (!ent) return null;
    const fh = await fs.open(this.filePath, 'r');
    try {
      const buf = Buffer.alloc(ent.size);
      await fh.read(buf, 0, ent.size, ent.offset);
      return buf;
    } finally {
      await fh.close();
    }
  }
}

// ============================================================================
// CSF String Table Decoder (generals.csf)
// ============================================================================

export function parseCsf(buf) {
  const map = new Map(); // UPPER label -> string value
  if (!buf || buf.length < 24) return map;
  if (buf.subarray(0, 4).toString('ascii') !== ' FSC') return map;

  const numLabels = buf.readUInt32LE(8);
  let pos = 24;

  for (let i = 0; i < numLabels && pos + 12 <= buf.length; i++) {
    const tag = buf.subarray(pos, pos + 4).toString('ascii');
    if (tag !== ' LBL') break;
    const numPairs = buf.readUInt32LE(pos + 4);
    const nameLen = buf.readUInt32LE(pos + 8);
    pos += 12;
    if (pos + nameLen > buf.length) break;
    const label = buf.subarray(pos, pos + nameLen).toString('latin1');
    pos += nameLen;

    for (let p = 0; p < numPairs && pos + 8 <= buf.length; p++) {
      const sTag = buf.subarray(pos, pos + 4).toString('ascii');
      const charLen = buf.readUInt32LE(pos + 4);
      pos += 8;
      const byteLen = charLen * 2;
      if (pos + byteLen > buf.length) break;

      // CSF stores UTF-16LE strings bitwise-inverted (~byte)
      const dec = Buffer.alloc(byteLen);
      for (let b = 0; b < byteLen; b++) {
        dec[b] = (~buf[pos + b]) & 0xff;
      }
      pos += byteLen;

      if (p === 0) {
        map.set(label.toUpperCase(), dec.toString('utf16le'));
      }
      if (sTag === 'WRTS' && pos + 4 <= buf.length) {
        const extraLen = buf.readUInt32LE(pos);
        pos += 4 + extraLen;
      }
    }
  }

  return map;
}

// ============================================================================
// TGA (Targa) Decoder — supports uncompressed (type 2) & RLE (type 10), 24/32-bit
// ============================================================================

export function decodeTga(buf) {
  if (!buf || buf.length < 18) return null;
  const idLen = buf[0];
  const colorMapType = buf[1];
  const imageType = buf[2];
  const colorMapLen = buf.readUInt16LE(5);
  const colorMapBpp = buf[7];
  const width = buf.readUInt16LE(12);
  const height = buf.readUInt16LE(14);
  const bpp = buf[16];
  const descriptor = buf[17];

  if ((imageType !== 2 && imageType !== 10) || (bpp !== 24 && bpp !== 32)) return null;
  if (width === 0 || height === 0 || width > 4096 || height > 4096) return null;

  const bytesPerPixel = bpp >> 3;
  const topOrigin = (descriptor & 0x20) !== 0;
  let pos = 18 + idLen + (colorMapType ? colorMapLen * Math.ceil(colorMapBpp / 8) : 0);

  const rgba = Buffer.alloc(width * height * 4);
  const totalPixels = width * height;

  const writePixel = (pixIdx, b, g, r, a) => {
    const x = pixIdx % width;
    const rawY = (pixIdx / width) | 0;
    const y = topOrigin ? rawY : height - 1 - rawY;
    const dst = (y * width + x) * 4;
    rgba[dst] = r;
    rgba[dst + 1] = g;
    rgba[dst + 2] = b;
    rgba[dst + 3] = a;
  };

  if (imageType === 2) {
    for (let i = 0; i < totalPixels && pos + bytesPerPixel <= buf.length; i++) {
      const b = buf[pos];
      const g = buf[pos + 1];
      const r = buf[pos + 2];
      const a = bytesPerPixel === 4 ? buf[pos + 3] : 255;
      pos += bytesPerPixel;
      writePixel(i, b, g, r, a);
    }
  } else {
    // RLE compressed TGA
    let i = 0;
    while (i < totalPixels && pos < buf.length) {
      const hdr = buf[pos++];
      const count = (hdr & 0x7f) + 1;
      if (hdr & 0x80) {
        if (pos + bytesPerPixel > buf.length) break;
        const b = buf[pos];
        const g = buf[pos + 1];
        const r = buf[pos + 2];
        const a = bytesPerPixel === 4 ? buf[pos + 3] : 255;
        pos += bytesPerPixel;
        for (let k = 0; k < count && i < totalPixels; k++, i++) {
          writePixel(i, b, g, r, a);
        }
      } else {
        for (let k = 0; k < count && i < totalPixels && pos + bytesPerPixel <= buf.length; k++, i++) {
          const b = buf[pos];
          const g = buf[pos + 1];
          const r = buf[pos + 2];
          const a = bytesPerPixel === 4 ? buf[pos + 3] : 255;
          pos += bytesPerPixel;
          writePixel(i, b, g, r, a);
        }
      }
    }
  }

  return { width, height, rgba };
}

export function cropRgba(img, left, top, right, bottom) {
  const x0 = Math.max(0, Math.min(img.width, left));
  const y0 = Math.max(0, Math.min(img.height, top));
  const x1 = Math.max(x0, Math.min(img.width, right));
  const y1 = Math.max(y0, Math.min(img.height, bottom));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return null;

  const out = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row++) {
    const srcOff = ((y0 + row) * img.width + x0) * 4;
    img.rgba.copy(out, row * w * 4, srcOff, srcOff + w * 4);
  }
  return { width: w, height: h, rgba: out };
}

// ============================================================================
// MappedImages INI Parser (TextureSize_512/*.INI)
// ============================================================================

export function parseMappedImagesIni(text, targetMap = new Map()) {
  const lines = text.split(/\r?\n/);
  let current = null;

  for (const raw of lines) {
    const clean = raw.split(';')[0].trim();
    if (!clean) continue;

    const startMatch = clean.match(/^MappedImage\s+(\S+)/i);
    if (startMatch) {
      current = { name: startMatch[1], texture: '', left: 0, top: 0, right: 0, bottom: 0, rotated: false };
      continue;
    }
    if (/^End$/i.test(clean)) {
      if (current && current.texture && current.right > current.left && current.bottom > current.top) {
        targetMap.set(current.name.toUpperCase(), current);
      }
      current = null;
      continue;
    }
    if (!current) continue;

    const kv = clean.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/);
    if (!kv) continue;
    const k = kv[1].toLowerCase();
    const v = kv[2].trim();
    if (k === 'texture') current.texture = v;
    else if (k === 'status' && v.toUpperCase().includes('ROTATED')) current.rotated = true;
    else if (k === 'coords') {
      const m = v.match(/Left:(\d+)\s+Top:(\d+)\s+Right:(\d+)\s+Bottom:(\d+)/i);
      if (m) {
        current.left = parseInt(m[1], 10);
        current.top = parseInt(m[2], 10);
        current.right = parseInt(m[3], 10);
        current.bottom = parseInt(m[4], 10);
      }
    }
  }
  return targetMap;
}

// ============================================================================
// SAGE BIG Cameo Asset Store (Generals & Zero Hour)
// ============================================================================

async function findCaseInsensitiveFile(dir, targetName) {
  try {
    const entries = await fs.readdir(dir);
    const lower = targetName.toLowerCase();
    const match = entries.find((e) => e.toLowerCase() === lower);
    return match ? path.join(dir, match) : null;
  } catch {
    return null;
  }
}

export class BigAssetStore {
  constructor() {
    // gameId -> { dir, ready, archives: BigArchive[], mappedImages: Map, tgaCache: Map, pngCache: Map }
    this.stores = new Map();
  }

  async configureGame(gameId, gameDir, originalsDir = '') {
    if (!gameDir) {
      this.stores.set(gameId, {
        dir: '',
        ready: false,
        archives: [],
        mappedImages: new Map(),
        tgaCache: new Map(),
        pngCache: new Map(),
      });
      return { gameId, dir: '', ready: false, archiveCount: 0 };
    }

    const archives = [];
    const mappedImages = new Map();

    // Load MappedImages from extracted originals first (super fast!)
    if (originalsDir) {
      const miDir = path.join(originalsDir, 'Data/INI/MappedImages/TextureSize_512');
      try {
        const files = await fs.readdir(miDir);
        for (const f of files) {
          if (!f.toLowerCase().endsWith('.ini')) continue;
          const text = (await fs.readFile(path.join(miDir, f))).toString('latin1');
          parseMappedImagesIni(text, mappedImages);
        }
      } catch {
        // optional
      }
    }

    // Open texture & patch .big archives in priority order
    const bigOrder =
      gameId === 'zh'
        ? ['PatchZH.big', 'Patch.big', 'TexturesZH.big', 'Textures.big', 'EnglishZH.big']
        : ['Patch.big', 'Textures.big', 'English.big'];

    for (const bName of bigOrder) {
      const p = await findCaseInsensitiveFile(gameDir, bName);
      if (!p) continue;
      const arch = new BigArchive(p);
      await arch.parseHeader();
      if (arch.list.length > 0) archives.push(arch);
    }

    // Also load MappedImages from Patch.big if any
    for (const arch of archives) {
      for (const ent of arch.list) {
        if (ent.path.toLowerCase().includes('mappedimages/texturesize_512/') && ent.path.toLowerCase().endsWith('.ini')) {
          const buf = await arch.readEntry(ent.path);
          if (buf) parseMappedImagesIni(buf.toString('latin1'), mappedImages);
        }
      }
    }

    const ready = archives.length > 0 && mappedImages.size > 0;
    this.stores.set(gameId, {
      dir: gameDir,
      ready,
      archives,
      mappedImages,
      tgaCache: new Map(),
      pngCache: new Map(),
    });
    return { gameId, dir: gameDir, ready, archiveCount: archives.length };
  }

  getStatus(gameId) {
    const s = this.stores.get(gameId);
    if (!s) return { dir: '', ready: false, archiveCount: 0 };
    return { dir: s.dir, ready: s.ready, archiveCount: s.archives.length };
  }

  async getMappedImagePng(gameId, imageName) {
    const store = this.stores.get(gameId);
    if (!store || !store.ready || !imageName) return null;

    const key = imageName.trim().toUpperCase();
    if (store.pngCache.has(key)) return store.pngCache.get(key);

    const mi = store.mappedImages.get(key);
    if (!mi) {
      store.pngCache.set(key, null);
      return null;
    }

    const texKey = mi.texture.toLowerCase();
    let tga = store.tgaCache.get(texKey);
    if (tga === undefined) {
      let buf = null;
      for (const arch of store.archives) {
        buf =
          (await arch.readEntry(`Art/Textures/${mi.texture}`)) ||
          (await arch.readEntry(`Data/English/Art/Textures/${mi.texture}`));
        if (buf) break;
      }
      tga = buf ? decodeTga(buf) : null;
      store.tgaCache.set(texKey, tga);
    }

    if (!tga) {
      store.pngCache.set(key, null);
      return null;
    }

    const cropped = cropRgba(tga, mi.left, mi.top, mi.right, mi.bottom);
    if (!cropped) {
      store.pngCache.set(key, null);
      return null;
    }

    const png = encodeRgbaToPng(cropped.width, cropped.height, cropped.rgba);
    store.pngCache.set(key, png);
    return png;
  }
}
