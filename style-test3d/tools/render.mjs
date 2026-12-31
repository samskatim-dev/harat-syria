// style-test3d: final frame-by-frame render + offline soundtrack (puppeteer-core + Chrome + SwiftShader)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_DIR || '/tmp/st3d_out';
const FRAMES = path.join(OUT, 'frames');
const FPS = 30;
const MAXF = parseInt(process.env.MAX_FRAMES || '0', 10);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
fs.mkdirSync(FRAMES, { recursive: true });
for (const f of fs.readdirSync(FRAMES)) { if (/^f_\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(FRAMES, f)); }

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=4096']
});
const page = await browser.newPage();
await page.setViewport({ width: 600, height: 1000, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 400)));
await page.goto(BASE + '/style-test3d/index.html?render=1', { waitUntil: 'load', timeout: 240000 });
await page.waitForFunction('window.__ready === true', { timeout: 240000 });
const DUR = Number(await page.evaluate(() => window.ST3D.duration));
const diag = await page.evaluate(() => window.__diag && window.__diag());
log('duration', DUR, 'diag', JSON.stringify(diag));
let N = Math.round(DUR * FPS);
if (MAXF > 0) N = Math.min(N, MAXF);
const report = { when: new Date().toISOString(), duration: DUR, fps: FPS, frames: N, diag, errors, framesBytes: [] };
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const t = Math.min(i / FPS, DUR);
  let b64 = null, err = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const data = await page.evaluate((tt) => window.__seek(tt), t);
      b64 = String(data).split(',')[1] || '';
      err = null; break;
    } catch (e) { err = String(e && e.message || e); await new Promise(r => setTimeout(r, 300 * attempt)); }
  }
  if (b64 == null) { report.errors.push('frame ' + i + ': ' + err); throw new Error('frame ' + i + ' failed: ' + err); }
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(path.join(FRAMES, 'f_' + String(i + 1).padStart(5, '0') + '.jpg'), buf);
  if (i % 30 === 0 || i === N - 1) {
    const el = (Date.now() - t0) / 1000;
    log('frame', i + 1, '/', N, 't=' + t.toFixed(2), 'ms/f=' + (el * 1000 / (i + 1)).toFixed(0), 'eta=' + Math.round(el / (i + 1) * (N - i - 1)) + 's');
  }
}
report.captureSec = Math.round((Date.now() - t0) / 1000);
log('frames done in', report.captureSec + 's, rendering audio...');
const wavB64 = await page.evaluate(async (dur) => {
  const sr = 48000, len = Math.ceil(dur * sr);
  const oc = new OfflineAudioContext(2, len, sr);
  window.__audioSchedule(oc, oc.destination, 0, dur);
  const buf = await oc.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  const n = buf.length, ab = new ArrayBuffer(44 + n * 4), dv = new DataView(ab);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
  ws(36, 'data'); dv.setUint32(40, n * 4, true);
  let o = 44, peak = 0;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    dv.setInt16(o, l < 0 ? l * 32768 : l * 32767, true); dv.setInt16(o + 2, r < 0 ? r * 32768 : r * 32767, true); o += 4;
  }
  const u8 = new Uint8Array(ab); let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) bin += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return { b64: btoa(bin), peak };
}, DUR);
fs.writeFileSync(path.join(OUT, 'audio.wav'), Buffer.from(wavB64.b64, 'base64'));
report.audioPeak = +Number(wavB64.peak).toFixed(3);
log('audio.wav', fs.statSync(path.join(OUT, 'audio.wav')).size, 'peak', report.audioPeak);
report.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close();
log('render done');
