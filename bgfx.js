// Decorative background behind every page: a softly blurred photo of the selected place and a
// light layer of drifting particles chosen from the forecast (light motes, stars, rain, snow, mist).
// Purely illustrative; it never encodes data. Off with reduced motion, simplified view or high contrast.
let cv, x, W = 0, H = 0, P = [], mode = 'clear', raf = 0, last = 0, opts = { reduced: () => false, off: () => false };
const R = Math.random;
export function initBg(canvas, o) {
  cv = canvas; x = cv.getContext('2d'); Object.assign(opts, o);
  const rs = () => { const d = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); seed(); };
  addEventListener('resize', rs); rs(); kick();
  document.addEventListener('visibilitychange', kick);
}
function seed() {
  const n = Math.round(Math.min(70, W * H / 20000));
  P = Array.from({ length: n }, () => ({ x: R() * W, y: R() * H, z: .25 + R() * .75, ph: R() * 6.28, r: R() }));
}
export function setBg(m, photo) {
  mode = m || 'clear';
  const el = document.getElementById('bgPh'); if (el && photo) el.style.backgroundImage = `url("${photo}")`;
  kick();
}
function kick() { if (!raf && cv) raf = requestAnimationFrame(draw); }
function draw(t) {
  raf = 0; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
  x.clearRect(0, 0, W, H);
  if (opts.off() || opts.reduced() || document.hidden) return;
  const sy = scrollY * .15; // slight parallax
  for (const p of P) {
    if (mode === 'rain' || mode === 'thunder') {
      p.y += (260 + p.z * 380) * dt; p.x += 40 * dt * p.z; if (p.y > H + 20) { p.y = -20; p.x = R() * W; }
      x.strokeStyle = `rgba(190,215,240,${.08 + p.z * .16})`; x.lineWidth = .6 + p.z; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - 3 * p.z, p.y - 10 - p.z * 14); x.stroke();
    } else if (mode === 'snow') {
      p.y += (14 + p.z * 34) * dt; p.x += Math.sin(t * .0008 + p.ph) * .3; if (p.y > H + 6) { p.y = -6; p.x = R() * W; }
      x.fillStyle = `rgba(255,255,255,${.25 + p.z * .5})`; x.beginPath(); x.arc(p.x, p.y, .8 + p.z * 2.2, 0, 7); x.fill();
    } else if (mode === 'night') {
      const tw = .35 + .65 * Math.abs(Math.sin(t * .0006 * (.4 + p.r) + p.ph));
      const y = ((p.y - sy) % H + H) % H;
      x.fillStyle = `rgba(220,230,255,${tw * (.15 + p.z * .45)})`; x.beginPath(); x.arc(p.x, y, .5 + p.z * 1.1, 0, 7); x.fill();
    } else if (mode === 'fog' || mode === 'cloudy') {
      p.x += (6 + p.z * 10) * dt; if (p.x > W + 200) p.x = -200;
      const y = ((p.y - sy) % H + H) % H, r = 60 + p.z * 140, g = x.createRadialGradient(p.x, y, 0, p.x, y, r);
      g.addColorStop(0, `rgba(210,220,232,${.018 + p.z * .03})`); g.addColorStop(1, 'rgba(210,220,232,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x, y, r, 0, 7); x.fill();
    } else { // clear day: warm motes of light rising slowly
      p.y -= (6 + p.z * 14) * dt; p.x += Math.sin(t * .0005 + p.ph) * .2; if (p.y < -10) { p.y = H + 10; p.x = R() * W; }
      const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 2 + p.z * 5); g.addColorStop(0, `rgba(255,214,150,${.25 + p.z * .4})`); g.addColorStop(1, 'rgba(255,214,150,0)');
      x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, 2 + p.z * 5, 0, 7); x.fill();
    }
  }
  raf = requestAnimationFrame(draw);
}
