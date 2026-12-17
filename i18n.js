// Translations live in /locales/<lang>.json (flat "a.b" keys). English is the fallback for any missing key.
// Display formatting changes here; source values and timestamps never change.
import { $$ } from './util.js';
export const LANGS = { en: 'English', ja: '日本語', 'zh-CN': '简体中文', 'zh-TW': '繁體中文（台灣）', ko: '한국어', vi: 'Tiếng Việt', hi: 'हिन्दी', kn: 'ಕನ್ನಡ' };
const INTL = { en: 'en-GB', ja: 'ja-JP', 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW', ko: 'ko-KR', vi: 'vi-VN', hi: 'hi-IN', kn: 'kn-IN' };
// languages that already write Japanese place names in kanji (no ' · 東京' suffix needed)
export const KANJI_LANGS = ['ja', 'zh-CN', 'zh-TW'];
let dict = {}, fallback = {}, lang = 'en';
const listeners = new Set();
async function loadLocale(l) { const r = await fetch(`locales/${l}.json`); if (!r.ok) throw new Error('locale ' + l); return r.json(); }
export async function setLang(l) {
  if (!LANGS[l]) l = 'en';
  if (!Object.keys(fallback).length) fallback = await loadLocale('en');
  try { dict = l === 'en' ? fallback : await loadLocale(l); } catch { dict = fallback; l = 'en'; }
  lang = l;
  document.documentElement.lang = l;
  applyDom();
  listeners.forEach(f => f(l));
}
export const getLang = () => lang;
export const intl = () => INTL[lang];
export function onLang(f) { listeners.add(f); }
// t('key', {n: 3}) → string with {n} replaced. Arrays/objects returned as-is.
export function t(key, vars) {
  let v = dict[key]; if (v == null) v = fallback[key]; if (v == null) return key;
  if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  return v;
}
export function applyDom(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) { const v = t(el.dataset.i18n); if (typeof v === 'string') { if (el.classList.contains('dec')) el.dataset.text = v; el.textContent = v; } }
  for (const el of root.querySelectorAll('[data-i18n-html]')) { const v = t(el.dataset.i18nHtml); if (typeof v === 'string') el.innerHTML = v; } // locale files are trusted, shipped with the site
  for (const el of root.querySelectorAll('[data-i18n-attr]')) for (const pair of el.dataset.i18nAttr.split(';')) { const [a, k] = pair.split(':'); el.setAttribute(a, t(k)); }
}
// Number & date formatting in the selected language.
export const num = (x, d = 0) => Number.isFinite(x) ? new Intl.NumberFormat(INTL[lang], { minimumFractionDigits: d, maximumFractionDigits: d }).format(x) : '—';
export function fmtDate(date, opts, tz = 'Asia/Tokyo') { return new Intl.DateTimeFormat(INTL[lang], { timeZone: tz, ...opts }).format(date); }
export const fmtDT = (d, tz) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, tz);
export const fmtDay = (d, tz) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' }, tz);
export const fmtTime = (d, tz) => fmtDate(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, tz);
export function tzName(tz, d = new Date()) { try { return new Intl.DateTimeFormat(INTL[lang], { timeZone: tz, timeZoneName: 'short' }).formatToParts(d).find(p => p.type === 'timeZoneName')?.value || tz; } catch { return tz; } }
export const cityName = c => (lang === 'ja' && c.ja) ? c.ja : (t('city.' + c.id) !== 'city.' + c.id ? t('city.' + c.id) : c.en);
