'use strict';

// Phones save a photo as the sensor saw it, plus a tag that says how to turn
// it. The engines ignore that tag and drop it, which leaves upright photos
// lying on their side. Clarix reads the tag first and either turns the pixels
// or writes the tag back.

const fsp = require('fs').promises;

const isJpeg = (p) => /\.jpe?g$/i.test(p);

// Walks the JPEG segments before the picture data: [marker, start, end].
function* segments(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return;
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const marker = b[i + 1];
    if (marker === 0xda || marker === 0xd9) return;
    const end = i + 2 + b.readUInt16BE(i + 2);
    yield [marker, i, end];
    i = end;
  }
}

// 1 (upright) to 8, or 1 when there is no usable tag.
function orientationOf(b) {
  for (const [marker, start, end] of segments(b)) {
    if (marker !== 0xe1 || end > b.length || b.toString('latin1', start + 4, start + 8) !== 'Exif') continue;
    const t = start + 10;
    const le = b.toString('latin1', t, t + 2) === 'II';
    const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
    const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
    try {
      const ifd = t + u32(t + 4);
      for (let k = 0, n = u16(ifd); k < n; k++) {
        const at = ifd + 2 + k * 12;
        if (u16(at) === 0x112) { const v = u16(at + 8); return v >= 1 && v <= 8 ? v : 1; }
      }
    } catch { return 1; }
  }
  return 1;
}

async function readOrientation(file) {
  if (!isJpeg(file)) return 1;
  let fh;
  try {
    fh = await fsp.open(file, 'r');
    const { buffer, bytesRead } = await fh.read(Buffer.alloc(256 * 1024), 0, 256 * 1024, 0);
    return orientationOf(buffer.subarray(0, bytesRead));
  } catch { return 1; } finally { await fh?.close().catch(() => {}); }
}

// A JPEG with only the turning tag left: no camera, location or date.
function withOnlyOrientation(b, orientation) {
  const tag = Buffer.from([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8,
    0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]);
  const parts = [b.subarray(0, 2), tag];
  let from = 2;
  for (const [marker, start, end] of segments(b)) {
    if (marker !== 0xe1 && marker !== 0xed) continue; // EXIF, XMP and IPTC
    parts.push(b.subarray(from, start));
    from = end;
  }
  parts.push(b.subarray(from));
  return Buffer.concat(parts);
}

async function keepOnlyOrientation(file, orientation) {
  await fsp.writeFile(file, withOnlyOrientation(await fsp.readFile(file), orientation));
}

// Turns 4-byte pixels the way the tag asks. → { data, width, height }
function turnPixels(src, w, h, orientation) {
  const swap = orientation >= 5;
  const W = swap ? h : w, H = swap ? w : h;
  const from = new Uint32Array(src.buffer.slice(src.byteOffset, src.byteOffset + w * h * 4));
  const to = new Uint32Array(w * h);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let sx, sy;
      switch (orientation) {
        case 2: sx = w - 1 - x; sy = y; break;
        case 3: sx = w - 1 - x; sy = h - 1 - y; break;
        case 4: sx = x; sy = h - 1 - y; break;
        case 5: sx = y; sy = x; break;
        case 6: sx = y; sy = h - 1 - x; break;
        case 7: sx = w - 1 - y; sy = h - 1 - x; break;
        case 8: sx = w - 1 - y; sy = x; break;
        default: sx = x; sy = y;
      }
      to[y * W + x] = from[sy * w + sx];
    }
  }
  return { data: Buffer.from(to.buffer), width: W, height: H };
}

// Writes an upright PNG copy for an engine to read.
async function writeUpright(file, orientation, dest) {
  const { nativeImage } = require('electron');
  // The tag is removed first, so the decoder can't turn the picture as well.
  const image = nativeImage.createFromBuffer(withOnlyOrientation(await fsp.readFile(file), 1));
  const { width, height } = image.getSize();
  if (!width) throw new Error('The photo could not be read.');
  const t = turnPixels(image.toBitmap(), width, height, orientation);
  await fsp.writeFile(dest, nativeImage.createFromBitmap(t.data, { width: t.width, height: t.height }).toPNG());
}

module.exports = { orientationOf, readOrientation, withOnlyOrientation, keepOnlyOrientation, turnPixels, writeUpright };
