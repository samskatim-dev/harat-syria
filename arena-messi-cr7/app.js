// ARENA LIVE v2 — 2D overlay (logo, animated scoreboard, spring captions, cut transitions) + preview.
import { DUR, SHOTS, shotIndexAt, scoreInfo, scoreEvents, popCounts, clamp, easeOut, easeOutCubic, easeOutBack } from './timeline.js?v=2';
import { scheduleAudio } from './audio.js?v=2';
import { buildWorld, W, H, RTL_FONT } from './scene.js?v=2';

const V = '2';
const CREST_KEYS = ['bar', 'psg', 'mia', 'arg', 'rm', 'mu', 'juv', 'por', 'ahl'];

function loadImg(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src + '?v=' + V;
  });
}
async function loadAssets() {
  const a = { crests: {}, players: {} };
  await Promise.all([
    ...CREST_KEYS.map(async k => { a.crests[k] = await loadImg('./assets/crest_' + k + '.webp'); }),
    (async () => { a.players.m = await loadImg('./assets/player_m.webp'); })(),
    (async () => { a.players.r = await loadImg('./assets/player_r.webp'); })(),
  ]);
  a.missing = [];
  for (const k of CREST_KEYS) if (!a.crests[k]) a.missing.push('crest_' + k);
  if (!a.players.m) a.missing.push('player_m');
  if (!a.players.r) a.missing.push('player_r');
  return a;
}

// =========================================================================
//  OVERLAY (2D canvas)
// =========================================================================
function drawLogo(x, t) {
  x.save();
  x.translate(34, 34);
  x.strokeStyle = '#ff8a3c'; x.lineWidth = 7; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(4, 56); x.lineTo(26, 6); x.lineTo(48, 56); x.stroke();
  x.beginPath(); x.moveTo(16, 36); x.lineTo(38, 36); x.stroke();
  x.fillStyle = '#ffffff'; x.font = '900 40px Arial, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  x.fillText('ARENA', 62, 28);
  x.fillStyle = '#ff8a3c'; x.font = '900 20px Arial, sans-serif'; x.fillText('L I V E', 64, 58);
  // sweeping shine over the wordmark
  const ph = (t % 3.2) / 3.2;
  if (ph < 0.35) {
    const k = ph / 0.35;
    x.save(); x.beginPath(); x.rect(58, 2, 230, 70); x.clip();
    const gx = 58 + 240 * k;
    const g = x.createLinearGradient(gx - 40, 0, gx + 40, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(58, 2, 230, 70);
    x.restore();
  }
  x.restore();
}
function roundRect(x, rx, ry, w, h, r) {
  x.beginPath(); x.moveTo(rx + r, ry); x.arcTo(rx + w, ry, rx + w, ry + h, r); x.arcTo(rx + w, ry + h, rx, ry + h, r); x.arcTo(rx, ry + h, rx, ry, r); x.arcTo(rx, ry, rx + w, ry, r); x.closePath();
}
function drawBallIcon(x, cx, cy, r) {
  const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#f5c93a'); g.addColorStop(1, '#b8860b');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
  x.fillStyle = 'rgba(60,40,0,0.55)';
  x.beginPath(); x.arc(cx, cy - r * 0.35, r * 0.22, 0, 6.3); x.fill();
  x.beginPath(); x.arc(cx - r * 0.4, cy + r * 0.25, r * 0.2, 0, 6.3); x.fill();
  x.beginPath(); x.arc(cx + r * 0.4, cy + r * 0.25, r * 0.2, 0, 6.3); x.fill();
}
function drawBootIcon(x, cx, cy, r) {
  const g = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, '#fff0a8'); g.addColorStop(0.6, '#f2c02f'); g.addColorStop(1, '#a9780a');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(cx - r * 0.9, cy - r * 0.85); x.lineTo(cx - r * 0.25, cy - r * 0.85); x.lineTo(cx - r * 0.1, cy + r * 0.05);
  x.lineTo(cx + r * 0.85, cy + r * 0.3); x.quadraticCurveTo(cx + r * 1.05, cy + r * 0.85, cx + r * 0.5, cy + r * 0.85);
  x.lineTo(cx - r * 0.85, cy + r * 0.85); x.closePath(); x.fill();
  x.fillStyle = 'rgba(60,40,0,0.5)'; x.fillRect(cx - r * 0.85, cy + r * 0.55, r * 1.55, r * 0.14);
}
function drawScoreboard(x, t) {
  const info = scoreInfo(t);
  const dt = t - info.at;
  const changedM = info.to.m !== info.from.m, changedR = info.to.r !== info.from.r;
  const counting = dt >= 0 && dt < 1.05 && (changedM || changedR);
  const k = clamp(dt / 0.92, 0, 1);
  const ek = easeOutCubic(k);
  const mF = info.from.m + (info.to.m - info.from.m) * ek;
  const rF = info.from.r + (info.to.r - info.from.r) * ek;
  const m = Math.round(mF), r = Math.round(rF);
  // bounce while the digits roll, then a settle spring
  const bounce = counting ? 1 + 0.16 * Math.exp(-dt * 2.4) * Math.abs(Math.sin(dt * 16)) : 1;
  const pc = popCounts(t);
  const pcPrev = popCounts(t - 0.14);
  const cards = [
    { x: 36, name: 'ميسي', num: m, delta: info.to.m - info.from.m, accent: '#59c8ff', nameCol: '#c9ecff', stats: [pc.m.ball, pc.m.boot], prevStats: [pcPrev.m.ball, pcPrev.m.boot], side: 'm' },
    { x: 566, name: 'رونالدو', num: r, delta: info.to.r - info.from.r, accent: '#ffd23f', nameCol: '#ffeaa0', stats: [pc.r.ball, pc.r.boot], prevStats: [pcPrev.r.ball, pcPrev.r.boot], side: 'r' },
  ];
  const enterK = easeOutBack(clamp(t / 0.6, 0, 1));
  for (const c of cards) {
    const dy = -86 * (1 - enterK);
    x.save(); x.globalAlpha = clamp(t / 0.25, 0, 1); x.translate(0, dy);
    roundRect(x, c.x, 96, 478, 170, 22);
    x.fillStyle = 'rgba(7,12,28,0.76)'; x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 3; x.stroke();
    x.save(); roundRect(x, c.x, 96, 478, 170, 22); x.clip();
    x.fillStyle = c.accent; x.fillRect(c.x, 96, 478, 9);
    if (counting && c.delta > 0) { // glowing top bar while counting
      x.globalAlpha = 0.35 + 0.5 * Math.exp(-dt * 2);
      x.fillStyle = '#fff6c8'; x.fillRect(c.x, 96, 478, 9);
      x.globalAlpha = 1;
    }
    x.restore();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = c.nameCol; x.font = `800 42px ${RTL_FONT}`;
    x.fillText(c.name, c.x + 239, 122);
    const hasStats = c.stats[0] > 0 || c.stats[1] > 0;
    const numY = hasStats ? 178 : 194;
    x.save(); x.translate(c.x + 239, numY); x.scale(bounce, bounce);
    x.fillStyle = '#ffffff'; x.font = hasStats ? '900 78px Arial, sans-serif' : '900 92px Arial, sans-serif';
    if (counting && c.delta > 0) { x.shadowColor = c.accent; x.shadowBlur = 26 * Math.exp(-dt * 2); }
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 8; x.lineJoin = 'round';
    x.strokeText(String(c.num), 0, 0); x.fillText(String(c.num), 0, 0);
    x.restore();
    // "+N" delta chip rising and fading
    if (c.delta > 0 && dt >= 0 && dt < 1.25) {
      const dd = dt / 1.25;
      x.save(); x.globalAlpha = (1 - dd) * clamp(dt / 0.08, 0, 1);
      x.font = '900 48px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const tx = c.x + 239 + 122, ty = numY - 34 - 36 * dd;
      x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,0.75)'; x.lineJoin = 'round'; x.strokeText('+' + c.delta, tx, ty);
      x.fillStyle = c.accent; x.fillText('+' + c.delta, tx, ty);
      x.restore();
    }
    if (hasStats) {
      x.font = '900 30px Arial, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle';
      const by = 236, bx = c.x + 152;
      const bPop = c.stats[0] > c.prevStats[0] ? 1.5 : 1;
      const tPop = c.stats[1] > c.prevStats[1] ? 1.5 : 1;
      x.save(); x.translate(bx, by); x.scale(bPop, bPop); drawBallIcon(x, 0, 0, 13); x.restore();
      x.fillText(String(c.stats[0]), bx + 20, by + 1);
      x.save(); x.translate(bx + 96, by); x.scale(tPop, tPop); drawBootIcon(x, 0, 0, 12); x.restore();
      x.fillText(String(c.stats[1]), bx + 116, by + 1);
    }
    x.restore();
  }
}
function fitFont(x, text, maxW, size, weight) {
  let s = size;
  while (s > 40) { x.font = `${weight || 900} ${s}px ${RTL_FONT}`; if (x.measureText(text).width <= maxW) break; s -= 4; }
  return s;
}
function drawCaption(x, t, shot) {
  const lines = shot.lines; const n = lines.length;
  const baseY = n === 1 ? (shot.sub ? 322 : 350) : (shot.sub ? 268 : 318);
  const lineH = n === 1 ? 0 : 112;
  for (let i = 0; i < n; i++) {
    const a0 = shot.s + i * 0.10;
    const age = t - a0; if (age < 0) continue;
    const [txt, style] = lines[i];
    const size = fitFont(x, txt, 992, 102, 900);
    const alpha = clamp(age / 0.13, 0, 1);
    const sc = 0.70 + 0.30 * easeOutBack(clamp(age / 0.36, 0, 1)) + 0.02 * Math.exp(-age * 6) * Math.sin(age * 22);
    const tilt = (i === 0 ? 1 : -1) * 0.075 * (1 - easeOut(clamp(age / 0.34, 0, 1)));
    const y = baseY + i * Math.max(lineH, size * 0.98) + Math.sin(t * 2.2 + i) * 2;
    x.save();
    x.globalAlpha = alpha;
    x.translate(540, y); x.rotate(tilt); x.scale(sc, sc);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${size}px ${RTL_FONT}`;
    x.lineJoin = 'round'; x.lineWidth = size * 0.19; x.strokeStyle = 'rgba(8,8,14,0.96)';
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 14; x.shadowOffsetY = 6;
    x.strokeText(txt, 0, 0);
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.fillStyle = style === 1 ? '#ffd83a' : '#ffffff';
    x.fillText(txt, 0, 0);
    x.restore();
  }
  if (shot.sub) {
    const a0 = shot.s + n * 0.10 + 0.08;
    const age = t - a0;
    if (age >= 0) {
      const alpha = clamp(age / 0.15, 0, 1);
      const sc = 0.75 + 0.25 * easeOutBack(clamp(age / 0.4, 0, 1));
      const sz = fitFont(x, shot.sub, 900, 54, 800);
      x.save(); x.globalAlpha = alpha;
      x.translate(540, baseY + n * 112 + 46); x.scale(sc, sc);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${sz}px ${RTL_FONT}`;
      x.lineJoin = 'round'; x.lineWidth = sz * 0.2; x.strokeStyle = 'rgba(8,8,14,0.95)';
      x.strokeText(shot.sub, 0, 0);
      x.fillStyle = '#e8f2ff'; x.fillText(shot.sub, 0, 0);
      x.restore();
    }
  }
}
function drawCut(x, t, si, shot) {
  if (si === 0) {
    const a = 1 - clamp(t / 0.55, 0, 1);
    if (a > 0) {
      x.save(); x.globalCompositeOperation = 'lighter';
      x.fillStyle = `rgba(255,240,205,${0.5 * a * a})`; x.fillRect(0, 0, W, H);
      // gold speed lines from the centre
      x.translate(W / 2, H * 0.45);
      for (let i = 0; i < 26; i++) {
        const ang = (i / 26) * Math.PI * 2 + 0.2;
        const r0 = 160 + (1 - a) * 900, r1 = r0 + 280 * a + 60;
        x.strokeStyle = `rgba(255,230,160,${0.5 * a})`; x.lineWidth = 5 + (i % 3) * 2;
        x.beginPath(); x.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0); x.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1); x.stroke();
      }
      x.restore();
    }
    return;
  }
  const dt = t - shot.s;
  if (dt < 0.36) {
    const p = dt / 0.36;
    x.save(); x.globalCompositeOperation = 'lighter';
    const a = Math.pow(1 - p, 2);
    x.fillStyle = `rgba(255,238,196,${0.40 * a})`; x.fillRect(0, 0, W, H);
    const cx = -300 + (W + 600) * easeOut(p);
    x.save(); x.translate(cx, H * 0.5); x.rotate(-0.30);
    const grd = x.createLinearGradient(-280, 0, 280, 0);
    grd.addColorStop(0, 'rgba(255,180,40,0)'); grd.addColorStop(0.32, 'rgba(255,206,80,0.55)');
    grd.addColorStop(0.5, 'rgba(255,252,236,0.95)'); grd.addColorStop(0.68, 'rgba(255,206,80,0.55)'); grd.addColorStop(1, 'rgba(255,180,40,0)');
    x.fillStyle = grd; x.fillRect(-280, -H, 560, H * 2);
    for (let i = 0; i < 16; i++) {
      const yy = -H * 0.5 + ((i * 379) % H);
      const xx = -190 + Math.sin(i * 2.3) * 130;
      const rr = 4 + (i % 4) * 3.5;
      x.fillStyle = `rgba(255,248,210,${(1 - p) * 0.9})`;
      x.beginPath(); x.arc(xx, yy, rr, 0, 6.3); x.fill();
    }
    x.restore(); x.restore();
  }
}
function drawOverlay(x, t) {
  const vg = x.createLinearGradient(0, 0, 0, 560);
  vg.addColorStop(0, 'rgba(4,6,18,0.55)'); vg.addColorStop(0.75, 'rgba(4,6,18,0.18)'); vg.addColorStop(1, 'rgba(4,6,18,0)');
  x.fillStyle = vg; x.fillRect(0, 0, W, 560);
  const si = shotIndexAt(t), shot = SHOTS[si];
  drawLogo(x, t);
  drawScoreboard(x, t);
  drawCaption(x, t, shot);
  drawCut(x, t, si, shot);
  // bottom shade for UI safe area
  const bg = x.createLinearGradient(0, H - 260, 0, H);
  bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,0.42)');
  x.fillStyle = bg; x.fillRect(0, H - 260, W, 260);
}

// =========================================================================
//  BOOT + PREVIEW CONTROLS
// =========================================================================
export async function boot(canvas, loadEl) {
  const ctx = canvas.getContext('2d');
  const fonts = Promise.all([
    document.fonts.load('900 100px Cairo').catch(() => { }),
    document.fonts.load('800 44px Cairo').catch(() => { }),
    document.fonts.load('900 100px CairoLocal').catch(() => { }),
  ]);
  const assets = await loadAssets();
  await fonts;
  await document.fonts.ready.catch(() => { });
  const world = buildWorld(assets);
  let curT = 0;
  function renderFrame(t) {
    t = clamp(t, 0, DUR);
    world.update(t);
    world.renderer.render(world.scene, world.camera);
    ctx.drawImage(world.glc, 0, 0, W, H);
    drawOverlay(ctx, t);
  }
  window.__seek = (t) => { curT = t; renderFrame(t); };
  window.__probe = (t) => { renderFrame(t); return { t, shot: SHOTS[shotIndexAt(t)].cam }; };
  window.__diag = () => ({ calls: world.renderer.info.render.calls, tris: world.renderer.info.render.triangles, size: [W, H], missing: assets.missing });
  window.ARENA_DUR = DUR;

  window.__offlineAudio = async (seconds) => {
    const dur = (seconds && seconds > 0) ? Math.min(seconds, DUR) : DUR;
    const sr = 48000;
    const oac = new OfflineAudioContext(2, Math.ceil(sr * (dur + 0.3)), sr);
    const ev = scheduleAudio(oac, oac.destination, 0, 0, dur);
    const buf = await oac.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
    let peak = 0; for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > peak) peak = a; }
    const g = peak > 0.96 ? 0.96 / peak : 1;
    const ab = new ArrayBuffer(44 + n * 4); const dv = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    ws(36, 'data'); dv.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) {
      dv.setInt16(44 + i * 4, Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), true);
      dv.setInt16(44 + i * 4 + 2, Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), true);
    }
    const u8 = new Uint8Array(ab); let s = ''; const CH = 0x8000;
    for (let k = 0; k < u8.length; k += CH) s += String.fromCharCode.apply(null, u8.subarray(k, k + CH));
    return { b64: btoa(s), events: ev, peak: +peak.toFixed(3), samples: n };
  };

  const pp = document.getElementById('pp'), slider = document.getElementById('t'), tm = document.getElementById('tm');
  let playing = false, actx = null, liveGain = null, lastTs = 0;
  function stopAudio() { if (liveGain) { try { liveGain.gain.value = 0; liveGain.disconnect(); } catch (e) { } liveGain = null; } }
  function startAudio(from) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      stopAudio();
      liveGain = actx.createGain(); liveGain.connect(actx.destination);
      scheduleAudio(actx, liveGain, actx.currentTime + 0.1, from, 0);
    } catch (e) { }
  }
  function fmt(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }
  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000); lastTs = ts;
    curT += dt;
    if (curT >= DUR) { curT = DUR; playing = false; stopAudio(); pp.textContent = '↻'; }
    renderFrame(curT);
    if (slider) slider.value = curT; if (tm) tm.textContent = fmt(curT);
    if (playing) requestAnimationFrame(tick);
  }
  if (pp) pp.addEventListener('click', () => {
    if (playing) { playing = false; stopAudio(); pp.textContent = '▶'; return; }
    if (curT >= DUR - 0.05) curT = 0;
    playing = true; lastTs = 0; pp.textContent = '❚❚';
    startAudio(curT); requestAnimationFrame(tick);
  });
  if (slider) {
    slider.max = DUR;
    slider.addEventListener('input', () => {
      curT = parseFloat(slider.value) || 0;
      renderFrame(curT); if (tm) tm.textContent = fmt(curT);
      if (playing) startAudio(curT);
    });
  }
  window.__isPlaying = () => playing;

  renderFrame(0);
  window.__ready = true;
  if (loadEl) loadEl.style.display = 'none';
}
