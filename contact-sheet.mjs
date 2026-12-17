// Contact sheet of candidate photos: node tools/contact-sheet.mjs out.jpg cand1.json [cand2.json ...]
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const sharp = require(process.env.SHARP || 'sharp');
const UA = { 'User-Agent': 'CLIMORA-build/1.0 (educational weather site)' };
const [out, ...files] = process.argv.slice(2);
const items = [];
for (const f of files) for (const [q, arr] of Object.entries(JSON.parse(fs.readFileSync(f)))) for (const x of arr) items.push({ ...x, q });
const W = 320, H = 200, cols = 6;
const tiles = [];
for (let i = 0; i < items.length; i++) {
  const url = items[i].thumb.replace(/\/1920px-/, '/320px-');
  let buf;
  for (let t = 0; t < 4 && !buf; t++) { const r = await fetch(url, { headers: UA }); if (r.ok) buf = Buffer.from(await r.arrayBuffer()); else await new Promise(r => setTimeout(r, 3000)); }
  if (!buf) continue;
  const img = await sharp(buf).resize(W, H, { fit: 'cover' }).toBuffer();
  const lbl = Buffer.from(`<svg width="${W}" height="${H}"><rect width="44" height="26" fill="black"/><text x="6" y="19" font-size="18" fill="yellow" font-family="Arial">${i}</text></svg>`);
  tiles.push({ input: await sharp(img).composite([{ input: lbl }]).toBuffer(), left: (tiles.length % cols) * W, top: Math.floor(tiles.length / cols) * H, i });
  await new Promise(r => setTimeout(r, 300));
}
const rows = Math.ceil(tiles.length / cols);
await sharp({ create: { width: cols * W, height: rows * H, channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 70 }).toFile(out);
fs.writeFileSync(out + '.json', JSON.stringify(items.map((x, i) => ({ i, q: x.q, title: x.title, w: x.w, lic: x.lic, artist: x.artist.slice(0, 60) })), null, 0));
console.log(tiles.length, 'tiles');
