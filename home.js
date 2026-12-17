// Home page in a streaming-app layout: Stories bubbles, rows of cards (weather nudges, episodes,
// top 10 warmest years, challenges, progress), an episode player and a Stories viewer.
import { $, $$, esc, announce } from './util.js';
import { t, num, cityName, fmtDT } from './i18n.js';
import { fT, fP, fW } from './units.js';
import { D, loadLazy } from './data.js';
import { wxIcon } from './scales.js';
import { award, renderPanel, renderChip, onProgress, progress } from './progress.js';
import { addAction, impFactors, impAction } from './pages.js';
import { jmaFacts } from './insights.js';

let C = null; // context from app.js
export function initHome(ctx) {
  C = ctx;
  onProgress(() => { renderChip(); const pp = $('#rowProgress'); if (pp) renderPanel(pp); markEpisodes(); });
  renderChip();
  wire();
}

// ---------------- weather-triggered nudges ----------------
// Rules read the next 24 hours of the forecast for the selected place. Savings use the same
// sourced, editable factors as My Impact (MLIT FY2024, TEPCO FY2024, Poore & Nemecek 2018).
export function nudgesFor(p) {
  const i = C.placeNowIdx(p), sl = a => a.slice(i, i + 24).filter(Number.isFinite);
  const hi = Math.max(...sl(p.t)), lo = Math.min(...sl(p.t)), rain = sl(p.p).reduce((a, b) => a + b, 0), gust = Math.max(0, ...sl(p.wg)), codes = sl(p.code);
  const F = impFactors(), car = F.car, out = [], place = cityName(p), en = impAction('energy');
  const kgTrip = (km, from, to) => km * (F[from] - F[to]) / 1000;
  if (gust >= 50 || codes.some(c => c >= 95)) out.push({ id: 'safety', code: 95, kind: 'safe', why: t('nudge.safety.why', { place, g: fW(gust) }) });
  if (rain >= 3) out.push({ id: 'rail', code: 63, why: t('nudge.rail.why', { place, v: fP(rain) }), kg: kgTrip(10, 'car', 'rail'), eq: `10 km × (${num(car)} − ${num(F.rail)}) g/km`, act: 'rail' });
  if (hi >= 28) out.push({ id: 'cool', code: 0, why: t('nudge.cool.why', { place, v: fT(hi) }), kg: en.kwh * F.kwh, eq: `${num(en.kwh, 1)} kWh × ${num(F.kwh, 3)} kg/kWh`, act: 'energy' });
  if (lo <= 5) out.push({ id: 'warm', code: 73, why: t('nudge.warm.why', { place, v: fT(lo) }), kg: en.kwh * F.kwh, eq: `${num(en.kwh, 1)} kWh × ${num(F.kwh, 3)} kg/kWh`, act: 'energy' });
  if (rain < .5 && hi >= 8 && hi <= 27 && gust < 40) out.push({ id: 'walk', code: 1, why: t('nudge.walk.why', { place, v: fT(hi) }), kg: kgTrip(5, 'car', 'bus'), eq: `5 km × (${num(car)} − ${num(F.bus)}) g/km`, act: 'bus' });
  if (rain < .5 && codes.some(c => c <= 2)) out.push({ id: 'dry', code: 2, why: t('nudge.dry.why', { place }) });
  out.push({ id: 'meal', code: 3, why: t('nudge.meal.why'), kg: .25 * (F.poultry - F.tofu), eq: `0.25 × (${num(F.poultry)} − ${num(F.tofu)}) kg`, act: 'meal' });
  return out;
}
function nudgeCard(n, big) {
  return `<article class="tile nudge${n.kind === 'safe' ? ' safe' : ''}${big ? ' big' : ''}" data-n="${n.id}">
   <div class="nTop"><span class="wxIcon" aria-hidden="true">${wxIcon(n.code, false)}</span><span class="lbl">${esc(t(n.kind === 'safe' ? 'nudge.safeLbl' : 'nudge.lbl'))}</span></div>
   <h3>${esc(t('nudge.' + n.id + '.t'))}</h3><p class="small">${esc(n.why)}</p>
   ${n.kg != null ? `<p class="saving"><b>≈ ${num(n.kg, 2)} kg CO₂</b> ${esc(t('nudge.' + n.id + '.per'))}</p><details><summary>${esc(t('nudge.how'))}</summary><p class="tiny">${esc(n.eq)}. ${esc(t('nudge.src'))}</p></details>` : n.kind === 'safe' ? `<p class="tiny"><a href="https://www.jma.go.jp/bosai/warning/">${esc(t('nudge.jma'))}</a></p>` : `<p class="tiny">${esc(t('nudge.noEst'))}</p>`}
   ${n.kind === 'safe' ? '' : `<button class="btn ${n.act ? 'pri' : ''}" data-take="${n.id}" ${n.act ? `data-act="${n.act}"` : ''}>${esc(t(n.act ? 'nudge.add' : 'nudge.do'))} <span class="xpTag">+15 XP</span></button>`}
  </article>`;
}

// ---------------- episodes (bite-size lessons) ----------------
const EP_PH = ['garden', 'hirosaki', 'bamboo', 'coast', 'snowcountry', 'okinawa', 'story-city', 'cedar', 'story-tea', 'city-matsumoto', 'story-food', 'story-city', 'volcano'];
function episodes() {
  const a = (t('ins.cards') || []).map((c, i) => ({ id: 'ins' + i, tag: c.tag, title: c.title, body: [c.simple, c.detail], src: c.src || [], ph: EP_PH[i] }));
  const b = (t('disc.stories') || []).map((s, i) => ({ id: 'disc' + i, tag: t('nav.discover'), title: s.t, body: [...s.p, ...s.f.map(f => f[0] + ': ' + f[1]), t('disc.wxLink') + ' ' + s.w], src: [], ph: EP_PH[8 + i] }));
  return [...a, ...b];
}
function markEpisodes() { const seen = progress().seen; for (const el of $$('[data-ep]')) el.classList.toggle('watched', !!seen['ep:' + el.dataset.ep]); }
function openEpisode(id) {
  const E = episodes(), k = E.findIndex(e => e.id === id), e = E[k]; if (!e) return;
  const dlg = $('#epDlg');
  dlg.innerHTML = `<div class="epHero" style="--img:url('${C.photoUrl(e.ph)}')"><button class="btn icon epX" data-close aria-label="${esc(t('settings.close'))}">✕</button><p class="lbl">${esc(t('ep.n', { n: k + 1, m: E.length }))} · ${esc(e.tag)}</p><h2 id="epT">${esc(e.title)}</h2></div>
   <div class="epBody">${e.body.map(p => `<p>${esc(p)}</p>`).join('')}${e.src.length ? `<p class="src">${e.src.map(([l, u]) => `<a href="${esc(u)}">${esc(l)}</a>`).join(' · ')}</p>` : ''}
   <div class="row"><button class="btn pri" data-done="${e.id}">${esc(t('ep.done'))} <span class="xpTag">+10 XP</span></button>${E[k + 1] ? `<button class="btn" data-next="${E[k + 1].id}">${esc(t('ep.next'))}: ${esc(E[k + 1].title)}</button>` : ''}</div></div>`;
  dlg.setAttribute('aria-labelledby', 'epT');
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('[data-done]').focus();
}

// ---------------- top 10 warmest years ----------------
async function renderTop10() {
  const host = $('#rowTop10'); if (!host) return;
  try {
    const jma = await loadLazy('jma'), top = jma.slice().sort((a, b) => b.a - a.a).slice(0, 10);
    host.innerHTML = top.map((d, i) => `<a class="tile top10" href="#insights" aria-label="${esc(t('top.aria', { n: i + 1, y: d.y, v: (d.a > 0 ? '+' : '') + num(d.a, 2) }))}"><span class="rank" aria-hidden="true">${i + 1}</span><span class="tCard" style="--c:${d3.interpolateRgb('#e8a33a', '#c2301f')(Math.min(1, d.a / 1.6))}"><b>${d.y}</b><span>${(d.a > 0 ? '+' : '') + num(d.a, 2)} °C</span></span></a>`).join('');
    const f = jmaFacts(jma); $('#top10Note').textContent = t('top.note', { n: f.recentTop });
  } catch { host.innerHTML = `<p class="muted">${esc(t('ex.histFail'))}</p>`; }
}

// ---------------- rows ----------------
export function renderHome() {
  if (!C || !$('#rows')) return;
  const p = C.S.place;
  $('#rowNudgeT').textContent = t('row.nudges', { place: cityName(p) });
  $('#rowNudges').innerHTML = nudgesFor(p).map(n => nudgeCard(n)).join('');
  $('#rowEpisodes').innerHTML = episodes().map((e, i) => `<button class="tile ep" data-ep="${e.id}" style="--img:url('${C.photoUrl(e.ph)}')"><span class="epNum">${esc(t('ep.short', { n: i + 1 }))}</span><span class="epTitle">${esc(e.title)}</span><span class="epTag">${esc(e.tag)}</span><span class="epBar" aria-hidden="true"><i></i></span></button>`).join('');
  markEpisodes();
  const CH = [['quiz', '#insights', 'miyajima'], ['week', '#impact', 'okinawa'], ['globe', '#weather', 'story-fuji-night'], ['report', '#report', 'tokyotower'], ['discover', '#discover', 'story-torii']];
  $('#rowChallenges').innerHTML = CH.map(([k, h, ph]) => `<a class="tile chal" href="${h}" style="--img:url('${C.photoUrl(ph)}')"><span class="lbl">${esc(t('chal.' + k + '.k'))}</span><h3>${esc(t('chal.' + k + '.t'))}</h3><p class="small">${esc(t('chal.' + k + '.d'))}</p></a>`).join('');
  renderPanel($('#rowProgress'));
  renderTop10();
  renderStoryBar();
}

// ---------------- stories ----------------
function storyList() { return [{ id: 'today' }, ...D.places.filter(p => p.preset).map(p => ({ id: p.id, p }))]; }
function renderStoryBar() {
  const seen = progress().seen;
  $('#storyBar').innerHTML = storyList().map(s => { const ph = s.p ? (C.CITY_PHOTOS[s.p.id] || ['fuji'])[0] : 'fuji';
    return `<button class="stBubble${seen['story:' + s.id] ? ' seen' : ''}" data-story="${s.id}"><span class="sRing"><span class="sImg" style="background-image:url('${C.photoUrl(ph)}')"></span></span><span class="sName">${esc(s.p ? cityName(s.p) : t('story.today'))}</span></button>`; }).join('');
}
async function slidesFor(id) {
  if (id === 'today') {
    const P = D.places.filter(p => p.preset), I = P.map(C.placeNowIdx), now = P.map((p, k) => [p, p.t[I[k]]]);
    const hot = now.reduce((a, b) => b[1] > a[1] ? b : a), cold = now.reduce((a, b) => b[1] < a[1] ? b : a);
    const wet = P.map((p, k) => [p, p.p.slice(I[k], I[k] + 24).reduce((a, b) => a + (b || 0), 0)]).reduce((a, b) => b[1] > a[1] ? b : a);
    let f = null; try { f = jmaFacts(await loadLazy('jma')); } catch { }
    const n = nudgesFor(C.S.place).find(x => x.kind !== 'safe');
    return [
      { ph: (C.CITY_PHOTOS[hot[0].id] || ['okinawa'])[0], k: t('story.today'), h: t('story.spread', { v: num(Math.round(hot[1] - cold[1])) }), b: t('ov.spreadTxt', { hot: cityName(hot[0]), hv: fT(hot[1]), cold: cityName(cold[0]), cv: fT(cold[1]) }), src: t('quiz.src.fc', { time: fmtDT(D.fetched, 'Asia/Tokyo') }) },
      { ph: (C.CITY_PHOTOS[wet[0].id] || ['tokyo-rain'])[0], k: t('story.today'), h: t('story.wet', { place: cityName(wet[0]) }), b: t('story.wetB', { v: fP(wet[1]) }), src: t('quiz.src.fc', { time: fmtDT(D.fetched, 'Asia/Tokyo') }) },
      f && { ph: 'hirosaki', k: t('nav.insights'), h: `+${num(f.perCentury, 2)} °C`, b: t('insx.s1', { y0: f.first, y1: f.last.y }) + '. ' + t('top.note', { n: f.recentTop }), src: t('quiz.src.jma') },
      n && { ph: (C.CITY_PHOTOS[C.S.place.id] || ['fuji'])[0], k: t('nudge.lbl'), h: t('nudge.' + n.id + '.t'), b: n.why, nudge: n },
      { ph: 'miyajima', k: t('quiz.kicker'), h: t('quiz.title'), b: t('quiz.lead'), cta: ['#insights', t('quiz.start')] }
    ].filter(Boolean);
  }
  const p = D.places.find(q => q.id === id), i = C.placeNowIdx(p), ph = C.CITY_PHOTOS[p.id] || ['fuji'];
  const sl = a => a.slice(i, i + 24).filter(Number.isFinite), n = nudgesFor(p).find(x => x.kind !== 'safe');
  return [
    { ph: ph[0], k: cityName(p), h: fT(p.t[i]), b: `${C.cond(p.code[i])} · ${t('var.feels')} ${fT(p.at[i])}`, icon: wxIcon(p.code[i], C.isNight(p, i)), src: t('quiz.src.fc', { time: fmtDT(D.fetched, 'Asia/Tokyo') }) },
    { ph: ph[1] || ph[0], k: t('story.next24'), h: `${fT(Math.max(...sl(p.t)))} / ${fT(Math.min(...sl(p.t)))}`, b: t('story.next24B', { r: fP(sl(p.p).reduce((a, b) => a + b, 0)), w: fW(Math.max(0, ...sl(p.wg))) }), src: t('quiz.src.fc', { time: fmtDT(D.fetched, 'Asia/Tokyo') }) },
    n && { ph: ph[0], k: t('nudge.lbl'), h: t('nudge.' + n.id + '.t'), b: n.why, nudge: n }
  ].filter(Boolean);
}
let SV = { list: [], si: 0, sl: [], k: 0, timer: 0, paused: false, start: 0 };
async function openStory(id) {
  SV.list = storyList(); SV.si = SV.list.findIndex(s => s.id === id); await loadStory();
  const dlg = $('#storyDlg'); if (!dlg.open) dlg.showModal();
}
async function loadStory() {
  const s = SV.list[SV.si]; if (!s) return closeStory();
  SV.sl = await slidesFor(s.id); SV.k = 0; award(5, 'story', 'story:' + s.id); showSlide();
}
function showSlide() {
  const dlg = $('#storyDlg'), s = SV.sl[SV.k]; clearTimeout(SV.timer);
  const credit = C.S.credits?.[s.ph];
  dlg.innerHTML = `<div class="sv" style="--img:url('${C.photoUrl(s.ph)}')">
   <div class="svBars" aria-hidden="true">${SV.sl.map((_, j) => `<i class="${j < SV.k ? 'done' : j === SV.k ? 'cur' : ''}"><b></b></i>`).join('')}</div>
   <div class="svTop"><span class="svK">${esc(s.k)}</span><span class="svBtns"><button class="btn icon" data-pause aria-label="${esc(t(SV.paused || C.reduced() ? 'story.play' : 'story.pause'))}">${SV.paused || C.reduced() ? '▶' : '❚❚'}</button><button class="btn icon" data-close aria-label="${esc(t('settings.close'))}">✕</button></span></div>
   <div class="svBody" aria-live="polite">${s.icon ? `<span class="wxIcon svIcon" aria-hidden="true">${s.icon}</span>` : ''}<h2 id="svH">${esc(s.h)}</h2><p>${esc(s.b)}</p>
    ${s.nudge ? `<p class="saving">${s.nudge.kg != null ? `≈ ${num(s.nudge.kg, 2)} kg CO₂ ${esc(t('nudge.' + s.nudge.id + '.per'))}` : ''}</p>${s.nudge.act ? `<button class="btn pri" data-take="${s.nudge.id}" data-act="${s.nudge.act}">${esc(t('nudge.add'))} <span class="xpTag">+15 XP</span></button>` : ''}` : ''}
    ${s.cta ? `<a class="btn pri" href="${s.cta[0]}" data-close>${esc(s.cta[1])}</a>` : ''}
    ${s.src ? `<p class="tiny">${esc(s.src)}</p>` : ''}</div>
   <button class="svNav prev" data-prev aria-label="${esc(t('story.prev'))}"></button><button class="svNav next" data-next aria-label="${esc(t('story.next'))}"></button>
   ${credit ? `<p class="svCredit">${esc(t('photo.' + s.ph))} · ${esc(credit.artist)}, ${esc(credit.license)}</p>` : ''}</div>`;
  dlg.setAttribute('aria-labelledby', 'svH');
  if (!SV.paused && !C.reduced()) { const bar = dlg.querySelector('.svBars .cur b'); if (bar) { bar.style.animationDuration = '6.5s'; } SV.timer = setTimeout(nextSlide, 6500); }
  else dlg.querySelector('.svBars .cur')?.classList.add('still');
}
function nextSlide() { if (SV.k < SV.sl.length - 1) { SV.k++; showSlide(); } else { SV.si++; if (SV.si < SV.list.length) loadStory(); else closeStory(); } }
function prevSlide() { if (SV.k > 0) { SV.k--; showSlide(); } else if (SV.si > 0) { SV.si--; loadStory(); } }
function closeStory() { clearTimeout(SV.timer); const d = $('#storyDlg'); if (d.open) d.close(); renderStoryBar(); }

// ---------------- events ----------------
function take(btn) {
  const id = btn.dataset.take, act = btn.dataset.act;
  if (act) addAction(act);
  const ok = award(15, 'nudge:' + (act || id), 'nudge:' + id + ':' + new Date().toISOString().slice(0, 10));
  btn.disabled = true; btn.innerHTML = `✓ ${esc(t(act ? 'nudge.added' : 'nudge.done'))}`;
  if (!ok) announce(t('nudge.already'));
}
function wire() {
  $('#rows').addEventListener('click', e => {
    const ep = e.target.closest('[data-ep]'); if (ep) return openEpisode(ep.dataset.ep);
    const tk = e.target.closest('[data-take]'); if (tk) return take(tk);
    const ar = e.target.closest('[data-scroll]'); if (ar) { const r = $('#' + ar.dataset.scroll); r.scrollBy({ left: (ar.dataset.dir === 'l' ? -1 : 1) * r.clientWidth * .85, behavior: C.reduced() ? 'auto' : 'smooth' }); }
  });
  $('#storyBar').addEventListener('click', e => { const b = e.target.closest('[data-story]'); if (b) openStory(b.dataset.story); });
  $('#storyBtn')?.addEventListener('click', () => openStory('today'));
  const ed = $('#epDlg');
  ed.addEventListener('click', e => {
    if (e.target === ed || e.target.closest('[data-close]')) return ed.close();
    const d = e.target.closest('[data-done]'); if (d) { award(10, 'ep', 'ep:' + d.dataset.done); d.disabled = true; d.textContent = '✓ ' + t('ep.watched'); markEpisodes(); }
    const n = e.target.closest('[data-next]'); if (n) openEpisode(n.dataset.next);
  });
  const sd = $('#storyDlg');
  sd.addEventListener('click', e => {
    if (e.target === sd || e.target.closest('[data-close]')) return closeStory();
    if (e.target.closest('[data-next]')) return nextSlide();
    if (e.target.closest('[data-prev]')) return prevSlide();
    if (e.target.closest('[data-pause]')) { SV.paused = !SV.paused; return showSlide(); }
    const tk = e.target.closest('[data-take]'); if (tk) { SV.paused = true; clearTimeout(SV.timer); take(tk); }
  });
  sd.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); nextSlide(); } if (e.key === 'ArrowLeft') { e.preventDefault(); prevSlide(); } if (e.key === ' ' && e.target === sd) { e.preventDefault(); SV.paused = !SV.paused; showSlide(); } });
  sd.addEventListener('close', () => { clearTimeout(SV.timer); renderStoryBar(); });
  // pause while the pointer is held down, like a phone story
  sd.addEventListener('pointerdown', e => { if (e.target.closest('button,a')) return; SV.hold = true; clearTimeout(SV.timer); });
  sd.addEventListener('pointerup', () => { if (SV.hold) { SV.hold = false; if (!SV.paused && !C.reduced()) SV.timer = setTimeout(nextSlide, 2500); } });
}

