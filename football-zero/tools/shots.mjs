// football-zero: QA shots - runs inside GitHub Action (puppeteer-core + Chrome + SwiftShader)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'football-zero', 'shots');
const REPORT = path.join(ROOT, 'football-zero', 'report.json');

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TIMES = [
  [0.55, 'hook_slam'], [1.6, 'hook'], [2.7, 'hook_chips'], [4.3, 'hook_label'],
  [5.6, 'intro_25'], [7.5, 'intro_question'],
  [8.9, 'bayern_crest'], [10.9, 'bayern_count'],
  [12.3, 'juve_crest'], [14.6, 'juve_count'], [16.8, 'juve_hais'], [19.3, 'juve_beforeafter'],
  [21.6, 'liv_crest'], [24.3, 'liv_count'], [26.9, 'liv_bad'],
  [29.3, 'utd_crest'], [31.6, 'utd_count'], [34.2, 'utd_ferguson'],
  [37.4, 'barca_crest'], [39.1, 'barca_count'], [40.9, 'barca_bad'],
  [43.7, 'rm_crest'], [45.7, 'rm_count'], [47.6, 'rm_remove'], [48.2, 'rm_tie'], [48.85, 'rm_back'],
  [50.5, 'outro'], [51.8, 'outro_follow']
];

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=4096']
});

const report = { when: new Date().toISOString(), browser: await browser.version(), frames: [], errors: [], diag: null };
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) { if (/\.(jpg|png)$/i.test(f)) try { fs.unlinkSync(path.join(OUT, f)); } catch (e) { } }

const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 400)));
const t0 = Date.now();
try {
  await page.goto(BASE + '/football-zero/index.html', { waitUntil: 'load', timeout: 240000 });
  await page.waitForFunction('window.__ready === true', { timeout: 120000 });
} catch (e) { report.bootError = String(e && e.message || e).slice(0, 400); }
report.bootMs = Date.now() - t0;
try { report.diag = await page.evaluate(() => window.__diag && window.__diag()); } catch (e) { report.diagError = String(e); }

async function grab(t) {
  const res = await page.evaluate((tt) => {
    try { window.__seek(tt); return { ok: true, data: document.getElementById('c').toDataURL('image/jpeg', 0.86) }; }
    catch (e) { return { ok: false, err: String(e && e.stack || e) }; }
  }, t);
  if (!res.ok) throw new Error(res.err);
  return Buffer.from(res.data.split(',')[1], 'base64');
}

for (const [t, name] of TIMES) {
  try {
    const buf = await grab(t);
    fs.writeFileSync(path.join(OUT, 'mg_' + name + '.jpg'), buf);
    let probe = null;
    try { probe = await page.evaluate((tt) => window.__probe(tt), t); } catch (e) { }
    report.frames.push({ t, name, bytes: buf.length, probe });
  } catch (e) { report.frames.push({ t, name, error: String(e && e.message || e) }); }
}

// contact sheets
try {
  const imgs = TIMES.map(([t, n]) => 'mg_' + n + '.jpg').filter(f => fs.existsSync(path.join(OUT, f)));
  const per = 12; const chunks = [];
  for (let i = 0; i < imgs.length; i += per) chunks.push(imgs.slice(i, i + per));
  for (let ci = 0; ci < chunks.length; ci++) {
    const cells = chunks[ci].map(f => `<div style="width:270px;height:480px;position:relative"><img src="data:image/jpeg;base64,${fs.readFileSync(path.join(OUT, f)).toString('base64')}" style="width:270px;height:480px"><div style="position:absolute;left:4px;top:4px;background:#000;color:#ff0;font:14px Arial;padding:2px 6px">${f.replace('mg_', '').replace('.jpg', '')}</div></div>`).join('');
    await page.setViewport({ width: 1080, height: 480 * Math.ceil(chunks[ci].length / 4), deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:#111;display:flex;flex-wrap:wrap">${cells}</body></html>`, { waitUntil: 'load' });
    await sleep(200);
    await page.screenshot({ path: path.join(OUT, 'sheet_' + (ci + 1) + '.jpg'), type: 'jpeg', quality: 84 });
  }
} catch (e) { report.sheetError = String(e && e.message || e); }

try { report.errors = await page.evaluate(() => (window.__ERR || []).slice(0, 20)); } catch (e) { report.errors = []; }
report.consoleErrors = errors.slice(0, 25);
await page.close();
await browser.close();
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log('done', report.frames.length, 'errors', report.errors.length, report.consoleErrors.length);
