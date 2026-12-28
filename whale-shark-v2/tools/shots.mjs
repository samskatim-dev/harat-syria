// whale-shark-v2: لقطات مقارنة v1/v2 + تقرير QA — يشتغل داخل GitHub Action (puppeteer-core + Chrome + SwiftShader)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'whale-shark-v2', 'shots');
const REPORT = path.join(ROOT, 'whale-shark-v2', 'report.json');

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const V2_SHOTS = [
  [1.5, 'a_home'], [3.8, 'a_pour'], [9.8, 'b_whale'], [13.6, 'b_grow'], [16.5, 'b_crack'], [17.8, 'b_burst'],
  [22.6, 'c_pressure'], [30.6, 'd_window'], [35.6, 'd_green'], [41.2, 'd_acrylic'], [53.6, 'd_heat'], [63.2, 'd_lift'],
  [75.5, 'd_gasket'], [88.2, 'd_arch'], [94.5, 'd_tunnel'], [101.5, 'e_plane'], [113.5, 'd_pumps'], [119.0, 'd_bubbles'],
  [129.5, 'd_rise'], [140.5, 'd_shadow'], [144.0, 'd_whale'], [148.2, 'd_finale']
];
const CMP_TIMES = [[1.5, 'a_home'], [9.8, 'b_whale'], [17.8, 'b_burst'], [35.6, 'd_green'], [75.5, 'd_gasket'], [94.5, 'd_tunnel'], [144.0, 'd_whale'], [148.2, 'd_finale']];

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--js-flags=--max-old-space-size=4096']
});

const report = { when: new Date().toISOString(), browser: await browser.version(), v2: { frames: [], errors: [], diag: null }, v1: { frames: [], errors: [], diag: null }, compares: [] };
fs.mkdirSync(OUT, { recursive: true });

async function openPage(url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 400)));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 240000 });
  await page.waitForFunction('window.__ready === true', { timeout: 300000 });
  await page.evaluate(() => { try { window.__play(false); } catch (e) { } });
  return { page, errors, bootMs: Date.now() - t0 };
}

async function grabCanvas(page, t) {
  const res = await page.evaluate((tt) => {
    try {
      window.__seek(tt);
      return { ok: true, data: document.getElementById('c').toDataURL('image/jpeg', 0.86) };
    } catch (e) { return { ok: false, err: String(e && e.stack || e) }; }
  }, t);
  if (!res.ok) throw new Error(res.err);
  return Buffer.from(res.data.split(',')[1], 'base64');
}

function stdevGray(buf) { return null; }

// ---------- v2
try {
  const { page, errors, bootMs } = await openPage(BASE + '/whale-shark-v2/index.html');
  report.v2.bootMs = bootMs;
  report.v2.diag = await page.evaluate(() => window.__diag && window.__diag());
  for (const [t, name] of V2_SHOTS) {
    try {
      const buf = await grabCanvas(page, t);
      fs.writeFileSync(path.join(OUT, 'v2_' + name + '.jpg'), buf);
      let probe = null;
      try { probe = await page.evaluate((tt) => { const p = window.__probe(tt, 4, 7); return { mean: p.mean, nonblack: p.nonblack }; }, t); } catch (e) { }
      report.v2.frames.push({ t, name, bytes: buf.length, probe });
      console.log('V2', name, t, buf.length, probe && probe.mean);
    } catch (e) { report.v2.frames.push({ t, name, error: String(e && e.message || e) }); console.log('V2 FAIL', name, e.message); }
  }
  // full-page screenshot with caption at 9.8
  try {
    await page.setViewport({ width: 405, height: 720, deviceScaleFactor: 1 });
    await page.evaluate(() => { window.__seek(9.8); });
    await sleep(300);
    await page.screenshot({ path: path.join(OUT, 'v2_page_9.8.jpg'), type: 'jpeg', quality: 85 });
  } catch (e) { }
  report.v2.errors = await page.evaluate(() => (window.__ERR || []).slice(0, 20));
  report.v2.consoleErrors = errors.slice(0, 20);
  await page.close();
} catch (e) { report.v2.fatal = String(e && e.stack || e); console.log('V2 FATAL', e.message); }

// ---------- v1 (للقطة المقارنة فقط)
const v1maps = {};
try {
  const { page, errors } = await openPage(BASE + '/whale-shark/index.html');
  for (const [t, name] of CMP_TIMES) {
    try {
      const buf = await grabCanvas(page, t);
      fs.writeFileSync(path.join(OUT, 'v1_' + name + '.jpg'), buf);
      v1maps[name] = buf;
      report.v1.frames.push({ t, name, bytes: buf.length });
    } catch (e) { report.v1.frames.push({ t, name, error: String(e && e.message || e) }); }
  }
  report.v1.errors = await page.evaluate(() => (window.__ERR || []).slice(0, 20));
  report.v1.consoleErrors = errors.slice(0, 20);
  await page.close();
} catch (e) { report.v1.fatal = String(e && e.stack || e); console.log('V1 FATAL', e.message); }

// ---------- side-by-side comparison images (v1 | v2)
try {
  const page = await browser.newPage();
  for (const [t, name] of CMP_TIMES) {
    const p1 = path.join(OUT, 'v1_' + name + '.jpg'), p2 = path.join(OUT, 'v2_' + name + '.jpg');
    if (!fs.existsSync(p1) || !fs.existsSync(p2)) continue;
    const b1 = fs.readFileSync(p1).toString('base64'), b2 = fs.readFileSync(p2).toString('base64');
    await page.setViewport({ width: 1080, height: 980, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:#111;font-family:Arial;color:#fff"><div style="display:flex;width:1080px;height:980px">
      <div style="width:540px;display:flex;flex-direction:column;align-items:center"><div style="height:40px;line-height:40px;font-size:20px">v1 — قديم (PBR)</div><img src="data:image/jpeg;base64,${b1}" style="width:540px;height:940px;object-fit:contain"></div>
      <div style="width:540px;display:flex;flex-direction:column;align-items:center"><div style="height:40px;line-height:40px;font-size:20px">v2 — cartoon-3d-short</div><img src="data:image/jpeg;base64,${b2}" style="width:540px;height:940px;object-fit:contain"></div>
    </div></body></html>`, { waitUntil: 'load' });
    await sleep(150);
    const file = path.join(OUT, 'compare_' + name + '.jpg');
    await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    report.compares.push({ name, file: 'whale-shark-v2/shots/compare_' + name + '.jpg' });
  }
  await page.close();
} catch (e) { report.comparesError = String(e && e.message || e); }

await browser.close();
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log('DONE', JSON.stringify({ v2e: (report.v2.errors || []).length, v2fatal: report.v2.fatal || null, frames: report.v2.frames.length }));
