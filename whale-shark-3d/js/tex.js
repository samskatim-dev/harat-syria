/* tex.js — procedural PBR textures (map / normal / roughness) made on canvas. Deterministic. */
import * as THREE from 'three';

let _s = 1234567;
export function rnd() { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; }
export function seed(n) { _s = (n >>> 0) || 1; }
export const clamp = (x, a, b) => x < a ? a : (x > b ? b : x);
export const seg = (T, a, b) => clamp((T - a) / (b - a), 0, 1);
export const sm = (T, a, b) => { const x = seg(T, a, b); return x * x * (3 - 2 * x); };
export const mix = (a, b, x) => a + (b - a) * x;

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); return { c, g }; }
function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}
/* tileable value-noise field on a grid */
function noiseField(w, h, cells, octaves = 1) {
  const out = new Float32Array(w * h);
  let amp = 1, tot = 0;
  for (let o = 0; o < octaves; o++) {
    const gw = cells * (1 << o), gh = Math.max(1, Math.round(cells * (h / w)) << o);
    const grid = new Float32Array(gw * gh);
    for (let i = 0; i < grid.length; i++) grid[i] = rnd();
    for (let y = 0; y < h; y++) {
      const fy = y / h * gh, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const fx = x / w * gw, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const a = grid[(y0 % gh) * gw + (x0 % gw)], b = grid[(y0 % gh) * gw + ((x0 + 1) % gw)];
        const c2 = grid[((y0 + 1) % gh) * gw + (x0 % gw)], d = grid[((y0 + 1) % gh) * gw + ((x0 + 1) % gw)];
        out[y * w + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (c2 + (d - c2) * sx) * sy);
      }
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
function heightToNormalCanvas(w, h, hf, strength) {
  const { c, g } = mk(w, h); const img = g.createImageData(w, h), d = img.data;
  const H = (x, y) => hf[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = -(H(x + 1, y) - H(x - 1, y)) * strength;
    const ny = (H(x, y + 1) - H(x, y - 1)) * strength;
    const nz = 1, l = Math.hypot(nx, ny, nz), i = (y * w + x) * 4;
    d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (nz / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}

/* ---------------- wood: planks (floor) or single slab (furniture) ---------------- */
export function woodTex(opt = {}) {
  const size = opt.size || 512, planks = opt.planks || 4, base = opt.base || [122, 68, 36], dark = opt.dark || 0.55;
  seed(opt.seed || 77);
  const { c, g } = mk(size, size);
  const ph = size / planks;
  const hf = new Float32Array(size * size);
  const nf = noiseField(size, size, 6, 3);
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
  for (let p = 0; p < planks; p++) {
    const tint = 0.86 + rnd() * 0.28;
    const y0 = p * ph;
    const grd = g.createLinearGradient(0, y0, 0, y0 + ph);
    const r0 = clamp(base[0] * tint * (0.9 + rnd() * 0.2), 0, 255) | 0;
    grd.addColorStop(0, `rgb(${r0},${(base[1] * tint) | 0},${(base[2] * tint) | 0})`);
    grd.addColorStop(1, `rgb(${(r0 * 0.86) | 0},${(base[1] * tint * 0.86) | 0},${(base[2] * tint * 0.86) | 0})`);
    g.fillStyle = grd; g.fillRect(0, y0, size, ph);
    // grain streaks along X
    for (let k = 0; k < 26; k++) {
      const yy = y0 + 4 + rnd() * (ph - 8); const amp = (rnd() - 0.5) * ph * 0.09;
      g.strokeStyle = rnd() < 0.5 ? `rgba(20,8,2,${0.10 + rnd() * 0.16})` : `rgba(255,205,150,${0.05 + rnd() * 0.10})`;
      g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const yv = yy + Math.sin((x / size) * Math.PI * 2 * (1 + k % 3) + k) * amp * 0.3 + (rnd() - 0.5) * 1.2;
        if (x === 0) g.moveTo(x, yv); else g.lineTo(x, yv);
      }
      g.stroke();
    }
    // plank gap
    g.fillStyle = 'rgba(10,4,0,0.85)'; g.fillRect(0, y0, size, 2.5);
    g.fillStyle = 'rgba(255,220,180,0.10)'; g.fillRect(0, y0 + 3, size, 2);
    // vertical butt joint (staggered)
    const jx = ((p * 0.37 + 0.2) % 1) * size; g.fillStyle = 'rgba(10,4,0,0.6)'; g.fillRect(jx, y0, 2, ph);
  }
  // height field: grain + gaps
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const py = y % ph; let v = 0.5 + (nf[y * size + x] - 0.5) * 0.8;
    if (py < 3) v -= 0.45;
    hf[y * size + x] = v;
  }
  // roughness map: grain variation
  const rg = mk(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = clamp(0.42 + (nf[y * size + x] - 0.5) * 0.5 + (rnd() - 0.5) * 0.06, 0.18, 0.9) * 255;
    rg.g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; rg.g.fillRect(x, y, 1, 1);
  }
  return { map: toTex(c), normalMap: toTex(heightToNormalCanvas(size, size, hf, 2.2), false), roughnessMap: toTex(rg.c, false) };
}

/* ---------------- plaster wall ---------------- */
export function plasterTex(opt = {}) {
  const size = 512, col = opt.color || [232, 214, 183];
  seed(opt.seed || 9);
  const { c, g } = mk(size, size);
  const img = g.createImageData(size, size), d = img.data;
  const n1 = noiseField(size, size, 3, 4), n2 = noiseField(size, size, 40, 1);
  for (let i = 0; i < size * size; i++) {
    const v = 0.92 + (n1[i] - 0.5) * 0.16 + (n2[i] - 0.5) * 0.06;
    d[i * 4] = clamp(col[0] * v, 0, 255); d[i * 4 + 1] = clamp(col[1] * v, 0, 255); d[i * 4 + 2] = clamp(col[2] * v, 0, 255); d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { map: toTex(c), normalMap: toTex(heightToNormalCanvas(size, size, n2, 1.1), false), roughness: 0.92 };
}

/* ---------------- woven fabric ---------------- */
export function fabricTex(opt = {}) {
  const size = 256, col = opt.color || [47, 125, 122], weave = opt.weave || 6;
  seed(opt.seed || 31);
  const { c, g } = mk(size, size);
  const img = g.createImageData(size, size), d = img.data;
  const hf = new Float32Array(size * size);
  const n = noiseField(size, size, 4, 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wv = 0.5 + 0.5 * Math.sin(x / size * Math.PI * 2 * weave) * Math.sin(y / size * Math.PI * 2 * weave);
    const h = wv * 0.55 + n[y * size + x] * 0.45; hf[y * size + x] = h;
    const v = 0.72 + 0.38 * h, i = (y * size + x) * 4;
    d[i] = clamp(col[0] * v, 0, 255); d[i + 1] = clamp(col[1] * v, 0, 255); d[i + 2] = clamp(col[2] * v, 0, 255); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { map: toTex(c), normalMap: toTex(heightToNormalCanvas(size, size, hf, 1.6), false), roughness: 0.95 };
}

/* ---------------- fish (clownfish) ---------------- */
export function fishTex() {
  const w = 256, h = 128; const { c, g } = mk(w, h);
  g.fillStyle = '#f07818'; g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, 'rgba(255,160,60,0.55)'); grd.addColorStop(0.55, 'rgba(240,110,20,0)'); grd.addColorStop(1, 'rgba(120,40,0,0.35)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fbf7ee';
  for (const [x0, ww] of [[46, 20], [118, 26], [190, 16]]) {
    g.beginPath(); g.moveTo(x0, 0); g.bezierCurveTo(x0 - 10, h * 0.35, x0 - 10, h * 0.65, x0, h); g.lineTo(x0 + ww, h);
    g.bezierCurveTo(x0 + ww + 10, h * 0.65, x0 + ww + 10, h * 0.35, x0 + ww, 0); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,20,10,0.85)'; g.lineWidth = 3; g.stroke();
  }
  const t = toTex(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/* ---------------- gravel / sand bed ---------------- */
export function gravelTex() {
  const size = 256; seed(5); const { c, g } = mk(size, size);
  g.fillStyle = '#c9b58a'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size, y = rnd() * size, r = 1 + rnd() * 3.2, h = 0.5 + rnd() * 0.5;
    const col = [[214, 190, 140], [180, 150, 105], [235, 220, 190], [150, 130, 100], [205, 175, 130]][(rnd() * 5) | 0];
    g.fillStyle = `rgb(${(col[0] * h) | 0},${(col[1] * h) | 0},${(col[2] * h) | 0})`;
    g.beginPath(); g.ellipse(x, y, r, r * (0.6 + rnd() * 0.6), rnd() * 3, 0, 6.3); g.fill();
  }
  return { map: toTex(c), roughness: 0.9 };
}

/* ---------------- framed painting ---------------- */
export function paintingTex() {
  const w = 256, h = 192; const { c, g } = mk(w, h);
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#2a9aa8'); grd.addColorStop(0.55, '#1f7f8c'); grd.addColorStop(1, '#145b66');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,220,150,0.55)'; g.beginPath(); g.arc(w * 0.72, h * 0.32, 26, 0, 6.3); g.fill();
  g.fillStyle = 'rgba(12,40,48,0.65)'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.72); g.quadraticCurveTo(w * 0.3, h * 0.5, w * 0.62, h * 0.84); g.lineTo(w, h * 0.7); g.lineTo(w, h); g.closePath(); g.fill();
  const t = toTex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/* ---------------- whale shark skin (tileable over lathe UV: u around body, v along length) ---------------- */
export function whaleSkinTex() {
  const w = 512, h = 1024; seed(404); const { c, g } = mk(w, h);
  const grd = g.createLinearGradient(0, 0, w, 0); // u = around: 0..0.25 back(top), 0.5 belly, 0.75 back
  grd.addColorStop(0.0, '#2c5d78'); grd.addColorStop(0.2, '#1f4a63'); grd.addColorStop(0.5, '#e9eef0'); grd.addColorStop(0.8, '#1f4a63'); grd.addColorStop(1.0, '#2c5d78');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  // vertical lighter belly stripes
  g.globalAlpha = 0.5; g.strokeStyle = '#b9c6cc'; g.lineWidth = 2;
  for (let y = 40; y < h; y += 26) { g.beginPath(); g.moveTo(w * 0.4, y); g.lineTo(w * 0.6, y); g.stroke(); }
  g.globalAlpha = 1;
  // white spots on the back half (u in [0,0.3] and [0.7,1])
  for (let i = 0; i < 260; i++) {
    let u = rnd(); if (u > 0.28 && u < 0.72) u = rnd() < 0.5 ? rnd() * 0.28 : 0.72 + rnd() * 0.28;
    const x = u * w, y = rnd() * h, r = 3 + rnd() * 7;
    g.fillStyle = `rgba(235,245,250,${0.55 + rnd() * 0.4})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 6.3); g.fill();
  }
  const t = toTex(c); return t;
}

/* ---------------- ocean / sky gradient for scene B background ---------------- */
export function gradientTex(stops, w = 16, h = 256) {
  const { c, g } = mk(w, h); const grd = g.createLinearGradient(0, 0, 0, h);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd; g.fillRect(0, 0, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
