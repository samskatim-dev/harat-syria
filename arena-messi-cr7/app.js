// ARENA LIVE — 2D overlay (logo, scoreboard, captions) + preview controls.
import { DUR, SHOTS, shotIndexAt, scoreInfo, popCounts, clamp, easeOut } from './timeline.js';
import { scheduleAudio } from './audio.js';
import { buildWorld, W, H, RTL_FONT } from './scene.js';

function easeOutBack(x) { x = clamp(x, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }

// =========================================================================
//  OVERLAY (2D canvas: logo, scoreboard, captions)
// =========================================================================
function drawLogo(x) {
  x.save();
  x.translate(34, 34);
  x.strokeStyle = '#ff8a3c'; x.lineWidth = 7; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(4, 56); x.lineTo(26, 6); x.lineTo(48, 56); x.stroke();
  x.beginPath(); x.moveTo(16, 36); x.lineTo(38, 36); x.stroke();
  x.fillStyle = '#ffffff'; x.font = '900 40px Arial, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  x.fillText('ARENA', 62, 28);
  x.fillStyle = '#ff8a3c'; x.font = '900 20px Arial, sans-serif'; x.fillText('L I V E', 64, 58);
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
  const k = easeOut(clamp((t - info.at) / 0.9, 0, 1));
  const m = Math.round(info.from.m + (info.to.m - info.from.m) * k);
  const r = Math.round(info.from.r + (info.to.r - info.from.r) * k);
  const counting = t - info.at < 0.95 && (info.to.m !== info.from.m || info.to.r !== info.from.r);
  const pulse = counting ? 1 + 0.10 * Math.sin(clamp((t - info.at) / 0.9, 0, 1) * Math.PI) : 1;
  const pc = popCounts(t);
  const cards = [
    { x: 36, name: 'ميسي', num: m, accent: '#59c8ff', nameCol: '#c9ecff', stats: [pc.m.ball, pc.m.boot], side: 'm' },
    { x: 566, name: 'رونالدو', num: r, accent: '#ffd23f', nameCol: '#ffeaa0', stats: [pc.r.ball, pc.r.boot], side: 'r' },
  ];
  for (const c of cards) {
    roundRect(x, c.x, 96, 478, 170, 22);
    x.fillStyle = 'rgba(7,12,28,0.74)'; x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 3; x.stroke();
    x.save(); roundRect(x, c.x, 96, 478, 170, 22); x.clip();
    x.fillStyle = c.accent; x.fillRect(c.x, 96, 478, 9);
    x.restore();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = c.nameCol; x.font = `800 44px ${RTL_FONT}`;
    x.fillText(c.name, c.x + 239, 138);
    const hasStats = c.stats[0] > 0 || c.stats[1] > 0;
    x.save(); x.translate(c.x + 239, hasStats ? 178 : 200); x.scale(pulse, pulse);
    x.fillStyle = '#ffffff'; x.font = hasStats ? '900 76px Arial, sans-serif' : '900 88px Arial, sans-serif';
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 8; x.lineJoin = 'round';
    x.strokeText(String(c.num), 0, 0); x.fillText(String(c.num), 0, 0);
    x.restore();
    if (hasStats) {
      x.font = '900 32px Arial, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle';
      const by = 233, bx = c.x + 148;
      drawBallIcon(x, bx, by, 13); x.fillText(String(c.stats[0]), bx + 20, by + 1);
      drawBootIcon(x, bx + 96, by, 12); x.fillText(String(c.stats[1]), bx + 116, by + 1);
    }
  }
}
function fitFont(x, text, maxW, size, weight) {
  let s = size;
  while (s > 40) { x.font = `${weight || 900} ${s}px ${RTL_FONT}`; if (x.measureText(text).width <= maxW) break; s -= 4; }
  return s;
}
function drawCaption(x, t, shot) {
  const age = t - shot.s;
  if (age < 0) return;
  const lines = shot.lines;
  const n = lines.length;
  const a = clamp(age / 0.16, 0, 1);
  const sc = 0.84 + 0.16 * easeOutBack(clamp(age / 0.34, 0, 1));
  const baseY = n === 1 ? (shot.sub ? 318 : 350) : (shot.sub ? 268 : 318);
  const lineH = n === 1 ? 0 : 112;
  for (let i = 0; i < n; i++) {
    const [txt, style] = lines[i];
    const size = fitFont(x, txt, 992, 102, 900);
    const y = baseY + i * Math.max(lineH, size * 0.98);
    x.save();
    x.globalAlpha = a;
    x.translate(540, y); x.scale(sc, sc);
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
    const sz = fitFont(x, shot.sub, 900, 54, 800);
    x.save(); x.globalAlpha = a;
    x.translate(540, (n === 1 ? 318 : 268) + n * 112 + 40); x.scale(sc, sc);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${sz}px ${RTL_FONT}`;
    x.lineJoin = 'round'; x.lineWidth = sz * 0.2; x.strokeStyle = 'rgba(8,8,14,0.95)'; x.strokeText(shot.sub, 0, 0);
    x.fillStyle = '#ffffff'; x.fillText(shot.sub, 0, 0);
    x.restore();
  }
}
function drawOverlay(x, t) {
  const vg = x.createLinearGradient(0, 0, 0, 560);
  vg.addColorStop(0, 'rgba(4,6,18,0.55)'); vg.addColorStop(0.75, 'rgba(4,6,18,0.18)'); vg.addColorStop(1, 'rgba(4,6,18,0)');
  x.fillStyle = vg; x.fillRect(0, 0, W, 560);
  const si = shotIndexAt(t), shot = SHOTS[si];
  drawLogo(x);
  drawScoreboard(x, t);
  drawCaption(x, t, shot);
}

// =========================================================================
//  BOOT + PREVIEW CONTROLS
// =========================================================================
export async function boot(canvas, loadEl) {
  const ctx = canvas.getContext('2d');
  try {
    await Promise.all([
      document.fonts.load('900 100px Cairo'), document.fonts.load('800 44px Cairo'),
      document.fonts.load('900 100px CairoLocal'),
    ]);
  } catch (e) { }
  await document.fonts.ready.catch(() => { });
  const world = buildWorld();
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
  window.__diag = () => ({ calls: world.renderer.info.render.calls, tris: world.renderer.info.render.triangles, size: [W, H] });
  window.ARENA_DUR = DUR;

  window.__offlineAudio = async () => {
    const sr = 48000;
    const oac = new OfflineAudioContext(2, Math.ceil(sr * (DUR + 0.3)), sr);
    const ev = scheduleAudio(oac, oac.destination, 0, 0);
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
      scheduleAudio(actx, liveGain, actx.currentTime + 0.1, from);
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
