// arena-messi-cr7: quick QA stills + poster (runs in GitHub Actions with puppeteer-core).
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_WEB || path.resolve('arena-messi-cr7');
const POSTER_T = parseFloat(process.env.POSTER_T || '59.2');
const TIMES = [0.8, 5.0, 7.6, 9.8, 13.5, 16.0, 17.8, 19.8, 23.5, 27.5, 29.4, 31.2, 33.0, 34.6, 36.4, 38.6, 41.2, 43.6, 46.6, 50.0, 52.6, 55.6, 60.0, 63.6];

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
page.on('requestfailed', r => errs.push('reqfail: ' + r.url().slice(0, 140)));

const t0 = Date.now();
await page.goto(BASE + '/arena-messi-cr7/index.html', { waitUntil: 'load', timeout: 180000 });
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
const pb = Buffer.from(await grab(POSTER_T, 0.93), 'base64');
fs.writeFileSync(path.join(OUT, 'poster.jpg'), pb);
log('poster', (pb.length / 1024).toFixed(0) + 'KB');

const report = { when: new Date().toISOString(), diag, posterT: POSTER_T, times: TIMES, errors: errs.slice(0, 30) };
fs.writeFileSync(path.join(OUT, 'shots-report.json'), JSON.stringify(report, null, 1));
if (errs.length) log('ERRORS', errs.slice(0, 10).join(' | '));
await page.close(); await browser.close();
log('done');
