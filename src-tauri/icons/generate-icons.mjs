// Generates placeholder ToolHub Overlay icons (no external deps).
// A dark rounded tile with an accent-blue "pill", echoing the overlay concept.
// Replace later with real art via `npm run tauri icon <path-to-1024.png>`.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = dirname(fileURLToPath(import.meta.url));
const SS = 3; // supersampling for smooth edges

const TILE = [21, 23, 28];
const ACCENT = [59, 130, 246];

function roundedRectCover(x, y, w, h, cx, cy, rw, rh, r) {
  // distance-to-rounded-rect inside test for point (x,y)
  const left = cx - rw / 2,
    top = cy - rh / 2;
  const px = x - left,
    py = y - top;
  if (px < 0 || py < 0 || px > rw || py > rh) return false;
  // corner regions
  const ix = Math.min(px, rw - px);
  const iy = Math.min(py, rh - py);
  if (ix >= r || iy >= r) return true;
  const dx = r - ix,
    dy = r - iy;
  return dx * dx + dy * dy <= r * r;
}

function render(size) {
  const buf = Buffer.alloc(size * size * 4); // RGBA
  const s = size * SS;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const fx = x * SS + sx + 0.5;
          const fy = y * SS + sy + 0.5;
          let pr = 0,
            pg = 0,
            pb = 0,
            pa = 0;
          // tile
          if (
            roundedRectCover(fx, fy, s, s, s / 2, s / 2, s, s, 0.22 * s)
          ) {
            [pr, pg, pb, pa] = [TILE[0], TILE[1], TILE[2], 255];
          }
          // accent pill on top
          const pw = 0.62 * s,
            ph = 0.26 * s;
          if (
            roundedRectCover(fx, fy, s, s, s / 2, s / 2, pw, ph, ph / 2)
          ) {
            [pr, pg, pb, pa] = [ACCENT[0], ACCENT[1], ACCENT[2], 255];
          }
          r += pr;
          g += pg;
          b += pb;
          a += pa;
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      buf[o] = Math.round(r / n);
      buf[o + 1] = Math.round(g / n);
      buf[o + 2] = Math.round(b / n);
      buf[o + 3] = Math.round(a / n);
    }
  }
  return buf;
}

// --- minimal PNG encoder (RGBA, 8-bit) ---
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (~c) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodePng(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // rest 0 (compression, filter, interlace)
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- ICO wrapping a PNG (Vista+ allows PNG-encoded entries) ---
function encodeIco(pngBuf, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // count
  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size; // width (0 => 256)
  entry[1] = size >= 256 ? 0 : size; // height
  entry[2] = 0; // palette
  entry[3] = 0;
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // offset
  return Buffer.concat([header, entry, pngBuf]);
}

const png = (n) => encodePng(n, render(n));

writeFileSync(join(OUT, "32x32.png"), png(32));
writeFileSync(join(OUT, "128x128.png"), png(128));
const png256 = png(256);
writeFileSync(join(OUT, "128x128@2x.png"), png256);
writeFileSync(join(OUT, "icon.png"), png256);
writeFileSync(join(OUT, "icon.ico"), encodeIco(png256, 256));

console.log("icons written to", OUT);
