/**
 * Generates crisp PNG PWA icons (192x192, 512x512, maskable 512x512, and 180x180 apple-touch-icon)
 * using pure Node.js zlib without external image dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BG = [14, 17, 22, 255]; // #0E1116
const GOLD = [245, 197, 66, 255]; // #F5C542
const RING = [95, 82, 42, 255]; // Subtle gold outline for recessed dots
const FRAME = [60, 56, 36, 255];

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderIcon(size, { maskable = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  // Safe-zone scaling: maskable icons keep artwork within central 72% (14% margin on all sides)
  const scale = maskable ? 0.72 : 1.0;
  const cx = size / 2;
  const cy = size / 2;

  // Braille cell for 'S': dots 2, 3, 4 raised; dots 1, 5, 6 recessed
  const colOffset = size * 0.125 * scale;
  const rowStep = size * 0.218 * scale;
  const raisedR = size * 0.082 * scale;
  const recessedR = size * 0.072 * scale;
  const strokeW = Math.max(2, size * 0.018 * scale);

  const dots = [
    { x: cx - colOffset, y: cy - rowStep, raised: false }, // Dot 1
    { x: cx - colOffset, y: cy, raised: true },            // Dot 2
    { x: cx - colOffset, y: cy + rowStep, raised: true },  // Dot 3
    { x: cx + colOffset, y: cy - rowStep, raised: true },  // Dot 4
    { x: cx + colOffset, y: cy, raised: false },           // Dot 5
    { x: cx + colOffset, y: cy + rowStep, raised: false }, // Dot 6
  ];

  const borderInset = size * 0.06;
  const borderWidth = Math.max(2, size * 0.016);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let color = BG;

      // Subtle inner border for non-maskable icons
      if (!maskable) {
        const nearEdge =
          x >= borderInset &&
          x <= size - borderInset &&
          y >= borderInset &&
          y <= size - borderInset &&
          (x <= borderInset + borderWidth ||
            x >= size - borderInset - borderWidth ||
            y <= borderInset + borderWidth ||
            y >= size - borderInset - borderWidth);
        if (nearEdge) {
          color = FRAME;
        }
      }

      for (const dot of dots) {
        const dx = x + 0.5 - dot.x;
        const dy = y + 0.5 - dot.y;
        const dist = Math.hypot(dx, dy);

        if (dot.raised) {
          if (dist <= raisedR) {
            color = GOLD;
            break;
          }
        } else {
          if (dist <= recessedR && dist >= recessedR - strokeW) {
            color = RING;
            break;
          }
        }
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = color[3];
    }
  }

  return encodePNG(size, size, rgba);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderIcon(192));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderIcon(512));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderIcon(512, { maskable: true }));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180));

console.log('Generated PWA PNG icons in public/');
