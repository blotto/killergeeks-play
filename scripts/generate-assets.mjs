import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { resolve } from 'node:path';

const publicDir = resolve(process.cwd(), 'public');

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, c]);
}

function encodePng(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y += 1) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function makeIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      setPx(x, y, 11, 12, 15, 255);
      // Outer subtle border
      if (x === 1 || y === 1 || x === size - 2 || y === size - 2) {
        setPx(x, y, 42, 49, 66, 255);
      }
    }
  }
  // Centered ember play triangle inside KillerGeeks mark
  const pad = Math.round(size * 0.28);
  const left = pad;
  const right = size - pad;
  const cy = size / 2;
  for (let x = left; x <= right; x += 1) {
    const t = (x - left) / Math.max(1, right - left);
    const halfH = Math.round((1 - t) * (size * 0.26));
    for (let y = Math.round(cy - halfH); y <= Math.round(cy + halfH); y += 1) {
      setPx(x, y, 224, 106, 69, 255);
    }
  }
  return buf;
}

function buildIco(png16, png32) {
  const entries = [
    { size: 16, data: png16 },
    { size: 32, data: png32 },
  ];
  const header = Buffer.alloc(6 + entries.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach((e, idx) => {
    const base = 6 + idx * 16;
    header[base] = e.size;
    header[base + 1] = e.size;
    header[base + 2] = 0;
    header[base + 3] = 0;
    header.writeUInt16LE(1, base + 4);
    header.writeUInt16LE(32, base + 6);
    header.writeUInt32LE(e.data.length, base + 8);
    header.writeUInt32LE(offset, base + 12);
    offset += e.data.length;
  });
  return Buffer.concat([header, ...entries.map((e) => e.data)]);
}

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="#0b0c0f" stroke="#242a38" stroke-width="1.5"/>
  <polygon points="11,8.5 24,16 11,23.5" fill="#e06a45"/>
</svg>
`;
writeFileSync(resolve(publicDir, 'favicon.svg'), faviconSvg);

const png16 = encodePng(16, 16, makeIconRgba(16));
const png32 = encodePng(32, 32, makeIconRgba(32));
const png180 = encodePng(180, 180, makeIconRgba(180));
writeFileSync(resolve(publicDir, 'favicon-32x32.png'), png32);
writeFileSync(resolve(publicDir, 'apple-touch-icon.png'), png180);
writeFileSync(resolve(publicDir, 'favicon.ico'), buildIco(png16, png32));

// 1200x630 Open Graph PNG card
const W = 1200;
const H = 630;
const og = Buffer.alloc(W * H * 4);
const fillRect = (x0, y0, w, h, r, g, b) => {
  for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x += 1) {
      const i = (y * W + x) * 4;
      og[i] = r;
      og[i + 1] = g;
      og[i + 2] = b;
      og[i + 3] = 255;
    }
  }
};
fillRect(0, 0, W, H, 11, 12, 15);
// Subtle inner frame
fillRect(36, 36, W - 72, 2, 36, 42, 58);
fillRect(36, H - 38, W - 72, 2, 36, 42, 58);
fillRect(36, 36, 2, H - 72, 36, 42, 58);
fillRect(W - 38, 36, 2, H - 72, 36, 42, 58);
// Ember accent bar & play emblem box
fillRect(96, 148, 220, 220, 18, 20, 26);
fillRect(96, 148, 220, 4, 224, 106, 69);
for (let x = 164; x <= 264; x += 1) {
  const t = (x - 164) / 100;
  const hh = Math.round((1 - t) * 58);
  fillRect(x, 258 - hh, 1, hh * 2, 224, 106, 69);
}
// Decorative arcade stat bars on right
fillRect(380, 174, 620, 44, 241, 242, 245);
fillRect(380, 248, 460, 22, 56, 189, 248);
fillRect(380, 304, 540, 16, 152, 160, 176);
fillRect(380, 340, 420, 16, 101, 109, 126);
fillRect(380, 412, 260, 48, 224, 106, 69);

writeFileSync(resolve(publicDir, 'og-card.png'), encodePng(W, H, og));
console.log('Generated favicon.svg, favicon.ico, favicon-32x32.png, apple-touch-icon.png, og-card.png');
