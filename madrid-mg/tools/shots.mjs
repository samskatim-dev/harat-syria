// madrid-mg: QA shots — runs inside GitHub Action (puppeteer-core + Chrome + SwiftShader)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'madrid-mg', 'shots');
const REPORT = path.join(ROOT, 'madrid-mg', 'report.json');

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TIMES = [[0.35, 'intro_a'], [0.86, 'intro_clash'], [1.75, 'intro_title'], [2.9, 'intro_tag']];
for (let i = 0; i < 13; i++) {
  const t0 = 4.6 + i * 5.82;
  TIMES.push([t0 + 0.55, 'p' + (i + 1) + '_in']);
  TIMES.push([t0 + 1.45, 'p' + (i + 1) + '_cards']);
  TIMES.push([t0 + 2.6, 'p' + (i + 1) + '_stats']);
  TIMES.push([t0 + 4.4, 'p' + (i + 1) + '_reveal']);
}
TIMES.push([80.7, 'outro_a'], [82.4, 'outro_cta'], [85.0, 'outro_b']);
const pad2 = n => ('0' + n).slice(-2);
const TIMES2 = TIMES.map(([t, n]) => [t, n.startsWith('p') ? n.replace(/^p(\d+)_/, (m, d) => 'p' + pad2(+d) + '_') : n]);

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
await page.goto(BASE + '/madrid-mg/index.html', { waitUntil: 'load', timeout: 240000 });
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

for (const [t, name] of TIMES2) {
  try {
    const buf = await grab(t);
    fs.writeFileSync(path.join(OUT, 'mg_' + name + '.jpg'), buf);
    let probe = null;
    try { probe = await page.evaluate((tt) => { const p = window.__probe(tt, 4, 7); return { mean: p.mean, nonblack: p.nonblack }; }, t); } catch (e) { }
    report.frames.push({ t: +t.toFixed(2), name, bytes: buf.length, probe });
  } catch (e) { report.frames.push({ t: +t.toFixed(2), name, error: String(e && e.message || e) }); }
}

try {
  await page.evaluate(() => window.__seek(5));
  await sleep(1500);
  report.voice = await page.evaluate(() => {
    const d = window.__diag ? window.__diag() : null;
    return { url: !!(window.__VOICE_URL), diagVoice: d && d.voice, src: d && d.voiceSrc };
  });
} catch (e) { report.voice = { error: String(e.message || e) }; }

// contact sheets (16 per sheet, 4 cols)
try {
  const imgs = TIMES2.map(([t, n]) => 'mg_' + n + '.jpg').filter(f => fs.existsSync(path.join(OUT, f)));
  const per = 16, colsN = 4, cw = 216, chh = 384;
  for (let s = 0; s * per < imgs.length; s++) {
    const chunk = imgs.slice(s * per, (s + 1) * per);
    const rowsN = Math.ceil(chunk.length / colsN);
    const cells = chunk.map(f => `<div style="width:${cw}px;height:${chh}px;position:relative"><img src="data:image/jpeg;base64,${fs.readFileSync(path.join(OUT, f)).toString('base64')}" style="width:${cw}px;height:${chh}px"><div style="position:absolute;left:4px;top:4px;background:#000;color:#ff0;font:12px Arial;padding:2px 5px">${f.replace('mg_', '').replace('.jpg', '')}</div></div>`).join('');
    const p2 = await browser.newPage();
    await p2.setViewport({ width: cw * colsN, height: chh * rowsN, deviceScaleFactor: 1 });
    await p2.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${colsN},${cw}px)">${cells}</body>`);
    await sleep(200);
    await p2.screenshot({ path: path.join(OUT, 'sheet_' + String.fromCharCode(65 + s) + '.jpg'), type: 'jpeg', quality: 82, fullPage: true });
    await p2.close();
  }
} catch (e) { report.sheetError = String(e && e.message || e); }

report.errors = errors.slice(0, 30);
report.frameCount = report.frames.length;
const withProbe = report.frames.filter(f => f.probe);
report.nonblackAvg = Math.round(withProbe.reduce((a, f) => a + f.probe.nonblack, 0) / Math.max(1, withProbe.length));
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log('done', report.frameCount, 'frames', report.nonblackAvg, 'nonblack avg', report.errors.length, 'errors');
await browser.close();
