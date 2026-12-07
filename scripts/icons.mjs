// Reproducible, dependency-free PNG rendition of icons/icon.svg.
import { deflateSync } from 'node:zlib';
import { writeFile, mkdir } from 'node:fs/promises';
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, bytes) {
  const name = Buffer.from(type), size = Buffer.alloc(4), crc = Buffer.alloc(4);
  size.writeUInt32BE(bytes.length); crc.writeUInt32BE(crc32(Buffer.concat([name, bytes])));
  return Buffer.concat([size, name, bytes, crc]);
}
function distance(px, py, x1, y1, x2, y2) {
  const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
  return Math.hypot(px - x1 - t * (x2 - x1), py - y1 - t * (y2 - y1));
}
const segments = [[186,186,326,326],[157,215,215,157],[297,355,355,297],[128,206,206,128],[306,384,384,306]];
await mkdir('icons', { recursive: true });
for (const [filename, size] of [['icon-192.png',192], ['icon-512.png',512], ['icon-maskable-512.png',512], ['apple-touch-icon.png',180]]) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = (x + .5) * 512 / size, py = (y + .5) * 512 / size;
    const d = Math.min(...segments.map(s => distance(px, py, ...s)));
    const blend = Math.max(0, Math.min(1, (14 - d) * size / 512 + .5));
    const offset = y * (size * 3 + 1) + 1 + x * 3;
    [[23,213],[44,238],[39,167]].forEach(([bg, fg], i) => { raw[offset + i] = Math.round(bg + blend * (fg - bg)); });
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(size,0); header.writeUInt32BE(size,4); header[8] = 8; header[9] = 2;
  await writeFile(`icons/${filename}`, Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT',deflateSync(raw)), chunk('IEND',Buffer.alloc(0))]));
}
console.log('Iconos PNG generados.');
