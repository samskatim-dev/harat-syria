/* ريال مدريد × برشلونة ٢٠٢٧ — موشن جرافيك فخم (Canvas 2D، 1080×1920، 9:16، 30fps، 88ث)
   ١٣ مقارنة لاعب/لاعب: بطاقات لاعبين مرسومة بالكود، شعارات vector، أشرطة إحصائيات متحركة،
   كشف الفائز، انتقالات شرائح، جزيئات ذهبية، اهتزاز كاميرا، حبيبات فيلم. deterministic: window.__seek(t) */
const W = 1080, H = 1920, S = 2, DW = 540, DH = 960;
const FPS = 30, DUR = window.MD_DUR || 88.0;
const PAIRS = window.MD_PAIRS || [];
const INTRO = window.MD_INTRO || [0, 4.6];
const PAIR0 = window.MD_PAIR0 || 4.6, PAIRLEN = window.MD_PAIRLEN || 5.82;
const OUTRO = window.MD_OUTRO || [80.26, 88.0];

// ------------------------------------------------------------------ media (real crests + player photos, loaded before ready)
const MEDIA_BASE = 'media/';
const IMG = {};            // id -> loaded Image (crests: rm / fcb, players: <pair>_a / <pair>_b)
const mediaFailed = [];
let mediaWanted = 0;
function loadMedia() {
  const ids = ['rm', 'fcb'];
  for (const pr of PAIRS) { for (const sd of ['a', 'b']) { const pl = pr[sd]; if (pl && pl.id && ids.indexOf(pl.id) < 0) ids.push(pl.id); } }
  mediaWanted = ids.length;
  const jobs = ids.map(id => new Promise(res => {
    const im = new Image();
    im.onload = () => { if (im.naturalWidth > 0) IMG[id] = im; else mediaFailed.push(id); res(); };
    im.onerror = () => { mediaFailed.push(id); res(); };
    im.src = MEDIA_BASE + id + '.webp?v=3';
  }));
  return Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 12000))]);
}

const errors = [];
window.addEventListener('error', e => errors.push(String(e.message || e)));
window.addEventListener('unhandledrejection', e => errors.push('rejection: ' + String(e.reason)));
window.__ERR = errors; window.__ready = false;

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const loadEl = document.getElementById('load'), tmEl = document.getElementById('tm'), slEl = document.getElementById('t'), ppEl = document.getElementById('pp');

const C = {
  ink: '#05080F', navy: '#0A1124', navy2: '#111B36', panel: '#0E1730',
  gold: '#E8C15A', goldD: '#A97B22', goldL: '#FFEFB8', goldW: '#FFF7DC',
  rm: '#F6F2E7', rmD: '#D9D2BD', rmInk: '#0D1B3E', rmBlue: '#1B3F8F',
  fcbB: '#0B2A6B', fcbG: '#7C1230', fcbInk: '#0A1330',
  white: '#FFFFFF', cream: '#FFF6DE', dim: '#8A93A8'
};
let g = ctx;

// ------------------------------------------------------------------ basics
const clamp = (x, a, b) => x < a ? a : (x > b ? b : x);
const seg = (T, a, b) => clamp((T - a) / (b - a), 0, 1);
const sm = (T, a, b) => { const x = seg(T, a, b); return x * x * (3 - 2 * x); };
const mix = (a, b, x) => a + (b - a) * x;
const eo = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const eo4 = x => 1 - Math.pow(1 - clamp(x, 0, 1), 4);
const ei = x => Math.pow(clamp(x, 0, 1), 3);
const eio = x => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eob = x => { x = clamp(x, 0, 1); const c = 1.70158 + 1; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const pop = (T, t0, d) => T < t0 ? 0 : clamp((T - t0) / (d || 0.35), 0, 1);
let _sd = 20261230;
function rnd() { _sd = (_sd * 1664525 + 1013904223) >>> 0; return _sd / 4294967296; }
function seed(n) { _sd = (n * 2654435761) >>> 0; }
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function rgba(h, a) { const p = hex(h); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; }
function shade(h, k) { // k<0 darker, k>0 lighter
  const p = hex(h); const f = v => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255));
  return `rgb(${f(p[0])},${f(p[1])},${f(p[2])})`;
}
function mixc(a, b, x) { const A = hex(a), B = hex(b); return `rgb(${Math.round(mix(A[0], B[0], x))},${Math.round(mix(A[1], B[1], x))},${Math.round(mix(A[2], B[2], x))})`; }
function resetG() { g = ctx; ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; ctx.shadowOffsetY = 0; ctx.setLineDash([]); ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }

// ------------------------------------------------------------------ shapes (logical 540×960)
function rr(x, y, w, h, r, fill, stroke, lw) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke && lw !== 0) { g.lineWidth = lw || 3; g.strokeStyle = stroke; g.stroke(); }
}
function circ(x, y, r, fill, stroke, lw) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke && lw !== 0) { g.lineWidth = lw || 3; g.strokeStyle = stroke; g.stroke(); } }
function ell(x, y, rx, ry, fill, stroke, lw, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, 6.2832); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke && lw !== 0) { g.lineWidth = lw || 3; g.strokeStyle = stroke; g.stroke(); } }
function line(x1, y1, x2, y2, lw, col, dash) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
  g.lineWidth = lw || 3; g.strokeStyle = col || '#fff'; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]);
}
function poly(pts, fill, stroke, lw) {
  g.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
  g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.lineWidth = lw || 2; g.strokeStyle = stroke; g.stroke(); }
}
function txt(s, x, y, size, fill, align, weight, stroke, lw, maxW) {
  g.save();
  g.font = `${weight || 900} ${size}px Cairo, "Noto Kufi Arabic", Tahoma, Arial, sans-serif`;
  g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (stroke) { g.lineWidth = lw || size * 0.18; g.strokeStyle = stroke; g.strokeText(s, x, y, maxW); }
  g.fillStyle = fill || '#fff'; g.fillText(s, x, y, maxW);
  g.restore();
}
function fitFont(s, maxW, start, weight) {
  let size = start;
  do { g.font = `${weight || 900} ${size}px Cairo, "Noto Kufi Arabic", Tahoma, Arial, sans-serif`; if (g.measureText(s).width <= maxW) break; size -= 1; } while (size > 10);
  return size;
}
function glow(x, y, r, c, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  gr.addColorStop(0, rgba(c, a == null ? 0.55 : a)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
}
function vgrad(x, y0, y1, stops) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const s of stops) gr.addColorStop(s[0], s[1]);
  g.fillStyle = gr; g.fillRect(x, y0, DW, y1 - y0);
}
function shadowOn(blur, dy, col) { g.shadowColor = col || 'rgba(0,0,0,0.5)'; g.shadowBlur = blur || 16; g.shadowOffsetY = dy == null ? 7 : dy; }
function shadowOff() { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; }

// ------------------------------------------------------------------ film grain (pre-rendered tile)
let grainCv = null;
function makeGrain() {
  const s = 128; grainCv = document.createElement('canvas'); grainCv.width = s; grainCv.height = s;
  const gx = grainCv.getContext('2d'); const id = gx.createImageData(s, s);
  let sd = 12345; for (let i = 0; i < s * s; i++) { sd = (sd * 1664525 + 1013904223) >>> 0; const v = 90 + (sd >>> 24) % 90; id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  gx.putImageData(id, 0, 0);
}
function drawGrain(T, a) {
  if (!grainCv) makeGrain();
  const ox = (Math.floor(T * 30) * 37) % 128, oy = (Math.floor(T * 30) * 53) % 128;
  g.save(); g.globalAlpha = a == null ? 0.06 : a; g.globalCompositeOperation = 'overlay';
  for (let y = -oy; y < DH; y += 128) for (let x = -ox; x < DW; x += 128) g.drawImage(grainCv, x, y);
  g.restore();
}
function bgDark(T, accentLeft, accentRight) {
  vgrad(0, 0, DH, [[0, '#060A15'], [0.5, '#0A1024'], [1, '#05080F']]);
  // floodlight beams from top corners
  const sw = 0.5 + 0.5 * Math.sin(T * 0.55);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a = 0.05 + 0.02 * Math.sin(T * 0.7 + i);
    g.fillStyle = rgba(i < 2 ? accentLeft : accentRight, a);
    g.beginPath();
    const x0 = i < 2 ? -40 + i * 60 : DW + 40 - (i - 2) * 60;
    g.moveTo(x0, -10); g.lineTo(x0 + (i < 2 ? -120 : 120), -10); g.lineTo(DW / 2 + (i < 2 ? 90 : -90) + (sw - 0.5) * 80, DH * 0.72); g.lineTo(DW / 2 + (i < 2 ? 20 : -20), DH * 0.72); g.closePath(); g.fill();
  }
  g.restore();
  // crowd bokeh dots
  seed(777); g.save();
  for (let i = 0; i < 90; i++) {
    const x = rnd() * DW, y = rnd() * DH * 0.6, r = 1 + rnd() * 2.4;
    g.globalAlpha = 0.05 + 0.08 * rnd() + 0.03 * Math.sin(T * 2 + i);
    circ(x, y, r, i % 3 === 0 ? C.gold : '#9FB4DA');
  }
  g.restore();
  // vignette
  const vg = g.createRadialGradient(DW / 2, DH * 0.45, DH * 0.25, DW / 2, DH * 0.5, DH * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)');
  g.fillStyle = vg; g.fillRect(0, 0, DW, DH);
  drawGrain(T, 0.055);
}

// ------------------------------------------------------------------ crests (vector, drawn at origin)
function crestRMVector(s, k) {
  if (k <= 0) return;
  g.save(); g.scale(s * eob(k), s * eob(k)); g.globalAlpha = clamp(k * 1.6, 0, 1);
  shadowOn(10, 3, 'rgba(0,0,0,0.45)');
  circ(0, 0, 50, '#FFFFFF'); shadowOff();
  // inner rings
  circ(0, 0, 46, null, C.gold, 3); circ(0, 0, 41, null, C.goldD, 1.4);
  // monogram MCF in club blue
  g.save(); g.fillStyle = '#12307A'; g.font = '900 27px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('M', -13, -12); g.fillText('C', 6, -10); g.fillText('F', 15, 10);
  g.restore();
  // gold edge ring
  circ(0, 0, 48, null, C.gold, 4.5);
  // crown
  g.save(); g.translate(0, -58);
  poly([[-26, 8], [-32, -12], [-16, -2], [-8, -20], [0, -6], [8, -20], [16, -2], [32, -12], [26, 8]], C.gold, C.goldD, 1.5);
  circ(-32, -12, 3, C.goldL); circ(0, -21, 3, C.goldL); circ(32, -12, 3, C.goldL);
  rr(-27, 6, 54, 9, 3, C.goldD);
  circ(0, -27, 5, C.gold, C.goldD, 1.2);
  circ(-10, 11, 2.2, '#C62828'); circ(0, 11, 2.2, '#1B3F8F'); circ(10, 11, 2.2, '#C62828');
  g.restore();
  g.restore();
}
function crestFCBVector(s, k) {
  if (k <= 0) return;
  g.save(); g.scale(s * eob(k), s * eob(k)); g.globalAlpha = clamp(k * 1.6, 0, 1);
  const Wd = 92, Hd = 106, top = -56;
  // shield path
  function shieldPath() {
    g.beginPath();
    g.moveTo(-Wd / 2, top); g.lineTo(Wd / 2, top); g.lineTo(Wd / 2, top + 56);
    g.bezierCurveTo(Wd / 2, top + 82, 18, top + 96, 0, top + 104);
    g.bezierCurveTo(-18, top + 96, -Wd / 2, top + 82, -Wd / 2, top + 56);
    g.closePath();
  }
  shadowOn(10, 3, 'rgba(0,0,0,0.45)'); shieldPath(); g.fillStyle = '#F2C230'; g.fill(); shadowOff();
  g.save(); shieldPath(); g.clip();
  // top-left: St George cross
  rr(-46, top + 4, 44, 34, 0, '#F5EFE0');
  g.fillStyle = '#C62828'; g.fillRect(-30, top + 4, 10, 34); g.fillRect(-46, top + 16, 44, 10);
  // top-right: Catalan stripes
  rr(0, top + 4, 44, 34, 0, '#F2C230');
  g.fillStyle = '#C62828'; for (let i = 0; i < 4; i++) g.fillRect(4 + i * 11, top + 4, 5, 34);
  // middle FCB band
  rr(-46, top + 40, 92, 18, 0, '#E8C15A');
  g.fillStyle = '#1A1A1A'; g.font = '900 15px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('F C B', 0, top + 50);
  // bottom blaugrana stripes
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#7C1230' : '#0B2A6B'; g.fillRect(-46 + i * 16, top + 58, 16, 52); }
  // golden ball
  circ(0, top + 74, 17, '#F2C230', '#7a5a10', 1.5);
  g.strokeStyle = '#7a5a10'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, top + 74, 8, 0, 6.2832); g.stroke();
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.beginPath(); g.moveTo(0 + Math.cos(a) * 8, top + 74 + Math.sin(a) * 8); g.lineTo(Math.cos(a) * 17, top + 74 + Math.sin(a) * 17); g.stroke(); }
  g.restore();
  shieldPath(); g.lineWidth = 5; g.strokeStyle = '#E8C15A'; g.stroke();
  g.restore();
}

// ------------------------------------------------------------------ real crests (image, vector fallback)
function drawCrestImage(side, s, k) {
  const im = IMG[side];
  if (!im || !im.naturalWidth) return false;
  const isRM = side === 'rm';
  const e = eob(k);
  const Hh = (isRM ? 132 : 112) * s * e;
  const Wh = Hh * (im.naturalWidth / im.naturalHeight);
  const bottom = (isRM ? 50 : 48) * s;
  g.save();
  g.globalAlpha = clamp(k * 1.6, 0, 1);
  shadowOn(12, 3, 'rgba(0,0,0,0.5)');
  g.drawImage(im, -Wh / 2, bottom - Hh, Wh, Hh);
  shadowOff();
  g.restore();
  return true;
}
function crestRM(s, k) { if (k <= 0) return; if (!(IMG.rm && drawCrestImage('rm', s, k))) crestRMVector(s, k); }
function crestFCB(s, k) { if (k <= 0) return; if (!(IMG.fcb && drawCrestImage('fcb', s, k))) crestFCBVector(s, k); }

// ------------------------------------------------------------------ photo medallion (real photo inside card)
function drawMedallion(p, w, h, isRM, opt) {
  const im = IMG[p.id];
  const T = opt.T || 0;
  const cx = 0, cy = 184 * (h / 472);
  const R = 86 * (w / 214);
  const pin = clamp(opt.pin == null ? 1 : opt.pin, 0, 1);
  const pe = eo(pin);
  const ph = opt.ph || 0;
  // halo + backdrop disc
  glow(cx, cy, R * 1.7, isRM ? '#C9A227' : '#E8C15A', 0.18 + 0.05 * Math.sin(T * 4 + ph));
  circ(cx, cy, R, isRM ? 'rgba(13,27,62,0.16)' : 'rgba(6,10,26,0.34)');
  // photo (cover fit in circle), entry zoom-out + slow parallax drift
  g.save();
  g.beginPath(); g.arc(cx, cy, R - 3.2, 0, 6.2832); g.clip();
  const D = (R - 3.2) * 2;
  const zoom = 1.28 - 0.28 * pe;
  const dx = Math.sin(T * 0.85 + ph) * 2.4;
  const dy = Math.cos(T * 0.65 + ph) * 1.8 - (1 - pe) * 10;
  const sc0 = Math.max(D / im.naturalWidth, D / im.naturalHeight) * zoom;
  const dw = im.naturalWidth * sc0, dh = im.naturalHeight * sc0;
  g.globalAlpha = clamp(pe * 1.5 + 0.15, 0, 1);
  g.drawImage(im, cx + dx - dw / 2, cy + dy - dh / 2, dw, dh);
  g.globalAlpha = 1;
  // vignette + warm top light inside the frame
  const vg = g.createRadialGradient(cx, cy - R * 0.12, R * 0.34, cx, cy, R);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.78, 'rgba(0,0,0,0.12)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = vg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  const hl = g.createLinearGradient(cx - R, cy - R, cx + R * 0.4, cy + R * 0.4);
  hl.addColorStop(0, 'rgba(255,244,214,0.22)'); hl.addColorStop(0.4, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  g.restore();
  // gold rings (sweep in on entry)
  g.save();
  g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + 6.2832 * pe);
  g.lineWidth = 4.6; g.strokeStyle = opt.win === 1 ? C.goldL : C.gold;
  if (opt.win === 1) shadowOn(14, 0, 'rgba(232,193,90,0.95)');
  g.stroke(); shadowOff();
  g.beginPath(); g.arc(cx, cy, R - 5.4, 0, 6.2832); g.lineWidth = 1.3; g.strokeStyle = rgba(C.goldL, 0.5 * pe); g.stroke();
  g.beginPath(); g.arc(cx, cy, R + 4.8, 0, 6.2832); g.lineWidth = 1.1; g.strokeStyle = rgba(C.gold, 0.32 * pe); g.stroke();
  g.restore();
}

// ------------------------------------------------------------------ player portrait (local coords: head centre 0,0)
function drawPortrait(p, blinkPhase) {
  const skin = p.skin || '#e6b48c', skinD = shade(skin, -0.16), skinL = shade(skin, 0.10);
  const hc = p.hc || '#1a1410';
  const isCoach = p.kit === 'coach';
  // ----- torso (clip handled by card)
  g.save();
  if (isCoach) {
    // suit
    g.beginPath(); g.moveTo(-128, 270); g.lineTo(-110, 118); g.quadraticCurveTo(-84, 84, -34, 70); g.lineTo(34, 70); g.quadraticCurveTo(84, 84, 110, 118); g.lineTo(128, 270); g.closePath();
    const gr = g.createLinearGradient(0, 70, 0, 270); gr.addColorStop(0, shade(p.suit || '#141a2e', 0.12)); gr.addColorStop(1, p.suit || '#141a2e');
    g.fillStyle = gr; g.fill();
    // shirt V + tie
    poly([[-26, 70], [26, 70], [6, 150], [-6, 150]], '#F2F0EA');
    poly([[-7, 86], [7, 86], [11, 160], [0, 180], [-11, 160]], p.tie || '#7C1230');
    poly([[-30, 70], [-6, 152], [-44, 120]], shade(p.suit || '#141a2e', -0.15));
    poly([[30, 70], [6, 152], [44, 120]], shade(p.suit || '#141a2e', -0.15));
  } else {
    // neck
    rr(-19, 22, 38, 58, 12, skinD);
    // jersey
    g.beginPath(); g.moveTo(-120, 270); g.quadraticCurveTo(-122, 150, -98, 104); g.quadraticCurveTo(-66, 78, -28, 66); g.lineTo(28, 66); g.quadraticCurveTo(66, 78, 98, 104); g.quadraticCurveTo(122, 150, 120, 270); g.closePath();
    g.save(); g.clip();
    if (p.kit === 'rm') {
      const gr = g.createLinearGradient(0, 66, 0, 270); gr.addColorStop(0, '#FCFAF3'); gr.addColorStop(1, '#E4DDC8');
      g.fillStyle = gr; g.fillRect(-130, 60, 260, 220);
      g.strokeStyle = rgba('#C9A227', 0.55); g.lineWidth = 3;
      g.beginPath(); g.moveTo(-98, 104); g.quadraticCurveTo(-70, 80, -34, 68); g.stroke();
      g.beginPath(); g.moveTo(98, 104); g.quadraticCurveTo(70, 80, 34, 68); g.stroke();
    } else {
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#7C1230' : '#0B2A6B'; g.fillRect(-130 + i * 22, 60, 22, 220); }
      const gr = g.createLinearGradient(0, 60, 0, 270); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
      g.fillStyle = gr; g.fillRect(-130, 60, 260, 220);
    }
    // collar
    g.beginPath(); g.moveTo(-30, 66); g.quadraticCurveTo(0, 92, 30, 66); g.lineWidth = 6; g.strokeStyle = p.kit === 'rm' ? '#C9A227' : '#E8C15A'; g.stroke();
    g.restore();
    // number on chest
    if (p.num) {
      g.save(); g.font = '900 64px Cairo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = p.kit === 'rm' ? '#0D1B3E' : '#F5D36B';
      g.globalAlpha = 0.92; g.fillText(p.num, 0, 178); g.restore();
    }
  }
  g.restore();
  // ----- head
  // ears
  ell(-47, 8, 9, 14, skinD); ell(47, 8, 9, 14, skinD);
  // face
  const fg = g.createRadialGradient(-12, -14, 6, 0, 0, 70); fg.addColorStop(0, skinL); fg.addColorStop(0.65, skin); fg.addColorStop(1, skinD);
  g.beginPath(); g.ellipse(0, 0, 46, 56, 0, 0, 6.2832); g.fillStyle = fg; g.fill();
  // hair
  g.save();
  const hair = p.hair || 'short';
  if (hair === 'buzz') {
    g.beginPath(); g.ellipse(0, -28, 47, 36, 0, Math.PI, 0); g.closePath(); g.fillStyle = rgba(hc, 0.88); g.fill();
  } else if (hair === 'short') {
    g.beginPath(); g.moveTo(-47, -18); g.bezierCurveTo(-52, -62, -22, -74, 0, -74); g.bezierCurveTo(24, -74, 52, -60, 47, -18);
    g.bezierCurveTo(42, -40, 26, -48, 0, -48); g.bezierCurveTo(-26, -48, -42, -40, -47, -18); g.closePath(); g.fillStyle = hc; g.fill();
    g.fillRect(-47, -30, 6, 26); g.fillRect(41, -30, 6, 26);
  } else if (hair === 'long') {
    g.beginPath(); g.moveTo(-52, 20); g.bezierCurveTo(-64, -40, -40, -80, 0, -80); g.bezierCurveTo(40, -80, 64, -40, 52, 20);
    g.bezierCurveTo(46, -30, 30, -50, 0, -50); g.bezierCurveTo(-30, -50, -46, -30, -52, 20); g.closePath(); g.fillStyle = hc; g.fill();
    g.beginPath(); g.ellipse(-38, -6, 7, 24, 0.2, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(38, -6, 7, 24, -0.2, 0, 6.2832); g.fill();
  } else if (hair === 'curly') {
    for (let i = -3; i <= 3; i++) circ(i * 15, -58 + Math.abs(i) * 4, 15, hc);
    g.beginPath(); g.ellipse(0, -34, 46, 30, 0, Math.PI, 0); g.fillStyle = hc; g.fill();
  }
  g.restore();
  // brows
  g.strokeStyle = shade(hc, -0.1); g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-31, -14); g.lineTo(-10, -17); g.stroke();
  g.beginPath(); g.moveTo(31, -14); g.lineTo(10, -17); g.stroke();
  // eyes (blink)
  const blink = blinkPhase != null && blinkPhase > 0 && blinkPhase < 0.12;
  g.save();
  if (blink) {
    g.strokeStyle = '#1a1210'; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(-26, -2); g.lineTo(-12, -2); g.stroke();
    g.beginPath(); g.moveTo(12, -2); g.lineTo(26, -2); g.stroke();
  } else {
    ell(-19, -3, 9, 6.5, '#F7F4EE');
    ell(19, -3, 9, 6.5, '#F7F4EE');
    circ(-18, -2, 4.4, hc === '#8f8f8f' || hc === '#b3a08a' ? '#4a3a2a' : '#2a1c12');
    circ(18, -2, 4.4, hc === '#8f8f8f' || hc === '#b3a08a' ? '#4a3a2a' : '#2a1c12');
    circ(-16.6, -3.6, 1.3, '#FFFFFF'); circ(19.4, -3.6, 1.3, '#FFFFFF');
    g.strokeStyle = shade(skin, -0.35); g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-28, -6); g.quadraticCurveTo(-19, -11, -10, -6); g.stroke();
    g.beginPath(); g.moveTo(28, -6); g.quadraticCurveTo(19, -11, 10, -6); g.stroke();
  }
  g.restore();
  // nose
  g.strokeStyle = shade(skin, -0.28); g.lineWidth = 3;
  g.beginPath(); g.moveTo(-1, -2); g.quadraticCurveTo(-5, 12, -7, 16); g.quadraticCurveTo(0, 21, 7, 16); g.stroke();
  // beard
  if (p.beard) {
    g.save(); g.fillStyle = rgba(hc, 0.85);
    g.beginPath(); g.moveTo(-44, 4); g.bezierCurveTo(-46, 30, -28, 52, 0, 54); g.bezierCurveTo(28, 52, 46, 30, 44, 4);
    g.bezierCurveTo(34, 22, 18, 30, 0, 30); g.bezierCurveTo(-18, 30, -34, 22, -44, 4); g.closePath(); g.fill();
    // moustache
    g.beginPath(); g.ellipse(0, 24, 17, 5, 0, Math.PI, 0); g.fill();
    g.restore();
  }
  // mouth
  g.strokeStyle = p.beard ? '#1a0f0b' : shade(skin, -0.5); g.lineWidth = 3;
  g.beginPath(); g.moveTo(-11, 30); g.quadraticCurveTo(0, 36, 11, 30); g.stroke();
}

// ------------------------------------------------------------------ player card
function drawCard(cx, topY, w, h, p, side, k, opt) {
  if (k <= 0) return;
  opt = opt || {};
  const isRM = side === 'rm';
  const win = opt.win || 0; // 1 winner, -1 loser, 0 neutral
  g.save();
  g.translate(cx, topY + h / 2); g.rotate((opt.rot || 0)); g.scale(opt.sc || 1, opt.sc || 1); g.translate(0, -h / 2);
  g.globalAlpha = clamp(k * 2.4, 0, 1);
  const x = -w / 2, y = 0;
  // outer glow for winner
  if (win === 1) {
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(0, h / 2, w * 1.15, C.gold, 0.28 + 0.08 * Math.sin((opt.T || 0) * 6));
    g.restore();
  }
  // card shadow
  shadowOn(win === 1 ? 26 : 16, 10, win === 1 ? 'rgba(232,193,90,0.5)' : 'rgba(0,0,0,0.55)');
  rr(x, y, w, h, 18, isRM ? '#F7F3E7' : '#0E1630');
  shadowOff();
  // card body gradient
  g.save(); rr(x + 2, y + 2, w - 4, h - 4, 16); g.clip();
  const bgr = g.createLinearGradient(x, y, x + w, y + h);
  if (isRM) { bgr.addColorStop(0, '#FDFBF4'); bgr.addColorStop(0.55, '#EFE9D7'); bgr.addColorStop(1, '#D7CEB4'); }
  else { bgr.addColorStop(0, '#152C63'); bgr.addColorStop(0.55, '#101B44'); bgr.addColorStop(1, '#4A0E22'); }
  g.fillStyle = bgr; g.fillRect(x, y, w, h);
  // background pattern: diagonal fabric lines / stripes
  g.globalAlpha = 0.10;
  if (isRM) { g.strokeStyle = '#8a7a4a'; g.lineWidth = 1; for (let i = -h; i < w + h; i += 14) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i - h, y + h); g.stroke(); } }
  else { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#7C1230' : '#0B2A6B'; g.fillRect(x + i * (w / 8), y, w / 8, h); } }
  g.globalAlpha = 1;
  const photo = p.id ? IMG[p.id] : null;
  // giant faint number
  if (p.num) {
    g.save();
    g.globalAlpha = photo ? 0.13 : 0.08;
    g.font = '900 ' + (photo ? 132 : 250) + 'px Cairo, Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = isRM ? '#0D1B3E' : '#FFFFFF';
    g.fillText(p.num, 0, photo ? 318 : 180);
    g.restore();
  }
  // portrait zone (clip top area)
  g.save(); g.beginPath(); g.rect(x, y, w, h - 108); g.clip();
  if (photo) {
    drawMedallion(p, w, h, isRM, opt);
  } else {
    const headX = 0, headY = 150 * (h / 464);
    g.save(); g.translate(headX, headY); g.scale(w / 210 * 0.92, w / 210 * 0.92);
    // soft spotlight behind portrait
    glow(0, -20, 150, isRM ? '#C9A227' : '#E8C15A', 0.16);
    drawPortrait(p, opt.blink);
    g.restore();
  }
  g.restore();
  // light sweep
  if (opt.sweep != null) {
    g.save(); rr(x + 2, y + 2, w - 4, h - 4, 16); g.clip();
    const swx = mix(x - 120, x + w + 120, opt.sweep);
    const sg = g.createLinearGradient(swx - 60, 0, swx + 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.42)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg; g.save(); g.transform(1, 0, -0.35, 1, 0, 0); g.fillRect(swx - 60, y, 120, h); g.restore();
    g.restore();
  }
  // name band
  const bandY = h - 110, bandH = 78;
  const bandCol = isRM ? '#0D1B3E' : '#5E0E24';
  g.fillStyle = bandCol; g.fillRect(x, bandY, w, bandH);
  g.fillStyle = C.gold; g.fillRect(x, bandY, w, 3.5);
  g.fillStyle = rgba('#000000', 0.25); g.fillRect(x, bandY + bandH - 4, w, 4);
  // name
  g.save(); g.font = `900 ${fitFont(p.ar, w - 22, 30)}px Cairo, "Noto Kufi Arabic", Tahoma, Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.goldW;
  g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
  g.fillText(p.ar, 0, bandY + 30); g.restore();
  // position
  txt(p.pos || '', 0, bandY + 61, 13, isRM ? 'rgba(255,246,222,0.82)' : 'rgba(255,246,222,0.85)', 'center', 700);
  g.restore();
  // gold border
  rr(x, y, w, h, 18, null, win === 1 ? C.goldL : C.gold, win === 1 ? 4.5 : 3);
  if (win === 1) { rr(x + 5, y + 5, w - 10, h - 10, 14, null, rgba('#FFEFB8', 0.45), 1.2); }
  // dim loser overlay
  if (win === -1) { rr(x, y, w, h, 18, 'rgba(4,6,14,' + (opt.dimA == null ? 0.55 : opt.dimA) + ')'); }
  // top-left small club chip
  g.save();
  if (p.kit === 'coach') { rr(x + 10, y + 10, 44, 20, 10, rgba('#000000', 0.55), C.gold, 1.2); txt('مدرب', x + 32, y + 21, 11, C.goldL, 'center', 800); }
  else {
    const lg = IMG[isRM ? 'rm' : 'fcb'];
    circ(x + 24, y + 24, 14, '#FFFFFF', C.gold, 1.6);
    if (lg && lg.naturalWidth) {
      const sc2 = Math.min(20 / lg.naturalWidth, 21 / lg.naturalHeight);
      const lw = lg.naturalWidth * sc2, lh = lg.naturalHeight * sc2;
      g.drawImage(lg, x + 24 - lw / 2, y + 24 - lh / 2, lw, lh);
    } else {
      txt(isRM ? 'RM' : 'FCB', x + 24, y + 24.5, isRM ? 9 : 7, isRM ? '#0D1B3E' : '#7C1230', 'center', 900);
    }
  }
  g.restore();
  g.restore();
}
// ================================================================== shared FX
function drawVS(x, y, r, k, T) {
  if (k <= 0) return;
  g.save(); g.translate(x, y); g.rotate((1 - eo(k)) * -2.2); g.scale(eob(k), eob(k)); g.globalAlpha = clamp(k * 2, 0, 1);
  // pulsing ring
  const pr = 1 + 0.08 * Math.sin((T || 0) * 5);
  circ(0, 0, r * 1.32 * pr, null, rgba(C.gold, 0.35), 1.5);
  // gold diamond
  shadowOn(14, 4, 'rgba(232,193,90,0.45)');
  const dg = g.createLinearGradient(-r, -r, r, r); dg.addColorStop(0, C.goldL); dg.addColorStop(0.5, C.gold); dg.addColorStop(1, C.goldD);
  poly([[0, -r * 1.15], [r, 0], [0, r * 1.15], [-r, 0]], dg, C.goldW, 2);
  shadowOff();
  poly([[0, -r * 0.78], [r * 0.68, 0], [0, r * 0.78], [-r * 0.68, 0]], '#0A1024');
  txt('VS', 0, 1, r * 0.82, C.goldL, 'center', 900);
  g.restore();
}
function drawCrown(x, y, s, k, T) {
  if (k <= 0) return;
  g.save(); g.translate(x, y - (1 - eo(k)) * 40); g.scale(s * eob(k), s * eob(k)); g.rotate(-0.06 + 0.04 * Math.sin((T || 0) * 3)); g.globalAlpha = clamp(k * 2, 0, 1);
  const gr = g.createLinearGradient(0, -26, 0, 16); gr.addColorStop(0, C.goldL); gr.addColorStop(1, C.goldD);
  shadowOn(14, 4, 'rgba(232,193,90,0.6)');
  poly([[-30, 12], [-36, -14], [-18, -2], [-9, -24], [0, -8], [9, -24], [18, -2], [36, -14], [30, 12]], gr, C.goldW, 2);
  shadowOff();
  rr(-31, 9, 62, 10, 4, C.goldD, C.goldL, 1);
  circ(-36, -14, 4.5, C.goldL); circ(0, -25, 5, C.goldL); circ(36, -14, 4.5, C.goldL);
  circ(-12, 14, 3, '#C62828'); circ(0, 14, 3, '#1B3F8F'); circ(12, 14, 3, '#C62828');
  g.restore();
}
function drawRibbon(cx, cy, w, h, label, k, T) {
  if (k <= 0) return;
  g.save(); g.translate(cx, cy); g.rotate(-0.17); const s = mix(1.5, 1, eo(k)); g.scale(s, s); g.globalAlpha = clamp(k * 2.2, 0, 1);
  shadowOn(18, 6, 'rgba(0,0,0,0.5)');
  const gr = g.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, C.goldD); gr.addColorStop(0.25, C.goldL); gr.addColorStop(0.5, C.gold); gr.addColorStop(0.75, C.goldW); gr.addColorStop(1, C.goldD);
  rr(-w / 2, -h / 2, w, h, 8, gr); shadowOff();
  // sheen sweep
  const p = ((T || 0) * 0.7) % 1;
  g.save(); rr(-w / 2, -h / 2, w, h, 8); g.clip();
  const sx = mix(-w / 2 - 60, w / 2 + 60, p);
  const sg = g.createLinearGradient(sx - 40, 0, sx + 40, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sg; g.save(); g.transform(1, 0, -0.4, 1, 0, 0); g.fillRect(sx - 40, -h, 80, h * 2); g.restore(); g.restore();
  rr(-w / 2, -h / 2, w, h, 8, null, C.goldW, 1.6);
  txt(label, 0, 2, h * 0.62, '#2A1602', 'center', 900);
  g.restore();
}
function drawBurst(T, t0, x, y, n, spread, col) {
  const age = T - t0; if (age < 0 || age > 1.2) return;
  seed(4242 + Math.floor(t0 * 100)); g.save();
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.2832, sp = spread * (0.35 + rnd() * 0.65), sz = 2 + rnd() * 4;
    const d = sp * eo(age / 0.9), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + 60 * age * age;
    g.globalAlpha = clamp(1 - age / 1.1, 0, 1) * (0.55 + 0.45 * rnd());
    g.save(); g.translate(px, py); g.rotate(age * 3 + i); rr(-sz, -sz * 0.5, sz * 2, sz, sz * 0.3, i % 3 ? col : C.goldL); g.restore();
  }
  g.restore();
}
function drawShock(x, y, T, t0, col) {
  const age = T - t0; if (age < 0 || age > 0.7) return;
  const p = age / 0.7; g.save(); g.globalAlpha = (1 - p) * 0.8;
  circ(x, y, 40 + p * 520, null, col || C.goldL, Math.max(0.5, 7 * (1 - p)));
  g.restore();
}
function drawSlash(T, t0) {
  const age = T - t0; if (age < 0 || age > 0.24) return;
  const p = eo(age / 0.24); g.save();
  const cols = [C.goldL, C.gold, '#FFFFFF'];
  for (let i = 0; i < 3; i++) {
    const x = mix(-260, DW + 260, p) + (i - 1) * 70;
    g.globalAlpha = (1 - p * 0.5) * (0.75 - i * 0.15);
    g.save(); g.transform(1, 0, -0.42, 1, 0, 0);
    g.fillStyle = cols[i]; g.fillRect(x, -40, 46 - i * 10, DH + 200);
    g.restore();
  }
  g.globalAlpha = (1 - p) * 0.35; g.fillStyle = '#fff'; g.fillRect(0, 0, DW, DH);
  g.restore();
}
function drawProgress(idx, u) {
  const n = PAIRS.length, w = 24, gap = 5.5, total = n * w + (n - 1) * gap, x0 = (DW - total) / 2, y = 922;
  g.save();
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (w + gap);
    rr(x, y, w, 5, 2.5, rgba('#FFFFFF', 0.16));
    if (i < idx) rr(x, y, w, 5, 2.5, C.gold);
    else if (i === idx) { const p = clamp(u / PAIRLEN, 0, 1); rr(x, y, Math.max(3, w * p), 5, 2.5, C.goldL); }
  }
  g.restore();
  txt((idx + 1) + ' / ' + n, DW / 2, y - 16, 12, rgba('#FFEFB8', 0.7), 'center', 700);
}

// ================================================================== pair scene
function pairScene(T, idx, u) {
  const pair = PAIRS[idx];
  const t0 = T - u;
  const slide = eo4(seg(u, 0, 0.42));
  const offL = -(1 - slide) * DW, offR = (1 - slide) * DW;
  const revealT = 3.55;
  const rk = eo(seg(u, revealT, revealT + 0.42));
  const hasWin = pair.winner != null;
  const punch = 1 - 0.035 * Math.sin(clamp((u - revealT) / 0.35, 0, 1) * Math.PI);
  const shakeA = hasWin ? 4 * Math.exp(-Math.max(0, u - revealT) * 7) * (u >= revealT ? 1 : 0) : 0;
  const shx = shakeA ? (rnd() * 2 - 1) * shakeA : 0, shy = shakeA ? (rnd() * 2 - 1) * shakeA : 0;

  bgDark(T, '#E8C15A', '#3E7BFA');

  g.save();
  g.translate(DW / 2 + shx, DH / 2 + shy); g.scale(punch, punch); g.translate(-DW / 2, -DH / 2);

  // ---------- panels (with slide-in + streak ghosts)
  function panel(side) {
    const isRM = side === 'rm';
    const off = isRM ? offL : offR;
    if (Math.abs(off) > DW) { return; }
    g.save(); g.translate(off, 0);
    // ghost streaks behind
    if (u < 0.42) {
      g.save(); g.globalAlpha = 0.25 * (1 - slide);
      for (let i = 1; i <= 3; i++) { g.fillStyle = isRM ? '#E9DFC4' : '#1A2E6B'; g.fillRect(isRM ? -i * 26 : 270 + i * 26, 0, isRM ? 270 : 270, DH); }
      g.restore();
    }
    g.save(); g.beginPath(); g.rect(isRM ? 0 : 270, 0, 270, DH); g.clip();
    if (isRM) {
      const gr = g.createLinearGradient(0, 0, 270, DH); gr.addColorStop(0, '#FCF9F0'); gr.addColorStop(0.5, '#EFE9D8'); gr.addColorStop(1, '#D9D0B6');
      g.fillStyle = gr; g.fillRect(0, 0, 270, DH);
      g.globalAlpha = 0.07; g.strokeStyle = '#7A6836'; g.lineWidth = 1;
      for (let i = -DH; i < 270 + DH; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i - DH * 0.5, DH); g.stroke(); }
      g.globalAlpha = 1;
      // soft light beam
      g.save(); g.globalCompositeOperation = 'lighter';
      const bx = 135 + 60 * Math.sin(T * 0.5 + 0.4);
      const bg = g.createLinearGradient(bx - 80, 0, bx + 80, DH); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(0.5, 'rgba(255,255,255,0.30)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = bg; g.fillRect(0, 0, 270, DH); g.restore();
      // bottom shade
      const bs = g.createLinearGradient(0, 620, 0, DH); bs.addColorStop(0, 'rgba(120,100,50,0)'); bs.addColorStop(1, 'rgba(120,100,50,0.22)');
      g.fillStyle = bs; g.fillRect(0, 600, 270, DH - 600);
    } else {
      const gr = g.createLinearGradient(0, 0, 270, DH); gr.addColorStop(0, '#12327C'); gr.addColorStop(0.55, '#0C1E4E'); gr.addColorStop(1, '#5C1030');
      g.fillStyle = gr; g.fillRect(270, 0, 270, DH);
      g.save(); g.globalAlpha = 0.22;
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8A1836' : '#0B2A6B'; g.fillRect(270 + i * 34, 0, 34, DH); }
      g.restore();
      g.save(); g.globalCompositeOperation = 'lighter';
      const bx = 405 + 60 * Math.sin(T * 0.5 + 2.2);
      const bg = g.createLinearGradient(bx - 80, 0, bx + 80, DH); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(0.5, 'rgba(160,190,255,0.16)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = bg; g.fillRect(270, 0, 270, DH); g.restore();
    }
    g.restore();
    g.restore();
  }
  panel('rm'); panel('fcb');

  // ---------- inside left / right (moves with off)
  function sideContent(side) {
    const isRM = side === 'rm';
    const off = isRM ? offL : offR;
    const x0 = isRM ? 0 : 270, cx = isRM ? 135 : 405;
    const pl = pair[isRM ? 'a' : 'b'];
    const winSide = pair.winner === (isRM ? 'a' : 'b') ? 1 : (hasWin ? -1 : 0);
    g.save(); g.translate(off, 0); g.beginPath(); g.rect(x0, 0, 270, DH); g.clip();
    // crest
    const ck = eo(seg(u, 0.12, 0.5));
    g.save(); g.translate(cx, 64);
    if (isRM) crestRM(0.60, ck); else crestFCB(0.58, ck);
    g.restore();
    // 2027 plate
    const pk = eo(seg(u, 0.22, 0.56));
    g.save(); g.globalAlpha = clamp(pk * 2, 0, 1); g.translate(0, -(1 - pk) * 24);
    rr(cx - 44, 102, 88, 32, 8, '#080D1B', C.gold, 1.6);
    txt('2027', cx, 119, 23, '#FFFFFF', 'center', 900);
    g.restore();
    // rays behind winner
    if (hasWin && winSide === 1 && rk > 0) {
      g.save(); g.translate(cx, 392); g.globalCompositeOperation = 'lighter';
      g.rotate(T * 0.35); g.globalAlpha = 0.16 * rk;
      for (let i = 0; i < 14; i++) { g.rotate(6.2832 / 14); g.beginPath(); g.moveTo(0, 0); g.lineTo(150, -34); g.lineTo(150, 34); g.closePath(); g.fillStyle = C.gold; g.fill(); }
      g.restore();
    }
    // card
    const ck2 = eob(seg(u, 0.24, 0.80));
    const bob = Math.sin(u * 1.5 + (isRM ? 0 : 1.7)) * 2.4;
    const rot0 = (isRM ? -1 : 1) * (1 - eo(seg(u, 0.24, 0.85))) * 0.09;
    const winBoost = winSide === 1 ? rk : 0;
    const loseDim = winSide === -1 ? rk : 0;
    const sc = (0.84 + 0.16 * eo(seg(u, 0.24, 0.8))) * (1 + 0.05 * winBoost) * (1 - 0.03 * loseDim);
    const ty = (1 - eo(seg(u, 0.24, 0.8))) * 46 - 6 * winBoost + bob;
    const sweepPh = ((u + (isRM ? 0 : 0.7)) % 2.2) > 1.5 ? (((u + (isRM ? 0 : 0.7)) % 2.2) - 1.5) / 0.7 : null;
    drawCard(cx, 156 + ty, 214, 472, pl, side, ck2, {
      win: hasWin ? winSide : 0, sc, rot: rot0, sweep: sweepPh, T,
      dimA: 0.55 * loseDim, blink: ((u + (isRM ? 0 : 0.43)) % 3.1) > 3.02 ? 0.06 : 0,
      pin: seg(u, 0.28, 0.92), ph: isRM ? 0 : 1.7
    });
    // crown on winner
    if (hasWin && winSide === 1) drawCrown(cx, 156 + ty + 2, 0.66, rk, T);
    // winner ribbon on card chest
    if (hasWin && winSide === 1) drawRibbon(cx, 156 + ty + 250, 200, 46, 'الفائز', seg(u, revealT + 0.15, revealT + 0.55), T);
    // question mark for no-winner pair
    if (!hasWin) {
      const qk = seg(u, revealT, revealT + 0.4);
      if (qk > 0) { g.save(); g.translate(cx, 156 + ty + 250); const s = eob(qk); g.scale(s, s); glow(0, 0, 70, C.gold, 0.4); txt('؟', 0, 0, 104, C.goldL, 'center', 900, '#2A1602', 9); g.restore(); }
    }
    g.restore();
  }
  sideContent('rm'); sideContent('fcb');

  // ---------- divider + VS + labels (don't slide)
  const dk = eo(seg(u, 0.1, 0.45));
  g.save(); g.globalAlpha = dk;
  const dg = g.createLinearGradient(0, 0, 0, DH); dg.addColorStop(0, rgba(C.gold, 0.0)); dg.addColorStop(0.12, C.gold); dg.addColorStop(0.88, C.gold); dg.addColorStop(1, rgba(C.gold, 0));
  g.fillStyle = dg; g.fillRect(268.5, 0, 3, DH);
  // travelling shine on divider
  const shY = ((T * 260) % (DH + 200)) - 100;
  const sg = g.createLinearGradient(0, shY - 60, 0, shY + 60); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.9)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sg; g.fillRect(267.5, shY - 60, 5, 120);
  g.restore();

  drawVS(270, 118, 24, seg(u, 0.28, 0.62), T);

  // ---------- stats rows
  for (let i = 0; i < 3; i++) {
    const st = pair.stats[i];
    if (!st) continue;
    const rkIn = eob(seg(u, 0.92 + i * 0.15, 1.38 + i * 0.15));
    if (rkIn <= 0) continue;
    const y = 668 + i * 66;
    const grow = eo(seg(u, 1.0 + i * 0.15, 1.95 + i * 0.15));
    const isAWin = st[1] > st[2], isBWin = st[2] > st[1];
    const flash = hasWin ? seg(u, revealT, revealT + 0.5) : 0;
    g.save(); g.globalAlpha = clamp(rkIn * 2.5, 0, 1); g.translate(0, (1 - rkIn) * 14);
    const maxW = 148;
    // labels
    let lfs = 13;
    g.font = '800 ' + lfs + 'px Cairo, "Noto Kufi Arabic", Tahoma, Arial, sans-serif';
    while (lfs > 9 && g.measureText(st[0]).width + 26 > 142) { lfs -= 0.5; g.font = '800 ' + lfs + 'px Cairo, "Noto Kufi Arabic", Tahoma, Arial, sans-serif'; }
    const tw = g.measureText(st[0]).width + 26;
    rr(270 - tw / 2, y - 12, tw, 24, 12, '#070C1A', rgba(C.gold, 0.8), 1.2);
    txt(st[0], 270, y + 0.5, lfs, C.goldW, 'center', 800);
    // left track/bar
    const va = st[1], vb = st[2];
    rr(212 - maxW, y - 9, maxW, 18, 9, 'rgba(13,27,62,0.14)');
    rr(328, y - 9, maxW, 18, 9, 'rgba(255,255,255,0.13)');
    const wa = maxW * (va / 100) * grow, wb = maxW * (vb / 100) * grow;
    g.save();
    if (hasWin && isAWin && flash > 0) { shadowOn(12, 0, 'rgba(232,193,90,0.9)'); }
    const ga = g.createLinearGradient(212 - wa, 0, 212, 0); ga.addColorStop(0, '#0D1B3E'); ga.addColorStop(1, '#28478F');
    rr(212 - wa, y - 9, wa, 18, 9, ga);
    if (hasWin && isAWin && flash > 0) { shadowOff(); rr(212 - wa, y - 9, wa, 18, 9, null, C.gold, 1.8); }
    g.restore();
    g.save();
    if (hasWin && isBWin && flash > 0) { shadowOn(12, 0, 'rgba(232,193,90,0.9)'); }
    const gb = g.createLinearGradient(328, 0, 328 + wb, 0); gb.addColorStop(0, '#E8C15A'); gb.addColorStop(1, '#FFEFB8');
    rr(328, y - 9, wb, 18, 9, gb);
    if (hasWin && isBWin && flash > 0) { shadowOff(); rr(328, y - 9, wb, 18, 9, null, '#FFFFFF', 1.8); }
    g.restore();
    // dim the loser side once reveal
    if (hasWin && flash > 0) {
      g.save(); g.globalAlpha = 0.5 * flash;
      if (!isAWin) rr(212 - maxW, y - 9, maxW, 18, 9, 'rgba(233,227,210,0.9)');
      else rr(328, y - 9, maxW, 18, 9, 'rgba(8,13,27,0.9)');
      g.restore();
    }
    // numbers
    const na = Math.round(va * grow), nb = Math.round(vb * grow);
    txt(String(na), 42, y + 1, 27, '#0D1B3E', 'center', 900, isAWin && hasWin && flash > 0 ? C.gold : null, 4);
    txt(String(nb), 498, y + 1, 27, C.goldW, 'center', 900, isBWin && hasWin && flash > 0 ? '#2A1602' : null, 3);
    g.restore();
  }

  // ---------- bottom progress
  const pk2 = seg(u, 0.25, 0.6);
  if (pk2 > 0) { g.save(); g.globalAlpha = pk2; drawProgress(idx, u); g.restore(); }

  // ---------- reveal FX
  if (hasWin) {
    const wcx = pair.winner === 'a' ? 135 + offL : 405 + offR;
    drawBurst(T, t0 + revealT, wcx, 380, 26, 260, C.gold);
    drawShock(wcx, 380, T, t0 + revealT, C.goldL);
  } else {
    drawBurst(T, t0 + revealT, 270, 400, 18, 220, C.gold);
  }

  g.restore(); // camera group

  // slash transition at start
  drawSlash(T, t0);
}

// ================================================================== intro
function introScene(T, u, t1) {
  bgDark(T, '#E8C15A', '#3E7BFA');
  // split panels slide in at 1.05s
  const pIn = eo4(seg(u, 1.05, 1.65));
  if (pIn > 0) {
    g.save(); g.globalAlpha = 0.92;
    // left
    g.save(); g.translate(-(1 - pIn) * DW, 0); g.beginPath(); g.rect(0, 0, 270, DH); g.clip();
    const gr = g.createLinearGradient(0, 0, 270, DH); gr.addColorStop(0, '#FCF9F0'); gr.addColorStop(0.6, '#EFE9D8'); gr.addColorStop(1, '#D9D0B6'); g.fillStyle = gr; g.fillRect(0, 0, 270, DH);
    g.globalAlpha = 0.07; g.strokeStyle = '#7A6836'; g.lineWidth = 1;
    for (let i = -DH; i < 270 + DH; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i - DH * 0.5, DH); g.stroke(); }
    g.restore();
    // right
    g.save(); g.translate((1 - pIn) * DW, 0); g.beginPath(); g.rect(270, 0, 270, DH); g.clip();
    const gr2 = g.createLinearGradient(0, 0, 270, DH); gr2.addColorStop(0, '#12327C'); gr2.addColorStop(0.55, '#0C1E4E'); gr2.addColorStop(1, '#5C1030'); g.fillStyle = gr2; g.fillRect(270, 0, 270, DH);
    g.globalAlpha = 0.22; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8A1836' : '#0B2A6B'; g.fillRect(270 + i * 34, 0, 34, DH); }
    g.restore();
    g.globalAlpha = 1;
    const dg = g.createLinearGradient(0, 0, 0, DH); dg.addColorStop(0, rgba(C.gold, 0)); dg.addColorStop(0.15, C.gold); dg.addColorStop(0.85, C.gold); dg.addColorStop(1, rgba(C.gold, 0));
    g.fillStyle = dg; g.fillRect(268.5, 0, 3, DH);
    g.restore();
  }

  // crests fly in and clash at centre
  const fly = eo4(seg(u, 0.05, 0.72));
  const clashT = 0.72;
  const settle = eio(seg(u, 1.15, 1.9));
  const cxL = mix(-90, mix(215, 135, settle), fly);
  const cyL = mix(430, mix(430, 250, settle), fly);
  const cxR = mix(DW + 90, mix(325, 405, settle), fly);
  const cyR = cyL;
  const hit = 1 + 0.14 * Math.exp(-Math.abs(u - clashT) * 16) * (u > clashT ? 1 : 0) * Math.cos((u - clashT) * 30);
  const idle = Math.sin(u * 2) * 3 * settle;
  g.save(); g.translate(cxL - idle, cyL); g.scale(hit, hit); crestRM(1.30 + 0.30 * settle, clamp(fly * 1.3, 0, 1)); g.restore();
  g.save(); g.translate(cxR + idle, cyR); g.scale(hit, hit); crestFCB(1.22 + 0.30 * settle, clamp(fly * 1.3, 0, 1)); g.restore();

  // lightning flash at clash
  drawShock(270, 430, T, clashT, C.goldL);
  const lf = T - clashT;
  if (lf >= 0 && lf < 0.5) {
    g.save(); g.globalCompositeOperation = 'lighter';
    seed(991);
    for (let k = 0; k < 3; k++) {
      g.beginPath(); let x = 270, y = 430; g.moveTo(x, y);
      for (let i = 0; i < 7; i++) { x += (rnd() * 2 - 1) * 70; y += -18 + rnd() * 90; g.lineTo(x, y); }
      g.strokeStyle = rgba(C.goldL, (1 - lf / 0.5) * 0.9); g.lineWidth = 5 - k; g.stroke();
    }
    g.restore();
  }
  drawVS(270, 430, 34, seg(u, 0.55, 0.95) * (1 - seg(u, 1.15, 1.5)), T);
  if (u > 1.15) drawVS(270, 430, 26, seg(u, 1.5, 1.8), T);

  // titles
  const tk = seg(u, 1.25, 1.75);
  if (tk > 0) {
    g.save(); g.translate(270, 452); const s = eob(tk); g.scale(s, s); g.globalAlpha = clamp(tk * 2.5, 0, 1);
    const tg = g.createLinearGradient(0, -46, 0, 46); tg.addColorStop(0, C.goldW); tg.addColorStop(0.5, C.gold); tg.addColorStop(1, C.goldD);
    txt('أقوى مقارنة', 0, 0, 72, tg, 'center', 900, '#120B02', 12);
    g.restore();
  }
  const tk2 = seg(u, 1.75, 2.15);
  if (tk2 > 0) {
    g.save(); g.translate(270, 566); const s = mix(1.7, 1, eob(tk2)); g.scale(s, s); g.globalAlpha = clamp(tk2 * 2.5, 0, 1);
    glow(0, 0, 150, C.gold, 0.25);
    const tg = g.createLinearGradient(0, -60, 0, 60); tg.addColorStop(0, '#FFF7DC'); tg.addColorStop(0.45, C.gold); tg.addColorStop(1, '#8A6118');
    txt('2027', 0, 0, 120, tg, 'center', 900, '#120B02', 14);
    g.restore();
  }
  const tk3 = seg(u, 2.15, 2.55);
  if (tk3 > 0) {
    g.save(); g.globalAlpha = clamp(tk3 * 2, 0, 1); g.translate(0, (1 - eo(tk3)) * 20);
    rr(270 - 170, 664, 340, 44, 22, rgba('#070C1A', 0.82), rgba(C.gold, 0.8), 1.4);
    txt('ريال مدريد  ×  برشلونة', 270, 687, 24, C.goldW, 'center', 800);
    g.restore();
  }
  // bottom hint: 13 comparisons
  const tk4 = seg(u, 2.55, 2.95);
  if (tk4 > 0) { g.save(); g.globalAlpha = clamp(tk4 * 2, 0, 1) * 0.9; txt('١٣ مركزاً… لاعباً بلاعب', 270, 752, 22, rgba('#FFFFFF', 0.8), 'center', 700); g.restore(); }

  // particles rising
  seed(31337); g.save();
  for (let i = 0; i < 40; i++) {
    const bx = rnd() * DW, sp = 30 + rnd() * 70, b0 = rnd() * DH;
    const y = DH - ((u * sp + b0) % (DH + 40));
    g.globalAlpha = 0.15 + 0.3 * rnd(); g.fillStyle = i % 4 ? C.gold : '#FFFFFF';
    g.beginPath(); g.arc(bx + 14 * Math.sin(u * 2 + i), y, 1 + rnd() * 2.6, 0, 6.2832); g.fill();
  }
  g.restore();

  drawSlash(T, 0);
}

// ================================================================== outro CTA
function outroScene(T, u, t1) {
  bgDark(T, '#E8C15A', '#3E7BFA');
  const dur = t1 - T; // remaining
  // crests
  const k = eo(seg(u, 0, 0.6));
  const fl = Math.sin(T * 1.6) * 5;
  g.save(); g.translate(188, 336 - fl); crestRM(1.05 * eob(k), k); g.restore();
  g.save(); g.translate(352, 336 + fl); crestFCB(0.98 * eob(k), k); g.restore();
  drawVS(270, 336, 30, seg(u, 0.25, 0.65), T);
  // shock rings decorative
  const ringP = (T * 0.6) % 1; g.save(); g.globalAlpha = (1 - ringP) * 0.25; circ(270, 336, 120 + ringP * 260, null, C.gold, 2); g.restore();

  // question
  const qk = seg(u, 0.45, 0.9);
  if (qk > 0) {
    g.save(); g.globalAlpha = clamp(qk * 2, 0, 1); g.translate(0, (1 - eo(qk)) * 24);
    txt('من الأقوى في 2027؟', 270, 462, 40, '#FFFFFF', 'center', 900, '#05080F', 8);
    g.restore();
  }
  const ck = seg(u, 0.95, 1.5);
  if (ck > 0) {
    g.save(); g.translate(270, 556); const s = eob(ck); g.scale(s, s); g.globalAlpha = clamp(ck * 2.5, 0, 1);
    glow(0, 0, 190, C.gold, 0.22);
    const tg = g.createLinearGradient(0, -34, 0, 34); tg.addColorStop(0, '#FFF7DC'); tg.addColorStop(0.5, C.gold); tg.addColorStop(1, '#9A6C1A');
    const csz = fitFont('اكتب رأيك في التعليقات', 470, 54, 900);
    txt('اكتب رأيك في التعليقات', 0, 0, csz, tg, 'center', 900, '#120B02', 10);
    g.restore();
  }
  // comment bubble icon with typing dots + arrow
  const bk = eob(seg(u, 1.4, 1.9));
  if (bk > 0) {
    g.save(); g.translate(270, 700); g.scale(bk, bk);
    shadowOn(18, 6, 'rgba(0,0,0,0.5)');
    rr(-92, -54, 184, 108, 26, '#0B1226', C.gold, 3); shadowOff();
    poly([[-24, 54], [4, 54], [-18, 86]], '#0B1226', C.gold, 3);
    rr(-26, 50, 44, 6, 0, '#0B1226');
    for (let i = 0; i < 3; i++) {
      const ph = (T * 2.2 - i * 0.5) % 1.5;
      const dy = ph < 0.5 ? -Math.sin(ph / 0.5 * Math.PI) * 10 : 0;
      circ(-46 + i * 46, 2 + dy, 11, i === 1 ? C.gold : C.goldL);
    }
    g.restore();
    // arrow down chevrons
    const ap = (T * 1.6) % 1;
    g.save(); g.globalAlpha = 0.5 + 0.5 * Math.sin(T * 4);
    for (let i = 0; i < 2; i++) {
      g.strokeStyle = C.goldL; g.lineWidth = 5; g.beginPath();
      g.moveTo(244, 820 + i * 18 + ap * 10); g.lineTo(270, 838 + i * 18 + ap * 10); g.lineTo(296, 820 + i * 18 + ap * 10); g.stroke();
    }
    g.restore();
  }
  // like/share hint icons row (no text)
  const lk = seg(u, 2.0, 2.5);
  if (lk > 0) {
    g.save(); g.globalAlpha = lk * 0.9; g.translate(0, (1 - eo(lk)) * 16);
    // heart
    g.save(); g.translate(196, 890); g.fillStyle = C.gold; g.beginPath();
    for (let a = 0; a < 6.2832; a += 0.1) { const r = 13 * (1 - 0.22 * Math.abs(Math.sin(a * 2))); const px = r * Math.cos(a), py = r * Math.sin(a); if (a === 0) g.moveTo(px, py + 8); else g.lineTo(px, py + 8); } g.fill();
    g.restore();
    // share arrow
    g.save(); g.translate(344, 892); g.strokeStyle = C.goldL; g.fillStyle = C.goldL; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-15, 12); g.quadraticCurveTo(-15, -8, 8, -8); g.lineTo(8, -17); g.lineTo(23, -5); g.lineTo(8, 7); g.lineTo(8, -2); g.quadraticCurveTo(-4, -2, -6, 12); g.closePath(); g.fill();
    g.restore();
    g.restore();
  }
  drawBurst(T, 80.26 + 1.0, 270, 560, 30, 300, C.gold);
  // fade to black at very end
  if (dur < 0.6) { g.save(); g.globalAlpha = clamp(1 - dur / 0.6, 0, 1); g.fillStyle = '#000'; g.fillRect(0, 0, DW, DH); g.restore(); }
  drawSlash(T, 80.26);
}
// ================================================================== timeline + draw
const _protoSave = CanvasRenderingContext2D.prototype.save;
const _protoRestore = CanvasRenderingContext2D.prototype.restore;
let _sdepth = 0;
CanvasRenderingContext2D.prototype.save = function () { _sdepth++; return _protoSave.call(this); };
CanvasRenderingContext2D.prototype.restore = function () { if (_sdepth <= 0) return; _sdepth--; return _protoRestore.call(this); };
function resetStack() { while (_sdepth > 0) { _sdepth--; try { _protoRestore.call(ctx); } catch (e) { break; } } }

let curT = 0, playing = false, lastNow = 0;

function drawAt(T) {
  resetStack();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  resetG();
  ctx.clearRect(0, 0, W, H);
  ctx.setTransform(S, 0, 0, S, 0, 0);
  g = ctx;
  try {
    if (T < INTRO[1]) introScene(T, T - INTRO[0], INTRO[1]);
    else if (T < OUTRO[0]) {
      const idx = clamp(Math.floor((T - PAIR0) / PAIRLEN), 0, PAIRS.length - 1);
      const u = T - (PAIR0 + idx * PAIRLEN);
      pairScene(T, idx, u);
    } else outroScene(T, T - OUTRO[0], OUTRO[1]);
  } catch (e) {
    errors.push('draw @' + T.toFixed(2) + ': ' + (e && e.message ? e.message : e));
  }
  resetStack();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  resetG();
  return true;
}
function seek(T) {
  curT = clamp(+T || 0, 0, DUR);
  seed((Math.floor(curT * 30) + 1) * 7919 + 17);
  drawAt(curT);
  return { t: curT };
}
function fmt(t) { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + ('0' + s).slice(-2); }
function syncUI() { if (slEl) slEl.value = String(curT); if (tmEl) tmEl.textContent = fmt(curT); if (ppEl) ppEl.textContent = playing ? '❚❚' : '▶'; }

window.__seek = function (t) { playing = false; if (au) { try { au.pause(); } catch (e) { } } const r = seek(+t); syncUI(); return r; };
window.__seekFrame = function (f) { return window.__seek(f / FPS); };
window.__diag = function () { return { t: curT, ready: window.__ready, errors: errors.slice(0, 20), pairs: PAIRS.length, style: 'madrid-barca-2027-MG', dur: DUR, voice: !!au, voiceSrc: !!window.__VOICE_URL, media: { wanted: mediaWanted, loaded: Object.keys(IMG).length, failed: mediaFailed.slice(0, 30) } }; };
window.__probe = function (t, gw, gh) {
  gw = gw || 8; gh = gh || 14;
  window.__seek(t);
  const pc = document.createElement('canvas'); pc.width = gw; pc.height = gh;
  const px = pc.getContext('2d');
  px.drawImage(cv, 0, 0, gw, gh);
  let d;
  try { d = px.getImageData(0, 0, gw, gh).data; } catch (e) { return { mean: -1, nonblack: 0, err: String(e) }; }
  let sum = 0, nb = 0, n = gw * gh;
  for (let i = 0; i < d.length; i += 4) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sum += l; if (l > 16) nb++; }
  return { mean: Math.round(sum / n), nonblack: Math.round(nb * 100 / n), w: gw, h: gh };
};

// ------------------------------------------------------------------ voice
let au = null, auReady = false;
function attachVoice() {
  if (au || !window.__VOICE_URL) return;
  try {
    au = new Audio(); au.preload = 'auto'; au.src = window.__VOICE_URL;
    au.addEventListener('canplaythrough', () => { auReady = true; });
    au.addEventListener('error', () => { auReady = false; });
    au.load();
  } catch (e) { au = null; }
}
setInterval(attachVoice, 400);

// ------------------------------------------------------------------ music + sfx (WebAudio procedural)
let AC = null, master = null, musicGain = null, sfxGain = null, lastStep = -1;
function initAudio() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
    musicGain = AC.createGain(); musicGain.gain.value = 0.20; musicGain.connect(master);
    sfxGain = AC.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
  } catch (e) { AC = null; }
}
function tone(f0, f1, dur, type, gain, delay, dest) {
  if (!AC) return;
  try {
    const t0 = AC.currentTime + (delay || 0);
    const o = AC.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const gn = AC.createGain(); gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), t0 + Math.min(0.04, dur * 0.3));
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(dest || sfxGain); o.start(t0); o.stop(t0 + dur + 0.05);
  } catch (e) { }
}
function noise(dur, f0, f1, gain, q, delay, dest) {
  if (!AC) return;
  try {
    const sr = AC.sampleRate, len = Math.max(1, Math.floor(sr * dur));
    const buf = AC.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(); src.buffer = buf;
    const flt = AC.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = q || 1.0;
    const t0 = AC.currentTime + (delay || 0);
    flt.frequency.setValueAtTime(Math.max(40, f0), t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    const gn = AC.createGain(); gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.06, dur * 0.25));
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(gn); gn.connect(dest || sfxGain); src.start(t0); src.stop(t0 + dur + 0.05);
  } catch (e) { }
}
const CHORDS = [[98, 146.83, 196, 246.94], [110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [110, 164.81, 220, 329.63]];
const ARP = [0, 2, 4, 2, 3, 1, 4, 2];
function musicStep(step) {
  if (!AC) return;
  const ch = CHORDS[Math.floor(step / 32) % CHORDS.length];
  if (step % 32 === 0) { for (const f of ch) tone(f, f, 7.4, 'sawtooth', 0.035, 0, musicGain); tone(ch[0] / 2, ch[0] / 2, 7.4, 'sine', 0.12, 0, musicGain); }
  if (step % 2 === 0) { tone(64, 42, 0.22, 'sine', 0.34, 0, musicGain); }             // kick
  if (step % 8 === 4) { noise(0.12, 1900, 900, 0.18, 1.2, 0, musicGain); }             // clap
  if (step % 2 === 1) { noise(0.045, 8200, 6200, 0.055, 2.5, 0, musicGain); }          // hat
  if (step % 4 === 0) { tone(ch[0] / 2, ch[0] / 2 * 0.985, 0.34, 'sawtooth', 0.12, 0, musicGain); } // bass
  // arp pluck
  const f = ch[ARP[step % ARP.length]] * 2;
  tone(f, f, 0.16, 'triangle', 0.045 + 0.015 * (step % 4 === 0), 0, musicGain);
}
// sfx scheduled off timeline: built from scene starts
const SFX = [];
(function () {
  SFX.push([0.05, () => noise(0.9, 500, 3200, 0.2, 0.7)]);
  SFX.push([0.72, () => { tone(70, 38, 0.9, 'sine', 0.5); noise(0.5, 3200, 600, 0.22, 0.8); }]);
  SFX.push([4.60, () => { noise(0.45, 400, 2600, 0.22, 0.8); tone(60, 40, 0.4, 'sine', 0.3); }]);
  for (let i = 0; i < PAIRS.length; i++) {
    const t0 = PAIR0 + i * PAIRLEN;
    SFX.push([t0, () => { noise(0.4, 450, 2800, 0.22, 0.8); }]);
    SFX.push([t0 + 0.92, () => { for (let j = 0; j < 3; j++) tone(520 + j * 90, 720 + j * 90, 0.1, 'triangle', 0.05, j * 0.12); }]);
    if (PAIRS[i].winner != null) {
      SFX.push([t0 + 3.55, () => { tone(72, 40, 0.8, 'sine', 0.5); noise(0.5, 5200, 900, 0.2, 1.4); tone(660, 990, 0.35, 'triangle', 0.09, 0.04); }]);
    } else {
      SFX.push([t0 + 3.55, () => { tone(300, 520, 0.35, 'sine', 0.14); noise(0.4, 2000, 4000, 0.12, 1.5); }]);
    }
  }
  SFX.push([80.26, () => { noise(0.4, 500, 3000, 0.2, 0.8); }]);
  SFX.push([81.2, () => { tone(440, 660, 0.3, 'triangle', 0.12); tone(660, 880, 0.45, 'triangle', 0.1, 0.16); }]);
  SFX.sort((a, b) => a[0] - b[0]);
})();

function audioTick(T, prevT) {
  if (!AC || !playing) return;
  const step = Math.floor(T / 0.2419);
  if (step !== lastStep) { lastStep = step; if (step >= 0) musicStep(step); }
  for (const [st, fn] of SFX) if (st > prevT && st <= T) { try { fn(); } catch (e) { } }
}

function tick(now) {
  if (playing) {
    const dt = Math.min(0.1, (now - lastNow) / 1000 || 0);
    lastNow = now;
    const prev = curT;
    curT += dt;
    if (curT >= DUR) { curT = 0; if (au) { try { au.currentTime = 0; } catch (e) { } } }
    seed((Math.floor(curT * 30) + 1) * 7919 + 17);
    drawAt(curT);
    audioTick(curT, prev);
    if (au && auReady) { try { if (Math.abs(au.currentTime - curT) > 0.3) au.currentTime = curT; } catch (e) { } }
    syncUI();
  }
  requestAnimationFrame(tick);
}
window.__play = function (on) {
  playing = on == null ? !playing : !!on;
  if (playing) {
    initAudio();
    if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) { } }
    lastNow = performance.now(); lastStep = Math.floor(curT / 0.2419) - 1;
    if (au && auReady) { try { au.currentTime = curT; au.play(); } catch (e) { } }
  } else if (au) { try { au.pause(); } catch (e) { } }
  syncUI();
};
if (ppEl) ppEl.addEventListener('click', () => window.__play());
if (slEl) slEl.addEventListener('input', () => { window.__play(false); window.__seek(+slEl.value); });

loadMedia().then(() => {
  try {
    seek(0);
    window.__ready = true;
    if (loadEl) loadEl.style.display = 'none';
  } catch (e) {
    errors.push('boot: ' + (e && e.message ? e.message : e));
    if (loadEl) loadEl.textContent = 'خطأ: ' + (e && e.message ? e.message : e);
  }
  requestAnimationFrame(tick);
});
