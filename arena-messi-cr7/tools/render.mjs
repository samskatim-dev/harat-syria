// arena-messi-cr7 v2: frame-by-frame render + offline music/SFX track. Runs in GitHub Actions.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_DIR || '/tmp/am_out';
const FRAMES = path.join(OUT, 'frames');
const FPS = 30;
const JPEG_Q = 0.95;
const MAX_FRAMES = parseInt(process.env.MAX_FRAMES || '0', 10);
const CLIP = parseFloat(process.env.CLIP_SECONDS || '0');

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
await page.goto(BASE + '/arena-messi-cr7/index.html?v=2', { waitUntil: 'load', timeout: 240000 });
await page.waitForFunction('window.__ready === true', { timeout: 300000 });
report.bootMs = Date.now() - t0;
report.diag = await page.evaluate(() => window.__diag && window.__diag());
const FULL = Number(await page.evaluate(() => (window.ARENA_DUR) || 64.0));
const DUR = CLIP > 0 ? Math.min(CLIP, FULL) : FULL;
if (!isFinite(DUR) || DUR < 2) throw new Error('bad duration: ' + DUR);
report.duration = DUR;
report.clip = CLIP > 0;

report.probes = {};
for (const tt of [0.3, DUR * 0.3, DUR * 0.55, DUR - 0.5]) {
  report.probes[tt.toFixed(2)] = await page.evaluate(t => window.__probe(t), tt);
}

log('rendering music + SFX offline', DUR);
const sfx = await page.evaluate(async (sec) => await window.__offlineAudio(sec), CLIP > 0 ? DUR : 0);
fs.writeFileSync(path.join(OUT, 'music_sfx.wav'), Buffer.from(sfx.b64, 'base64'));
delete sfx.b64;
report.sfx = sfx;
log('music+sfx', JSON.stringify(sfx));

let N = Math.round(DUR * FPS);
if (MAX_FRAMES > 0 && MAX_FRAMES < N) N = MAX_FRAMES;
report.frames = N;
log('capturing', N, 'frames at', FPS, 'fps');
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
  if (b64 == null) throw new Error('frame ' + i + ' at ' + t.toFixed(3) + ' failed: ' + err);
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 4000) blank++;
  minBytes = Math.min(minBytes, buf.length); maxBytes = Math.max(maxBytes, buf.length); sumBytes += buf.length;
  fs.writeFileSync(path.join(FRAMES, 'f_' + String(i + 1).padStart(5, '0') + '.jpg'), buf);
  if (i === 0 || i % 30 === 0 || i === N - 1) {
    const el = (Date.now() - started) / 1000;
    log('frame', i + 1, '/', N, 't=' + t.toFixed(2), 'ms/frame=' + (el * 1000 / (i + 1)).toFixed(0), 'eta=' + Math.round(el / (i + 1) * (N - i - 1)) + 's');
  }
}
report.captureSec = Math.round((Date.now() - started) / 1000);
report.frameBytes = { min: minBytes, max: maxBytes, avg: Math.round(sumBytes / N), totalMB: +(sumBytes / 1048576).toFixed(1), blankSuspicious: blank };
report.consoleErrors = consoleErrors.slice(0, 25);
report.pageErrors = await page.evaluate(() => (window.__ERR || []).slice(0, 20));
report.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
log('done frames in', report.captureSec + 's');
await page.close(); await browser.close();
