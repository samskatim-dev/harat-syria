export const W = 1080, H = 1920;
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const remap = (t, a, b) => clamp01((t - a) / (b - a));
export const easeOutExpo = x => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
export const easeInCubic = x => x * x * x;
export const easeInOutCubic = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function initStage(n = 16) {
  const dots = [];
  const el = document.getElementById('particles');
  if (el) {
    const r = rng(7);
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'pt';
      const s = 4 + r() * 9;
      d.style.width = s + 'px'; d.style.height = s + 'px';
      const x = 80 + r() * 920, y = r() * H;
      d.style.left = x + 'px'; d.style.top = y + 'px';
      el.appendChild(d);
      dots.push({ el: d, x, y, v: 14 + r() * 36, ph: r() * 6.28, sw: 0.6 + r() * 1.4 });
    }
  }
  return { dots };
}
export function updateParticles(dots, t) {
  for (const d of dots) {
    let y = d.y - t * d.v;
    y = ((y % 2000) + 2000) % 2000 - 40;
    d.el.style.transform = 'translate(' + (Math.sin(t * d.sw + d.ph) * 18).toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
    const o = 0.18 + 0.55 * Math.pow(Math.sin(t * d.sw * 1.4 + d.ph) * 0.5 + 0.5, 2);
    d.el.style.opacity = o.toFixed(3);
  }
}
export function expose(seek) {
  window.__seek = seek;
  window.__bench = function (n) {
    n = n || 90;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) seek((i / 30) % 5.5);
    return (performance.now() - t0) / n;
  };
  window.__ready = true;
}
