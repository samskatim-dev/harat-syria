// madrid-mg: final frame-by-frame render + offline music/SFX track.
// Runs inside GitHub Actions (puppeteer-core + Chrome + SwiftShader).
// Frames come from the page's own deterministic render(t) via window.__seek(t).
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_DIR || '/tmp/mm_out';
const FRAMES = path.join(OUT, 'frames');
const FPS = 30;
const JPEG_Q = 0.95;
const MAX_FRAMES = parseInt(process.env.MAX_FRAMES || '0', 10); // 0 = all (test hook)

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

fs.mkdirSync(FRAMES, { recursive: true });
for (const f of fs.readdirSync(FRAMES)) { if (/^f_\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(FRAMES, f)); }

const report = { when: new Date().toISOString(), fps: FPS, jpegQuality: JPEG_Q, errors: [] };

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=4096']
});
report.browser = await browser.version();

const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
const consoleErrors = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => consoleErrors.push('pageerror: ' + String(e.message || e).slice(0, 400)));

const t0 = Date.now();
await page.goto(BASE + '/madrid-mg/index.html', { waitUntil: 'load', timeout: 240000 });
await page.waitForFunction('window.__ready === true', { timeout: 300000 });
try { await page.waitForFunction('!!window.__VOICE_URL', { timeout: 60000 }); } catch (e) { report.errors.push('voice url wait: ' + String(e && e.message || e)); }
report.bootMs = Date.now() - t0;

report.diag = await page.evaluate(() => window.__diag && window.__diag());
report.voice = await page.evaluate(async () => {
  try {
    if (!window.__VOICE_URL) return { ok: false, why: 'no __VOICE_URL' };
    const a = new Audio(window.__VOICE_URL);
    await new Promise((res) => { a.addEventListener('loadedmetadata', res, { once: true }); a.addEventListener('error', res, { once: true }); setTimeout(res, 8000); });
    return { ok: isFinite(a.duration) && a.duration > 0, duration: a.duration };
  } catch (e) { return { error: String(e && e.message || e) }; }
});
const DUR = Number(await page.evaluate(() => (window.MD_DUR) || 88.0));
if (!isFinite(DUR) || DUR < 5) throw new Error('bad duration: ' + DUR);
report.duration = DUR;

report.probes = {};
for (const tt of [0.5, DUR * 0.3, DUR * 0.6, DUR - 1.0]) {
  report.probes[tt.toFixed(2)] = await page.evaluate(t => window.__probe(t), tt);
}

// ---- offline music + SFX track: same synth graph + schedule as the page's live WebAudio ----
log('rendering music + SFX offline');
const sfx = await page.evaluate(async () => {
  const sr = 48000;
  const DUR = window.MD_DUR || 88.0;
  const PAIRS = window.MD_PAIRS || [];
  const PAIR0 = window.MD_PAIR0 || 4.6;
  const PAIRLEN = window.MD_PAIRLEN || 5.82;
  const oac = new OfflineAudioContext(2, Math.ceil(sr * DUR), sr);
  const master = oac.createGain(); master.gain.value = 0.9; master.connect(oac.destination);
  const musicGain = oac.createGain(); musicGain.gain.value = 0.20; musicGain.connect(master);
  const sfxGain = oac.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
  let events = 0;
  function tone(f0, f1, dur, type, gain, delay, dest, when) {
    try {
      const t0 = when + (delay || 0);
      const o = oac.createOscillator(); o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, f0), t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      const gn = oac.createGain(); gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), t0 + Math.min(0.04, dur * 0.3));
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(gn); gn.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
      events++;
    } catch (e) { }
  }
  function noise(dur, f0, f1, gain, q, delay, dest, when) {
    try {
      const len = Math.max(1, Math.floor(sr * dur));
      const buf = oac.createBuffer(1, len, sr); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = oac.createBufferSource(); src.buffer = buf;
      const flt = oac.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = q || 1.0;
      const t0 = when + (delay || 0);
      flt.frequency.setValueAtTime(Math.max(40, f0), t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
      const gn = oac.createGain(); gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.06, dur * 0.25));
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt); flt.connect(gn); gn.connect(dest); src.start(t0); src.stop(t0 + dur + 0.05);
      events++;
    } catch (e) { }
  }
  const CHORDS = [[98, 146.83, 196, 246.94], [110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [110, 164.81, 220, 329.63]];
  const ARP = [0, 2, 4, 2, 3, 1, 4, 2];
  const STEP = 0.2419;
  const nSteps = Math.floor(DUR / STEP);
  for (let k = 0; k <= nSteps; k++) {
    const t = k * STEP;
    const ch = CHORDS[Math.floor(k / 32) % CHORDS.length];
    if (k % 32 === 0) { for (const f of ch) tone(f, f, 7.4, 'sawtooth', 0.035, 0, musicGain, t); tone(ch[0] / 2, ch[0] / 2, 7.4, 'sine', 0.12, 0, musicGain, t); }
    if (k % 2 === 0) tone(64, 42, 0.22, 'sine', 0.34, 0, musicGain, t);
    if (k % 8 === 4) noise(0.12, 1900, 900, 0.18, 1.2, 0, musicGain, t);
    if (k % 2 === 1) noise(0.045, 8200, 6200, 0.055, 2.5, 0, musicGain, t);
    if (k % 4 === 0) tone(ch[0] / 2, ch[0] / 2 * 0.985, 0.34, 'sawtooth', 0.12, 0, musicGain, t);
    const f = ch[ARP[k % ARP.length]] * 2;
    tone(f, f, 0.16, 'triangle', 0.045 + (k % 4 === 0 ? 0.015 : 0), 0, musicGain, t);
  }
  noise(0.9, 500, 3200, 0.2, 0.7, 0, sfxGain, 0.05);
  tone(70, 38, 0.9, 'sine', 0.5, 0, sfxGain, 0.72); noise(0.5, 3200, 600, 0.22, 0.8, 0, sfxGain, 0.72);
  noise(0.45, 400, 2600, 0.22, 0.8, 0, sfxGain, 4.60); tone(60, 40, 0.4, 'sine', 0.3, 0, sfxGain, 4.60);
  for (let i = 0; i < PAIRS.length; i++) {
    const t0 = PAIR0 + i * PAIRLEN;
    noise(0.4, 450, 2800, 0.22, 0.8, 0, sfxGain, t0);
    for (let j = 0; j < 3; j++) tone(520 + j * 90, 720 + j * 90, 0.1, 'triangle', 0.05, j * 0.12, sfxGain, t0 + 0.92);
    if (PAIRS[i].winner != null) {
      tone(72, 40, 0.8, 'sine', 0.5, 0, sfxGain, t0 + 3.55);
      noise(0.5, 5200, 900, 0.2, 1.4, 0, sfxGain, t0 + 3.55);
      tone(660, 990, 0.35, 'triangle', 0.09, 0.04, sfxGain, t0 + 3.55);
    } else {
      tone(300, 520, 0.35, 'sine', 0.14, 0, sfxGain, t0 + 3.55);
      noise(0.4, 2000, 4000, 0.12, 1.5, 0, sfxGain, t0 + 3.55);
    }
  }
  noise(0.4, 500, 3000, 0.2, 0.8, 0, sfxGain, 80.26);
  tone(440, 660, 0.3, 'triangle', 0.12, 0, sfxGain, 81.2); tone(660, 880, 0.45, 'triangle', 0.1, 0.16, sfxGain, 81.2);

  const rendered = await oac.startRendering();
  const L = rendered.getChannelData(0), R = rendered.getChannelData(1), n = L.length;
  const buf = new ArrayBuffer(44 + n * 4), dv = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
  ws(36, 'data'); dv.setUint32(40, n * 4, true);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    dv.setInt16(44 + i * 4, Math.round(l * 32767), true);
    dv.setInt16(44 + i * 4 + 2, Math.round(r * 32767), true);
  }
  const u8 = new Uint8Array(buf); let s = ''; const CH = 0x8000;
  for (let k = 0; k < u8.length; k += CH) s += String.fromCharCode.apply(null, u8.subarray(k, k + CH));
  return { b64: btoa(s), events, peak: +peak.toFixed(3), samples: n };
});
fs.writeFileSync(path.join(OUT, 'music_sfx.wav'), Buffer.from(sfx.b64, 'base64'));
delete sfx.b64;
report.sfx = sfx;
log('music+sfx events', sfx.events, 'peak', sfx.peak);

// ---- frame loop ----
let N = Math.round(DUR * FPS);
if (MAX_FRAMES > 0 && MAX_FRAMES < N) N = MAX_FRAMES;
report.frames = N;
log('capturing', N, 'frames at', FPS, 'fps (' + DUR + 's)');
let minBytes = 1e12, maxBytes = 0, sumBytes = 0, blank = 0;
const started = Date.now();
for (let i = 0; i < N; i++) {
  const t = Math.min(i / FPS, DUR);
  let b64 = null, err = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      b64 = await page.evaluate(async (tt, q) => {
        window.__seek(tt);
        const c = document.getElementById('c');
        const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
        const u = new Uint8Array(await blob.arrayBuffer());
        let s = ''; const CH = 0x8000;
        for (let k = 0; k < u.length; k += CH) s += String.fromCharCode.apply(null, u.subarray(k, k + CH));
        return btoa(s);
      }, t, JPEG_Q);
      err = null; break;
    } catch (e) { err = String(e && e.message || e); await sleep(300 * attempt); }
  }
  if (b64 == null) {
    report.errors.push('frame ' + i + ' at ' + t.toFixed(3) + ': ' + err);
    throw new Error('frame ' + i + ' failed: ' + err);
  }
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 4000) blank++;
  if (buf.length < minBytes) minBytes = buf.length;
  if (buf.length > maxBytes) maxBytes = buf.length;
  sumBytes += buf.length;
  fs.writeFileSync(path.join(FRAMES, 'f_' + String(i + 1).padStart(5, '0') + '.jpg'), buf);
  if (i === 0 || i % 60 === 0 || i === N - 1) {
    const el = (Date.now() - started) / 1000;
    const eta = el / (i + 1) * (N - i - 1);
    log('frame', i + 1, '/', N, 't=' + t.toFixed(2), 'ms/frame=' + (el * 1000 / (i + 1)).toFixed(0), 'eta=' + Math.round(eta) + 's');
  }
}
report.captureSec = Math.round((Date.now() - started) / 1000);
report.frameBytes = { min: minBytes, max: maxBytes, avg: Math.round(sumBytes / N), totalMB: +(sumBytes / 1048576).toFixed(1), blankSuspicious: blank };
report.consoleErrors = consoleErrors.slice(0, 25);
report.pageErrors = await page.evaluate(() => (window.__ERR || []).slice(0, 20));
report.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
log('done: frames', N, 'in', report.captureSec + 's', 'avg', report.frameBytes.avg, 'bytes', 'blank?', blank);
await page.close();
await browser.close();
