// whale-shark-3d: QA shots + report — runs inside GitHub Action (puppeteer-core + Chrome + SwiftShader)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'whale-shark-3d', 'shots');
const REPORT = path.join(ROOT, 'whale-shark-3d', 'report.json');
const QP = process.env.QP || 'low';

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) if (fs.existsSync(p)) return p;
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FRAMES = [[0.6, '01_idle'], [1.5, '02_before'], [1.9, '03_raise'], [2.35, '04_up'], [2.62, '05_pour_start'], [2.9, '06_pour'], [3.15, '07_pour_end'], [3.7, '08_lower'], [4.5, '09_admire'], [5.6, '10_think'], [6.8, '11_end']];

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--js-flags=--max-old-space-size=4096']
});
const report = { when: new Date().toISOString(), qp: QP, frames: [], errors: [] };
fs.mkdirSync(OUT, { recursive: true });

async function openPage(url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 400)); });
  page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 500)));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 300000 });
  await page.waitForFunction('window.__ready === true', { timeout: 420000 });
  await page.evaluate(() => { try { window.__play(false); } catch (e) { } });
  return { page, errors, bootMs: Date.now() - t0 };
}

try {
  const { page, errors, bootMs } = await openPage(BASE + '/whale-shark-3d/index.html?q=' + QP + '&t=0.6');
  report.bootMs = bootMs;
  await page.evaluate(() => window.__seek(2.62));
  report.diag262 = await page.evaluate(() => window.__diag());
  report.diag262 = JSON.parse(JSON.stringify(report.diag262));
  try { report.bench = await page.evaluate(() => window.__bench(2.62, 2)); } catch (e) { report.benchError = String(e.message || e); }
  for (const [t, name] of FRAMES) {
    try {
      const t1 = Date.now();
      const res = await page.evaluate((tt) => { window.__seek(tt); return document.getElementById('c').toDataURL('image/jpeg', 0.86); }, t);
      const buf = Buffer.from(res.split(',')[1], 'base64');
      fs.writeFileSync(path.join(OUT, name + '.jpg'), buf);
      let probe = null; try { probe = await page.evaluate((tt) => window.__probe(tt), t); } catch (e) { }
      report.frames.push({ t, name, bytes: buf.length, probe, ms: Date.now() - t1 });
      console.log('FRAME', name, t, buf.length, JSON.stringify(probe), (Date.now() - t1) + 'ms');
    } catch (e) { report.frames.push({ t, name, error: String(e && e.message || e) }); console.log('FAIL', name, e.message); }
  }
  // full page screenshot with caption + UI at 2.62
  try {
    await page.setViewport({ width: 405, height: 720, deviceScaleFactor: 1 });
    await page.evaluate(() => { window.__seek(2.62); });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, '00_page_2.62.jpg'), type: 'jpeg', quality: 85 });
  } catch (e) { report.pageShotError = String(e.message || e); }
  report.diagFinal = JSON.parse(JSON.stringify(await page.evaluate(() => window.__diag())));
  report.errors = errors.slice(0, 20);
  await page.close();
} catch (e) { report.fatal = String(e && e.stack || e); console.log('FATAL', e.message); }

await browser.close();
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log('DONE', JSON.stringify({ frames: report.frames.length, errors: (report.errors || []).length, fatal: report.fatal || null }));
