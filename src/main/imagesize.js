// A picture's width and height, read from its first bytes: PNG, JPEG, GIF and WebP. No decoding.
'use strict';
const fs = require('fs');

function fromBuffer(b) {
  if (!b || b.length < 24) return null;
  // PNG: the IHDR chunk comes first
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  // GIF
  if (b.toString('latin1', 0, 3) === 'GIF') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  // WebP: lossy, lossless or extended
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.length >= 30) {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 }; }
    if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    return null;
  }
  // JPEG: walk the segments to the frame header
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = b.readUInt16BE(i + 2);
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}

/** The size of a picture file; null when it can't tell. Reads the first 64 KB, more for a JPEG whose header is further in. */
function ofFile(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    for (const size of [64 * 1024, 1024 * 1024]) {
      const buf = Buffer.alloc(size);
      const n = fs.readSync(fd, buf, 0, size, 0);
      const got = fromBuffer(buf.subarray(0, n));
      if (got || n < size || !(buf[0] === 0xff && buf[1] === 0xd8)) return got;
    }
    return null;
  } catch { return null; } finally { if (fd != null) try { fs.closeSync(fd); } catch { /* closed */ } }
}

module.exports = { fromBuffer, ofFile };
