// Searches Wikimedia Commons for openly licensed photos and writes candidates + a contact sheet.
// Usage: node tools/commons-search.mjs out.json "query 1" "query 2" ...
import fs from 'fs';
const UA = { 'User-Agent': 'CLIMORA-build/1.0 (educational weather site; contact via project README)' };
const API = 'https://commons.wikimedia.org/w/api.php';
const OK = /^(CC BY(-SA)? [0-9.]+|CC0|Public domain|PD.*)$/i;
const [out, ...queries] = process.argv.slice(2);
const res = {};
for (const q of queries) {
  const gen = q.startsWith('cat:') ? `generator=categorymembers&gcmtype=file&gcmlimit=40&gcmtitle=${encodeURIComponent('Category:' + q.slice(4))}` : `generator=search&gsrnamespace=6&gsrlimit=14&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}`;
  const u = `${API}?action=query&format=json&${gen}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1920`;
  let j; for (let t = 0; t < 6; t++) { const r = await fetch(u, { headers: UA }); const tx = await r.text(); try { j = JSON.parse(tx); break; } catch { await new Promise(r => setTimeout(r, 15000)); } }
  const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
  res[q] = pages.map(p => {
    const ii = p.imageinfo?.[0]; if (!ii) return null;
    const m = ii.extmetadata || {};
    const lic = m.LicenseShortName?.value || '';
    return { title: p.title, w: ii.width, h: ii.height, lic, licUrl: m.LicenseUrl?.value || '', artist: (m.Artist?.value || '').replace(/<[^>]+>/g, '').trim(), page: ii.descriptionurl, thumb: ii.thumburl };
  }).filter(x => x && x.w >= 1800 && x.w > x.h * 1.2 && OK.test(x.lic)).slice(0, 6);
  console.log(q, res[q].length);
  await new Promise(r => setTimeout(r, 5000));
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
