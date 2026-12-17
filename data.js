// Data layer: loads the bundled snapshot, then tries the live Open-Meteo APIs (no key needed).
// Everything is kept in source units (°C, km/h, mm, hPa) and source timestamps.
import { b64ToInt16, localToDate, fetchProgress } from './util.js';
export const CONFIG = {
  FORECAST: 'https://api.open-meteo.com/v1/forecast',
  ARCHIVE: 'https://archive-api.open-meteo.com/v1/archive',
  GEOCODE: 'https://geocoding-api.open-meteo.com/v1/search',
  // Open-Meteo is free without a key for non-commercial use. For the commercial plan, set the key
  // on your own server or build step (never commit a real key in public files) and it is appended here.
  API_KEY: ''
};
const HOURLY = 'temperature_2m,apparent_temperature,dew_point_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl';
const CURRENT = 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,pressure_msl';
const DAILY = 'temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,sunrise,sunset';
const key = () => CONFIG.API_KEY ? `&apikey=${encodeURIComponent(CONFIG.API_KEY)}` : '';

export const D = { live: false, status: 'loading', fetched: null, cities: [], places: [], grids: {}, history: null, jma: null, elev: null, jp: null, errors: [] };

function normPlace(o, meta) {
  const off = o.utc_offset_seconds ?? 32400;
  const h = o.hourly;
  return { ...meta, tz: o.timezone || 'Asia/Tokyo', off, el: o.elevation ?? 0, cur: o.current || null, daily: o.daily,
    times: h.time.map(s => localToDate(s, off)), raw: h.time,
    t: h.temperature_2m, at: h.apparent_temperature, dp: h.dew_point_2m, rh: h.relative_humidity_2m, p: h.precipitation, pp: h.precipitation_probability,
    code: h.weather_code, c: h.cloud_cover, ws: h.wind_speed_10m, wd: h.wind_direction_10m, wg: h.wind_gusts_10m, msl: h.pressure_msl,
    dTimes: o.daily ? o.daily.time.map(s => localToDate(s + 'T12:00', off)) : [], extraSrc: o.extraSrc || null };
}
function decodeGrid(g) {
  const out = { ...g, times: g.times.map(s => localToDate(s, 32400)), F: {} };
  for (const [k, b] of Object.entries(g.fields)) out.F[k] = b64ToInt16(b);
  out.n = g.w * g.h; delete out.fields; return out;
}
export async function loadSnapshot(onProgress) {
  const parts = ['cities.json', 'cities-forecast.json', 'grid-japan.json', 'grid-global.json', 'elev.json', 'jp.json'];
  const sizes = [2e3, 4.8e5, 1.25e6, 2.12e6, 1.4e4, 1.15e5]; const done = parts.map(() => 0);
  const tot = sizes.reduce((a, b) => a + b);
  const res = await Promise.all(parts.map((p, i) => fetchProgress('data/' + p, (g) => { done[i] = g; onProgress?.(done.reduce((a, b) => a + b) / tot); })));
  const [cities, cf, gj, gg, elev, jp] = res;
  D.cities = cities; D.fetched = new Date(cf.fetched); D.source = cf.source;
  D.places = cf.data.map((o, i) => normPlace(o, { ...cities[i], preset: true }));
  D.grids.japan = decodeGrid(gj); D.grids.global = decodeGrid(gg);
  D.elev = elev; D.jp = jp; D.status = 'snapshot';
  return D;
}
export async function loadLazy(name) {
  if (name === 'history' && !D.history) D.history = await (await fetch('data/history-daily.json')).json();
  if (name === 'jma' && !D.jma) {
    const txt = await (await fetch('data/jma-an-jpn.csv')).text();
    D.jma = txt.trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(r => /^\d{4}$/.test(r[0])).map(r => ({ y: +r[0], a: parseFloat(r[1]) }));
  }
  return D[name];
}
async function timed(url, ms = 6000) {
  const c = new AbortController(); const h = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(h); }
}
// Live refresh of the 18 preset places. Returns true when live data replaced the snapshot.
export async function tryLive() {
  if (navigator.onLine === false) { D.status = 'offline'; return false; }
  const c = D.cities;
  const url = `${CONFIG.FORECAST}?latitude=${c.map(x => x.lat).join(',')}&longitude=${c.map(x => x.lon).join(',')}&current=${CURRENT}&hourly=${HOURLY}&daily=${DAILY}&timezone=Asia%2FTokyo&past_days=7&forecast_days=8&models=jma_seamless${key()}`;
  try {
    // 18 places x 15 days is a large response; allow time, and retry once if a CSP block isn't the cause.
    let j;
    try { j = await timed(url, 15000); } catch (e) { if (String(e).includes('Abort') || String(e).includes('HTTP 5')) j = await timed(url, 20000); else throw e; }
    if (!Array.isArray(j) || !j[0]?.hourly) throw new Error('shape');
    D.places = j.map((o, i) => normPlace(o, { ...c[i], preset: true }));
    await fillExtra(D.places).catch(() => {});
    D.live = true; D.status = 'live'; D.fetched = new Date();
    return true;
  } catch (e) { D.errors.push(String(e)); D.status = 'blocked'; return false; }
}
// JMA's model publishes no gusts or precipitation probability; take those two from Open-Meteo's
// best-match blend for the same hours, and record where they came from.
export async function fillExtra(places) {
  const j = await timed(`${CONFIG.FORECAST}?latitude=${places.map(x => x.lat).join(',')}&longitude=${places.map(x => x.lon).join(',')}&hourly=wind_gusts_10m,precipitation_probability&timezone=Asia%2FTokyo&past_days=7&forecast_days=8${key()}`, 15000);
  const arr = Array.isArray(j) ? j : [j];
  places.forEach((p, i) => { const h = arr[i]?.hourly; if (!h) return; const m = new Map(h.time.map((s, k) => [s, k]));
    p.wg = p.raw.map((s, k) => p.wg[k] ?? h.wind_gusts_10m[m.get(s)] ?? null); p.pp = p.raw.map((s, k) => p.pp[k] ?? h.precipitation_probability[m.get(s)] ?? null); p.extraSrc = 'best_match'; });
}
export async function geocode(q, lang) {
  const j = await timed(`${CONFIG.GEOCODE}?name=${encodeURIComponent(q)}&count=8&language=${lang}&format=json${key()}`, 5000);
  return (j.results || []).map(r => ({ id: 'geo-' + r.id, en: r.name, ja: '', lat: r.latitude, lon: r.longitude, region: [r.admin1, r.country].filter(Boolean).join(', '), tz: r.timezone, scene: 'fuji' }));
}
export async function loadPlace(meta) {
  const j = await timed(`${CONFIG.FORECAST}?latitude=${meta.lat}&longitude=${meta.lon}&current=${CURRENT}&hourly=${HOURLY}&daily=${DAILY}&timezone=auto&past_days=7&forecast_days=8${key()}`);
  const p = normPlace(j, { ...meta, preset: false });
  D.places.push(p); return p;
}
// Hourly history for one date at one place (ERA5 via Open-Meteo archive, available with ~5 days delay).
export async function loadHistoryDay(place, date) {
  const j = await timed(`${CONFIG.ARCHIVE}?latitude=${place.lat}&longitude=${place.lon}&start_date=${date}&end_date=${date}&hourly=temperature_2m,relative_humidity_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,pressure_msl,weather_code&timezone=${encodeURIComponent(place.tz)}${key()}`);
  return j.hourly;
}
// ---- gridded field sampling (bilinear in space, linear in time) ----
export function gridFrame(g, date) {
  const ms = +date, T = g.times; if (ms < +T[0] || ms > +T[T.length - 1]) return null;
  let i = Math.min(T.length - 2, Math.floor((ms - T[0]) / (T[1] - T[0])));
  return { i, f: (ms - T[i]) / (T[1] - T[i]) };
}
export function gridVal(g, field, lon, lat, fr) {
  const A = g.F[field]; if (!A || !fr) return NaN;
  let x = (lon - g.lon0) / g.dLon, y = (lat - g.lat0) / g.dLat;
  if (g === D.grids.global) { x = ((x % g.w) + g.w) % g.w; } else if (x < 0 || x > g.w - 1) return NaN;
  if (y < 0 || y > g.h - 1) return NaN;
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = g === D.grids.global ? (x0 + 1) % g.w : Math.min(x0 + 1, g.w - 1), y1 = Math.min(y0 + 1, g.h - 1), fx = x - x0, fy = y - y0;
  const sc = g.scale[field] || 1, off = field === 'm' ? g.scale.mOffset : 0;
  const at = (k, xx, yy) => { const v = A[k * g.n + yy * g.w + xx]; return v === -32768 ? NaN : v; };
  const s = k => at(k, x0, y0) * (1 - fx) * (1 - fy) + at(k, x1, y0) * fx * (1 - fy) + at(k, x0, y1) * (1 - fx) * fy + at(k, x1, y1) * fx * fy;
  return (s(fr.i) * (1 - fr.f) + s(fr.i + 1) * fr.f) / sc + off;
}
export function elevAt(lon, lat) {
  const E = D.elev; if (!E) return 0;
  const gx = (lon - E.lon0) / E.step, gy = (E.lat0 - lat) / E.step;
  if (gx < 0 || gy < 0 || gx > E.w - 1 || gy > E.h - 1) return 0;
  const x0 = gx | 0, y0 = gy | 0, x1 = Math.min(x0 + 1, E.w - 1), y1 = Math.min(y0 + 1, E.h - 1), fx = gx - x0, fy = gy - y0, z = (x, y) => E.z[y * E.w + x];
  return z(x0, y0) * (1 - fx) * (1 - fy) + z(x1, y0) * fx * (1 - fy) + z(x0, y1) * (1 - fx) * fy + z(x1, y1) * fx * fy;
}
// Index of a place's hourly series nearest a date (or -1).
export function hourIdx(p, date) { const ms = +date, t0 = +p.times[0]; const i = Math.round((ms - t0) / 3600000); return i >= 0 && i < p.times.length ? i : -1; }
export function nowIdx(p) { return hourIdx(p, new Date(Math.floor(Date.now() / 3600000) * 3600000)); }
