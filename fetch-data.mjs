// Builds the offline snapshot in ../data from free, key-less public APIs.
// Usage: node tools/fetch-data.mjs [step]   steps: cities grid global history jma all
// Sources: Open-Meteo forecast API (JMA seamless + best_match), Open-Meteo historical (ERA5) API,
// Japan Meteorological Agency annual temperature anomaly CSV.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CITIES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cities.json'), 'utf8'));
const HOURLY = 'temperature_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,pressure_msl';
const CITY_HOURLY = 'temperature_2m,apparent_temperature,dew_point_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl';

async function get(url, tries = 10) {
  for (let t = 0; t < tries; t++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    const txt = await r.text();
    console.log('  retry', r.status, txt.slice(0, 120));
    await sleep(r.status === 429 ? 65000 : 5000);
  }
  throw new Error('failed ' + url.slice(0, 120));
}
const b64 = arr => Buffer.from(new Int16Array(arr).buffer).toString('base64');

async function cities() {
  const q = `latitude=${CITIES.map(c => c.lat).join(',')}&longitude=${CITIES.map(c => c.lon).join(',')}`;
  const url = `https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,pressure_msl&hourly=${CITY_HOURLY}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,sunrise,sunset&timezone=Asia%2FTokyo&past_days=7&forecast_days=8&models=jma_seamless`;
  const j = await get(url);
  for (const o of j) { delete o.generationtime_ms; }
  // JMA publishes no gusts or precipitation probability: fill those two from the best_match blend.
  { const ex = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${j.map(o => o.latitude).join(',')}&longitude=${j.map(o => o.longitude).join(',')}&hourly=wind_gusts_10m,precipitation_probability&timezone=Asia%2FTokyo&past_days=7&forecast_days=8`)).json();
    j.forEach((o, i) => { const h = ex[i].hourly, m = new Map(h.time.map((s, k) => [s, k])); for (const v of ['wind_gusts_10m', 'precipitation_probability']) o.hourly[v] = o.hourly.time.map((s, k) => o.hourly[v][k] ?? h[v][m.get(s)] ?? null); o.extraSrc = 'best_match'; }); }
  fs.writeFileSync(path.join(OUT, 'cities-forecast.json'), JSON.stringify({ fetched: new Date().toISOString(), source: 'Open-Meteo forecast API, model jma_seamless', data: j }));
  console.log('cities ok', j[0].hourly.time.length, 'hours');
}

// Gridded fields, stored 3-hourly as quantised Int16 (base64): t*10, p*10, cloud, u*10, v*10, (msl-1000)*10
async function grid(name, lons, lats, model, batch, pause) {
  const pts = [];
  for (const la of lats) for (const lo of lons) pts.push([la, lo]);
  const res = [];
  for (let i = 0; i < pts.length; i += batch) {
    const ch = pts.slice(i, i + batch);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${ch.map(p => p[0]).join(',')}&longitude=${ch.map(p => p[1]).join(',')}&hourly=${HOURLY}&timezone=Asia%2FTokyo&past_days=7&forecast_days=8${model ? '&models=' + model : ''}`;
    const j = await get(url);
    res.push(...(Array.isArray(j) ? j : [j]));
    console.log(` ${name} ${res.length}/${pts.length}`);
    await sleep(pause);
  }
  const times = res[0].hourly.time.filter((_, k) => k % 3 === 0);
  const nT = times.length, nP = pts.length;
  const F = { t: [], p: [], c: [], u: [], v: [], m: [] };
  for (let k = 0; k < nT; k++) {
    const hk = k * 3;
    for (let q = 0; q < nP; q++) {
      const h = res[q].hourly;
      const n = x => (x == null || Number.isNaN(x)) ? -32768 : x;
      const ws = h.wind_speed_10m[hk], wd = h.wind_direction_10m[hk];
      // precipitation: 3-hour total, as mm/h average
      const pr = (h.precipitation[hk] ?? 0) + (h.precipitation[hk + 1] ?? 0) + (h.precipitation[hk + 2] ?? 0);
      F.t.push(n(Math.round(h.temperature_2m[hk] * 10)));
      F.p.push(Math.round(pr / 3 * 10));
      F.c.push(n(Math.round(h.cloud_cover[hk])));
      const s = ws == null ? 0 : ws / 3.6, d = (wd ?? 0) * Math.PI / 180;
      F.u.push(Math.round(-s * Math.sin(d) * 10));
      F.v.push(Math.round(-s * Math.cos(d) * 10));
      F.m.push(h.pressure_msl[hk] == null ? -32768 : Math.round((h.pressure_msl[hk] - 1000) * 10));
    }
  }
  const out = { fetched: new Date().toISOString(), source: `Open-Meteo forecast API, model ${model || 'best_match'}`, lon0: lons[0], lat0: lats[0], dLon: lons[1] - lons[0], dLat: lats[1] - lats[0], w: lons.length, h: lats.length, times, scale: { t: 10, p: 10, c: 1, u: 10, v: 10, m: 10, mOffset: 1000 }, fields: Object.fromEntries(Object.entries(F).map(([k, a]) => [k, b64(a)])) };
  fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(out));
  console.log(name, 'ok', nT, 'steps', (JSON.stringify(out).length / 1e6).toFixed(2), 'MB');
}
const range = (a, b, s) => { const r = []; for (let x = a; s > 0 ? x <= b + 1e-9 : x >= b - 1e-9; x += s) r.push(+x.toFixed(3)); return r; };

async function history() {
  const all = [];
  for (const c of CITIES) {
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${c.lat}&longitude=${c.lon}&start_date=2011-01-01&end_date=2025-12-31&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max&timezone=Asia%2FTokyo`;
    const j = await get(url);
    const d = j.daily;
    all.push({ id: c.id, tmax: d.temperature_2m_max.map(x => Math.round(x * 10)), tmin: d.temperature_2m_min.map(x => Math.round(x * 10)), tmean: d.temperature_2m_mean.map(x => Math.round(x * 10)), prcp: d.precipitation_sum.map(x => Math.round((x ?? 0) * 10)), wmax: d.wind_speed_10m_max.map(x => Math.round(x ?? 0)) });
    console.log(' history', c.id, d.time.length);
    await sleep(20000);
  }
  fs.writeFileSync(path.join(OUT, 'history-daily.json'), JSON.stringify({ fetched: new Date().toISOString(), source: 'Open-Meteo Historical Weather API (ERA5 / ERA5-Land reanalysis, Copernicus Climate Change Service)', start: '2011-01-01', end: '2025-12-31', scale: 10, cities: all }));
  console.log('history ok');
}

async function jma() {
  const r = await fetch('https://www.data.jma.go.jp/cpdinfo/temp/list/csv/an_jpn.csv');
  const buf = Buffer.from(await r.arrayBuffer());
  const txt = new TextDecoder('shift_jis').decode(buf);
  fs.writeFileSync(path.join(OUT, 'jma-an-jpn.csv'), txt);
  console.log(txt.split('\n').slice(0, 4).join('\n'), '...', txt.split('\n').slice(-3).join('\n'));
}

const step = process.argv[2] || 'all';
if (step === 'cities' || step === 'all') await cities();
if (step === 'grid' || step === 'all') await grid('grid-japan', range(122, 148, 1), range(46, 23, -1), 'jma_seamless', 100, 15000);
if (step === 'global' || step === 'all') await grid('grid-global', range(-180, 172.5, 7.5), range(82.5, -82.5, -7.5), '', 100, 15000);
if (step === 'history' || step === 'all') await history();
if (step === 'jma' || step === 'all') await jma();
