// Generates valid PNG PWA icons (192x192, 512x512, maskable 512x512) using Node built-in zlib
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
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
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function drawIcon(size, maskable) {
  const buf = Buffer.alloc(size * size * 4);
  const FOREST = [153, 27, 27, 255]; // Festive Christmas Velvet Red
  const CREAM = [255, 248, 247, 255]; // Snow White
  const BEIGE = [253, 236, 236, 255]; // Soft Frost
  const RED = [220, 38, 38, 255]; // Bright Santa Red
  const GOLD = [229, 169, 60, 255]; // Christmas Gold

  const pad = maskable ? 0.16 : 0.0;
  const scale = 1 - pad * 2;

  const setPixel = (x, y, col) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const idx = (y * size + x) * 4;
    buf[idx] = col[0];
    buf[idx + 1] = col[1];
    buf[idx + 2] = col[2];
    buf[idx + 3] = col[3];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Background
      setPixel(x, y, FOREST);

      // Normalized coords inside safe zone
      const nx = (x / size - pad) / scale;
      const ny = (y / size - pad) / scale;

      // Subtle gold inner border
      const margin = 0.09;
      const border = 0.015;
      if (
        nx >= margin &&
        nx <= 1 - margin &&
        ny >= margin &&
        ny <= 1 - margin &&
        (nx < margin + border ||
          nx > 1 - margin - border ||
          ny < margin + border ||
          ny > 1 - margin - border)
      ) {
        setPixel(x, y, [88, 108, 78, 255]);
      }

      // Gift box body
      if (nx >= 0.30 && nx <= 0.70 && ny >= 0.45 && ny <= 0.76) {
        setPixel(x, y, CREAM);
      }

      // Gift box lid
      if (nx >= 0.26 && nx <= 0.74 && ny >= 0.36 && ny <= 0.46) {
        setPixel(x, y, BEIGE);
      }

      // Vertical red ribbon
      if (nx >= 0.465 && nx <= 0.535 && ny >= 0.36 && ny <= 0.76) {
        setPixel(x, y, RED);
      }

      // Gold bow loops
      const dxL = (nx - 0.42) / 0.09;
      const dyL = (ny - 0.31) / 0.055;
      const dxR = (nx - 0.58) / 0.09;
      const dyR = (ny - 0.31) / 0.055;
      if (dxL * dxL + dyL * dyL <= 1 || dxR * dxR + dyR * dyR <= 1) {
        setPixel(x, y, GOLD);
      }

      // Gold sparkle dot top-right
      const sx = nx - 0.74;
      const sy = ny - 0.25;
      if (sx * sx + sy * sy <= 0.028 * 0.028) {
        setPixel(x, y, GOLD);
      }
    }
  }
  return encodePNG(size, size, buf);
}

const outDir = path.join(__dirname, "..", "public", "icons");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "icon-192.png"), drawIcon(192, false));
fs.writeFileSync(path.join(outDir, "icon-512.png"), drawIcon(512, false));
fs.writeFileSync(path.join(outDir, "icon-maskable-512.png"), drawIcon(512, true));
console.log("Generated PWA PNG icons successfully.");

