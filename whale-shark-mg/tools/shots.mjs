// whale-shark-mg: QA shots — runs inside GitHub Action (puppeteer-core + Chrome + SwiftShader)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'whale-shark-mg', 'shots');
const REPORT = path.join(ROOT, 'whale-shark-mg', 'report.json');

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TIMES = [[3.2, 'home'], [5.6, 'home2'], [8.8, 'whale'], [12.4, 'grow'], [15.0, 'crack'], [17.2, 'flood'], [21.0, 'pressure'], [25.0, 'wall'],
  [27.6, 'concrete'], [30.0, 'opening'], [35.0, 'green'], [40.5, 'acrylic'], [45.0, 'truck'], [51.0, 'seam'], [59.0, 'panel'],
  [65.0, 'bolts'], [70.0, 'frame'], [76.0, 'seal'], [80.5, 'flash'], [84.5, 'roof'], [89.0, 'arch'], [94.5, 'tunnel'],
  [99.2, 'globe'], [103.5, 'plane'], [109.0, 'dirty'], [115.5, 'pumps'], [120.0, 'bubbles'], [124.5, 'cycle'], [131.0, 'rise'],
  [137.0, 'dark'], [141.5, 'pass'], [145.2, 'cutaway'], [149.0, 'outro']];

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required',
    '--js-flags=--max-old-space-size=4096']
});

const report = { when: new Date().toISOString(), browser: await browser.version(), frames: [], errors: [], diag: null, voice: null };
fs.mkdirSync(OUT, { recursive: true });

const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 400)));
const t0 = Date.now();
await page.goto(BASE + '/whale-shark-mg/index.html', { waitUntil: 'load', timeout: 240000 });
await page.waitForFunction('window.__ready === true', { timeout: 300000 });
report.bootMs = Date.now() - t0;
report.diag = await page.evaluate(() => window.__diag && window.__diag());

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
    try { probe = await page.evaluate((tt) => { const p = window.__probe(tt, 4, 7); return { mean: p.mean, nonblack: p.nonblack }; }, t); } catch (e) { }
    report.frames.push({ t, name, bytes: buf.length, probe });
  } catch (e) { report.frames.push({ t, name, error: String(e && e.message || e) }); }
}

try {
  await page.evaluate(() => window.__seek(5));
  await sleep(1500);
  report.voice = await page.evaluate(() => {
    const d = window.__diag ? window.__diag() : null;
    return { url: !!(window.__VOICE_URL), diagVoice: d && d.voice, src: d && d.voiceSrc };
  });
} catch (e) { report.voice = { error: String(e.message || e) }; }

try {
  const imgs = TIMES.map(([t, n]) => 'mg_' + n + '.jpg').filter(f => fs.existsSync(path.join(OUT, f)));
  const chunks = [imgs.slice(0, 12), imgs.slice(12, 24), imgs.slice(24)];
  for (let ci = 0; ci < chunks.length; ci++) {
    const cells = chunks[ci].map(f => '<div style="width:270px;height:480px;position:relative"><img src="data:image/jpeg;base64,' + fs.readFileSync(path.join(OUT, f)).toString('base64') + '" style="width:270px;height:480px"><div style="position:absolute;left:4px;top:4px;background:#000;color:#ff0;font:14px Arial;padding:2px 5px">' + f.replace('mg_', '').replace('.jpg', '') + '</div></div>').join('');
    await page.setViewport({ width: 1080, height: 480 * Math.ceil(chunks[ci].length / 4), deviceScaleFactor: 1 });
    await page.setContent('<html><body style="margin:0;background:#111;display:flex;flex-wrap:wrap">' + cells + '</body></html>', { waitUntil: 'load' });
    await sleep(200);
    await page.screenshot({ path: path.join(OUT, 'sheet_' + (ci + 1) + '.jpg'), type: 'jpeg', quality: 84 });
  }
} catch (e) { report.sheetError = String(e.message || e); }

report.errors = await page.evaluate(() => (window.__ERR || []).slice(0, 20));
report.consoleErrors = errors.slice(0, 20);
await page.close();
await browser.close();
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log('done', report.frames.length, 'errors', report.errors.length, report.consoleErrors.length);
