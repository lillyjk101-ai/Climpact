// Experimental statistical-learning forecast of daily max/min temperature, 1–3 days ahead, per place.
// Trained on ERA5 reanalysis daily values (2011–2022) and tested on unseen years (2023–2025).
// Model = average of (a) ridge regression on recent anomalies and (b) an analog ensemble (k nearest
// past states in the same season). Baselines: persistence (tomorrow = today) and climatology.
// It is a teaching model: it knows nothing about fronts or typhoons, unlike JMA's physics model.
const TRAIN_END = '2022-12-31', LEADS = [1, 2, 3], LAGS = 3, K = 25, LAMBDA = 4;
const cache = new Map();
const doyOf = ms => { const d = new Date(ms); return (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5; };
const harm = doy => { const w = 2 * Math.PI * doy / 365.25; return [1, Math.sin(w), Math.cos(w), Math.sin(2 * w), Math.cos(2 * w), Math.sin(3 * w), Math.cos(3 * w)]; };
function solve(A, b) { // Gaussian elimination with partial pivoting
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } }
  return M.map((r, i) => r[n] / r[i]);
}
function lsq(X, y, lambda = 0, skip0 = false) {
  const p = X[0].length, A = Array.from({ length: p }, () => new Float64Array(p)), b = new Float64Array(p);
  for (let i = 0; i < X.length; i++) { const x = X[i]; for (let a = 0; a < p; a++) { b[a] += x[a] * y[i]; for (let c = 0; c < p; c++) A[a][c] += x[a] * x[c]; } }
  for (let a = skip0 ? 1 : 0; a < p; a++) A[a][a] += lambda * X.length / 100;
  return solve(A.map(r => [...r]), [...b]);
}
const dot = (w, x) => { let s = 0; for (let i = 0; i < w.length; i++) s += w[i] * x[i]; return s; };
// series: {start:'YYYY-MM-DD', tmax[], tmin[], prcp[], wmax[]} in real units
export function trainCity(id, S) {
  if (cache.has(id)) return cache.get(id);
  const t0 = Date.parse(S.start + 'T00:00Z'), n = S.tmax.length, ms = i => t0 + i * 864e5;
  const trainN = Math.round((Date.parse(TRAIN_END + 'T00:00Z') - t0) / 864e5) + 1;
  const H = Array.from({ length: n }, (_, i) => harm(doyOf(ms(i))));
  const tr = [...Array(trainN).keys()].filter(i => Number.isFinite(S.tmax[i]) && Number.isFinite(S.tmin[i]));
  const clim = { tmax: lsq(tr.map(i => H[i]), tr.map(i => S.tmax[i])), tmin: lsq(tr.map(i => H[i]), tr.map(i => S.tmin[i])) };
  const climAt = (v, i) => dot(clim[v], H[i]);
  const an = { tmax: S.tmax.map((x, i) => x - climAt('tmax', i)), tmin: S.tmin.map((x, i) => x - climAt('tmin', i)) };
  const feat = i => { // state on day i (uses days i-2..i)
    const f = [1]; for (let l = 0; l < LAGS; l++) f.push(an.tmax[i - l], an.tmin[i - l]);
    f.push(Math.log1p(S.prcp[i] || 0), (S.wmax[i] || 0) / 30, H[i][1], H[i][2]); return f;
  };
  const F = new Array(n); for (let i = LAGS - 1; i < n; i++) F[i] = feat(i);
  const models = {};
  for (const L of LEADS) for (const v of ['tmax', 'tmin']) {
    const rows = tr.filter(i => i >= LAGS - 1 && i + L < trainN && F[i].every(Number.isFinite) && Number.isFinite(an[v][i + L]));
    models[v + L] = lsq(rows.map(i => F[i]), rows.map(i => an[v][i + L]), LAMBDA, true);
  }
  const trainIdx = tr.filter(i => i >= LAGS - 1 && i + 3 < trainN && F[i].every(Number.isFinite));
  const tDoy = Float64Array.from(trainIdx, j => doyOf(ms(j)));
  const tF = trainIdx.map(j => F[j]);
  // analog neighbours: k nearest past states (6 anomaly features) within ±30 days of season
  const neighbours = (f, doy) => {
    const top = []; let worst = Infinity;
    for (let q = 0; q < trainIdx.length; q++) {
      let dd = Math.abs(tDoy[q] - doy); if (dd > 182) dd = 365 - dd; if (dd > 30) continue;
      const g = tF[q]; let d = 0; for (let k = 1; k <= 6; k++) { const z = g[k] - f[k]; d += z * z * (k <= 2 ? 2 : 1); }
      if (top.length < K) { top.push([d, trainIdx[q]]); if (top.length === K) { top.sort((a, b) => b[0] - a[0]); worst = top[0][0]; } }
      else if (d < worst) { top[0] = [d, trainIdx[q]]; top.sort((a, b) => b[0] - a[0]); worst = top[0][0]; }
    }
    return top;
  };
  const analogVal = (top, L, v) => { let sw = 0, s = 0; for (const [d, j] of top) { const w = 1 / (1 + d); s += w * an[v][j + L]; sw += w; } return sw ? s / sw : 0; };
  const predictFrom = (f, doyBase, climFn) => {
    const out = {}, top = neighbours(f, doyBase);
    for (const L of LEADS) for (const v of ['tmax', 'tmin']) {
      const r = dot(models[v + L], f), a = analogVal(top, L, v), c = climFn(v, L);
      out[v + L] = { ridge: c + r, analog: c + a, ens: c + (r + a) / 2, clim: c };
    }
    return out;
  };
  // ---- backtest on 2023–2025 (never seen in training) ----
  const err = {}; for (const L of LEADS) for (const m of ['ml', 'persist', 'clim']) err[m + L] = { s: 0, n: 0 };
  const sample = [];
  for (let i = trainN + LAGS; i + 3 < n; i += 1) {
    if (!F[i].every(Number.isFinite)) continue;
    const top = neighbours(F[i], doyOf(ms(i)));
    for (const L of LEADS) {
      const truth = S.tmax[i + L]; if (!Number.isFinite(truth)) continue;
      const c = climAt('tmax', i + L), r = dot(models['tmax' + L], F[i]), a = analogVal(top, L, 'tmax');
      const ml = c + (r + a) / 2;
      err['ml' + L].s += Math.abs(ml - truth); err['ml' + L].n++;
      err['persist' + L].s += Math.abs(S.tmax[i] - truth); err['persist' + L].n++;
      err['clim' + L].s += Math.abs(c - truth); err['clim' + L].n++;
      if (L === 1) sample.push({ i, ms: ms(i + 1), truth, ml, clim: c });
    }
  }
  const mae = {}; for (const k in err) mae[k] = err[k].s / err[k].n;
  const model = { id, mae, testN: err.ml1.n, sample, climAt, clim, H, ms, n,
    // forecast from an arbitrary recent state (3 days of tmax/tmin plus last-day precip and wind)
    forecast(last3, lastDate) {
      const doy0 = doyOf(lastDate), Hh = d => harm((doy0 + d + 365) % 365.25);
      const c = (v, L) => dot(clim[v], Hh(L));
      const f = [1]; for (let l = 0; l < LAGS; l++) { const d = last3[LAGS - 1 - l]; f.push(d.tmax - dot(clim.tmax, Hh(-l)), d.tmin - dot(clim.tmin, Hh(-l))); }
      const d = last3[LAGS - 1]; f.push(Math.log1p(d.prcp || 0), (d.wmax || 0) / 30, Hh(0)[1], Hh(0)[2]);
      return predictFrom(f, doy0, c);
    }
  };
  cache.set(id, model); return model;
}
// Turn the history JSON entry (×scale ints) into real-unit arrays.
export function seriesFromHistory(H, id) {
  const c = H.cities.find(x => x.id === id); if (!c) return null; const sc = H.scale || 10;
  const f = a => a.map(v => v == null || v === -32768 ? NaN : v / sc);
  return { start: H.start, tmax: f(c.tmax), tmin: f(c.tmin), tmean: f(c.tmean), prcp: f(c.prcp), wmax: c.wmax.map(v => v == null ? NaN : v / (H.wscale || 1)) };
}
// Daily summaries from a place's hourly series (local calendar days in the place's zone).
export function dailyFromHourly(p) {
  const days = new Map();
  p.raw.forEach((s, i) => { const k = s.slice(0, 10); if (!days.has(k)) days.set(k, { date: k, t: [], p: 0, w: 0, idx: [] }); const d = days.get(k); d.t.push(p.t[i]); d.p += p.p[i] || 0; d.w = Math.max(d.w, p.ws[i] || 0); d.idx.push(i); });
  return [...days.values()].filter(d => d.t.length === 24).map(d => ({ date: d.date, tmax: Math.max(...d.t), tmin: Math.min(...d.t), prcp: d.p, wmax: d.w, i0: d.idx[0] }));
}
