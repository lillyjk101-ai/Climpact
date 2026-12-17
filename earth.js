// Realistic 3D Earth (three.js r128): NASA Blue Marble day surface, NASA Black Marble night lights,
// sun-correct terminator for the selected time, atmosphere, optional illustrative cloud texture,
// gridded forecast layer (Open-Meteo) and animated wind streaks coloured by the active layer.
import { D, gridFrame, gridVal } from './data.js';
import { LAYERS, layerVal } from './scales.js';
import { fetchProgress, clamp } from './util.js';
import { t, cityName } from './i18n.js';

const RAD = Math.PI / 180;
export const JAPAN = { lon: 137.5, lat: 30, dist: 3.5 };
export const CLOSE = { lon: 137.5, lat: 36.2, dist: 1.9 };
const E = { ready: false };
export const earth = E;

export function sunLonLat(date) {
  const n = (date - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const L = (280.46 + .9856474 * n) % 360, g = (357.528 + .9856003 * n) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, eps = 23.439 * RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;
  let lon = (ra / RAD - gmst) % 360; if (lon > 180) lon -= 360; if (lon < -180) lon += 360;
  return [lon, dec / RAD];
}
const xyz = (lon, lat, r = 1) => new THREE.Vector3(r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.sin(lat * RAD), -r * Math.cos(lat * RAD) * Math.sin(lon * RAD));

const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS_EARTH = `uniform sampler2D day; uniform sampler2D night; uniform vec3 sun; uniform vec3 cam;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
 vec3 n=normalize(vN); float d=dot(n,sun);
 vec3 dc=texture2D(day,vUv).rgb; vec3 nc=texture2D(night,vUv).rgb;
 float dm=smoothstep(-.12,.18,d);
 float water=smoothstep(.03,.16,dc.b-max(dc.r,dc.g)*.86);
 vec3 v=normalize(cam-vP); vec3 h=normalize(sun+v);
 float spec=pow(max(dot(n,h),0.),48.)*water*.55*dm;
 vec3 lit=dc*(.10+1.05*max(d,0.))+vec3(1.,.93,.8)*spec;
 vec3 dark=dc*.045+nc*vec3(1.,.82,.55)*1.25;
 vec3 col=mix(dark,lit,dm);
 float fr=pow(1.-max(dot(n,v),0.),3.);
 col+=vec3(.32,.55,.95)*fr*.55*smoothstep(-.3,.4,d);
 col+=vec3(1.,.52,.22)*exp(-pow(d/.045,2.))*.28; // twilight band on the day/night line
 gl_FragColor=vec4(col,1.);
}`;
const FS_CLOUD = `uniform sampler2D tex; uniform vec3 sun; uniform float op; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){ float a=texture2D(tex,vUv).r; float d=dot(normalize(vN),sun); float l=.08+.95*smoothstep(-.15,.35,d);
 gl_FragColor=vec4(vec3(l),smoothstep(.12,.85,a)*op); }`;
const FS_OVER = `uniform sampler2D tex; uniform vec3 sun; uniform float op; uniform float grain; uniform float t; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int k=0;k<5;k++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
void main(){ vec4 c=texture2D(tex,vUv); float d=dot(normalize(vN),sun); float l=.42+.58*smoothstep(-.2,.3,d);
 float a=c.a;
 if(grain>.5){ // illustrative texture: the amount still follows the model value in c.a
  vec2 q=vUv*vec2(180.,90.)+vec2(t*.6,0.); float g=fbm(q+fbm(q*.5));
  a=clamp(a*(.35+1.25*g)-.06,0.,1.); c.rgb=mix(c.rgb,vec3(1.),.25*g); }
 gl_FragColor=vec4(c.rgb*l,a*op); }`;
const VS_ATM = `varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS_ATM = `uniform vec3 sun; uniform vec3 cam; varying vec3 vN; varying vec3 vP;
void main(){ vec3 v=normalize(cam-vP); float i=pow(.72-dot(normalize(vN),v),3.2); float d=dot(normalize(vN),sun);
 vec3 c=mix(vec3(.12,.25,.55),vec3(.45,.75,1.),smoothstep(-.3,.5,d)); gl_FragColor=vec4(c,1.)*i*(.35+.9*smoothstep(-.4,.4,d)); }`;

async function loadTex(url, onP) {
  const blob = await fetchProgress(url, onP, true);
  const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(blob); });
  const tx = new THREE.Texture(img); tx.needsUpdate = true; tx.anisotropy = 8; return tx;
}

export async function initEarth(opt) {
  Object.assign(E, opt); // canvas, labels, state, onPick, onProbe, getTime, getLayer, flags, reduced
  const st = E.state;
  st.innerHTML = `<p>${t('earth.loading')}</p><div class="bar"><i style="width:0%"></i></div>`;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: E.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { st.innerHTML = `<p><b>${t('earth.noWebgl')}</b></p><p class="small">${t('earth.noWebglHelp')}</p>`; return false; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .01, 100);
  const group = new THREE.Group(); scene.add(group);
  const prog = [0, 0, 0]; const tot = [930359, 92512, 384546];
  const upd = () => { const p = prog.reduce((a, b) => a + b) / tot.reduce((a, b) => a + b); const b = st.querySelector('.bar i'); if (b) b.style.width = Math.round(p * 100) + '%'; };
  let day, night, clouds;
  try {
    [day, night, clouds] = await Promise.all(['earth-day.jpg', 'earth-night.jpg', 'earth-clouds.jpg'].map((f, i) => loadTex('assets/earth/' + f, g => { prog[i] = g; upd(); })));
  } catch (e) { st.innerHTML = `<p><b>${t('earth.texErr')}</b></p>`; return false; }
  const U = { day: { value: day }, night: { value: night }, sun: { value: new THREE.Vector3(1, 0, 0) }, cam: { value: new THREE.Vector3() } };
  const geo = new THREE.SphereGeometry(1, 160, 120);
  group.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS_EARTH })));
  // weather layer + wind streak canvases (equirectangular)
  const OW = 2048, OH = 1024;
  const over = document.createElement('canvas'); over.width = OW; over.height = OH;
  const overTx = new THREE.CanvasTexture(over);
  const OU = { tex: { value: overTx }, sun: U.sun, op: { value: 1 }, grain: { value: 0 }, t: { value: 0 } };
  group.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: OU, vertexShader: VS, fragmentShader: FS_OVER, transparent: true, depthWrite: false })).translateX(0));
  group.children[1].scale.setScalar(1.003);
  const CU = { tex: { value: clouds }, sun: U.sun, op: { value: .85 } };
  const cloudMesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: CU, vertexShader: VS, fragmentShader: FS_CLOUD, transparent: true, depthWrite: false }));
  cloudMesh.scale.setScalar(1.012); cloudMesh.renderOrder = 3; group.add(cloudMesh); group.children[1].renderOrder = 1;
  const wind = document.createElement('canvas'); wind.width = 1024; wind.height = 512; const wctx = wind.getContext('2d');
  const windTx = new THREE.CanvasTexture(wind);
  const WU = { tex: { value: windTx }, sun: U.sun, op: { value: 1 }, grain: { value: 0 }, t: { value: 0 } };
  const windMesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: WU, vertexShader: VS, fragmentShader: FS_OVER, transparent: true, depthWrite: false }));
  windMesh.scale.setScalar(1.006); windMesh.renderOrder = 2; group.add(windMesh);
  const AU = { sun: U.sun, cam: U.cam };
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 72), new THREE.ShaderMaterial({ uniforms: AU, vertexShader: VS_ATM, fragmentShader: FS_ATM, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  scene.add(atm);
  // stars
  const sg = new THREE.BufferGeometry(); const sp = new Float32Array(2400 * 3);
  for (let i = 0; i < 2400; i++) { const v = new THREE.Vector3().randomDirection ? new THREE.Vector3().randomDirection() : new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); v.multiplyScalar(30 + Math.random() * 20); sp.set([v.x, v.y, v.z], i * 3); }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbfd4ff, size: .06, transparent: true, opacity: .55 })));

  Object.assign(E, { renderer, scene, cam, group, U, OU, CU, WU, over, overTx, wind, wctx, windTx, cloudMesh, view: { lon: -20, lat: 12, dist: 4.6 }, auto: false, paused: true, anim: null, frameCache: new Map(), ready: true });
  st.innerHTML = '';
  // coastlines (Natural Earth 1:110m world, 1:10m Japan) drawn once onto the layer texture
  fetch('data/land110.geo.json').then(r => r.json()).then(land => {
    const c = document.createElement('canvas'); c.width = OW; c.height = OH; const x = c.getContext('2d');
    const path = d3.geoPath(d3.geoEquirectangular().scale(OW / (2 * Math.PI)).translate([OW / 2, OH / 2]), x);
    x.strokeStyle = 'rgba(235,242,250,.55)'; x.lineWidth = 1.1; x.beginPath(); path(land); x.stroke();
    if (D.jp) { x.strokeStyle = 'rgba(245,248,252,.8)'; x.lineWidth = .9; x.beginPath(); path(D.jp); x.stroke(); }
    E.coast = c; refreshLayer(true);
  }).catch(() => {});
  // ---- markers (HTML buttons for accessibility) ----
  buildMarkers();
  // ---- interaction ----
  const cv = E.canvas; let drag = null, moved = 0;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; moved = 0; E.anim = null; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag = { x: e.clientX, y: e.clientY }; const k = .18 * (E.view.dist - .95); E.view.lon -= dx * k; E.view.lat = clamp(E.view.lat + dy * k, -80, 80); });
  cv.addEventListener('pointerup', e => { if (drag && moved < 5) probe(e); drag = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? .88 : 1.13); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
    if (m) { e.preventDefault(); E.anim = null; E.view.lon += m[0] * (E.view.dist - .95) / 2; E.view.lat = clamp(E.view.lat + m[1], -80, 80); }
    if (e.key === '+' || e.key === '=') zoom(.85); if (e.key === '-') zoom(1.18);
    if (e.key === ' ') { e.preventDefault(); togglePause(); }
  });
  const rs = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
  new ResizeObserver(rs).observe(cv); rs();
  // particles
  initParticles();
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(64, now - last) / 1000; last = now;
    if (E.visible()) frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return true;
}
function zoom(f) { tweenTo({ dist: clamp(E.view.dist * f, 1.25, 6) }, E.reduced() ? 0 : 450); }
export function togglePause(force) { E.paused = force ?? !E.paused; if (!E.paused) E.auto = true; E.onPause?.(E.paused); }
export function tweenTo(to, ms) {
  const from = { ...E.view }; const tgt = { ...from, ...to };
  let dl = ((tgt.lon - from.lon) % 360 + 540) % 360 - 180; tgt.lon = from.lon + dl;
  if (ms <= 0) { Object.assign(E.view, tgt); return; }
  const id = {}; E.anim = id; const t0 = performance.now();
  const st = now => { if (E.anim !== id) return; const k = d3.easeCubicInOut(Math.min(1, (now - t0) / ms)); for (const p of ['lon', 'lat', 'dist']) E.view[p] = from[p] + (tgt[p] - from[p]) * k; if (k < 1) requestAnimationFrame(st); else E.anim = null; };
  requestAnimationFrame(st);
}
export function sunElev(lon, lat, date) { const [sl, sa] = sunLonLat(+date); return Math.asin(Math.max(-1, Math.min(1, xyz(lon, lat).dot(xyz(sl, sa))))) / RAD; }
export function intro() { if (!E.ready) return; E.auto = false; tweenTo(JAPAN, E.reduced() ? 0 : 3200); }
export const zoomIn = () => zoom(.8), zoomOut = () => zoom(1.25);
function probe(e) {
  const r = E.canvas.getBoundingClientRect();
  const m = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  const ray = new THREE.Raycaster(); ray.setFromCamera(m, E.cam);
  const hit = ray.intersectObject(E.group.children[0])[0]; if (!hit) return;
  const p = E.group.worldToLocal(hit.point.clone()).normalize();
  const lat = Math.asin(p.y) / RAD, lon = Math.atan2(-p.z, p.x) / RAD;
  E.onProbe?.(lon, lat);
}
export function buildMarkers() {
  if (!E.labels) return;
  E.labels.innerHTML = '';
  E.markers = D.places.map(p => {
    const b = document.createElement('button'); b.className = 'mk'; b.type = 'button';
    b.innerHTML = `<i aria-hidden="true"></i><span></span>`;
    b.addEventListener('click', () => E.onPick?.(p));
    E.labels.appendChild(b); return { p, b, v: xyz(p.lon, p.lat, 1.01) };
  });
  updateMarkerText();
}
export function updateMarkerText() {
  if (!E.markers) return;
  for (const m of E.markers) { const lbl = E.markerText?.(m.p) || cityName(m.p); m.b.querySelector('span').textContent = lbl; m.b.setAttribute('aria-label', E.markerAria?.(m.p) || lbl); m.b.setAttribute('aria-pressed', m.p === E.selected?.()); }
}
// ---- weather layer raster: small per-frame images (cached for every frame), composed at draw time ----
const JX0 = Math.floor((122 + 180) / 360 * 2048), JX1 = Math.ceil((148 + 180) / 360 * 2048), JY0 = Math.floor((90 - 46) / 180 * 1024), JY1 = Math.ceil((90 - 23) / 180 * 1024);
function paint(w, h, fn, L, edge) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const im = new ImageData(w, h), lut = L.ramp.L;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = fn(i, j); if (!Number.isFinite(v)) continue; const k = L.ramp.lut(v), o = (j * w + i) * 4;
    const a = edge ? Math.min(1, Math.min(i, j, w - 1 - i, h - 1 - j) / edge) : 1;
    im.data[o] = lut[k]; im.data[o + 1] = lut[k + 1]; im.data[o + 2] = lut[k + 2]; im.data[o + 3] = lut[k + 3] * L.alpha * a;
  }
  c.getContext('2d').putImageData(im, 0, 0); return c;
}
function renderFrame(layer, gi) {
  const key = layer + ':' + gi; if (E.frameCache.has(key)) return E.frameCache.get(key);
  const L = LAYERS[layer], G = D.grids.global, J = D.grids.japan, fr = { i: gi, f: 0 };
  const gvG = (f, lo, la) => gridVal(G, f, lo, la, fr);
  const gw = 256, gh = 128;
  const g = paint(gw, gh, (i, j) => layerVal(gvG, layer, -180 + (i + .5) * 360 / gw, Math.max(-82.4, Math.min(82.4, 90 - (j + .5) * 180 / gh))), L);
  let jc = null; const jf = gridFrame(J, G.times[gi]);
  if (jf) { const gvJ = (f, lo, la) => gridVal(J, f, lo, la, jf), w = (JX1 - JX0) >> 1, h = (JY1 - JY0) >> 1;
    jc = paint(w, h, (i, j) => layerVal(gvJ, layer, 122 + (i + .5) * 26 / w, 46 - (j + .5) * 23 / h), L, 7); }
  const out = { g, j: jc }; E.frameCache.set(key, out); if (E.frameCache.size > 400) E.frameCache.delete(E.frameCache.keys().next().value);
  return out;
}
function compose(x, fr, a) { x.globalAlpha = a; x.drawImage(fr.g, 0, 0, 2048, 1024); if (fr.j) x.drawImage(fr.j, JX0, JY0, JX1 - JX0, JY1 - JY0); }
let lastKey = '', pending = false;
export function refreshLayer(force) {
  if (!E.ready) return;
  if (force) lastKey = '';
  if (pending) return; pending = true;
  requestAnimationFrame(() => { pending = false; drawLayer(); });
}
function drawLayer() {
  const G = D.grids.global, fr = gridFrame(G, E.getTime()), layer = E.getLayer();
  const key = layer + (fr ? fr.i + ':' + fr.f.toFixed(2) : 'none') + !!E.coast;
  if (key === lastKey) return; lastKey = key;
  const x = E.over.getContext('2d'); x.clearRect(0, 0, 2048, 1024); x.imageSmoothingEnabled = true;
  if (fr) { compose(x, renderFrame(layer, fr.i), 1); if (fr.f > .01) compose(x, renderFrame(layer, fr.i + 1), fr.f); x.globalAlpha = 1; }
  if (E.coast) x.drawImage(E.coast, 0, 0);
  E.overTx.needsUpdate = true;
  E.noData?.(!fr);
  warm(layer);
}
// pre-render the remaining frames of this layer while the browser is idle, so scrubbing stays smooth
let warmLayer = null;
function warm(layer) {
  if (warmLayer === layer) return; warmLayer = layer; let gi = 0; const n = D.grids.global.times.length - 1;
  const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 30));
  const step = dl => { while (gi < n && warmLayer === layer && dl.timeRemaining() > 4) renderFrame(layer, gi++); if (gi < n && warmLayer === layer) idle(step); };
  idle(step);
}
// ---- wind streaks ----
let P = [];
function initParticles() {
  const n = E.reduced() ? 0 : 3000; P = [];
  for (let i = 0; i < n; i++) P.push(spawn(i < 1200));
}
function spawn(nearJapan) {
  if (nearJapan) return { lon: 118 + Math.random() * 34, lat: 20 + Math.random() * 29, age: Math.random() * 90 | 0, j: true };
  const lat = Math.asin(Math.random() * 2 - 1) / RAD; return { lon: Math.random() * 360 - 180, lat: Math.max(-80, Math.min(80, lat)), age: Math.random() * 90 | 0 };
}
const NB = 16; // colour buckets: one stroke() per bucket instead of one per particle
function stepWind() {
  const x = E.wctx, on = E.flags.particles() && !E.reduced();
  if (!on) { if (!E.windClear) { x.clearRect(0, 0, 1024, 512); E.windTx.needsUpdate = true; E.windClear = true; } return; }
  E.windClear = false;
  x.globalCompositeOperation = 'destination-in'; x.fillStyle = 'rgba(0,0,0,.94)'; x.fillRect(0, 0, 1024, 512); x.globalCompositeOperation = 'source-over';
  const G = D.grids.global, J = D.grids.japan, date = E.getTime(), fr = gridFrame(G, date), jf = gridFrame(J, date);
  if (!fr) { E.windTx.needsUpdate = true; return; }
  const layer = E.getLayer(), mono = layer === 'wind' || layer === 'cloud' || layer === 'precip', L = LAYERS[mono ? 'wind' : layer], lut = L.ramp.L;
  const buckets = Array.from({ length: NB }, () => []);
  const k = .016; // degrees per (m/s) per frame (slow, readable motion)
  for (const p of P) {
    const inJ = jf && p.lon > 122 && p.lon < 148 && p.lat > 23 && p.lat < 46;
    const g = inJ ? J : G, f = inJ ? jf : fr;
    const u = gridVal(g, 'u', p.lon, p.lat, f), v = gridVal(g, 'v', p.lon, p.lat, f);
    if (!Number.isFinite(u) || p.age++ > 220) { Object.assign(p, spawn(p.j)); continue; }
    const nlon = p.lon + u * k / Math.max(.2, Math.cos(p.lat * RAD)), nlat = p.lat + v * k;
    const val = mono ? Math.hypot(u, v) * 3.6 : gridVal(g, L.field, p.lon, p.lat, f);
    const b = Math.max(0, Math.min(NB - 1, Math.floor((val - L.ramp.lo) / (L.ramp.hi - L.ramp.lo) * NB)));
    const X0 = (p.lon + 180) / 360 * 1024, Y0 = (90 - p.lat) / 180 * 512, X1 = (nlon + 180) / 360 * 1024, Y1 = (90 - nlat) / 180 * 512;
    if (Math.abs(X1 - X0) < 20) buckets[b].push(X0, Y0, X1, Y1);
    p.lon = nlon > 180 ? nlon - 360 : nlon < -180 ? nlon + 360 : nlon; p.lat = nlat;
    if (Math.abs(p.lat) > 82) Object.assign(p, spawn(p.j));
  }
  x.lineWidth = .9; x.lineCap = 'round';
  for (let b = 0; b < NB; b++) {
    const a = buckets[b]; if (!a.length) continue;
    if (mono) x.strokeStyle = `rgba(255,255,255,${.5 + .45 * b / NB})`;
    else { const ki = L.ramp.lut(L.ramp.lo + (b + .5) / NB * (L.ramp.hi - L.ramp.lo)); x.strokeStyle = `rgb(${Math.min(255, lut[ki] + 60)},${Math.min(255, lut[ki + 1] + 60)},${Math.min(255, lut[ki + 2] + 60)})`; }
    x.beginPath(); for (let i = 0; i < a.length; i += 4) { x.moveTo(a[i], a[i + 1]); x.lineTo(a[i + 2], a[i + 3]); } x.stroke();
  }
  E.windTx.needsUpdate = true;
}
let fcount = 0, slow = 0;
function frame(dt) {
  // adaptive quality: if frames take too long, thin the wind particles
  if (dt > .05) slow++; else slow = Math.max(0, slow - 1);
  if (slow > 40 && P.length > 800) { P.length = Math.floor(P.length * .6); slow = 0; }
  const v = E.view;
  if (E.auto && !E.paused && !E.anim) v.lon += dt * 4;
  E.group.rotation.set(v.lat * RAD, -(v.lon + 90) * RAD, 0);
  E.cam.position.set(0, 0, v.dist); E.cam.lookAt(0, 0, 0);
  E.group.updateMatrixWorld();
  const [slon, slat] = sunLonLat(+E.getTime());
  E.U.sun.value.copy(xyz(slon, slat).applyMatrix4(new THREE.Matrix4().extractRotation(E.group.matrixWorld)).normalize());
  E.U.cam.value.copy(E.cam.position);
  E.cloudMesh.visible = E.flags.clouds() && E.getLayer() !== 'cloud';
  { const ly = E.getLayer(); E.OU.grain.value = (ly === 'cloud' || ly === 'precip') ? 1 : 0; if (!E.reduced()) E.OU.t.value += dt; }
  refreshLayer();
  if ((fcount++ & 1) === 0 || !E.reduced()) stepWind();
  E.renderer.render(E.scene, E.cam);
  // sun and anti-sun (night side) markers
  { const sm = E._sm || (E._sm = document.getElementById('sunMk')), mm = E._mm || (E._mm = document.getElementById('moonMk'));
    if (sm && mm) { const r0 = E.canvas.getBoundingClientRect(), cd = E.cam.position.clone().normalize();
      for (const [el, lo, la] of [[sm, slon, slat], [mm, slon + 180, -slat]]) {
        const w = xyz(lo, la, 1.04).applyMatrix4(E.group.matrixWorld); if (w.clone().normalize().dot(cd) < .2) { el.style.display = 'none'; continue; }
        const s2 = w.project(E.cam); el.style.display = ''; el.style.left = (s2.x + 1) / 2 * r0.width + 'px'; el.style.top = (1 - s2.y) / 2 * r0.height + 'px'; } } }
  // markers
  if (E.markers) {
    const r = E.canvas.getBoundingClientRect(), camDir = E.cam.position.clone().normalize();
    const shown = [];
    for (const m of E.markers) {
      const w = m.v.clone().applyMatrix4(E.group.matrixWorld); const facing = w.clone().normalize().dot(camDir);
      if (facing < .15) { m.b.style.display = 'none'; continue; }
      const s = w.project(E.cam); const X = (s.x + 1) / 2 * r.width, Y = (1 - s.y) / 2 * r.height;
      m.b.style.display = ''; m.b.style.left = X + 'px'; m.b.style.top = Y + 'px';
      const sel = m.p === E.selected?.();
      const hide = !sel && (E.view.dist > 4.2 || shown.some(q => Math.abs(q[0] - X) < 70 && Math.abs(q[1] - Y) < 18));
      m.b.classList.toggle('hideLbl', hide); if (!hide) shown.push([X, Y]);
    }
  }
}
