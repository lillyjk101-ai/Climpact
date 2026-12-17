// Custom cursors, drawn as detailed SVG and rasterised to PNG so every browser accepts them.
// Each cursor points with a sharp tip at its top-left (hotspot 2,2) so clicks stay exact.
const S = 64; // drawn at 64, shown at 56 css px
const CUR = {
  takoyaki: {
    trail: 'steam',
    svg: `<defs><radialGradient id="b" cx=".42" cy=".38" r=".62"><stop offset="0" stop-color="#e9b36b"/><stop offset=".55" stop-color="#b8692c"/><stop offset="1" stop-color="#6b3413"/></radialGradient>
      <radialGradient id="s" cx=".4" cy=".3" r=".7"><stop offset="0" stop-color="#7a3b1c"/><stop offset="1" stop-color="#2d1206"/></radialGradient></defs>
      <path d="M3 3 L30 30" stroke="#d9c08a" stroke-width="3" stroke-linecap="round"/><path d="M3 3 L30 30" stroke="#f3e2b5" stroke-width="1" stroke-linecap="round"/>
      <ellipse cx="40" cy="58" rx="16" ry="3.5" fill="#000" opacity=".35"/>
      <circle cx="39" cy="40" r="19" fill="url(#b)"/>
      <path d="M22 35 C26 24 52 22 57 34 C55 41 47 38 40 41 C32 43 25 42 22 35Z" fill="url(#s)"/>
      <path d="M25 33 l5 -4 l4 5 l5 -5 l4 5 l5 -5 l4 4" stroke="#fffbe8" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <g fill="#3f8f3a"><circle cx="31" cy="37" r="1.1"/><circle cx="44" cy="34" r="1"/><circle cx="50" cy="38" r="1.1"/><circle cx="37" cy="30" r=".9"/><circle cx="27" cy="31" r=".9"/></g>
      <path d="M34 24 q6 -4 9 1 q-5 2 -9 -1Z" fill="#e7b9a0" opacity=".95"/><path d="M45 27 q5 -3 7 2 q-4 1 -7 -2Z" fill="#d79c86"/>
      <ellipse cx="32" cy="29" rx="5" ry="2.2" fill="#fff" opacity=".35" transform="rotate(-25 32 29)"/>`
  },
  kabuto: {
    trail: 'sparks',
    svg: `<defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a5563"/><stop offset=".5" stop-color="#1b2028"/><stop offset="1" stop-color="#0b0d11"/></linearGradient>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b0"/><stop offset=".45" stop-color="#e3b23c"/><stop offset="1" stop-color="#8a5f12"/></linearGradient></defs>
      <path d="M2 2 L22 12 L16 15 L14 22Z" fill="url(#g)" stroke="#5c3d08" stroke-width="1"/>
      <path d="M30 30 C22 14 14 8 9 6 C17 12 22 20 26 33Z" fill="url(#g)"/><path d="M42 30 C46 16 54 10 60 8 C53 14 49 22 46 33Z" fill="url(#g)"/>
      <ellipse cx="36" cy="60" rx="20" ry="3" fill="#000" opacity=".35"/>
      <path d="M16 44 C16 28 26 22 36 22 C46 22 56 28 56 44Z" fill="url(#h)" stroke="#000" stroke-width="1"/>
      <path d="M22 36 C26 30 32 28 36 28" stroke="#9aa6b5" stroke-width="2" fill="none" opacity=".7"/>
      <g stroke="#c9a23a" stroke-width="1.4"><path d="M26 25 V44"/><path d="M36 22 V44"/><path d="M46 25 V44"/></g>
      <path d="M10 44 H62 L58 50 H14Z" fill="#7c1d1d" stroke="#000" stroke-width="1"/><path d="M8 50 H64 L60 57 H12Z" fill="#9b2a24" stroke="#000" stroke-width="1"/>
      <path d="M12 52 H60" stroke="#e3b23c" stroke-width="1"/><circle cx="36" cy="38" r="3.5" fill="url(#g)"/>`
  },
  katana: {
    trail: 'slash',
    svg: `<defs><linearGradient id="bl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c9d3de"/><stop offset="1" stop-color="#7b8794"/></linearGradient></defs>
      <path d="M2 2 C14 10 30 26 42 40 L38 44 C26 31 12 15 2 2Z" fill="url(#bl)" stroke="#4b5563" stroke-width=".8"/>
      <path d="M4 4 C15 12 29 27 40 41" stroke="#eef6ff" stroke-width="1" fill="none" opacity=".9"/>
      <path d="M8 6 C16 13 24 21 32 30" stroke="#9fb1c4" stroke-width="1.6" fill="none" stroke-dasharray="3 2" opacity=".6"/>
      <ellipse cx="41.5" cy="43" rx="7" ry="3" fill="#b88a2a" stroke="#4a3208" stroke-width="1" transform="rotate(45 41.5 43)"/>
      <path d="M43 45 L58 60 L54 63 L39 48Z" fill="#1b1b1f"/>
      <path d="M45 47 l3 1 l-1 3 l3 1 l-1 3 l3 1 l-1 3" stroke="#e9dfc6" stroke-width="1.6" fill="none"/>
      <circle cx="57" cy="61" r="2" fill="#b88a2a"/>`
  },
  sakura: {
    trail: 'petals',
    svg: `<defs><radialGradient id="p" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fff5f8"/><stop offset=".6" stop-color="#f7b8cb"/><stop offset="1" stop-color="#e889a6"/></radialGradient></defs>
      <path d="M2 2 L16 10 L10 16Z" fill="#e889a6"/>
      <g transform="translate(36 36)">${[0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a})" d="M0 0 C-10 -8 -9 -22 -3 -25 L0 -21 L3 -25 C9 -22 10 -8 0 0Z" fill="url(#p)" stroke="#d2708f" stroke-width=".6"/>`).join('')}
      <circle r="4.5" fill="#f6d36b"/>${[0, 60, 120, 180, 240, 300].map(a => `<circle transform="rotate(${a}) translate(0 -7)" r="1.3" fill="#c2185b"/>`).join('')}</g>`
  },
  daruma: {
    trail: 'confetti',
    svg: `<defs><radialGradient id="d" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ff7a6b"/><stop offset=".6" stop-color="#d0241b"/><stop offset="1" stop-color="#7a0c08"/></radialGradient></defs>
      <path d="M2 2 L16 9 L9 16Z" fill="#d0241b" stroke="#5e0906" stroke-width=".8"/>
      <ellipse cx="37" cy="60" rx="17" ry="3" fill="#000" opacity=".35"/>
      <path d="M37 14 C52 14 58 28 58 40 C58 52 49 59 37 59 C25 59 16 52 16 40 C16 28 22 14 37 14Z" fill="url(#d)"/>
      <ellipse cx="37" cy="33" rx="12" ry="11" fill="#fbf3e4"/>
      <circle cx="32" cy="33" r="3.4" fill="#111"/><circle cx="42" cy="33" r="3.4" fill="#fbf3e4" stroke="#111" stroke-width="1.2"/>
      <path d="M27 27 q5 -4 9 0 M38 27 q5 -4 9 0" stroke="#111" stroke-width="1.6" fill="none"/>
      <path d="M33 40 q4 3 8 0" stroke="#111" stroke-width="1.3" fill="none"/>
      <path d="M26 48 C32 54 42 54 48 48" stroke="#e8b84a" stroke-width="2.2" fill="none"/>
      <ellipse cx="27" cy="22" rx="5" ry="2.5" fill="#fff" opacity=".35" transform="rotate(-30 27 22)"/>`
  },
  onigiri: {
    trail: 'rice',
    svg: `<defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9dde2"/></linearGradient>
      <linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e3b2a"/><stop offset="1" stop-color="#0e140c"/></linearGradient></defs>
      <path d="M2 2 L14 8 L8 14Z" fill="#f4f6f8" stroke="#8b949e" stroke-width=".8"/>
      <ellipse cx="36" cy="60" rx="18" ry="3" fill="#000" opacity=".35"/>
      <path d="M36 12 C42 12 60 42 58 52 C56 58 16 58 14 52 C12 42 30 12 36 12Z" fill="url(#r)" stroke="#aab2bb" stroke-width="1"/>
      ${Array.from({ length: 22 }, (_, i) => `<ellipse cx="${22 + (i * 37) % 30}" cy="${22 + (i * 23) % 22}" rx="1.6" ry=".9" fill="#c9cfd6" transform="rotate(${i * 40} ${22 + (i * 37) % 30} ${22 + (i * 23) % 22})"/>`).join('')}
      <path d="M24 44 H48 V57 C40 58.5 32 58.5 24 57Z" fill="url(#n)"/><path d="M26 47 H46" stroke="#4d6247" stroke-width="1" opacity=".7"/>`
  }
};
export const CURSOR_IDS = Object.keys(CUR);
const cache = {};
export function cursorSvg(id) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${CUR[id].svg}</svg>`; }
export function cursorUrl(id, px = 40) {
  const k = id + px; if (cache[k]) return Promise.resolve(cache[k]);
  return new Promise(res => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'); x.drawImage(img, 0, 0, px, px); cache[k] = c.toDataURL('image/png'); res(cache[k]); };
    img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cursorSvg(id));
  });
}
let current = null;
export async function applyCursor(on, id, px = 40) {
  const html = document.documentElement;
  if (!on || !CUR[id]) { html.classList.remove('cc'); current = null; return; }
  const u = await cursorUrl(id, px);
  if (!u) return;
  html.style.setProperty('--cur', `url("${u}") 2 2, auto`);
  html.classList.add('cc'); current = id;
}
// ---- trail effect ----
let trailOn = false, parts = [], raf = 0, cv, ctx, last = 0;
const STYLE = {
  steam: p => { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 4 + (1 - p.a) * 9); g.addColorStop(0, `rgba(245,245,245,${p.a * .4})`); g.addColorStop(1, 'rgba(245,245,245,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 4 + (1 - p.a) * 9, 0, 7); ctx.fill(); },
  sparks: p => { ctx.fillStyle = `rgba(255,${200 + p.r * 55 | 0},110,${p.a})`; ctx.shadowColor = 'rgba(255,190,80,.9)'; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(p.x, p.y, .9 + p.r * 1.1, 0, 7); ctx.fill(); ctx.shadowBlur = 0; },
  slash: p => { ctx.strokeStyle = `rgba(225,238,255,${p.a * .85})`; ctx.lineWidth = .8 + p.a * 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 6, p.y - p.vy * 6); ctx.stroke(); },
  petals: p => { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r * 6 + (1 - p.a) * 4); ctx.fillStyle = `rgba(247,184,203,${p.a})`; ctx.beginPath(); ctx.ellipse(0, 0, 4, 2.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = `rgba(255,225,235,${p.a * .8})`; ctx.beginPath(); ctx.ellipse(-1, -.4, 1.6, .8, 0, 0, 7); ctx.fill(); ctx.restore(); },
  confetti: p => { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r * 6 + (1 - p.a) * 6); ctx.fillStyle = p.r > .5 ? `rgba(208,36,27,${p.a})` : `rgba(232,184,74,${p.a})`; ctx.fillRect(-2, -1.4, 4, 2.8); ctx.restore(); },
  rice: p => { ctx.fillStyle = `rgba(250,250,250,${p.a})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, 2, 1.1, p.r * 3, 0, 7); ctx.fill(); }
};
function loop(t) {
  ctx.clearRect(0, 0, cv.width, cv.height);
  const dt = Math.min(50, t - last) / 1000; last = t;
  const st = STYLE[CUR[current || 'sakura'].trail];
  parts = parts.filter(p => (p.a -= dt * 1.1) > 0);
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += .025; p.vx *= .99; st(p); }
  raf = parts.length || trailOn ? requestAnimationFrame(loop) : 0;
}
let px = null, py = null;
function onMove(e) {
  if (!trailOn || !current) return;
  const x = e.clientX + 18, y = e.clientY + 18, d = px == null ? 0 : Math.hypot(x - px, y - py), n = Math.min(3, 1 + Math.floor(d / 24));
  for (let i = 0; i < n; i++) { const f = px == null ? 1 : i / n; parts.push({ x: px == null ? x : px + (x - px) * f, y: py == null ? y : py + (y - py) * f, vx: (Math.random() - .5) * 1.8, vy: (Math.random() - .7) * 1.5, a: .7 + Math.random() * .3, r: Math.random() }); }
  px = x; py = y;
  if (parts.length > 90) parts.splice(0, parts.length - 90);
  if (!raf) raf = requestAnimationFrame(loop);
}
export function setTrail(on) {
  cv = cv || document.getElementById('trail'); ctx = ctx || cv.getContext('2d');
  trailOn = on;
  const rs = () => { cv.width = innerWidth; cv.height = innerHeight; }; rs();
  if (!setTrail._b) { setTrail._b = true; addEventListener('resize', rs); addEventListener('pointermove', onMove, { passive: true }); }
  if (!on) { parts = []; ctx.clearRect(0, 0, cv.width, cv.height); }
}
