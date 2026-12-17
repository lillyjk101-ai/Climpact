// Sky effects drawn over the hero photograph. They are illustrations that follow the forecast,
// never imagery of the real sky. Effects: warm sunlight with rays and floating dust, drifting
// cloud banks, thick moving fog, rain with depth and splashes, swaying snow, and a soft lightning
// glow (at most one gentle glow every 7–12 s, none when "reduce flashing" or reduced motion is on).
let cv, x, W = 0, H = 0, mode = 'clear', raf = 0, drops = [], flakes = [], splash = [], motes = [], clouds = [], fogs = [], last = 0, glow = 0, nextBolt = 0, bolt = null;
let opts = { reduced: () => false, noFlash: () => false, enabled: () => true, photo: null };
const R = Math.random;
export function initFx(canvas, o) {
  cv = canvas; x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; Object.assign(opts, o);
  const rs = () => { const r = cv.getBoundingClientRect(); const d = Math.min(1.5, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); seed(); if (!raf) draw(performance.now()); };
  new ResizeObserver(rs).observe(cv); rs();
}
// ---- sprites, rendered once ----
function puff(w, h, n, col, seedA) {
  // many small, faint lobes, then a blur pass, so the cloud reads as soft vapour rather than circles
  const t0 = document.createElement('canvas'); t0.width = w; t0.height = h; const g = t0.getContext('2d');
  const lobes = n * 3;
  for (let i = 0; i < lobes; i++) {
    const t = i / lobes, px = w * (.1 + .8 * R()), py = h * (.38 + .34 * R() - .14 * Math.sin(t * 3.1)), r = h * (.08 + .2 * R());
    const gr = g.createRadialGradient(px, py - r * .3, 0, px, py, r);
    gr.addColorStop(0, `rgba(${col},${seedA * .55})`); gr.addColorStop(.6, `rgba(${col},${seedA * .25})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
  }
  // shaded underside and a soft top light
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(.5, 'rgba(160,170,185,0)'); sh.addColorStop(1, 'rgba(90,100,115,.45)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g2 = c.getContext('2d');
  if ('filter' in g2) { g2.filter = `blur(${Math.round(h / 26)}px)`; g2.drawImage(t0, 0, 0); g2.filter = 'none'; g2.globalAlpha = .55; g2.drawImage(t0, 0, 0); }
  else g2.drawImage(t0, 0, 0);
  return c;
}
let SPR = null;
function sprites() {
  if (SPR) return SPR;
  SPR = { cloud: [0, 1, 2, 3].map(() => puff(560, 240, 26, '236,240,246', .55)), fog: [0, 1, 2].map(() => puff(900, 260, 34, '226,232,238', .32)) };
  return SPR;
}
function seed() {
  const n = Math.round(W * H / 4200);
  drops = Array.from({ length: Math.min(380, n * .6 | 0) }, () => newDrop(true));
  flakes = Array.from({ length: Math.min(240, n * .4 | 0) }, () => ({ x: R() * W, y: R() * H, z: .3 + R() * .7, ph: R() * 6.28 }));
  motes = Array.from({ length: 26 }, () => ({ x: R() * W, y: R() * H, z: .3 + R() * .7, ph: R() * 6.28 }));
  const S = sprites();
  clouds = Array.from({ length: 6 }, (_, i) => ({ s: S.cloud[i % 4], x: R() * (W + 600) - 300, y: H * (.02 + R() * .42), k: .55 + R() * .9, v: 6 + R() * 10 }));
  fogs = Array.from({ length: 5 }, (_, i) => ({ s: S.fog[i % 3], x: R() * (W + 900) - 450, y: H * (.42 + (i / 8) * .5), k: 1 + R() * .8, v: (8 + R() * 10) * (i % 2 ? 1 : -1) }));
}
const newDrop = any => { const z = .25 + R() * .75; return { x: R() * (W + 200) - 100, y: any ? R() * H : -40 - R() * 200, z, l: 14 + z * 26, v: 14 + z * 18 }; };
export function setFx(m) {
  mode = m || 'clear'; nextBolt = performance.now() + 2500;
  const ph = opts.photo?.(); if (ph) ph.dataset.fx = opts.enabled() ? mode : 'none';
  if (!raf) raf = requestAnimationFrame(draw);
}
export const getFx = () => mode;
// ---- effects ----
function sunlight(t, dt) {
  const sx = W * .8, sy = H * .16, r = Math.max(W, H) * .75, pulse = 1 + Math.sin(t * .0007) * .04;
  x.globalCompositeOperation = 'screen';
  // warm wash over the whole frame, strongest near the sun
  let g = x.createRadialGradient(sx, sy, 0, sx, sy, r);
  g.addColorStop(0, 'rgba(255,248,225,.7)'); g.addColorStop(.035, `rgba(255,232,170,${.42 * pulse})`); g.addColorStop(.16, 'rgba(255,200,120,.15)'); g.addColorStop(.5, 'rgba(255,180,100,.04)'); g.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // god rays, slowly turning
  x.save(); x.translate(sx, sy); x.rotate(t * .000025);
  for (let i = 0; i < 12; i++) {
    x.rotate(Math.PI * 2 / 12); const w = 8 + (i % 3) * 10, a = .035 + (i % 4) * .012;
    const rg = x.createLinearGradient(0, 0, r, 0); rg.addColorStop(0, `rgba(255,236,190,${a})`); rg.addColorStop(1, 'rgba(255,236,190,0)');
    x.fillStyle = rg; x.beginPath(); x.moveTo(0, 0); x.lineTo(r, -w); x.lineTo(r, w); x.closePath(); x.fill();
  }
  x.restore();
  // anamorphic streak
  const st = x.createLinearGradient(sx - W * .6, 0, sx + W * .6, 0); st.addColorStop(0, 'rgba(255,220,170,0)'); st.addColorStop(.5, 'rgba(255,230,190,.16)'); st.addColorStop(1, 'rgba(255,220,170,0)');
  x.fillStyle = st; x.fillRect(sx - W * .6, sy - 2, W * 1.2, 4);
  // lens ghosts along the axis through the centre
  const cx = W / 2, cy = H / 2;
  [[.35, 26, .05], [.6, 14, .06], [1.25, 40, .035], [1.55, 9, .07]].forEach(([k, rr, a]) => { const px = sx + (cx - sx) * k * 2, py = sy + (cy - sy) * k * 2; const gg = x.createRadialGradient(px, py, 0, px, py, rr); gg.addColorStop(0, `rgba(255,214,160,${a})`); gg.addColorStop(1, 'rgba(255,214,160,0)'); x.fillStyle = gg; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill(); });
  // dust motes catching the light
  for (const m of motes) {
    m.x += Math.sin(t * .0004 + m.ph) * .15 + dt * 8 * m.z; m.y -= dt * 5 * m.z; if (m.y < -5) m.y = H + 5; if (m.x > W + 5) m.x = -5;
    const near = Math.max(0, 1 - Math.hypot(m.x - sx, m.y - sy) / (W * .7));
    x.fillStyle = `rgba(255,236,200,${.1 + near * .4})`; x.beginPath(); x.arc(m.x, m.y, .6 + m.z * 1.1, 0, 7); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
}
function moonGlow() {
  const sx = W * .8, sy = H * .16, g = x.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * .4);
  g.addColorStop(0, 'rgba(225,235,255,.55)'); g.addColorStop(.015, 'rgba(210,222,255,.35)'); g.addColorStop(.08, 'rgba(170,190,240,.10)'); g.addColorStop(1, 'rgba(120,140,200,0)');
  x.globalCompositeOperation = 'screen'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
}
function cloudBanks(dt, dark) {
  if (dark) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(60,70,84,.3)'); g.addColorStop(.6, 'rgba(60,70,84,.08)'); g.addColorStop(1, 'rgba(60,70,84,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  for (const c of clouds) {
    c.x += c.v * dt; if (c.x > W + 40) c.x = -c.s.width * c.k - 40;
    x.globalAlpha = dark ? .65 : .5; x.drawImage(c.s, c.x, c.y, c.s.width * c.k, c.s.height * c.k);
  }
  x.globalAlpha = 1;
}
function rain(dt, heavy) {
  x.strokeStyle = 'rgba(200,225,245,.5)'; x.lineCap = 'round';
  const wind = 3.2;
  for (const d of drops) {
    const k = dt * 60; d.y += d.v * k; d.x += wind * d.z * k;
    if (d.y > H) { if (R() < .35) splash.push({ x: d.x, y: H - R() * H * .18, a: 1, r: 1 }); Object.assign(d, newDrop(false)); }
    x.globalAlpha = .18 + d.z * (heavy ? .5 : .35); x.lineWidth = .6 + d.z * 1.1;
    x.beginPath(); x.moveTo(d.x, d.y); x.lineTo(d.x - wind * d.z * 1.6, d.y - d.l); x.stroke();
  }
  x.globalAlpha = 1; x.strokeStyle = 'rgba(215,235,250,.55)';
  splash = splash.filter(s => (s.a -= dt * 3) > 0);
  for (const s of splash) { s.r += dt * 26; x.globalAlpha = s.a * .6; x.lineWidth = .8; x.beginPath(); x.ellipse(s.x, s.y, s.r, s.r * .3, 0, 0, 7); x.stroke(); }
  x.globalAlpha = 1;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(70,90,110,.25)'); g.addColorStop(1, 'rgba(20,30,40,.1)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function snow(dt, t) {
  x.fillStyle = 'rgba(200,210,225,.10)'; x.fillRect(0, 0, W, H);
  for (const f of flakes) {
    const k = dt * 60; f.y += (.5 + f.z * 1.4) * k; f.x += Math.sin(t * .001 + f.ph) * .5 * f.z * k + .25 * k;
    if (f.y > H + 6) { f.y = -6; f.x = R() * W; } if (f.x > W + 6) f.x = -6;
    const r = .8 + f.z * 2.6; const g = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, r); g.addColorStop(0, `rgba(255,255,255,${.5 + f.z * .45})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(f.x, f.y, r, 0, 7); x.fill();
  }
}
function fog(dt) {
  // milky veil, densest near the ground, plus thick banks drifting both ways
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(214,222,230,.08)'); g.addColorStop(.55, 'rgba(214,222,230,.2)'); g.addColorStop(1, 'rgba(214,222,230,.32)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const f of fogs) {
    f.x += f.v * dt; const w = f.s.width * f.k;
    if (f.v > 0 && f.x > W + 40) f.x = -w - 40; if (f.v < 0 && f.x < -w - 40) f.x = W + 40;
    x.globalAlpha = .6; x.drawImage(f.s, f.x, f.y - f.s.height * f.k * .5, w, f.s.height * f.k);
  }
  x.globalAlpha = 1;
}
function makeBolt() { const pts = [[W * (.35 + R() * .4), 0]]; let [px, py] = pts[0]; while (py < H * .55) { px += (R() - .5) * 60; py += 20 + R() * 30; pts.push([px, py]); } return pts; }
function thunder(dt, t) {
  cloudBanks(dt, true); rain(dt, true);
  x.fillStyle = 'rgba(15,20,35,.22)'; x.fillRect(0, 0, W, H);
  if (opts.noFlash() || opts.reduced()) return;
  if (t > nextBolt) { glow = 1; bolt = makeBolt(); nextBolt = t + 7000 + R() * 5000; }
  if (glow > 0) {
    glow = Math.max(0, glow - dt * 1.6);
    const g = x.createRadialGradient(bolt[0][0], H * .15, 0, bolt[0][0], H * .15, W * .6); g.addColorStop(0, `rgba(200,210,255,${glow * .22})`); g.addColorStop(1, 'rgba(200,210,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = `rgba(235,240,255,${glow * .55})`; x.lineWidth = 1.6; x.shadowColor = 'rgba(180,200,255,.8)'; x.shadowBlur = 10;
    x.beginPath(); bolt.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); x.shadowBlur = 0;
  }
}
function draw(t) {
  raf = 0; if (!cv) return;
  const dt0 = Math.min(.05, (t - last) / 1000 || .016); last = t;
  x.clearRect(0, 0, W, H);
  if (!opts.enabled()) return;
  const still = opts.reduced(), dt = still ? 0 : dt0;
  if (mode === 'clear') sunlight(t, dt);
  else if (mode === 'night') moonGlow();
  else if (mode === 'cloudy') cloudBanks(dt, false);
  else if (mode === 'rain') { cloudBanks(dt, true); rain(dt, false); }
  else if (mode === 'thunder') thunder(dt, t);
  else if (mode === 'snow') { cloudBanks(dt, false); snow(dt, t); }
  else if (mode === 'fog') fog(dt);
  if (!still && document.visibilityState === 'visible' && cv.offsetParent) raf = requestAnimationFrame(draw);
}
export function kickFx() { if (!raf) raf = requestAnimationFrame(draw); }
