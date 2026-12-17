// User settings: language, units, display and accessibility, cursor. Saved in localStorage only.
import { $, store } from './util.js';
import { setLang, t } from './i18n.js';
import { setUnits } from './units.js';
import { CURSOR_IDS, cursorUrl, applyCursor, setTrail } from './cursors.js';
const KEY = 'climora.settings.v1';
const sysRM = matchMedia('(prefers-reduced-motion: reduce)');
const sysLight = matchMedia('(prefers-color-scheme: light)');
sysLight.addEventListener?.('change', () => { if (SET.theme === 'system') applySettings({ theme: 'system' }); });
const DEF = { lang: '', temp: 'c', wind: 'kmh', precip: 'mm', text: '1', contrast: false, motion: sysRM.matches, flash: false, simple: false, fx: true, cursorOn: false, cursor: 'takoyaki', cursorSize: '40', trail: false, theme: 'system' };
export const SET = { ...DEF, ...store.get(KEY, {}) };
const subs = new Set();
export const onSettings = f => subs.add(f);
export const reducedMotion = () => SET.motion || SET.simple;
function guessLang() { const n = (navigator.language || 'en').toLowerCase(), l = n.slice(0, 2); if (l === 'zh') return /tw|hk|mo|hant/.test(n) ? 'zh-TW' : 'zh-CN'; return ['en', 'ja', 'hi', 'kn', 'ko', 'vi'].includes(l) ? l : 'en'; }
export async function applySettings(changed = {}) {
  const h = document.documentElement;
  h.style.setProperty('--fs', SET.text);
  h.classList.toggle('hc', SET.contrast);
  h.classList.toggle('rm', reducedMotion());
  h.classList.toggle('simple', SET.simple);
  h.classList.toggle('bigtext', +SET.text >= 1.25);
  const light = SET.theme === 'light' || (SET.theme === 'system' && sysLight.matches);
  h.classList.toggle('light', light); h.classList.toggle('dark', !light);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#f3eee6' : '#0a1320');
  setUnits({ temp: SET.temp, wind: SET.wind, precip: SET.precip });
  await applyCursor(SET.cursorOn && !SET.simple, SET.cursor, +SET.cursorSize);
  setTrail(SET.cursorOn && SET.trail && !reducedMotion());
  if ('lang' in changed || !SET._langDone) { SET._langDone = true; await setLang(SET.lang || guessLang()); }
  const { _langDone, ...save } = SET; store.set(KEY, save);
  subs.forEach(f => f(changed));
}
function syncForm() {
  $('#sLang').value = SET.lang || guessLang(); $('#sTemp').value = SET.temp; $('#sWind').value = SET.wind; $('#sPrecip').value = SET.precip; $('#sText').value = SET.text;
  for (const [id, k] of [['sContrast', 'contrast'], ['sMotion', 'motion'], ['sFlash', 'flash'], ['sSimple', 'simple'], ['sFx', 'fx'], ['sCursorOn', 'cursorOn'], ['sTrail', 'trail']]) $('#' + id).checked = SET[k];
  $('#sCurSize').value = SET.cursorSize; $('#sTheme').value = SET.theme;
  for (const b of document.querySelectorAll('#cursorPick button')) b.setAttribute('aria-checked', b.dataset.c === SET.cursor);
}
export async function initSettings() {
  const pick = $('#cursorPick');
  const urls = await Promise.all(CURSOR_IDS.map(id => cursorUrl(id, 64)));
  pick.innerHTML = CURSOR_IDS.map((id, i) => `<button type="button" role="radio" data-c="${id}" aria-checked="false"><img alt="" src="${urls[i]}"><span data-i18n="cursor.${id}">${id}</span></button>`).join('');
  syncForm();
  const map = { sLang: 'lang', sTemp: 'temp', sWind: 'wind', sPrecip: 'precip', sText: 'text', sContrast: 'contrast', sMotion: 'motion', sFlash: 'flash', sSimple: 'simple', sFx: 'fx', sCursorOn: 'cursorOn', sTrail: 'trail', sCurSize: 'cursorSize', sTheme: 'theme' };
  $('#setForm').addEventListener('change', e => {
    const k = map[e.target.id]; if (!k) return;
    SET[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'trail' && SET.trail) SET.cursorOn = true;
    syncForm(); applySettings({ [k]: SET[k] });
  });
  pick.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; SET.cursor = b.dataset.c; SET.cursorOn = true; syncForm(); applySettings({ cursor: SET.cursor }); });
  pick.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault();
    const i = CURSOR_IDS.indexOf(SET.cursor), n = CURSOR_IDS.length, j = (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : n - 1)) % n;
    SET.cursor = CURSOR_IDS[j]; SET.cursorOn = true; syncForm(); pick.querySelector(`[data-c="${SET.cursor}"]`).focus(); applySettings({ cursor: SET.cursor });
  });
  $('#sReset').onclick = () => { Object.assign(SET, DEF, { lang: SET.lang }); syncForm(); applySettings({ reset: true }); };
  // dialog open/close with focus handling
  const dlg = $('#settings'), back = $('#drawerBack'); let opener = null;
  const close = () => { dlg.hidden = true; back.hidden = true; opener?.focus(); };
  $('#settingsBtn').onclick = e => { opener = e.currentTarget; dlg.hidden = false; back.hidden = false; $('#settingsClose').focus(); };
  $('#settingsClose').onclick = close; back.onclick = close;
  dlg.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { const f = [...dlg.querySelectorAll('button,select,input')].filter(x => !x.disabled && x.offsetParent); const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  sysRM.addEventListener?.('change', ev => { if (ev.matches) { SET.motion = true; syncForm(); applySettings({ motion: true }); } });
  await applySettings({ init: true });
}
export const settingLabel = k => t('settings.' + k);
