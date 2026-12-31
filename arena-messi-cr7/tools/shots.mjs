// arena-messi-cr7 v2: QA stills + poster + motion check (runs in GitHub Actions with puppeteer-core).
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_WEB || path.resolve('arena-messi-cr7');
const POSTER_T = parseFloat(process.env.POSTER_T || '59.5');
const TIMES = [0.5, 1.8, 4.2, 7.2, 9.7, 11.8, 13.6, 15.6, 17.7, 19.9, 21.8, 23.6, 25.6, 27.8, 29.3, 30.9, 32.5, 34.3, 36.2, 38.8, 41.2, 43.4, 46.4, 49.6, 52.4, 55.6, 60.0, 63.5];

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=4096']
});
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 400)));
page.on('requestfailed', r => errs.push('reqfail: ' + r.url().slice(0, 160)));

const t0 = Date.now();
await page.goto(BASE + '/arena-messi-cr7/index.html?v=2', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.__ready === true', { timeout: 240000 });
log('boot ms', Date.now() - t0);
const diag = await page.evaluate(() => window.__diag && window.__diag());
log('diag', JSON.stringify(diag));

async function grab(t, q) {
  return await page.evaluate(async (tt, qq) => {
    window.__seek(tt);
    const c = document.getElementById('c');
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', qq));
    const u8 = new Uint8Array(await blob.arrayBuffer());
    let s = ''; const CH = 0x8000;
    for (let k = 0; k < u8.length; k += CH) s += String.fromCharCode.apply(null, u8.subarray(k, k + CH));
    return btoa(s);
  }, t, q);
}

// motion check: mean abs pixel difference between t and t+0.2 (downscaled) at points across the video
const motion = await page.evaluate(async (times) => {
  const c = document.getElementById('c');
  const tmp = document.createElement('canvas'); tmp.width = 96; tmp.height = 170; const tx = tmp.getContext('2d', { willReadFrequently: true });
  function snap(t) { window.__seek(t); tx.drawImage(c, 0, 0, 96, 170); return tx.getImageData(0, 0, 96, 170).data.slice(); }
  const out = [];
  for (const t of times) {
    const a = snap(t), b = snap(t + 0.2);
    let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    out.push({ t, diff: +(s / (a.length / 4 * 3)).toFixed(2) });
  }
  return out;
}, [0.3, 1.5, 2.6, 4.4, 5.6, 7.0, 9.2, 11.4, 13.4, 15.3, 17.2, 19.4, 21.3, 23.1, 25.2, 27.4, 29.0, 30.6, 32.2, 34.0, 35.9, 38.3, 40.8, 43.0, 46.0, 49.0, 52.0, 55.0, 58.5, 62.0]);
log('motion', JSON.stringify(motion));

const frames = [];
for (const t of TIMES) {
  const b64 = await grab(t, 0.86);
  const buf = Buffer.from(b64, 'base64');
  frames.push({ t, buf });
  log('shot', t, (buf.length / 1024).toFixed(0) + 'KB');
}
for (let s = 0; s < Math.ceil(frames.length / 12); s++) {
  const chunk = frames.slice(s * 12, s * 12 + 12);
  const b64 = await page.evaluate(async (list) => {
    const CW = 270, CH = 480, cols = 4, rows = 3;
    const sh = document.createElement('canvas'); sh.width = CW * cols; sh.height = (CH + 26) * rows;
    const x = sh.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, sh.width, sh.height);
    for (let i = 0; i < list.length; i++) {
      const img = new Image(); img.src = 'data:image/jpeg;base64,' + list[i].b64;
      await new Promise(r => { img.onload = r; img.onerror = r; });
      const px = (i % cols) * CW, py = Math.floor(i / cols) * (CH + 26);
      x.drawImage(img, px, py + 26, CW, CH);
      x.fillStyle = '#fff'; x.font = 'bold 16px Arial'; x.textAlign = 'left';
      x.fillText(list[i].t.toFixed(1) + 's', px + 6, py + 18);
    }
    return sh.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, chunk.map(f => ({ t: f.t, b64: f.buf.toString('base64') })));
  fs.writeFileSync(path.join(OUT, 'sheet' + (s + 1) + '.jpg'), Buffer.from(b64, 'base64'));
  log('sheet', s + 1);
}
// first-5s strip (10 frames) to eyeball the test hook
{
  const ts = [0.05, 0.35, 0.8, 1.3, 1.9, 2.5, 3.2, 3.9, 4.4, 4.9];
  const list = [];
  for (const t of ts) list.push({ t, b64: Buffer.from(await grab(t, 0.85), 'base64').toString('base64') });
  const b64 = await page.evaluate(async (list2) => {
    const CW = 216, CH = 384, cols = 5, rows = 2;
    const sh = document.createElement('canvas'); sh.width = CW * cols; sh.height = (CH + 24) * rows;
    const x = sh.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, sh.width, sh.height);
    for (let i = 0; i < list2.length; i++) {
      const img = new Image(); img.src = 'data:image/jpeg;base64,' + list2[i].b64;
      await new Promise(r => { img.onload = r; img.onerror = r; });
      const px = (i % cols) * CW, py = Math.floor(i / cols) * (CH + 24);
      x.drawImage(img, px, py + 24, CW, CH);
      x.fillStyle = '#fff'; x.font = 'bold 15px Arial'; x.textAlign = 'left';
      x.fillText(list2[i].t.toFixed(2) + 's', px + 5, py + 17);
    }
    return sh.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, list);
  fs.writeFileSync(path.join(OUT, 'test5-strip.jpg'), Buffer.from(b64, 'base64'));
  log('strip ok');
}
const pb = Buffer.from(await grab(POSTER_T, 0.93), 'base64');
fs.writeFileSync(path.join(OUT, 'poster.jpg'), pb);
log('poster', (pb.length / 1024).toFixed(0) + 'KB');

const report = { when: new Date().toISOString(), diag, posterT: POSTER_T, times: TIMES, motion, errors: errs.slice(0, 30) };
fs.writeFileSync(path.join(OUT, 'shots-report.json'), JSON.stringify(report, null, 1));
if (errs.length) log('ERRORS', errs.slice(0, 10).join(' | '));
await page.close(); await browser.close();
log('done');
