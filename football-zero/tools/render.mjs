// football-zero: final frame-by-frame render + offline SFX track.
// Runs inside GitHub Actions (puppeteer-core + Chrome + SwiftShader).
// Frames come from the page's own deterministic render(t) via window.__seek(t).
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_DIR || '/tmp/fz_out';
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
await page.goto(BASE + '/football-zero/index.html?render=1', { waitUntil: 'load', timeout: 240000 });
await page.waitForFunction('window.__ready === true', { timeout: 180000 });
try {
  await page.waitForFunction(() => {
    const a = document.getElementById('au');
    return a && a.readyState >= 1 && isFinite(a.duration) && a.duration > 0;
  }, { timeout: 30000 });
} catch (e) { report.errors.push('audio wait: ' + String(e && e.message || e)); }
report.bootMs = Date.now() - t0;

report.diag = await page.evaluate(() => window.__diag && window.__diag());
const DUR = Number(await page.evaluate(() => (window.FZ_TIMING && window.FZ_TIMING.duration) || window.DUR || (window.FZ && window.FZ.duration)));
if (!isFinite(DUR) || DUR < 5) throw new Error('bad duration: ' + DUR);
report.duration = DUR;

// sanity probes before the long run
report.probes = {};
for (const tt of [0.5, DUR * 0.3, DUR * 0.6, DUR - 1.0]) {
  report.probes[tt.toFixed(2)] = await page.evaluate(t => window.__probe(t), tt);
}

// ---- offline SFX track: same synth events as the page's live WebAudio SFX ----
log('rendering SFX offline');
const sfx = await page.evaluate(async () => {
  const sr = 48000;
  const DUR = (window.FZ_TIMING && window.FZ_TIMING.duration) || window.DUR;
  const PHASES = window.PHASES, CLUBS = window.CLUBS, RM_T = window.RM_T;
  const SFX = [];
  [0].concat(PHASES.map(p => p.t0), CLUBS.map(c => c.t0)).forEach(t => SFX.push({ t: t, type: 'whoosh' }));
  CLUBS.forEach(c => {
    const step = c._cd / Math.max(1, c.zeros);
    for (let i = 0; i < c.zeros; i++) SFX.push({ t: c._ct + i * step + 0.04, type: 'tick', n: i });
    SFX.push({ t: c._ct + c._cd, type: 'thud' });
  });
  SFX.push({ t: RM_T.kan, type: 'boom' });
  const oac = new OfflineAudioContext(2, Math.ceil(sr * DUR), sr);
  for (const e of SFX) {
    const t0 = Math.max(0.001, Math.min(DUR - 0.02, e.t));
    try {
      if (e.type === 'whoosh') {
        const len = 0.3, buf = oac.createBuffer(1, Math.floor(sr * len), sr), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
        const src = oac.createBufferSource(); src.buffer = buf;
        const f = oac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
        f.frequency.setValueAtTime(420, t0); f.frequency.exponentialRampToValueAtTime(2400, t0 + 0.14); f.frequency.exponentialRampToValueAtTime(520, t0 + len);
        const g = oac.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
        src.connect(f); f.connect(g); g.connect(oac.destination); src.start(t0); src.stop(t0 + len);
      } else if (e.type === 'tick') {
        const o = oac.createOscillator(); o.type = 'triangle'; const base = 480 + (e.n || 0) * 32;
        o.frequency.setValueAtTime(base, t0); o.frequency.exponentialRampToValueAtTime(base * 1.45, t0 + 0.07);
        const g2 = oac.createGain(); g2.gain.setValueAtTime(0.001, t0); g2.gain.exponentialRampToValueAtTime(0.13, t0 + 0.012); g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
        o.connect(g2); g2.connect(oac.destination); o.start(t0); o.stop(t0 + 0.17);
      } else if (e.type === 'thud') {
        const o2 = oac.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(160, t0); o2.frequency.exponentialRampToValueAtTime(44, t0 + 0.26);
        const g3 = oac.createGain(); g3.gain.setValueAtTime(0.34, t0); g3.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
        o2.connect(g3); g3.connect(oac.destination); o2.start(t0); o2.stop(t0 + 0.36);
      } else if (e.type === 'boom') {
        const o3 = oac.createOscillator(); o3.type = 'sine'; o3.frequency.setValueAtTime(120, t0); o3.frequency.exponentialRampToValueAtTime(36, t0 + 0.5);
        const g4 = oac.createGain(); g4.gain.setValueAtTime(0.42, t0); g4.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
        o3.connect(g4); g4.connect(oac.destination); o3.start(t0); o3.stop(t0 + 0.56);
      }
    } catch (err) { }
  }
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
    let l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    dv.setInt16(44 + i * 4, Math.round(l * 32767), true);
    dv.setInt16(44 + i * 4 + 2, Math.round(r * 32767), true);
  }
  const u8 = new Uint8Array(buf); let s = ''; const CH = 0x8000;
  for (let k = 0; k < u8.length; k += CH) s += String.fromCharCode.apply(null, u8.subarray(k, k + CH));
  return { b64: btoa(s), events: SFX.length, peak: +peak.toFixed(3), samples: n };
});
fs.writeFileSync(path.join(OUT, 'sfx.wav'), Buffer.from(sfx.b64, 'base64'));
report.sfx = { events: sfx.events, peak: sfx.peak, samples: sfx.samples };
log('sfx events', sfx.events, 'peak', sfx.peak);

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
