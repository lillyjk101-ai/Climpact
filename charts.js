// Charts (d3). Every chart has a title, a plain-language summary computed from the data,
// a hover/focus tooltip, and a data table (in <details>) so nothing depends on seeing colour.
import { esc } from './util.js';
import { t, num, fmtDay, fmtDT, fmtTime, fmtDate, cityName } from './i18n.js';
import { tempV, tempU, windV, windU, precipV, precipU, fT, fW, fP, compass } from './units.js';
import { LAYERS } from './scales.js';
// Chart colours follow the light/dark theme. Categorical slots validated for each surface (dataviz validator, all pairs).
const CDARK = { s1: '#338ced', s2: '#e76624', s3: '#00a888', ink: '#f1f5f9', mute: '#b4c2d0', grid: 'rgba(200,222,245,.12)', cool: '#4f8fd6', warm: '#e2583a', past: 'rgba(255,255,255,.05)' };
const CLIGHT = { s1: '#2a78d6', s2: '#d95f1a', s3: '#008a6e', ink: '#1d2433', mute: '#4e5768', grid: 'rgba(40,50,70,.12)', cool: '#2f6fb7', warm: '#c2401f', past: 'rgba(40,50,70,.05)' };
const isLight = () => document.documentElement.classList.contains('light');
export const C = new Proxy({}, { get: (_, k) => (isLight() ? CLIGHT : CDARK)[k] });
let tip;
function tipEl() { if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.appendChild(tip); } return tip; }
export function showTip(html, x, y) { const e = tipEl(); e.innerHTML = html; e.hidden = false; const r = e.getBoundingClientRect(); e.style.left = Math.min(innerWidth - r.width - 8, x + 14) + 'px'; e.style.top = Math.max(8, y - r.height - 10) + 'px'; }
export const hideTip = () => { if (tip) tip.hidden = true; };
// card scaffold
export function card(host, { id, cls = 'c12', title, sub, h = 300 }) {
  let el = host.querySelector('#' + id);
  if (!el) { el = document.createElement('figure'); el.id = id; el.className = 'glass card figchart ' + cls; host.appendChild(el); }
  el.innerHTML = `<figcaption><h3>${esc(title)}</h3>${sub ? `<p class="tiny muted">${sub}</p>` : ''}</figcaption><div class="plot" style="height:${h}px"></div><p class="summary"></p><details><summary>${esc(t('chart.table'))}</summary><div class="scroll"><table class="stack"></table></div></details>`;
  const plot = el.querySelector('.plot'); const W = plot.clientWidth || 600;
  const svg = d3.select(plot).append('svg').attr('viewBox', `0 0 ${W} ${h}`).attr('width', '100%').attr('height', h).attr('role', 'img').attr('aria-label', title);
  return { el, svg, W, H: h, summary: s => { el.querySelector('.summary').textContent = s; svg.attr('aria-description', s); }, table: (head, rows) => { el.querySelector('table').innerHTML = `<thead><tr>${head.map((x, i) => `<th${i ? ' class="num"' : ''}>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((x, i) => `<td${i ? ' class="num"' : ''} data-label="${esc(head[i])}">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody>`; } };
}
const axisStyle = g => { g.selectAll('text').attr('fill', C.mute).attr('font-size', 11.5); g.selectAll('line').attr('stroke', C.grid); g.select('.domain').remove(); };
const label = (g, x, y, txt, anchor = 'start', col = C.mute) => g.append('text').attr('x', x).attr('y', y).attr('fill', col).attr('font-size', 11.5).attr('text-anchor', anchor).text(txt);
// ---------------- meteogram: 4 aligned panels sharing one time axis (no dual axes) ----------------
export function meteogram(host, p, sel, nowI) {
  const tz = p.tz, n = p.times.length;
  const k = card(host, { id: 'chMeteo', title: t('chart.meteo'), sub: t('chart.meteoSub'), h: 470 });
  const m = { l: 48, r: 14 }, W = k.W, x = d3.scaleTime().domain([p.times[0], p.times[n - 1]]).range([m.l, W - m.r]);
  const panels = [['temp', 0, 170], ['precip', 182, 268], ['wind', 280, 366], ['press', 378, 444]];
  const g = k.svg.append('g');
  const nowX = x(p.times[nowI] || p.times[0]);
  g.append('rect').attr('x', m.l).attr('y', 0).attr('width', Math.max(0, nowX - m.l)).attr('height', 444).attr('fill', C.past);
  label(g, m.l + 4, 12, t('chart.past'), 'start'); label(g, nowX + 4, 12, t('chart.forecast'));
  // day ticks
  const days = d3.timeDay.range(p.times[0], p.times[n - 1]);
  const xa = g.append('g').attr('transform', 'translate(0,452)').call(d3.axisBottom(x).tickValues(days.filter((d, i) => i % (W < 600 ? 3 : 1) === 0)).tickFormat(d => fmtDate(d, { day: 'numeric', month: 'short' }, tz)).tickSize(-452)); axisStyle(xa); xa.selectAll('line').attr('stroke', 'rgba(200,222,245,.06)');
  const T = p.t.map(tempV), AT = p.at.map(tempV), DP = p.dp.map(tempV);
  const yT = d3.scaleLinear().domain(d3.extent([...T, ...AT, ...DP])).nice().range([170, 20]);
  const yP = d3.scaleLinear().domain([0, Math.max(1, d3.max(p.p.map(precipV)))]).nice().range([268, 190]);
  const hasG = p.wg.some(Number.isFinite);
  const yW = d3.scaleLinear().domain([0, d3.max([...p.ws, ...(hasG ? p.wg : [])].filter(Number.isFinite).map(windV)) || 10]).nice().range([366, 290]);
  const yM = d3.scaleLinear().domain(d3.extent(p.msl)).nice().range([444, 386]);
  for (const [y, f, ttl] of [[yT, d => num(d), t('chart.tempL', { u: tempU() })], [yP, d => num(d, precipU() === 'in' ? 2 : 0), t('chart.precipL', { u: precipU() })], [yW, d => num(d), t('chart.windL', { u: windU() })], [yM, d => num(d), 'hPa']]) {
    const a = g.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(3).tickFormat(f).tickSize(-(W - m.l - m.r))); axisStyle(a);
    label(g, m.l + 6, y.range()[1] + 2, ttl, 'start', C.ink).attr('font-weight', 600).attr('dy', '.7em');
  }
  const ln = (arr, y) => d3.line().defined(v => Number.isFinite(v)).x((v, i) => x(p.times[i])).y(v => y(v)).curve(d3.curveMonotoneX)(arr);
  g.append('path').attr('d', ln(DP, yT)).attr('fill', 'none').attr('stroke', C.s3).attr('stroke-width', 1.5).attr('stroke-dasharray', '2 3');
  g.append('path').attr('d', ln(AT, yT)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 1.5);
  g.append('path').attr('d', ln(T, yT)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2.2);
  // direct labels at the right end
  const last = n - 1; [[T, C.s2, t('chart.temp')], [AT, C.s1, t('chart.feels')], [DP, C.s3, t('chart.dew')]].sort((a, b) => a[0][last] - b[0][last]).forEach(([arr, c, l], i) => label(g, W - m.r - 2, Math.min(166, yT(arr[last]) - 4 - i * 0), l, 'end', C.ink).attr('font-size', 11));
  const bw = Math.max(1, (W - m.l - m.r) / n - .6);
  g.append('g').selectAll('rect').data(p.p).join('rect').attr('x', (v, i) => x(p.times[i]) - bw / 2).attr('width', bw).attr('y', v => yP(precipV(v))).attr('height', v => 268 - yP(precipV(v))).attr('fill', C.s1).attr('rx', Math.min(2, bw / 2));
  g.append('path').attr('d', ln(p.pp.map(v => v == null ? NaN : yP.domain()[1] * v / 100), yP)).attr('fill', 'none').attr('stroke', C.mute).attr('stroke-width', 1).attr('stroke-dasharray', '4 3');
  label(g, W - m.r - 2, 200, t('chart.probLine'), 'end');
  if (hasG) g.append('path').attr('d', d3.area().defined(Number.isFinite).x((v, i) => x(p.times[i])).y0(366).y1(v => yW(windV(v))).curve(d3.curveMonotoneX)(p.wg)).attr('fill', 'rgba(51,140,237,.18)');
  g.append('path').attr('d', ln(p.ws.map(windV), yW)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 1.8);
  label(g, W - m.r - 2, 300, t('chart.gustArea'), 'end');
  // wind direction arrows every 6 h
  for (let i = 0; i < n; i += W < 600 ? 12 : 6) { if (!Number.isFinite(p.ws[i])) continue; const X = x(p.times[i]); g.append('path').attr('d', 'M0 -6 L3.5 4 L0 1.5 L-3.5 4 Z').attr('fill', C.ink).attr('opacity', .8).attr('transform', `translate(${X},${yW(windV(p.ws[i])) - 10}) rotate(${p.wd[i] + 180})`); }
  g.append('path').attr('d', ln(p.msl, yM)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 1.6);
  const selL = g.append('line').attr('y1', 0).attr('y2', 444).attr('stroke', '#f4b860').attr('stroke-width', 1.5);
  const setSel = i => selL.attr('x1', x(p.times[i])).attr('x2', x(p.times[i]));
  setSel(sel);
  const hover = g.append('line').attr('y1', 0).attr('y2', 444).attr('stroke', C.ink).attr('opacity', 0);
  k.svg.append('rect').attr('x', m.l).attr('width', W - m.l - m.r).attr('height', 452).attr('fill', 'transparent')
    .on('pointermove', e => { const [mx] = d3.pointer(e); const i = Math.max(0, Math.min(n - 1, Math.round((x.invert(mx) - p.times[0]) / 36e5))); hover.attr('x1', x(p.times[i])).attr('x2', x(p.times[i])).attr('opacity', .5);
      showTip(`<b>${esc(fmtDT(p.times[i], tz))}</b><br>${esc(t('chart.temp'))} ${fT(p.t[i], 1)} · ${esc(t('chart.feels'))} ${fT(p.at[i], 1)}<br>${esc(t('chart.dew'))} ${fT(p.dp[i], 1)} · RH ${num(p.rh[i])}%<br>${esc(t('var.precip'))} ${fP(p.p[i])} (${num(p.pp[i])}%)<br>${esc(t('var.wind'))} ${fW(p.ws[i])} ${esc(compass(p.wd[i]))}, ${esc(t('var.gust'))} ${fW(p.wg[i])}<br>${num(p.msl[i])} hPa`, e.clientX, e.clientY); })
    .on('pointerleave', () => { hover.attr('opacity', 0); hideTip(); });
  const fut = [...Array(n).keys()].filter(i => i >= nowI);
  const iMax = fut.reduce((a, b) => p.t[b] > p.t[a] ? b : a, fut[0]), iMin = fut.reduce((a, b) => p.t[b] < p.t[a] ? b : a, fut[0]);
  const G2 = hasG ? p.wg : p.ws, rain = d3.sum(fut, i => p.p[i]), iW = fut.reduce((a, b) => (G2[b] ?? -1) > (G2[a] ?? -1) ? b : a, fut[0]);
  k.summary(t('chart.meteoSum', { place: cityName(p), max: fT(p.t[iMax], 1), maxT: fmtDT(p.times[iMax], tz), min: fT(p.t[iMin], 1), minT: fmtDT(p.times[iMin], tz), rain: fP(rain), gust: fW(G2[iW]), gustT: fmtDT(p.times[iW], tz), pmin: num(d3.min(fut, i => p.msl[i])) }));
  k.table([t('chart.time'), t('chart.temp') + ' ' + tempU(), t('chart.feels'), t('var.precip') + ' ' + precipU(), t('var.prob'), t('var.wind') + ' ' + windU(), t('var.dir'), 'hPa'],
    d3.range(0, n, 3).map(i => [fmtDT(p.times[i], tz), num(tempV(p.t[i]), 1), num(tempV(p.at[i]), 1), num(precipV(p.p[i]), 1), num(p.pp[i]) + '%', num(windV(p.ws[i])), compass(p.wd[i]), num(p.msl[i])]));
  return { setSel };
}
// ---------------- heatmap: daily max temperature, place × day ----------------
export function heatmap(host, places, onPick) {
  const tz = 'Asia/Tokyo', P = places.filter(p => p.daily), days = P[0].daily.time;
  const k = card(host, { id: 'chHeat', cls: 'c12', title: t('chart.heat'), sub: t('chart.heatSub'), h: 26 + P.length * 24 });
  const m = { l: 96, r: 8, t: 22 }, cw = (k.W - m.l - m.r) / days.length, R = LAYERS.temp.ramp;
  days.forEach((d, j) => j % (k.W < 600 ? 3 : 1) === 0 && label(k.svg, m.l + j * cw + cw / 2, 14, fmtDate(new Date(d + 'T12:00+09:00'), { day: 'numeric', month: 'numeric' }, tz), 'middle'));
  P.forEach((p, i) => {
    const y = m.t + i * 24; const row = k.svg.append('g').attr('role', 'listitem');
    label(row, m.l - 8, y + 16, cityName(p), 'end', C.ink).style('cursor', 'pointer').on('click', () => onPick(p));
    p.daily.temperature_2m_max.forEach((v, j) => {
      const c = d3.color(R(v)); const lum = (.2126 * c.r + .7152 * c.g + .0722 * c.b) / 255;
      row.append('rect').attr('x', m.l + j * cw + 1).attr('y', y + 1).attr('width', cw - 2).attr('height', 22).attr('rx', 4).attr('fill', R(v))
        .on('pointerenter', e => showTip(`<b>${esc(cityName(p))}</b><br>${esc(fmtDay(new Date(p.daily.time[j] + 'T12:00+09:00'), tz))}<br>${esc(t('chart.max'))} ${fT(v, 1)} · ${esc(t('chart.min'))} ${fT(p.daily.temperature_2m_min[j], 1)}<br>${esc(t('var.precip'))} ${fP(p.daily.precipitation_sum[j])}`, e.clientX, e.clientY)).on('pointerleave', hideTip);
      if (cw > 26) row.append('text').attr('x', m.l + j * cw + cw / 2).attr('y', y + 16).attr('text-anchor', 'middle').attr('font-size', 10.5).attr('pointer-events', 'none').attr('fill', lum > .55 ? '#0b1118' : '#fff').text(num(tempV(v)));
    });
  });
  const all = P.flatMap(p => p.daily.temperature_2m_max.map((v, j) => ({ p, v, j })));
  const hi = all.reduce((a, b) => b.v > a.v ? b : a), lo = all.reduce((a, b) => b.v < a.v ? b : a);
  k.summary(t('chart.heatSum', { hi: cityName(hi.p), hiV: fT(hi.v, 1), hiD: fmtDay(new Date(days[hi.j] + 'T12:00+09:00'), tz), lo: cityName(lo.p), loV: fT(lo.v, 1), loD: fmtDay(new Date(days[lo.j] + 'T12:00+09:00'), tz) }));
  k.table([t('common.location'), ...days.map(d => fmtDate(new Date(d + 'T12:00+09:00'), { day: 'numeric', month: 'numeric' }, tz))], P.map(p => [cityName(p), ...p.daily.temperature_2m_max.map(v => num(tempV(v)))]));
}
// ---------------- wind rose (frequency by direction and speed band) ----------------
export function windRose(host, p) {
  const k = card(host, { id: 'chRose', cls: 'c4', title: t('chart.rose'), sub: t('chart.roseSub'), h: 330 });
  const bands = [[0, 10], [10, 25], [25, 1e9]], cols = [C.s3, C.s1, C.s2], N = 16, cnt = d3.range(N).map(() => [0, 0, 0]);
  let tot = 0; p.ws.forEach((v, i) => { if (!Number.isFinite(v)) return; const d = Math.round(p.wd[i] / 22.5) % 16, b = bands.findIndex(([a, z]) => v >= a && v < z); cnt[d][b]++; tot++; });
  const cx = k.W / 2, cy = 150, R = 118, mx = d3.max(cnt, c => d3.sum(c)) / tot, r = d3.scaleSqrt().domain([0, mx]).range([14, R]);
  const g = k.svg.append('g').attr('transform', `translate(${cx},${cy})`);
  [.25, .5, .75, 1].forEach(f => g.append('circle').attr('r', r(mx * f)).attr('fill', 'none').attr('stroke', C.grid));
  ['N', 'E', 'S', 'W'].forEach((d, i) => label(g, Math.sin(i * Math.PI / 2) * (R + 12), -Math.cos(i * Math.PI / 2) * (R + 12) + 4, t('dir.' + d), 'middle', C.ink));
  const arc = d3.arc().padAngle(.02).cornerRadius(2);
  cnt.forEach((c, d) => { let acc = 0; c.forEach((v, b) => { if (!v) return; const a0 = (d - .45) * 2 * Math.PI / N, a1 = (d + .45) * 2 * Math.PI / N; const ri = r(acc / tot), ro = r((acc + v) / tot); acc += v;
    g.append('path').attr('d', arc({ innerRadius: ri, outerRadius: ro, startAngle: a0, endAngle: a1 })).attr('fill', cols[b]).attr('stroke', '#0e1621').attr('stroke-width', 1)
      .on('pointerenter', e => showTip(`${esc(t('chart.from'))} ${esc(compass(d * 22.5))}: ${num(d3.sum(c) / tot * 100)}% ${esc(t('chart.ofHours'))}`, e.clientX, e.clientY)).on('pointerleave', hideTip); }); });
  const lg = k.svg.append('g').attr('transform', `translate(10,${k.H - 14})`);
  bands.forEach((b, i) => { lg.append('rect').attr('x', i * 96).attr('y', -9).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', cols[i]); label(lg, i * 96 + 14, 0, i < 2 ? `${num(windV(b[0]))}–${num(windV(b[1]))}` : `≥ ${num(windV(b[0]))} ${windU()}`); });
  const top = d3.range(N).sort((a, b) => d3.sum(cnt[b]) - d3.sum(cnt[a]))[0];
  k.summary(t('chart.roseSum', { n: tot, dir: compass(top * 22.5), pct: num(d3.sum(cnt[top]) / tot * 100), calm: num(d3.sum(cnt, c => c[0]) / tot * 100) }));
  k.table([t('var.dir'), ...bands.map((b, i) => i < 2 ? `${num(windV(b[0]))}–${num(windV(b[1]))} ${windU()}` : `≥ ${num(windV(b[0]))} ${windU()}`), t('chart.share')], d3.range(N).map(d => [compass(d * 22.5), ...cnt[d].map(String), num(d3.sum(cnt[d]) / tot * 100, 1) + '%']));
}
// ---------------- climatology envelope vs this forecast ----------------
export function climEnvelope(host, p, S, daily) {
  const k = card(host, { id: 'chClim', cls: 'c8', title: t('chart.clim'), sub: t('chart.climSub', { y0: S.start.slice(0, 4), y1: '2025' }), h: 300 });
  const t0 = Date.parse(S.start + 'T00:00Z'), byDoy = d3.range(366).map(() => []);
  S.tmax.forEach((v, i) => { if (!Number.isFinite(v)) return; const d = new Date(t0 + i * 864e5), doy = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5); byDoy[doy].push(v); });
  // smooth ±7 days
  const stat = d3.range(365).map(d => { const v = d3.range(-7, 8).flatMap(o => byDoy[(d + o + 365) % 365]); v.sort(d3.ascending); return { d, mean: d3.mean(v), p10: d3.quantile(v, .1), p90: d3.quantile(v, .9), min: v[0], max: v[v.length - 1] }; });
  const centre = daily.length ? new Date(daily[0].date + 'T00:00Z') : new Date(); const cDoy = Math.floor((centre - Date.UTC(centre.getUTCFullYear(), 0, 1)) / 864e5);
  const win = d3.range(-30, 45).map(o => ({ o, s: stat[(cDoy + o + 365) % 365] }));
  const m = { l: 44, r: 12, t: 14, b: 26 }, x = d3.scaleLinear().domain([-30, 44]).range([m.l, k.W - m.r]);
  const vals = [...win.flatMap(w => [w.s.min, w.s.max]), ...daily.map(d => d.tmax)].map(tempV);
  const y = d3.scaleLinear().domain(d3.extent(vals)).nice().range([k.H - m.b, m.t]);
  const ya = k.svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(k.W - m.l - m.r))); axisStyle(ya);
  const dateAt = o => new Date(Date.UTC(centre.getUTCFullYear(), 0, 1) + (cDoy + o) * 864e5);
  const xa = k.svg.append('g').attr('transform', `translate(0,${k.H - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat(o => fmtDate(dateAt(o), { day: 'numeric', month: 'short' }, 'UTC'))); axisStyle(xa);
  const ar = (a, b) => d3.area().x(w => x(w.o)).y0(w => y(tempV(w.s[a]))).y1(w => y(tempV(w.s[b]))).curve(d3.curveBasis)(win);
  k.svg.append('path').attr('d', ar('min', 'max')).attr('fill', 'rgba(51,140,237,.12)');
  k.svg.append('path').attr('d', ar('p10', 'p90')).attr('fill', 'rgba(51,140,237,.28)');
  k.svg.append('path').attr('d', d3.line().x(w => x(w.o)).y(w => y(tempV(w.s.mean))).curve(d3.curveBasis)(win)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2);
  const fx = daily.map(d => ({ o: Math.round((Date.parse(d.date + 'T00:00Z') - centre) / 864e5), v: d.tmax, d }));
  k.svg.append('path').attr('d', d3.line().x(d => x(d.o)).y(d => y(tempV(d.v)))(fx)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2.2);
  k.svg.selectAll('circle.f').data(fx).join('circle').attr('cx', d => x(d.o)).attr('cy', d => y(tempV(d.v))).attr('r', 4.5).attr('fill', C.s2).attr('stroke', '#0e1621').attr('stroke-width', 2)
    .on('pointerenter', (e, d) => { const s = stat[(cDoy + d.o + 365) % 365]; showTip(`<b>${esc(d.d.date)}</b><br>${esc(t('chart.thisFc'))} ${fT(d.v, 1)}<br>${esc(t('chart.normal'))} ${fT(s.mean, 1)} (${fT(s.p10, 0)}–${fT(s.p90, 0)})`, e.clientX, e.clientY); }).on('pointerleave', hideTip);
  const lg = k.svg.append('g').attr('transform', `translate(${m.l + 8},${m.t + 6})`);
  [[C.s2, t('chart.thisFc')], [C.s1, t('chart.normalMean')], ['rgba(51,140,237,.5)', t('chart.p1090')], ['rgba(51,140,237,.2)', t('chart.recordRange')]].forEach(([c, l], i) => { lg.append('rect').attr('x', 0).attr('y', i * 16 - 8).attr('width', 12).attr('height', 8).attr('rx', 2).attr('fill', c); label(lg, 18, i * 16, l, 'start', C.ink); });
  const anoms = fx.map(d => d.v - stat[(cDoy + d.o + 365) % 365].mean), mean = d3.mean(anoms);
  k.summary(t('chart.climSum', { place: cityName(p), n: fx.length, a: (mean >= 0 ? '+' : '') + num(tempV(mean) - (tempU() === '°F' ? 32 : 0), 1) + '°', above: anoms.filter(a => a > 0).length }));
  k.table([t('chart.date'), t('chart.thisFc'), t('chart.normalMean'), t('chart.p1090')], fx.map(d => { const s = stat[(cDoy + d.o + 365) % 365]; return [d.d.date, num(tempV(d.v), 1), num(tempV(s.mean), 1), `${num(tempV(s.p10), 1)} – ${num(tempV(s.p90), 1)}`]; }));
}
// ---------------- ML vs JMA, and skill on unseen years ----------------
export function mlCharts(host, p, model, fc, jmaDaily, baseDate) {
  const k = card(host, { id: 'chML', cls: 'c7', title: t('chart.ml'), sub: t('chart.mlSub'), h: 280 });
  const rows = [1, 2, 3].map(L => ({ L, date: jmaDaily[L - 1]?.date, ml: fc['tmax' + L].ens, mlMin: fc['tmin' + L].ens, jma: jmaDaily[L - 1]?.tmax, jmaMin: jmaDaily[L - 1]?.tmin, clim: fc['tmax' + L].clim, err: model.mae['ml' + L] }));
  const m = { l: 44, r: 12, t: 30, b: 30 }, x = d3.scaleBand().domain(rows.map(r => r.L)).range([m.l, k.W - m.r]).padding(.3);
  const vals = rows.flatMap(r => [r.ml + r.err, r.ml - r.err, r.jma, r.clim, r.mlMin - r.err, r.jmaMin]).filter(Number.isFinite).map(tempV);
  const y = d3.scaleLinear().domain(d3.extent(vals)).nice().range([k.H - m.b, m.t]);
  const ya = k.svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(k.W - m.l - m.r))); axisStyle(ya);
  const xa = k.svg.append('g').attr('transform', `translate(0,${k.H - m.b})`).call(d3.axisBottom(x).tickFormat(L => rows[L - 1].date ? fmtDay(new Date(rows[L - 1].date + 'T12:00Z'), 'UTC') : '+' + L)); axisStyle(xa);
  const bw = x.bandwidth() / 3;
  for (const r of rows) {
    const X = x(r.L);
    // ML: point with ±MAE whisker (typical error on unseen years)
    for (const [v, col, off] of [[r.ml, C.s2, bw * .8], [r.mlMin, C.s2, bw * .8]]) { k.svg.append('line').attr('x1', X + off).attr('x2', X + off).attr('y1', y(tempV(v - r.err))).attr('y2', y(tempV(v + r.err))).attr('stroke', col).attr('stroke-width', 2).attr('opacity', .6); k.svg.append('circle').attr('cx', X + off).attr('cy', y(tempV(v))).attr('r', 5).attr('fill', col).attr('stroke', '#0e1621').attr('stroke-width', 2); }
    for (const v of [r.jma, r.jmaMin]) if (Number.isFinite(v)) k.svg.append('rect').attr('x', X + bw * 2 - 5).attr('y', y(tempV(v)) - 5).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', C.s1).attr('stroke', '#0e1621').attr('stroke-width', 2);
    k.svg.append('line').attr('x1', X).attr('x2', X + x.bandwidth()).attr('y1', y(tempV(r.clim))).attr('y2', y(tempV(r.clim))).attr('stroke', C.mute).attr('stroke-dasharray', '3 3');
    k.svg.append('rect').attr('x', X).attr('y', m.t).attr('width', x.bandwidth()).attr('height', k.H - m.t - m.b).attr('fill', 'transparent')
      .on('pointerenter', e => showTip(`<b>${esc(r.date || '+' + r.L)}</b><br>${esc(t('chart.mlName'))}: ${esc(t('chart.max'))} ${fT(r.ml, 1)}, ${esc(t('chart.min'))} ${fT(r.mlMin, 1)} (± ${num(r.err, 1)} °C)<br>JMA: ${esc(t('chart.max'))} ${fT(r.jma, 1)}, ${esc(t('chart.min'))} ${fT(r.jmaMin, 1)}<br>${esc(t('chart.normal'))} ${fT(r.clim, 1)}`, e.clientX, e.clientY)).on('pointerleave', hideTip);
  }
  const lg = k.svg.append('g').attr('transform', `translate(${m.l + 6},14)`);
  lg.append('circle').attr('cx', 5).attr('cy', -4).attr('r', 5).attr('fill', C.s2); label(lg, 14, 0, t('chart.mlName'), 'start', C.ink);
  lg.append('rect').attr('x', 150).attr('y', -9).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', C.s1); label(lg, 166, 0, t('chart.jmaName'), 'start', C.ink);
  lg.append('line').attr('x1', 290).attr('x2', 306).attr('y1', -4).attr('y2', -4).attr('stroke', C.mute).attr('stroke-dasharray', '3 3'); label(lg, 312, 0, t('chart.normal'), 'start', C.ink);
  const d1 = rows[0];
  k.summary(t('chart.mlSum', { date: d1.date ? fmtDay(new Date(d1.date + 'T12:00Z'), 'UTC') : '+1', place: cityName(p), ml: fT(d1.ml, 1), jma: fT(d1.jma, 1), diff: num(Math.abs(tempV(d1.ml) - tempV(d1.jma)), 1), err: num(d1.err, 1) }));
  k.table([t('chart.date'), t('chart.mlName') + ' max', 'JMA max', t('chart.mlName') + ' min', 'JMA min', t('chart.normal')], rows.map(r => [r.date || '+' + r.L, num(tempV(r.ml), 1), num(tempV(r.jma), 1), num(tempV(r.mlMin), 1), num(tempV(r.jmaMin), 1), num(tempV(r.clim), 1)]));
  // skill: mean absolute error by lead on 2023–2025 (unit-neutral: degrees C differences)
  const s = card(host, { id: 'chSkill', cls: 'c5', title: t('chart.skill'), sub: t('chart.skillSub', { n: model.testN }), h: 280 });
  const meth = [['ml', C.s2, t('chart.mlName')], ['persist', C.s1, t('chart.persist')], ['clim', C.s3, t('chart.climBase')]];
  const x0 = d3.scaleBand().domain([1, 2, 3]).range([40, s.W - 10]).padding(.25), x1 = d3.scaleBand().domain(meth.map(d => d[0])).range([0, x0.bandwidth()]).padding(.12);
  const yy = d3.scaleLinear().domain([0, d3.max(Object.values(model.mae)) * 1.15]).nice().range([s.H - 30, 34]);
  const ya2 = s.svg.append('g').attr('transform', 'translate(40,0)').call(d3.axisLeft(yy).ticks(4).tickFormat(d => num(d, 1) + '°').tickSize(-(s.W - 50))); axisStyle(ya2);
  const xa2 = s.svg.append('g').attr('transform', `translate(0,${s.H - 30})`).call(d3.axisBottom(x0).tickFormat(L => t('chart.lead', { n: L }))); axisStyle(xa2);
  for (const L of [1, 2, 3]) for (const [mm, col, nm] of meth) { const v = model.mae[mm + L];
    s.svg.append('path').attr('d', roundTop(x0(L) + x1(mm), yy(v), x1.bandwidth(), s.H - 30 - yy(v), 4)).attr('fill', col)
      .on('pointerenter', e => showTip(`${esc(nm)}, ${esc(t('chart.lead', { n: L }))}: ${num(v, 2)} °C`, e.clientX, e.clientY)).on('pointerleave', hideTip);
    if (x1.bandwidth() > 22) label(s.svg, x0(L) + x1(mm) + x1.bandwidth() / 2, yy(v) - 4, num(v, 1), 'middle', C.ink).attr('font-size', 10); }
  const lg2 = s.svg.append('g').attr('transform', 'translate(44,14)'); meth.forEach(([mm, col, nm], i) => { lg2.append('rect').attr('x', i * 110).attr('y', -9).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', col); label(lg2, i * 110 + 14, 0, nm, 'start', C.ink); });
  const gain = (1 - model.mae.ml1 / model.mae.persist1) * 100;
  s.summary(t(gain >= 0 ? 'chart.skillSumBetter' : 'chart.skillSumWorse', { ml: num(model.mae.ml1, 2), per: num(model.mae.persist1, 2), cl: num(model.mae.clim1, 2), g: num(Math.abs(gain)) }));
  s.table([t('chart.lead', { n: '' }).trim(), t('chart.mlName'), t('chart.persist'), t('chart.climBase')], [1, 2, 3].map(L => [t('chart.lead', { n: L }), num(model.mae['ml' + L], 2), num(model.mae['persist' + L], 2), num(model.mae['clim' + L], 2)]));
}
export const roundTop = (x, y, w, h, r) => { r = Math.min(r, w / 2, h); return h <= 0 ? '' : `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
// ---------------- monthly climate: temperature range and precipitation as two aligned panels ----------------
export function monthly(host, p, S) {
  const k = card(host, { id: 'chMonth', cls: 'c12', title: t('chart.month'), sub: t('chart.monthSub', { y0: S.start.slice(0, 4), y1: '2025' }), h: 330 });
  const t0 = Date.parse(S.start + 'T00:00Z'), acc = d3.range(12).map(() => ({ hi: [], lo: [], pr: 0 })), yrs = new Set();
  S.tmax.forEach((v, i) => { const d = new Date(t0 + i * 864e5), mth = d.getUTCMonth(); yrs.add(d.getUTCFullYear()); if (Number.isFinite(v)) acc[mth].hi.push(v); if (Number.isFinite(S.tmin[i])) acc[mth].lo.push(S.tmin[i]); acc[mth].pr += S.prcp[i] || 0; });
  const Y = yrs.size, M = acc.map((a, i) => ({ i, hi: d3.mean(a.hi), lo: d3.mean(a.lo), pr: a.pr / Y }));
  const mn = i => fmtDate(new Date(Date.UTC(2025, i, 15)), { month: 'short' }, 'UTC');
  const x = d3.scaleBand().domain(d3.range(12)).range([48, k.W - 10]).padding(.28);
  const yT = d3.scaleLinear().domain(d3.extent(M.flatMap(m => [m.hi, m.lo]).map(tempV))).nice().range([150, 20]);
  const yP = d3.scaleLinear().domain([0, d3.max(M, m => precipV(m.pr))]).nice().range([300, 190]);
  for (const [y, u, top] of [[yT, tempU(), 20], [yP, precipU(), 190]]) { const a = k.svg.append('g').attr('transform', 'translate(48,0)').call(d3.axisLeft(y).ticks(4).tickSize(-(k.W - 58))); axisStyle(a); label(k.svg, 52, top - 6, u === precipU() ? t('chart.monthPr', { u }) : t('chart.monthT', { u }), 'start', C.ink).attr('font-weight', 600); }
  const xa = k.svg.append('g').attr('transform', 'translate(0,300)').call(d3.axisBottom(x).tickFormat(mn)); axisStyle(xa);
  for (const m of M) {
    const X = x(m.i) + x.bandwidth() / 2;
    k.svg.append('line').attr('x1', X).attr('x2', X).attr('y1', yT(tempV(m.lo))).attr('y2', yT(tempV(m.hi))).attr('stroke', C.s2).attr('stroke-width', Math.min(10, x.bandwidth() * .5)).attr('stroke-linecap', 'round');
    k.svg.append('path').attr('d', roundTop(x(m.i), yP(precipV(m.pr)), x.bandwidth(), 300 - yP(precipV(m.pr)), 4)).attr('fill', C.s1);
    k.svg.append('rect').attr('x', x(m.i)).attr('y', 10).attr('width', x.bandwidth()).attr('height', 290).attr('fill', 'transparent')
      .on('pointerenter', e => showTip(`<b>${esc(mn(m.i))}</b><br>${esc(t('chart.avgHi'))} ${fT(m.hi, 1)} · ${esc(t('chart.avgLo'))} ${fT(m.lo, 1)}<br>${esc(t('chart.avgPr'))} ${fP(m.pr, 0)}`, e.clientX, e.clientY)).on('pointerleave', hideTip);
  }
  const wet = M.reduce((a, b) => b.pr > a.pr ? b : a), dry = M.reduce((a, b) => b.pr < a.pr ? b : a), hot = M.reduce((a, b) => b.hi > a.hi ? b : a), cold = M.reduce((a, b) => b.lo < a.lo ? b : a);
  k.summary(t('chart.monthSum', { place: cityName(p), hot: mn(hot.i), hotV: fT(hot.hi, 1), cold: mn(cold.i), coldV: fT(cold.lo, 1), wet: mn(wet.i), wetV: fP(wet.pr, 0), dry: mn(dry.i), dryV: fP(dry.pr, 0) }));
  k.table([t('chart.monthCol'), t('chart.avgHi'), t('chart.avgLo'), t('chart.avgPr')], M.map(m => [mn(m.i), num(tempV(m.hi), 1), num(tempV(m.lo), 1), num(precipV(m.pr), precipU() === 'in' ? 1 : 0)]));
}
// ---------------- Japan temperature anomaly 1898–2025 (JMA) ----------------
export function anomalyChart(host, jma) {
  const k = card(host, { id: 'chAnom', cls: 'c12', title: t('chart.anom'), sub: t('chart.anomSub'), h: 340 });
  const m = { l: 44, r: 12, t: 46, b: 28 }, x = d3.scaleBand().domain(jma.map(d => d.y)).range([m.l, k.W - m.r]).padding(.12);
  const y = d3.scaleLinear().domain(d3.extent(jma, d => d.a)).nice().range([k.H - m.b, m.t]);
  // warming stripes header (diverging, neutral grey midpoint)
  const div = d3.scaleDiverging([-1.5, 0, 1.5], t2 => d3.interpolateRgb.gamma(2.2)(t2 < .5 ? '#2f6fb7' : '#8a8f96', t2 < .5 ? '#8a8f96' : '#c43c2c')(t2 < .5 ? t2 * 2 : (t2 - .5) * 2)).clamp(true);
  jma.forEach(d => k.svg.append('rect').attr('x', x(d.y)).attr('y', 6).attr('width', x.step()).attr('height', 22).attr('fill', div(d.a)));
  const ya = k.svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(d => (d > 0 ? '+' : '') + num(d, 1)).tickSize(-(k.W - m.l - m.r))); axisStyle(ya);
  const xa = k.svg.append('g').attr('transform', `translate(0,${k.H - m.b})`).call(d3.axisBottom(x).tickValues(jma.map(d => d.y).filter(v => v % 20 === 0)).tickFormat(String)); axisStyle(xa);
  k.svg.selectAll('rect.b').data(jma).join('rect').attr('class', 'b').attr('x', d => x(d.y)).attr('width', x.bandwidth()).attr('y', d => Math.min(y(0), y(d.a))).attr('height', d => Math.abs(y(d.a) - y(0))).attr('fill', d => d.a >= 0 ? C.s2 : C.s1).attr('rx', 1.5)
    .on('pointerenter', (e, d) => showTip(`<b>${d.y}</b>: ${(d.a > 0 ? '+' : '') + num(d.a, 2)} °C`, e.clientX, e.clientY)).on('pointerleave', hideTip);
  const rm = jma.map((d, i) => ({ y: d.y, v: i >= 10 ? d3.mean(jma.slice(i - 10, i + 1), q => q.a) : NaN }));
  k.svg.append('path').attr('d', d3.line().defined(d => Number.isFinite(d.v)).x(d => x(d.y) + x.bandwidth() / 2).y(d => y(d.v))(rm)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2);
  const n = jma.length, mx = d3.mean(jma, d => d.y), my = d3.mean(jma, d => d.a), slope = d3.sum(jma, d => (d.y - mx) * (d.a - my)) / d3.sum(jma, d => (d.y - mx) ** 2);
  const ty = yr => my + slope * (yr - mx);
  k.svg.append('line').attr('x1', x(jma[0].y)).attr('x2', x(jma[n - 1].y) + x.bandwidth()).attr('y1', y(ty(jma[0].y))).attr('y2', y(ty(jma[n - 1].y))).attr('stroke', '#f4b860').attr('stroke-width', 1.6).attr('stroke-dasharray', '6 4');
  label(k.svg, m.l + 4, m.t + 26, t('chart.trend', { v: num(slope * 100, 2) }), 'start', '#f4b860');
  label(k.svg, m.l + 4, m.t + 10, t('chart.run11'), 'start', C.ink);
  const top = [...jma].sort((a, b) => b.a - a.a).slice(0, 5);
  k.summary(t('chart.anomSum', { y0: jma[0].y, y1: jma[n - 1].y, s: num(slope * 100, 2), top: top.map(d => d.y).join(', '), last: (jma[n - 1].a > 0 ? '+' : '') + num(jma[n - 1].a, 2) }));
  k.table([t('chart.year'), t('chart.anomCol')], jma.map(d => [String(d.y), (d.a > 0 ? '+' : '') + num(d.a, 2)]).reverse());
  return slope;
}
