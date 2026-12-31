// style-test3d: fast QA shots (GitHub Actions: puppeteer-core + Chrome + SwiftShader WebGL)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'style-test3d', 'shots');
const REPORT = path.join(ROOT, 'style-test3d', 'shots', 'report.json');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}

fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=4096']
});
const page = await browser.newPage();
await page.setViewport({ width: 560, height: 980, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 400)));
const t0 = Date.now();
await page.goto(BASE + '/style-test3d/index.html?render=1', { waitUntil: 'load', timeout: 240000 });
await page.waitForFunction('window.__ready === true', { timeout: 240000 });
log('boot ok in', Date.now() - t0, 'ms');
const diag = await page.evaluate(() => window.__diag && window.__diag());

const times = (process.env.QA_TIMES || '0.6,1.5,2.9,3.3,3.8,4.9,6.0,7.2').split(',').map(Number);
const sheetB64 = await page.evaluate((ts) => window.__qaSheet(ts, 270, 480, 4), times);
fs.writeFileSync(path.join(OUT, 'sheet.jpg'), Buffer.from(String(sheetB64).split(',')[1], 'base64'));
log('sheet saved', times.length, 'frames');

const extras = (process.env.QA_EXTRAS || '1.5,4.9').split(',').map(Number);
for (const t of extras) {
  const b64 = await page.evaluate((tt) => window.__shot(tt, 540, 960), t);
  fs.writeFileSync(path.join(OUT, 'qa_t' + t.toFixed(1).replace('.', '_') + '.jpg'), Buffer.from(String(b64).split(',')[1], 'base64'));
  log('shot', t);
}
const report = { when: new Date().toISOString(), browser: await browser.version(), diag, errors, times, extras };
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
log('errors:', errors.length, errors.slice(0, 5));
await browser.close();
log('shots done');
