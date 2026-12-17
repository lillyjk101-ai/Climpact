// Climact: Japan — app shell: routing, boot states, weather stage, overview, explorer and insights.
import { $, $$, esc, store, toast, announce, debounce, clamp } from './util.js';
import { initBg, setBg } from './bgfx.js';
import * as INS from './insights.js';
import { initHome, renderHome } from './home.js';
import { t, onLang, getLang, num, fmtDT, fmtDay, fmtTime, fmtDate, tzName, cityName, applyDom, KANJI_LANGS } from './i18n.js';
import { fT, fW, fP, fPct, fHpa, compass, tempV, tempU } from './units.js';
import { D, loadSnapshot, tryLive, loadLazy, geocode, loadPlace, loadHistoryDay, gridFrame, gridVal, hourIdx } from './data.js';
import { SET, initSettings, onSettings, reducedMotion } from './settings.js';
import { LAYERS, ICON_LAYERS, wxIcon, fxOf, layerVal } from './scales.js';
import { initEarth, earth, intro, tweenTo, togglePause, zoomIn, zoomOut, refreshLayer, buildMarkers, updateMarkerText, JAPAN, sunElev } from './earth.js';
import { initMap, jmap, draw as drawMap } from './map.js';
import { initFx, setFx, kickFx } from './fx.js';
import * as CH from './charts.js';
import { trainCity, seriesFromHistory, dailyFromHourly } from './ml.js';
import { initDiscover, initImpact, initReport, renderReport, renderFooter } from './pages.js';

const S = { place: null, time: null, layer: store.get('climora.layer', 'temp'), view: 'earth', playing: false, fxPreview: null, credits: {}, photoScene: null };
export const APP = S;
const isNight = (p, i) => { const h = +fmtDate(p.times[i], { hour: 'numeric', hourCycle: 'h23' }, p.tz); return h < 6 || h >= 18; };
const condKey = c => c == null ? 'wmo.na' : 'wmo.' + c;
export const cond = c => { const k = t(condKey(c)); return k.startsWith('wmo.') ? t('wmo.na') : k; };
// "now" for the data: real now when live, otherwise the moment the snapshot was fetched (clamped to the series)
export function nowRef() { const p = D.places[0]; const ms = D.live ? Date.now() : Math.min(Date.now(), +D.fetched); return new Date(clamp(Math.floor(ms / 36e5) * 36e5, +p.times[0], +p.times[p.times.length - 1])); }
const placeNowIdx = p => Math.max(0, hourIdx(p, nowRef()));

// ---------------- routing ----------------
const VIEWS = ['overview', 'weather', 'insights', 'discover', 'impact', 'report'];
let curView = null; const entered = new Set();
function route() {
  const id = (location.hash || '#overview').slice(1); const v = VIEWS.includes(id) ? id : 'overview';
  if (v === curView) return; curView = v;
  for (const n of VIEWS) { const el = $('#v-' + n); el.classList.toggle('on', n === v); el.classList.remove('vis'); }
  requestAnimationFrame(() => $('#v-' + v).classList.add('vis'));
  for (const a of $$('#navLinks a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + v), a.getAttribute('href') === '#' + v && a.setAttribute('aria-current', 'page');
  $('#navLinks').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false');
  document.title = `${t('nav.' + v)} · Climact: Japan`;
  if (entered.size) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
  onEnter(v); entered.add(v); reveal($('#v-' + v));
}
async function onEnter(v) {
  if (!D.places.length) return;
  if (v === 'overview') { kickFx(); renderHome(); }
  if (v === 'weather') { if (!entered.has('weather')) { await startStage(); } refreshStage(true); renderExplorer(); }
  if (v === 'insights') renderInsights();
  if (v === 'discover' && !entered.has('discover')) initDiscover(S);
  if (v === 'report') renderReport();
}
let io;
function reveal(root) { const els = root.querySelectorAll('.rev:not(.in),.st:not(.in)'); if (reducedMotion() || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  io = io || new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((e, i) => { e.style.transitionDelay = (i % 6) * 70 + 'ms'; io.observe(e); }); setTimeout(() => els.forEach(e => e.classList.add('in')), 2200); }

// ---------------- status ----------------
function setStatus() {
  const map = { loading: ['snap', 'status.loading'], snapshot: ['snap', 'status.snapshot'], live: ['live', 'status.live'], blocked: ['snap', 'status.blocked'], offline: ['off', 'status.offline'], error: ['off', 'status.error'] };
  const [cls, key] = map[D.status] || map.snapshot;
  $('#dataStatus .dot').className = 'dot ' + cls;
  $('#dataStatusTxt').textContent = t(key, { time: D.fetched ? fmtDT(D.fetched, 'Asia/Tokyo') : '' });
  const hm = $('#heroMode'); hm.querySelector('.dot').className = 'dot ' + cls; hm.querySelector('span').textContent = D.live ? t('status.liveShort') : t('status.snapShort');
}

// ---------------- overview ----------------
const SCENE_PHOTO = { hokkaido: 'hokkaido', cedar: 'cedar', snowcountry: 'snowcountry', kyoto: 'kyoto', alps: 'alps', tokyo: 'tokyo', fuji: 'fuji', coast: 'coast', volcano: 'volcano', okinawa: 'okinawa' };
// Several real photos per place (Wikimedia Commons). The hero cycles through them slowly.
const CITY_PHOTOS = { sapporo: ['city-sapporo', 'hokkaido'], kushiro: ['city-kushiro', 'hokkaido'], aomori: ['hirosaki', 'cedar'], sendai: ['city-sendai', 'cedar'], niigata: ['city-niigata', 'snowcountry'],
  kanazawa: ['city-kanazawa', 'snowcountry'], matsumoto: ['city-matsumoto', 'alps'], tokyo: ['tokyo', 'tokyotower', 'story-city'], fujiyoshida: ['fuji', 'story-fuji-night'], nagoya: ['city-nagoya'],
  kyoto: ['kyoto', 'bamboo', 'story-torii', 'story-tea'], osaka: ['garden', 'nara'], hiroshima: ['miyajima'], kochi: ['city-kochi'], fukuoka: ['city-fukuoka'],
  kagoshima: ['volcano'], naha: ['city-naha'], ishigaki: ['okinawa'] };
export const photoUrl = id => new URL(`assets/photos/${id}.jpg`, location.href).href;
function photoList(p, fx) {
  const a = (CITY_PHOTOS[p.id] || [SCENE_PHOTO[p.scene] || 'fuji']).slice();
  if (p.id === 'tokyo' && (fx === 'rain' || fx === 'thunder')) a.unshift('tokyo-rain');
  return a;
}
let photoTimer = 0;
function showPhoto(id) {
  const box = $('#heroPhoto');
  if (id !== S.photoScene) {
    S.photoScene = id; const ph = document.createElement('div'); ph.className = 'ph'; ph.style.backgroundImage = `url("${photoUrl(id)}")`;
    box.appendChild(ph); const img = new Image(); img.onload = () => { requestAnimationFrame(() => ph.classList.add('on')); setTimeout(() => [...box.children].slice(0, -1).forEach(e => e.remove()), 1600); }; img.src = photoUrl(id);
    box.classList.remove('settle'); requestAnimationFrame(() => box.classList.add('settle'));
  }
  const c = S.credits[id]; box.setAttribute('aria-label', t('photo.' + id));
  $('#heroCredit').innerHTML = c ? `${esc(t('photo.' + id))} · ${esc(t('credit.photo'))}: <a href="${esc(c.page)}">${esc(c.artist || 'Wikimedia Commons')}</a>, <a href="${esc(c.licenseUrl || c.page)}">${esc(c.license)}</a>, ${esc(t('credit.via'))} Wikimedia Commons. ${esc(t('credit.notLive'))}` : '';
  for (const b of $$('#heroThumbs button')) b.setAttribute('aria-pressed', b.dataset.ph === id);
  setBg(S.fxBg, photoUrl(id));
}
function setPhoto(p, fx) {
  const list = photoList(p, fx); S.photoList = list;
  $('#heroThumbs').innerHTML = list.length > 1 ? list.map((id, n) => `<button type="button" data-ph="${id}" style="background-image:url('${photoUrl(id)}')" aria-pressed="false" aria-label="${esc(t('hero.photoN', { n: n + 1, t: t('photo.' + id) }))}"></button>`).join('') : '';
  showPhoto(list.includes(S.photoScene) ? S.photoScene : list[0]);
  clearInterval(photoTimer);
  if (list.length > 1 && !reducedMotion()) photoTimer = setInterval(() => { if (document.hidden || S.photoHold) return; const l = S.photoList, k = l.indexOf(S.photoScene); showPhoto(l[(k + 1) % l.length]); }, 9000);
}
const FXS = ['auto', 'clear', 'cloudy', 'rain', 'snow', 'thunder', 'fog'];
function renderHero() {
  const p = S.place, i = placeNowIdx(p), cur = p.cur && D.live ? p.cur : null;
  const temp = cur ? cur.temperature_2m : p.t[i], code = cur ? cur.weather_code : p.code[i];
  let fxAuto = fxOf(code, temp); S.fxAuto = fxAuto; if (fxAuto === 'clear' && isNight(p, i)) fxAuto = 'night';
  const fx = S.fxPreview || fxAuto;
  S.fxBg = fx; setPhoto(p, fx); setFx(SET.fx ? fx : 'none');
  const reg = p.region ? (t('region.' + p.region).startsWith('region.') ? p.region : t('region.' + p.region)) : '';
  $('#heroWhere').textContent = cityName(p) + (reg ? ' · ' + reg : '');
  $('#heroIcon').innerHTML = wxIcon(code, isNight(p, i));
  $('#heroTemp').textContent = fT(temp);
  $('#heroCond').textContent = cond(code);
  const stats = [['var.feels', fT(cur ? cur.apparent_temperature : p.at[i])], ['var.wind', `${fW(cur ? cur.wind_speed_10m : p.ws[i])} ${compass(cur ? cur.wind_direction_10m : p.wd[i])}`], ['var.rh', fPct(cur ? cur.relative_humidity_2m : p.rh[i])], ['var.precip', fP(cur ? cur.precipitation : p.p[i])], ['var.pressure', fHpa(cur ? cur.pressure_msl : p.msl[i])], ['var.cloud', fPct(cur ? cur.cloud_cover : p.c[i])]];
  $('#heroStats').innerHTML = stats.map(([k, v]) => `<div><dt>${esc(t(k))}</dt><dd>${esc(v)}</dd></div>`).join('');
  const FXC = { auto: code, clear: 0, cloudy: 3, rain: 63, snow: 73, thunder: 95, fog: 45 };
  $('#fxSeg').innerHTML = FXS.map(f => `<button type="button" class="fxTile fx-${f}" data-fx="${f}" aria-pressed="${(S.fxPreview || 'auto') === f}"><span class="wxIcon" aria-hidden="true">${wxIcon(FXC[f], f === 'auto' && isNight(p, i))}</span><span>${esc(t('fx.' + f))}</span></button>`).join('');
  $('#fxNote').textContent = !SET.fx ? t('fx.off') : S.fxPreview ? t('fx.previewNote', { fx: t('fx.' + S.fxPreview) }) : t('fx.autoNote', { cond: cond(code), time: fmtDT(p.times[i], p.tz) });
}
function clock() { $('#heroClock').textContent = S.place ? `${fmtTime(new Date(), S.place.tz)} ${tzName(S.place.tz)}` : ''; }
function renderStrip() {
  const card = (p, clone) => { const i = placeNowIdx(p), ph = (CITY_PHOTOS[p.id] || [SCENE_PHOTO[p.scene] || 'fuji'])[0];
    return `<button class="cityCard" ${clone ? 'tabindex="-1" aria-hidden="true"' : 'role="listitem"'} data-id="${p.id}" aria-pressed="${p === S.place}" aria-label="${esc(`${cityName(p)}: ${fT(p.t[i])}, ${cond(p.code[i])}`)}" style="--img:url('${photoUrl(ph)}')"><span class="cc-n">${esc(cityName(p))}</span><span class="wxIcon sm" aria-hidden="true">${wxIcon(p.code[i], isNight(p, i))}</span><b>${esc(fT(p.t[i]))}</b><span class="tiny">${esc(cond(p.code[i]))}</span></button>`; };
  const P = D.places.filter(p => p.preset);
  $('#cityStrip').innerHTML = `<div class="stripTrack">${P.map(p => card(p)).join('')}${P.map(p => card(p, true)).join('')}</div>`;
}
function renderBento() {
  const P = D.places.filter(p => p.preset), I = P.map(placeNowIdx);
  const nowT = P.map((p, k) => [p, p.t[I[k]]]), next24 = P.map((p, k) => [p, d3.sum(p.p.slice(I[k], I[k] + 24))]), gust = P.map((p, k) => [p, d3.max(p.wg.slice(I[k], I[k] + 24))]);
  const mx = a => a.reduce((x, y) => y[1] > x[1] ? y : x), mn = a => a.reduce((x, y) => y[1] < x[1] ? y : x);
  const [hp, hv] = mx(nowT), [cp, cv] = mn(nowT), [wp, wv] = mx(next24), [gp, gv] = mx(gust);
  const spread = hv - cv;
  $('#ovBento').innerHTML = `
  <article class="glass card c8 rev"><p class="lbl">${esc(t('ov.spreadLbl'))}</p><h3 class="big">${esc(t('ov.spread', { v: num(tempV(spread) - tempV(0)) + '°' }))}</h3>
   <p>${esc(t('ov.spreadTxt', { hot: cityName(hp), hv: fT(hv), cold: cityName(cp), cv: fT(cv) }))}</p>
   <div class="kpis"><div class="kpi"><span class="tiny">${esc(t('ov.wettest'))}</span><b>${esc(fP(wv))}</b><span class="small">${esc(cityName(wp))}</span></div><div class="kpi"><span class="tiny">${esc(t('ov.gustiest'))}</span><b>${esc(fW(gv))}</b><span class="small">${esc(cityName(gp))}</span></div><div class="kpi"><span class="tiny">${esc(t('ov.places'))}</span><b>${P.length}</b><span class="small">${esc(t('ov.placesTxt'))}</span></div></div>
   <p class="src">${esc(t('ov.src', { time: fmtDT(D.fetched, 'Asia/Tokyo') }))}</p></article>
  <a class="glass card c4 rev photoCard" href="#weather" style="--img:url('${photoUrl('story-fuji-night')}')"><span class="lbl">${esc(t('ov.earthLbl'))}</span><h3>${esc(t('ov.earthT'))}</h3><p class="small">${esc(t('ov.earthTxt'))}</p></a>
  <a class="glass card c4 rev photoCard" href="#insights" style="--img:url('${photoUrl('cedar')}')"><span class="lbl">${esc(t('ov.insLbl'))}</span><h3>${esc(t('ov.insT'))}</h3><p class="small">${esc(t('ov.insTxt'))}</p></a>
  <a class="glass card c4 rev photoCard" href="#discover" style="--img:url('${photoUrl('story-torii')}')"><span class="lbl">${esc(t('ov.discLbl'))}</span><h3>${esc(t('ov.discT'))}</h3><p class="small">${esc(t('ov.discTxt'))}</p></a>
  <a class="glass card c4 rev photoCard" href="#impact" style="--img:url('${photoUrl('okinawa')}')"><span class="lbl">${esc(t('ov.impLbl'))}</span><h3>${esc(t('ov.impT'))}</h3><p class="small">${esc(t('ov.impTxt'))}</p></a>`;
  const mq = D.places.filter(p => p.preset).map(p => { const i = placeNowIdx(p); return `<span class="tk"><i class="wxIcon xs" aria-hidden="true">${wxIcon(p.code[i], isNight(p, i))}</i>${esc(cityName(p))} <b>${esc(fT(p.t[i]))}</b></span>`; }).join('<span class="sep" aria-hidden="true"></span>');
  $('#mq').innerHTML = mq + mq; reveal($('#v-overview'));
}
function fillSelects() {
  const o = D.places.map(p => `<option value="${esc(p.id)}">${esc(cityName(p))}${!KANJI_LANGS.includes(getLang()) && p.ja ? ' · ' + esc(p.ja) : ''}</option>`).join('');
  for (const s of ['#heroCity', '#repCity']) { $(s).innerHTML = o; $(s).value = S.place.id; }
}
export function selectPlace(p, opts = {}) {
  S.place = p; store.set('climora.place', p.id); fillSelects(); renderHero(); renderStrip(); clock(); renderHome();
  if (curView === 'weather') { renderPlacePanel(); updateMarkerText(); drawMap(true); renderExplorer(); if (opts.fly !== false && earth.ready && S.view === 'earth') tweenTo({ lon: p.lon, lat: p.lat, dist: Math.min(earth.view.dist, 2.3) }, reducedMotion() ? 0 : 1400); }
  if (curView === 'report') renderReport();
  if (curView === 'insights') renderInsights();
  if (opts.announce) announce(t('a11y.placeSel', { place: cityName(p) }));
}

// ---------------- weather stage ----------------
let stageStarted = false;
const visible = id => () => curView === 'weather' && !$(id).hidden && document.visibilityState === 'visible';
const markerText = p => { const i = hourIdx(p, S.time); if (i < 0) return ''; const L = S.layer; return L === 'temp' ? fT(p.t[i]) : L === 'precip' ? fP(p.p[i]) : L === 'wind' ? fW(p.ws[i]) : L === 'cloud' ? fPct(p.c[i]) : num(p.msl[i]); };
const markerAria = p => { const i = hourIdx(p, S.time); return i < 0 ? cityName(p) : t('a11y.marker', { place: cityName(p), t: fT(p.t[i], 1), cond: cond(p.code[i]), w: fW(p.ws[i]), dir: compass(p.wd[i]), p: fP(p.p[i]) }); };
async function startStage() {
  if (stageStarted) return; stageStarted = true;
  const flags = { particles: () => $('#tParticles').checked, isobars: () => $('#tIsobars').checked, clouds: () => $('#tClouds').checked };
  initMap({ canvas: $('#map'), svg: $('#mapSvg'), box: $('#mapView'), getTime: () => S.time, getLayer: () => S.layer, flags, onPick: p => selectPlace(p, { announce: true }), selected: () => S.place, reduced: reducedMotion, markerText, markerAria, visible: visible('#mapView'), noData: noData });
  const ok = await initEarth({ canvas: $('#earth'), labels: $('#earthLabels'), state: $('#earthState'), onPick: p => selectPlace(p, { announce: true }), onProbe: probe, getTime: () => S.time, getLayer: () => S.layer, flags, reduced: reducedMotion, markerText: p => `${cityName(p)} ${markerText(p)}`, markerAria, selected: () => S.place, visible: visible('#earthView'), noData, onPause: syncPause });
  if (!ok) { setView('map'); $('#viewSeg [data-v=earth]').disabled = true; }
  else { syncPause(); intro(); }
}
function noData(none) { $('#stageNote').textContent = none ? t('stage.noData') : stageNote(); }
function stageNote() { const past = S.time < nowRef(); return t(past ? 'stage.notePast' : 'stage.noteFc', { src: D.live ? t('stage.live') : t('stage.snap', { time: fmtDT(D.fetched, 'Asia/Tokyo') }) }); }
function syncPause() { const b = $('#gPause'); b.textContent = earth.paused ? '⟳' : '❚❚'; b.setAttribute('aria-label', earth.paused ? t('earth.resume') : t('earth.pause')); b.title = b.getAttribute('aria-label'); b.setAttribute('aria-pressed', !!earth.paused); }
function setView(v, user) {
  S.view = v; $('#earthView').hidden = v !== 'earth'; $('#mapView').hidden = v !== 'map';
  for (const b of $$('#viewSeg button')) b.setAttribute('aria-pressed', b.dataset.v === v);
  $('.gCtl').hidden = v !== 'earth'; $('#tClouds').closest('label').hidden = v !== 'earth';
  if (v === 'map') drawMap(true); else if (earth.ready) tweenTo(JAPAN, reducedMotion() ? 0 : 900);
  refreshStage(true);
  // on narrow screens the buttons sit below the stage: bring the new view into sight
  const vr = $(v === 'map' ? '#mapView' : '#earthView').getBoundingClientRect();
  if (user && (vr.top < 60 || vr.bottom > innerHeight + 200)) $(v === 'map' ? '#mapView' : '#earthView').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
}
function renderLayers() {
  $('#layerList').innerHTML = Object.keys(LAYERS).map(k => `<button type="button" data-l="${k}" aria-pressed="${k === S.layer}">${ICON_LAYERS[k]}<span>${esc(t('layer.' + k))}</span></button>`).join('');
  const L = LAYERS[S.layer], stops = d3.range(0, 1.0001, .1).map(f => L.ramp(L.ramp.lo + f * (L.ramp.hi - L.ramp.lo)));
  const conv = v => S.layer === 'temp' ? num(tempV(v)) : S.layer === 'wind' ? fW(v).split(' ')[0] : S.layer === 'precip' ? fP(v, 1).split(' ')[0] : num(v);
  const unit = S.layer === 'temp' ? tempU() : S.layer === 'wind' ? fW(1).split(' ')[1] : S.layer === 'precip' ? fP(1).split(' ')[1] + '/h' : L.unit;
  const ticks = L.ticks.map(v => `<span style="left:${(v - L.ramp.lo) / (L.ramp.hi - L.ramp.lo) * 100}%">${esc(conv(v))}</span>`).join('');
  $('#legend').innerHTML = `<b>${esc(t('layer.' + S.layer))} (${esc(unit)})</b><div class="ramp" style="background:linear-gradient(90deg,${stops.join(',')})"></div><div class="ticks abs">${ticks}</div><p class="tiny">${esc(t('legend.src'))}</p>`;
}
function setLayer(l) { S.layer = l; store.set('climora.layer', l); renderLayers(); refreshStage(true); announce(t('a11y.layer', { l: t('layer.' + l) })); }
function setTime(ms, fromSlider) {
  const p = D.places[0]; S.time = new Date(clamp(ms, +p.times[0], +p.times[p.times.length - 1]));
  if (!fromSlider) $('#tl').value = Math.round((S.time - p.times[0]) / 36e5);
  refreshStage();
}
let lastPanelHour = -1;
function refreshStage(force) {
  if (!stageStarted) return;
  const p = D.places[0], tz = S.place.tz;
  $('#tlOut').textContent = `${fmtDT(S.time, tz)} ${tzName(tz, S.time)}`;
  $('#tl').setAttribute('aria-valuetext', `${fmtDT(S.time, tz)} ${tzName(tz, S.time)}, ${S.time < nowRef() ? t('tl.past') : t('tl.future')}`);
  if (S.view === 'earth') refreshLayer(force); else if (force) drawMap(true);
  const h = Math.floor(+S.time / 36e5);
  { const el = sunElev(S.place.lon, S.place.lat, S.time), k = el > 0 ? 'dn.day' : el > -6 ? 'dn.twilight' : 'dn.night';
    $('#dayNight').innerHTML = `<i class="dnI ${el > 0 ? 'd' : 'n'}" aria-hidden="true"></i>${esc(t(k, { place: cityName(S.place), deg: num(Math.round(el)) }))}<span class="tiny">${esc(t('dn.key'))}</span>`; }
  if (force || h !== lastPanelHour) { lastPanelHour = h; renderPlacePanel(); updateMarkerText(); noData(!gridFrame(D.grids.japan, S.time) && !gridFrame(D.grids.global, S.time)); meteoSel?.(Math.max(0, hourIdx(S.place, S.time))); }
}
function renderTimeline() {
  const p = D.places[0], tz = 'Asia/Tokyo', n = p.times.length;
  $('#tl').max = n - 1; const ni = placeNowIdx(p);
  $('#timeline').style.setProperty('--past', (ni / (n - 1) * 100) + '%');
  const days = []; p.raw.forEach((s, i) => { if (s.endsWith('T00:00')) days.push(i); });
  $('#tlDays').innerHTML = days.map(i => `<span style="left:${i / (n - 1) * 100}%">${esc(fmtDate(p.times[i], { weekday: 'short', day: 'numeric' }, tz))}</span>`).join('') + `<span class="nowMk" style="left:${ni / (n - 1) * 100}%">${esc(t('tl.now'))}</span>`;
}
let playRaf = 0;
function play(on) {
  S.playing = on; $('#tlPlay').setAttribute('aria-pressed', on); $('#tlPlay').textContent = on ? '❚❚' : '▶'; $('#tlPlay').setAttribute('aria-label', t(on ? 'tl.pause' : 'tl.play'));
  cancelAnimationFrame(playRaf); if (!on) return;
  let last = performance.now(); const p = D.places[0];
  const step = now => { const dt = now - last; last = now; let ms = +S.time + dt * (reducedMotion() ? 0 : 1) * 36e5 / 260; // ~1 forecast hour per 0.26 s, smooth between hours
    if (reducedMotion()) ms = +S.time + 36e5 * 3; if (ms > +p.times[p.times.length - 1]) ms = +p.times[0];
    setTime(ms); playRaf = reducedMotion() ? setTimeout(() => requestAnimationFrame(step), 900) : requestAnimationFrame(step); };
  playRaf = requestAnimationFrame(step);
}
function renderPlacePanel(probeVals) {
  const p = S.place, i = hourIdx(p, S.time), tz = p.tz, el = $('#placePanel');
  if (i < 0) { el.innerHTML = `<h2 class="h5">${esc(cityName(p))}</h2><p>${esc(t('stage.noData'))}</p>`; return; }
  const past = S.time < nowRef();
  const rows = [['var.temp', fT(p.t[i], 1)], ['var.feels', fT(p.at[i], 1)], ['var.dew', fT(p.dp[i], 1)], ['var.rh', fPct(p.rh[i])], ['var.precip', fP(p.p[i])], ['var.prob', fPct(p.pp[i])], ['var.cloud', fPct(p.c[i])], ['var.wind', `${fW(p.ws[i])} ${compass(p.wd[i])}`], ['var.gust', fW(p.wg[i])], ['var.pressure', fHpa(p.msl[i])]];
  el.innerHTML = `<p class="lbl">${esc(past ? t('panel.past') : t('panel.fc'))}</p>
   <div class="pHead"><span class="wxIcon" aria-hidden="true">${wxIcon(p.code[i], isNight(p, i))}</span><div><h2 class="h5">${esc(cityName(p))}</h2><p class="small muted">${esc(fmtDT(p.times[i], tz))} ${esc(tzName(tz, p.times[i]))}</p></div></div>
   <p class="pBig"><b>${esc(fT(p.t[i]))}</b> ${esc(cond(p.code[i]))}</p>
   <dl class="pGrid" aria-label="${esc(t('panel.caption', { place: cityName(p) }))}">${rows.slice(1).map(([k, v]) => `<div><dt>${esc(t(k))}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
   ${probeVals || ''}
   <p class="tiny">${esc(t('panel.src', { model: p.preset ? 'JMA (jma_seamless)' : t('panel.bestMatch'), el: num(p.el) }))}${p.extraSrc && p.preset ? ' ' + esc(t('panel.extra')) : ''}</p>
   <a class="btn" href="#h-explorer">${esc(t('panel.more'))}</a>`;
}
function probe(lon, lat) {
  const G = gridFrame(D.grids.japan, S.time) && lon > 122 && lon < 148 && lat > 23 && lat < 46 ? D.grids.japan : D.grids.global, fr = gridFrame(G, S.time);
  if (!fr) return; const gv = (f, lo, la) => gridVal(G, f, lo, la, fr);
  const vals = { t: gv('t', lon, lat), p: gv('p', lon, lat), c: gv('c', lon, lat), w: layerVal(gv, 'wind', lon, lat), m: gv('m', lon, lat) };
  const html = `<div class="probe"><p class="lbl">${esc(t('probe.title', { lat: num(lat, 1), lon: num(lon, 1) }))}</p><p class="small">${esc(fT(vals.t, 1))} · ${esc(fP(vals.p, 1))}/h · ${esc(fW(vals.w))} · ${esc(fPct(vals.c))} · ${esc(fHpa(vals.m))}</p><p class="tiny">${esc(t(G === D.grids.japan ? 'probe.jp' : 'probe.global'))}</p></div>`;
  renderPlacePanel(html); announce(t('probe.title', { lat: num(lat, 1), lon: num(lon, 1) }) + ': ' + fT(vals.t, 1));
}
// search: live geocoding when the API is reachable, otherwise the 18 bundled places
let searchRes = [], searchSel = -1;
const runSearch = debounce(async q => {
  const box = $('#searchList'); q = q.trim();
  if (!q) { box.hidden = true; $('#search').setAttribute('aria-expanded', 'false'); return; }
  const local = D.places.filter(p => [p.en, p.ja, cityName(p)].some(s => s && s.toLowerCase().includes(q.toLowerCase()))).map(p => ({ p }));
  searchRes = local; let note = '';
  if (D.live && q.length > 1) { try { const g = await geocode(q, getLang()); searchRes = [...local, ...g.filter(r => !local.some(l => Math.abs(l.p.lat - r.lat) < .05 && Math.abs(l.p.lon - r.lon) < .05)).map(r => ({ geo: r }))]; } catch { note = t('search.geoFail'); } }
  else if (!D.live) note = t('search.offline');
  searchSel = -1;
  box.innerHTML = searchRes.slice(0, 10).map((r, i) => `<li role="option" id="sr${i}" data-i="${i}" aria-selected="false">${esc(r.p ? cityName(r.p) : r.geo.en)} <span class="tiny">${esc(r.p ? r.p.region || '' : r.geo.region)}</span></li>`).join('') + (searchRes.length ? '' : `<li class="none" aria-disabled="true">${esc(t('search.none'))}</li>`) + (note ? `<li class="none" aria-disabled="true">${esc(note)}</li>` : '');
  box.hidden = false; $('#search').setAttribute('aria-expanded', 'true');
  announce(t('search.count', { n: searchRes.length }));
}, 250);
async function pickSearch(i) {
  const r = searchRes[i]; if (!r) return; $('#searchList').hidden = true; $('#search').setAttribute('aria-expanded', 'false'); $('#search').value = '';
  if (r.p) return selectPlace(r.p, { announce: true });
  $('#placePanel').innerHTML = `<p>${esc(t('search.loading', { place: r.geo.en }))}</p>`;
  try { const p = await loadPlace(r.geo); buildMarkers(); selectPlace(p, { announce: true }); }
  catch { $('#placePanel').innerHTML = `<p>${esc(t('search.loadFail'))}</p>`; }
}

// ---------------- explorer: charts, table, history, ML ----------------
let meteoSel = null;
async function renderExplorer() {
  if (curView !== 'weather') return;
  const p = S.place, host = $('#charts'), tz = p.tz;
  $('#exMeta').textContent = t('ex.meta', { place: cityName(p), tz: `${p.tz} (${tzName(tz)})`, model: p.preset ? 'JMA seamless' : t('panel.bestMatch'), time: fmtDT(D.fetched, 'Asia/Tokyo') });
  host.innerHTML = '';
  meteoSel = CH.meteogram(host, p, Math.max(0, hourIdx(p, S.time)), placeNowIdx(p)).setSel;
  CH.heatmap(host, D.places.filter(x => x.preset), x => selectPlace(x, { announce: true }));
  CH.windRose(host, p);
  renderTable();
  if (!p.preset) { const n = document.createElement('div'); n.className = 'glass card c8'; n.innerHTML = `<p>${esc(t('ex.noHist'))}</p>`; host.appendChild(n); return; }
  const slot = document.createElement('div'); slot.className = 'glass card c8'; slot.innerHTML = `<p role="status">${esc(t('ex.loadingHist'))}</p>`; host.appendChild(slot);
  try {
    const H = await loadLazy('history'); if (S.place !== p) return; slot.remove();
    const series = seriesFromHistory(H, p.id), daily = dailyFromHourly(p);
    CH.climEnvelope(host, p, series, daily);
    const model = trainCity(p.id, series);
    // state = the three complete days before "today" at this place; forecast today, +1, +2
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(nowRef());
    const k = daily.findIndex(d => d.date === today);
    if (k >= 3) {
      const last3 = daily.slice(k - 3, k), fc = model.forecast(last3, Date.parse(last3[2].date + 'T00:00Z'));
      const jma = [0, 1, 2].map(o => { const di = p.daily.time.indexOf(daily[k + o]?.date); return di < 0 ? {} : { date: p.daily.time[di], tmax: p.daily.temperature_2m_max[di], tmin: p.daily.temperature_2m_min[di] }; });
      const wrap = document.createElement('div'); wrap.className = 'c12 mlWrap'; wrap.innerHTML = `<p class="chip warn">⚠ ${esc(t('ml.badge'))}</p><p class="small">${esc(t('ml.explain'))}</p>`; host.appendChild(wrap);
      CH.mlCharts(host, p, model, fc, jma, last3[2].date);
    }
    CH.monthly(host, p, series);
  } catch (e) { slot.innerHTML = `<p>${esc(t('ex.histFail'))}</p>`; console.error(e); }
}
function renderTable() {
  const q = ($('#tblFilter').value || '').toLowerCase(); const rows = D.places.filter(p => !q || [p.en, p.ja, cityName(p)].some(s => s && s.toLowerCase().includes(q)));
  const head = ['common.location', 'var.temp', 'var.feels', 'var.precip', 'var.prob', 'var.wind', 'var.gust', 'var.rh', 'var.cloud', 'var.pressure', 'var.cond'].map(k => t(k));
  $('#tblCap').textContent = t('tbl.cap', { time: fmtDT(S.time || nowRef(), 'Asia/Tokyo') + ' JST' });
  $('#wxTable thead').innerHTML = `<tr>${head.map((h, i) => `<th scope="col"${i ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr>`;
  $('#wxTable tbody').innerHTML = rows.map(p => { const i = hourIdx(p, S.time || nowRef()); if (i < 0) return '';
    const v = [fT(p.t[i], 1), fT(p.at[i], 1), fP(p.p[i]), fPct(p.pp[i]), `${fW(p.ws[i])} ${compass(p.wd[i])}`, fW(p.wg[i]), fPct(p.rh[i]), fHpa(p.msl[i]), cond(p.code[i])];
    return `<tr${p === S.place ? ' class="cur"' : ''}><th scope="row" data-label="${esc(head[0])}"><button class="linkBtn" data-id="${esc(p.id)}">${esc(cityName(p))}</button></th>${v.map((x, k) => `<td class="num" data-label="${esc(head[k + 1])}">${esc(x)}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="11">${esc(t('search.none'))}</td></tr>`;
}
async function showHistory() {
  const p = S.place, d = $('#histDate').value, out = $('#histOut'); if (!d) return;
  out.innerHTML = `<p role="status">${esc(t('hist.loading'))}</p>`;
  let html = '';
  // offline: daily ERA5 from the bundled file (preset places, 2011–2025) + what the ML model would have said
  if (p.preset && d >= '2011-01-04' && d <= '2025-12-31') {
    const H = await loadLazy('history'), S2 = seriesFromHistory(H, p.id), model = trainCity(p.id, S2);
    const i = Math.round((Date.parse(d + 'T00:00Z') - Date.parse(S2.start + 'T00:00Z')) / 864e5);
    const last3 = [i - 3, i - 2, i - 1].map(j => ({ tmax: S2.tmax[j], tmin: S2.tmin[j], prcp: S2.prcp[j], wmax: S2.wmax[j] }));
    const fc = model.forecast(last3, Date.parse(d + 'T00:00Z') - 864e5);
    const train = d <= '2022-12-31';
    html += `<div class="glass card"><h3>${esc(t('hist.title', { place: cityName(p), date: fmtDate(new Date(d + 'T12:00Z'), { dateStyle: 'full' }, 'UTC') }))}</h3>
     <div class="kpis"><div class="kpi"><span class="tiny">${esc(t('chart.max'))}</span><b>${esc(fT(S2.tmax[i], 1))}</b></div><div class="kpi"><span class="tiny">${esc(t('chart.min'))}</span><b>${esc(fT(S2.tmin[i], 1))}</b></div><div class="kpi"><span class="tiny">${esc(t('var.precip'))}</span><b>${esc(fP(S2.prcp[i]))}</b></div><div class="kpi"><span class="tiny">${esc(t('hist.wmax'))}</span><b>${esc(fW(S2.wmax[i]))}</b></div></div>
     <h4>${esc(t('hist.simTitle'))}</h4>
     <table class="pTbl"><thead><tr><th></th><th class="num">${esc(t('chart.max'))}</th><th class="num">${esc(t('hist.error'))}</th></tr></thead><tbody>
      <tr><th scope="row">${esc(t('chart.mlName'))}</th><td class="num">${esc(fT(fc.tmax1.ens, 1))}</td><td class="num">${num(Math.abs(fc.tmax1.ens - S2.tmax[i]), 1)} °C</td></tr>
      <tr><th scope="row">${esc(t('chart.persist'))}</th><td class="num">${esc(fT(S2.tmax[i - 1], 1))}</td><td class="num">${num(Math.abs(S2.tmax[i - 1] - S2.tmax[i]), 1)} °C</td></tr>
      <tr><th scope="row">${esc(t('chart.climBase'))}</th><td class="num">${esc(fT(fc.tmax1.clim, 1))}</td><td class="num">${num(Math.abs(fc.tmax1.clim - S2.tmax[i]), 1)} °C</td></tr></tbody></table>
     <p class="tiny">${esc(t(train ? 'hist.inTrain' : 'hist.unseen'))} ${esc(t('hist.srcDaily'))}</p></div>`;
  }
  if (D.live) {
    try { const h = await loadHistoryDay(p, d);
      html += `<div class="glass card"><h4>${esc(t('hist.hourly'))}</h4><div class="scroll"><table class="stack"><thead><tr><th>${esc(t('chart.time'))}</th><th class="num">${esc(t('var.temp'))}</th><th class="num">${esc(t('var.precip'))}</th><th class="num">${esc(t('var.wind'))}</th><th class="num">${esc(t('var.cloud'))}</th><th class="num">hPa</th><th>${esc(t('var.cond'))}</th></tr></thead><tbody>${h.time.map((s, i) => i % 3 ? '' : `<tr><td>${esc(s.slice(11))}</td><td class="num">${esc(fT(h.temperature_2m[i], 1))}</td><td class="num">${esc(fP(h.precipitation[i]))}</td><td class="num">${esc(fW(h.wind_speed_10m[i]))} ${esc(compass(h.wind_direction_10m[i]))}</td><td class="num">${esc(fPct(h.cloud_cover[i]))}</td><td class="num">${num(h.pressure_msl[i])}</td><td>${esc(cond(h.weather_code[i]))}</td></tr>`).join('')}</tbody></table></div><p class="tiny">${esc(t('hist.srcHourly', { tz: p.tz }))}</p></div>`; }
    catch { html += `<p>${esc(t('hist.liveFail'))}</p>`; }
  }
  out.innerHTML = html || `<p>${esc(t(p.preset ? 'hist.outOfRange' : 'hist.needLive'))}</p>`;
}

// ---------------- insights ----------------
async function renderInsights() {
  const cards = t('ins.cards');
  if (Array.isArray(cards)) INS.renderCards($('#insCards'), cards, photoUrl);
  $('.insHero').style.setProperty('--img', `url('${photoUrl('hirosaki')}')`); $('.quizWrap').style.setProperty('--img', `url('${photoUrl('miyajima')}')`);
  const cr = S.credits.hirosaki; $('#insCredit').innerHTML = cr ? `${esc(t('photo.hirosaki'))} · <a href="${esc(cr.page)}">${esc(cr.artist)}</a>, <a href="${esc(cr.licenseUrl || cr.page)}">${esc(cr.license)}</a>` : '';
  const host = $('#insCharts'); host.innerHTML = `<p role="status" class="c12">${esc(t('ex.loadingHist'))}</p>`;
  try {
    const [jma, H] = await Promise.all([loadLazy('jma'), loadLazy('history')]); host.innerHTML = '';
    INS.renderIntro($('#insStats'), jma); INS.renderStripes($('#insStripes'), jma);
    const p = S.place.preset ? S.place : D.places[7];
    INS.renderZoom($('#insZoom'), p, seriesFromHistory(H, p.id));
    const series = {}; for (const q of D.places.filter(q => q.preset)) series[q.id] = seriesFromHistory(H, q.id);
    INS.renderQuiz($('#quiz'), { places: D.places, nowIdx: placeNowIdx, jma, series });
    CH.anomalyChart(host, jma);
    CH.monthly(host, p, seriesFromHistory(H, p.id));
    const note = document.createElement('p'); note.className = 'c12 src'; note.innerHTML = t('ins.chartSrc'); host.appendChild(note);
  } catch (e) { host.innerHTML = `<p>${esc(t('ex.histFail'))}</p>`; console.error(e); }
  reveal($('#v-insights'));
}

// ---------------- boot ----------------
function wire() {
  addEventListener('hashchange', route);
  $('#menuBtn').onclick = () => { const o = $('#navLinks').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); };
  $('#heroCity').onchange = e => selectPlace(D.places.find(p => p.id === e.target.value), { announce: true });
  $('#cityStrip').onclick = e => { const b = e.target.closest('[data-id]'); if (b) selectPlace(D.places.find(p => p.id === b.dataset.id), { announce: true }); };
  $('#heroThumbs').onclick = e => { const b = e.target.closest('[data-ph]'); if (!b) return; S.photoHold = true; showPhoto(b.dataset.ph); };
  $('#fxSeg').onclick = e => { const b = e.target.closest('[data-fx]'); if (!b) return; S.fxPreview = b.dataset.fx === 'auto' ? null : b.dataset.fx; renderHero(); };
  $('#viewSeg').onclick = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) setView(b.dataset.v, true); };
  $('#layerList').onclick = e => { const b = e.target.closest('[data-l]'); if (b) setLayer(b.dataset.l); };
  for (const id of ['#tParticles', '#tIsobars', '#tClouds']) $(id).onchange = () => { refreshStage(true); drawMap(true); };
  $('#tl').addEventListener('input', e => { play(false); setTime(+D.places[0].times[0] + +e.target.value * 36e5, true); });
  $('#tlPrev').onclick = () => { play(false); setTime(+S.time - 3 * 36e5); };
  $('#tlNext').onclick = () => { play(false); setTime(+S.time + 3 * 36e5); };
  $('#tlNow').onclick = () => { play(false); setTime(+nowRef()); };
  $('#tlPlay').onclick = () => play(!S.playing);
  $('#gPause').onclick = () => togglePause(); $('#gIn').onclick = zoomIn; $('#gOut').onclick = zoomOut;
  $('#gReset').onclick = () => { tweenTo(JAPAN, reducedMotion() ? 0 : 1200); };
  const s = $('#search');
  s.addEventListener('input', () => runSearch(s.value));
  s.addEventListener('keydown', e => { const items = $$('#searchList [role=option]');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!items.length) return; searchSel = (searchSel + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; items.forEach((li, i) => li.setAttribute('aria-selected', i === searchSel)); s.setAttribute('aria-activedescendant', 'sr' + searchSel); }
    if (e.key === 'Enter') { e.preventDefault(); pickSearch(searchSel < 0 ? 0 : searchSel); }
    if (e.key === 'Escape') { $('#searchList').hidden = true; s.setAttribute('aria-expanded', 'false'); } });
  $('#searchList').addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) pickSearch(+li.dataset.i); });
  $('#tblFilter').addEventListener('input', debounce(renderTable, 150));
  $('#wxTable').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) selectPlace(D.places.find(p => p.id === b.dataset.id), { announce: true }); });
  $('#histGo').onclick = showHistory;
  document.addEventListener('pointermove', e => { const c = e.target.closest?.('.card'); if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); } }, { passive: true });
  addEventListener('online', () => tryLive().then(ok => { setStatus(); if (ok) rerenderAll(); }));
  addEventListener('offline', () => { D.status = 'offline'; setStatus(); toast(t('status.wentOffline')); });
}
const rerenderAll = debounce(() => {
  if (!S.place) return; setStatus(); fillSelects(); renderHero(); renderStrip(); renderBento(); renderLayers(); renderTimeline(); renderFooter(S);
  if (stageStarted) { buildMarkers(); refreshStage(true); drawMap(true); syncPause(); }
  if (curView === 'weather') renderExplorer(); if (curView === 'insights') renderInsights(); if (curView === 'discover') initDiscover(S, true);
  initImpact(); if (curView === 'report') renderReport(); renderHome();
  $('#histDate').max = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
  const rh = t('read.items'); if (Array.isArray(rh)) $('#readHow').innerHTML = rh.map(([h, x]) => `<div><h4>${esc(h)}</h4><p class="small">${esc(x)}</p></div>`).join('');
  $('#wxSrc').innerHTML = t('read.src');
}, 60);
async function boot() {
  wire();
  await initSettings();
  // boot screen inside the hero card
  const heroCond = $('#heroCond'); heroCond.textContent = t('status.loading');
  try {
    S.credits = await (await fetch('assets/photos/credits.json')).json().catch(() => ({}));
    await loadSnapshot(f => { heroCond.textContent = `${t('status.loading')} ${Math.round(f * 100)}%`; });
  } catch (e) {
    D.status = 'error'; setStatus(); heroCond.textContent = t('status.errorLong');
    $('#heroTemp').textContent = '—'; console.error(e); return;
  }
  S.place = D.places.find(p => p.id === store.get('climora.place', 'tokyo')) || D.places[7];
  S.time = nowRef();
  $('#tl').value = Math.round((S.time - D.places[0].times[0]) / 36e5);
  initBg($('#bgfx'), { reduced: reducedMotion, off: () => SET.simple || SET.contrast || !SET.fx });
  initFx($('#fx'), { reduced: reducedMotion, noFlash: () => SET.flash || SET.simple, enabled: () => SET.fx, photo: () => $('#heroPhoto') });
  setStatus(); rerenderAll(); clock(); setInterval(clock, 30000);
  initImpact(); initReport(S);
  initHome({ S, photoUrl, CITY_PHOTOS, placeNowIdx, cond, isNight, reduced: reducedMotion });
  onLang(rerenderAll); onSettings(rerenderAll);
  $('#heroPhoto').classList.add('settle');
  route();
  // then try live data in the background
  tryLive().then(ok => { setStatus(); if (ok) { S.place = D.places.find(p => p.id === S.place.id) || D.places[7]; S.time = nowRef(); rerenderAll(); toast(t('status.nowLive')); } });
}
export { setStatus, renderTable, nowRef as now };
boot();
