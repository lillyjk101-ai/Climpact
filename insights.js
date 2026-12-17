// Climate Insights page: headline numbers computed from JMA's series, a "zoom out from weather
// to climate" chart, photo story cards, and a weather and climate quiz built from real data.
import { $, esc, announce } from './util.js';
import { t, num, cityName, fmtDT } from './i18n.js';
import { fT, fP, tempV, tempU } from './units.js';
import { D } from './data.js';
import { C, showTip, hideTip } from './charts.js';
import { award, setBest } from './progress.js';

const trendOf = jma => { const n = jma.length, mx = d3.mean(jma, d => d.y), my = d3.mean(jma, d => d.a); const b = d3.sum(jma, d => (d.y - mx) * (d.a - my)) / d3.sum(jma, d => (d.y - mx) ** 2); return { b, a: my - b * mx }; };
export function jmaFacts(jma) {
  const tr = trendOf(jma), sorted = jma.slice().sort((p, q) => q.a - p.a), top10 = sorted.slice(0, 10);
  return { perCentury: tr.b * 100, warmest: sorted[0], recentTop: top10.filter(d => d.y >= 2010).length, first: jma[0].y, last: jma[jma.length - 1] };
}

// ---------- headline numbers ----------
export function renderIntro(host, jma) {
  const f = jmaFacts(jma);
  const stats = [
    [`+${num(f.perCentury, 2)}`, '°C', t('insx.s1', { y0: f.first, y1: f.last.y })],
    [String(f.warmest.y), '', t('insx.s2', { v: (f.warmest.a > 0 ? '+' : '') + num(f.warmest.a, 2) })],
    [`${f.recentTop}/10`, '', t('insx.s3')]
  ];
  host.innerHTML = stats.map(([v, u, l]) => `<div class="statBig rev"><b data-count="${esc(v)}">${esc(v)}</b><span class="u">${esc(u)}</span><p>${esc(l)}</p></div>`).join('') + `<p class="src">${t('insx.src')}</p>`;
}

// ---------- big interactive warming stripes ----------
export function renderStripes(host, jma) {
  const div = d3.scaleDiverging([-1.5, 0, 1.5], q => q < .5 ? d3.interpolateRgb('#1f5fae', '#9aa3ad')(q * 2) : d3.interpolateRgb('#9aa3ad', '#c2301f')((q - .5) * 2)).clamp(true);
  host.innerHTML = `<div class="stripes" role="img" aria-label="${esc(t('insx.stripesAria', { y0: jma[0].y, y1: jma[jma.length - 1].y }))}">${jma.map(d => `<i style="background:${div(d.a)}" data-y="${d.y}" data-a="${d.a}"></i>`).join('')}</div>
   <div class="stripesAxis" aria-hidden="true">${[jma[0].y, 1925, 1950, 1975, 2000, jma[jma.length - 1].y].map(y => `<span style="left:${(y - jma[0].y + .5) / jma.length * 100}%">${y}</span>`).join('')}</div>
   <label class="stripePick"><span>${esc(t('insx.pick'))}</span><input type="range" id="stripeYear" min="${jma[0].y}" max="${jma[jma.length - 1].y}" value="${jma[jma.length - 1].y}"><output id="stripeOut"></output></label>`;
  const out = host.querySelector('#stripeOut'), bars = [...host.querySelectorAll('.stripes i')];
  const show = y => { const d = jma.find(q => q.y === +y); if (!d) return; bars.forEach(b => b.classList.toggle('on', +b.dataset.y === d.y)); out.textContent = t('insx.yearVal', { y: d.y, v: (d.a > 0 ? '+' : '') + num(d.a, 2) }); };
  host.querySelector('#stripeYear').oninput = e => show(e.target.value);
  host.querySelector('.stripes').onpointermove = e => { const b = e.target.closest('i'); if (!b) return; host.querySelector('#stripeYear').value = b.dataset.y; show(b.dataset.y); };
  show(jma[jma.length - 1].y);
}

// ---------- zoom out: weather -> climate ----------
const STOPS = [7, 30, 365, 1826, 0];
export function renderZoom(host, place, S) {
  if (!S) { host.innerHTML = ''; return; }
  const start = new Date(S.start + 'T00:00Z'), days = S.tmax.map((v, i) => ({ d: new Date(+start + i * 864e5), v })).filter(o => Number.isFinite(o.v));
  host.innerHTML = `<div class="zoomHead"><h3>${esc(t('insx.zoomT', { place: cityName(place) }))}</h3>
   <label class="zoomCtl"><span>${esc(t('insx.zoomL'))}</span><input type="range" id="zoomR" min="0" max="4" step="1" value="0" aria-describedby="zoomTxt"><span class="zoomTicks" aria-hidden="true">${STOPS.map((_, i) => `<i>${esc(t('insx.z' + i))}</i>`).join('')}</span></label></div>
   <div class="plot" id="zoomPlot" style="height:320px"></div><p class="zoomTxt" id="zoomTxt" aria-live="polite"></p><p class="src">${esc(t('insx.zoomSrc'))}</p>`;
  const plot = host.querySelector('#zoomPlot'), W = plot.clientWidth || 800, H = 320, m = { l: 44, r: 14, t: 14, b: 28 };
  const svg = d3.select(plot).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H).attr('role', 'img');
  const draw = k => {
    const n = STOPS[k], sub = n ? days.slice(-n) : days;
    svg.selectAll('*').remove();
    const x = d3.scaleTime().domain(d3.extent(sub, o => o.d)).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain(d3.extent(sub, o => tempV(o.v))).nice().range([H - m.b, m.t]);
    const ax = svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 600 ? 4 : 7));
    const ay = svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)));
    for (const g of [ax, ay]) { g.selectAll('text').attr('fill', C.mute).attr('font-size', 11.5); g.selectAll('line').attr('stroke', C.grid); g.select('.domain').remove(); }
    const line = d3.line().x(o => x(o.d)).y(o => y(tempV(o.v)));
    svg.append('path').attr('d', line(sub)).attr('fill', 'none').attr('stroke', k < 2 ? C.s2 : 'rgba(231,102,36,.35)').attr('stroke-width', k < 2 ? 2 : 1);
    if (k < 2) svg.selectAll('circle').data(sub).join('circle').attr('cx', o => x(o.d)).attr('cy', o => y(tempV(o.v))).attr('r', k ? 2.5 : 4).attr('fill', C.s2)
      .on('pointerenter', (e, o) => showTip(`${o.d.toISOString().slice(0, 10)}: <b>${esc(fT(o.v))}</b>`, e.clientX, e.clientY)).on('pointerleave', hideTip);
    let txt = t('insx.zt' + k, { place: cityName(place) });
    if (k >= 2) { // 30-day running mean: the season emerges
      const rm = sub.map((o, i) => ({ d: o.d, v: i >= 15 && i < sub.length - 15 ? d3.mean(sub.slice(i - 15, i + 16), q => q.v) : NaN })).filter(o => Number.isFinite(o.v));
      svg.append('path').attr('d', line(rm)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.2);
    }
    if (k === 4) { // yearly means + linear trend over the period
      const yrs = d3.rollups(sub, a => d3.mean(a, o => o.v), o => o.d.getUTCFullYear()).filter(([yy]) => sub.filter(o => o.d.getUTCFullYear() === yy).length > 300).map(([yy, v]) => ({ d: new Date(Date.UTC(yy, 6, 1)), v, yy }));
      svg.selectAll('rect.yr').data(yrs).join('rect').attr('class', 'yr').attr('x', o => x(o.d) - 5).attr('y', o => y(tempV(o.v)) - 5).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', C.s3).attr('stroke', '#0a1320').attr('stroke-width', 2)
        .on('pointerenter', (e, o) => showTip(`${o.yy}: <b>${esc(fT(o.v))}</b>`, e.clientX, e.clientY)).on('pointerleave', hideTip);
      const mx = d3.mean(yrs, o => o.yy), my = d3.mean(yrs, o => o.v), b = d3.sum(yrs, o => (o.yy - mx) * (o.v - my)) / d3.sum(yrs, o => (o.yy - mx) ** 2);
      svg.append('line').attr('x1', x(yrs[0].d)).attr('x2', x(yrs[yrs.length - 1].d)).attr('y1', y(tempV(my + b * (yrs[0].yy - mx)))).attr('y2', y(tempV(my + b * (yrs[yrs.length - 1].yy - mx)))).attr('stroke', C.s3).attr('stroke-width', 2).attr('stroke-dasharray', '6 4');
      txt += ' ' + t('insx.ztTrend', { v: (b > 0 ? '+' : '') + num(b * 10, 1) });
    }
    svg.attr('aria-label', txt); host.querySelector('#zoomTxt').textContent = txt;
  };
  host.querySelector('#zoomR').oninput = e => draw(+e.target.value);
  draw(0);
}

// ---------- photo story cards ----------
const CARD_PH = ['garden', 'hirosaki', 'bamboo', 'coast', 'snowcountry', 'okinawa', 'story-city', 'cedar'];
export function renderCards(host, cards, photoUrl) {
  host.innerHTML = cards.map((c, i) => `<article class="storyCard rev" style="--img:url('${photoUrl(CARD_PH[i % CARD_PH.length])}')">
   <div class="scTop"><span class="lbl">${esc(c.tag)}</span></div>
   <div class="scBody"><h3>${esc(c.title)}</h3><p>${esc(c.simple)}</p><details><summary>${esc(t('ins.more'))}</summary><p class="small">${esc(c.detail)}</p></details>
   <p class="src">${(c.src || []).map(([l, u]) => `<a href="${esc(u)}">${esc(l)}</a>`).join(' · ')}</p></div></article>`).join('');
}

// ---------- quiz ----------
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a.slice()).slice(0, n);
// four places whose displayed values all differ, so the answer is never a tie
function distinct(P, val, key) { for (let n = 0; n < 80; n++) { const o = pick(P, 4), v = o.map(val), k = v.map(key); if (new Set(k).size === 4) return [o, v]; } const o = P.slice().sort((a, b) => val(a) - val(b)); const q = [o[0], o[Math.floor(o.length / 3)], o[Math.floor(2 * o.length / 3)], o[o.length - 1]]; shuffle(q); return [q, q.map(val)]; }
const MONTHS = () => d3.range(12).map(m => new Intl.DateTimeFormat(document.documentElement.lang || 'en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, m, 15))));
function buildQuestions(ctx) {
  const { places, nowIdx, jma, series } = ctx, Q = [];
  const P = places.filter(p => p.preset);
  // 1-3: right now / next 24 h, from the forecast
  { const [o, v] = distinct(P, p => p.t[nowIdx(p)], x => Math.round(tempV(x))), k = v.indexOf(d3.min(v));
    Q.push({ q: t('quiz.coldNow'), opts: o.map(p => cityName(p)), a: k, ex: t('quiz.exNow', { list: o.map((p, i) => `${cityName(p)} ${fT(v[i])}`).join(', ') }), src: 'fc' }); }
  { const [o, v] = distinct(P, p => p.t[nowIdx(p)], x => Math.round(tempV(x))), k = v.indexOf(d3.max(v));
    Q.push({ q: t('quiz.warmNow'), opts: o.map(p => cityName(p)), a: k, ex: t('quiz.exNow', { list: o.map((p, i) => `${cityName(p)} ${fT(v[i])}`).join(', ') }), src: 'fc' }); }
  { const [o, v] = distinct(P, p => d3.sum(p.p.slice(nowIdx(p), nowIdx(p) + 24)), x => Math.round(x * 10)), k = v.indexOf(d3.max(v));
    if (d3.max(v) > 0) Q.push({ q: t('quiz.wetNext'), opts: o.map(p => cityName(p)), a: k, ex: t('quiz.exNow', { list: o.map((p, i) => `${cityName(p)} ${fP(v[i])}`).join(', ') }), src: 'fc' }); }
  // 4-5: long-term record
  if (jma) { const f = jmaFacts(jma), c = Math.round(f.perCentury * 10) / 10;
    const opts = shuffle([c, Math.round((c * .25) * 10) / 10, Math.round((c * 2.6) * 10) / 10, Math.round(c * 5)]);
    Q.push({ q: t('quiz.trend', { y0: f.first }), opts: opts.map(v => `+${num(v, 1)} °C`), a: opts.indexOf(c), ex: t('quiz.exTrend', { v: num(f.perCentury, 2) }), src: 'jma' });
    const yrs = shuffle([f.warmest.y, 1998, 2004, 1961].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4));
    Q.push({ q: t('quiz.warmYear', { y0: f.first }), opts: yrs.map(String), a: yrs.indexOf(f.warmest.y), ex: t('quiz.exYear', { y: f.warmest.y, v: (f.warmest.a > 0 ? '+' : '') + num(f.warmest.a, 2) }), src: 'jma' }); }
  // 6-7: climate of places, from 15 years of ERA5
  if (series) {
    const M = MONTHS();
    for (const [key, field, fn] of [['quiz.wetMonth', 'prcp', d3.sum], ['quiz.hotMonth', 'tmax', d3.mean]]) {
      const id = pick(Object.keys(series), 1)[0], S = series[id], p = places.find(q => q.id === id); if (!S || !p) continue;
      const start = new Date(S.start + 'T00:00Z');
      const per = d3.range(12).map(mo => { const vals = S[field].map((v, i) => [new Date(+start + i * 864e5), v]).filter(([d, v]) => d.getUTCMonth() === mo && Number.isFinite(v)); return field === 'prcp' ? d3.sum(vals, q => q[1]) / 15 : d3.mean(vals, q => q[1]); });
      const best = per.indexOf(d3.max(per)), others = pick(d3.range(12).filter(i => i !== best), 3), opts = shuffle([best, ...others]);
      Q.push({ q: t(key, { place: cityName(p) }), opts: opts.map(i => M[i]), a: opts.indexOf(best), ex: t(key + 'Ex', { place: cityName(p), m: M[best], v: field === 'prcp' ? fP(per[best]) : fT(per[best]) }), src: 'era5' });
    }
  }
  // 8-10: concepts
  for (const c of ['c1', 'c2', 'c3']) { const o = t('quiz.' + c); if (o && o.q) { const opts = o.opts.map((s, i) => [s, i]); const sh = shuffle(opts); Q.push({ q: o.q, opts: sh.map(s => s[0]), a: sh.findIndex(s => s[1] === 0), ex: o.ex, src: 'concept' }); } }
  return Q;
}
export function renderQuiz(host, ctx) {
  let Q = [], i = 0, score = 0, answered = false;
  const start = () => { Q = buildQuestions(ctx); i = 0; score = 0; step(); };
  const step = () => {
    answered = false;
    if (i >= Q.length) {
      const pct = score / Q.length; setBest('quizBest', score); award(20, 'quizDone');
      host.innerHTML = `<div class="quizEnd"><p class="lbl">${esc(t('quiz.done'))}</p><p class="quizScore"><b>${score}</b>/${Q.length}</p><p>${esc(t(pct >= .8 ? 'quiz.r3' : pct >= .5 ? 'quiz.r2' : 'quiz.r1'))}</p><button class="btn pri" id="qAgain">${esc(t('quiz.again'))}</button></div>`;
      host.querySelector('#qAgain').onclick = start; host.querySelector('#qAgain').focus(); announce(t('quiz.final', { s: score, n: Q.length })); return;
    }
    const q = Q[i];
    host.innerHTML = `<div class="quizHead"><span class="lbl">${esc(t('quiz.qn', { n: i + 1, m: Q.length }))}</span><span class="quizBar" aria-hidden="true"><i style="width:${i / Q.length * 100}%"></i></span><span class="lbl">${esc(t('quiz.score', { s: score }))}</span></div>
     <h3 id="qq" tabindex="-1">${esc(q.q)}</h3>
     <div class="quizOpts" role="group" aria-labelledby="qq">${q.opts.map((o, k) => `<button type="button" class="quizOpt" data-k="${k}"><span class="qk" aria-hidden="true">${'ABCD'[k]}</span><span>${esc(o)}</span></button>`).join('')}</div>
     <div class="quizFb" id="qfb" aria-live="polite"></div>`;
    host.querySelector('#qq').focus({ preventScroll: true });
    host.querySelector('.quizOpts').onclick = e => {
      const b = e.target.closest('.quizOpt'); if (!b || answered) return; answered = true;
      const k = +b.dataset.k, ok = k === q.a; if (ok) { score++; award(10, 'quiz'); }
      host.querySelectorAll('.quizOpt').forEach(x => { const kk = +x.dataset.k; x.disabled = true; if (kk === q.a) x.classList.add('right'); else if (kk === k) x.classList.add('wrong'); });
      const fb = host.querySelector('#qfb');
      fb.innerHTML = `<p class="${ok ? 'ok' : 'no'}"><b>${ok ? '✓ ' + esc(t('quiz.right')) : '✗ ' + esc(t('quiz.wrong', { a: q.opts[q.a] }))}</b></p><p>${esc(q.ex)}</p><p class="src">${esc(t('quiz.src.' + q.src, { time: D.fetched ? fmtDT(D.fetched, 'Asia/Tokyo') : '' }))}</p><button class="btn" id="qNext">${esc(t(i + 1 < Q.length ? 'quiz.next' : 'quiz.finish'))}</button>`;
      const nx = fb.querySelector('#qNext'); nx.onclick = () => { i++; step(); }; nx.focus();
    };
  };
  host.innerHTML = `<div class="quizStart"><p>${esc(t('quiz.lead'))}</p><button class="btn pri" id="qGo">${esc(t('quiz.start'))}</button></div>`;
  host.querySelector('#qGo').onclick = start;
}
