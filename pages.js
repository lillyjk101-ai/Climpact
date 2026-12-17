// Discover (calendar, stories, knowledge graph), My Impact, My Report and the footer.
// All text comes from the locale files; numbers, factors and URLs live here.
import { award } from './progress.js';
import { $, $$, esc, store, toast } from './util.js';
import { t, num, fmtDate, fmtDT, fmtDay, tzName, cityName, getLang, KANJI_LANGS } from './i18n.js';
import { fT, fW, fP, compass, tempV, tempU, windV, windU, precipV, precipU } from './units.js';
import { D, hourIdx } from './data.js';
import { reducedMotion } from './settings.js';
import { cond, nowRef } from './app.js';

// ---------------- Discover ----------------
const BANDS = [[[0, 2.6], [10.8, 12]], [[1.5, 4.3]], [[5, 6.7]], [[6.6, 8.6]], [[7, 9.5]], [[9.6, 11.6]]];
const BAND_COL = ['#86def2', '#f0a3b4', '#5fb8d6', '#e8774a', '#c24fb8', '#f2b463'];
const STORY_PHOTOS = ['story-tea', 'story-torii', 'story-food', 'story-city', 'story-fuji-night'];
const STORY_SRC = [
  [['JMA', 'https://www.data.jma.go.jp/sakura/data/index.html'], ['Urasenke', 'https://www.urasenke.or.jp/'], ['Ryōan-ji', 'http://www.ryoanji.jp/']],
  [['Japan Sumo Association', 'https://www.sumo.or.jp/En/'], ['Ikenobō', 'https://www.ikenobo.jp/english/'], ['Britannica', 'https://www.britannica.com/topic/samurai']],
  [['UNESCO 2013', 'https://ich.unesco.org/en/RL/washoku-traditional-dietary-cultures-of-the-japanese-notably-for-the-celebration-of-new-year-00869'], ['UNESCO 2024', 'https://ich.unesco.org/en/state/japan-JP?info=elements-on-the-lists']],
  [['JR Central', 'https://global.jr-central.co.jp/en/company/about_shinkansen/']],
  [['JMA', 'https://www.data.jma.go.jp/vois/data/tokyo/STOCK/kaisetsu/katsukazan_toha/katsukazan_toha.html'], ['UNESCO', 'https://whc.unesco.org/en/list/1418/'], ['MOE', 'https://www.env.go.jp/nature/onsen/']]
];
const GROUPS = { weather: '#86def2', climate: '#86f0bf', geography: '#b9c7a0', culture: '#f0a3b4', energy: '#f2d36b', transport: '#f2b463', choices: '#c9b6f0' };
const NODES = [['monsoon', 'weather'], ['snow', 'weather'], ['tsuyu', 'weather'], ['typhoon', 'weather'], ['heat', 'weather'], ['warming', 'climate'], ['sakura', 'climate'], ['mountains', 'geography'], ['volcano', 'geography'], ['coast', 'geography'], ['fuji', 'geography'], ['onsen', 'culture'], ['hanami', 'culture'], ['tea', 'culture'], ['food', 'culture'], ['rice', 'culture'], ['festivals', 'culture'], ['power', 'energy'], ['solar', 'energy'], ['shinkansen', 'transport'], ['flights', 'transport'], ['car', 'transport'], ['railchoice', 'choices'], ['aircon', 'choices'], ['plant', 'choices'], ['travel', 'choices']];
const LINKS = [['monsoon', 'snow'], ['snow', 'mountains'], ['snow', 'onsen'], ['snow', 'shinkansen'], ['snow', 'flights'], ['mountains', 'monsoon'], ['volcano', 'onsen'], ['volcano', 'fuji'], ['mountains', 'fuji'], ['tsuyu', 'rice'], ['tsuyu', 'tea'], ['typhoon', 'coast'], ['typhoon', 'flights'], ['typhoon', 'shinkansen'], ['typhoon', 'travel'], ['heat', 'power'], ['heat', 'aircon'], ['heat', 'festivals'], ['warming', 'sakura'], ['warming', 'heat'], ['warming', 'typhoon'], ['sakura', 'hanami'], ['hanami', 'travel'], ['rice', 'food'], ['rice', 'festivals'], ['food', 'plant'], ['tea', 'food'], ['power', 'solar'], ['power', 'aircon'], ['solar', 'warming'], ['shinkansen', 'railchoice'], ['flights', 'railchoice'], ['car', 'railchoice'], ['railchoice', 'warming'], ['plant', 'warming'], ['aircon', 'warming'], ['fuji', 'travel'], ['onsen', 'travel'], ['coast', 'food']];
let curMonth = null, sim = null;
const monthName = i => fmtDate(new Date(Date.UTC(2025, i, 15)), { month: 'long' }, 'UTC');
function setMonth(i) {
  curMonth = i; for (const b of $$('#months button')) b.setAttribute('aria-pressed', +b.dataset.m === i);
  for (const n of $$('.bandTrack .now')) n.style.left = `calc(${(i + .5) / 12 * 100}% - 1px)`;
  const mt = t('cal.mtxt'); $('#monthTxt').innerHTML = `<h3>${esc(monthName(i))}</h3><p style="max-width:70ch">${esc(Array.isArray(mt) ? mt[i] : '')}</p>`;
}
export function initDiscover(S, rerender) {
  const m0 = curMonth ?? (+fmtDate(nowRef(), { month: 'numeric' }, 'Asia/Tokyo') - 1);
  $('#months').innerHTML = [...Array(12).keys()].map(i => `<button type="button" aria-pressed="false" data-m="${i}">${esc(fmtDate(new Date(Date.UTC(2025, i, 15)), { month: 'short' }, 'UTC'))}</button>`).join('');
  const bl = t('cal.bands');
  $('#bands').innerHTML = `<div class="bandRow bandHead" aria-hidden="true"><span></span><div class="bandScale">${[...Array(12).keys()].map(i => `<i>${esc(fmtDate(new Date(Date.UTC(2025, i, 15)), { month: 'narrow' }, 'UTC'))}</i>`).join('')}</div></div>` + BANDS.map((rs, k) => `<div class="bandRow"><span><i class="bDot" style="background:${BAND_COL[k]}"></i>${esc(bl[k])}</span><div class="bandTrack" role="img" aria-label="${esc(bl[k] + ': ' + rs.map(([a, b]) => `${monthName(Math.floor(a))} – ${monthName(Math.min(11, Math.floor(b - .01)))}`).join(', '))}">${rs.map(([a, b]) => `<i style="left:${a / 12 * 100}%;width:${(b - a) / 12 * 100}%;--c:${BAND_COL[k]}"></i>`).join('')}<span class="now"></span></div></div>`).join('');
  $('#months').onclick = e => { const b = e.target.closest('button'); if (b) setMonth(+b.dataset.m); };
  setMonth(m0);
  const ST = t('disc.stories');
  if (Array.isArray(ST)) $('#stories').innerHTML = ST.map((s, k) => { const ph = STORY_PHOTOS[k], c = S.credits[ph];
    return `<article class="story"><figure class="art rev"><img src="assets/photos/${ph}.jpg" alt="${esc(t('photo.' + ph))}" loading="lazy" width="1280" height="853"><figcaption>${c ? `${esc(t('credit.photo'))}: <a href="${esc(c.page)}">${esc(c.artist)}</a>, <a href="${esc(c.licenseUrl || c.page)}">${esc(c.license)}</a>` : ''}</figcaption></figure>
     <div class="rev"><h2 class="storyT">${esc(s.t)}</h2>${s.p.map(x => `<p>${esc(x)}</p>`).join('')}<div class="facts">${s.f.map(([b, x]) => `<div class="fact"><b>${esc(b)}</b>${esc(x)}</div>`).join('')}</div>
     <div class="wxlink"><b>${esc(t('disc.wxLink'))}</b> ${esc(s.w)}</div><p class="src">${esc(t('common.sources'))}: ${STORY_SRC[k].map(([l, u]) => `<a href="${esc(u)}">${esc(l)}</a>`).join(' · ')}</p></div></article>`; }).join('');
  $('#mq2').innerHTML = (t('disc.marquee') + ' ✦ ').repeat(4);
  initGraph();
  for (const e of $$('#v-discover .rev')) e.classList.add('in');
}
function initGraph() {
  if (sim) sim.stop();
  const svg = d3.select('#graph'); svg.selectAll('*').remove(); const el = svg.node(); const W = el.clientWidth || 800, H = el.clientHeight || 560; svg.attr('viewBox', `0 0 ${W} ${H}`);
  const N = t('graph.nodes'), G = t('graph.groups');
  const nodes = NODES.map(([id, g]) => ({ id, g, l: N[id]?.[0] || id, d: N[id]?.[1] || '' })), byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const links = LINKS.map(([s, tg]) => ({ source: s, target: tg })), deg = {}; for (const [s, tg] of LINKS) { deg[s] = (deg[s] || 0) + 1; deg[tg] = (deg[tg] || 0) + 1; }
  sim = d3.forceSimulation(nodes).force('link', d3.forceLink(links).id(d => d.id).distance(88).strength(.5)).force('charge', d3.forceManyBody().strength(-340)).force('center', d3.forceCenter(W / 2, H / 2)).force('collide', d3.forceCollide(30)).force('x', d3.forceX(W / 2).strength(.05)).force('y', d3.forceY(H / 2).strength(.08));
  const gl = svg.append('g').selectAll('line').data(links).join('line').attr('class', 'gLink').attr('stroke', 'rgba(190,215,240,.25)').attr('stroke-width', 1.2);
  const gn = svg.append('g').selectAll('g').data(nodes).join('g').attr('class', 'gNode').attr('tabindex', 0).attr('role', 'button').attr('aria-label', d => `${d.l}, ${G[d.g] || d.g}`)
    .call(d3.drag().on('start', (e, d) => { if (!e.active) sim.alphaTarget(.2).restart(); d.fx = d.x; d.fy = d.y; }).on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; }).on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));
  gn.append('circle').attr('r', d => 6 + (deg[d.id] || 1) * 1.6).attr('fill', d => GROUPS[d.g]).attr('fill-opacity', .85).attr('stroke', '#070b12').attr('stroke-width', 2);
  gn.append('circle').attr('r', d => 12 + (deg[d.id] || 1) * 2.4).attr('fill', d => GROUPS[d.g]).attr('opacity', .12);
  gn.append('text').attr('x', d => 10 + (deg[d.id] || 1) * 1.6).attr('y', 4).text(d => d.l);
  const nb = id => new Set([id, ...links.filter(l => l.source.id === id || l.target.id === id).flatMap(l => [l.source.id, l.target.id])]);
  const hi = id => { const s = id ? nb(id) : null; gn.classed('dim', d => s && !s.has(d.id)); gl.classed('dim', l => s && !(l.source.id === id || l.target.id === id)); };
  const info = id => { const n = byId[id], ns = [...nb(id)].filter(x => x !== id).map(x => byId[x]);
    $('#gInfo').innerHTML = `<p class="lbl" style="color:${GROUPS[n.g]}">${esc(G[n.g] || n.g)}</p><h3>${esc(n.l)}</h3><p>${esc(n.d)}</p><p class="lbl">${esc(t('graph.connected'))}</p><div class="keyList">${ns.map(x => `<button class="btn" data-g="${x.id}">${esc(x.l)}</button>`).join('')}</div>` + (id === 'warming' ? `<p class="src"><a href="https://www.data.jma.go.jp/cpdinfo/temp/an_jpn.html">JMA</a></p>` : ''); };
  gn.on('mouseenter focus', (e, d) => hi(d.id)).on('mouseleave blur', () => hi(null)).on('click', (e, d) => info(d.id)).on('keydown', (e, d) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); info(d.id); } });
  $('#gInfo').onclick = e => { const b = e.target.closest('[data-g]'); if (b) { info(b.dataset.g); hi(b.dataset.g); } };
  $('#gList').innerHTML = Object.keys(GROUPS).map(g => `<span class="chip"><i class="dot" style="background:${GROUPS[g]}"></i>${esc(G[g] || g)}</span>`).join('') + nodes.map(n => `<button class="btn" data-g="${n.id}">${esc(n.l)}</button>`).join('');
  $('#gList').onclick = e => { const b = e.target.closest('[data-g]'); if (b) { info(b.dataset.g); hi(b.dataset.g); $('#gInfo').scrollIntoView({ block: 'nearest' }); } };
  $('#gInfo').innerHTML = `<p class="muted">${esc(t('graph.pick'))}</p>`;
  const tick = () => { for (const n of nodes) { n.x = Math.max(20, Math.min(W - 130, n.x)); n.y = Math.max(20, Math.min(H - 20, n.y)); } gl.attr('x1', d => d.source.x).attr('y1', d => d.source.y).attr('x2', d => d.target.x).attr('y2', d => d.target.y); gn.attr('transform', d => `translate(${d.x},${d.y})`); };
  if (reducedMotion()) { sim.stop(); for (let i = 0; i < 300; i++) sim.tick(); tick(); sim.on('tick', tick); } else sim.on('tick', tick);
}

// ---------------- Impact ----------------
// Factors: MLIT FY2024 (g CO2 per passenger-km), TEPCO FY2024 adjusted emission factor (kg/kWh),
// Poore & Nemecek 2018 via Our World in Data (kg CO2e per 100 g protein). All editable.
const F_DEF = { car: 125, air: 91, bus: 57, rail: 17, kwh: 0.421, beef: 49.89, poultry: 5.7, tofu: 1.98 };
const IMP = store.get('climora.impact', { f: { ...F_DEF }, a: { rail: { on: true, km: 120, from: 'car', n: 1 }, energy: { on: true, kwh: 1.5, n: 5 }, meal: { on: true, from: 'poultry', n: 3 }, bus: { on: false, km: 10, n: 4 } } });
IMP.f = { ...F_DEF, ...IMP.f };
const ACTS = [
  { k: 'rail', calc: a => a.km * a.n * (IMP.f[a.from] - IMP.f.rail) / 1000, ui: a => `${inp('km', a.km, 'imp.tripKm', 10)}<label>${esc(t('imp.instead'))}<select data-k="from"><option value="car"${a.from === 'car' ? ' selected' : ''}>${esc(t('imp.car'))}</option><option value="air"${a.from === 'air' ? ' selected' : ''}>${esc(t('imp.air'))}</option></select></label>${inp('n', a.n, 'imp.tripsWk', 1, 14)}`, eq: a => `${num(a.km)} km × ${num(a.n)} × (${num(IMP.f[a.from])} − ${num(IMP.f.rail)}) g/km` },
  { k: 'bus', calc: a => a.km * a.n * (IMP.f.car - IMP.f.bus) / 1000, ui: a => `${inp('km', a.km, 'imp.tripKm', 1)}${inp('n', a.n, 'imp.tripsWk', 1, 20)}`, eq: a => `${num(a.km)} km × ${num(a.n)} × (${num(IMP.f.car)} − ${num(IMP.f.bus)}) g/km` },
  { k: 'energy', calc: a => a.kwh * a.n * IMP.f.kwh, ui: a => `${inp('kwh', a.kwh, 'imp.kwhDay', .1)}${inp('n', a.n, 'imp.daysWk', 1, 7)}`, eq: a => `${num(a.kwh, 1)} kWh × ${num(a.n)} × ${num(IMP.f.kwh, 3)} kg/kWh` },
  { k: 'meal', calc: a => a.n * .25 * (IMP.f[a.from] - IMP.f.tofu), ui: a => `<label>${esc(t('imp.instead'))}<select data-k="from"><option value="poultry"${a.from === 'poultry' ? ' selected' : ''}>${esc(t('imp.poultry'))}</option><option value="beef"${a.from === 'beef' ? ' selected' : ''}>${esc(t('imp.beef'))}</option></select></label>${inp('n', a.n, 'imp.mealsWk', 1, 21)}`, eq: a => `${num(a.n)} × 0.25 × (${num(IMP.f[a.from], 2)} − ${num(IMP.f.tofu, 2)}) kg CO₂e` }];
const inp = (k, v, lbl, step, max) => `<label>${esc(t(lbl))}<input type="number" inputmode="decimal" min="0"${max ? ` max="${max}"` : ''} step="${step}" value="${v}" data-k="${k}"></label>`;
let impWired = false; export const impState = { total: 0, rows: [] };
export function initImpact() {
  const A = t('imp.acts');
  $('#acts').innerHTML = `<h3>${esc(t('imp.actsTitle'))}</h3>` + ACTS.map(X => { const a = IMP.a[X.k];
    return `<div class="act" data-a="${X.k}"><input type="checkbox" id="c-${X.k}" ${a.on ? 'checked' : ''} aria-describedby="d-${X.k}"><div><label for="c-${X.k}"><b>${esc(A[X.k]?.[0] || X.k)}</b></label><p class="small muted" id="d-${X.k}">${esc(A[X.k]?.[1] || '')}</p><div class="row lbl">${X.ui(a)}</div><p class="tiny">≈ <b class="aur" id="v-${X.k}"></b> ${esc(t('imp.kg'))} · <span id="e-${X.k}"></span></p></div></div>`; }).join('') +
    `<details><summary>${esc(t('imp.editF'))}</summary><div class="row lbl">${[['car', 'g/pkm'], ['air', 'g/pkm'], ['bus', 'g/pkm'], ['rail', 'g/pkm'], ['kwh', 'kg/kWh'], ['poultry', 'kg/100 g'], ['beef', 'kg/100 g'], ['tofu', 'kg/100 g']].map(([k, u]) => `<label>${esc(t('imp.f.' + k))} (${u})<input type="number" step="any" min="0" data-f="${k}" value="${IMP.f[k]}"></label>`).join('')}<button type="button" class="btn" id="fReset">${esc(t('imp.fReset'))}</button></div></details>`;
  $('#impSources').innerHTML = `<h3 class="h6">${esc(t('imp.srcTitle'))}</h3><ul class="small">${[['imp.srcMlit', 'https://www.mlit.go.jp/sogoseisaku/environment/sosei_environment_tk_000007.html'], ['imp.srcTepco', 'https://www.tepco.co.jp/en/corpinfo/illustrated/environment/emissions-co2-e.html'], ['imp.srcFood', 'https://ourworldindata.org/grapher/ghg-per-protein-poore']].map(([k, u]) => `<li><a href="${u}">${esc(t(k))}</a></li>`).join('')}</ul><p class="tiny">${esc(t('imp.caveat'))}</p>`;
  calcImp(); renderHistory();
  if (impWired) return; impWired = true;
  $('#acts').addEventListener('input', e => { const x = e.target; if (x.dataset.f) { const v = parseFloat(x.value); if (Number.isFinite(v) && v >= 0) IMP.f[x.dataset.f] = v; calcImp(); return; }
    const box = x.closest('[data-a]'); if (!box) return; const a = IMP.a[box.dataset.a];
    if (x.type === 'checkbox') a.on = x.checked; else if (x.dataset.k) a[x.dataset.k] = x.tagName === 'SELECT' ? x.value : Math.max(0, parseFloat(x.value) || 0); calcImp(); });
  $('#acts').addEventListener('change', e => { if (e.target.tagName === 'SELECT') initImpact(); });
  $('#acts').addEventListener('click', e => { if (e.target.id === 'fReset') { IMP.f = { ...F_DEF }; initImpact(); } });
  $('#saveWeek').onclick = () => { const H = store.get('climora.weeks', {}); H[weekKey()] = { total: impState.total, acts: impState.rows.map(([k, v]) => ({ k, v: +v.toFixed(2) })), saved: new Date().toISOString() };
    if (store.set('climora.weeks', H)) { toast(t('imp.saved', { w: weekKey() })); renderHistory(); award(25, 'week', 'week:' + weekKey()); } else toast(t('imp.storeBlocked')); };
  $('#clearWeek').onclick = () => { store.set('climora.weeks', {}); renderHistory(); toast(t('imp.cleared')); };
}
function calcImp() {
  const A = t('imp.acts'); let tot = 0; const rows = [];
  for (const X of ACTS) { const a = IMP.a[X.k], v = Math.max(0, X.calc(a)); const ve = $('#v-' + X.k); if (!ve) continue; ve.textContent = num(v, 2); $('#e-' + X.k).textContent = X.eq(a); if (a.on) { tot += v; rows.push([X.k, v]); } }
  $('#impTotal').textContent = num(tot, 1); const mx = Math.max(1, ...rows.map(r => r[1]));
  $('#impBars').innerHTML = rows.map(([k, v]) => `<div><div class="small spread"><span>${esc(A[k]?.[0] || k)}</span><b>${num(v, 1)}</b></div><div class="bar"><i style="width:${v / mx * 100}%"></i></div></div>`).join('') || `<p class="muted small">${esc(t('imp.tick'))}</p>`;
  store.set('climora.impact', IMP); impState.total = tot; impState.rows = rows;
}
export function weekKey() { const d0 = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date()); const [y, m, d] = d0.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d)); const day = (dt.getUTCDay() + 6) % 7; dt.setUTCDate(dt.getUTCDate() - day + 3); const fy = dt.getUTCFullYear(); const w1 = new Date(Date.UTC(fy, 0, 4)); return `${fy}-W${String(1 + Math.round(((dt - w1) / 864e5 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7)).padStart(2, '0')}`; }
function renderHistory() {
  const H = store.get('climora.weeks', {}), ks = Object.keys(H).sort().slice(-8), mx = Math.max(1, ...ks.map(k => H[k].total));
  $('#history').innerHTML = ks.length ? `<p class="lbl">${esc(t('imp.savedWeeks'))}</p>` + ks.map(k => `<div class="bandRow"><span>${k}</span><div class="bar"><i style="width:${H[k].total / mx * 100}%"></i></div><span class="tiny">${num(H[k].total, 1)} kg</span></div>`).join('') : '';
  // streak = consecutive ISO weeks up to this one with a saved entry
  let streak = 0; const [y, w] = weekKey().split('-W').map(Number);
  for (let i = 0; i < 60; i++) { let yy = y, ww = w - i; while (ww < 1) { yy--; ww += 52; } if (H[`${yy}-W${String(ww).padStart(2, '0')}`]) streak++; else break; }
  $('#streak').innerHTML = streak ? `<p class="chip">🔥 ${esc(t('imp.streak', { n: streak }))}</p>` : `<p class="tiny">${esc(t('imp.noStreak'))}</p>`;
}

// ---------------- Report ----------------
let S0 = null, DL = null;
export function initReport(S) {
  S0 = S;
  if (window.claude?.use) { try { Promise.resolve(window.claude.use('downloads')).then(d => { DL = d; }).catch(() => {}); } catch { } }
  $('#repCity').onchange = renderReport; $('#repHrs').onchange = renderReport;
  const fn = ext => `climact-${repPlace().en.toLowerCase().replace(/\W+/g, '-')}-${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date())}.${ext}`;
  $('#dlHtml').onclick = () => save(fn('html'), repHtml(), 'text/html');
  $('#dlCsv').onclick = () => save(fn('csv'), repCsv(), 'text/csv');
  $('#cpTxt').onclick = async () => { try { await navigator.clipboard.writeText($('#rep').innerText); toast(t('rep.copied')); } catch { toast(t('rep.copyBlocked')); } };
}
const repPlace = () => D.places.find(p => p.id === $('#repCity').value) || S0.place;
export function renderReport() {
  if (!S0 || !D.places.length) return;
  const p = repPlace(), i0 = Math.max(0, hourIdx(p, nowRef())), n = Math.min(+$('#repHrs').value, p.times.length - i0), tz = p.tz, idx = d3.range(i0, i0 + n, 3);
  const T = p.t.slice(i0, i0 + n), PR = p.p.slice(i0, i0 + n), wk = store.get('climora.weeks', {})[weekKey()], A = t('imp.acts');
  $('#rep').innerHTML = `<p class="repMeta">Climact: Japan · ${esc(t('rep.created', { time: fmtDT(new Date(), tz) + ' ' + tzName(tz) }))}</p>
  <h3>${esc(cityName(p))}${p.ja && !KANJI_LANGS.includes(getLang()) ? ' · ' + esc(p.ja) : ''}</h3>
  <p>${esc(t('rep.summary', { n, from: fmtDT(p.times[i0], tz), lo: fT(d3.min(T), 1), hi: fT(d3.max(T), 1), rain: fP(d3.sum(PR)), wind: fW(d3.max(p.ws.slice(i0, i0 + n))) }))}</p>
  <div class="scroll"><table class="stack"><thead><tr><th>${esc(t('chart.time'))} (${esc(tzName(tz))})</th><th class="num">${esc(tempU())}</th><th class="num">${esc(precipU())}</th><th class="num">${esc(t('var.wind'))} ${esc(windU())}</th><th>${esc(t('var.cond'))}</th></tr></thead><tbody>${idx.map(h => `<tr><td>${esc(fmtDT(p.times[h], tz))}</td><td class="num">${num(tempV(p.t[h]), 1)}</td><td class="num">${num(precipV(p.p[h]), precipU() === 'in' ? 2 : 1)}</td><td class="num">${num(windV(p.ws[h]))} ${esc(compass(p.wd[h]))}</td><td>${esc(cond(p.code[h]))}</td></tr>`).join('')}</tbody></table></div>
  <h4>${esc(t('rep.actions', { w: weekKey() }))}</h4>
  ${wk ? `<p>${esc(t('rep.avoided', { v: num(wk.total, 1) }))}</p><ul>${wk.acts.map(a => `<li>${esc(A[a.k]?.[0] || a.k)}: ${num(a.v, 2)} kg</li>`).join('')}</ul>` : `<p>${esc(t('rep.noActions'))}</p>`}
  <p class="note">${esc(t('rep.note'))}</p>
  <p class="repMeta">${esc(t('rep.src', { when: D.live ? t('rep.live') : t('rep.snap', { time: fmtDT(D.fetched, 'Asia/Tokyo') }) }))}</p>`;
}
function repCsv() { const p = repPlace(), i0 = Math.max(0, hourIdx(p, nowRef())), n = Math.min(+$('#repHrs').value, p.times.length - i0);
  return `time_local_${p.tz.replace('/', '_')},utc_offset_s,temperature_c,apparent_c,precip_mm,precip_prob_pct,wind_kmh,wind_dir_deg,gust_kmh,cloud_pct,pressure_hpa,weather_code\n` + d3.range(i0, i0 + n).map(h => [p.raw[h], p.off, p.t[h], p.at[h], p.p[h], p.pp[h], p.ws[h], p.wd[h], p.wg[h], p.c[h], p.msl[h], p.code[h]].join(',')).join('\n'); }
function repHtml() { return `<!DOCTYPE html><html lang="${getLang()}"><head><meta charset="utf-8"><title>Climact Japan report</title><style>body{font:15px/1.55 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;color:#17130e}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left}.num{text-align:right}.note{border-left:3px solid #c98a3a;padding-left:10px}.repMeta{color:#6b6257;font-size:13px}</style></head><body>${$('#rep').innerHTML}</body></html>`; }
async function save(filename, data, mime) {
  const note = $('#dlNote');
  if (DL) { try { await DL.save({ filename, data }); note.textContent = t('rep.savedAs', { f: filename }); return; } catch { note.textContent = t('rep.declined'); return; } }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); note.textContent = t('rep.started', { f: filename }); } catch { note.textContent = t('rep.blocked'); }
}

// ---------------- Footer: sources and credits ----------------
export function renderFooter(S) {
  const cr = Object.entries(S.credits || {});
  $('#footCols').innerHTML = `<div><p class="brandF"><span class="wm">Clim<em>act</em></span> <small>${esc(t('brand.sub'))}</small></p><p class="small muted">${esc(t('foot.about'))}</p><p class="tiny">${esc(t('foot.noKey'))}</p></div>
  <div><h2 class="h6">${esc(t('foot.data'))}</h2><ul class="small">
   <li><a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0): ${esc(t('foot.om'))} <a href="https://open-meteo.com/en/docs/jma-api">JMA</a>, <a href="https://open-meteo.com/en/docs/historical-weather-api">ERA5</a></li>
   <li><a href="https://www.data.jma.go.jp/cpdinfo/temp/an_jpn.html">${esc(t('foot.jmaAnom'))}</a></li>
   <li><a href="https://open-meteo.com/en/docs/elevation-api">Copernicus DEM GLO-90</a> · <a href="https://www.naturalearthdata.com/">Natural Earth</a></li>
   <li><a href="https://visibleearth.nasa.gov/collection/1484/blue-marble">NASA Blue Marble (BMNG)</a> · <a href="https://earthobservatory.nasa.gov/features/NightLights">NASA Black Marble</a> · <a href="https://www.solarsystemscope.com/textures/">${esc(t('foot.clouds'))}</a> (CC BY 4.0)</li></ul>
   <p class="tiny">${esc(t('foot.texNote'))}</p></div>
  <div><h2 class="h6">${esc(t('foot.photos'))}</h2><ul class="tiny credits">${cr.map(([id, c]) => `<li>${esc(t('photo.' + id))}: <a href="${esc(c.page)}">${esc(c.artist || c.title)}</a>, <a href="${esc(c.licenseUrl || c.page)}">${esc(c.license)}</a></li>`).join('')}</ul></div>`;
}

// Used by weather nudges on the home page: the same editable, sourced factors as My Impact.
export const impFactors = () => IMP.f;
export const impAction = k => IMP.a[k];
export function addAction(k) { const a = IMP.a[k]; if (!a) return false; const was = a.on; a.on = true; store.set('climora.impact', IMP); if ($('#acts')?.innerHTML) initImpact(); return !was; }
