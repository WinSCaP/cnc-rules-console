/**
 * Pure zero-dependency Command & Conquer MIX / SHP (TD/RA1 & TS/RA2/YR) / PAL -> PNG decoder.
 *
 * Supports:
 * - Unencrypted TD/RA1 MIX archives
 * - Extended RA1 / TS / RA2 / YR MIX archives (including Blowfish-encrypted headers!)
 * - Nested MIX archives (e.g. hires.mix inside REDALERT.MIX; cameo.mix inside ra2.mix/ra2md.mix)
 * - RA1 SHP (TD format with LCW / Format80 + Format40 XOR delta decompression)
 * - RA2 / YR SHP (TS format with raw and RLE-Zero scanline compression)
 * - 6-bit VGA PAL palettes (768 bytes) -> 32-bit RGBA -> PNG via node:zlib
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

// ============================================================================
// CRC32 (IEEE 802.3) — used for PNG chunks AND RA2/YR MIX filename hashing
// ============================================================================
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ============================================================================
// MIX Filename Hash Functions
// ============================================================================

/** Classic TD / RA1 MIX ID hash */
export function hashFilenameRA1(filename) {
  const upper = filename.toUpperCase();
  const len = upper.length;
  let id = 0;
  for (let i = 0; i < len; i += 4) {
    let chunk = 0;
    for (let j = 0; j < 4 && i + j < len; j++) {
      chunk |= (upper.charCodeAt(i + j) & 0xff) << (j * 8);
    }
    id = ((((id << 1) | (id >>> 31)) >>> 0) + (chunk >>> 0)) >>> 0;
  }
  return id >>> 0;
}

/** Tiberian Sun / Red Alert 2 / Yuri's Revenge MIX ID hash */
export function hashFilenameRA2(filename) {
  const upper = filename.toUpperCase();
  const l = upper.length;
  const a = l >> 2;
  const rem = l & 3;
  const paddedLen = rem ? l + (4 - rem) : l;
  const buf = Buffer.alloc(paddedLen);
  for (let i = 0; i < l; i++) {
    buf[i] = upper.charCodeAt(i) & 0xff;
  }
  if (rem) {
    buf[l] = l - (a << 2);
    const fillByte = buf[a << 2];
    for (let i = l + 1; i < paddedLen; i++) {
      buf[i] = fillByte;
    }
  }
  return crc32(buf);
}

// ============================================================================
// Westwood Key Decryption (RSA-like modPow with Westwood public key) + Blowfish
// ============================================================================
const WESTWOOD_PUBKEY_B64 = 'AihRvNoIbTn85FZRYNZRcT+i6KpU+maCsEqr3Q5q+LDB5tH7Tz2qQ38V';
const WESTWOOD_MODULUS = (() => {
  const raw = Buffer.from(WESTWOOD_PUBKEY_B64, 'base64');
  // Decode 40-byte big-endian? Actually Westwood DER/ASN.1 pubkey stores modulus big-endian after 2-byte prefix
  // Standard Westwood pubkey bytes (ASN.1 integer: 0x02 0x28 [40 bytes] 0x02 0x03 0x01 0x00 0x01):
  // Let's parse ASN.1 SEQUENCE/INTEGER cleanly:
  // raw = 02 28 <40-byte modulus> 02 03 01 00 01 (or raw[0]=0x02, len=raw[1]...)
  // Actually AihRvNoIbTn85FZRYNZRcT+i6KpU+maCsEqr3Q5q+LDB5tH7Tz2qQ38V = 42 bytes:
  // byte 0 = 0x02, byte 1 = 0x28 (40 bytes modulus) -> 40 bytes = bytes 2..41!
  let n = 0n;
  for (let i = 2; i < 42; i++) {
    n = (n << 8n) | BigInt(raw[i]);
  }
  return n;
})();
const WESTWOOD_EXPONENT = 0x10001n;

function modPow(base, exp, mod) {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

/**
 * Decrypt 80-byte Westwood encrypted key block into 56-byte Blowfish key.
 * Splits 80 bytes into two 40-byte little-endian big integers, raises to 0x10001 mod N,
 * and takes the low 39 bytes from chunk 0 + low 17 bytes from chunk 1 (total 56 bytes).
 */
export function decryptWestwoodKey(keyBlock80) {
  const out = Buffer.alloc(56);
  const blockSize = 40;
  let outPos = 0;

  for (let blk = 0; blk < 2; blk++) {
    let val = 0n;
    for (let i = blockSize - 1; i >= 0; i--) {
      val = (val << 8n) | BigInt(keyBlock80[blk * blockSize + i]);
    }
    let dec = modPow(val, WESTWOOD_EXPONENT, WESTWOOD_MODULUS);
    const take = blk === 0 ? 39 : 17;
    for (let i = 0; i < take; i++) {
      out[outPos++] = Number(dec & 0xffn);
      dec >>= 8n;
    }
  }
  return out;
}

// Standard Blowfish P-array and S-boxes (initial hex digits of pi)
const BF_ORIG_P = [
  0x243f6a88, 0x85a308d3, 0x13198a2e, 0x03707344, 0xa4093822, 0x299f31d0,
  0x082efa98, 0xec4e6c89, 0x452821e6, 0x38d01377, 0xbe5466cf, 0x34e90c6c,
  0xc0ac29b7, 0xc97c50dd, 0x3f84d5b5, 0xb5470917, 0x9216d5d9, 0x8979fb1b,
];

// Generate standard pi fractional hex digits via Bailey–Borwein–Plouffe or store S-boxes?
// Wait: Blowfish S-boxes are 1024 uint32s (4 KB). Let's compute them deterministically using
// a clean spigot/Machin BigInt pi generator (15 lines, 100% exact, 0 KB table bloat)!
const BF_ORIG_S = (() => {
  // Machin formula: pi/4 = 4*atan(1/5) - atan(1/239)
  // Need (18 + 1024) * 32 = 33,344 bits of fractional pi -> ~34,000 bits precision
  const BITS = 33600n;
  const ONE = 1n << BITS;

  function atanInv(k) {
    const kBig = BigInt(k);
    const k2 = kBig * kBig;
    let term = ONE / kBig;
    let sum = term;
    let n = 3n;
    let sign = -1n;
    while (term !== 0n) {
      term = term / k2;
      const delta = term / n;
      if (delta === 0n) break;
      sum += sign * delta;
      sign = -sign;
      n += 2n;
    }
    return sum;
  }

  const piScaled = (4n * (4n * atanInv(5) - atanInv(239))) & (ONE - 1n);
  // Extract words starting after the 18 P-array words (18 * 32 = 576 bits)
  const s = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  let shift = BITS - 32n * 18n;
  for (let box = 0; box < 4; box++) {
    for (let i = 0; i < 256; i++) {
      shift -= 32n;
      s[box][i] = Number((piScaled >> shift) & 0xffffffffn) >>> 0;
    }
  }
  return s;
})();

class Blowfish {
  constructor(keyBuf) {
    this.P = new Uint32Array(BF_ORIG_P);
    this.S = BF_ORIG_S.map((box) => new Uint32Array(box));

    let j = 0;
    for (let i = 0; i < 18; i++) {
      let data = 0;
      for (let k = 0; k < 4; k++) {
        data = ((data << 8) | keyBuf[j]) >>> 0;
        j = (j + 1) % keyBuf.length;
      }
      this.P[i] = (this.P[i] ^ data) >>> 0;
    }

    let l = 0;
    let r = 0;
    for (let i = 0; i < 18; i += 2) {
      [l, r] = this.encryptBlock(l, r);
      this.P[i] = l;
      this.P[i + 1] = r;
    }
    for (let box = 0; box < 4; box++) {
      for (let i = 0; i < 256; i += 2) {
        [l, r] = this.encryptBlock(l, r);
        this.S[box][i] = l;
        this.S[box][i + 1] = r;
      }
    }
  }

  F(x) {
    const a = (x >>> 24) & 0xff;
    const b = (x >>> 16) & 0xff;
    const c = (x >>> 8) & 0xff;
    const d = x & 0xff;
    let y = (this.S[0][a] + this.S[1][b]) >>> 0;
    y = (y ^ this.S[2][c]) >>> 0;
    return (y + this.S[3][d]) >>> 0;
  }

  encryptBlock(l, r) {
    const P = this.P;
    for (let i = 0; i < 16; i++) {
      l = (l ^ P[i]) >>> 0;
      r = (this.F(l) ^ r) >>> 0;
      const tmp = l; l = r; r = tmp;
    }
    const tmp = l; l = r; r = tmp;
    r = (r ^ P[16]) >>> 0;
    l = (l ^ P[17]) >>> 0;
    return [l, r];
  }

  decryptBlock(l, r) {
    const P = this.P;
    for (let i = 17; i > 1; i--) {
      l = (l ^ P[i]) >>> 0;
      r = (this.F(l) ^ r) >>> 0;
      const tmp = l; l = r; r = tmp;
    }
    const tmp = l; l = r; r = tmp;
    r = (r ^ P[1]) >>> 0;
    l = (l ^ P[0]) >>> 0;
    return [l, r];
  }

  decryptBuffer(buf) {
    const out = Buffer.alloc(buf.length);
    for (let off = 0; off + 8 <= buf.length; off += 8) {
      const l = buf.readUInt32BE(off);
      const r = buf.readUInt32BE(off + 4);
      const [dl, dr] = this.decryptBlock(l, r);
      out.writeUInt32BE(dl, off);
      out.writeUInt32BE(dr, off + 4);
    }
    return out;
  }
}

// ============================================================================
// MIX Archive Reader (supports file-backed & nested Buffer-backed slices)
// ============================================================================

export class MixArchive {
  /**
   * @param {object} source - { filePath, baseOffset, byteLength }
   */
  constructor(source) {
    this.filePath = source.filePath;
    this.baseOffset = source.baseOffset || 0;
    this.byteLength = source.byteLength;
    this.bodyOffset = 0;
    this.entries = new Map(); // uint32 id -> { id, offset, size }
  }

  async readSlice(relOffset, length) {
    const fh = await fs.open(this.filePath, 'r');
    try {
      const buf = Buffer.alloc(length);
      await fh.read(buf, 0, length, this.baseOffset + relOffset);
      return buf;
    } finally {
      await fh.close();
    }
  }

  async parseHeader() {
    const head = await this.readSlice(0, Math.min(100, this.byteLength));
    if (head.length < 6) return;

    const firstWord = head.readUInt16LE(0);
    if (firstWord !== 0) {
      // Classic TD/RA1 unencrypted MIX
      const count = firstWord;
      const idxSize = count * 12;
      const idxBuf = await this.readSlice(6, idxSize);
      this.bodyOffset = 6 + idxSize;
      this._loadIndex(idxBuf, count);
      return;
    }

    // Extended MIX header (4-byte flags)
    const flags = head.readUInt32LE(0);
    const isEncrypted = (flags & 0x00020000) !== 0;

    if (!isEncrypted) {
      const count = head.readUInt16LE(4);
      const idxSize = count * 12;
      const idxBuf = await this.readSlice(10, idxSize);
      this.bodyOffset = 10 + idxSize;
      this._loadIndex(idxBuf, count);
      return;
    }

    // Encrypted MIX: 4-byte flags + 80-byte RSA key block + Blowfish encrypted header
    if (head.length < 92) return;
    const keyBlock = head.subarray(4, 84);
    const bfKey = decryptWestwoodKey(keyBlock);
    const bf = new Blowfish(bfKey);

    const firstEncBlock = head.subarray(84, 92);
    const firstDec = bf.decryptBuffer(firstEncBlock);
    const count = firstDec.readUInt16LE(0);
    // Sanity check count
    if (count > 30000) return;

    const totalHeaderPlain = 6 + count * 12;
    const paddedEncLen = Math.ceil(totalHeaderPlain / 8) * 8;
    const encHeader = await this.readSlice(84, paddedEncLen);
    const decHeader = bf.decryptBuffer(encHeader);

    this.bodyOffset = 84 + paddedEncLen;
    this._loadIndex(decHeader.subarray(6, 6 + count * 12), count);
  }

  _loadIndex(idxBuf, count) {
    for (let i = 0; i < count; i++) {
      const off = i * 12;
      if (off + 12 > idxBuf.length) break;
      const id = idxBuf.readUInt32LE(off);
      const offset = idxBuf.readUInt32LE(off + 4);
      const size = idxBuf.readUInt32LE(off + 8);
      this.entries.set(id, { id, offset, size });
    }
  }

  getEntryByName(filename, engine = 'ra1') {
    const id = engine === 'ra1' ? hashFilenameRA1(filename) : hashFilenameRA2(filename);
    return this.entries.get(id) || null;
  }

  async readFileByName(filename, engine = 'ra1') {
    const ent = this.getEntryByName(filename, engine);
    if (!ent) return null;
    return this.readSlice(this.bodyOffset + ent.offset, ent.size);
  }

  async openNestedMix(filename, engine = 'ra1') {
    const ent = this.getEntryByName(filename, engine);
    if (!ent) return null;
    const nested = new MixArchive({
      filePath: this.filePath,
      baseOffset: this.baseOffset + this.bodyOffset + ent.offset,
      byteLength: ent.size,
    });
    await nested.parseHeader();
    return nested;
  }
}

// ============================================================================
// PAL Palette Decoder (768 bytes -> Uint8Array(1024) RGBA)
// ============================================================================

export function decodePalette(palBuf) {
  const rgba = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const r6 = palBuf[i * 3] & 0x3f;
    const g6 = palBuf[i * 3 + 1] & 0x3f;
    const b6 = palBuf[i * 3 + 2] & 0x3f;
    rgba[i * 4] = (r6 << 2) | (r6 >> 4);
    rgba[i * 4 + 1] = (g6 << 2) | (g6 >> 4);
    rgba[i * 4 + 2] = (b6 << 2) | (b6 >> 4);
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

// ============================================================================
// LCW (Format80) Decompressor + RA1 SHP (TD) Frame 0 Decoder
// ============================================================================

export function decompressLCW(src, srcOffset, destSize) {
  const dest = new Uint8Array(destSize);
  let sp = srcOffset;
  let dp = 0;

  while (sp < src.length && dp < destSize) {
    const cmd = src[sp++];
    if ((cmd & 0x80) === 0) {
      // Short relative copy: 0cccccc c + byte2
      const count = ((cmd >> 4) & 0x07) + 3;
      const rel = ((cmd & 0x0f) << 8) | src[sp++];
      let copyPos = dp - rel;
      for (let i = 0; i < count && dp < destSize; i++) {
        dest[dp++] = copyPos >= 0 ? dest[copyPos++] : 0;
      }
    } else if ((cmd & 0x40) === 0) {
      // Raw bytes: 10cccccc (count = cmd & 0x3f; 0 means end of stream!)
      const count = cmd & 0x3f;
      if (count === 0) break;
      for (let i = 0; i < count && dp < destSize && sp < src.length; i++) {
        dest[dp++] = src[sp++];
      }
    } else if (cmd === 0xfe) {
      // Run-length fill: 0xFE, uint16 count, uint8 value
      const count = src[sp] | (src[sp + 1] << 8);
      sp += 2;
      const val = src[sp++];
      for (let i = 0; i < count && dp < destSize; i++) {
        dest[dp++] = val;
      }
    } else if (cmd === 0xff) {
      // Long absolute copy: 0xFF, uint16 count, uint16 pos
      const count = src[sp] | (src[sp + 1] << 8);
      const pos = src[sp + 2] | (src[sp + 3] << 8);
      sp += 4;
      for (let i = 0; i < count && dp < destSize; i++) {
        dest[dp++] = dest[pos + i];
      }
    } else {
      // Medium absolute copy: 11cccccc, uint16 pos
      const count = (cmd & 0x3f) + 3;
      const pos = src[sp] | (src[sp + 1] << 8);
      sp += 2;
      for (let i = 0; i < count && dp < destSize; i++) {
        dest[dp++] = dest[pos + i];
      }
    }
  }

  return dest;
}

/** Apply Westwood Format40 (XOR delta) decompression in-place on `dest`. */
function applyXorDelta(dest, src, startOffset) {
  let sp = startOffset;
  let dp = 0;
  const maxLen = dest.length;

  while (sp < src.length && dp < maxLen) {
    const cmd = src[sp++];
    if (cmd === 0x00) {
      // Short XOR-fill: 0x00, count, value
      const count = src[sp++];
      const val = src[sp++];
      for (let i = 0; i < count && dp < maxLen; i++) dest[dp++] ^= val;
    } else if ((cmd & 0x80) === 0) {
      // Short XOR-copy: 0ccccccc followed by count raw bytes
      for (let i = 0; i < cmd && dp < maxLen && sp < src.length; i++) dest[dp++] ^= src[sp++];
    } else {
      const low = cmd & 0x7f;
      if (low !== 0) {
        // Short skip: 1ccccccc
        dp += low;
      } else {
        // Long command: 0x80 followed by uint16 word
        if (sp + 2 > src.length) break;
        const word = src[sp] | (src[sp + 1] << 8);
        sp += 2;
        if (word === 0) break; // End of stream
        if ((word & 0x8000) === 0) {
          // Long skip
          dp += word;
        } else if ((word & 0x4000) === 0) {
          // Long XOR-copy
          const count = word & 0x3fff;
          for (let i = 0; i < count && dp < maxLen && sp < src.length; i++) dest[dp++] ^= src[sp++];
        } else {
          // Long XOR-fill
          const count = word & 0x3fff;
          const val = src[sp++];
          for (let i = 0; i < count && dp < maxLen; i++) dest[dp++] ^= val;
        }
      }
    }
  }
}

/** Decode frame 0 of a Red Alert 1 (TD/RA1) SHP cameo into { width, height, indices }. */
export function decodeShpRA1Frame0(shpBuf) {
  return decodeShpRA1Frame(shpBuf, 0);
}

/** Decode frame `targetIdx` (or peak frame when `targetIdx < 0`) of an RA1 SHP. */
export function decodeShpRA1Frame(shpBuf, targetIdx = 0) {
  if (!shpBuf || shpBuf.length < 22) return null;
  const numImages = shpBuf.readUInt16LE(0);
  const width = shpBuf.readUInt16LE(6);
  const height = shpBuf.readUInt16LE(8);
  if (numImages === 0 || width === 0 || height === 0 || width > 512 || height > 512) {
    return null;
  }

  const goal =
    targetIdx < 0
      ? Math.min(numImages - 1, Math.max(0, Math.floor(numImages * 0.35)))
      : Math.min(numImages - 1, targetIdx);

  const pixelCount = width * height;
  const frames = [];
  const offToFrame = new Map();

  for (let i = 0; i <= goal; i++) {
    const hdrOff = 14 + i * 8;
    if (hdrOff + 8 > shpBuf.length) break;
    const rawOff = shpBuf.readUInt32LE(hdrOff);
    const refOff = shpBuf.readUInt32LE(hdrOff + 4);
    const format = (rawOff >>> 24) & 0xff;
    const offset = rawOff & 0x00ffffff;
    if (offset >= shpBuf.length) return frames[frames.length - 1] ? { width, height, indices: frames[frames.length - 1] } : null;

    let buf;
    if (format === 0x80) {
      buf = decompressLCW(shpBuf, offset, pixelCount);
    } else if (format === 0x40 && i > 0) {
      buf = new Uint8Array(frames[i - 1]);
      applyXorDelta(buf, shpBuf, offset);
    } else if (format === 0x20) {
      const refOffset = refOff & 0x00ffffff;
      const base = offToFrame.get(refOffset) || frames[i - 1] || new Uint8Array(pixelCount);
      buf = new Uint8Array(base);
      applyXorDelta(buf, shpBuf, offset);
    } else {
      buf = new Uint8Array(pixelCount);
      shpBuf.copy(buf, 0, offset, Math.min(shpBuf.length, offset + pixelCount));
    }
    frames.push(buf);
    offToFrame.set(offset, buf);
  }

  if (!frames.length) return null;
  return { width, height, indices: frames[frames.length - 1] };
}

// ============================================================================
// RA2 / Yuri's Revenge / Tiberian Sun SHP (TS Format) Decoder
// ============================================================================

/** Decode frame 0 of a Red Alert 2 / Yuri's Revenge SHP cameo into { width, height, indices }. */
export function decodeShpRA2Frame0(shpBuf) {
  return decodeShpRA2Frame(shpBuf, 0);
}

/** Decode frame `targetIdx` (or peak visual area frame when `targetIdx < 0`) of a TS/RA2/YR SHP. */
export function decodeShpRA2Frame(shpBuf, targetIdx = 0) {
  if (!shpBuf || shpBuf.length < 32) return null;
  const zero = shpBuf.readUInt16LE(0);
  const width = shpBuf.readUInt16LE(2);
  const height = shpBuf.readUInt16LE(4);
  const numImages = shpBuf.readUInt16LE(6);
  if (zero !== 0 || numImages === 0 || width === 0 || height === 0 || width > 512 || height > 512) {
    return null;
  }

  let frameIdx = targetIdx;
  if (targetIdx < 0) {
    // Pick the frame with the largest non-empty bounding box in the first 65% (peak explosion!)
    const maxScan = Math.max(1, Math.min(numImages, Math.ceil(numImages * 0.65)));
    let bestIdx = 0;
    let bestArea = -1;
    for (let i = 0; i < maxScan; i++) {
      const hdr = 8 + i * 24;
      if (hdr + 24 > shpBuf.length) break;
      const fw = shpBuf.readUInt16LE(hdr + 4);
      const fh = shpBuf.readUInt16LE(hdr + 6);
      const off = shpBuf.readUInt32LE(hdr + 20);
      if (off > 0 && off < shpBuf.length && fw * fh > bestArea) {
        bestArea = fw * fh;
        bestIdx = i;
      }
    }
    frameIdx = bestIdx;
  } else {
    frameIdx = Math.min(numImages - 1, targetIdx);
  }

  const hdr = 8 + frameIdx * 24;
  if (hdr + 24 > shpBuf.length) return null;
  const fx = shpBuf.readUInt16LE(hdr);
  const fy = shpBuf.readUInt16LE(hdr + 2);
  const fw = shpBuf.readUInt16LE(hdr + 4);
  const fh = shpBuf.readUInt16LE(hdr + 6);
  const flags = shpBuf[hdr + 8];
  const dataOffset = shpBuf.readUInt32LE(hdr + 20);

  if (dataOffset === 0 || dataOffset >= shpBuf.length || fw === 0 || fh === 0) {
    return null;
  }

  const indices = new Uint8Array(width * height);
  const isRle = (flags & 2) !== 0;

  if (!isRle) {
    let sp = dataOffset;
    for (let row = 0; row < fh; row++) {
      const dstY = fy + row;
      if (dstY >= height) break;
      for (let col = 0; col < fw; col++) {
        if (sp >= shpBuf.length) break;
        const dstX = fx + col;
        if (dstX < width) {
          indices[dstY * width + dstX] = shpBuf[sp];
        }
        sp++;
      }
    }
  } else {
    // RLE-Zero per scanline: uint16 lineLen (includes the 2-byte length)
    let sp = dataOffset;
    for (let row = 0; row < fh; row++) {
      if (sp + 2 > shpBuf.length) break;
      const lineLen = shpBuf.readUInt16LE(sp);
      const lineEnd = Math.min(shpBuf.length, sp + lineLen);
      sp += 2;
      const dstY = fy + row;
      let col = 0;
      while (sp < lineEnd && col < fw) {
        const b = shpBuf[sp++];
        if (b === 0) {
          if (sp >= lineEnd) break;
          const run = shpBuf[sp++];
          col += run;
        } else {
          if (dstY < height && fx + col < width) {
            indices[dstY * width + (fx + col)] = b;
          }
          col++;
        }
      }
      sp = lineEnd;
    }
  }

  return { width, height, indices };
}

// ============================================================================
// Pure Zero-Dependency PNG Encoder (Indexed Pixels + Palette -> PNG Buffer)
// ============================================================================

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function encodeIndexedToPng(width, height, indices, paletteRgba, transparentZero = false) {
  // Raw PNG scanlines: 1 filter byte (0) + width * 4 RGBA bytes per row
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const rowOff = y * stride;
    raw[rowOff] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      const idx = indices[y * width + x];
      const pOff = idx * 4;
      const dst = rowOff + 1 + x * 4;
      if (transparentZero && idx === 0) {
        raw[dst] = 0;
        raw[dst + 1] = 0;
        raw[dst + 2] = 0;
        raw[dst + 3] = 0;
      } else {
        raw[dst] = paletteRgba[pOff];
        raw[dst + 1] = paletteRgba[pOff + 1];
        raw[dst + 2] = paletteRgba[pOff + 2];
        raw[dst + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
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
// Game Asset Manager (Auto-loads MIX archives + extracts Cameo PNGs on demand)
// ============================================================================

async function fileExists(p) {
  try {
    const st = await fs.stat(p);
    return st.isFile() ? st : null;
  } catch {
    return null;
  }
}

async function openMixFile(filePath) {
  const st = await fileExists(filePath);
  if (!st) return null;
  const mix = new MixArchive({ filePath, baseOffset: 0, byteLength: st.size });
  await mix.parseHeader();
  return mix;
}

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

export class MixAssetStore {
  constructor() {
    // gameId -> { dir, ready, archives: [], palette, pngCache: Map(nameLower -> Buffer|null) }
    this.stores = new Map();
  }

  async configureGame(gameId, mixDir) {
    if (!mixDir) {
      this.stores.set(gameId, { dir: '', ready: false, archives: [], palette: null, pngCache: new Map() });
      return { gameId, dir: '', ready: false };
    }

    const archives = [];
    let palette = null;
    let animPalette = null;
    const engine = gameId === 'ra1' || gameId === 'ra1r' ? 'ra1' : 'ra2';

    try {
      if (gameId === 'ra1' || gameId === 'ra1r') {
        // Priority order: EXPAND2.MIX (Aftermath), EXPAND.MIX (Counterstrike), HIRES1.MIX,
        // REDALERT.MIX -> hires.mix / lores.mix / conquer.mix / local.mix
        for (const name of ['EXPAND2.MIX', 'EXPAND.MIX', 'HIRES1.MIX']) {
          const p = await findCaseInsensitiveFile(mixDir, name);
          if (p) {
            const m = await openMixFile(p);
            if (m) archives.push(m);
          }
        }
        const raMixPath = await findCaseInsensitiveFile(mixDir, 'REDALERT.MIX');
        if (raMixPath) {
          const raMix = await openMixFile(raMixPath);
          if (raMix) {
            for (const sub of ['hires.mix', 'lores.mix', 'conquer.mix', 'local.mix']) {
              const nested = await raMix.openNestedMix(sub, 'ra1');
              if (nested) archives.push(nested);
            }
            archives.push(raMix);
          }
        }
        // MAIN.MIX (CD) and MAIN1..MAIN4.MIX (Steam/EA TUC) hold conquer.mix (explosions: atomsfx.shp, fball1.shp, frag1.shp, piff.shp, etc.)
        for (const mainName of ['MAIN.MIX', 'MAIN1.MIX', 'MAIN2.MIX']) {
          const mainMixPath = await findCaseInsensitiveFile(mixDir, mainName);
          if (!mainMixPath) continue;
          const mainMix = await openMixFile(mainMixPath);
          if (!mainMix) continue;
          let gotConquer = false;
          for (const sub of ['conquer.mix', 'general.mix']) {
            const nested = await mainMix.openNestedMix(sub, 'ra1');
            if (nested) {
              archives.push(nested);
              if (sub === 'conquer.mix') gotConquer = true;
            }
          }
          archives.push(mainMix);
          if (gotConquer) break;
        }
        // Also check standalone hires.mix / conquer.mix / local.mix if extracted
        for (const name of ['hires.mix', 'conquer.mix', 'local.mix']) {
          const p = await findCaseInsensitiveFile(mixDir, name);
          if (p) {
            const m = await openMixFile(p);
            if (m) archives.push(m);
          }
        }
        // Load RA1 temperat.pal
        for (const arch of archives) {
          const palBuf = await arch.readFileByName('temperat.pal', 'ra1');
          if (palBuf && palBuf.length >= 768) {
            palette = decodePalette(palBuf);
            animPalette = palette;
            break;
          }
        }
      } else if (gameId === 'ts') {
        // Tiberian Sun + Firestorm:
        // Firestorm cameos live in expand01.mix -> ecache01.mix,
        // Base TS cameos & explosions live in TIBSUN.MIX -> conquer.mix / cache.mix
        for (const topName of ['expand01.mix', 'patch.mix', 'TIBSUN.MIX', 'sidecd01.mix', 'sidecd02.mix']) {
          const p = await findCaseInsensitiveFile(mixDir, topName);
          if (!p) continue;
          const topMix = await openMixFile(p);
          if (!topMix) continue;
          const lowerTop = topName.toLowerCase();
          if (lowerTop === 'expand01.mix') {
            for (const sub of ['ecache01.mix', 'elocal01.mix', 'e01sc01.mix', 'e01sc02.mix']) {
              const nested = await topMix.openNestedMix(sub, 'ra2');
              if (nested) archives.push(nested);
            }
          } else if (lowerTop === 'tibsun.mix') {
            for (const sub of ['conquer.mix', 'cache.mix', 'local.mix', 'sidec01.mix', 'sidec02.mix']) {
              const nested = await topMix.openNestedMix(sub, 'ra2');
              if (nested) archives.push(nested);
            }
          }
          archives.push(topMix);
        }
        // Loose mixes if extracted
        for (const loose of ['ecache01.mix', 'conquer.mix', 'cache.mix']) {
          const p = await findCaseInsensitiveFile(mixDir, loose);
          if (p) {
            const m = await openMixFile(p);
            if (m) archives.push(m);
          }
        }
        for (const arch of archives) {
          if (!palette) {
            const palBuf = await arch.readFileByName('cameo.pal', 'ra2');
            if (palBuf && palBuf.length >= 768) palette = decodePalette(palBuf);
          }
          if (!animPalette) {
            const animPalBuf =
              (await arch.readFileByName('anim.pal', 'ra2')) ||
              (await arch.readFileByName('unittem.pal', 'ra2'));
            if (animPalBuf && animPalBuf.length >= 768) animPalette = decodePalette(animPalBuf);
          }
          if (palette && animPalette) break;
        }
      } else if (gameId === 'ra2' || gameId === 'yr') {
        // Cameo icons live inside language.mix -> cameo.mix (RA2) and langmd.mix -> cameomd.mix (YR),
        // Explosion SHPs & anim.pal live inside ra2.mix / ra2md.mix -> conquer.mix / conqmd.mix / cache.mix / cachemd.mix!
        const topFiles =
          gameId === 'yr'
            ? ['langmd.mix', 'ra2md.mix', 'language.mix', 'ra2.mix']
            : ['language.mix', 'ra2.mix'];
        for (const topName of topFiles) {
          const p = await findCaseInsensitiveFile(mixDir, topName);
          if (!p) continue;
          const topMix = await openMixFile(p);
          if (!topMix) continue;
          const subNames = topName.includes('md')
            ? ['cameomd.mix', 'conqmd.mix', 'cachemd.mix', 'localmd.mix']
            : ['cameo.mix', 'conquer.mix', 'cache.mix', 'local.mix'];
          for (const sub of subNames) {
            const nested = await topMix.openNestedMix(sub, 'ra2');
            if (nested) archives.push(nested);
          }
          archives.push(topMix);
        }
        // Also check loose cameo.mix / cameomd.mix / conquer.mix / conqmd.mix / cache.mix
        for (const loose of ['cameomd.mix', 'cameo.mix', 'conqmd.mix', 'conquer.mix', 'cachemd.mix', 'cache.mix']) {
          const p = await findCaseInsensitiveFile(mixDir, loose);
          if (p) {
            const m = await openMixFile(p);
            if (m) archives.push(m);
          }
        }
        // Load cameo.pal and anim.pal
        for (const arch of archives) {
          if (!palette) {
            const palBuf = await arch.readFileByName('cameo.pal', 'ra2');
            if (palBuf && palBuf.length >= 768) palette = decodePalette(palBuf);
          }
          if (!animPalette) {
            const animPalBuf =
              (await arch.readFileByName('anim.pal', 'ra2')) ||
              (await arch.readFileByName('unittem.pal', 'ra2'));
            if (animPalBuf && animPalBuf.length >= 768) animPalette = decodePalette(animPalBuf);
          }
          if (palette && animPalette) break;
        }
      }
    } catch {
      // Directory unreadable or missing MIX files -> gracefully stay not ready
    }

    const ready = archives.length > 0 && palette !== null;
    const store = {
      dir: mixDir,
      engine,
      ready,
      archives,
      palette,
      animPalette: animPalette || palette,
      pngCache: new Map(),
      animPngCache: new Map(),
    };
    this.stores.set(gameId, store);
    return { gameId, dir: mixDir, ready, archiveCount: archives.length };
  }

  getStatus(gameId) {
    const s = this.stores.get(gameId);
    if (!s) return { dir: '', ready: false, archiveCount: 0 };
    return { dir: s.dir, ready: s.ready, archiveCount: s.archives.length };
  }

  /**
   * Extract and render a cameo SHP (e.g. "4TNKICON" or "GIICON") to PNG Buffer.
   * Returns null if not found or MIX not configured.
   */
  async getCameoPng(gameId, iconBaseName) {
    const store = this.stores.get(gameId);
    if (!store || !store.ready || !iconBaseName) return null;

    const clean = iconBaseName.replace(/\.shp$/i, '').trim();
    if (!clean) return null;
    const cacheKey = clean.toLowerCase();
    if (store.pngCache.has(cacheKey)) {
      return store.pngCache.get(cacheKey);
    }

    const shpName = `${clean}.shp`;
    let shpBuf = null;
    for (const arch of store.archives) {
      shpBuf = await arch.readFileByName(shpName, store.engine);
      if (shpBuf) break;
    }

    if (!shpBuf) {
      store.pngCache.set(cacheKey, null);
      return null;
    }

    const frame =
      store.engine === 'ra1' ? decodeShpRA1Frame0(shpBuf) : decodeShpRA2Frame0(shpBuf);
    if (!frame) {
      store.pngCache.set(cacheKey, null);
      return null;
    }

    const png = encodeIndexedToPng(
      frame.width,
      frame.height,
      frame.indices,
      store.palette,
      store.engine !== 'ra1'
    );
    store.pngCache.set(cacheKey, png);
    return png;
  }

  /**
   * Extract and render a peak frame of an explosion/animation SHP (e.g. "TWLT070", "ATOMSFX", "NUKEANIM")
   * to a transparent PNG Buffer using the animation palette.
   */
  async getAnimPng(gameId, animBaseName) {
    const store = this.stores.get(gameId);
    if (!store || !store.ready || !animBaseName) return null;

    const clean = animBaseName.replace(/\.shp$/i, '').trim();
    if (!clean) return null;
    const cacheKey = clean.toLowerCase();
    if (store.animPngCache.has(cacheKey)) {
      return store.animPngCache.get(cacheKey);
    }

    const shpName = `${clean}.shp`;
    let shpBuf = null;
    for (const arch of store.archives) {
      shpBuf = await arch.readFileByName(shpName, store.engine);
      if (shpBuf) break;
    }

    if (!shpBuf) {
      store.animPngCache.set(cacheKey, null);
      return null;
    }

    const frame =
      store.engine === 'ra1' ? decodeShpRA1Frame(shpBuf, -1) : decodeShpRA2Frame(shpBuf, -1);
    if (!frame) {
      store.animPngCache.set(cacheKey, null);
      return null;
    }

    const png = encodeIndexedToPng(
      frame.width,
      frame.height,
      frame.indices,
      store.animPalette || store.palette,
      true
    );
    store.animPngCache.set(cacheKey, png);
    return png;
  }
}
