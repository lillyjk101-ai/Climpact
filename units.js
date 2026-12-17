// Unit conversion is display-only: data stays in °C, km/h and mm.
import { num, t } from './i18n.js';
export const U = { temp: 'c', wind: 'kmh', precip: 'mm' };
export const setUnits = s => Object.assign(U, s);
export const tempV = c => U.temp === 'f' ? c * 9 / 5 + 32 : c;
export const windV = k => U.wind === 'mph' ? k / 1.609344 : U.wind === 'ms' ? k / 3.6 : k;
export const precipV = m => U.precip === 'in' ? m / 25.4 : m;
export const tempU = () => U.temp === 'f' ? '°F' : '°C';
export const windU = () => ({ kmh: 'km/h', mph: 'mph', ms: 'm/s' })[U.wind];
export const precipU = () => U.precip === 'in' ? 'in' : 'mm';
export const fT = (c, d = 0) => c == null ? '—' : num(tempV(c), d) + tempU();
export const fTn = (c, d = 0) => c == null ? '—' : num(tempV(c), d) + '°';
export const fW = (k, d = 0) => k == null ? '—' : num(windV(k), U.wind === 'ms' ? 1 : d) + ' ' + windU();
export const fP = (m, d = 1) => m == null ? '—' : num(precipV(m), U.precip === 'in' ? 2 : d) + ' ' + precipU();
export const fPct = p => p == null ? '—' : num(p) + '%';
export const fHpa = p => p == null ? '—' : num(p) + ' hPa';
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compass = d => t('dir.' + DIRS[Math.round((((d % 360) + 360) % 360) / 22.5) % 16]);
export const compassKey = d => DIRS[Math.round((((d % 360) + 360) % 360) / 22.5) % 16];
