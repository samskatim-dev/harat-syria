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
const dataSrc = fs.readFileSync(path.join(ROOT, 'whale-shark-3d', 'data.js'), 'utf8');
const win = {}; new Function('window', dataSrc)(win);
const SHOTS = win.WS_SHOTS;

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--js-flags=--max-old-space-size=4096']
});
const report = { when: new Date().toISOString(), qp: QP, frames: [], errors: [] };
fs.mkdirSync(OUT, { recursive: true });

const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 400)); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 500)));

try {
  const t0 = Date.now();
  await page.goto(BASE + '/whale-shark-3d/index.html?q=' + QP + '&t=0.6', { waitUntil: 'load', timeout: 300000 });
  await page.waitForFunction('window.__ready === true', { timeout: 420000 });
  report.bootMs = Date.now() - t0;
  await page.evaluate(() => { try { window.__play(false); } catch (e) { } });

  // home shot key frames
  for (const [t, nm] of [[2.35, 'h04_up'], [2.62, 'h05_pour'], [2.95, 'h06_pour'], [4.5, 'h09_admire']]) {
    try {
      const res = await page.evaluate((tt) => { window.__seek(tt); return document.getElementById('c').toDataURL('image/jpeg', 0.86); }, t);
      fs.writeFileSync(path.join(OUT, nm + '.jpg'), Buffer.from(res.split(',')[1], 'base64'));
      report['diag_' + nm] = await page.evaluate(() => window.__diag());
    } catch (e) { report.frames.push({ name: nm, error: String(e && e.message || e) }); }
  }
  try { report.bench = await page.evaluate(() => window.__bench(2.62, 2)); } catch (e) { report.benchError = String(e.message || e); }

  // all shots midpoint
  for (let i = 0; i < SHOTS.length; i++) {
    const [s0, s1, name] = SHOTS[i];
    const t = (s0 + s1) / 2;
    const fn = String(i + 1).padStart(2, '0') + '_' + name + '.jpg';
    try {
      const t1 = Date.now();
      const res = await page.evaluate((tt) => { window.__seek(tt); return document.getElementById('c').toDataURL('image/jpeg', 0.86); }, t);
      const buf = Buffer.from(res.split(',')[1], 'base64');
      fs.writeFileSync(path.join(OUT, fn), buf);
      let probe = null; try { probe = await page.evaluate((tt) => window.__probe(tt), t); } catch (e) { }
      report.frames.push({ i: i + 1, name, t, bytes: buf.length, probe, ms: Date.now() - t1 });
      console.log('SHOT', i + 1, name, t.toFixed(2), buf.length, JSON.stringify(probe), (Date.now() - t1) + 'ms');
    } catch (e) { report.frames.push({ i: i + 1, name, t, error: String(e && e.message || e) }); console.log('FAIL', name, e.message); }
  }

  // full page screenshots (caption + UI)
  try {
    await page.evaluate(() => window.__seek(2.62)); await sleep(300);
    await page.screenshot({ path: path.join(OUT, '00_page_home.jpg'), type: 'jpeg', quality: 85 });
    await page.evaluate(() => window.__seek(11.9)); await sleep(300);
    await page.screenshot({ path: path.join(OUT, '00_page_street.jpg'), type: 'jpeg', quality: 85 });
  } catch (e) { report.pageShotError = String(e.message || e); }

  // contact sheets (16 each)
  for (const [k, start] of [[0, 0], [1, 16]]) {
    try {
      const cells = SHOTS.slice(start, start + 16).map((s, j) => {
        const i = start + j; const fn = String(i + 1).padStart(2, '0') + '_' + s[2] + '.jpg';
        const p = path.join(OUT, fn);
        const b64 = fs.existsSync(p) ? fs.readFileSync(p).toString('base64') : '';
        return `<div style="width:290px;margin:4px;background:#111;color:#fff;font:13px sans-serif"><img src="data:image/jpeg;base64,${b64}" style="width:290px;display:block"><div style="padding:3px 5px">${i + 1}. ${s[2]}</div></div>`;
      }).join('');
      await page.setViewport({ width: 1230, height: 1850, deviceScaleFactor: 1 });
      await page.setContent(`<body style="margin:0;background:#000;display:flex;flex-wrap:wrap">${cells}</body>`);
      await sleep(200);
      await page.screenshot({ path: path.join(OUT, 'sheet_' + (k ? 'B' : 'A') + '.jpg'), type: 'jpeg', quality: 82 });
    } catch (e) { report['sheet' + k + 'Error'] = String(e.message || e); }
  }
  report.errors = errors.slice(0, 30);
  await page.close();
} catch (e) { report.fatal = String(e && e.stack || e); console.log('FATAL', e.message); }

await browser.close();
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log('DONE', JSON.stringify({ frames: report.frames.length, errors: (report.errors || []).length, fatal: report.fatal || null }));
