// Colour ramps and layer definitions shared by the Earth, the Japan map and legends.
// Ramps carry numeric tick labels in the legend so colour is never the only cue.
const lin = (dom, cols) => {
  const s = d3.scaleLinear().domain(dom).range(cols).clamp(true).interpolate(d3.interpolateRgb);
  const lut = new Uint8ClampedArray(256 * 4); const a = dom[0], b = dom[dom.length - 1];
  for (let i = 0; i < 256; i++) { const c = d3.color(s(a + (b - a) * i / 255)); lut[i * 4] = c.r; lut[i * 4 + 1] = c.g; lut[i * 4 + 2] = c.b; lut[i * 4 + 3] = (c.opacity ?? 1) * 255; }
  s.lut = v => { const i = Math.max(0, Math.min(255, ((v - a) / (b - a) * 255) | 0)) * 4; return i; }; s.L = lut; s.lo = a; s.hi = b; return s;
};
export const LAYERS = {
  temp: { field: 't', unit: '°C', ramp: lin([-30, -20, -10, -5, 0, 5, 10, 15, 20, 25, 30, 35, 40], ['#4b1d6b', '#3b3fa8', '#2f74d0', '#3aa0e0', '#7fd3ec', '#9fe3c4', '#c9ef9a', '#f1ea7a', '#f6c35d', '#f2913f', '#e2583a', '#b8283c', '#7a0f33']), ticks: [-30, -10, 0, 10, 20, 30, 40], alpha: .62 },
  precip: { field: 'p', unit: 'mm/h', ramp: lin([0, .1, .5, 1, 2, 4, 8, 16], ['rgba(0,0,0,0)', 'rgba(120,200,230,.55)', '#4fb3e6', '#2f7de0', '#3a4fd0', '#8a3fc7', '#d43fae', '#ffd0e8']), ticks: [0, .5, 1, 2, 4, 8, 16], alpha: .9 },
  wind: { field: 'w', unit: 'km/h', ramp: lin([0, 10, 20, 30, 45, 60, 80, 110], ['#1d3557', '#2a6f97', '#3aa6a0', '#8fd16a', '#f0d35b', '#f08c3c', '#d83b3b', '#8f1d5c']), ticks: [0, 20, 45, 80, 110], alpha: .7 },
  cloud: { field: 'c', unit: '%', ramp: lin([0, 30, 70, 100], ['rgba(230,236,244,0)', 'rgba(230,236,244,.25)', 'rgba(236,241,247,.7)', 'rgba(248,250,252,.92)']), ticks: [0, 25, 50, 75, 100], alpha: 1 },
  pressure: { field: 'm', unit: 'hPa', ramp: lin([980, 992, 1004, 1012, 1020, 1032, 1044], ['#5b2a86', '#3f5fb8', '#4fa3c7', '#a8d8b9', '#f0d58a', '#e79a55', '#b9473d']), ticks: [980, 996, 1012, 1028, 1044], alpha: .62 }
};
// Read a layer value (source units) from a grid at lon/lat/frame.
export function layerVal(gv, layer, lon, lat) {
  if (layer === 'wind') { const u = gv('u', lon, lat), v = gv('v', lon, lat); return Math.hypot(u, v) * 3.6; }
  return gv(LAYERS[layer].field, lon, lat);
}
export const ICON_LAYERS = {
  temp: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M10 4a2 2 0 1 1 4 0v9.3a4 4 0 1 1-4 0Z"/><path fill="currentColor" d="M11 9h2v6.2a2 2 0 1 1-2 0Z"/></svg>',
  precip: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z" opacity=".85"/></svg>',
  wind: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18Z"/></svg>',
  pressure: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 13l4-4"/></svg>'
};
// Weather icons (inline SVG, labelled by the text next to them). Shaded with gradients so they
// read like real light and cloud, and each icon gets its own gradient ids (shared ids break when
// the first copy sits in a hidden element).
let ICN = 0;
export function wxIcon(code, isNight) {
  const k = 'w' + (ICN++).toString(36);
  const defs = `<defs>
   <radialGradient id="${k}s" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="#ffd45c"/><stop offset="1" stop-color="#f59a1b"/></radialGradient>
   <radialGradient id="${k}g" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf5a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>
   <radialGradient id="${k}m" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#dfe6f5"/><stop offset="1" stop-color="#a9b6d3"/></radialGradient>
   <linearGradient id="${k}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e9eef5"/><stop offset="1" stop-color="#b8c3d1"/></linearGradient>
   <linearGradient id="${k}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3cbd6"/><stop offset=".6" stop-color="#8c97a7"/><stop offset="1" stop-color="#5f6a7a"/></linearGradient>
   <linearGradient id="${k}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fe0ff"/><stop offset="1" stop-color="#2c8fe0"/></linearGradient>
   <linearGradient id="${k}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset="1" stop-color="#ffb300"/></linearGradient>
  </defs>`;
  const sunG = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.9}" fill="url(#${k}g)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${k}s)"/><circle cx="${x - r * .3}" cy="${y - r * .35}" r="${r * .28}" fill="#fff" opacity=".55"/>`;
  const moonG = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.6}" fill="#c9d6ff" opacity=".18"/><path d="M${x + r * .2} ${y - r}a${r} ${r} 0 1 0 ${r * .85} ${r * 1.45} ${r * .78} ${r * .78} 0 0 1 -${r * .85} -${r * 1.45}Z" fill="url(#${k}m)"/><circle cx="${x - r * .35}" cy="${y + r * .25}" r="${r * .12}" fill="#b8c3dc" opacity=".7"/><circle cx="${x - r * .05}" cy="${y + r * .55}" r="${r * .08}" fill="#b8c3dc" opacity=".6"/>`;
  const cloudG = (dy = 0, dark = false, sc = 1, dx = 0) => `<g transform="translate(${dx} ${dy}) scale(${sc})"><path d="M17 49a10.5 10.5 0 0 1-.6-21 14.5 14.5 0 0 1 27.8-3.2A11.2 11.2 0 0 1 46.5 49Z" fill="url(#${k}${dark ? 'd' : 'c'})"/><path d="M17 49h29.5a11 11 0 0 0 3.4-.6c-6 1.8-27 1.6-33 .1Z" fill="#000" opacity=".08"/><path d="M22.5 27.5a12 12 0 0 1 17.5-3.6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="${dark ? .25 : .8}"/></g>`;
  const drops = n => [[22, 50], [32, 54], [42, 50], [27, 58], [37, 60]].slice(0, n).map(([x, y]) => `<path d="M${x} ${y}c-1.8 2.6-2.7 4.3-2.7 5.4a2.7 2.7 0 0 0 5.4 0c0-1.1-.9-2.8-2.7-5.4Z" fill="url(#${k}r)" transform="rotate(14 ${x} ${y})"/>`).join('');
  const flakes = () => [[22, 54], [33, 58], [44, 54], [28, 62], [39, 63]].map(([x, y]) => `<g stroke="#fff" stroke-width="1.5" stroke-linecap="round" transform="translate(${x} ${y})"><path d="M0-3.2V3.2M-2.8-1.6 2.8 1.6M-2.8 1.6 2.8-1.6"/></g>`).join('');
  let g;
  if (code <= 1) g = isNight ? moonG(32, 32, 15) : sunG(32, 32, 13);
  else if (code === 2) g = (isNight ? moonG(24, 22, 11) : sunG(24, 22, 11)) + cloudG(6, false, .95, 2);
  else if (code === 3) g = cloudG(-6, true, .8, 12) + cloudG(4);
  else if (code === 45 || code === 48) g = cloudG(-8) + [42, 49, 56].map((y, i) => `<path d="M${10 + i * 3} ${y}h${44 - i * 6}" stroke="#dfe6ee" stroke-width="3.2" stroke-linecap="round" opacity="${.9 - i * .2}"/>`).join('');
  else if (code >= 95) g = cloudG(-8, true) + `<path d="M34 38l-8 12h6.5l-4 12 12.5-15.5h-7l4.5-8.5Z" fill="url(#${k}b)" stroke="#a86b00" stroke-width=".8" stroke-linejoin="round"/>` + drops(2);
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) g = cloudG(-8) + flakes();
  else g = cloudG(-8, code >= 63 && code !== 80) + drops(code >= 63 ? 5 : 3);
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${defs}${g}</svg>`;
}
// Map WMO weather code to an effect name for the hero.
export function fxOf(code, temp) {
  if (code == null) return 'clear';
  if (code >= 95) return 'thunder';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86 || ((code >= 51 && code <= 67) && temp < 1)) return 'snow';
  if (code >= 51) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (code === 3) return 'cloudy';
  return 'clear';
}
