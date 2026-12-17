// Japan map: terrain shading and contours (Copernicus DEM sample), gridded forecast layer
// (Open-Meteo JMA model, 1° grid, bilinear), isobars with H/L centres, and animated wind streaks.
import { D, gridFrame, gridVal, elevAt } from './data.js';
import { LAYERS, layerVal } from './scales.js';
import { t, cityName, num } from './i18n.js';
const M = { ready: false, cache: new Map() };
export const jmap = M;
const LAPSE = .0065;
export function initMap(o) {
  Object.assign(M, o); // canvas, svg, box, getTime, getLayer, flags, onPick, selected, reduced, markerText, markerAria
  M.proj = d3.geoMercator();
  const E = D.elev;
  M.contours = d3.contours().size([E.w, E.h]).thresholds([200, 500, 1000, 1500, 2000, 2500, 3000])(E.z)
    .map(c => ({ value: c.value, geo: { type: 'MultiPolygon', coordinates: c.coordinates.map(p => p.map(r => r.map(([gx, gy]) => [E.lon0 + (gx - .5) * E.step, E.lat0 - (gy - .5) * E.step]))) } }));
  const rs = () => {
    const r = M.box.getBoundingClientRect(); if (!r.width) return;
    M.W = r.width; M.H = r.height; M.dpr = Math.min(2, devicePixelRatio || 1);
    M.canvas.width = M.W * M.dpr; M.canvas.height = M.H * M.dpr;
    d3.select(M.svg).attr('viewBox', `0 0 ${M.W} ${M.H}`);
    const narrow = M.W < 700;
    M.proj.fitExtent([[narrow ? 10 : 300, 76], [M.W - (narrow ? 10 : 330), M.H - (narrow ? 20 : 110)]], { type: 'MultiPoint', coordinates: [[123.5, 24], [146, 45.6]] });
    M.base = null; M.cache.clear(); draw(true);
  };
  new ResizeObserver(rs).observe(M.box);
  M.parts = Array.from({ length: 1600 }, () => ({ x: Math.random(), y: Math.random(), a: Math.random() * 80 | 0 }));
  M.trail = document.createElement('canvas');
  M.ready = true;
  const loop = () => { if (M.visible() && M.W) animate(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
function baseLayer() {
  const { W, H, proj, dpr } = M, c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr;
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a1a2c'); g.addColorStop(1, '#04101b'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const path = d3.geoPath(proj, x);
  const s = 3, cw = Math.ceil(W / s), ch = Math.ceil(H / s), img = x.createImageData(cw, ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const ll = proj.invert([i * s, j * s]); const e = elevAt(ll[0], ll[1]);
    const dzx = elevAt(ll[0] + .12, ll[1]) - elevAt(ll[0] - .12, ll[1]), dzy = elevAt(ll[0], ll[1] + .12) - elevAt(ll[0], ll[1] - .12);
    const sh = Math.max(-1, Math.min(1, (-dzx * .7 + dzy * .7) / 2200)), tt = Math.min(1, e / 2800), k = (j * cw + i) * 4;
    img.data[k] = 70 + tt * 90 + sh * 70; img.data[k + 1] = 92 + tt * 60 + sh * 62; img.data[k + 2] = 72 + tt * 52 + sh * 50; img.data[k + 3] = 255;
  }
  const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch; tmp.getContext('2d').putImageData(img, 0, 0);
  x.save(); x.beginPath(); path(D.jp); x.clip(); x.imageSmoothingEnabled = true; x.drawImage(tmp, 0, 0, cw * s, ch * s);
  for (const cc of M.contours) { x.beginPath(); path(cc.geo); x.strokeStyle = `rgba(240,245,240,${cc.value >= 1500 ? .3 : .15})`; x.lineWidth = cc.value % 1000 === 0 ? .9 : .5; x.stroke(); }
  x.restore();
  x.beginPath(); path(D.jp); x.strokeStyle = 'rgba(230,240,248,.75)'; x.lineWidth = .9; x.stroke();
  x.beginPath(); path(d3.geoGraticule().step([5, 5])()); x.strokeStyle = 'rgba(170,205,235,.08)'; x.lineWidth = 1; x.stroke();
  return c;
}
function fieldFrame(layer, gi) {
  const key = layer + gi; if (M.cache.has(key)) return M.cache.get(key);
  const J = D.grids.japan, L = LAYERS[layer], lut = L.ramp.L, fr = { i: gi, f: 0 };
  const s = 4, cw = Math.ceil(M.W / s), ch = Math.ceil(M.H / s), c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const x = c.getContext('2d'), img = x.createImageData(cw, ch);
  const gv = (f, lo, la) => gridVal(J, f, lo, la, fr);
  // outside the 1° JMA grid, fill from the coarse global grid so the field covers the whole map
  const G = D.grids.global, gfr = G ? gridFrame(G, J.times[gi]) : null, gvG = (f, lo, la) => gridVal(G, f, lo, la, gfr);
  // model grid-node elevation for lapse-rate downscaling (approximation from the DEM sample)
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const [lo, la] = M.proj.invert([i * s, j * s]); let v = layerVal(gv, layer, lo, la), coarse = 0; if (!Number.isFinite(v) && gfr) { v = layerVal(gvG, layer, lo, la); coarse = 1; } if (!Number.isFinite(v)) continue;
    if (layer === 'temp') { const gx = Math.round(lo), gy = Math.round(la); v += LAPSE * (elevAt(gx, gy) - elevAt(lo, la)); }
    const k = L.ramp.lut(v), o = (j * cw + i) * 4; img.data[o] = lut[k]; img.data[o + 1] = lut[k + 1]; img.data[o + 2] = lut[k + 2]; img.data[o + 3] = lut[k + 3] * L.alpha * (coarse ? .45 : 1);
  }
  x.putImageData(img, 0, 0); M.cache.set(key, c); if (M.cache.size > 30) M.cache.delete(M.cache.keys().next().value);
  return c;
}
let lastKey = '';
export function draw(force) {
  if (!M.ready || !M.W) return;
  const J = D.grids.japan, fr = gridFrame(J, M.getTime()), layer = M.getLayer();
  const key = layer + (fr ? fr.i + ':' + fr.f.toFixed(2) : 'x') + M.flags.isobars();
  if (!force && key === lastKey) return; lastKey = key;
  if (!M.base) M.base = baseLayer();
  const x = M.canvas.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(M.base, 0, 0); x.setTransform(M.dpr, 0, 0, M.dpr, 0, 0);
  M.fr = fr;
  if (fr) {
    x.imageSmoothingEnabled = true;
    x.globalAlpha = layer === 'cloud' ? .9 : .78; x.drawImage(fieldFrame(layer, fr.i), 0, 0, M.W, M.H);
    if (fr.f > .01) { x.globalAlpha = (layer === 'cloud' ? .9 : .78) * fr.f; x.drawImage(fieldFrame(layer, fr.i + 1), 0, 0, M.W, M.H); }
    x.globalAlpha = 1;
    x.beginPath(); d3.geoPath(M.proj, x)(D.jp); x.strokeStyle = 'rgba(240,246,250,.55)'; x.lineWidth = .8; x.stroke();
  }
  M.snapshot = x.getImageData(0, 0, M.canvas.width, M.canvas.height);
  drawSvg(fr);
  M.noData?.(!fr);
}
function drawSvg(fr) {
  const svg = d3.select(M.svg), J = D.grids.japan;
  let gIso = svg.select('g.iso'); if (gIso.empty()) { gIso = svg.append('g').attr('class', 'iso'); svg.append('g').attr('class', 'pts'); }
  gIso.selectAll('*').remove();
  if (fr && M.flags.isobars()) {
    // isobars from the 1° pressure field, upsampled ×4 for smooth lines
    const up = 4, w = (J.w - 1) * up + 1, h = (J.h - 1) * up + 1, vals = new Float64Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) vals[j * w + i] = gridVal(J, 'm', J.lon0 + i / up * J.dLon, J.lat0 + j / up * J.dLat, fr);
    const ext = d3.extent(vals), th = d3.range(Math.ceil(ext[0] / 4) * 4, ext[1], 4);
    const cs = d3.contours().size([w, h]).thresholds(th)(Array.from(vals));
    const toGeo = c => ({ type: 'MultiPolygon', coordinates: c.coordinates.map(p => p.map(r => r.map(([gx, gy]) => [J.lon0 + gx / up * J.dLon, J.lat0 + gy / up * J.dLat]))) });
    const path = d3.geoPath(M.proj);
    gIso.selectAll('path').data(cs).join('path').attr('d', c => path(toGeo(c))).attr('fill', 'none').attr('stroke', c => c.value % 20 === 0 ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.38)').attr('stroke-width', c => c.value % 20 === 0 ? 1.4 : .9);
    // labels: one per contour at its first ring midpoint
    for (const c of cs) { const ring = c.coordinates[0]?.[0]; if (!ring || ring.length < 30) continue; const [gx, gy] = ring[Math.floor(ring.length / 3)]; const p = M.proj([J.lon0 + gx / up * J.dLon, J.lat0 + gy / up * J.dLat]); if (!p || p[0] < 20 || p[0] > M.W - 20 || p[1] < 70 || p[1] > M.H - 20) continue; gIso.append('text').attr('x', p[0]).attr('y', p[1]).attr('class', 'isoLbl').attr('text-anchor', 'middle').attr('fill', '#fff').attr('font-size', 10.5).attr('paint-order', 'stroke').attr('stroke', 'rgba(4,10,18,.85)').attr('stroke-width', 3).text(c.value); }
    // H / L centres: local extrema on the 1° grid (3x3 neighbourhood, interior only)
    for (let j = 2; j < J.h - 2; j++) for (let i = 2; i < J.w - 2; i++) {
      const v = gridVal(J, 'm', J.lon0 + i * J.dLon, J.lat0 + j * J.dLat, fr); let mx = true, mn = true;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { if (!di && !dj) continue; const q = gridVal(J, 'm', J.lon0 + (i + di) * J.dLon, J.lat0 + (j + dj) * J.dLat, fr); if (q >= v) mx = false; if (q <= v) mn = false; }
      if (!mx && !mn) continue; const p = M.proj([J.lon0 + i * J.dLon, J.lat0 + j * J.dLat]); if (!p) continue;
      const g = gIso.append('g').attr('transform', `translate(${p[0]},${p[1]})`).attr('role', 'img').attr('aria-label', `${mx ? t('map.high') : t('map.low')} ${num(v)} hPa`);
      g.append('text').attr('text-anchor', 'middle').attr('font-size', 22).attr('font-weight', 700).attr('fill', mx ? '#7fb8ff' : '#ff8a7a').attr('paint-order', 'stroke').attr('stroke', 'rgba(4,10,18,.85)').attr('stroke-width', 4).text(mx ? t('map.H') : t('map.L'));
      g.append('text').attr('y', 14).attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', '#fff').attr('paint-order', 'stroke').attr('stroke', 'rgba(4,10,18,.85)').attr('stroke-width', 3).text(num(v));
    }
  }
  // place buttons
  const pts = D.places.filter(p => p.preset).map(p => ({ p, xy: M.proj([p.lon, p.lat]) }));
  const g = svg.select('g.pts').selectAll('g.cityPt').data(pts, d => d.p.id);
  const en = g.enter().append('g').attr('class', 'cityPt').attr('tabindex', 0).attr('role', 'button')
    .on('click', (e, d) => M.onPick(d.p)).on('keydown', (e, d) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); M.onPick(d.p); } });
  en.append('circle').attr('class', 'ring').attr('r', 9).attr('fill', 'rgba(4,8,14,.6)').attr('stroke', 'rgba(255,255,255,.7)');
  en.append('circle').attr('r', 3.3).attr('fill', '#fff');
  en.append('text').attr('x', 12).attr('y', 4).attr('fill', '#fff').attr('font-size', 12).attr('font-weight', 600).attr('paint-order', 'stroke').attr('stroke', 'rgba(4,8,14,.85)').attr('stroke-width', 3.5);
  const all = en.merge(g).attr('transform', d => `translate(${d.xy[0]},${d.xy[1]})`).attr('aria-label', d => M.markerAria(d.p)).attr('aria-pressed', d => d.p === M.selected());
  all.select('circle.ring').attr('stroke', d => d.p === M.selected() ? '#f4b860' : 'rgba(255,255,255,.7)').attr('stroke-width', d => d.p === M.selected() ? 3 : 1);
  all.select('text').text(d => `${cityName(d.p)} ${M.markerText(d.p)}`);
  const placed = []; // avoid overlapping labels; the selected place always shows
  all.sort((a, b) => (b.p === M.selected()) - (a.p === M.selected())).each(function (d) {
    const tx = this.querySelector('text'); tx.style.display = ''; const w = tx.getComputedTextLength() + 14, box = [d.xy[0] + 10, d.xy[1] - 9, w, 17];
    const hit = d.p !== M.selected() && placed.some(b => box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1]);
    if (hit) tx.style.display = 'none'; else placed.push(box);
  });
}
// animated wind streaks drawn on top of the static frame
function animate() {
  draw();
  if (!M.flags.particles() || M.reduced() || !M.fr || !M.snapshot) return;
  const x = M.canvas.getContext('2d'), J = D.grids.japan, fr = M.fr, layer = M.getLayer();
  const tr = M.trail; if (tr.width !== M.canvas.width) { tr.width = M.canvas.width; tr.height = M.canvas.height; }
  const tx = tr.getContext('2d'); tx.setTransform(1, 0, 0, 1, 0, 0);
  tx.globalCompositeOperation = 'destination-in'; tx.fillStyle = 'rgba(0,0,0,.92)'; tx.fillRect(0, 0, tr.width, tr.height); tx.globalCompositeOperation = 'source-over';
  tx.setTransform(M.dpr, 0, 0, M.dpr, 0, 0); tx.lineWidth = 1.2; tx.lineCap = 'round';
  const L = LAYERS[layer === 'temp' ? 'temp' : 'wind'], lut = L.ramp.L, NB = 16, bk = Array.from({ length: NB }, () => []);
  for (const p of M.parts) {
    const X = p.x * M.W, Y = p.y * M.H, [lo, la] = M.proj.invert([X, Y]);
    const u = gridVal(J, 'u', lo, la, fr), v = gridVal(J, 'v', lo, la, fr);
    if (!Number.isFinite(u) || p.a-- < 0) { p.x = Math.random(); p.y = Math.random(); p.a = 40 + Math.random() * 60 | 0; continue; }
    const sp = Math.hypot(u, v), sc = .55; const nx = X + u * sc, ny = Y - v * sc;
    const val = layer === 'temp' ? gridVal(J, 't', lo, la, fr) : sp * 3.6, bi = Math.max(0, Math.min(NB - 1, Math.floor((val - L.ramp.lo) / (L.ramp.hi - L.ramp.lo) * NB)));
    bk[bi].push(X, Y, nx, ny); p.x = nx / M.W; p.y = ny / M.H;
  }
  for (let b = 0; b < NB; b++) { const a = bk[b]; if (!a.length) continue; const k = L.ramp.lut(L.ramp.lo + (b + .5) / NB * (L.ramp.hi - L.ramp.lo));
    tx.strokeStyle = layer === 'temp' ? `rgb(${Math.min(255, lut[k] + 50)},${Math.min(255, lut[k + 1] + 50)},${Math.min(255, lut[k + 2] + 50)})` : `rgba(255,255,255,${.45 + .5 * b / NB})`;
    tx.beginPath(); for (let i = 0; i < a.length; i += 4) { tx.moveTo(a[i], a[i + 1]); tx.lineTo(a[i + 2], a[i + 3]); } tx.stroke(); }
  x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(M.snapshot, 0, 0); x.drawImage(tr, 0, 0);
}
export function sampleAt(lon, lat) { const J = D.grids.japan, fr = gridFrame(J, M.getTime()); if (!fr) return null; const gv = (f, lo, la) => gridVal(J, f, lo, la, fr); return { t: gv('t', lon, lat), p: gv('p', lon, lat), c: gv('c', lon, lat), w: layerVal(gv, 'wind', lon, lat), m: gv('m', lon, lat) }; }
