// Learning progress: XP, levels, badges and a daily streak. Stored only in this browser.
import { $, esc, store, announce } from './util.js';
import { t, num } from './i18n.js';

const KEY = 'climora.progress';
const P = Object.assign({ xp: 0, days: [], badges: [], seen: {}, counts: {} }, store.get(KEY, {}));
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date());
const listeners = new Set();
export const onProgress = f => listeners.add(f);
export const progress = () => P;
export const level = () => Math.floor(P.xp / 100) + 1;
export const levelPct = () => P.xp % 100;

export function streak() {
  const set = new Set(P.days); let n = 0; const d = new Date(todayKey() + 'T12:00Z');
  if (!set.has(todayKey())) d.setUTCDate(d.getUTCDate() - 1); // a streak stays alive until the day ends
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
  return n;
}

// Badges: id, how to earn (checked after every award)
export const BADGES = [
  ['first', p => p.xp > 0],
  ['stories', p => (p.counts.story || 0) >= 5],
  ['scholar', p => Object.keys(p.seen).filter(k => k.startsWith('ep:')).length >= 5],
  ['quiz', p => (p.counts.quizBest || 0) >= 8],
  ['commuter', p => (p.counts['nudge:rail'] || 0) + (p.counts['nudge:bus'] || 0) >= 1],
  ['saver', p => (p.counts.nudge || 0) >= 3],
  ['week', p => (p.counts.week || 0) >= 1],
  ['streak3', () => streak() >= 3],
  ['level3', p => Math.floor(p.xp / 100) + 1 >= 3]
];
export const BADGE_ICON = { first: '🌱', stories: '📸', scholar: '🎓', quiz: '🧠', commuter: '🚆', saver: '💡', week: '📅', streak3: '🔥', level3: '⭐' };

// once: a key that can only earn XP one time (e.g. a story or an episode)
export function award(xp, reason, once) {
  if (once) { if (P.seen[once]) return false; P.seen[once] = 1; }
  P.xp += xp; P.counts[reason] = (P.counts[reason] || 0) + 1;
  if (reason.includes(':')) { const base = reason.split(':')[0]; P.counts[base] = (P.counts[base] || 0) + 1; }
  const d = todayKey(); if (!P.days.includes(d)) P.days = [...P.days.slice(-60), d];
  const fresh = BADGES.filter(([id, ok]) => !P.badges.includes(id) && ok(P)).map(([id]) => id);
  P.badges.push(...fresh);
  store.set(KEY, P);
  pop(`+${xp} XP · ${t('xp.r.' + reason.split(':')[0])}`, fresh);
  for (const f of listeners) f(P);
  return true;
}
export function setBest(key, v) { if ((P.counts[key] || 0) < v) { P.counts[key] = v; store.set(KEY, P); } }
export function reset() { Object.assign(P, { xp: 0, days: [], badges: [], seen: {}, counts: {} }); store.set(KEY, P); for (const f of listeners) f(P); }

let popT = 0;
function pop(msg, badges) {
  const el = $('#xpPop'); if (!el) return;
  el.innerHTML = `<b>${esc(msg)}</b>${badges.map(b => `<span class="xpBadge">${BADGE_ICON[b]} ${esc(t('badge.' + b))}</span>`).join('')}`;
  el.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => el.classList.remove('on'), badges.length ? 4200 : 2200);
  announce(msg + (badges.length ? '. ' + badges.map(b => t('badge.' + b)).join(', ') : ''));
}

// nav chip: level ring + XP
export function renderChip() {
  const el = $('#xpChip'); if (!el) return;
  el.innerHTML = `<span class="ring" style="--p:${levelPct()}" aria-hidden="true"><i>${level()}</i></span><span class="xpTxt">${num(P.xp)} XP</span>${streak() ? `<span class="xpStreak" aria-hidden="true">🔥${streak()}</span>` : ''}`;
  el.setAttribute('aria-label', t('xp.chip', { l: level(), xp: P.xp, s: streak() }));
}
// home row: level, streak and every badge (earned or locked, with how to earn it)
export function renderPanel(host) {
  host.innerHTML = `<article class="tile progTile"><p class="lbl">${esc(t('xp.level'))}</p><p class="bigLvl">${level()}</p><div class="xpBar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${levelPct()}" aria-label="${esc(t('xp.toNext'))}"><i style="width:${levelPct()}%"></i></div><p class="small">${esc(t('xp.next', { n: 100 - levelPct() }))}</p><p class="small">🔥 ${esc(t('xp.streak', { n: streak() }))}</p></article>` +
    BADGES.map(([id]) => { const got = P.badges.includes(id); return `<article class="tile badgeTile${got ? ' got' : ''}"><span class="bIcon" aria-hidden="true">${BADGE_ICON[id]}</span><h3>${esc(t('badge.' + id))}</h3><p class="small">${esc(t('badge.' + id + '.how'))}</p><p class="tiny">${esc(t(got ? 'xp.earned' : 'xp.locked'))}</p></article>`; }).join('');
}
